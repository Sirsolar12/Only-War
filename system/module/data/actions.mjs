/**
 * Боевые действия (OW-COMBAT-ACTIONS): каталог Таблицы 8-1, проверка хода, реакции, модификаторы теста атаки,
 * требования к действию, число попаданий одиночных и ближних атак. Очереди — `burst-hits.mjs`.
 * Ошибки правил возвращаются кодами (`{ code, index?, reason? }`), ошибки данных — `RangeError`.
 */

import { requireObject, optionalObject, optionalArray, optionalBool, requireRecord } from "./validate.mjs";

const T = (type, subtypes, extra = {}) => ({ type, subtypes, ...extra });
/** Подтипы «по способу атаки»: добавляется `mode` действия (`melee` / `ranged`). */
const BY_MODE = "byMode";
/** Подтипы «по входу» (психосила, «Другие действия»). */
const INPUT = "input";

/**
 * Каталог действий (Таблица 8-1 с поправками D-055). `type: null` — переменный тип (`allowedTypes`).
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/05 Использование действий.md — Таблица 8-1 «Действия в бою»
 * @see Only War — Книга правил/08 Бой/Действия/Выжидание (Delay).md — полное действие (D-055)
 * @see Only War — Книга правил/08 Бой/Действия/Прыжок (Jump or Leap).md — частичное действие (D-055)
 */
export const ACTION_CATALOG = Object.freeze({
  run: T("full", ["move"]),
  allOut: T("full", ["attack", "melee"]),
  delay: T("full", ["misc"]),
  move: T(null, ["move"], { allowedTypes: ["half", "full"] }),
  fullAuto: T("half", ["attack", "ranged"]),
  grapple: T(null, ["attack", "melee"], { allowedTypes: ["half", "full"] }),
  defensiveStance: T("full", ["concentration", "melee"]),
  evasion: T("reaction", null, { subtypesBySkill: { dodge: ["move"], parry: ["melee"] } }),
  useSkill: T(null, ["misc"], { allowedTypes: ["half", "full", "extended"] }),
  overwatch: T("full", ["attack", "concentration", "ranged"]),
  semiAuto: T("half", ["attack", "ranged"]),
  manoeuvre: T("half", ["melee", "move"]),
  lightning: T("half", ["attack", "melee"]),
  charge: T("full", ["attack", "move", "melee"]),
  calledShot: T("full", ["attack", "concentration", BY_MODE]),
  stun: T("full", ["attack", "melee"]),
  suppressingFire: T("full", ["attack", "ranged"]),
  guarded: T("half", ["concentration", BY_MODE]),
  disengage: T("full", ["move"]),
  reload: T(null, ["misc"], { allowedTypes: ["half", "full", "extended"] }),
  ready: T("half", ["misc"]),
  standUp: T("half", ["move"]),
  aim: T(null, ["concentration"], { allowedTypes: ["half", "full"] }),
  jump: T("half", ["move"]),
  knockDown: T("half", ["attack", "melee"]),
  focusPower: T(null, INPUT, { allowedTypes: ["free", "half", "full", "extended", "reaction"] }),
  standardAttack: T("half", ["attack", BY_MODE]),
  swift: T("half", ["attack", "melee"]),
  tacticalAdvance: T("full", ["concentration", "move"]),
  brace: T("half", ["misc"]),
  feint: T("half", ["melee"]),
  followMove: T("half", ["move"]),
  other: T(null, INPUT, { allowedTypes: ["free", "half", "full", "extended", "reaction"] }),
});

const TYPES = new Set(["free", "half", "full", "extended", "reaction"]);
const MODES = new Set(["melee", "ranged"]);
const ACTION_GRANTS = new Set(["typeOverride", "extraAction"]);
const CRIT = "crit-8-17";
const PAIR_LIST = new Set(["standardAttack", "swift", "lightning", "semiAuto", "fullAuto"]);
const SUSTAIN = new Set([null, "free", "half", "full"]);
// п. 12 — принуждение галлюцинации (D-132 «д», D-133, D-134, D-135): строки Таблицы 6-7 с обязательным действием
const COMPULSION_ROWS = new Set([3, 4, 6, 0]);
const HELD_MODES = new Set(["ranged", "melee", "none"]);
const ROW3_EXCLUDED = new Set(["overwatch", "stun", "grapple"]); // не атака окружения (вывод D-133)
const ROW0_EXCLUDED = new Set(["overwatch", "stun", "grapple", "knockDown", "suppressingFire"]); // нужен обычный урон по ноге
const ROW4_MOVE = new Set(["move", "run", "disengage", "tacticalAdvance"]); // строка 4 — эффективный тип full
const ROW6_MOVE = new Set(["move", "run", "disengage", "tacticalAdvance", "jump"]); // строка 6 — любой тип

const fail = (msg) => { throw new RangeError(msg); };
const isStr = (v) => typeof v === "string" && v.length > 0;
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x)) && b.every((x) => a.includes(x));

/**
 * Эффективные подтипы действия каталога (п. 1, п. 2.0): постоянные; «по способу атаки» (`BY_MODE`, добавляется
 * `mode`); «по входу» (`INPUT`, `subtypes` записи); по умению реакции (кейс 53z2): `evasion` при `skill: 'dodge'`
 * → `move`, при `'parry'` → `melee` (Таблица 8-1), без умения или с неизвестным — `RangeError`; концентрация
 * «Использования умения». Подтип `evasion` — реакция на атаку соответствующим умением: уклонение — движение,
 * парирование — ближний бой.
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/05 Использование действий.md — Таблица 8-1 «Действия в бою»: уклонение (передвижение), парирование (ближний бой)
 * @param {string} id
 * @param {object} a действие / вход: `{ mode?, subtypes?, concentration?, skill? }`
 * @returns {string[]}
 * @throws {RangeError} неизвестное действие; `evasion` без `skill` `'dodge'`/`'parry'`; `subtypes` не массив при `INPUT`
 */
export function catalogSubtypes(id, a) {
  a = requireRecord(a, "catalogSubtypes.a"); // Q-266 R4: null/массив — RangeError
  const c = ACTION_CATALOG[id];
  if (!c) fail(`неизвестное действие ${id}`);
  if (c.subtypesBySkill) {
    const by = c.subtypesBySkill[a?.skill];
    if (!by) fail(`${id}: подтип по умению — нужен skill 'dodge' | 'parry': ${a?.skill}`);
    return [...by];
  }
  optionalBool(a.concentration, "catalogSubtypes.a.concentration"); // Q-266 R4/C-076: флаг — boolean при заданном (D-149)
  if (c.subtypes === INPUT) {
    if (a.subtypes !== undefined && !Array.isArray(a.subtypes)) fail(`${id}: subtypes — массив`);
    return [...(a.subtypes ?? [])];
  }
  const out = [];
  for (const s of c.subtypes) {
    if (s === BY_MODE) { if (a.mode !== undefined) out.push(a.mode); } else out.push(s);
  }
  if (id === "useSkill" && a.concentration === true) out.push("concentration");
  return out;
}

function grantKey(g) {
  return [g.source, g.id, g.item ?? null, g.source === CRIT ? g.instance : null].join("\u0000");
}

function validateGrants(grants) {
  if (!Array.isArray(grants)) fail("grants — массив");
  const seen = new Set();
  let twoWeaponCount = 0;
  for (const g of grants) {
    if (!g || !isStr(g.kind)) fail("грант без kind");
    if (g.kind === "whirlwind") {
      if (!Array.isArray(g.engaged) || g.engaged.length === 0) fail("«Вихрь смерти»: engaged — непустой список");
      if (!Number.isInteger(g.maxAttacks) || g.maxAttacks < 1 || g.maxAttacks > g.engaged.length) fail(`«Вихрь смерти»: maxAttacks ${g.maxAttacks} вне 1…${g.engaged.length}`);
    }
    if (g.kind === "twoWeapon") {
      twoWeaponCount += 1;
      if (g.attacks !== undefined) {
        // серия многорукого (D-138 «а», «б»; OW-COMBAT-CREATURE-TRAITS п. 2)
        if (g.source !== "multipleArms") fail("twoWeapon: attacks — только у серии многорукого (source 'multipleArms')");
        if (!Number.isInteger(g.attacks)) fail(`twoWeapon: attacks ${g.attacks} — целое`);
        if (g.attacks < 2) fail(`twoWeapon: attacks ${g.attacks} < 2`);
        if (!Array.isArray(g.items) || g.items.length < 2 || new Set(g.items).size !== g.items.length) fail("twoWeapon: items — k ≥ 2 различных id");
        if (g.attacks > g.items.length) fail(`twoWeapon: attacks ${g.attacks} > |items| ${g.items.length}`);
      } else if (!Array.isArray(g.items) || g.items.length !== 2 || g.items[0] === g.items[1]) {
        fail("twoWeapon: items — два разных предмета");
      }
      if (!Array.isArray(g.modes) || g.modes.length === 0 || !g.modes.every((m) => MODES.has(m))) fail("twoWeapon: modes ⊆ {melee, ranged}");
    }
    if (g.kind === "extraEvasion" && g.until !== undefined && !["round", "nextTurn"].includes(g.until)) fail(`extraEvasion.until: ${g.until}`);
    if (!ACTION_GRANTS.has(g.kind)) continue;
    if (!isStr(g.source) || !isStr(g.id)) fail(`грант ${g.kind}: source и id обязательны`);
    if (g.outsideBudget !== undefined && typeof g.outsideBudget !== "boolean") fail("outsideBudget не boolean");
    if (g.outsideLimit !== undefined) {
      if (g.outsideLimit !== true || g.source !== CRIT || g.outsideBudget !== true) fail("outsideLimit — только у crit-8-17 с outsideBudget");
    }
    if (g.source === CRIT && (!isStr(g.instance) || !isStr(g.item))) fail("грант crit-8-17: instance и item обязательны");
    if (g.kind === "typeOverride" && !ACTION_CATALOG[g.id]) fail(`typeOverride: ${g.id} не из каталога`);
    if (!TYPES.has(g.type)) fail(`грант ${g.source}/${g.id}: type ${g.type}`);
    if (g.kind === "extraAction" && !Array.isArray(g.subtypes)) fail(`extraAction ${g.source}/${g.id}: subtypes — массив`);
    if (g.testMod !== undefined) {
      // п. 2.0 (D-140 «а», B-004): модификатор действия по гранту — вместо каталожного в п. 4.1
      if (!Number.isInteger(g.testMod)) fail(`extraAction ${g.source}/${g.id}: testMod ${g.testMod} — целое`);
      if (!g.subtypes.includes("attack")) fail(`extraAction ${g.source}/${g.id}: testMod — только у гранта с подтипом attack`);
    }
    const k = grantKey(g);
    if (seen.has(k)) fail(`два гранта действий с одним ключом: ${g.source}/${g.id}/${g.item ?? "—"}`);
    seen.add(k);
  }
  if (twoWeaponCount > 1) fail("twoWeapon: больше одного гранта в ходу (выбор пары или серии — контроллер хода)");
}

