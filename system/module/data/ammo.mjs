/**
 * Магазины, расход боеприпаса и перезарядка (OW-COMBAT-AMMO): стоимость атаки по режимам (п. 1), допуск и
 * списание по ветвям «интегрированное → внутренний запас → метательное → ранец → магазин» (п. 2, D-101 «а»),
 * метательное оружие (п. 2а), время перезарядки (п. 3, D-101 «в», D-117), смена магазина с сигналами
 * завершения (п. 4), «Максимальный режим» (п. 5), «Регулировка мощности» (п. 6), «Перезарядка» (п. 7),
 * подзарядка батарей (п. 8), интегрированное оружие (п. 9). Списание — при любом исходе атаки (D-101 «г»);
 * снятие осечки применяет результат `OW-COMBAT-JAMS` п. 4. Совместимость — по `ammoId`/`accepts` [Ц22].
 * @rule OW-COMBAT-AMMO
 */

const fail = (m) => { throw new RangeError(`${m} (OW-COMBAT-AMMO)`); };
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const optBool = (v, name) => { if (v !== undefined && v !== null && typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v === true; };
const intGE = (v, name, min) => { if (!Number.isInteger(v) || v < min) fail(`${name} должен быть целым ≥ ${min}: ${v}`); return v; };
const isStr = (v, name) => { if (typeof v !== "string" || v.length === 0) fail(`${name} — непустая строка: ${v}`); return v; };

/** Валидация магазина/ранца/внутреннего запаса `{ rounds }` (+ необязательные capacity/halved/fireCharged). */
function ammoSource(src, name) {
  if (!isObj(src)) fail(`${name} — объект { id, ammoId, rounds, ... }`);
  intGE(src.rounds, `${name}.rounds`, 0);
  if (src.capacity !== undefined) intGE(src.capacity, `${name}.capacity`, 0);
  optBool(src.halved, `${name}.halved`);
  optBool(src.fireCharged, `${name}.fireCharged`);
  return src;
}

const PER_SHOT = { low: 1, medium: 2, high: 4 };
const POWERS = new Set(["low", "medium", "high"]);

/**
 * Стоимость атаки (п. 1): `shots(mode) × stormMult × perShot`. Одиночный — 1 (если `rof.single`), короткая —
 * `rof.semi`, длинная — `rof.full` [Ц1]; режим с `null` недоступен — `MODE`. Огонь на подавление — выбранная
 * очередь [Ц16]. `stormMult` — 2 у «Штурмового» [Ц10]; `perShot`: «Максимальный режим» — 3 [Ц11], «Регулировка
 * мощности» — низкая 1 / средняя 2 / высокая 4 [Ц13], иначе 1; оба правила — произведение (вывод).
 * Потолок попаданий и «Спаренное» стоимость не меняют (`BURST-HITS`, QUALITY-USE).
 * @rule OW-COMBAT-AMMO
 * @see Only War — Книга правил/06 Арсенал/06 Оружие.md — с. 163: профили режимов и боезапас
 * @param {object} p `{ weapon, mode, storm?, maximal?, power?, suppression? }` — `mode` ∈ single|burst|full;
 *   `storm`/`maximal` — флаги применения правил этой атаки; `power` ∈ low|medium|high|null
 * @returns {{ok: true, cost: number}|{ok: false, code: 'MODE'}}
 * @throws {RangeError} неизвестный mode/power, rof вне формы
 */
export function ammoCost({ weapon, mode, storm = false, maximal = false, power = null, suppression = false } = {}) {
  if (!isObj(weapon)) fail("weapon — объект профиля");
  if (!isObj(weapon.rof)) fail("weapon.rof — { single, semi, full } [Ц1]");
  if (mode !== "single" && mode !== "burst" && mode !== "full") fail(`mode: ${mode} (single | burst | full)`);
  optBool(storm, "storm"); optBool(maximal, "maximal"); optBool(suppression, "suppression");
  if (power !== null && !POWERS.has(power)) fail(`power: ${power} (low | medium | high)`);
  const shots = mode === "single" ? (weapon.rof.single === true ? 1 : null)
    : mode === "burst" ? weapon.rof.semi
      : weapon.rof.full;
  if (shots === null || shots === undefined) return { ok: false, code: "MODE" }; // режим с null недоступен
  intGE(shots, "weapon.rof", 1);
  const stormMult = weapon.storm === true || storm === true ? 2 : 1;
  let perShot = 1;
  if (weapon.maximal === true && maximal === true) perShot *= 3; // [Ц11]
  if (power !== null) perShot *= PER_SHOT[power]; // [Ц13]
  return { ok: true, cost: shots * stormMult * perShot };
}

/**
 * Допуск и списание (п. 2, порядок ветвей — ревью Q-107/Q-116): (1) подключённое интегрированное лазерное
 * `infinite` — допуск всегда, `drawn = 0` [Ц18]; (1а) внутренний запас отключённого `internalReserve` [Ц20];
 * (2) метательное — `thrownAmmo` (отдельный путь п. 2а, здесь `RangeError`); (3) подключённый ранец `pack` [Ц8];
 * (4) вставленный магазин. Допуск: `source.rounds ≥ ammoCost`, иначе `NO_AMMO` (D-101 «а»). Списание —
 * `source.rounds −= cost` при **любом** исходе (D-101 «г»); `drawn` — фактически списано, `ammoSpent` —
 * израсходовано зарядов (его берёт `OW-COMBAT-JAMS` во всех ветвях). Одна атака — один источник.
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ weapon, mode, storm?, maximal?, power?, suppression?, weaponOn?, mag?, pack?, internalReserve? }`
 * @returns {{ok: true, code: null, source: 'infinite'|'internalReserve'|'pack'|'mag', drawn: number, ammoSpent: number}|
 *   {ok: false, code: 'NO_AMMO'|'MODE', source: null, drawn: 0, ammoSpent: 0}}
 * @throws {RangeError} weapon.thrown — метательный путь; неверные входы
 */
export function resolveAmmoDraw({ weapon, mode, storm = false, maximal = false, power = null, suppression = false, weaponOn = true, mag = null, pack = null, internalReserve = null } = {}) {
  if (!isObj(weapon)) fail("weapon — объект профиля");
  optBool(weaponOn, "weaponOn");
  if (weapon.thrown === true) fail("метательное оружие — путь thrownAmmo (п. 2а), не resolveAmmoDraw");
  const cost = ammoCost({ weapon, mode, storm, maximal, power, suppression });
  if (!cost.ok) return { ok: false, code: cost.code, source: null, drawn: 0, ammoSpent: 0 };
  if (weapon.infinite === true && weaponOn !== false) {
    return { ok: true, code: null, source: "infinite", drawn: 0, ammoSpent: cost.cost }; // ветвь 1 [Ц18]
  }
  if (weaponOn === false) {
    if (internalReserve === null || internalReserve === undefined) return { ok: false, code: "NO_AMMO", source: null, drawn: 0, ammoSpent: 0 };
    const reserve = ammoSource(internalReserve, "internalReserve");
    if (reserve.rounds < cost.cost) return { ok: false, code: "NO_AMMO", source: null, drawn: 0, ammoSpent: 0 };
    reserve.rounds -= cost.cost; // ветвь 1а [Ц20]
    return { ok: true, code: null, source: "internalReserve", drawn: cost.cost, ammoSpent: cost.cost };
  }
  if (pack !== null && pack !== undefined) {
    const src = ammoSource(pack, "pack");
    if (src.rounds < cost.cost) return { ok: false, code: "NO_AMMO", source: null, drawn: 0, ammoSpent: 0 };
    src.rounds -= cost.cost; // ветвь 3 [Ц8]
    return { ok: true, code: null, source: "pack", drawn: cost.cost, ammoSpent: cost.cost };
  }
  if (mag !== null && mag !== undefined) {
    const src = ammoSource(mag, "mag");
    if (src.rounds < cost.cost) return { ok: false, code: "NO_AMMO", source: null, drawn: 0, ammoSpent: 0 };
    src.rounds -= cost.cost; // ветвь 4
    return { ok: true, code: null, source: "mag", drawn: cost.cost, ammoSpent: cost.cost };
  }
  return { ok: false, code: "NO_AMMO", source: null, drawn: 0, ammoSpent: 0 }; // нет магазина и ранца
}

/**
 * Метательное оружие (п. 2а, ревью Q-107): магазина нет — источник предмет в руке; `ammoCost = 1`. Бросок
 * расходует **ровно один** предмет (он израсходован); `itemLost` от `OW-COMBAT-JAMS` п. 2.5 — это **тот же**
 * предмет, второго списания нет; метательный нож **не** уничтожается — лежит в точке падения. Предмет не в
 * руке — его надо выхватить (`OW-COMBAT-ACTIONS`) — `NOT_IN_HAND`.
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ inHand, gear, itemLost?, knife? }` — `gear` — число предметов в снаряжении
 * @returns {{ok: true, cost: 1, gearLeft: number, secondDraw: false, knifeAtLanding: boolean}|
 *   {ok: false, code: 'NOT_IN_HAND'}}
 * @throws {RangeError} неверные входы
 */
export function thrownAmmo({ inHand, gear, itemLost = false, knife = false } = {}) {
  if (inHand !== true) return { ok: false, code: "NOT_IN_HAND" }; // допуск — предмет в руке (выхват — ACTIONS)
  intGE(gear, "gear", 0);
  optBool(itemLost, "itemLost"); optBool(knife, "knife");
  return { ok: true, cost: 1, gearLeft: gear, secondDraw: false, knifeAtLanding: knife === true };
}

const RELOAD_STEPS = ["twin", "careful", "accelerated", "rapidReload"];

/**
 * Время перезарядки в полудействиях (п. 3, порядок D-101 «в» / D-117): профиль `ЧД` → 1, `ПД` → 2, `N ПД` →
 * `2N`, `-` → `null` (не перезаряжает) [Ц3]; «Спаренное» ×2 (шаг 2, D-098 «е»); «Тщательный уход и смазка»
 * `n + 1` (шаг 2а, D-117); «Ускорение перезарядки» `n > 1 ? n − 1 : n` (шаг 3, [Ц14]); «Быстрая перезарядка»
 * `floor(n / 2)` (шаг 4, [Ц15]). Иные изменения — `reloadAdjust[]` с указанием шага (`{step, add, source?}`),
 * без шага — `RangeError`. Тип действия: 0 → `free`, 1 → `half`, 2 → `full`, ≥ 3 → `extended` [Ц4]. Если итог
 * отличается от профиля — грант `{kind:'typeOverride', id:'reload', item, type, halfActions?, source}` (D-068):
 * `source` — шаг, изменивший `n` последним (при компенсации шагов — тоже выдаётся).
 * @rule OW-COMBAT-AMMO
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Быстрая перезарядка (Quick Reload).md — с. 140
 * @param {object} p `{ weapon, twinLinked?, carefulCare?, accelerated?, rapidReload?, reloadAdjust? }`
 * @returns {{halfActions: number|null, type: string|null, grant: object|null}}
 * @throws {RangeError} корректировка без шага/источника; неверный профиль
 */
export function reloadHalf({ weapon, twinLinked = false, carefulCare = false, accelerated = false, rapidReload = false, reloadAdjust = [] } = {}) {
  if (!isObj(weapon)) fail("weapon — объект профиля");
  const profile = weapon.reload;
  let n;
  if (profile === "half") n = 1;
  else if (profile === "full") n = 2;
  else if (typeof profile === "number" && Number.isInteger(profile) && profile >= 1) n = 2 * profile; // N ПД → 2N
  else if (profile === "-") return { halfActions: null, type: null, grant: null }; // техника (фаза 12)
  else fail(`weapon.reload: ${profile} (half | full | N | '-')`);
  optBool(twinLinked, "twinLinked"); optBool(carefulCare, "carefulCare"); optBool(accelerated, "accelerated"); optBool(rapidReload, "rapidReload");
  if (!Array.isArray(reloadAdjust)) fail("reloadAdjust — массив корректировок");
  if (reloadAdjust.some((a) => !isObj(a) || !["profile", ...RELOAD_STEPS].includes(a.step))) {
    fail("reloadAdjust: каждая корректировка — {step, add, source?} с шагом D-117"); // без шага — порядок не угадывается (до map/filter, Q-175 O2)
  }
  const adjusts = RELOAD_STEPS.concat("profile").map((step) => reloadAdjust.filter((a) => a.step === step));
  let source = null;
  let changed = false; // хотя бы один шаг изменил n — грант выдаётся и при компенсации (ревью Q-175 B1)
  const adjustAt = (step, value) => {
    let v = value;
    for (const a of adjusts.find((list) => list[0]?.step === step) ?? []) {
      intGE(a.add, "reloadAdjust.add", -10000);
      if (a.add !== 0) {
        if (typeof a.source !== "string") fail("reloadAdjust: изменившая время корректировка требует source (грант D-068)");
        source = a.source;
        changed = true;
      }
      v += a.add;
    }
    return v;
  };
  const mark = (label, before, after) => { if (after !== before) { source = label; changed = true; } };
  n = adjustAt("profile", n); // корректировка профиля
  if (twinLinked === true) { const b = n; n = adjustAt("twin", n * 2); mark("twin", b, n); } // шаг 2
  if (carefulCare === true) { const b = n; n = adjustAt("careful", n + 1); mark("careful", b, n); } // шаг 2а, D-117
  if (accelerated === true) { const b = n; n = adjustAt("accelerated", n > 1 ? n - 1 : n); mark("accelerated", b, n); } // шаг 3
  if (rapidReload === true) { const b = n; n = adjustAt("rapidReload", Math.floor(n / 2)); mark("rapidReload", b, n); } // шаг 4
  const type = n === 0 ? "free" : n === 1 ? "half" : n === 2 ? "full" : "extended";
  const grant = changed ? { kind: "typeOverride", id: "reload", item: weapon.id, type, ...(type === "extended" ? { halfActions: n } : {}), source: source ?? "twin" } : null;
  return { halfActions: n, type, grant };
}

/**
 * Смена магазина (п. 4): срабатывает по сигналу завершения — (а) `free`/`half`/`full`: событие
 * `actionResolved {id:'reload', item}` в своём ходу либо `jamFreeReload` (свободная перезарядка из JAMS п. 2,
 * ревью Q-116 — без `validateTurn`); (б) `extended`: только `completed {id:'reload', instance}` из ACTIONS п. 2,
 * подпункт 6 — без него смены нет (`NOT_COMPLETED`), прерванная перезарядка ничего не меняет. Требования:
 * `mag.ammoId ∈ weapon.accepts` (иначе `AMMO_TYPE`; совпадения класса `ammoType` мало [Ц22]), `rounds > 0`
 * (иначе `EMPTY`). Снятый магазин возвращается в снаряжение со своим `rounds` (D-101 «б») — объект прежнего
 * магазина возвращается вызывающей стороне.
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ weapon, mag, type, signal }` — `mag` — объект магазина из снаряжения;
 *   `signal` — `{kind:'actionResolved', item}` | `{kind:'completed', instance}` | `{kind:'jamFreeReload'}` | null
 * @returns {{ok: true, loadedMag: string, previous: object|null}|
 *   {ok: false, code: 'NOT_COMPLETED'|'NO_SIGNAL'|'AMMO_TYPE'|'EMPTY'}}
 * @throws {RangeError} неверные входы
 */
export function reload({ weapon, mag: newMag, type, signal } = {}) {
  if (!isObj(weapon)) fail("weapon — объект состояния { id, accepts, loadedMag }");
  isStr(weapon.id, "weapon.id");
  if (!Array.isArray(weapon.accepts)) fail("weapon.accepts — массив ammoId [Ц22]");
  if (!isObj(newMag)) fail("mag — объект магазина из снаряжения");
  isStr(newMag.ammoId, "mag.ammoId");
  intGE(newMag.rounds, "mag.rounds", 0);
  if (!["free", "half", "full", "extended"].includes(type)) fail(`type: ${type} (free | half | full | extended)`);
  if (signal !== null && signal !== undefined && !isObj(signal)) fail("signal — объект или null");
  const kind = signal?.kind;
  const resolved = type !== "extended" && kind === "actionResolved" && signal.item === weapon.id;
  const completed = type === "extended" && kind === "completed" && signal.instance === weapon.id;
  const jamFree = kind === "jamFreeReload"; // свободная перезарядка из JAMS — сразу, без validateTurn
  // D-129 «в» (бэклог B-031): jamFreeReload при любом типе, в том числе extended — магазин меняется сразу
  if (type === "extended" && !completed && !jamFree) return { ok: false, code: "NOT_COMPLETED" }; // п. 4 (б), кейс 17a/19
  if (!resolved && !completed && !jamFree) return { ok: false, code: "NO_SIGNAL" }; // п. 4 (а)
  if (!weapon.accepts.includes(newMag.ammoId)) return { ok: false, code: "AMMO_TYPE" }; // [Ц22]
  if (newMag.rounds <= 0) return { ok: false, code: "EMPTY" }; // пустой магазин не даёт выстрелов (вывод)
  const previousId = weapon.loadedMag ?? null;
  weapon.loadedMag = newMag.id;
  return { ok: true, loadedMag: newMag.id, previousId }; // снятый магазин — вызывающая возвращает в снаряжение
}

/**
 * Применение результата снятия осечки к магазину (п. 2, ревью Q-107): `clearJam` (`OW-COMBAT-JAMS` п. 4)
 * выполнился успешно → `ammoLossOnClear: 'all'` — `rounds = 0` (магазин остаётся в оружии); `'none'` («Сторожевой»)
 * — без изменений; `freeReload` («Знаток стаб-оружия») — `rounds = max(0, rounds − 1)` и свободная перезарядка
 * (перекрывает «all», кейс 27a). Неудачное снятие — магазин без изменений.
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ mag, jam, clear }` — `jam` — сохранённая осечка (`ammoLossOnClear`), `clear` — выход `clearJam`
 * @returns {{rounds: number, freeReload: boolean}}
 * @throws {RangeError} неверные входы; неизвестное `ammoLossOnClear`
 */
export function applyClearJam({ mag: m, jam, clear } = {}) {
  const src = ammoSource(m, "mag");
  if (!isObj(jam)) fail("jam — сохранённая осечка {ammoLossOnClear}");
  if (!isObj(clear)) fail("clear — выход clearJam");
  if (clear.ok !== true) return { rounds: src.rounds, freeReload: false }; // неудачное снятие
  if (clear.freeReload === true) {
    src.rounds = Math.max(0, src.rounds - 1); // «Знаток стаб-оружия» (JAMS п. 4)
    return { rounds: src.rounds, freeReload: true };
  }
  const loss = jam.ammoLossOnClear;
  if (loss === "all") src.rounds = 0;
  else if (loss === "none") { /* «Сторожевой» — без изменений */ }
  else fail(`jam.ammoLossOnClear: ${loss} (all | none)`);
  return { rounds: src.rounds, freeReload: false };
}

/**
 * Выстрел с «Перезарядкой» (п. 7): после выстрела в **максимальном** режиме оружие не стреляет в раунде
 * `r + 1`, в `r + 2` снова можно [Ц11][Ц12]; «Выстрел» — любая атака, включая очередь (вывод); подключённое
 * интегрированное теряет особенность [Ц19]; выстрел в обычном режиме особенность не включает.
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ weapon, round, maximal }`
 * @returns {{lastShotRound: number|null}}
 * @throws {RangeError} `round` не целое ≥ 1
 */
export function maximalShot({ weapon, round, maximal } = {}) {
  if (!isObj(weapon)) fail("weapon — объект профиля");
  intGE(round, "round", 1);
  optBool(maximal, "maximal");
  const connected = weapon.integrated === "connected"; // подключённое интегрированное теряет особенность [Ц19]
  const active = weapon.recharge === true && maximal === true && !connected;
  return { lastShotRound: active ? round : null };
}

/**
 * Допуск атаки при действующей «Перезарядке» (п. 7): атака раньше `lastShotRound + 2` — `RECHARGING` [Ц12].
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ lastShotRound, round }`
 * @returns {{ok: true}|{ok: false, code: 'RECHARGING'}}
 * @throws {RangeError} `round` не целое ≥ 1
 */
export function rechargeStatus({ lastShotRound, round } = {}) {
  intGE(round, "round", 1);
  if (lastShotRound === null || lastShotRound === undefined) return { ok: true };
  intGE(lastShotRound, "lastShotRound", 1);
  return round < lastShotRound + 2 ? { ok: false, code: "RECHARGING" } : { ok: true };
}

/**
 * Профиль «Регулировки мощности» (п. 6): `low` — таблица, `perShot` 1; `medium` — урон +1, `perShot` 2;
 * `high` — урон +2, ББ +2, `perShot` 4, «Надёжное» снимается, добавляется «Ненадружное» [Ц13]. «Люций № 98»
 * (данные профиля `lucius`): на `medium` тоже «Ненадружное», на `high` — ещё «Перегревающееся» [Ц17].
 * `traitChanges` — форма `OW-COMBAT-JAMS` п. 0–1; итоговые особенности передаются в `OW-COMBAT-JAMS`.
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ weapon, power }` — `power` ∈ low|medium|high
 * @returns {{perShot: number, damageFlatBonus: number, penBonus: number, traitChanges: Array, overheats: boolean}}
 * @throws {RangeError} нет `powerRegulation`, неверный `power`
 */
export function powerProfile({ weapon, power } = {}) {
  if (!isObj(weapon)) fail("weapon — объект профиля");
  if (weapon.powerRegulation !== true) fail("weapon.powerRegulation: правило профиля отсутствует (п. 6)");
  if (!POWERS.has(power)) fail(`power: ${power} (low | medium | high)`);
  const lucius = weapon.lucius === true;
  const removeReliable = { op: "remove", trait: "reliable" };
  const addUnreliable = { op: "add", trait: "unreliable" };
  if (power === "low") return { perShot: 1, damageFlatBonus: 0, penBonus: 0, traitChanges: [], overheats: false };
  if (power === "medium") {
    return { perShot: 2, damageFlatBonus: 1, penBonus: 0, traitChanges: lucius ? [addUnreliable] : [], overheats: false };
  }
  return { perShot: 4, damageFlatBonus: 2, penBonus: 2, traitChanges: [removeReliable, addUnreliable], overheats: lucius };
}

/**
 * Подзарядка батареи в огне (п. 8) [Ц9]: занимает день; к100 ≤ 30 — батарея уничтожена. Иначе **сначала**
 * уменьшение: если `halved = false`, `capacity = ceil(capacity / 2)` и `halved = true` (половина вверх, D-045);
 * **затем** `rounds = capacity` (ревью Q-107); `fireCharged = true`. Повторная зарядка ёмкость не уменьшает.
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ mag, d100 }`
 * @returns {{destroyed: boolean, capacity?: number, rounds?: number}}
 * @throws {RangeError} к100 вне 1–100, неверный магазин
 */
export function rechargeInFire({ mag: m, d100 } = {}) {
  const src = ammoSource(m, "mag");
  intGE(src.capacity ?? 0, "mag.capacity", 1);
  if (!Number.isInteger(d100) || d100 < 1 || d100 > 100) fail(`d100 вне 1–100: ${d100}`);
  if (d100 <= 30) {
    src.rounds = 0;
    return { destroyed: true }; // батарея уничтожена
  }
  if (src.halved !== true) {
    src.capacity = Math.ceil(src.capacity / 2); // половина вверх (D-045)
    src.halved = true;
  }
  src.rounds = src.capacity; // сначала уменьшение, затем заполнение (ревью Q-107)
  src.fireCharged = true;
  return { destroyed: false, capacity: src.capacity, rounds: src.rounds };
}

/**
 * Подзарядка от источника питания (п. 8): тест «Технологии» у вызывающей; успех → `rounds = capacity`
 * (ёмкость не уменьшается); снимает ли флаг `fireCharged` — ❓ книги нет, флаг остаётся.
 * @rule OW-COMBAT-AMMO
 * @param {object} mag магазин
 * @returns {{rounds: number}}
 * @throws {RangeError} неверный магазин
 */
export function rechargeFromSource(mag) {
  const src = ammoSource(mag, "mag");
  intGE(src.capacity ?? 0, "mag.capacity", 1);
  src.rounds = src.capacity;
  return { rounds: src.rounds };
}

/**
 * `traitChanges` батареи, заряженной в огне (п. 8): пока такая батарея вставлена, оружие теряет «Надёжное»,
 * а если его не было — получает «Ненадружное» [Ц9]; форма передачи в `OW-COMBAT-JAMS` п. 0–1 — после качества.
 * @rule OW-COMBAT-AMMO
 * @returns {Array<{op: 'degrade', source: string}>}
 */
export function fireChargedTraitChanges() {
  return [{ op: "degrade", source: "fireChargedBattery" }];
}

/**
 * Подключение интегрированного оружия (п. 9, ревью Q-129): лазерное — `infinite` (ветвь 1, перезарядка не
 * нужна [Ц18]); зажигательное, плазменное, мельта — конечный источник, `magSize × 2` [Ц19]; подключение
 * магазин не заполняет: пустой магазин без ранца → `NO_AMMO` (кейс 27f). `internalReserve = null` у всех.
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ weapon, kind }` — `kind` ∈ laser|flame|plasma|melta (данные профиля)
 * @returns {{infinite: boolean, magSize: number, internalReserve: null}}
 * @throws {RangeError} неверный kind/weapon
 */
export function integratedConnect({ weapon, kind } = {}) {
  if (!isObj(weapon)) fail("weapon — объект профиля");
  if (!["laser", "flame", "plasma", "melta"].includes(kind)) fail(`kind: ${kind} (laser | flame | plasma | melta)`);
  if (kind === "laser") return { infinite: true, magSize: weapon.magSize ?? null, internalReserve: null }; // Маг может быть «-» [Ц18]
  intGE(weapon.magSize ?? 0, "weapon.magSize", 1);
  return { infinite: false, magSize: weapon.magSize * 2, internalReserve: null };
}

/**
 * Отключение интегрированного дистанционного оружия (п. 9): после отключения — ещё `1к10 + 4` выстрелов,
 * внутренний запас `internalReserve = { rounds }` — ветвь 1а п. 2 (ревью Q-116).
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ d10 }` — грань к10 при отключении
 * @returns {{internalReserve: {rounds: number}}}
 * @throws {RangeError} d10 вне 1–10
 */
export function integratedDisconnect({ d10 } = {}) {
  if (!Number.isInteger(d10) || d10 < 1 || d10 > 10) fail(`d10 вне 1–10: ${d10}`);
  return { internalReserve: { rounds: d10 + 4 } };
}

/**
 * Осечка обнуляет внутренний запас (п. 9) [Ц20]: при `ammoLostNow` от JAMS — `internalReserve.rounds = 0`;
 * дальше — `NO_AMMO` до подключения.
 * @rule OW-COMBAT-AMMO
 * @param {object} reserve `{rounds}` (мутируется)
 * @param {object} jam исход JAMS (`ammoLostNow`)
 * @returns {{rounds: number}}
 * @throws {RangeError} неверные входы
 */
export function integratedJamLoss(reserve, jam) {
  const src = ammoSource(reserve, "internalReserve");
  if (!isObj(jam)) fail("jam — исход JAMS");
  if (jam.ammoLostNow !== null && jam.ammoLostNow !== undefined) src.rounds = 0;
  return { rounds: src.rounds };
}
