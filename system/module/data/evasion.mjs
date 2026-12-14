/**
 * Избегание атаки (OW-COMBAT-EVASION): допустимость уклонения и парирования (п. 1), цель теста (п. 2),
 * тест (п. 3), снятые попадания, силовое поле и «Контратака» (п. 4).
 * Порядок вызова: `canReact` (`actions.mjs`, вид `'evasion'`) → `evasionOptions` → `evasionTarget` →
 * `evasionTest` → `applyEvasion`. Права реакций здесь не дублируются (`canReact`); реакцию при заявлении
 * избегания (в том числе при автоматическом провале) тратит вызывающая сторона через `spendReaction`.
 * Число попаданий приходит в `attack.hitList` (считают `OW-COMBAT-ACTIONS` / `OW-COMBAT-BURST-HITS`),
 * распределение в товарища — `OW-COMBAT-DOUBLES-COMRADE`; внезапность — готовый `effectiveSurprised`
 * для этой атаки (передаётся как `defender.surprised`).
 * Ошибки правил — коды причин (раздел «Коды» карточки), ошибки данных — `RangeError`.
 */
import { resolveRolledTest } from "../dice/auto.mjs";
import { sumModifiers } from "../dice/modifiers.mjs";
import { skillRankModifier } from "./skills.mjs";
import { optionalBool, optionalArray } from "./validate.mjs";

const MODES = new Set(["melee", "ranged"]);
const TARGETS = new Set(["self", "comrade"]);
const SKILLS = new Set(["dodge", "parry"]);
const WEAPON_TRAITS = new Set(["balanced", "unbalanced", "defensive", "unwieldy", "powerField"]);
const ATTACKER_FLAGS = new Set(["flexible", "powerField", "natural", "warp", "unbreakable"]);

/** Бонус «Сбалансированного» к парированию [Ц20]. */
const BALANCED_BONUS = 10;
/** Штраф «Несбалансированного» к парированию [Ц18]. */
const UNBALANCED_PENALTY = -10;
/** Бонус «Оборонительного» к парированию [Ц19]. */
const DEFENSIVE_BONUS = 15;
/** Бонус «Осторожной атаки» к тестам избегания до начала своего хода [Ц30] (выход `validateTurn`). */
const GUARDED_EVASION_BONUS = 10;
/** «Штурмовое»: ступень успеха снимает два попадания [Ц5]. */
const STORM_HITS_PER_DEGREE = 2;
/** «75%-й шанс» уничтожить оружие врага силовым полем — к100 ≤ 75 (соглашение карточки) [Ц21]. */
const POWER_FIELD_BREAK = 75;
/** Модификатор действия «Контратаки» — −20, бонуса +10 «Стандартной атаки» нет (D-063) [Ц24]. */
const COUNTER_ATTACK_MODIFIER = -20;

const fail = (msg) => { throw new RangeError(msg); };
const isStr = (v) => typeof v === "string" && v.length > 0;
/** Запись (не null, не массив) — Q-266 R2/D-146: декорированный массив вместо записи — RangeError. */
const isRecord = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const optInt = (v, name, lo, hi) => {
  if (v === undefined) return;
  if (!Number.isInteger(v) || v < lo || v > hi) fail(`${name} должен быть целым ${lo}…${hi}: ${v}`);
};

/** Форма входа `attack` (п. 0): повтор `hitId`, `target` вне {self, comrade}, два попадания в товарища,
 * `area` с попаданием в товарища и неверные типы полей — `RangeError` до п. 1. */
