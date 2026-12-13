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
import { optionalObject } from "./validate.mjs";

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const optBool = (v, name) => { if (v !== undefined && typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v === true; }; // Q-269 R3/C-077: явный null — RangeError (D-146)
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
export function ammoCost(o = {}) {
  const { weapon, mode, storm = false, maximal = false, power = null, suppression = false } = optionalObject(o, "ammoCost"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
  if (!isObj(weapon)) fail("weapon — объект профиля");
  if (!isObj(weapon.rof)) fail("weapon.rof — { single, semi, full } [Ц1]");
  if (mode !== "single" && mode !== "burst" && mode !== "full") fail(`mode: ${mode} (single | burst | full)`);
  optBool(storm, "storm"); optBool(maximal, "maximal"); optBool(suppression, "suppression");
  if (power !== null && !POWERS.has(power)) fail(`power: ${power} (low | medium | high)`);
  optBool(weapon.storm, "weapon.storm");
  optBool(weapon.maximal, "weapon.maximal");
  optBool(weapon.infinite, "weapon.infinite");
  optBool(weapon.thrown, "weapon.thrown");
  const { single, semi, full } = weapon.rof;
  if (single !== undefined && single !== null && typeof single !== "boolean") fail(`weapon.rof.single должен быть boolean: ${single}`); // D-150/C-082
  if (semi !== undefined && semi !== null && (!Number.isInteger(semi) || semi < 0)) fail(`weapon.rof.semi должен быть целым ≥ 0: ${semi}`); // D-150/C-082
  if (full !== undefined && full !== null && (!Number.isInteger(full) || full < 0)) fail(`weapon.rof.full должен быть целым ≥ 0: ${full}`); // D-150/C-082
  const shots = mode === "single" ? (single === true ? 1 : null)
    : mode === "burst" ? semi
      : full;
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
export function resolveAmmoDraw(o = {}) {
  const { weapon, mode, storm = false, maximal = false, power = null, suppression = false, weaponOn = true, mag = null, pack = null, internalReserve = null } = optionalObject(o, "resolveAmmoDraw"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
  if (!isObj(weapon)) fail("weapon — объект профиля");
  optBool(weaponOn, "weaponOn");
  optBool(weapon.storm, "weapon.storm");
  optBool(weapon.maximal, "weapon.maximal");
  optBool(weapon.infinite, "weapon.infinite");
  optBool(weapon.thrown, "weapon.thrown");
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
export function thrownAmmo(o = {}) {
  const { inHand, gear, itemLost = false, knife = false } = optionalObject(o, "thrownAmmo"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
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
export function reloadHalf(o = {}) {
  const { weapon, twinLinked = false, carefulCare = false, accelerated = false, rapidReload = false, reloadAdjust = [] } = optionalObject(o, "reloadHalf"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
  if (!isObj(weapon)) fail("weapon — объект профиля");
  const profile = weapon.reload;
  let n;
  if (profile === "half") n = 1;
  else if (profile === "full") n = 2;
  else if (typeof profile === "number" && Number.isInteger(profile) && profile >= 1) n = 2 * profile; // N ПД → 2N
  else if (profile === "-") return { halfActions: null, type: null, grant: null }; // техника (фаза 12)
  else fail(`weapon.reload: ${profile} (half | full | N | '-')`);
  optBool(twinLinked, "twinLinked"); optBool(carefulCare, "carefulCare"); optBool(accelerated, "accelerated"); optBool(rapidReload, "rapidReload");
  if (reloadAdjust === null || !Array.isArray(reloadAdjust)) fail("reloadAdjust — массив корректировок"); // Q-263 (C-068): null — RangeError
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
 *   `signal` — `{kind:'actionResolved', item}` | `{kind:'completed', instance}` | `{kind:'jamFreeReload'}` |
 *   `{kind:'sharedCompleted', item}` (ветвь «г» п. 4а) | null
 * @returns {{ok: true, loadedMag: string, previous: object|null}|
 *   {ok: false, code: 'NOT_COMPLETED'|'NO_SIGNAL'|'AMMO_TYPE'|'EMPTY'}}
 * @throws {RangeError} неверные входы
 */
export function reload(o = {}) {
  const { weapon, mag: newMag, type, signal } = optionalObject(o, "reload"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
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
  // ветвь «г» п. 4а (30e): завершение общей перезарядки — любой тип, в том числе extended;
  // сигнал с другим item — не сигнал этого оружия (NO_SIGNAL); требования к магазину те же
  const shared = kind === "sharedCompleted" && signal.item === weapon.id;
  if (kind === "sharedCompleted" && !shared) return { ok: false, code: "NO_SIGNAL" }; // другой item (30e)
  // D-129 «в» (бэклог B-031): jamFreeReload при любом типе, в том числе extended — магазин меняется сразу
  if (type === "extended" && !completed && !jamFree && !shared) return { ok: false, code: "NOT_COMPLETED" }; // п. 4 (б), кейс 17a/19
  if (!resolved && !completed && !jamFree && !shared) return { ok: false, code: "NO_SIGNAL" }; // п. 4 (а)
  if (!weapon.accepts.includes(newMag.ammoId)) return { ok: false, code: "AMMO_TYPE" }; // [Ц22]
  if (newMag.rounds <= 0) return { ok: false, code: "EMPTY" }; // пустой магазин не даёт выстрелов (вывод)
  const previousId = weapon.loadedMag ?? null;
  weapon.loadedMag = newMag.id;
  return { ok: true, loadedMag: newMag.id, previousId }; // снятый магазин — вызывающая возвращает в снаряжение
}

/* ───────────── п. 4а: общая перезарядка «Заряжающего» [Ц23] (D-130 «в», D-131 «а», B-042) ───────────── */

/**
 * Вклад общей перезарядки (п. 4а, [Ц23]): чистая обработка **одного вклада** — форма входа/выхода
 * по вкладу, состояние-счётчик `{ item, left, pcTurn }` хранит и передаёт обратно вызывающая
 * сторона. Начинает перезарядку персонаж (D-131 «а» — это длительное действие персонажа, товарищ
 * лишь ускоряет): без счётчика вклад товарища не принимается (`PC_CONTRIBUTION_REQUIRED`).
 * `pcTurn` — ход персонажа его последнего вклада (Q-201 O1 — признак привязан к текущему ходу и
 * не переносится в следующий); вклады товарища без вклада персонажа в том же ходу прогресс не
 * сохраняют (сброс в конце хода — `loaderReset`).
 *
 * Принятый вклад возвращает грант вкладчику `{ kind: 'typeOverride', id: 'reload', item, type,
 * source: 'loader' }` (ACTIONS п. 2.0) — один грант на исполнителя и ход; бюджет вкладчика
 * проверяет его сторона (персонаж — `validateTurn`, товарищ — бюджет приказов ORDERS п. 1.4):
 * повторная ссылка на тот же грант — `RangeError` ACTIONS п. 2.0, два разных валидно разрешённых
 * частичных `reload` одного исполнителя — `SAME_HALF` ACTIONS п. 3 — без изменений (30g).
 * Отклонённая попытка (любой код или `RangeError`) бюджет не расходует, `left` не меняет и
 * сигнала не даёт (Q-201 O3 — при нескольких причинах отказа порядок не придумывается: условия
 * вклада проверяются по порядку карточки, тест проверяет отказ и неизменность счётчика).
 *
 * Завершающий вклад товарища принимается, только если персонаж уже вложил **в этом ходу**
 * (`counter.pcTurn === turn`); собственный завершающий вклад персонажа — тоже (ревью Q-200 B1,
 * кейс 30f). При принятом `left = 0` — один сигнал `{ kind: 'sharedCompleted', item }` → смена
 * магазина по п. 4 (ветвь «г», кейс 30e); счётчик удаляется — прогресс без смены не хранится
 * (вывод карточки).
 *
 * Маршрутизация событий (ревью Q-200 B3, кейс 30h): вклады `loader` **не** вызывают ветвь «а»
 * п. 4 — исполнитель событий не передаёт в `reload` событие `actionResolved` для действий с
 * `grant: 'loader'` и не испускает его; в `reload` передаётся только `sharedCompleted`, **один
 * раз** — одноразовое потребление обеспечивает исполнитель событий по идентичности события:
 * повтор первого сигнала не обрабатывается, а сигнал второй общей перезарядки того же оружия
 * не подавляется (Q-201 O2).
 *
 * @rule OW-COMBAT-AMMO
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/Таланты/Заряжающий (Loader).md
 * @param {object} p `{ action: {contributor, type}, item, counter, turn, n?, loader? }`
 * @param {{contributor: 'pc'|'comrade', type: 'half'|'full'}} p.action вклад: `half` = 1,
 *   `full` = 2 полудействия
 * @param {string} p.item используемое персонажем оружие
 * @param {{item: string, left: number, pcTurn: number}|null} [p.counter] счётчик (null — не начата)
 * @param {number} p.turn номер текущего хода персонажа (≥ 1)
 * @param {number} [p.n] стоимость перезарядки из `reloadHalf` (п. 3, все шаги, включая таланты
 *   персонажа) — обязателен при начале (`counter == null`); `0` (свободная перезарядка — обычный
 *   маршрут п. 4) и `null` (`-`, техника — персонаж не перезаряжает) — общий маршрут не
 *   начинается → `RangeError` (30d, ревью Q-199 B5)
 * @param {{dead?: boolean, inContact: boolean}} [p.loader] состояние «Заряжающего» в момент вклада
 *   (только для вклада товарища); условия проверяются в момент каждого вклада (ревью Q-199 B5)
 * @returns {{ok: true, counter: {item: string, left: number, pcTurn: number}|null,
 *   grant: {kind: 'typeOverride', id: 'reload', item: string, type: 'half'|'full', source: 'loader'},
 *   signal: {kind: 'sharedCompleted', item: string}|null}|
 *   {ok: false, code: 'NOT_IN_CONTACT'|'COMRADE_DEAD'|'PC_CONTRIBUTION_REQUIRED'}} — при отказе
 *   счётчик и бюджет не меняются, сигнала нет
 * @throws {RangeError} неверные входы; начало с `n = 0`/`null` (30d); вклад больше `left` (30b);
 *   вклад в другое оружие при активном счётчике
 */
export function loaderReload(o = {}) {
  const { action, item, counter, turn, n, loader } = optionalObject(o, "loaderReload"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
  if (!isObj(action)) fail("action — объект { contributor, type }");
  if (!["pc", "comrade"].includes(action.contributor)) fail(`action.contributor: ${action.contributor} (pc | comrade)`);
  if (!["half", "full"].includes(action.type)) fail(`action.type: ${action.type} (half | full)`);
  isStr(item, "item");
  intGE(turn ?? 0, "turn", 1);
  const cur = counter === null || counter === undefined ? null : counter;
  if (cur !== null) {
    if (!isObj(cur)) fail("counter — объект { item, left, pcTurn } или null");
    isStr(cur.item, "counter.item");
    intGE(cur.left, "counter.left", 0);
    intGE(cur.pcTurn, "counter.pcTurn", 1);
    if (cur.item !== item) fail(`counter.item ${cur.item} ≠ ${item}: активный счётчик другого оружия — сначала завершение или сброс (п. 4а, прерывание 3)`);
  }
  const w = action.type === "half" ? 1 : 2; // частичное / полное действие
  if (action.contributor === "comrade") {
    const ld = optionalObject(loader, "loader"); // Q-263 (C-068): null/массив — RangeError
    if (ld.inContact !== true) return { ok: false, code: "NOT_IN_CONTACT" }; // 30b: вклад не принят
    if (ld.dead === true) return { ok: false, code: "COMRADE_DEAD" }; // в момент вклада
    if (cur === null) return { ok: false, code: "PC_CONTRIBUTION_REQUIRED" }; // D-131 «а»: начало — только персонаж
    if (cur.left - w === 0 && cur.pcTurn !== turn) return { ok: false, code: "PC_CONTRIBUTION_REQUIRED" }; // 30f, Q-200 B1
  }
  let left;
  let pcTurn;
  if (cur === null) {
    // начало — только вкладом персонажа (товарищ отсеян выше): left = n из reloadHalf,
    // вклад персонажа списывается сразу
    if (!Number.isInteger(n) || n <= 0) fail(`n: ${n} — стоимость из reloadHalf; 0 — свободная перезарядка по п. 4, null — не перезаряжает (30d)`);
    if (w > n) fail(`вклад ${action.type} (${w} ПД) больше стоимости перезарядки ${n} (30b)`);
    left = n - w;
    pcTurn = turn;
  } else {
    if (w > cur.left) fail(`вклад ${action.type} (${w} ПД) больше left ${cur.left} (30b)`);
    left = cur.left - w;
    pcTurn = action.contributor === "pc" ? turn : cur.pcTurn;
  }
  const grant = { kind: "typeOverride", id: "reload", item, type: action.type, source: "loader" };
  if (left === 0) {
    return { ok: true, counter: null, grant, signal: { kind: "sharedCompleted", item } }; // один сигнал → п. 4 ветвь «г»
  }
  return { ok: true, counter: { item, left, pcTurn }, grant, signal: null };
}

/**
 * Сброс счётчика общей перезарядки (п. 4а «Прерывание», D-131 «а»): незавершённый счётчик — это
 * длительное действие персонажа. Вызывается вызывающей стороной в моменты триггеров:
 * `trigger: 'pcAction'` — персонаж совершил **другое не-свободное действие** при `left > 0`
 * (сброс, прогресс потерян; оружие сменено или перезаряжается обычным способом — тот же триггер,
 * передаёт вызывающая сторона); `trigger: 'turnEnd'` — конец хода персонажа (сброс, если
 * персонаж в этом ходу не вложил ни одного полудействия: `counter.pcTurn !== turn`, кейс 30c).
 * Ошибка бюджета вклада и отказ попытки сброс не дают.
 * @rule OW-COMBAT-AMMO
 * @param {object} p `{ counter, trigger, turn? }`
 * @param {{item: string, left: number, pcTurn: number}|null} p.counter счётчик (null — нет)
 * @param {'pcAction'|'turnEnd'} p.trigger момент сброса
 * @param {number} [p.turn] текущий ход персонажа (обязателен для `turnEnd`)
 * @returns {{reset: boolean, counter: object|null}} — при `reset: true` счётчик удалён,
 *   перезарядку начинают заново вкладом персонажа
 * @throws {RangeError} неверные входы
 */
export function loaderReset(o = {}) {
  const { counter, trigger, turn } = optionalObject(o, "loaderReset"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
  if (!["pcAction", "turnEnd"].includes(trigger)) fail(`trigger: ${trigger} (pcAction | turnEnd)`);
  if (counter === null || counter === undefined) return { reset: false, counter: null };
  if (!isObj(counter)) fail("counter — объект { item, left, pcTurn } или null");
  isStr(counter.item, "counter.item");
  intGE(counter.left, "counter.left", 0);
  intGE(counter.pcTurn, "counter.pcTurn", 1);
  if (trigger === "pcAction") return { reset: true, counter: null }; // другое не-свободное действие персонажа
  intGE(turn ?? 0, "turn", 1); // turnEnd
  if (counter.pcTurn !== turn) return { reset: true, counter: null }; // ход без вклада персонажа (30c)
  return { reset: false, counter };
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
export function applyClearJam(o = {}) {
  const { mag: m, jam, clear } = optionalObject(o, "applyClearJam"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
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
export function maximalShot(o = {}) {
  const { weapon, round, maximal } = optionalObject(o, "maximalShot"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
  if (!isObj(weapon)) fail("weapon — объект профиля");
  intGE(round, "round", 1);
  optBool(maximal, "maximal");
  optBool(weapon.recharge, "weapon.recharge");
  if (weapon.integrated !== undefined && typeof weapon.integrated !== "string") fail(`weapon.integrated: ${weapon.integrated} (string | отсутствует)`);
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
export function rechargeStatus(o = {}) {
  const { lastShotRound, round } = optionalObject(o, "rechargeStatus"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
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
export function powerProfile(o = {}) {
  const { weapon, power } = optionalObject(o, "powerProfile"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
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
export function rechargeInFire(o = {}) {
  const { mag: m, d100 } = optionalObject(o, "rechargeInFire"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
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
export function integratedConnect(o = {}) {
  const { weapon, kind } = optionalObject(o, "integratedConnect"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
  if (!isObj(weapon)) fail("weapon — объект профиля");
  if (!["laser", "flame", "plasma", "melta"].includes(kind)) fail(`kind: ${kind} (laser | flame | plasma | melta)`);
  if (kind === "laser") {
    const ms = weapon.magSize;
    if (ms !== undefined && ms !== null && ms !== "-" && (!Number.isInteger(ms) || ms < 0)) {
      fail(`weapon.magSize: ${ms} (целое ≥ 0 | '-' | отсутствует)`);
    }
    return { infinite: true, magSize: ms ?? null, internalReserve: null }; // Маг может быть «-» [Ц18]
  }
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
export function integratedDisconnect(o = {}) {
  const { d10 } = optionalObject(o, "integratedDisconnect"); // Q-263 (C-068): верхний аргумент — запись; null/массив/примитив — RangeError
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
