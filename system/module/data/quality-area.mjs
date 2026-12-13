/**
 * Особенности оружия по площади и дистанции (OW-COMBAT-QUALITY-AREA): кого задевает атака с «Взрывом» и
 * «Распыляющим» и как делится её бросок урона; облака дыма («Дымовое»); электромагнитные поля
 * («Электромагнитное»: сила, ослабевание, эффекты); модификаторы «Разброса» по полосе дистанции; подрывной заряд.
 * Расчёт урона каждого задетого — `OW-COMBAT-DAMAGE`/`OW-COMBAT-ARMOUR` (сами вычитания — там); уклонение —
 * `OW-COMBAT-EVASION` (`area: true`); осечки «Распыляющего» — `resolveJam` из `OW-COMBAT-JAMS`; зона попадания
 * распыления и задетых взрывом — `body` (D-100 «а»). Геометрия (расстояния, конус, линии видимости) — вход
 * вызывающей стороны (`OW-UI-*`).
 * @rule OW-COMBAT-QUALITY-AREA
 */
import { rawDamage } from "./damage.mjs";
import { resolveJam, detonationRaw } from "./jams.mjs";
import { evasionTest } from "./evasion.mjs";
import { resolveRolledTest } from "../dice/auto.mjs";

import { optionalObject } from "./validate.mjs";