function assertAttack(a) {
  if (!a || typeof a !== "object" || Array.isArray(a)) fail("attack должен быть объектом");
  if (!isStr(a.id)) fail("attack.id — непустая строка");
  if (!isStr(a.attackerId)) fail("attack.attackerId — непустая строка");
  if (!MODES.has(a.mode)) fail(`attack.mode: ${a.mode} (melee | ranged)`);
  optionalBool(a.area, "attack.area");
  optionalBool(a.storm, "attack.storm");
  if (!Array.isArray(a.hitList)) fail("attack.hitList — массив");
  const seen = new Set();
  let comrade = 0;
  for (const h of a.hitList) {
    if (!h || typeof h !== "object" || Array.isArray(h)) fail("hitList: попадание — объект");
    if (!isStr(h.hitId)) fail("hitList: hitId — непустая строка");
    if (seen.has(h.hitId)) fail(`повтор hitId в hitList: ${h.hitId}`);
    seen.add(h.hitId);
    if (!TARGETS.has(h.target)) fail(`hitList: target ${h.target} вне {self, comrade}`);
    if (h.zone !== undefined && h.zone !== null && !isStr(h.zone)) fail("hitList: zone — строка или null");
    if (h.target === "comrade") comrade++;
  }
  if (comrade > 1) fail("больше одного попадания в товарища");
  if (a.area === true && comrade > 0) fail("area-атака не может иметь попадание в товарища: товарищ в области поражается отдельно [Ц14]");
  if (a.attackerWeapon !== undefined && a.attackerWeapon !== null && (typeof a.attackerWeapon !== "object" || Array.isArray(a.attackerWeapon))) {
    fail("attackerWeapon — null (безоружная атака) или объект");
  }
  const aw = a.attackerWeapon;
  if (aw) {
    if (aw.id !== undefined && !isStr(aw.id)) fail("attackerWeapon.id — непустая строка");
    for (const f of ATTACKER_FLAGS) optionalBool(aw[f], `attackerWeapon.${f}`);
  }
  for (const k of ["noDodge", "noParry"]) {
    if (a[k] === undefined) continue;
    if (!Array.isArray(a[k]) || !a[k].every(isStr)) fail(`attack.${k} — массив источников (строк)`);
  }
}

/** Форма входа `defender` (п. 0). Ранги умений проверяет `skillRankModifier` (п. 2), характеристику — п. 2. */
function assertDefender(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) fail("defender должен быть объектом");
  if (d.characteristics !== undefined && !isRecord(d.characteristics)) fail("defender.characteristics — объект");
  for (const c of ["ag", "ws"]) {
    const v = d.characteristics?.[c];
    if (v !== undefined && !Number.isFinite(v)) fail(`characteristics.${c} должен быть числом: ${v}`);
  }
  if (d.agB !== undefined && (!Number.isInteger(d.agB) || d.agB < 0)) fail(`defender.agB должен быть целым ≥ 0: ${d.agB}`);
  if (d.skills !== undefined && !isRecord(d.skills)) fail("defender.skills — объект");
  for (const s of ["dodge", "parry"]) optInt(d.skills?.[s], `skills.${s}`, 0, 4);
  for (const k of ["isComrade", "stunned", "frenzied", "surprised", "unaware", "hasNaturalWeapon"]) optionalBool(d[k], `defender.${k}`);
  optInt(d.legsLost, "defender.legsLost", 0, 2);
  if (d.grants !== undefined && !isRecord(d.grants)) fail("defender.grants — объект");
  for (const g of ["battleRage", "counterAttack"]) optionalBool(d.grants?.[g], `grants.${g}`);
  if (d.engagedWith !== undefined && (!Array.isArray(d.engagedWith) || !d.engagedWith.every(isStr))) fail("defender.engagedWith — массив строк");
  if (d.meleeWeapons !== undefined && !Array.isArray(d.meleeWeapons)) fail("defender.meleeWeapons — массив");
  const seenIds = new Set(); // B-025: дубликат id молча разрешался (бралось первое совпадение) — теперь ошибка данных
  for (const w of d.meleeWeapons ?? []) {
    if (!w || typeof w !== "object" || Array.isArray(w)) fail("meleeWeapons: оружие — объект");
    if (!isStr(w.id)) fail("meleeWeapons: id — непустая строка");
    if (seenIds.has(w.id)) fail(`meleeWeapons: дубликат id "${w.id}" — ошибка данных (B-025)`);
    seenIds.add(w.id);
    optionalBool(w.canWield, "meleeWeapons[].canWield");
    optionalBool(w.natural, "meleeWeapons[].natural");
    if (w.traits !== undefined && !isRecord(w.traits)) fail("meleeWeapons[].traits — объект");
    for (const t of WEAPON_TRAITS) optionalBool(w.traits?.[t], `meleeWeapons[].traits.${t}`);
  }
  if (d.evasionBonus !== undefined && !Number.isFinite(d.evasionBonus)) fail(`defender.evasionBonus должен быть числом (B-025): ${d.evasionBonus}`);
  if (d.state !== undefined && !isRecord(d.state)) fail("defender.state — объект");
  optionalBool(d.state?.counterAttackUsedThisTurn, "state.counterAttackUsedThisTurn");
}

