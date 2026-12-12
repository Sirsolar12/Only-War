import { requireRecord } from "./validate.mjs";

/**
 * Полёт: высоты (`ground`/`nap`/`low`/`high`), смена высоты, обязательное движение в воздухе,
 * внезапное прекращение полёта, атаки между высотами и урон от падения (OW-COMBAT-FLIGHT).
 * Формулы соседей не дублируются: модификаторы дистанции и размера, зоны попадания, броня и БВ —
 * `OW-COMBAT-CIRCUMSTANCES`, `OW-COMBAT-HIT-LOCATION`, `OW-COMBAT-ARMOUR` (вызывающая сторона
 * объединяет списки внешних модификаторов теста ДБ — стык ревью Q-213 B1, кейс 28).
 */

const ALTITUDES = ["ground", "nap", "low", "high"]; // упорядочены, уровни 0–3 [Ц1]
const LEVEL = { ground: 0, nap: 1, low: 2, high: 3 };
const FLIGHT_KINDS = new Set(["hoverer", "flyer"]); // «Парящее (Х)», «Летун (Х)» [Ц5][Ц7][Ц8]
const FLIGHT_MOVES = new Set(["move", "run", "charge"]); // действия передвижения полёта [Ц6], A1
const SURFACE = new Set(["ground", "nap"]); // наземная группа [Ц2], D-137 «б»

const fail = (msg) => { throw new RangeError(msg); };
const isStr = (v) => typeof v === "string" && v.length > 0;
const optBool = (v, name) => { if (v !== undefined && typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); };

function altitudeOf(a, name) {
  if (!ALTITUDES.includes(a)) fail(`${name}: ${a} (ground | nap | low | high)`);
  return a;
}

function flightOf(f, name) {
  if (f !== null && !FLIGHT_KINDS.has(f)) fail(`${name}: ${f} (null | hoverer | flyer)`);
  return f;
}

/** Высоты, допустимые способностью к полёту: `null` — только земля; «Парящее» — земля и бреющая; «Летун» — любая [Ц2][Ц5][Ц8][Ц9]. */
function allowedFor(flight, a) {
  if (flight === "flyer") return true;
  if (flight === "hoverer") return SURFACE.has(a);
  return a === "ground";
}

/**
 * Допустимые высоты и уровни; набор действий передвижения полёта (`move`/`run`/`charge`) и наземная
 * группа {ground, nap} — для владельцев стыков (ACTIONS, MOVEMENT, CIRCUMSTANCES).
 * @rule OW-COMBAT-FLIGHT
 * @returns {{altitudes: string[], level: {ground: number, nap: number, low: number, high: number},
 *   flightMoves: string[], surface: string[]}}
 */
export function flightRules() {
  return { altitudes: [...ALTITUDES], level: { ...LEVEL }, flightMoves: [...FLIGHT_MOVES], surface: [...SURFACE] };
}

/**
 * Смена высоты (п. 1, D-137; допущение A1): одним действием передвижения — на один уровень [Ц1],
 * «Бег»ом или «Натиск»ом — на два; набор действий — `FLIGHT_MOVES` [Ц6]. Смена на ту же высоту —
 * `levels: 0` (действие — по обычным правилам, п. 1). Взлёт и посадка — те же смены высоты [Ц1].
 * @rule OW-COMBAT-FLIGHT
 * @see Only War — Книга правил/01 Игровой процесс/23 Полёт.md — с. 44–45: высоты и смена
 * @param {{from: string, to: string, actionId: string, actionType?: string, flight?: string|null}} p
 *   `from`/`to` — высоты (п. 0); `actionId` — эффективный id действия хода (ACTIONS п. 2.0, в том числе
 *   по гранту); `flight` — способность {null, hoverer, flyer} (п. 0; высота источника — владелец)
 * @returns {{ok: true, levels: number} | {ok: false, code: 'ALTITUDE_LIMIT'|'ALTITUDE_ACTION'|'ALTITUDE_STEP'}}
 * @throws {RangeError} высота/`flight` вне словаря; `from` недопустима для `flight` (противоречивые
 *   данные); `move` без `actionType` ∈ {half, full}
 */