const fail = (m) => { throw new RangeError(`${m} (OW-COMBAT-QUALITY-AREA)`); };
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const optBool = (v, name) => { if (v !== undefined && typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); };
const intGE = (v, name, min) => { if (!Number.isInteger(v) || v < min) fail(`${name} должен быть целым ≥ ${min}: ${v}`); return v; };
const numGE = (v, name, min) => { if (typeof v !== "number" || !Number.isFinite(v) || v < min) fail(`${name} должен быть числом ≥ ${min}: ${v}`); return v; };
const isBool = (v, name) => { if (typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v; };
/** Кость урона — натуральная грань к10 (1–10). */
const face10 = (v, name) => { intGE(v, name, 1); if (v > 10) fail(`${name} вне 1–10: ${v}`); return v; };

/**
 * Рейтинг «Взрыва» (п. 1): `X` профиля; «Максимальный режим» — `X + 2` [Ц15] (карточка режима передаёт итог).
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Взрыв (Х) (Blast (X)).md — радиус взрыва
 * @param {object} p `{ x, maxMode? }` — `x` целое ≥ 1, `maxMode` — режим «Максимальный»
 * @returns {number} итоговый радиус в метрах
 * @throws {RangeError} `x` не целое ≥ 1
 */
export function blastRating(p = {}) {
  const { x, maxMode = false } = optionalObject(p, "blastRating"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  intGE(x, "x", 1);
  isBool(maxMode, "maxMode");
  return maxMode ? x + 2 : x;
}

/**
 * Задетые взрывом (п. 1): все с расстоянием до фактической точки попадания ≤ X м; ровно X м — задет [Ц1].
 * `inBlastCentre` — у каждого, кто находится в фактической точке (расстояние 0; их может быть несколько) —
 * по геометрии от вызывающей стороны, а не по признаку «основная цель» (ревью Q-106). Зона каждого задетого —
 * `body` (торс), независимо от цифр теста атаки (D-100 «а»).
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ radius, distances }` — `radius` целое ≥ 1, `distances` — расстояния задеваемых до точки (м)
 * @returns {{affected: Array<{index: number, distance: number, zone: 'body', inBlastCentre: boolean}>,
 *   unaffected: Array<{index: number, distance: number}>}}
 * @throws {RangeError} `radius` не целое ≥ 1, `distances` не массив
 */
export function blastTargets(p = {}) {
  const { radius, distances } = optionalObject(p, "blastTargets"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  intGE(radius, "radius", 1);
  if (!Array.isArray(distances)) fail("distances — массив расстояний");
  const affected = [], unaffected = [];
  distances.forEach((d, i) => {
    const dist = numGE(d, `distances[${i}]`, 0);
    if (dist <= radius) affected.push({ index: i, distance: dist, zone: "body", inBlastCentre: dist === 0 });
    else unaffected.push({ index: i, distance: dist });
  });
  return { affected, unaffected };
}

/**
 * Общий бросок урона площади (п. 0, ревью Q-128): кости броска обрабатываются **один раз**; получившиеся
 * `dice[]`/`flat`/`faces[]` — общая база, каждый задетый — отдельное попадание со своими ОБ/укрытием/БВ.
 * Замена ступенями — **одна на всю атаку** (D-032, `OW-COMBAT-DAMAGE` шаг 1): на общую кость (действует на всех)
 * или на к5 приказа одного задетого (только для него); вторая замена — `RangeError`.
 * Индивидуальная кость приказа священника (D-107 «б», D-112 «а», `OW-COMBAT-QUALITY-ONHIT` п. 4): к5 бросается
 * как к10 (`orderDie.raw`), значение в урон — `ceil(raw/2)` (D-014), пул `orderBonus`; у задетого
 * `dice = база + [к5]`, `faces = база + [грань к10]`; другим она не передается.
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 244–245: бросок урона, замена кости ступенями
 * @param {object} p `{ dice, flat?, orderDie?, addSb?, sb?, dos?, replaceIndex?, alreadyReplaced? }` —
 *   `dice` — натуральные грани общих костей (к10); `orderDie` — `{raw}` кости приказа этого задетого
 * @returns {{raw: number, values: number[], faces: number[], replaced: boolean}}
 * @throws {RangeError} `alreadyReplaced` — вторая замена в атаке; неверные кости/индекс
 */
export function areaDamageBase(p = {}) {
  const { dice, flat = 0, orderDie = null, addSb = false, sb = 0, dos = 0, replaceIndex = null, alreadyReplaced = false } = optionalObject(p, "areaDamageBase"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (alreadyReplaced === true) fail("вторая замена кости ступенями в той же атаке (D-032)");
  isBool(alreadyReplaced, "alreadyReplaced");
  if (!Array.isArray(dice)) fail("dice — массив натуральных граней общих костей (к10)");
  dice.forEach((d, i) => face10(d, `dice[${i}]`));
  intGE(flat, "flat", -10000);
  let full = [...dice];
  let pools = dice.map(() => "weapon");
  if (orderDie !== null && orderDie !== undefined) {
    if (!isObj(orderDie)) fail("orderDie — {raw} кости приказа священника (D-112 «а»)");
    face10(orderDie.raw, "orderDie.raw");
    full = [...dice, Math.ceil(orderDie.raw / 2)]; // к5 = ceil(к10/2) (D-014)
    pools = [...pools, "orderBonus"];
  }
  const r = rawDamage({ dice: full, flat, addSb, sb, dos, replaceIndex, dicePools: pools });
  // faces — натуральные грани (D-112 «а»): у кости приказа — её к10, а не значение к5 в уроне
  const faces = orderDie ? [...r.faces.slice(0, -1), orderDie.raw] : r.faces;
  return { raw: r.raw, values: r.values, faces, replaced: r.replaced };
}

/**
 * Попадание с уроном или без (п. 0, ревью Q-128): безуронное (`ammo.damage = null`: фотонная, дымовая,
 * галлюциногенная граната и т. п.) — броска урона и `raw` нет (`raw` не выдумывается); его безуронные эффекты
 * передаются владельцу эффекта.
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ ammo, base }` — `ammo` — профиль боеприпаса (`damage` может быть `null`); `base` — `{raw}`
 * @returns {{raw: number|null, noDamage: boolean}}
 * @throws {RangeError} `ammo` не объект
 */
export function areaHitDamage(p = {}) {
  const { ammo, base } = optionalObject(p, "areaHitDamage"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!isObj(ammo)) fail("ammo — объект профиля боеприпаса");
  const b = optionalObject(base, "areaHitDamage.base"); // Q-269 R5/C-078 (D-149): null/массив base — RangeError, не TypeError
  return ammo.damage == null ? { raw: null, noDamage: true } : { raw: b.raw, noDamage: false };
}

/**
 * Детонация от осечки (п. 1, `OW-COMBAT-JAMS` п. 2.5, D-059): если у боеприпаса есть профиль урона — общий
 * бросок урона профиля `rolled` → общий `raw` базы = `detonationRaw` (`halve` → `ceil(rolled/2)`) **до** брони
 * и БВ; радиус не делится, центр — позиция стрелка. У безуронного боеприпаса (`damage: null`) броска урона и
 * вызова `detonationRaw` нет — задетые определяются той же геометрией, эффекты без урона — по владельцу (ревью Q-115).
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Книга правил/08 Бой/Боевые условия/Промахи и разброс.md — смещение при промахе
 * @param {object} p `{ ammo, detonation, rolled }` — `detonation` `{centre, ammo, halve}` (форма JAMS)
 * @returns {{raw: number|null, noDamageRoll: boolean}}
 * @throws {RangeError} `ammo`/`detonation` не объекты; неверные входы `detonationRaw`
 */
export function blastDetonation(p = {}) {
  const { ammo, detonation, rolled } = optionalObject(p, "blastDetonation"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!isObj(ammo)) fail("ammo — объект профиля боеприпаса");
  if (!isObj(detonation)) fail("detonation — {centre, ammo, halve}");
  if (ammo.damage == null) return { raw: null, noDamageRoll: true }; // detonationRaw не вызывается
  return { raw: detonationRaw(detonation, rolled), noDamageRoll: false };
}

/**
 * Смещение точки попадания при промахе метательного оружия (п. 1) [Ц11][Ц12]: направление к10 по схеме
 * направлений (D-119; «2» — от бросающего — `OW-COMBAT-QUALITY-INDIRECT` п. 5), расстояние 1к5 м. Геометрия
 * новой точки — вызывающая сторона; взрыв в новой точке задевает всех в X м.
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ directionRoll, distanceRoll }` — целые 1–10 и 1–5
 * @returns {{direction: number, distance: number}}
 * @throws {RangeError} грани вне диапазонов
 */
export function scatterMissPoint(p = {}) {
  const { directionRoll, distanceRoll } = optionalObject(p, "scatterMissPoint"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  face10(directionRoll, "directionRoll");
  intGE(distanceRoll, "distanceRoll", 1);
  if (distanceRoll > 5) fail(`distanceRoll вне 1–5: ${distanceRoll}`);
  return { direction: directionRoll, distance: distanceRoll };
}

/**
 * Распределение пары «огрин-персонаж + его товарищ» в области (п. 0, D-116): защищённый приказом
 * «Прячься за меня!» товарищ не задет; огрин в области — только своё попадание, лишнего нет; огрин вне области
 * при товарище внутри — **одно** попадание вместо товарища (торс, общий бросок, без теста Ловкости и уклонения).
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/06 Приказы огринов.md — с. 91–92: «Прячься за меня!»
 * @param {object} p `{ ogrynInArea, comradeInArea, comradeProtected }`
 * @returns {{ogrynHit: boolean, comradeHit: boolean, substitute: boolean}}
 * @throws {RangeError} флаги не boolean
 */
export function ogrynBlast(p = {}) {
  const { ogrynInArea, comradeInArea, comradeProtected } = optionalObject(p, "ogrynBlast"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(ogrynInArea, "ogrynInArea");
  isBool(comradeInArea, "comradeInArea");
  isBool(comradeProtected, "comradeProtected");
  const substitute = comradeInArea && !ogrynInArea;
  return { ogrynHit: ogrynInArea || substitute, comradeHit: comradeInArea && !comradeProtected && ogrynInArea, substitute };
}

/**
 * Задетые «Распыляющим» (п. 2): конус с вершиной у стрелка (или смещённой — `sprayOrigin`), угол 30°, длина =
 * дистанция стрельбы; задетые — все в конусе, кроме **полностью** скрытых укрытием (`fullyHidden`, решает
 * Мастер). Порядок (D-100 «в»): каждый задетый **персонаж** — средний (+0) тест Ловкости [Ц2] (успех — не задет,
 * провал — попадание в `body`); товарищ задёт **автоматически** (п. 0, без теста и реакций).
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Распыляющее (Spray).md — конус 30°, тест Ловкости
 * @param {object} p `{ length, targets }` — `length` — длина конуса (м); `targets` — `{id, distance, roll?, ag?,
 *   comrade?, fullyHidden?}`; `roll`/`ag` обязательны для персонажей в конусе
 * @returns {{hits: Array<{id, zone: 'body'}>, tested: Array, excluded: Array, outOfRange: Array, passed: Array}}
 * @throws {RangeError} `length` ≤ 0, неверные входы целей
 */
export function sprayHits(p = {}) {
  const { length, targets } = optionalObject(p, "sprayHits"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  numGE(length, "length", 0);
  if (length <= 0) fail(`length — длина конуса > 0: ${length}`);
  if (!Array.isArray(targets)) fail("targets — массив целей в конусе");
  const hits = [], tested = [], excluded = [], outOfRange = [], passed = [];
  targets.forEach((t, i) => {
    if (!isObj(t)) fail(`targets[${i}] — объект {id, distance, roll, ag, comrade, fullyHidden}`);
    const id = t.id;
    if (t.fullyHidden === true) { excluded.push(id); return; } // частичное укрытие не защищает (D-053)
    const dist = numGE(t.distance, `targets[${i}].distance`, 0);
    if (dist > length) { outOfRange.push(id); return; }
    if (t.comrade === true) { hits.push({ id, zone: "body" }); return; } // попадание автоматическое (п. 0)
    optBool(t.comrade, `targets[${i}].comrade`);
    optBool(t.fullyHidden, `targets[${i}].fullyHidden`);
    const roll = intGE(t.roll, `targets[${i}].roll`, 1); // средний (+0): успех — не задет, провал — попадание [Ц2]
    const ag = numGE(t.ag, `targets[${i}].ag`, 0);
    tested.push(id);
    if (!resolveRolledTest(roll, ag).success) hits.push({ id, zone: "body" }); // D-014: 01 — автоуспех, 100 — автопровал (ревью Q-167 O1)
    else passed.push(id);
  });
  return { hits, tested, excluded, outOfRange, passed };
}

/**
 * Один бросок урона на распыление и его осечка (п. 2, D-100 «б», порядок п. 0 ревью Q-115): сначала исход
 * `resolveJam({kind: 'spray'})` по `sprayDice` — натуральным граням **всех** костей выстрела (общей базы и к10
 * всех индивидуальных к5 приказа), собранным **до** нанесения урона кому-либо; `noDamage` — ни одна цель
 * (включая товарищей) урона не получает. Если попаданий нет — броска урона нет и осечки нет. Затем у каждого
 * задетого — свой `raw`: общая база + его кость приказа (если условия выполнены — вход от вызывающей стороны).
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/09 Зажигательное оружие.md — «Аид Mk III» [Ц23]
 * Замена кости ступенями (п. 0, D-032; ревью Q-167 B1): одна на атаку — на общую кость
 * (`replaceIndex < baseDice.length`, действует на **всех** задетых) или на к5 приказа
 * **одного** задетого (`replaceIndex = baseDice.length`, только его `raw`; при нескольких костях
 * приказа — `replaceHitId`). `sprayDice` — натуральные грани **до** замены, затем `resolveJam` —
 * порядок п. 0 / 2.3–2.4 сохранён.
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/09 Зажигательное оружие.md — «Аид Mk III» [Ц23]
 * @param {object} p `{ hits, baseDice, flat, weapon, grants, addSb?, sb?, dos?, replaceIndex?, replaceHitId?,
 *   alreadyReplaced? }` — `hits` — задетые после тестов Ловкости и уклонений `{id, orderDie?}`;
 *   `grants` — объект (форма JAMS); `replaceIndex` — номер кости для замены (слот к5 приказа —
 *   `baseDice.length`); `replaceHitId` — задетый, чья к5 заменяется; `alreadyReplaced` — замена уже
 *   израсходована этой атакой (D-032)
 * @returns {{sprayDice: number[], jam: object|null, raws: Array<{id, raw, values, faces, replaced}>|null,
 *   reason: 'noHits'|'noDamage'|null}}
 * @throws {RangeError} неверные входы костей/оружия; вторая замена за атаку (D-032); неоднозначная к5 приказа
 */
export function resolveSprayDamage(p = {}) {
  const { hits, baseDice, flat = 0, weapon, grants = {}, addSb = false, sb = 0, dos = 0, replaceIndex = null, replaceHitId, alreadyReplaced = false } = optionalObject(p, "resolveSprayDamage"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(hits)) fail("hits — массив задетых");
  if (!Array.isArray(baseDice)) fail("baseDice — массив натуральных граней общей кости/костей урона (к10)");
  baseDice.forEach((d, i) => face10(d, `baseDice[${i}]`));
  intGE(flat, "flat", -10000);
  if (hits.length === 0) return { sprayDice: [], jam: null, raws: null, reason: "noHits" }; // броска урона нет — осечки нет
  const orderFaces = hits.map((h, i) => {
    if (h !== null && typeof h === "object" && !Array.isArray(h) && h.orderDie !== undefined) {
      if (!isObj(h.orderDie)) fail(`hits[${i}].orderDie — {raw} кости приказа`);
      return face10(h.orderDie.raw, `hits[${i}].orderDie.raw`);
    }
    return null;
  }).filter((x) => x !== null);
  const sprayDice = [...baseDice, ...orderFaces]; // грани всех костей выстрела — до урона (ONHIT п. 4)
  const jam = resolveJam({ kind: "spray", sprayDice, weapon, grants });
  if (jam.noDamage === true) return { sprayDice, jam, raws: null, reason: "noDamage" }; // урона нет никому
  // замена ступенями (D-032): общая кость — всем; к5 приказа — одному задетому
  const ri = replaceIndex;
  if (ri !== null && ri !== undefined) {
    intGE(ri, "replaceIndex", 0);
    if (ri > baseDice.length) fail(`replaceIndex вне костей выстрела (общие 0…${baseDice.length - 1}, к5 приказа — ${baseDice.length}): ${ri}`);
  }
  if (ri !== null && ri !== undefined && ri < baseDice.length && replaceHitId !== undefined) {
    fail("replaceHitId — только для замены к5 приказа одного задетого (общая кость действует на всех, D-032)");
  }
  if (replaceHitId !== undefined && (ri === null || ri === undefined)) fail("replaceHitId без replaceIndex — замена не объявлена");
  let targetId;
  if (ri === baseDice.length) {
    const orderHits = hits.filter((h) => h.orderDie !== undefined);
    if (replaceHitId === undefined) {
      if (orderHits.length > 1) fail("replaceHitId: укажи задетого, чья к5 приказа заменяется (несколько костей приказа, D-032)");
      targetId = orderHits.length === 1 ? orderHits[0].id : undefined;
    } else targetId = replaceHitId;
    if (targetId === undefined || !hits.some((h) => h.id === targetId && h.orderDie !== undefined)) {
      fail(`replaceHitId: ${replaceHitId} — у этого задетого нет кости приказа`);
    }
  }
  const raws = hits.map((h) => {
    const index = ri === baseDice.length ? (h.id === targetId ? ri : null) : ri ?? null; // к5 — только его raw
    return { id: h.id, ...areaDamageBase({ dice: baseDice, flat, orderDie: h.orderDie ?? null, addSb, sb, dos, replaceIndex: index, alreadyReplaced }) };
  });
  return { sprayDice, jam, raws, reason: null };
}

/**
 * Уклонение от атаки по площади (п. 0, п. 2) [Ц18]: задетый может уклониться реакцией — выйти за границу
 * области не дальше БЛ метров (`OW-COMBAT-EVASION`, `area: true`); успех снимает **только его** попадание.
 * В узком коридоре (`constrained`) выхода нет — автоматический провал. Скорость БЛ — `OW-CORE-MOVEMENT`.
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ exitDistance, agBonus, roll, target, constrained? }`
 * @returns {{escaped: boolean, success: boolean}}
 * @throws {RangeError} неверные входы
 */
export function areaEvasion(p = {}) {
  const { exitDistance, agBonus, roll, target, constrained = false } = optionalObject(p, "areaEvasion"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  numGE(exitDistance, "exitDistance", 0);
  numGE(agBonus, "agBonus", 0);
  numGE(target, "target", 0);
  isBool(constrained, "constrained");
  const t = evasionTest(target, roll, constrained);
  return { escaped: t.success && exitDistance <= agBonus, success: t.success };
}

/**
 * Смещённая вершина конуса «Распыляющего» (п. 2, ревью Q-106): профиль с `sprayOriginMax` (пушка «Инферно» —
 * половина дистанции [Ц23]) позволяет стрелку выбрать вершину на линии от оружия на расстоянии `0 … sprayOriginMax`;
 * длина конуса — дистанция стрельбы **от выбранной вершины**. У обычного распыляющего оружия `sprayOriginMax = 0`.
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ range, sprayOriginMax?, chosen? }`
 * @returns {{originDistance: number}}
 * @throws {RangeError} `chosen` вне `0 … sprayOriginMax`
 */
export function sprayOrigin(p = {}) {
  const { range, sprayOriginMax = 0, chosen = 0 } = optionalObject(p, "sprayOrigin"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  numGE(range, "range", 0);
  if (range <= 0) fail(`range — дистанция стрельбы > 0: ${range}`);
  numGE(sprayOriginMax, "sprayOriginMax", 0);
  numGE(chosen, "chosen", 0);
  if (chosen > sprayOriginMax) fail(`chosen: вершина дальше ${sprayOriginMax} м от оружия: ${chosen}`);
  return { originDistance: chosen };
}

/**
 * Облако дыма (п. 3): попадание создаёт облако `{kind: 'smoke', centre, diameter: X, rounds, blocksSensors}` в
 * месте попадания; **диаметр** X м (радиус X/2) [Ц3]; `rounds = 1к10 + 10`, Мастер может сократить по погоде
 * («или меньше»); ослепляющий боеприпас блокирует датчики тепла (`blocksSensors: true` — флаг карточки
 * боеприпаса [Ц17]), обычный дым — только зрение и оптику [Ц16].
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Дымовое (Х) (Smoking (X)).md — облако дыма
 * @param {object} p `{ diameter, roll, weatherRounds?, blocksSensors?, centre? }` — `roll` — грань к10
 * @returns {{kind: 'smoke', centre, diameter: number, radius: number, rounds: number, blocksSensors: boolean}}
 * @throws {RangeError} `diameter`/`roll`/`weatherRounds` вне диапазонов
 */
export function smokeCloud(p = {}) {
  const { diameter, roll, weatherRounds = null, blocksSensors = false, centre = null } = optionalObject(p, "smokeCloud"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  intGE(diameter, "diameter", 1);
  face10(roll, "roll");
  isBool(blocksSensors, "blocksSensors");
  if (centre !== null && centre !== undefined && (typeof centre !== "object")) fail("centre — объект координат или null");
  let rounds = roll + 10;
  if (weatherRounds !== null && weatherRounds !== undefined) {
    intGE(weatherRounds, "weatherRounds", 0); // Мастер сокращает по погоде («или меньше») [Ц3]
    rounds = weatherRounds;
  }
  return { kind: "smoke", centre, diameter, radius: diameter / 2, rounds, blocksSensors };
}

/**
 * Исчезновение облака (п. 3, D-083 «д»): облако исчезает **в той же точке инициативы** через `rounds` раундов —
 * в начале хода того, в чей ход оно создано, а не в конце раунда (ревью Q-106): в раунде создания `rounds`
 * раундов подряд (включая текущий) живо; в раунде `createdRound + rounds` живо только до начала хода создателя.
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ createdRound, createdInitiative, rounds, round, initiative }` — инициативы — числа (меньше = раньше)
 * @returns {{alive: boolean}}
 * @throws {RangeError} раунды не целые ≥ 1
 */
export function smokeExpiry(p = {}) {
  const { createdRound, createdInitiative, rounds, round, initiative } = optionalObject(p, "smokeExpiry"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  intGE(createdRound, "createdRound", 1);
  intGE(rounds, "rounds", 0);
  intGE(round, "round", 1);
  const alive = round < createdRound + rounds || (round === createdRound + rounds && initiative < createdInitiative);
  return { alive };
}

/**
 * Скрывает ли облако от наблюдателя (п. 3) [Ц16][Ц17]: цели, скрытые дымом, — `target.obscured`
 * (`OW-COMBAT-CIRCUMSTANCES`, −20 к тестам ДБ, +10 к «Скрытности» скрытого). Обычный дым скрывает только от
 * зрения и оптики — наблюдатель с датчиками тепла (тепловизор) не считает цель скрытой; ослепляющий боеприпас
 * (`blocksSensors: true`) блокирует и такие датчики. Кто скрыт (внутри облака или за ним на линии огня) — геометрия/Мастер.
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ blocksSensors, thermalSight? }`
 * @returns {boolean} — цель `obscured` для этого наблюдателя
 * @throws {RangeError} флаги не boolean
 */
export function smokeBlocks(p = {}) {
  const { blocksSensors, thermalSight = false } = optionalObject(p, "smokeBlocks"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(blocksSensors, "blocksSensors");
  isBool(thermalSight, "thermalSight");
  return blocksSensors ? true : !thermalSight;
}

/**
 * Сила электромагнитного поля (п. 4) [Ц4]: `r = к10 + haywireMod` (модификаторы оружия) → ступень `L`:
 * `r ≤ 2` → 0 (незначительное), 3–4 → 1 (слабый сбой), 5–6 → 2 (серьёзный сбой), `r ≥ 7` → 3 (мёртвая зона);
 * строка 9–10 «Длительная мёртвая зона» = мёртвая зона, без отличий (D-100 «г»).
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Электромагнитное (Х) (Haywire (X)).md — Таблица 6-8
 * @param {object} p `{ roll, haywireMod? }` — `roll` — грань к10; `haywireMod` — модификаторы оружия (целое)
 * @returns {{level: number}} 0 — поле не создаётся
 * @throws {RangeError} `roll` вне 1–10, `haywireMod` не целое
 */
export function haywireRollLevel(p = {}) {
  const { roll, haywireMod = 0 } = optionalObject(p, "haywireRollLevel"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  face10(roll, "roll");
  if (!Number.isInteger(haywireMod)) fail(`haywireMod должен быть целым: ${haywireMod}`);
  const r = roll + haywireMod;
  const level = r <= 2 ? 0 : r <= 4 ? 1 : r <= 6 ? 2 : 3;
  return { level };
}

/**
 * Поле после атаки (п. 4): центр — точка попадания, радиус `X` м; ступень 0 — поле **не создаётся**
 * (кейс 27; более слабое поле не заменяет существующее — «не складывают свой эффект» [Ц4]).
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ radius, roll, haywireMod?, round? }`
 * @returns {{kind: 'haywire', radius: number, level: number, createdRound: number}|null}
 * @throws {RangeError} неверные входы
 */
export function haywireField(p = {}) {
  const { radius, roll, haywireMod = 0, round = 1 } = optionalObject(p, "haywireField"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  intGE(radius, "radius", 1);
  intGE(round, "round", 1);
  const { level } = haywireRollLevel({ roll, haywireMod });
  return level === 0 ? null : { kind: "haywire", radius, level, createdRound: round };
}

/**
 * Текущая ступень в точке (п. 4): поля независимы, каждое со своим ослабеванием — на ступень за раунд
 * («на следующий ход станет слабым») [Ц4]; в каждой точке действует **наибольшая** текущая ступень полей,
 * покрывающих точку (покрытие — геометрия/вызывающая сторона); более слабое поле там игнорируется, сложения
 * нет (D-100 «д»). Ступень 0 — поле исчезает.
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ fields, round }` — `fields` — поля, покрывающие точку (`{level, createdRound}`)
 * @returns {number|null} ступень или `null`, если поля нет
 * @throws {RangeError} `fields` не массив
 */
export function haywireLevelAt(p = {}) {
  const { fields, round } = optionalObject(p, "haywireLevelAt"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(fields)) fail("fields — массив полей, покрывающих точку");
  intGE(round, "round", 1);
  let best = 0;
  for (const f of fields) {
    if (!isObj(f)) fail("поле — {level, createdRound}");
    intGE(f.level, "field.level", 0);
    if (f.level > 3) fail(`field.level вне 0–3: ${f.level}`);
    intGE(f.createdRound, "field.createdRound", 1);
    best = Math.max(best, Math.max(0, f.level - (round - f.createdRound)));
  }
  return best > 0 ? best : null;
}

/**
 * Эффекты поля для персонажа/предмета в точке (п. 4) на момент действия или теста:
 * `L = 1` — −10 к тестам действий, требующих взаимодействия с технологическими устройствами (стрельба из
 * дистанционного оружия без «Примитивного», «Технологии», физические действия носителя силовой брони), база
 * передвижения носителя силовой брони `B − 1` [Ц6]; `L = 2` — то же с −20, `B − 3`, высокотехнологичное оружие
 * ближнего действует как обычное низкотехнологичное (`mundaneMelee`) [Ц7]; `L = 3` — устройства не работают
 * (`techDisabled`), носитель силовой брони — `B = 1` (штрафа к его физическим тестам нет — броня разряжена),
 * кибернетическая замена внутреннего органа — +1 уровень усталости за раунд [Ц8]. Предел ±60 — `OW-CORE-DIFFICULTY`.
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ level, tech?, primitive?, powerArmor?, base?, cyborg? }`
 * @returns {{techTestMod: number|null, techDisabled: boolean, powerArmorBase: number|null,
 *   physicalTestMod: number|null, mundaneMelee: boolean, fatiguePerRound: number}}
 * @throws {RangeError} `level` вне 0–3
 */
export function haywireEffects(p = {}) {
  const { level, tech = false, primitive = false, powerArmor = false, base = 0, cyborg = false } = optionalObject(p, "haywireEffects"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  intGE(level, "level", 0);
  if (level > 3) fail(`level вне 0–3: ${level}`);
  isBool(tech, "tech"); isBool(primitive, "primitive"); isBool(powerArmor, "powerArmor"); isBool(cyborg, "cyborg");
  numGE(base, "base", 0);
  const techApplies = tech && !primitive;
  return {
    techTestMod: techApplies && level === 1 ? -10 : techApplies && level === 2 ? -20 : techApplies && level >= 3 ? null : 0,
    techDisabled: techApplies && level >= 3,
    powerArmorBase: powerArmor && level === 1 ? base - 1 : powerArmor && level === 2 ? base - 3 : powerArmor && level >= 3 ? 1 : null,
    physicalTestMod: powerArmor && level === 1 ? -10 : powerArmor && level === 2 ? -20 : null,
    mundaneMelee: level >= 2,
    fatiguePerRound: cyborg && level >= 3 ? 1 : 0,
  };
}

/**
 * Модификаторы «Разброса» по полосе дистанции (п. 5) [Ц10]: по `traitBand` из `OW-COMBAT-CIRCUMSTANCES` п. 1
 * (в том числе пистолет с «Разбросом» в ближнем бою — `pointBlank`): в упор — `+10` к тесту и `+3` к урону
 * каждого попадания; короткая — только `+10`; дальняя и сверхдальняя — `flat − 3` к урону; нормальная — без
 * изменений. Модификаторы особенности — сверх модификаторов полосы самой `OW-COMBAT-CIRCUMSTANCES`.
 * @rule OW-COMBAT-QUALITY-AREA
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Разброс (Scatter).md — Таблица модификаторов
 * @param {string} traitBand — полоса из `rangeBand(...)` (`traitBand`)
 * @returns {{attackMod: number, damageFlat: number}}
 * @throws {RangeError} полоса вне перечисления
 */
export function scatterModifier(traitBand) {
  const table = {
    pointBlank: { attackMod: 10, damageFlat: 3 },
    short: { attackMod: 10, damageFlat: 0 },
    normal: { attackMod: 0, damageFlat: 0 },
    long: { attackMod: 0, damageFlat: -3 },
    extreme: { attackMod: 0, damageFlat: -3 },
  };
  if (!(traitBand in table)) fail(`traitBand: ${traitBand} (pointBlank | short | normal | long | extreme)`);
  return table[traitBand];
}

/**
 * Подрывной заряд (п. 6, D-104) [Ц21]: масса взрывчатки `kg` — целое ≥ 1 (заряды по 1 кг можно объединять);
 * профиль взрыва — урон `3к10 + 2·kg`, тип `X` (взрывной), ББ 0, «Взрыв (5·kg)». Атаки и теста ДБ нет — центр
 * место установки; задетые, торс, общий бросок урона, флак вне центра, уклонение — по п. 1 и п. 0.
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ kg }`
 * @returns {{kind: 'demolitionCharge', damage: {dice: {count: 3, sides: 10}, flat: number, type: 'explosive'},
 *   pen: 0, sb: 0, blast: number}}
 * @throws {RangeError} `kg` не целое ≥ 1
 */
export function demolitionCharge(p = {}) {
  const { kg } = optionalObject(p, "demolitionCharge"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  intGE(kg, "kg", 1);
  return { kind: "demolitionCharge", damage: { dice: { count: 3, sides: 10 }, flat: 2 * kg, type: "explosive" }, pen: 0, sb: 0, blast: 5 * kg };
}

/**
 * Запрет «Объявленного выстрела» оружием с «Распыляющим» [Ц2] или «Взрывом» (D-114 «б»: зона у всех задетых —
 * торс) — проверка допустимости действия (`OW-COMBAT-ACTIONS`, вход оружия `spray`).
 * @rule OW-COMBAT-QUALITY-AREA
 * @param {object} p `{ calledShot, weapon }` — `weapon` — флаги особенностей `{spray?, blast?}`
 * @returns {{ok: true}}
 * @throws {RangeError} `calledShot` у оружия с «Распыляющим» или «Взрывом»
 */
export function calledShotCheck(p = {}) {
  const { calledShot = false, weapon = {} } = optionalObject(p, "calledShotCheck"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(calledShot, "calledShot");
  if (!isObj(weapon)) fail("weapon — объект флагов особенностей {spray?, blast?}");
  optBool(weapon.spray, "weapon.spray");
  optBool(weapon.blast, "weapon.blast");
  if (calledShot && (weapon.spray === true || weapon.blast === true)) {
    fail("«Объявленный выстрел» запрещён оружием с «Распыляющим» [Ц2] и «Взрывом» (D-114 «б»)");
  }
  return { ok: true };
}