/** Производные счётчики попаданий по `hitList`: `hits = { self, comrade }` (п. 0). */
function hitsOf(a) {
  const hits = { self: 0, comrade: 0 };
  for (const h of a.hitList) hits[h.target]++;
  return hits;
}

/** Оружие, которым можно парировать (п. 1.10): из `meleeWeapons` — кроме `natural` [Ц15], `unwieldy` [Ц17]
 * и `canWield: false` (`OW-COMBAT-QUALITY-USE` п. 4, предмет остаётся в руках — руки заняты);
 * `'unarmed'` [Ц6] — только если `meleeWeapons` пуст и нет `hasNaturalWeapon` (D-063). */
function parryWeapons(defender) {
  const list = defender.meleeWeapons ?? [];
  const weapons = list
    .filter((w) => w.natural !== true && w.traits?.unwieldy !== true && w.canWield !== false)
    .map((w) => w.id);
  if (weapons.length > 0) return { weapons, reason: null };
  if (list.length === 0 && defender.hasNaturalWeapon !== true) return { weapons: ["unarmed"], reason: null };
  return { weapons: [], reason: "NO_PARRY_WEAPON" };
}

/** Причина запрета п. 1 для умения; `null` — избегание допустимо. Общие проверки 1–4, затем
 * уклонение 5–6 или парирование 5–10; первая сработавшая даёт `reason`. */
function denyReason(attack, defender, hits, skill) {
  if (defender.isComrade === true) return "NO_REACTION"; // реакций у товарищей нет (OW-COMBAT-ACTIONS)
  if (hits.self + hits.comrade === 0) return "NO_HITS"; // избегают попаданий успешной атаки [Ц1][Ц9]
  if (defender.surprised === true) return "SURPRISED"; // эффективная внезапность для этой атаки (п. 0) [Ц1]
  if (defender.unaware === true) return "UNAWARE"; // персонаж должен знать об атаке [Ц1]
  if (defender.stunned === true) return "STUNNED"; // оглушённые не реагируют [Ц27]
  if (skill === "dodge") {
    if ((attack.noDodge ?? []).length > 0) return "UNEVADABLE"; // [Ц25][Ц29]
    if ((defender.legsLost ?? 0) >= 1) return "LOST_LEG"; // потеря стопы/ноги: «Уклонения» нет [Ц28]
    return null;
  }
  if ((attack.noParry ?? []).length > 0) return "UNEVADABLE"; // [Ц25][Ц29]
  if (attack.mode === "ranged" || attack.area === true) return "RANGED"; // от стрельбы — только уклонение [Ц2][Ц7]
  if (!(defender.engagedWith ?? []).includes(attack.attackerId)) return "NOT_ENGAGED"; // [Ц7]
  if (attack.attackerWeapon?.flexible === true) return "FLEXIBLE"; // удары «Гибкого» не парируются [Ц16]
  if (defender.frenzied === true && defender.grants?.battleRage !== true) return "FRENZY"; // [Ц23][Ц22]
  return parryWeapons(defender).reason;
}