export function altitudeChange(o = {}) {
  // Q-263 №7 (C-071): верхний аргумент — запись (null/декорированный массив — RangeError)
  o = requireRecord(o, "altitudeChange");
  const { from, to, actionId, actionType, flight = null } = o;
  if (typeof actionId !== "string" || actionId.length === 0) fail(`actionId должен быть непустой строкой: ${String(actionId)}`);
  altitudeOf(from, "from");
  altitudeOf(to, "to");
  flightOf(flight, "flight");
  if (!allowedFor(flight, from)) fail(`from: ${from} недопустима для flight: ${flight} (противоречивые данные)`);
  if (!allowedFor(flight, to)) return { ok: false, code: "ALTITUDE_LIMIT" }; // [Ц2][Ц5][Ц8]
  if (from === to) return { ok: true, levels: 0 }; // смены нет — до проверки действия (кейс 8)
  const levels = Math.abs(LEVEL[to] - LEVEL[from]);
  if (actionId === "move") {
    if (actionType !== "half" && actionType !== "full") fail(`actionType: ${actionType} (half | full)`);
    return levels <= 1 ? { ok: true, levels } : { ok: false, code: "ALTITUDE_STEP" }; // [Ц1]
  }
  if (actionId === "run" || actionId === "charge") {
    return levels <= 2 ? { ok: true, levels } : { ok: false, code: "ALTITUDE_STEP" }; // [Ц1]
  }
  return { ok: false, code: "ALTITUDE_ACTION" }; // A1: прочие действия высоту не меняют
}

/**
 * Внезапное прекращение полёта (п. 3, D-137): вызывает владелец состояния **немедленно** [Ц6] —
 * пример книги — оглушение, по аналогии потеря сознания (A3); прочие состояния — по явному решению
 * их владельца. С бреющей — просто опускается на землю без урона; с низкой — как с 15 м; выше —
 * от `highFallMeters` (решение Мастера, целое ≥ 25, по умолчанию 25) [Ц6]. Урон — п. 5 с
 * `meters = fallMeters`; лежит ли упавший — не выводится (A4, владелец состояния).
 * @rule OW-COMBAT-FLIGHT
 * @see Only War — Книга правил/08 Бой/Состояния/Падение.md — с. 257: урон от падения
 * @param {{altitude: string, highFallMeters?: number}} p `altitude` — текущая высота (п. 0)
 * @returns {{fell: false} | {fell: true, altitude: 'ground', fallMeters: number, damage: boolean}}
 * @throws {RangeError} высота вне словаря; `highFallMeters` не целое ≥ 25
 */
export function flightLost(o = {}) {
  o = requireRecord(o, "flightLost"); // Q-263 №7 (C-071): null/декорированный массив — RangeError
  const { altitude: alt, highFallMeters } = o;
  altitudeOf(alt, "altitude");
  if (alt === "ground") return { fell: false };
  if (alt === "nap") return { fell: true, altitude: "ground", fallMeters: 0, damage: false }; // [Ц6]
  if (alt === "low") return { fell: true, altitude: "ground", fallMeters: 15, damage: true }; // [Ц6]
  const m = highFallMeters === undefined ? 25 : highFallMeters; // [Ц6], решение Мастера
  if (!Number.isInteger(m) || m < 25) fail(`highFallMeters: ${m} (целое ≥ 25)`);
  return { fell: true, altitude: "ground", fallMeters: m, damage: true };
}

/**
 * Обязательное движение в воздухе (п. 2, A2): вызывается **в конце собственного хода** [Ц6].
 * `turnActions` — журнал **фактически выполненных** действий хода (эффективные `id`, в порядке
 * исполнения; ведёт владелец хода — ревью Q-213 B2; запланированное, но не выполненное, не входит).
 * В воздухе без действия из `FLIGHT_MOVES` полёт прекращается — результат п. 3; второе падение
 * невозможно: после `flightLost` ход уже на `ground` → `{ fell: false }` (кейс 30).
 * @rule OW-COMBAT-FLIGHT
 * @see Only War — Книга правил/01 Игровой процесс/23 Полёт.md — с. 45: действие передвижения каждый ход
 * @param {{altitude: string, turnActions: string[], highFallMeters?: number}} p
 * @returns {{fell: false} | {fell: true, altitude: 'ground', fallMeters: number, damage: boolean}}
 * @throws {RangeError} высота вне словаря; `turnActions` не массив id; `highFallMeters` не целое ≥ 25
 */