function findActionGrant(a, grants, used) {
  const own = grants.filter((g) => ACTION_GRANTS.has(g.kind) && g.source === a.grant && g.id === a.id);
  if (own.length === 0) fail(`грант ${a.grant} на ${a.id} не выдан`);
  if (a.grant === CRIT && !isStr(a.instance)) fail("действие по гранту crit-8-17 без instance");
  const exact = a.item !== undefined
    ? own.find((g) => g.item === a.item && (a.grant !== CRIT || g.instance === a.instance)) : undefined;
  const general = own.find((g) => (g.item ?? null) === null);
  for (const g of [exact, general]) if (g && !used.has(grantKey(g))) return g;
  if (exact || general) fail(`повторная ссылка на грант ${a.grant}/${a.id}`);
  fail(`грант ${a.grant}/${a.id} не подходит предмету ${a.item ?? "—"}`);
}

function checkExtendedStart(a) {
  if (!Number.isInteger(a.halfActions) || a.halfActions < 3) fail(`${a.id}: длительное — halfActions целое ≥ 3 (${a.halfActions})`);
  if (!isStr(a.instance)) fail(`${a.id}: длительное без instance`);
}

/** Эффективный тип и подтипы одного действия (п. 2.0). */
function resolveAction(a, i, turn, used) {
  if (!a || typeof a !== "object" || Array.isArray(a) || !isStr(a.id)) fail(`действие ${i}: нет непустого строкового id (запись)`);
  if (a.mode !== undefined && !MODES.has(a.mode)) fail(`действие ${i}: mode ${a.mode}`);
  if (a.item !== undefined && !isStr(a.item)) fail(`действие ${i}: item — непустая строка`); // Q-266 R4/C-076: предмет (п. 4)
  // поля приёмов (п. 11)
  if (a.replaceAttack !== undefined && (a.replaceAttack !== "knockDown" || a.id !== "charge")) fail("replaceAttack — только 'knockDown' у charge");
  const meleeAttack = (a.id === "standardAttack" && a.mode === "melee") || (a.id === "charge" && a.replaceAttack === undefined);
  if (a.takedown && !meleeAttack) fail("takedown — только у ближней standardAttack или charge без replaceAttack");
  if (a.grapple === true && !meleeAttack) fail("grapple — только у ближней standardAttack или charge без replaceAttack");
  if (a.takedown && a.grapple === true) fail("takedown вместе с grapple");
  if (a.whirlwind && (a.replaceAttack !== undefined || a.takedown || a.grapple === true)) fail("приёмы с «Вихрем смерти» не сочетаются");
  if (a.pairItem !== undefined && (!["suppressingFire", "overwatch"].includes(a.id) || !isStr(a.item) || a.pairItem === a.item)) fail("pairItem — только у suppressingFire/overwatch, с item, не равный item");

  if (a.continue === true) {
    for (const k of ["type", "subtypes", "grant", "halfActions"]) if (a[k] !== undefined) fail(`продолжение: поле ${k} недопустимо`);
    const ex = turn.extended;
    if (!ex || ex.id !== a.id || ex.instance !== a.instance) fail(`продолжение ${a.id}/${a.instance}: нет такого длительного действия`);
    return { type: ex.halfActionsLeft >= 2 ? "full" : "half", subtypes: [...ex.subtypes], continuation: true };
  }
  if (a.grant !== undefined) {
    const g = findActionGrant(a, turn.grants, used);
    used.add(grantKey(g));
    if (g.kind === "typeOverride") {
      if (a.type !== undefined && a.type !== g.type) fail(`${a.id}: type ${a.type} ≠ type гранта ${g.type}`);
      if (a.subtypes !== undefined && ACTION_CATALOG[a.id].subtypes !== INPUT) fail(`${a.id}: subtypes у действия по typeOverride`);
      if (a.id === "reload") {
        if (!isStr(a.item)) fail("reload по гранту без item");
        if (g.type === "extended" && a.instance !== a.item) fail("reload: instance ≠ item");
      }
      if (g.type === "extended") checkExtendedStart(a);
      return { type: g.type, subtypes: catalogSubtypes(a.id, a), grant: g };
    }
    if (a.type !== undefined && a.type !== g.type) fail(`${a.id}: type ≠ гранта`);
    if (a.subtypes !== undefined && !sameSet(a.subtypes, g.subtypes)) fail(`${a.id}: subtypes ≠ гранта`);
    if (g.type === "extended") checkExtendedStart(a);
    return { type: g.type, subtypes: [...g.subtypes], grant: g, outsideBudget: g.outsideBudget === true, outsideLimit: g.outsideLimit === true };
  }
  if (a.whirlwind === true) {
    if (!turn.grants.some((g) => g.kind === "whirlwind")) fail("whirlwind без гранта «Вихря смерти»");
    if (a.id !== "standardAttack" || a.mode !== "melee") fail("«Вихрь смерти» — standardAttack с mode 'melee'");
    if (a.target === undefined) fail("атака «Вихря» без target");
    if (typeof a.targetEngaged !== "boolean") fail("атака «Вихря» без targetEngaged (bool)");
    if (a.type !== undefined && a.type !== "free" && a.type !== "half") fail(`атака «Вихря»: type ${a.type}`);
    return { type: a.type ?? "half", subtypes: ["attack", "melee"], whirlwindExtra: a.type === "free" };
  }
  const c = ACTION_CATALOG[a.id];
  if (!c) fail(`неизвестное действие ${a.id}`);
  let type;
  if (c.type) {
    if (a.type !== undefined && a.type !== c.type) fail(`${a.id}: type ${a.type} ≠ каталожного ${c.type}`);
    type = c.type;
  } else {
    if (!c.allowedTypes.includes(a.type)) fail(`${a.id}: type ${a.type} вне ${c.allowedTypes.join("/")}`);
    type = a.type;
  }
  if (type === "extended") checkExtendedStart(a);
  return { type, subtypes: catalogSubtypes(a.id, a) };
}

/**
 * Эффективная внезапность (п. 3): `surprisedThisRound` и нет гранта `surpriseExempt` без `scope`;
 * для атаки ближнего боя (`attackMode: 'melee'`) снимает и грант со `scope: 'meleeReactions'` («Два бойца»).
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/04 Как проходит бой.md — внезапность: захваченный врасплох не действует в первом раунде
 * @param {{surprisedThisRound?: boolean, grants?: object[]}} state
 * @param {'melee'|'ranged'} [attackMode]
 * @returns {boolean}
 */
export function effectiveSurprised(state, attackMode) {
  state = requireObject(state, "state"); // B-064/C-067: null/массив/примитив — RangeError
  const grants = optionalArray(state.grants, "state.grants"); // B-064/C-067: отсутствие → [], null/запись — RangeError
  assertStateGrants(grants); // Q-266 R4: элементы грантов — записи { kind: string }
  optionalBool(state.surprisedThisRound, "state.surprisedThisRound"); // Q-266 R4: boolean, не truthy
  if (attackMode !== undefined && !MODES.has(attackMode)) fail(`attackMode: ${attackMode} (melee | ranged)`); // Q-266 R4/C-076: п. 3
  if (!state.surprisedThisRound) return false;
  if (grants.some((g) => g.kind === "surpriseExempt" && g.scope === undefined)) return false;
  if (attackMode === "melee" && grants.some((g) => g.kind === "surpriseExempt" && g.scope === "meleeReactions")) return false;
  return true;
}

/** Элемент грантов состояния — запись со строковым kind; заданные поля — своих типов (Q-266 R4, D-149). */
function assertStateGrants(grants, name = "state.grants") {
  for (const g of optionalArray(grants, name)) {
    if (!g || typeof g !== "object" || Array.isArray(g) || !isStr(g.kind)) fail(`${name}: грант — запись { kind: string }`);
    for (const k of ["source", "scope", "until", "type", "id"]) if (g[k] !== undefined && !isStr(g[k])) fail(`${name}: ${g.kind}.${k} — непустая строка`);
    if (g.until !== undefined && !["round", "nextTurn", "state"].includes(g.until)) fail(`${name}: ${g.kind}.until: ${g.until} (round | nextTurn | state)`);
    if (g.subtypes !== undefined && (!Array.isArray(g.subtypes) || !g.subtypes.every(isStr))) fail(`${name}: ${g.kind}.subtypes — массив строк`);
  }
}

/** Форма состояния реакции (п. 3) — до семантических возвратов (D-149). */
function assertReactionState(state) {
  for (const k of ["isComrade", "ownTurn", "ownTurnDone", "surprisedThisRound", "defensiveStance", "allOut", "normalUsed"]) {
    optionalBool(state[k], `state.${k}`); // Q-266 R4: флаги состояния — boolean при заданном, не truthy
  }
  assertStateGrants(state.grants);
  const bans = optionalArray(state.reactionBans, "state.reactionBans");
  for (const b of bans) {
    if (!b || typeof b !== "object" || Array.isArray(b)) fail("state.reactionBans: запрет — запись");
    if (!isStr(b.source)) fail("state.reactionBans: source — непустая строка"); // Q-266 R4/C-076: { source, until } (п. 3)
    if (b.until !== undefined && !["round", "state"].includes(b.until)) fail(`reactionBans.until: ${b.until}`);
  }
  for (const name of ["usedExtra", "evadedAttacks"]) {
    for (const x of optionalArray(state[name], `state.${name}`)) if (!isStr(x)) fail(`state.${name}: элементы — непустые строки`);
  }
  if (state.lastAttack !== undefined) {
    const la = state.lastAttack;
    if (!la || typeof la !== "object" || Array.isArray(la)) fail("state.lastAttack — запись { attackId, id, success }");
    // заданные поля — своих типов (id обязателен только у lastAttack «Неистового натиска» — ветка сама)
    if (la.attackId !== undefined && !isStr(la.attackId)) fail("state.lastAttack: attackId — непустая строка");
    if (la.id !== undefined && !isStr(la.id)) fail("state.lastAttack: id — непустая строка");
    if (la.success !== undefined && typeof la.success !== "boolean") fail("state.lastAttack.success — boolean");
    if (la.mode !== undefined && !MODES.has(la.mode)) fail(`state.lastAttack.mode: ${la.mode}`);
  }
  if (state.actionsSinceAttack !== undefined && (!Number.isInteger(state.actionsSinceAttack) || state.actionsSinceAttack < 0)) {
    fail(`state.actionsSinceAttack должен быть целым ≥ 0: ${String(state.actionsSinceAttack)}`);
  }
}