/**
 * Автоматический провал уклонения от атаки по площади (п. 1.7): выйти за границу нельзя
 * (`exitDistance > agB`) или манёвр ограничен (`constrained`) — тест «автоматически проваливается» [Ц4].
 * Для не-area атаки — `false`. Здесь же проверяется форма сведений области (п. 0).
 */
function areaAutoFail(attack, area, defender) {
  if (attack.area !== true) return false;
  if (!isRecord(area)) fail("area-атака: нужен объект { exitDistance, constrained? } (п. 0)");
  if (!Number.isFinite(area.exitDistance) || area.exitDistance < 0) fail(`area.exitDistance должен быть числом ≥ 0: ${area.exitDistance}`);
  optionalBool(area.constrained, "area.constrained");
  if (!Number.isInteger(defender.agB) || defender.agB < 0) fail(`defender.agB (граница области в метрах) должен быть целым ≥ 0: ${defender.agB}`);
  return area.exitDistance > defender.agB || area.constrained === true;
}

/** Форма сведений области п. 0 (D-149/C-076: заданный area — форма всего входа, проверяется
 * до веток denyReason/автопровала, а не только для area-атак). */
function assertArea(area) {
  if (!isRecord(area)) fail("area — объект { exitDistance, constrained? } (п. 0)");
  if (!Number.isFinite(area.exitDistance) || area.exitDistance < 0) fail(`area.exitDistance должен быть числом ≥ 0: ${area.exitDistance}`);
  optionalBool(area.constrained, "area.constrained");
}

/** Выбор п. 0: форма, запрет п. 1 (`allowed: false`) и оружие не из `weapons` — `RangeError`. */
function assertChoice(attack, defender, choice, hits) {
  if (!choice || typeof choice !== "object" || Array.isArray(choice)) fail("choice должен быть объектом { skill, weaponId? }");
  if (!SKILLS.has(choice.skill)) fail(`choice.skill: ${choice.skill} (dodge | parry)`);
  const reason = denyReason(attack, defender, hits, choice.skill);
  if (reason) fail(`избегание недоступно (${reason}): выбор, запрещённый п. 1`);
  const knownWeapon = (id) => id === "unarmed" || (defender.meleeWeapons ?? []).some((w) => w.id === id);
  if (choice.weaponId !== undefined && !isStr(choice.weaponId)) fail("choice.weaponId — id оружия или 'unarmed'");
  if (choice.weaponId !== undefined && !knownWeapon(choice.weaponId)) fail(`неизвестный weaponId: ${choice.weaponId}`);
  if (choice.skill === "parry") {
    if (choice.weaponId === undefined) fail("choice.weaponId обязателен при парировании (п. 0)");
    if (!parryWeapons(defender).weapons.includes(choice.weaponId)) fail(`оружие не из weapons (п. 1): ${choice.weaponId}`);
  }
  return choice;
}

/**
 * Допустимость избегания (п. 1). Выход: `{ dodge: { allowed, reason?, autoFail? }, parry: { allowed, reason?, weapons? } }`.
 * Проверки в порядке карточки; первая сработавшая даёт `reason`. Права реакции (`canReact`,
 * `OW-COMBAT-ACTIONS`) проверяет вызывающая сторона до этого вызова. Форма входа (`RangeError`)
 * проверяется до п. 1 — до заявления и расхода реакции.
 * @rule OW-COMBAT-EVASION
 * @see Only War — Книга правил/08 Бой/Действия/Избегание атаки (Evasion).md — с. 238: внезапность, знание об атаке, уклонение от атаки по площади
 * @see Only War — Книга правил/04 Умения/24 Парирование (Ближний бой) (Parry).md — с. 120: только ближний бой и вовлечённый враг
 * @see Only War — Книга правил/04 Умения/32 Уклонение (Ловкость) (Dodge).md — с. 125: уклонение от дальнего и ближнего боя
 * @see Only War — Книга правил/08 Бой/08 Бой без оружия.md — с. 244–245: безоружные атаки парируются
 * @param {object} attack атака (п. 0): `{ id, attackerId, mode, area, hitList, storm, attackerWeapon, noDodge, noParry }`
 * @param {object} defender защищающийся (п. 0); `surprised` — готовый `effectiveSurprised` для этой атаки
 * @param {{exitDistance: number, constrained?: boolean}} [area] сведения области для `area`-атаки (п. 0)
 * @returns {{dodge: {allowed: boolean, reason?: string, autoFail?: true}, parry: {allowed: boolean, reason?: string, weapons?: string[]}}}
 * @throws {RangeError} неверная форма входа (до п. 1, от исхода теста не зависит)
 */