export function flightUpkeep(o = {}) {
  o = requireRecord(o, "flightUpkeep"); // Q-263 №7 (C-071): null/декорированный массив — RangeError
  const { altitude: alt, turnActions, highFallMeters } = o;
  altitudeOf(alt, "altitude");
  if (!Array.isArray(turnActions)) fail("turnActions — массив эффективных id выполненных действий хода");
  for (const [i, id] of turnActions.entries()) {
    if (!isStr(id)) fail(`turnActions[${i}] — id действия`);
  }
  if (alt === "ground") return { fell: false }; // на земле проверки нет (п. 0, кейс 30)
  if (turnActions.some((id) => FLIGHT_MOVES.has(id))) return { fell: false }; // [Ц6]; расстояние — Мастер
  return flightLost({ altitude: alt, highFallMeters }); // ход без передвижения — полёт прекращён [Ц6]
}

/**
 * Атаки между высотами (п. 4, D-137 «а»–«в»): ближний бой — только на одной высоте (земля и бреющая —
 * одна группа [Ц2]); летящий высоко недосягаем — и как цель, и как атакующий, кроме зенитки по
 * разрешению Мастера [Ц4][Ц12]; наземный стрелок (включая бреющего, D-137 «б») по цели на низкой
 * высоте — −10 к ДБ в дополнение к дистанции [Ц3]. Модификаторы дистанции и размера **не входят** —
 * их складывает вызывающая сторона (кейс 35); модификатор высоты не идёт в тесты избегания и прочие
 * тесты. Вызывается **до** `attackPermission` CIRCUMSTANCES п. 2 (п. 4).
 * @rule OW-COMBAT-FLIGHT
 * @see Only War — Книга правил/01 Игровой процесс/23 Полёт.md — с. 44–45: атака между высотами
 * @param {{attackerAltitude: string, targetAltitude: string, kind: string, antiAir?: boolean,
 *   gmAllowsHigh?: boolean}} p `kind` ∈ {melee, ranged}; `antiAir` — оружие зенитной артиллерии [Ц12];
 *   `gmAllowsHigh` — решение Мастера [Ц12]
 * @returns {{ok: true, modifiers: Array<{id: string, value: number, source: string}>}
 *   | {ok: false, code: 'OUT_OF_REACH'}}
 * @throws {RangeError} высота/`kind` вне словаря; `antiAir`/`gmAllowsHigh` не boolean
 */
export function altitudeAttack(o = {}) {
  o = requireRecord(o, "altitudeAttack"); // Q-263 №7 (C-071): null/декорированный массив — RangeError
  const { attackerAltitude, targetAltitude, kind, antiAir, gmAllowsHigh } = o;
  altitudeOf(attackerAltitude, "attackerAltitude");
  altitudeOf(targetAltitude, "targetAltitude");
  if (kind !== "melee" && kind !== "ranged") fail(`kind: ${kind} (melee | ranged)`);
  optBool(antiAir, "antiAir");
  optBool(gmAllowsHigh, "gmAllowsHigh");
  if (kind === "melee") {
    if (attackerAltitude === targetAltitude || (SURFACE.has(attackerAltitude) && SURFACE.has(targetAltitude))) {
      return { ok: true, modifiers: [] }; // [Ц2], D-137 «в»
    }
    return { ok: false, code: "OUT_OF_REACH" }; // D-137 «в»: низкий ↔ наземный; высокая — только с высокой [Ц3][Ц4]
  }
  // ranged — стрельба и метание
  if (attackerAltitude === "high" || targetAltitude === "high") {
    if (attackerAltitude === "high" && targetAltitude === "high") return { ok: true, modifiers: [] }; // [Ц4], D-137 «а»
    if (targetAltitude === "high" && antiAir === true && gmAllowsHigh === true) {
      return { ok: true, modifiers: [] }; // [Ц12] зенитка по разрешению Мастера, без модификатора высоты
    }
    return { ok: false, code: "OUT_OF_REACH" }; // D-137 «а»: высокая недосягаема в обе стороны [Ц4]
  }
  if (SURFACE.has(attackerAltitude) && targetAltitude === "low") {
    return { ok: true, modifiers: [{ id: "lowAltitude", value: -10, source: "flight" }] }; // [Ц3], D-137 «б»
  }
  return { ok: true, modifiers: [] }; // [Ц2][Ц3]: обе в наземной группе; низкий стреляет по наземным без штрафа
}