/* ——— п. 12: принуждение галлюцинации (D-132 «д», D-133, D-134 «г», D-135) ——— */

/** Режим действия `m` для п. 12: подтип `melee` → ближний, `ranged` → дистанционный, «по способу атаки» → `action.mode`. @internal */
function actionModeOf(x, compelled) {
  if (x.subtypes.includes("melee")) return "melee";
  if (x.subtypes.includes("ranged")) return "ranged";
  if (x.grant?.kind === "extraAction") return undefined; // подтипы гранта явные — byMode каталога не применяется
  const c = ACTION_CATALOG[x.a.id];
  if (c && Array.isArray(c.subtypes) && c.subtypes.includes(BY_MODE)) {
    if (compelled && x.a.mode === undefined) fail("compelled-действие с byMode без mode (п. 12)");
    return x.a.mode;
  }
  return undefined;
}

/** Соответствие действия строке принуждения (п. 12; `compelled` — для RangeError по byMode без mode). @internal */
function rowConforms(comp, x, compelled = false) {
  const a = x.a;
  if (comp.row === 3) {
    return x.type === "full" && x.subtypes.includes("attack") && !ROW3_EXCLUDED.has(a.id)
      && actionModeOf(x, compelled) === (comp.held === "ranged" ? "ranged" : "melee");
  }
  if (comp.row === 0) {
    if (!x.subtypes.includes("attack") || ROW0_EXCLUDED.has(a.id)) return false;
    if (comp.held === "ranged") return true; // «стреляет … или бьёт подручным» — любой режим
    return actionModeOf(x, compelled) === "melee";
  }
  if (comp.row === 4) return comp.prone === true ? a.id === "standUp" : ROW4_MOVE.has(a.id) && x.type === "full";
  if (comp.row === 6) return comp.prone === true ? a.id === "standUp" : ROW6_MOVE.has(a.id);
  return false;
}

/** Поля приёмов на обязательной атаке строк 3/0 (D-134): захват/оглушение/сбивание/серия «Вихря»/замена — не та атака. @internal */
function compelledTrick(x) {
  const a = x.a;
  return a.grapple === true || a.takedown === true || a.whirlwind === true || a.replaceAttack !== undefined;
}

/** Кандидаты обязательного действия строки: каталог (в допустимых типах) + гранты `typeOverride`/`extraAction`. @internal */
function compulsionCandidates(comp, grants) {
  const out = [];
  if (comp.row === 3) {
    if (comp.held === "ranged") out.push({ id: "suppressingFire" }, { id: "calledShot", mode: "ranged" });
    else out.push({ id: "allOut" }, { id: "calledShot", mode: "melee" }, { id: "charge" });
  } else if (comp.row === 0) {
    if (comp.held === "ranged") {
      out.push({ id: "standardAttack", mode: "ranged" }, { id: "standardAttack", mode: "melee" },
        { id: "swift", mode: "melee" }, { id: "lightning", mode: "melee" }, { id: "semiAuto" }, { id: "fullAuto" },
        { id: "calledShot", mode: "ranged" }, { id: "calledShot", mode: "melee" }, { id: "charge" }, { id: "allOut" });
    } else {
      out.push({ id: "standardAttack", mode: "melee" }, { id: "swift", mode: "melee" }, { id: "lightning", mode: "melee" },
        { id: "calledShot", mode: "melee" }, { id: "charge" }, { id: "allOut" });
    }
  } else if (comp.row === 4) {
    if (comp.prone === true) out.push({ id: "standUp" });
    else out.push({ id: "move", type: "full" }, { id: "run" }, { id: "disengage" }, { id: "tacticalAdvance" });
  } else if (comp.row === 6) {
    if (comp.prone === true) out.push({ id: "standUp" });
    else out.push({ id: "move", type: "half" }, { id: "move", type: "full" }, { id: "run" }, { id: "disengage" }, { id: "tacticalAdvance" }, { id: "jump" });
  }
  for (const g of grants) {
    if (g.kind !== "typeOverride" && g.kind !== "extraAction") continue;
    const cdef = ACTION_CATALOG[g.id];
    const byMode = g.kind === "typeOverride" && cdef && Array.isArray(cdef.subtypes) && cdef.subtypes.includes(BY_MODE);
    if (byMode && (comp.row === 3 || comp.row === 0)) {
      const modes = comp.row === 3
        ? [comp.held === "ranged" ? "ranged" : "melee"]
        : comp.held === "ranged" ? ["ranged", "melee"] : ["melee"];
      for (const mode of modes) out.push({ id: g.id, grant: g.source, mode });
    } else out.push({ id: g.id, grant: g.source });
  }
  return out;
}

/** Ход `[кандидат]` проходит п. 2a (все элементы `actionCaps` сразу) — без кода `CAPPED`. @internal */
function candidatePassesCaps(cand, t) {
  const res = validateTurn({
    grants: t.grants, actionCaps: t.actionCaps, sustain: t.sustain, extended: t.extended,
    abandonExtended: t.abandonExtended, surprisedThisRound: false, actions: [cand],
  });
  return !res.errors.some((e) => e.code === "CAPPED");
}

/**
 * «Невозможность» п. 12 (вывод аналитика, D-134, D-135): требования нет, если нет кандидата строки,
 * для которого ход из одного действия проходит п. 2a с учётом реально выданных грантов; `cap: 'all'` —
 * не действует никогда; строка 6 в укрытии (`inCover: true`) — обязательного нет (D-135 «а»).
 * @internal
 */
function compulsionImpossible(comp, t) {
  if (comp.row === 6 && comp.inCover === true) return true;
  for (const cand of compulsionCandidates(comp, t.grants)) {
    let x;
    try {
      x = resolveAction(cand, 0, { grants: t.grants, extended: null }, new Set());
    } catch {
      continue; // кандидат не разрешается (грант не покрывает и т. п.) — не кандидат
    }
    if (!rowConforms(comp, { ...x, a: cand })) continue;
    if (candidatePassesCaps(cand, t)) return false;
  }
  return true;
}

/** Перемещающий кандидат строки 6 (`move`, `run`, `disengage`, `tacticalAdvance`, `jump`) из каталога и грантов. @internal */
function movementCandidates(grants) {
  const out = [{ id: "move", type: "half" }, { id: "move", type: "full" }, { id: "run" }, { id: "disengage" }, { id: "tacticalAdvance" }, { id: "jump" }];
  for (const g of grants) if (g.kind === "typeOverride" || g.kind === "extraAction") out.push({ id: g.id, grant: g.source });
  return out;
}

/**
 * Строка 6, `prone`: перемещение после подъёма обязательно, только если существует кандидат, для которого
 * ход `[этот standUp, кандидат]` проходит пп. 2 и 2a с учётом реальных входов хода (D-135).
 * @internal
 */
function movementAfterStandUpRequired(standUpAction, t) {
  // флаг `compelled` снимается: в проверку подставляется именно этот подъём (эффективный тип, грант),
  // пп. 2 и 2a — поле принуждения на результат не влияет
  const standUp = { ...standUpAction, compelled: undefined };
  for (const cand of movementCandidates(t.grants)) {
    if (!ROW6_MOVE.has(cand.id)) continue;
    try {
      const res = validateTurn({
        grants: t.grants, actionCaps: t.actionCaps, sustain: t.sustain, extended: t.extended,
        abandonExtended: t.abandonExtended, surprisedThisRound: false, actions: [standUp, cand],
      });
      if (!res.errors.some((e) => ["CAPPED", "FULL_PLUS_HALF", "TOO_MANY"].includes(e.code))) return true;
    } catch {
      // кандидат не разрешается — не кандидат
    }
  }
  return false;
}

/**
 * Проверка хода (п. 2): бюджет «полное или два частичных», ограничения состояний, разные частичные, пара оружий,
 * лимит подтипов, длительные действия, «Выжидание», «Осторожная атака», «Вихрь смерти», поля приёмов.
 * Сверх контракта карточки выход несёт эффекты хода для п. 3 / п. 4: `delayedHalf`, `evasionBonus`, `allOut`, `defensiveStance` —
 * только при `ok: true` (эффекты ошибочного хода не выдаются, применять можно после проверки `ok`).
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/05 Использование действий.md — полное или два разных частичных; один подтип атаки и концентрации
 * @see Only War — Книга правил/08 Бой/04 Как проходит бой.md — внезапность; действие целиком в своём ходу
 * @see Only War — Книга правил/08 Бой/Действия/Выжидание (Delay).md — одно частичное позже, до своего хода
 * @see Only War — Книга правил/08 Бой/Действия/Осторожная атака (Guarded Action).md — −10 к тестам атаки хода, +10 к избеганию
 * @see Only War — Книга правил/08 Бой/Действия/Перезарядка (Reload).md — перезарядка дольше раунда — длительное действие
 * @see Only War — Книга правил/08 Бой/Действия/Подготовка (Ready).md — два раза для разных предметов
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Парное оружие (Two Weapon Wielder).md — пара — одно действие
 * @param {object} turn `{ actions, grants, surprisedThisRound, extended, abandonExtended, sustain, actionCaps, compulsion }`
 *   `compulsion` — `null` (по умолчанию) или принуждение галлюцинации `{ row, held?, inCover?, prone? }` (п. 12,
 *   D-132 «д»…D-135; `held` обязателен для строк 3 и 0); обязательное действие помечается `compelled: true`
 * @returns {{ok: boolean, errors: Array<{code: string, index?: number}>, extended: object|null, completed: object|null,
 *   delayedHalf: boolean, evasionBonus: number, allOut: boolean, defensiveStance: boolean}}
 * @throws {RangeError} ошибки данных карточки
 */