export function evasionOptions(attack, defender, area) {
  assertAttack(attack);
  assertDefender(defender);
  if (area !== undefined) assertArea(area); // D-149: форма заданной area — до веток п. 1
  const hits = hitsOf(attack);
  const dodgeReason = denyReason(attack, defender, hits, "dodge");
  let dodge;
  if (dodgeReason) dodge = { allowed: false, reason: dodgeReason };
  else if (areaAutoFail(attack, area, defender)) dodge = { allowed: true, autoFail: true };
  else dodge = { allowed: true };
  const parryReason = denyReason(attack, defender, hits, "parry");
  const pw = parryWeapons(defender);
  const parry = parryReason
    ? (parryReason === "NO_PARRY_WEAPON" ? { allowed: false, reason: parryReason, weapons: [] } : { allowed: false, reason: parryReason })
    : { allowed: true, weapons: pw.weapons };
  return { dodge, parry };
}

/**
 * Цель теста (п. 2). Выход: `{ characteristic, value, modifiers: [{ source, value }] }`, где `value` —
 * итог п. 2 («цель N» кейсов: характеристика + ограниченная суммой пределом ±60 (D-016, `OW-CORE-DIFFICULTY`)
 * величина модификаторов), `characteristic` — `'ag'` для уклонения и `'ws'` для парирования (`OW-SKILL-LIST`).
 * Сложность теста — средняя (+0) [Ц2]; модификаторы: ранг (`OW-SKILL-RANKS`, ранг 0 — −20), `guarded` +10
 * при `evasionBonus` [Ц30], особенности только оружия парирования (D-063): `balanced` +10 [Ц20],
 * `unbalanced` −10 [Ц18], `defensive` +15 [Ц19]; у `'unarmed'` модификаторов оружия нет. Штрафы атаки
 * неосновной рукой и одновременной атаки двумя оружиями к парированию не применяются [Ц11].
 * `external[]` — внешние модификаторы (условия боя, таланты, приказы, психосилы), передаются как есть.
 * @rule OW-COMBAT-EVASION
 * @see Only War — Книга правил/08 Бой/Действия/Избегание атаки (Evasion).md — с. 238: «сложность теста – средняя (+0)»
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Сбалансированное (Balanced).md — +10 к парированию
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Несбалансированное (Unbalanced).md — −10 к парированию
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Оборонительное (Defensive).md — +15 к парированию
 * @param {object} attack атака (п. 0)
 * @param {object} defender защищающийся (п. 0)
 * @param {{skill: 'dodge'|'parry', weaponId?: string}} choice выбор игрока; `weaponId` обязателен при `parry`
 * @param {Array<{source: string, value: number}>} [external] внешние модификаторы
 * @returns {{characteristic: 'ag'|'ws', value: number, modifiers: Array<{source: string, value: number}>}}
 * @throws {RangeError} неверная форма входа, выбор, запрещённый п. 1, оружие не из `weapons`, ранг вне 0…4
 */