/**
 * Урон от падения (п. 5, D-137): 1к10 + 1 за метр, ударный [Ц11]; броня не защищает (`armour: 0`,
 * `pen: 0` — вызывающая сторона передаёт в `OW-COMBAT-DAMAGE`), БВ вычитается как обычно (A5).
 * «Мягкое падение» [Ц13] и прочие сокращения — `meterReductions`: уменьшают только дистанцию
 * **для урона** (нижняя граница 0 — A8), фактическая высота и прочие эффекты — нет. Зона — случайная
 * по Таблице 8-3 без перестановки (`zoneRoll: 'random'`, A6); праведный гнев не проверяется (A7 —
 * падение не атака); критический урон сверх ран — обычный конвейер `OW-COMBAT-CRITICAL`. Пока
 * левитационная катушка «Левитационной трансценденции» работает, п. 5 не вызывается [Ц14] —
 * владелец таланта; прочие владельцы падений передают свои `meters` (п. 5).
 * @rule OW-COMBAT-FLIGHT
 * @see Only War — Книга правил/08 Бой/Состояния/Падение.md — с. 257: 1к10 + 1/м, ударный, без брони
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Мягкое падение (Catfall).md — с. 141–142: −БЛ метров
 * @param {{meters: number, roll: number, gmModifier?: number, meterReductions?: Array<{source: string, value: number}>}} p
 *   `roll` — к10 (целое 1–10); `gmModifier` — поправка Мастера (гравитация, поверхность) [Ц11]
 * @returns {{raw: number, damageType: 'impact', armour: 0, pen: 0, zoneRoll: 'random'}} → `OW-COMBAT-DAMAGE`
 * @throws {RangeError} `roll` вне 1–10; `meters` не целое ≥ 0; `gmModifier` не целое; `meterReductions`
 *   задан и не массив (в т. ч. `null` — ревью Q-255 FL-01); элемент `meterReductions` без `source`
 *   или с `value` не целым ≥ 0
 */
export function fallDamage(o = {}) {
  // Q-263 №7 (C-071): верхний аргумент — запись (null/декорированный массив — RangeError)
  o = requireRecord(o, "fallDamage");
  const { meters, roll, gmModifier, meterReductions } = o;
  if (!Number.isInteger(meters) || meters < 0) fail(`meters: ${meters} (целое ≥ 0)`);
  if (!Number.isInteger(roll) || roll < 1 || roll > 10) fail(`roll: ${roll} (целое 1–10)`);
  if (gmModifier !== undefined && !Number.isInteger(gmModifier)) fail(`gmModifier: ${gmModifier} (целое)`);
  // FL-01 (ревью Q-255): явный null — не «поле отсутствует» — ошибка данных, а не пустой список
  if (meterReductions !== undefined && !Array.isArray(meterReductions)) fail("meterReductions — массив [{ source, value }]");
  const reductions = meterReductions ?? [];
  let cut = 0;
  for (const [i, r] of reductions.entries()) {
    if (!r || typeof r !== "object" || Array.isArray(r) || !isStr(r.source)) fail(`meterReductions[${i}].source — непустая строка`);
    if (!Number.isInteger(r.value) || r.value < 0) fail(`meterReductions[${i}].value: ${r.value} (целое ≥ 0)`);
    cut += r.value;
  }
  const m = Math.max(0, meters - cut); // A8: «Мягкое падение» не уводит дистанцию ниже 0
  const raw = Math.max(0, roll + m + (gmModifier ?? 0)); // [Ц11], минимум 0
  return { raw, damageType: "impact", armour: 0, pen: 0, zoneRoll: "random" };
}