export function validateTurn(turn) {
  if (!turn || typeof turn !== "object" || Array.isArray(turn)) fail("turn — запись { actions, ... }"); // Q-266 R4/C-076: декорированный массив вместо записи (D-149)
  const t = { grants: [], extended: null, sustain: null, actionCaps: [], abandonExtended: false, compulsion: null, ...turn };
  if (!Array.isArray(t.actions)) fail("actions — массив");
  validateGrants(t.grants);
  if (!SUSTAIN.has(t.sustain)) fail(`sustain: ${t.sustain}`);
  if (!Array.isArray(t.actionCaps)) fail("actionCaps — массив");
  for (const c of t.actionCaps) {
    if (!c || typeof c !== "object" || Array.isArray(c)) fail("actionCaps: элемент — запись { source, cap, only? }"); // Q-266 R4
    if (!isStr(c.source)) fail("actionCaps.source — непустая строка"); // Q-266 R4/C-076: { source, cap, only? } (п. 2a)
    if (!["none", "oneHalf", "all"].includes(c?.cap)) fail(`actionCaps.cap: ${c?.cap} (none | oneHalf | all)`); // 'all' — D-133, B-049
    if (c.only !== undefined && (!Array.isArray(c.only) || !c.only.every(isStr))) fail("actionCaps.only — массив строк");
  }
  optionalBool(t.abandonExtended, "abandonExtended"); // Q-266 R4/C-076: флаг — boolean при заданном
  if (t.extended !== undefined && t.extended !== null) { // п. 6: форма заданного длительного действия (D-149)
    if (!t.extended || typeof t.extended !== "object" || Array.isArray(t.extended)) fail("extended — запись { id, instance, halfActionsLeft, subtypes }");
    if (!isStr(t.extended.id) || !isStr(t.extended.instance)) fail("extended.id/instance — непустые строки");
    if (!Number.isInteger(t.extended.halfActionsLeft) || t.extended.halfActionsLeft < 0) fail("extended.halfActionsLeft — целое ≥ 0"); // Q-266 R4/C-076
    if (!Array.isArray(t.extended.subtypes) || !t.extended.subtypes.every(isStr)) fail("extended.subtypes — массив строк");
  }
  const comp = t.compulsion ?? null;
  if (comp !== null) {
    if (!comp || typeof comp !== "object" || Array.isArray(comp)) fail("compulsion — объект { row, held?, inCover?, prone? }");
    if (!COMPULSION_ROWS.has(comp.row)) fail(`compulsion.row: ${comp.row} (3 | 4 | 6 | 0)`);
    if ((comp.row === 3 || comp.row === 0) && !HELD_MODES.has(comp.held)) {
      fail(`compulsion.held: ${comp.held} ('ranged' | 'melee' | 'none') — обязателен для строк 3 и 0`);
    }
    if (comp.inCover !== undefined && typeof comp.inCover !== "boolean") fail(`compulsion.inCover должен быть boolean: ${comp.inCover}`);
    if (comp.prone !== undefined && typeof comp.prone !== "boolean") fail(`compulsion.prone должен быть boolean: ${comp.prone}`);
  }
  let compelledCount = 0;
  for (const a of t.actions) {
    if (a?.compelled === undefined) continue;
    if (typeof a.compelled !== "boolean") fail(`compelled должен быть boolean: ${a.compelled}`);
    if (a.compelled !== true) continue;
    compelledCount += 1;
    if (compelledCount > 1) fail("compelled: true — только у одного действия хода (п. 12)");
    // «по способу атаки» у обязательного действия: mode обязателен (п. 12); грант extraAction задаёт
    // подтипы сам — byMode каталога к нему не применяется
    const viaExtra = a.grant !== undefined && t.grants.some((g) => g.kind === "extraAction" && g.source === a.grant && g.id === a.id);
    const cdef = ACTION_CATALOG[a.id];
    if (!viaExtra && cdef && Array.isArray(cdef.subtypes) && cdef.subtypes.includes(BY_MODE) && a.mode === undefined) {
      fail(`compelled-действие ${a.id} с byMode без mode (п. 12)`);
    }
  }
  if (compelledCount > 0 && comp === null) fail("compelled без compulsion (п. 12)");
  const used = new Set();
  const acts = t.actions.map((a, i) => ({ a, i, ...resolveAction(a, i, t, used) }));
  const errors = [];
  const err = (code, index) => errors.push(index === undefined ? { code } : { code, index });
  const nonFree = (x) => x.type !== "free" && x.type !== "reaction";
  const base = { extended: t.extended, completed: null, delayedHalf: false, evasionBonus: 0, allOut: false, defensiveStance: false };

  // п. 1
  if (acts.length > 0 && effectiveSurprised(t)) return { ok: false, errors: [{ code: "SURPRISED" }], ...base };

  // п. 6 — длительное действие в процессе
  let extended = t.extended;
  let completed = null;
  const cont = acts.find((x) => x.continuation);
  if (t.extended) {
    const firstNonFree = acts.find(nonFree);
    if (cont) {
      if (t.extended.halfActionsLeft < 2 && firstNonFree !== cont) err("BUSY_EXTENDED", firstNonFree.i);
      const left = Math.max(0, t.extended.halfActionsLeft - 2);
      extended = left === 0 ? null : { ...t.extended, halfActionsLeft: left };
      if (left === 0) completed = { id: t.extended.id, instance: t.extended.instance };
    } else if (firstNonFree) {
      if (t.abandonExtended) extended = null;
      else err("BUSY_EXTENDED", firstNonFree.i);
    }
  }
  const starts = acts.filter((x) => x.type === "extended");
  for (const s of starts) {
    extended = { id: s.a.id, instance: s.a.instance, subtypes: [...s.subtypes], halfActionsLeft: s.a.halfActions - 2 };
    completed = null;
  }

  // п. 3a — пары и серия многорукого: вторая атака `offhand` и `pairItem`
  const twoWeapon = t.grants.find((g) => g.kind === "twoWeapon");
  const series = twoWeapon && twoWeapon.attacks !== undefined ? twoWeapon : null;
  const modeOf = (x, fallback) => x.a.mode ?? (x.subtypes.includes("melee") ? "melee" : x.subtypes.includes("ranged") ? "ranged" : fallback);
  if (series) {
    // «Серия многорукого» (D-138 «а», «б»; OW-COMBAT-CREATURE-TRAITS п. 2): первая атака из закрытого
    // списка (эффективный тип half, melee), затем до N − 1 атак `offhand` подряд — каждое из того же
    // списка, все `item` различны и входят в `items` (совпадение со всем множеством не требуется);
    // вся серия — одно частичное действие (pairSecond) и одна атака лимита п. 4
    const SERIES_LIST = new Set(["standardAttack", "swift", "lightning"]);
    const inSeries = (x) => SERIES_LIST.has(x.a.id) && x.type === "half" && isStr(x.a.item)
      && series.items.includes(x.a.item) && series.modes.includes(modeOf(x, "melee"));
    const used = new Set();
    let offCount = 0;
    let open = false; // предыдущее действие — атака открытой серии
    let done = false; // серия прервана не-серийным действием — вторая серия в ходу запрещена
    for (const x of acts) {
      if (x.a.offhand) {
        const ok = open && !done && inSeries(x) && !used.has(x.a.item) && offCount < series.attacks - 1;
        if (!ok) err("TWO_WEAPON", x.i);
        if (ok) {
          used.add(x.a.item);
          offCount += 1;
        }
        x.pairSecond = true;
      } else {
        if (open) done = true;
        if (!done && inSeries(x) && !used.has(x.a.item)) {
          used.add(x.a.item);
          open = true;
        } else open = false;
      }
    }
  }
  for (const x of acts) {
    if (x.a.offhand && !series) {
      const prev = acts[x.i - 1];
      const ok = twoWeapon && prev && !prev.a.offhand && PAIR_LIST.has(prev.a.id) && prev.type === "half" && PAIR_LIST.has(x.a.id)
        && isStr(prev.a.item) && isStr(x.a.item) && prev.a.item !== x.a.item && sameSet([prev.a.item, x.a.item], twoWeapon.items)
        && twoWeapon.modes.includes(modeOf(prev)) && twoWeapon.modes.includes(modeOf(x, modeOf(prev)));
      if (!ok) err("TWO_WEAPON", x.i);
      x.pairSecond = true;
    }
    if (x.a.pairItem !== undefined) {
      const ok = twoWeapon && sameSet([x.a.item, x.a.pairItem], twoWeapon.items)
        && (x.a.id === "suppressingFire" ? sameSet(twoWeapon.modes, ["ranged"]) : twoWeapon.modes.includes("ranged"));
      if (!ok) err("TWO_WEAPON", x.i);
    }
  }

  // п. 2 — бюджет
  const budget = acts.filter((x) => nonFree(x) && !x.outsideBudget && !x.pairSecond);
  const kinds = budget.map((x) => (x.type === "extended" ? "full" : x.type));
  if (t.sustain === "half" || t.sustain === "full") kinds.push(t.sustain);
  const fulls = kinds.filter((k) => k === "full").length;
  const halves = kinds.filter((k) => k === "half").length;
  if (fulls > 0 && halves > 0) err("FULL_PLUS_HALF");
  else if (fulls > 1 || halves > 2) err("TOO_MANY");

  // п. 2a — ограничения состояний
  for (const c of t.actionCaps) {
    const considered = acts.filter((x) => nonFree(x) && !x.pairSecond);
    // D-132/D-133 (B-049): `cap: 'all'` — ни одного действия вообще, включая свободные и вне бюджета,
    // и `sustain ≠ null`; реакции ограничивает `reactionBans`, не `actionCaps`
    if (c.cap === "all" && (acts.length > 0 || t.sustain !== null)) err("CAPPED");
    if (c.cap === "none" && (considered.length > 0 || kinds.length > 0)) err("CAPPED");
    if (c.cap === "oneHalf") {
      const counted = considered.filter((x) => !x.outsideBudget);
      const n = counted.length + (t.sustain === "half" || t.sustain === "full" ? 1 : 0);
      if (n > 1 || counted.some((x) => x.type !== "half") || t.sustain === "full") err("CAPPED");
    }
    if (c.only && considered.some((x) => !c.only.includes(x.a.id))) err("CAPPED");
  }

  // п. 12 — принуждение галлюцинации (D-132 «д», D-133, D-134 «г», D-135): CAPPED проверяется раньше COMPULSION
  const compelled = acts.find((x) => x.a.compelled === true);
  if (comp !== null && !effectiveSurprised(t) && !compulsionImpossible(comp, t)) {
    if (!compelled || compelled.i !== 0) err("COMPULSION"); // обязательное действие — первое (до свободных)
    else if (!rowConforms(comp, compelled, true) || ((comp.row === 3 || comp.row === 0) && compelledTrick(compelled))) {
      err("COMPULSION"); // не соответствует строке / поля приёмов на обязательной атаке
    } else if (comp.row === 6 && comp.prone === true) {
      // после подъёма — перемещающее к укрытию, но только если оно ещё допустимо (D-135)
      if (movementAfterStandUpRequired(compelled.a, t) && !acts.slice(1).some((x) => ROW6_MOVE.has(x.a.id))) err("COMPULSION");
    }
  }

  // п. 3 — разные частичные
  const halfActs = budget.filter((x) => x.type === "half");
  for (let j = 0; j < halfActs.length; j++) {
    for (let k = j + 1; k < halfActs.length; k++) {
      const p = halfActs[j], q = halfActs[k];
      if (p.a.id !== q.a.id) continue;
      if (p.a.id === "ready" && p.a.item !== undefined && q.a.item !== undefined && p.a.item !== q.a.item) continue;
      err("SAME_HALF", q.i);
    }
  }

  // п. 4 — лимит подтипов
  const limited = acts.filter((x) => x.type !== "reaction" && !x.whirlwindExtra && !x.pairSecond && !x.outsideLimit);
  if (limited.filter((x) => x.subtypes.includes("attack")).length > 1) err("ATTACK_LIMIT");
  if (limited.filter((x) => x.subtypes.includes("concentration")).length > 1) err("CONCENTRATION_LIMIT");

  // п. 8, п. 9
  const di = acts.findIndex((x) => x.a.id === "delay");
  if (di >= 0 && di < acts.length - 1) err("AFTER_DELAY", di + 1);
  acts.forEach((x) => {
    if (x.a.id === "guarded" && acts.slice(0, x.i).some((p) => p.subtypes.includes("attack"))) err("GUARDED_AFTER_ATTACK", x.i);
  });

  // п. 10 — «Вихрь смерти»
  const ww = acts.filter((x) => x.a.whirlwind === true);
  if (ww.length > 0) {
    const g = t.grants.find((q) => q.kind === "whirlwind");
    const firstIdx = ww.findIndex((x) => !x.whirlwindExtra);
    const bad = (x) => err("WHIRLWIND", x.i);
    if (firstIdx !== 0) bad(ww[0]);
    ww.slice(1).forEach((x) => { if (!x.whirlwindExtra) bad(x); });
    for (let j = 1; j < ww.length; j++) if (ww[j].i !== ww[j - 1].i + 1) bad(ww[j]);
    const seen = new Set();
    for (const x of ww) {
      if (seen.has(x.a.target) || !g.engaged.includes(x.a.target) || x.a.targetEngaged === false) bad(x);
      seen.add(x.a.target);
    }
    if (ww.length > g.maxAttacks) bad(ww[g.maxAttacks]);
    acts.forEach((x) => { if (["swift", "lightning"].includes(x.a.id) || x.a.offhand) bad(x); });
  }

  const uniq = [];
  for (const e of errors) if (!uniq.some((u) => u.code === e.code && u.index === e.index)) uniq.push(e);
  const ok = uniq.length === 0;
  return {
    ok,
    errors: uniq,
    extended: ok ? extended : t.extended,
    completed: ok ? completed : null,
    delayedHalf: ok && di >= 0,
    evasionBonus: ok && acts.some((x) => x.a.id === "guarded") ? 10 : 0,
    allOut: ok && acts.some((x) => x.a.id === "allOut"),
    defensiveStance: ok && acts.some((x) => x.a.id === "defensiveStance"),
  };
}