export function evasionTarget(attack, defender, choice, external = []) {
  assertAttack(attack);
  assertDefender(defender);
  external = optionalArray(external, "external"); // B-064/C-067: отсутствие → [], явный null/запись/примитив — RangeError
  const hits = hitsOf(attack);
  const { skill, weaponId } = assertChoice(attack, defender, choice, hits);
  const characteristic = skill === "dodge" ? "ag" : "ws";
  const characteristicValue = defender.characteristics?.[characteristic];
  if (!Number.isFinite(characteristicValue)) fail(`characteristics.${characteristic} должен быть числом: ${characteristicValue}`);
  const modifiers = [{ source: "rank", value: skillRankModifier(defender.skills?.[skill]) }];
  if (defender.evasionBonus) modifiers.push({ source: "guarded", value: GUARDED_EVASION_BONUS });
  if (skill === "parry" && weaponId !== "unarmed") {
    const weapon = defender.meleeWeapons.find((w) => w.id === weaponId);
    if (weapon.traits?.balanced === true) modifiers.push({ source: "balanced", value: BALANCED_BONUS });
    if (weapon.traits?.unbalanced === true) modifiers.push({ source: "unbalanced", value: UNBALANCED_PENALTY });
    if (weapon.traits?.defensive === true) modifiers.push({ source: "defensive", value: DEFENSIVE_BONUS });
  }
  for (const e of external) {
    if (!e || typeof e !== "object" || Array.isArray(e) || !isStr(e.source) || !Number.isFinite(e.value)) {
      fail("external: элементы — { source: строка, value: число }");
    }
    modifiers.push({ source: e.source, value: e.value });
  }
  const { total } = sumModifiers(modifiers.map((m) => m.value));
  return { characteristic, value: characteristicValue + total, modifiers };
}

/**
 * Тест (п. 3). `autoFail` (п. 1.7) — `{ success: false, dos: 0, dof: 0 }` без броска; 01 его не отменяет:
 * теста нет, есть автоматический провал [Ц4]. Иначе — `OW-CORE-AUTO-SUCCESS-FAILURE` (01 — успех,
 * 100 — провал, D-014) и `OW-CORE-DEGREES`, при успехе `dos ≥ 1`. Замены и перебросы теста
 * («Предчувствие беды», приказы) — карточки-владельцы: они получают `{ success, dos }` и передают его в п. 4.
 * @rule OW-COMBAT-EVASION
 * @see Only War — Книга правил/08 Бой/Действия/Избегание атаки (Evasion).md — с. 238: тест «Уклонения» автоматически проваливается
 * @see Only War — Книга правил/07 Психосилы/Прорицание/Предчувствие беды (Foreboding).md — психосила вместо теста избегания
 * @param {number} target цель теста — `value` из `evasionTarget`
 * @param {number} [roll] к100 бросок (1–100); не нужен при `autoFail`
 * @param {boolean} [autoFail=false] автоматический провал (п. 1.7)
 * @returns {{success: boolean, dos: number, dof: number}}
 * @throws {RangeError} цель не число, бросок вне 1–100
 */
export function evasionTest(target, roll, autoFail = false) {
  if (!Number.isInteger(target)) fail(`цель теста должна быть целым числом: ${target}`); // B-025: нецелая цель — ошибка данных
  if (autoFail !== false && autoFail !== true) fail(`autoFail должен быть boolean: ${autoFail}`);
  if (autoFail === true) return { success: false, dos: 0, dof: 0 };
  const r = resolveRolledTest(roll, target);
  return { success: r.success, dos: r.dos, dof: r.dof };
}

/** Какие попадания сняты (D-065): `removeIds` — ровно `n` различных `hitId` из атаки (выбор игрока,
 * в том числе попадание в товарища [Ц13]); без него — последние `n` в порядке `hitList` (предвыбор интерфейса).
 * Неверное число, повтор или неизвестный `hitId` — `RangeError`; при `n = total` выбор не нужен. */