/**
 * Допустимость действия вне своего хода (п. 2a, D-133, B-049): элемент `cap: 'all'` действует весь
 * раунд, и владелец передаёт его при каждом действии вне своего хода (исполняемом без `validateTurn`).
 * Прочие значения `cap` и `only` действуют только на собственный ход и здесь игнорируются.
 * Потребители: «Отступление» получателя «Тактического отступления» (ORDERS п. 1.7), доп. атака 8-17/10+
 * вне своего хода (CRIT-IMPACT — `CAPPED` → атаки нет, грант сгорает, D-134 «а»), выстрел контроля
 * сектора (SUPPRESSION п. 3.2 — контроль не снимается, D-134 «б»), отложенное действие `useDelayedAction`
 * (право сохраняется, D-134 «б»).
 * @rule OW-COMBAT-ACTIONS
 * @param {{actionCaps?: Array<{source: string, cap: string, only?: string[]}>}} p
 * @returns {{ok: boolean, code?: string}} `{ ok: false, code: 'CAPPED' }` при элементе `cap: 'all'`, иначе `{ ok: true }`
 * @throws {RangeError} `actionCaps` не массив; `cap` вне {`none`, `oneHalf`, `all`}; `only` не массив строк
 */
export function canActOutOfTurn(p = {}) {
  if (p === null || typeof p !== "object" || Array.isArray(p)) fail("canActOutOfTurn — запись { actionCaps? }");
  const actionCaps = p.actionCaps === undefined ? [] : p.actionCaps;
  if (!Array.isArray(actionCaps)) fail("actionCaps — массив");
  for (const c of actionCaps) {
    if (!c || typeof c !== "object" || Array.isArray(c)) fail("actionCaps: элемент — запись { source, cap, only? }"); // Q-266 R4
    if (!isStr(c.source)) fail("actionCaps.source — непустая строка"); // Q-266 R4/C-076: { source, cap, only? } (п. 2a)
    if (!["none", "oneHalf", "all"].includes(c?.cap)) fail(`actionCaps.cap: ${c?.cap} (none | oneHalf | all)`);
    if (c.only !== undefined && (!Array.isArray(c.only) || !c.only.every(isStr))) fail("actionCaps.only — массив строк");
  }
  if (actionCaps.some((c) => c.cap === "all")) return { ok: false, code: "CAPPED" };
  return { ok: true };
}

/**
 * Отложенное частичное действие «Выжидания» (п. 8): одно `half` до начала своего хода; лимит подтипов п. 4 —
 * вместе с действиями хода, в котором было «Выжидание». Долг `cap: 'all'` закрывает и отложенное действие:
 * `CAPPED`, действие не совершается, право **сохраняется** и истекает как обычно (D-134 «б»).
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/Действия/Выжидание (Delay).md — одно частичное действие позже в раунде
 * @param {{delayedHalf: boolean, turnActions: object[], action: object, grants?: object[],
 *   actionCaps?: Array<{source: string, cap: string, only?: string[]}>}} p `actionCaps` — действующие
 *   ограничения этого раунда (п. 2a; долг «Спасителя» `cap: 'all'` — весь раунд, кейс 87)
 * @returns {{ok: boolean, errors: Array<{code: string, reason?: string}>, delayedHalf: boolean}}
 */
export function useDelayedAction(p = {}) {
  p = requireRecord(p, "useDelayedAction"); // Q-266 R4: null/декорированный массив — RangeError
  const { delayedHalf, turnActions, action, grants = [], actionCaps = [] } = p;
  if (typeof delayedHalf !== "boolean") fail("delayedHalf должен быть boolean"); // форма заданного — до возвратов (D-149)
  if (!Array.isArray(turnActions)) fail("turnActions — массив");
  validateGrants(grants); // Q-266 R4/C-076: форма заданного — до ранних возвратов (D-149)
  if (!action || typeof action !== "object" || Array.isArray(action) || !isStr(action.id)) fail("action: запись с непустым строковым id"); // Q-266 R4/C-076: форма до возвратов (D-149)
  if (action.mode !== undefined && !MODES.has(action.mode)) fail(`действие 0: mode ${action.mode}`); // Q-266 R4/C-076: форма до CAPPED (D-149)
  if (!Array.isArray(actionCaps)) fail("actionCaps — массив"); // B-064/C-067: null/запись — RangeError (Q-266 R4/C-076)
  for (const [i, a] of turnActions.entries()) { // форма элементов — до CAPPED-возврата (D-149); разрешение — ниже
    if (!a || typeof a !== "object" || Array.isArray(a) || !isStr(a.id)) fail(`действие ${i}: нет непустого строкового id (запись)`);
  }
  for (const c of actionCaps) { // форма actionCaps — до возвратов (D-149); лимит применяет canActOutOfTurn
    if (!c || typeof c !== "object" || Array.isArray(c)) fail("actionCaps: элемент — запись { source, cap, only? }");
    if (!isStr(c.source)) fail("actionCaps.source — непустая строка"); // Q-266 R4/C-076: { source, cap, only? } (п. 2a)
    if (!["none", "oneHalf", "all"].includes(c?.cap)) fail(`actionCaps.cap: ${c?.cap} (none | oneHalf | all)`);
    if (c.only !== undefined && (!Array.isArray(c.only) || !c.only.every(isStr))) fail("actionCaps.only — массив строк");
  }
  if (!delayedHalf) return { ok: false, errors: [{ code: "REQUIREMENT", reason: "noDelayedRight" }], delayedHalf: false };
  if (!canActOutOfTurn({ actionCaps }).ok) return { ok: false, errors: [{ code: "CAPPED" }], delayedHalf: true }; // право сохранено
  const used = new Set();
  const t = { grants, extended: null };
  const r = resolveAction(action, 0, t, used);
  if (r.type !== "half") return { ok: false, errors: [{ code: "REQUIREMENT", reason: "delayedHalfOnly" }], delayedHalf: true };
  const all = [...turnActions.map((a, i) => resolveAction(a, i, t, new Set())), r];
  const errors = [];
  if (all.filter((x) => x.subtypes.includes("attack")).length > 1) errors.push({ code: "ATTACK_LIMIT" });
  if (all.filter((x) => x.subtypes.includes("concentration")).length > 1) errors.push({ code: "CONCENTRATION_LIMIT" });
  return { ok: errors.length === 0, errors, delayedHalf: errors.length > 0 };
}

// ——— п. 3: реакции ———

function extraRights(state) {
  const out = [];
  if (state.defensiveStance && !(state.usedExtra ?? []).includes("stance")) out.push({ key: "stance", until: "nextTurn" });
  const ext = (state.grants ?? []).filter((g) => g.kind === "extraEvasion");
  const srcs = ext.map((g) => g.source);
  if (new Set(srcs).size !== srcs.length) fail("extraEvasion: источники должны различаться");
  for (const g of ext) {
    const until = g.until ?? "round";
    if (!["round", "nextTurn"].includes(until)) fail(`extraEvasion.until: ${g.until}`);
    const key = `extra:${g.source}`;
    if (!(state.usedExtra ?? []).includes(key)) out.push({ key, until });
  }
  // первым — сгорающее раньше: если свой ход в этом раунде уже прошёл, раньше кончится раунд
  const first = state.ownTurnDone ? "round" : "nextTurn";
  return out.sort((x, y) => (x.until === first ? 0 : 1) - (y.until === first ? 0 : 1));
}

/**
 * Можно ли совершить реакцию (п. 3) и какое право она расходует (`right`: `normal` | `stance` | `extra:<source>`).
 * Состояние: `{ isComrade, ownTurn, ownTurnDone, surprisedThisRound, grants, reactionBans, normalUsed, usedExtra[],
 * evadedAttacks[], defensiveStance, allOut, lastAttack, actionsSinceAttack }`.
 * Нарушения «только избегание» в «Защитной стойке» и «без избегания» после «Безоглядной атаки» — `REQUIREMENT`.
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/05 Использование действий.md — одна реакция в раунд, не в свой ход
 * @see Only War — Книга правил/08 Бой/Действия/Защитная стойка (Defensive Stance).md — дополнительная реакция, только избегание
 * @see Only War — Книга правил/08 Бой/Действия/Безоглядная атака (All Out Attack).md — до следующего хода нельзя уклоняться и парировать
 * @param {object} state
 * @param {{kind: string, skill?: 'dodge'|'parry', attackId?: string, attackMode?: 'melee'|'ranged'}} reaction
 * @returns {{ok: boolean, code?: string, reason?: string, right?: string}}
 * @throws {RangeError} неизвестный вид реакции; нет `attackMode` при гранте со `scope`; неверные запреты
 */
export function canReact(state, reaction) {
  state = requireObject(state, "state"); // B-064/C-067: null/массив/примитив — RangeError
  assertReactionState(state); // Q-266 R4/D-149: форма состояния — до семантических возвратов
  const grants = optionalArray(state.grants, "state.grants"); // B-064/C-067: отсутствие → [], null/запись — RangeError
  const bans = optionalArray(state.reactionBans, "state.reactionBans");
  for (const b of bans) if (b.until !== undefined && !["round", "state"].includes(b.until)) fail(`reactionBans.until: ${b.until}`);
  for (const g of grants) if (g.kind === "extraEvasion" && g.until !== undefined && !["round", "nextTurn"].includes(g.until)) fail(`extraEvasion.until: ${g.until}`);
  if (!reaction || typeof reaction !== "object" || Array.isArray(reaction)) fail("reaction — запись { kind, skill?, attackId, attackMode? }"); // Q-266 R4/C-076: форма реакции (D-149)
  const k = reaction.kind;
  if (!isStr(k)) fail(`reaction.kind: ${k}`); // п. 3: kind обязателен
  if ((k === "evasion" || k === "furiousAssault") && reaction.attackId !== undefined && !isStr(reaction.attackId)) fail(`reaction.attackId: ${reaction.attackId} — непустая строка`); // Q-266 R4/C-076: при заданном
  if (k === "evasion" && reaction.skill !== undefined && !["dodge", "parry"].includes(reaction.skill)) fail(`reaction.skill: ${reaction.skill} (dodge | parry)`); // п. 3
  let extraGrant = null;
  if (k === "furiousAssault") {
    if (!grants.some((g) => g.kind === "furiousAssault")) fail("«Неистовый натиск» без гранта");
  } else if (k !== "evasion") {
    extraGrant = grants.find((g) => g.kind === "extraAction" && g.type === "reaction" && g.id === k);
    if (!extraGrant) fail(`неизвестный вид реакции: ${k}`);
  }
  for (const g of grants) {
    // D-132 (B-050): `ownTurn` — bool, только у гранта реакции — иначе RangeError
    if (g.kind === "extraAction" && g.ownTurn !== undefined && (typeof g.ownTurn !== "boolean" || g.type !== "reaction")) {
      fail("extraAction.ownTurn: boolean, только у гранта type 'reaction'");
    }
  }
  if (k === "evasion" && reaction.attackMode === undefined && grants.some((g) => g.kind === "surpriseExempt" && g.scope !== undefined)) {
    fail("evasion: нужен attackMode при гранте surpriseExempt со scope");
  }
  if (reaction.attackMode !== undefined && !MODES.has(reaction.attackMode)) fail(`attackMode: ${reaction.attackMode}`);
  const no = (code, reason) => (reason ? { ok: false, code, reason } : { ok: false, code });
  if (state.isComrade) return no("NO_REACTION");
  if (bans.length > 0) return no("REACTION_BANNED");
  const mode = k === "evasion" ? reaction.attackMode : extraGrant?.subtypes?.includes("melee") ? "melee" : undefined;
  if (effectiveSurprised(state, mode)) return no("SURPRISED");
  // D-132 (B-050): грант реакции с `ownTurn: true` («Контрольный выстрел») снимает OWN_TURN
  if (state.ownTurn && k !== "furiousAssault" && extraGrant?.ownTurn !== true) return no("OWN_TURN");
  if (k === "evasion" && state.allOut) return no("REQUIREMENT", "allOutNoEvasion");
  if (k !== "evasion" && state.defensiveStance) return no("REQUIREMENT", "stanceEvasionOnly");
  if (k === "evasion" && (state.evadedAttacks ?? []).includes(reaction.attackId)) return no("SAME_ATTACK");
  if (k === "furiousAssault") {
    const la = state.lastAttack;
    if (!la || la.attackId !== reaction.attackId || la.id !== "allOut" || !la.success || (state.actionsSinceAttack ?? 0) !== 0) {
      return no("REQUIREMENT", "furiousAssault");
    }
  }
  if (extraGrant?.id === "overkill") {
    // «Контрольный выстрел» (D-132, B-050; МИ с. 90): требования как у «Неистового натиска» —
    // собственная успешная дистанционная атака, других действий после неё не было; работает и для
    // выстрела контроля сектора вне своего хода
    const la = state.lastAttack;
    if (!la || la.attackId !== reaction.attackId || la.mode !== "ranged" || la.success !== true || (state.actionsSinceAttack ?? 0) !== 0) {
      return no("REQUIREMENT", "overkill");
    }
  }
  if (!state.normalUsed) return { ok: true, right: "normal" };
  if (k === "evasion") {
    const r = extraRights(state)[0];
    if (r) return { ok: true, right: r.key };
  }
  return no("REACTION_SPENT");
}

/**
 * Израсходовать реакцию: новое состояние (вход не меняется).
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/05 Использование действий.md — одна реакция в раунд
 * @param {object} state
 * @param {object} reaction
 * @returns {object}
 * @throws {RangeError} реакция недопустима
 */
export function spendReaction(state, reaction) {
  const r = canReact(state, reaction);
  if (!r.ok) fail(`реакция недопустима: ${r.code}`);
  const s = { ...state, usedExtra: [...optionalArray(state.usedExtra, "state.usedExtra")],
    evadedAttacks: [...optionalArray(state.evadedAttacks, "state.evadedAttacks")] }; // B-064/C-067: null/запись — RangeError
  if (r.right === "normal") s.normalUsed = true; else s.usedExtra.push(r.right);
  if (reaction.kind === "evasion") {
    if (!isStr(reaction.attackId)) fail("reaction.attackId: обязателен для расхода избегания (п. 3)"); // Q-266 R4/C-076: читается всегда (D-149)
    s.evadedAttacks.push(reaction.attackId);
  }
  return s;
}

/**
 * Начало раунда (D-055): обычное право и права `until: 'round'` возвращаются, запреты `until: 'round'` снимаются.
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/05 Использование действий.md — реакция раз в раунд
 * @param {object} state
 * @returns {object}
 */
export function reactionRoundStart(state) {
  state = requireObject(state, "state"); // B-064/C-067
  assertReactionState(state); // Q-266 R4/D-149: элементы grants/usedExtra/reactionBans — записи
  const roundKeys = new Set(optionalArray(state.grants, "state.grants").filter((g) => g.kind === "extraEvasion" && (g.until ?? "round") === "round").map((g) => `extra:${g.source}`));
  return {
    ...state,
    normalUsed: false,
    ownTurnDone: false,
    evadedAttacks: [],
    usedExtra: optionalArray(state.usedExtra, "state.usedExtra").filter((k) => !roundKeys.has(k)),
    reactionBans: optionalArray(state.reactionBans, "state.reactionBans").filter((b) => b.until === "state"),
  };
}

/**
 * Начало своего хода: сгорают права «до следующего хода» (стойка, `extraEvasion until: 'nextTurn'`), запрет избегания
 * после «Безоглядной атаки».
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/Действия/Защитная стойка (Defensive Stance).md — до начала следующего хода
 * @param {object} state
 * @returns {object}
 */
export function reactionOwnTurnStart(state) {
  state = requireObject(state, "state"); // B-064/C-067
  assertReactionState(state); // Q-266 R4/D-149: элементы grants/usedExtra — записи
  const gone = new Set(optionalArray(state.grants, "state.grants").filter((g) => g.kind === "extraEvasion" && g.until === "nextTurn").map((g) => `extra:${g.source}`));
  gone.add("stance");
  return {
    ...state,
    defensiveStance: false,
    allOut: false,
    grants: optionalArray(state.grants, "state.grants").filter((g) => !(g.kind === "extraEvasion" && g.until === "nextTurn")),
    usedExtra: optionalArray(state.usedExtra, "state.usedExtra").filter((k) => !gone.has(k)),
  };
}

// ——— п. 4: модификаторы теста атаки ———

const ACTION_MOD = { standardAttack: 10, charge: 20, allOut: 30, semiAuto: 0, fullAuto: -10, swift: 0, lightning: -10, calledShot: -20, stun: -20, suppressingFire: -20 };
const FIXED_MODE = { charge: "melee", allOut: "melee", stun: "melee", swift: "melee", lightning: "melee", semiAuto: "ranged", fullAuto: "ranged", suppressingFire: "ranged", overwatch: "ranged" };
const BURSTS = new Set(["semiAuto", "fullAuto", "suppressingFire"]);