function chooseRemoved(hitList, ids, n, removeIds) {
  if (removeIds === undefined) return ids.slice(Math.max(0, ids.length - n));
  if (!Array.isArray(removeIds) || removeIds.length !== n) fail(`removeIds: ровно ${n} различных hitId (снято будет ${n})`);
  const seen = new Set();
  for (const id of removeIds) {
    if (!ids.includes(id)) fail(`removeIds: hitId вне атаки: ${id}`);
    if (seen.has(id)) fail(`removeIds: повтор hitId: ${id}`);
    seen.add(id);
  }
  return [...removeIds];
}

/** Силовое поле (п. 4.5) [Ц21]: парирование успешным тестом оружием с `powerField` против melee-атаки
 * оружием врага без `powerField`, `natural` [Ц15], `warp`, `unbreakable` («Небывало прочное», D-063 [Ц33]).
 * Тогда обязателен `breakRoll` (к100): `destroyed = breakRoll ≤ 75`. Иначе `{ check: false }`. */
function powerFieldCheck(attack, defender, weaponId, breakRoll) {
  const weapon = weaponId === "unarmed" ? undefined : defender.meleeWeapons.find((w) => w.id === weaponId);
  if (weapon?.traits?.powerField !== true) return { check: false };
  const aw = attack.attackerWeapon;
  if (attack.mode !== "melee" || aw === null || aw === undefined) return { check: false };
  if (aw.powerField === true || aw.natural === true || aw.warp === true || aw.unbreakable === true) return { check: false };
  if (breakRoll === undefined) fail("powerField: нужен breakRoll (к100) [Ц21]");
  if (!Number.isInteger(breakRoll) || breakRoll < 1 || breakRoll > 100) fail(`breakRoll должен быть целым 1–100: ${breakRoll}`);
  return { check: true, destroyed: breakRoll <= POWER_FIELD_BREAK };
}

/** «Контратака» (п. 4.6) [Ц24]: после успешного парирования при гранте и неиспользованном праве хода.
 * Модификатор действия — только −20 (D-063), попадание одно, раз за ход. */
function counterAttackOf(attack, defender, choice, test) {
  const usable = defender.grants?.counterAttack === true
    && choice.skill === "parry"
    && test.success === true
    && defender.state?.counterAttackUsedThisTurn !== true;
  if (!usable) return { allowed: false };
  return { allowed: true, targetId: attack.attackerId, weaponId: choice.weaponId, modifier: COUNTER_ATTACK_MODIFIER, maxHits: 1, free: true };
}

/**
 * Результат избегания (п. 4). Выход: `{ negatedIds, remainingIds, negated, remaining, leftArea, powerField,
 * counterAttack }`. `negatedIds`/`remainingIds` — `hitId` в исходном порядке `hitList`; оставшиеся попадания
 * сохраняют `hitId` и `zone` (серия зон не пересчитывается, D-054), `hitIndex` для бронебойности нумерует
 * карточка атаки после всех реакций (D-054). Провал — ничего не снято [Ц1]. Атака по площади, успех
 * (только уклонение) — `leftArea: true`, сняты все попадания [Ц4]. Остальные атаки, успех: `total = 1` —
 * снято единственное попадание [Ц1][Ц9]; иначе `min(total, dos × k)`, `k = 2` при «Штурмовом» [Ц5], иначе 1
 * (любая атака с несколькими попаданиями: «Молотящее», подавление, психический обстрел — D-063).
 * Проверка силового поля не зависит от того, все ли попадания сняты.
 * @rule OW-COMBAT-EVASION
 * @see Only War — Книга правил/08 Бой/Действия/Избегание атаки (Evasion).md — с. 238–239: ступени снимают попадания, «Штурмовое», атаки по площади
 * @see Only War — Книга правил/04 Умения/24 Парирование (Ближний бой) (Parry).md — с. 120: ступень блокирует одно попадание
 * @see Only War — Книга правил/08 Бой/20 Атаки по товарищам.md — с. 261: реакции отменяют и попадание в товарища
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Силовое поле (Power Field).md — с. 168: 75% уничтожить оружие врага
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Контратака (Counter Attack).md — с. 139: атака парировавшего
 * @param {object} attack атака (п. 0)
 * @param {object} defender защищающийся (п. 0)
 * @param {{skill: 'dodge'|'parry', weaponId?: string}} choice выбор игрока
 * @param {{success: boolean, dos: number}} test выход `evasionTest` или готовый `{ success, dos }` владельца замены/переброса
 * @param {{removeIds?: string[], breakRoll?: number}} [opts] выбор снимаемых попаданий (D-065) и бросок силового поля
 * @returns {{negatedIds: string[], remainingIds: string[], negated: {self: number, comrade: number},
 *   remaining: {self: number, comrade: number}, leftArea: boolean, powerField: {check: boolean, destroyed?: boolean},
 *   counterAttack: {allowed: boolean, targetId?: string, weaponId?: string, modifier?: number, maxHits?: number, free?: boolean}}}
 * @throws {RangeError} неверная форма входа, выбор, запрещённый п. 1, неверный `removeIds`/`breakRoll`
 */