/**
 * Модификаторы теста атаки (п. 4) — список `{ source, value }`; сумма и предел ±60 — `OW-CORE-DIFFICULTY`.
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/Действия/Стандартная атака (Standard Attack).md — +10
 * @see Only War — Книга правил/08 Бой/Действия/Натиск (Charge).md — +20
 * @see Only War — Книга правил/08 Бой/Действия/Безоглядная атака (All Out Attack).md — +30
 * @see Only War — Книга правил/08 Бой/Действия/Объявленный выстрелудар (Called Shot).md — −20
 * @see Only War — Книга правил/08 Бой/Действия/Огонь на подавление (Suppressing Fire).md — −20
 * @see Only War — Книга правил/08 Бой/Действия/Прицеливание (Aim).md — +10 / +20 к следующей атаке
 * @see Only War — Книга правил/08 Бой/Действия/Установка тяжелого оружия (Brace Heavy Weapon).md — −30 без установки
 * @see Only War — Книга правил/08 Бой/Действия/Бег (Run).md — по бегущему: дальний −20, ближний +20
 * @see Only War — Книга правил/08 Бой/Действия/Защитная стойка (Defensive Stance).md — ближний бой по ней −20
 * @param {object} ctx `{ id, mode?, overwatchAction?, replaceAttack?, aim?, aimBonusSuppressed?, guardedThisTurn?,
 *   heavy?, braced?, grants?, grantTestMod?, target?: {running?, defensiveStance?, surprised?}, attackerSurprised?, originalModifiers? }`
 *   `grantTestMod` — модификатор действия по гранту `extraAction` с полем `testMod` (п. 2.0, п. 4.1 по гранту,
 *   D-140 «а»): элемент `{ source: 'action', value: grantTestMod }` вместо каталожного значения
 * @returns {Array<{source: string, value: number}>}
 * @throws {RangeError} `replaceAttack`; неизвестное действие; нет `mode`; неверный `aim`
 */
export function attackTestModifiers(ctx) {
  ctx = requireRecord(ctx, "ctx"); // Q-266 R4: декорированный массив вместо записи — RangeError
  const { id } = ctx;
  if (ctx.replaceAttack !== undefined) fail("натиск со сбиванием — тест Силы (OW-COMBAT-MANOEUVRES), не атака");
  // D-149/Q-266 R4: форма заданных полей — до веток (aim/overwatchAction/mode/флаги/списки)
  for (const k of ["guardedThisTurn", "aimBonusSuppressed", "heavy", "braced", "attackerSurprised"]) optionalBool(ctx[k], `ctx.${k}`);
  if (ctx.mode !== undefined && !MODES.has(ctx.mode)) fail(`mode: ${ctx.mode} (melee | ranged)`);
  if (ctx.overwatchAction !== undefined && !(["standardAttack", "semiAuto", "fullAuto"].includes(ctx.overwatchAction))) {
    fail(`overwatch: выбранное действие ${ctx.overwatchAction}`);
  }
  assertStateGrants(ctx.grants, "ctx.grants"); // элементы — записи { kind: string }
  if (ctx.originalModifiers !== undefined) {
    if (!Array.isArray(ctx.originalModifiers)) fail("furiousAssault: нужен список первоначальной атаки");
    for (const [i, m] of ctx.originalModifiers.entries()) {
      if (!m || typeof m !== "object" || Array.isArray(m) || !isStr(m.source) || !Number.isFinite(m.value)) {
        fail(`originalModifiers[${i}] — { source: строка, value: число }`);
      }
    }
  }
  if (id === "furiousAssault") {
    if (ctx.originalModifiers === undefined) fail("furiousAssault: нужен список первоначальной атаки");
    return ctx.originalModifiers.map((m) => ({ ...m }));
  }
  const aim = ctx.aim ?? null;
  if (![null, 10, 20].includes(aim)) fail(`aim: ${aim}`);
  let actionId = id;
  if (id === "overwatch") {
    if (!["standardAttack", "semiAuto", "fullAuto"].includes(ctx.overwatchAction)) fail(`overwatch: выбранное действие ${ctx.overwatchAction}`);
    actionId = ctx.overwatchAction;
  }
  if (!Object.hasOwn(ACTION_MOD, actionId)) fail(`нет атаки ${id}`);
  const mode = FIXED_MODE[id] ?? ctx.mode;
  if (!MODES.has(mode)) fail(`${id}: mode ${ctx.mode}`);
  let actionMod = ACTION_MOD[actionId];
  if (ctx.grantTestMod !== undefined) {
    // п. 4.1 по гранту (D-140 «а», B-004): вход ctx.grantTestMod — поле testMod гранта extraAction
    // (п. 2.0); пример «Огневой натиск»: свободная очередь на +0 вместо −10 длинной очереди
    if (!Number.isInteger(ctx.grantTestMod)) fail(`grantTestMod ${ctx.grantTestMod} — целое`);
    actionMod = ctx.grantTestMod;
  }
  const out = [{ source: "action", value: actionMod }];
  if (aim && id !== "allOut" && !ctx.aimBonusSuppressed) out.push({ source: "aim", value: aim });
  if (ctx.guardedThisTurn) out.push({ source: "guarded", value: -10 });
  if (mode === "ranged" && ctx.heavy && !ctx.braced) {
    const burst = BURSTS.has(actionId);
    if (!(burst && optionalArray(ctx.grants, "ctx.grants").some((g) => g.kind === "heavyBurstUnbraced"))) out.push({ source: "heavyUnbraced", value: -30 });
  }
  const tg = optionalObject(ctx.target, "ctx.target"); // B-064/C-067: отсутствие → {}, null/массив — RangeError
  optionalBool(tg.running, "ctx.target.running"); // Q-266 R4: флаги цели — boolean при заданном
  optionalBool(tg.defensiveStance, "ctx.target.defensiveStance");
  optionalBool(tg.surprised, "ctx.target.surprised");
  if (tg.running === true) out.push({ source: "targetRunning", value: mode === "ranged" ? -20 : 20 });
  if (tg.defensiveStance === true && mode === "melee") out.push({ source: "targetDefensiveStance", value: -20 });
  if (tg.surprised === true && !ctx.attackerSurprised) out.push({ source: "surprise", value: 30 });
  return out;
}

/**
 * Прицел и контроль сектора после события (п. 4.2, п. 5): `{ aim, overwatch }` → новое состояние и бонус,
 * применённый к атаке (`aimApplied`). События: `{ kind: 'aim', value }`, `{ kind: 'action', id, free?, attack?, pair? }`,
 * `{ kind: 'reaction', skill? }`, `{ kind: 'overwatchFire', pair? }`.
 * Протокол пары (п. 4.2, ревью кода Q-143): пара — одно действие, передаётся **одним** событием
 * `{ kind: 'action', attack: true, pair: true }`, а не двумя записями подряд; выданный `aimApplied` вызывающая
 * сторона передаёт в `attackTestModifiers` **обеих** атак пары; прицел сбрасывается после этого события.
 * Контроль сектора с `pairItem` — так же, одно событие `{ kind: 'overwatchFire', pair: true }` при срабатывании.
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/Действия/Прицеливание (Aim).md — к следующей атаке; сбивается другими действиями
 * @see Only War — Книга правил/08 Бой/Действия/Контроль сектора (Overwatch).md — прекращается любым другим действием или реакцией
 * @see Only War — Книга правил/08 Бой/09 Бой двумя руками.md — пара атак; прицел действует на обе (TWO-WEAPON, D-079 «е»)
 * @param {{aim: null|10|20, overwatch?: boolean}} st
 * @param {object} ev
 * @param {{lockOn?: boolean, aimBonusSuppressed?: boolean}} [o]
 * @returns {{aim: null|10|20, overwatch: boolean, aimApplied: number}}
 * @throws {RangeError} `pair` не boolean; событие пары без `attack: true`; контроль не объявлен
 */
export function aimAfter(st, ev, o = {}) {
  st = requireObject(st, "st"); // B-064/C-067: null/массив/примитив — RangeError
  o = optionalObject(o, "o"); // Q-266 R4: null/массив — RangeError
  optionalBool(st.overwatch, "st.overwatch"); // Q-266 R4: boolean при заданном, не truthy
  optionalBool(o.lockOn, "o.lockOn");
  optionalBool(o.aimBonusSuppressed, "o.aimBonusSuppressed");
  ev = requireRecord(ev, "ev"); // Q-266 R4: декорированный массив вместо события — RangeError
  if (ev.free !== undefined && typeof ev.free !== "boolean") fail(`ev.free: ${ev.free} — boolean`);
  if (ev.attack !== undefined && typeof ev.attack !== "boolean") fail(`ev.attack: ${ev.attack} — boolean`);
  if (ev.id !== undefined && !isStr(ev.id)) fail("ev.id — непустая строка");
  if (ev.skill !== undefined && !(["dodge", "parry"].includes(ev.skill))) fail(`ev.skill: ${ev.skill} (dodge | parry)`);
  const aim = st.aim ?? null;
  if (![null, 10, 20].includes(aim)) fail(`aim: ${aim}`);
  const keep = { aim, overwatch: st.overwatch === true, aimApplied: 0 }; // B-064/C-067: без приведения
  const reset = { aim: null, overwatch: false, aimApplied: 0 };
  const applied = (id) => (aim && id !== "allOut" && !o.aimBonusSuppressed ? aim : 0);
  const pairFlag = () => {
    if (ev.pair !== undefined && typeof ev.pair !== "boolean") fail(`pair: ${ev.pair}`);
    return ev.pair === true;
  };
  switch (ev?.kind) {
    case "aim":
      if (![10, 20].includes(ev.value)) fail(`прицел: ${ev.value}`);
      return { aim: ev.value, overwatch: false, aimApplied: 0 };
    case "action":
      if (!isStr(ev.id)) fail("ev.id — непустая строка"); // п. 4.2: { kind: 'action', id, ... } — id обязателен (Q-266 R4/C-076)
      if (ev.free) return keep;
      if (pairFlag() && ev.attack !== true) fail("пара: одно событие { kind: 'action', attack: true, pair: true } (п. 4.2)");
      if (ev.id === "overwatch") return { aim, overwatch: true, aimApplied: 0 };
      if (ev.attack) return { ...reset, aimApplied: applied(ev.id) };
      return reset;
    case "reaction":
      if (o.lockOn && ev.skill === "dodge") return keep;
      return reset;
    case "overwatchFire":
      if (!st.overwatch) fail("контроль сектора не объявлен");
      pairFlag();
      return { ...reset, aimApplied: applied("overwatch") };
    default:
      return fail(`событие прицела: ${ev?.kind}`);
  }
}

// ——— п. 5: требования ———

const rofOf = (w, m) => w?.rof?.[m] ?? 0;
const hasBurst = (w) => rofOf(w, "semi") > 0 || rofOf(w, "full") > 0;

/**
 * Требования к действию (п. 5): режимы огня, тяжёлое оружие без установки, таланты и оружие ближнего боя,
 * дистанция натиска. `ctx = { weapon: {rof: {single, semi, full}, melee?, heavy?, braced?, unbalanced?, unwieldy?},
 * pairWeapon?, unarmed?, talents?: string[], grants?, distance?, chargeMax?, overwatchAction? }`.
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/Действия/Короткая очередь (Semi-Auto Burst).md — оружие с режимом короткой очереди
 * @see Only War — Книга правил/08 Бой/Действия/Огонь на подавление (Suppressing Fire).md — короткая или длинная очередь
 * @see Only War — Книга правил/08 Бой/Действия/Молниеносная атака (Lightening Attack).md — талант; не «Несбалансированное» / «Громоздкое»
 * @see Only War — Книга правил/08 Бой/Действия/Стремительная атака (Swift Attack).md — талант; ближний бой
 * @see Only War — Книга правил/08 Бой/Действия/Натиск (Charge).md — не ближе 4 м
 * @param {string} id
 * @param {object} ctx
 * @returns {{ok: boolean, code?: 'REQUIREMENT', reason?: string}}
 */
export function canUseAction(id, ctx = {}) {
  ctx = optionalObject(ctx, "ctx"); // B-064/C-067: отсутствие → {}, null/массив — RangeError
  const no = (reason) => ({ ok: false, code: "REQUIREMENT", reason });
  // D-149/Q-266 R4: форма заданных полей — до семантических возвратов REQUIREMENT
  assertStateGrants(ctx.grants, "ctx.grants"); // элементы грантов — записи { kind: string }
  if (ctx.unarmed !== undefined && typeof ctx.unarmed !== "boolean") fail(`ctx.unarmed: ${ctx.unarmed} — boolean`);
  if (ctx.pairWeapon !== undefined) optionalObject(ctx.pairWeapon, "ctx.pairWeapon");
  if (ctx.overwatchAction !== undefined && !(["standardAttack", "semiAuto", "fullAuto"].includes(ctx.overwatchAction))) {
    fail(`overwatch: выбранное действие ${ctx.overwatchAction}`);
  }
  for (const k of ["distance", "chargeMax"]) {
    if (ctx[k] !== undefined && (typeof ctx[k] !== "number" || !Number.isFinite(ctx[k]))) fail(`ctx.${k} должен быть числом: ${String(ctx[k])}`);
  }
  if (ctx.talents !== undefined) {
    if (!Array.isArray(ctx.talents) || !ctx.talents.every(isStr)) fail("ctx.talents — массив строк");
  }
  const w = optionalObject(ctx.weapon, "ctx.weapon");
  for (const k of ["melee", "heavy", "braced", "unbalanced", "unwieldy"]) optionalBool(w[k], `ctx.weapon.${k}`); // Q-266 R4: флаги — boolean
  if (w.rof !== undefined) {
    if (!w.rof || typeof w.rof !== "object" || Array.isArray(w.rof)) fail("ctx.weapon.rof — запись { single, semi, full }");
    for (const k of ["single", "semi", "full"]) {
      // Q-266 R4/C-076: значение режима — число выстрелов (целое ≥ 0), флаг доступности (boolean, данные UI)
      // или null («режима нет», данные arsenal — tests/rules/ammo-special, tests/scenarios/decisions)
      const v = w.rof[k];
      if (v !== undefined && v !== null && typeof v !== "boolean" && (!Number.isInteger(v) || v < 0)) fail(`ctx.weapon.rof.${k}: ${v} — boolean, null или целое ≥ 0`);
    }
  }
  const heavyBlock = (weapon) => weapon?.heavy === true && weapon?.braced !== true && !optionalArray(ctx.grants, "ctx.grants").some((g) => g.kind === "heavyBurstUnbraced");
  const meleeOk = ctx.unarmed || w.melee;
  switch (id) {
    case "semiAuto":
    case "fullAuto":
      if (rofOf(w, id === "semiAuto" ? "semi" : "full") <= 0) return no("noFireMode");
      if (heavyBlock(w)) return no("heavyUnbraced");
      return { ok: true };
    case "suppressingFire":
      for (const x of ctx.pairWeapon ? [w, ctx.pairWeapon] : [w]) {
        if (!hasBurst(x)) return no("noBurst");
        if (heavyBlock(x)) return no("heavyUnbraced");
      }
      return { ok: true };
    case "overwatch":
      if (!["standardAttack", "semiAuto", "fullAuto"].includes(ctx.overwatchAction)) fail(`overwatch: выбранное действие ${ctx.overwatchAction}`);
      return ctx.overwatchAction === "standardAttack" ? { ok: true } : canUseAction(ctx.overwatchAction, { ...ctx, pairWeapon: undefined });
    case "swift":
    case "lightning":
      if (!optionalArray(ctx.talents, "ctx.talents").includes(id === "swift" ? "swiftAttack" : "lightningAttack")) return no("talent");
      if (!meleeOk) return no("melee");
      if (id === "lightning" && (w.unbalanced || w.unwieldy)) return no("unbalancedOrUnwieldy");
      return { ok: true };
    case "allOut":
    case "stun":
      return meleeOk ? { ok: true } : no("melee");
    case "charge":
      if (!meleeOk) return no("melee");
      if (typeof ctx.distance !== "number" || typeof ctx.chargeMax !== "number") fail("charge: distance и chargeMax обязательны");
      return ctx.distance >= 4 && ctx.distance <= ctx.chargeMax ? { ok: true } : no("distance");
    default:
      if (!ACTION_CATALOG[id]) fail(`неизвестное действие ${id}`);
      return { ok: true };
  }
}

// ——— п. 6: число попаданий ———

const HITS_TABLE = {
  standardAttack: ["melee", "ranged"], calledShot: ["melee", "ranged"],
  charge: ["melee"], allOut: ["melee"], stun: ["melee"], swift: ["melee"], lightning: ["melee"], furiousAssault: ["melee"],
  overwatch: ["ranged"], suppressingFire: ["ranged"],
};

/**
 * Число попаданий одиночных атак, стремительной / молниеносной и огня на подавление (п. 6). Очереди — `burstHits`.
 * Оглушение — ровно одно попадание при успехе, независимо от `hitMultiplier` («Молотящее» не удваивает;
 * бросок оглушения один — MANOEUVRES п. 4.3, кейс 33, D-069).
 * @rule OW-COMBAT-ACTIONS
 * @see Only War — Книга правил/08 Бой/Действия/Стандартная атака (Standard Attack).md — одно попадание
 * @see Only War — Книга правил/08 Бой/Действия/Стремительная атака (Swift Attack).md — доп. попадание за каждые две доп. ступени, не больше бонуса ББ
 * @see Only War — Книга правил/08 Бой/Действия/Молниеносная атака (Lightening Attack).md — попадание за каждую ступень, не больше бонуса ББ
 * @see Only War — Книга правил/08 Бой/Действия/Огонь на подавление (Suppressing Fire).md — доп. попадание за каждые две ступени, не больше режима
 * @see Only War — Книга правил/08 Бой/Действия/Оглушение (Stun).md — одно попадание, один бросок оглушения (D-069)
 * @param {string} id
 * @param {{mode: 'melee'|'ranged', success: boolean, dos?: number, wsBonus?: number, rof?: number, hitMultiplier: 1|2,
 *   whirlwind?: boolean, replaceAttack?: string}} ctx
 * @returns {number}
 * @throws {RangeError} сочетание вне таблицы п. 6, ошибки данных
 */
export function actionHits(id, ctx) {
  ctx = requireRecord(ctx, "ctx"); // Q-266 R4: декорированный массив вместо записи — RangeError
  if (ctx.replaceAttack !== undefined) fail("натиск со сбиванием: попаданий нет (OW-COMBAT-MANOEUVRES)");
  const modes = HITS_TABLE[id];
  if (!modes) fail(`${id}: очереди и прочие — не этой функцией`);
  if (!modes.includes(ctx.mode)) fail(`${id}: mode ${ctx.mode}`);
  if (![1, 2].includes(ctx.hitMultiplier)) fail(`hitMultiplier: ${ctx.hitMultiplier}`);
  if (ctx.mode === "melee") {
    if (ctx.rof !== undefined) fail("rof при mode 'melee'");
    if (!Number.isInteger(ctx.wsBonus) || ctx.wsBonus < 0) fail(`wsBonus: ${ctx.wsBonus}`);
  } else {
    if (!Number.isInteger(ctx.rof) || ctx.rof < 1) fail(`rof: ${ctx.rof}`);
    if (id !== "suppressingFire" && ctx.rof !== 1) fail(`${id}: одиночный выстрел — rof 1`);
  }
  if (ctx.whirlwind !== undefined && ctx.whirlwind !== false && !(ctx.whirlwind === true && id === "standardAttack" && ctx.mode === "melee")) {
    fail("whirlwind — только у ближней standardAttack");
  }
  if (typeof ctx.success !== "boolean") fail("success — boolean");
  if (!ctx.success) return 0;
  if (!Number.isInteger(ctx.dos) || ctx.dos < 1) fail(`dos: ${ctx.dos}`);
  const m = ctx.hitMultiplier;
  if (ctx.whirlwind) return 1;
  switch (id) {
    case "swift": return Math.max(1, Math.min(ctx.wsBonus, m * (1 + Math.floor((ctx.dos - 1) / 2))));
    case "lightning": return Math.max(1, Math.min(ctx.wsBonus, m * ctx.dos));
    case "suppressingFire": return Math.min(ctx.rof, m * (1 + Math.floor(ctx.dos / 2)));
    case "stun": return 1;
    default:
      if (m === 1) return 1;
      return ctx.mode === "melee" ? Math.max(1, Math.min(ctx.wsBonus, 2)) : Math.min(ctx.rof, 2);
  }
}