export function applyEvasion(attack, defender, choice, test, opts = {}) {
  assertAttack(attack);
  assertDefender(defender);
  const hits = hitsOf(attack);
  const { skill, weaponId } = assertChoice(attack, defender, choice, hits);
  if (!test || typeof test !== "object" || Array.isArray(test) || typeof test.success !== "boolean") fail("test: { success: boolean, dos: number } (п. 3)");
  if (!Number.isInteger(test.dos) || test.dos < 0) fail(`test.dos должен быть целым ≥ 0: ${test.dos}`);
  if (test.success && test.dos < 1) fail("успешный тест даёт dos ≥ 1 (OW-CORE-DEGREES)");
  if (!test.success && test.dos !== 0) fail("провальный тест имеет dos = 0");
  if (!opts || typeof opts !== "object" || Array.isArray(opts)) fail("opts должен быть объектом { removeIds?, breakRoll? }");
  if (opts.removeIds !== undefined && (!Array.isArray(opts.removeIds) || !opts.removeIds.every(isStr))) {
    fail("opts.removeIds — массив hitId (строк)"); // D-149: форма заданного opts до веток; состав — chooseRemoved
  }
  if (opts.breakRoll !== undefined && (!Number.isInteger(opts.breakRoll) || opts.breakRoll < 1 || opts.breakRoll > 100)) {
    fail(`opts.breakRoll должен быть целым 1–100: ${opts.breakRoll}`); // D-149: форма до веток; использование — powerFieldCheck
  }
  const ids = attack.hitList.map((h) => h.hitId);
  const total = hits.self + hits.comrade;
  let negatedIds = [];
  let leftArea = false;
  if (test.success === true) {
    if (attack.area === true) {
      // Атака по площади, успех (только уклонение): выход за границу области — сняты все попадания [Ц4];
      // попадание в товарища у area-атаки исключено формой входа (п. 0) [Ц14]
      leftArea = true;
      negatedIds = [...ids];
    } else {
      const k = attack.storm === true ? STORM_HITS_PER_DEGREE : 1;
      const n = total === 1 ? 1 : Math.min(total, test.dos * k);
      negatedIds = chooseRemoved(attack.hitList, ids, n, opts.removeIds);
    }
  }
  const negatedSet = new Set(negatedIds);
  const remainingIds = ids.filter((id) => !negatedSet.has(id));
  const count = (list) => {
    const byId = new Map(attack.hitList.map((h) => [h.hitId, h.target]));
    return {
      self: list.filter((id) => byId.get(id) === "self").length,
      comrade: list.filter((id) => byId.get(id) === "comrade").length,
    };
  };
  return {
    negatedIds,
    remainingIds,
    negated: count(negatedIds),
    remaining: count(remainingIds),
    leftArea,
    powerField: skill === "parry" && test.success === true ? powerFieldCheck(attack, defender, weaponId, opts.breakRoll) : { check: false },
    counterAttack: counterAttackOf(attack, defender, choice, test),
  };
}
