/**
 * OW-COMBAT-MANOEUVRES — исходы приёмов ближнего боя: финт, манёвр (толчок), сбивание с ног,
 * оглушение, талант «Нокдаун» (карточка `rules-spec/08-combat/OW-COMBAT-MANOEUVRES.md`, снимок 1ce5b7a).
 * Маршрутизация приёмов в ходе (допустимость, бюджет) — `actions.mjs`; порядок состязательного теста —
 * `dice/opposed.mjs`; урон и броня — `armour.mjs` / `damage.mjs`; гнев — `righteous-fury.mjs`;
 * дубль при товарище — `doubles-comrade.mjs`. Здесь — только исходы. Все функции чистые;
 * ошибки данных — `RangeError` (карточка «Ошибки данных»).
 */
import { resolveArmourHit, zoneArmour } from "./armour.mjs";
import { optionalObject, optionalArray, optionalBool, requireRecord } from "./validate.mjs";
import { rawDamage } from "./damage.mjs";
import { furyTriggered } from "./righteous-fury.mjs";
import { resolveDouble } from "./doubles-comrade.mjs";
import { reverseRoll, zoneForNumber } from "./hit-location.mjs";
import { resolveRolledTest } from "../dice/auto.mjs";
import { testTarget } from "../dice/modifiers.mjs";

const intGE = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name}: ${v} — целое ≥ ${min}`);
  return v;
};
const intAny = (v, name) => {
  if (!Number.isInteger(v)) throw new RangeError(`${name}: ${v} — целое`);
  return v;
};

/** Грань к10 из rng в [0, 1). */
function rollFace(rng, name = "rng") {
  if (typeof rng !== "function") throw new RangeError(`${name}: требуется функция`);
  const v = rng();
  if (typeof v !== "number" || v < 0 || v >= 1) throw new RangeError(`${name} вне [0, 1): ${v}`);
  return 1 + Math.floor(v * 10);
}

/** Значение кости урона профиля из грани к10: «Примитивное (Х)» ограничивает грань; к5 — половина с округлением вверх (D-014). */
function dieFromFace(profile, faceValue) {
  intGE(faceValue, "face", 1);
  const capped = profile.primitive !== undefined ? Math.min(faceValue, intGE(profile.primitive, "primitive", 1)) : faceValue;
  const sides = profile.sides === undefined ? 10 : profile.sides; // D-146: явный null ≠ отсутствие (к10 — природное/без оружия)
  intGE(sides, "profile.sides", 1);
  return Math.ceil((capped * sides) / 10);
}

/**
 * Адаптер `opposed` (п. 0) → `{result, winnerDos}`. Вход — выход `resolveOpposed` (OW-CORE-OPPOSED;
 * сторона a — атакующий): `{winner: 'a'|'b'|null, outcome: 'win'|'bothFailed'|'reroll', dos}`.
 * `result` — attackerWon|defenderWon|bothFailed|reroll; `winnerDos` — ступени победителя (при
 * bothFailed/reroll победителя нет). `gmDecision` не принимается (ревью 10, кейс 7a).
 * @rule OW-COMBAT-MANOEUVRES
 * @param {{winner: 'a'|'b'|null, outcome: 'win'|'bothFailed'|'reroll', dos?: number}} opposed
 * @returns {{result: string, winnerDos: number|undefined}}
 * @throws {RangeError} `opposed` не по контракту
 */
export function opposedResult(opposed) {
  opposed = requireRecord(opposed, "opposed"); // Q-266 R5: декорированный массив — RangeError
  if (!Object.hasOwn(opposed, "winner")) throw new RangeError("opposed.winner: обязателен ('a' | 'b' | null)"); // Q-266 R5/C-076: JSDoc {winner, outcome, dos?}, явный null ≠ отсутствие (D-146)
  const { winner, outcome, dos } = opposed;
  if (outcome !== "win" && outcome !== "bothFailed" && outcome !== "reroll") {
    throw new RangeError(`opposed.outcome "${outcome}" вне win|bothFailed|reroll`);
  }
  if (winner !== "a" && winner !== "b" && winner !== null && winner !== undefined) {
    throw new RangeError(`opposed.winner "${winner}" вне a|b|null`);
  }
  if (outcome === "reroll" || outcome === "bothFailed") {
    if (winner !== null && winner !== undefined) throw new RangeError(`opposed: winner при outcome "${outcome}" запрещён`);
    return { result: outcome, winnerDos: undefined };
  }
  if (winner !== "a" && winner !== "b") throw new RangeError("opposed: outcome \"win\" требует winner a|b");
  if (!Number.isInteger(dos) || dos < 1) throw new RangeError(`opposed: dos ${dos} — целое ≥ 1 при outcome "win"`);
  return { result: winner === "a" ? "attackerWon" : "defenderWon", winnerDos: dos };
}

/**
 * Метка финта (п. 1). `opposed` — состязательный тест Ближнего боя (п. 0); при победе атакующего
 * создаётся метка: `scope: 'nextStandard'` (по умолчанию) — первая стандартная атака этого хода по той
 * же цели; `scope: 'combined'` («Боксёр») — попутный финт с атакой `attackId`. «Отвлекающий удар»
 * (`via`) — штраф −10 к самому тесту (модификатор подаёт вызывающая сторона), на метку не влияет.
 * Метки нет при победе защитника / bothFailed / reroll.
 * @rule OW-COMBAT-MANOEUVRES
 * @param {{opposed: object, attackerId: string, targetId: string, turnId: string, scope?: string, attackId?: string, via?: string}} ctx
 * @returns {{result: string, winnerDos?: number, mark?: object}}
 * @throws {RangeError} метка без attackerId/targetId/turnId; scope вне nextStandard|combined; combined без attackId
 */
export function feint(ctx) {
  ctx = requireRecord(ctx, "ctx"); // Q-266 R5: декорированный массив — RangeError
  for (const k of ["attackerId", "targetId", "turnId"]) {
    if (typeof ctx[k] !== "string" || ctx[k].length === 0) throw new RangeError(`feint.${k}: требуется непустая строка`);
  }
  if (ctx.via !== undefined && (typeof ctx.via !== "string" || ctx.via.length === 0)) throw new RangeError("feint.via: непустая строка"); // D-149: форма заданного
  const { result, winnerDos } = opposedResult(ctx.opposed);
  if (result !== "attackerWon") return { result, winnerDos, mark: undefined };
  const scope = ctx.scope === undefined ? "nextStandard" : ctx.scope; // D-146: явный null ≠ отсутствие
  if (scope !== "nextStandard" && scope !== "combined") throw new RangeError(`feint.scope "${scope}" вне nextStandard|combined`);
  if (scope === "combined" && (typeof ctx.attackId !== "string" || ctx.attackId.length === 0)) {
    throw new RangeError("feint: метка scope 'combined' требует attackId");
  }
  const mark = { attackerId: ctx.attackerId, targetId: ctx.targetId, turnId: ctx.turnId, scope, used: false };
  if (scope === "combined") mark.attackId = ctx.attackId;
  return { result, winnerDos, mark };
}

/**
 * Расход метки финта при атаке (п. 1.3): `nextStandard` защищает первый бросок standardAttack этого хода
 * этого атакующего по той же цели (в т. ч. дистанционный; бой двумя руками — только первая атака:
 * `attackIndex: 1` уже не защищён); `combined` — атаку с данным `attackId`. Защищённая атака не может
 * быть отражена избеганием: `noDodge`/`noParry` получают источник `'feint'` (OW-COMBAT-EVASION п.
 * «нельзя избежать»). Метка израсходована (`used: true`), только когда атака была защищена, — промах
 * не важен (D-069); в другом ходу / другим атакующим / по другой цели метка не действует.
 * @rule OW-COMBAT-MANOEUVRES
 * @param {object} mark метка из `feint`
 * @param {{id: string, attackerId?: string, targetId?: string, turnId: string, attackId?: string, attackIndex?: number}} attack
 * @returns {{protected: boolean, noDodge: string[], noParry: string[], mark: object}}
 * @throws {RangeError} `mark`/`attack.id` не по контракту
 */
export function consumeFeintMark(mark, attack) {
  mark = requireRecord(mark, "mark"); // Q-266 R5: null/декорированный массив — RangeError
  if (typeof mark.scope !== "string" || !(["nextStandard", "combined"].includes(mark.scope))) {
    throw new RangeError(`mark.scope "${mark.scope}" вне nextStandard|combined`);
  }
  if (mark.used !== undefined && typeof mark.used !== "boolean") throw new RangeError(`mark.used: ${mark.used} — boolean`);
  for (const k of ["attackerId", "targetId", "turnId"]) {
    if (typeof mark[k] !== "string" || mark[k].length === 0) throw new RangeError(`mark.${k}: требуется непустая строка`);
  }
  if (mark.scope === "combined" && (typeof mark.attackId !== "string" || mark.attackId.length === 0)) {
    throw new RangeError("mark scope 'combined': требуется attackId");
  }
  attack = requireRecord(attack, "attack");
  if (typeof attack.id !== "string" || attack.id.length === 0) throw new RangeError("attack.id: требуется непустая строка");
  // D-149: форма заданных полей attack — до семантических возвратов idle
  for (const k of ["targetId", "attackId"]) if (attack[k] !== undefined && (typeof attack[k] !== "string" || attack[k].length === 0)) throw new RangeError(`attack.${k}: непустая строка`);
  for (const k of ["attackerId", "turnId"]) {
    if (attack[k] !== undefined && (typeof attack[k] !== "string" || attack[k].length === 0)) throw new RangeError(`attack.${k}: непустая строка`);
  }
  if (attack.attackIndex !== undefined && !Number.isInteger(attack.attackIndex)) throw new RangeError(`attack.attackIndex: ${attack.attackIndex} — целое`);
  const idle = { protected: false, noDodge: [], noParry: [], mark };
  if (mark.used === true || attack.turnId !== mark.turnId || attack.attackerId !== mark.attackerId) return idle;
  let match;
  if (mark.scope === "nextStandard") {
    match = attack.id === "standardAttack" && attack.targetId === mark.targetId && attack.attackIndex !== 1;
  } else if (mark.scope === "combined") {
    match = attack.attackId === mark.attackId;
  } else {
    throw new RangeError(`mark.scope "${mark.scope}" вне nextStandard|combined`);
  }
  if (!match) return idle;
  return { protected: true, noDodge: ["feint"], noParry: ["feint"], mark: { ...mark, used: true } };
}

/**
 * Манёвр (п. 2): при победе атакующего цель сдвигается на 1 м в направлении, выбранном атакующим
 * (`direction: 'attackerChoice'`); атакующий может пройти этот же метр (`attackerMayFollow: true`).
 * Направление и проходимость (стена, другой противник, обрыв) — решение Мастера.
 * @rule OW-COMBAT-MANOEUVRES
 * @param {{opposed: object}} ctx
 * @returns {{result: string, winnerDos?: number, push?: object}}
 * @throws {RangeError} `opposed` не по контракту
 */
export function manoeuvre(ctx) {
  ctx = requireRecord(ctx, "ctx"); // Q-266 R5: null/декорированный массив — RangeError
  const { result, winnerDos } = opposedResult(ctx.opposed);
  return {
    result,
    winnerDos,
    push: result === "attackerWon" ? { meters: 1, direction: "attackerChoice", attackerMayFollow: true } : undefined,
  };
}

/**
 * Цели состязательного теста Силы сбивания (пп. 2–3): атакующий `Сила + (via ≠ 'half' ? 10 : 0) +
 * aimBonus + external.attacker` (+20 натиска НЕ входит — он к тесту Ближнего боя, D-066 [Ц11]);
 * защитник `Сила + (defenderSturdy ? 20) + external.defender` («Коренастое» +20 и против сбивания, кейс 21).
 * Внешние модификаторы — целые любого знака (усталость −10, «сбит с ног», условия боя — п. 0,
 * D-080 «г»); сумма модификаторов каждой стороны — с пределом ±60 через `testTarget` (D-016, п. 0),
 * как в `stunAttack`.
 * @rule OW-COMBAT-MANOEUVRES
 * @param {{attackerStrength: number, defenderStrength?: number, via?: string, aimBonus?: number, defenderSturdy?: boolean, external?: {attacker?: number, defender?: number}}} ctx
 * @returns {{attackerTarget: number, defenderTarget: number|undefined}}
 * @throws {RangeError} `via` вне half|afterMove|charge; `aimBonus` вне {0, 10, 20}; характеристика не целое ≥ 0; `external` — не целое
 */
export function knockDownTargets(ctx) {
  ctx = requireRecord(ctx, "ctx"); // Q-266 R5: null/декорированный массив — RangeError
  const via = ctx.via === undefined ? "half" : ctx.via; // D-146: явный null ≠ отсутствие
  if (via !== "half" && via !== "afterMove" && via !== "charge") throw new RangeError(`via "${via}" вне half|afterMove|charge`);
  const aim = ctx.aimBonus === undefined ? 0 : ctx.aimBonus; // D-146: явный null ≠ отсутствие
  if (aim !== 0 && aim !== 10 && aim !== 20) throw new RangeError(`aimBonus ${aim} вне {0, 10, 20}`);
  optionalBool(ctx.defenderSturdy, "ctx.defenderSturdy"); // Q-266 R5: boolean, не truthy
  const ext = optionalObject(ctx.external, "ctx.external"); // B-064/C-067: отсутствие → {}, null/массив — RangeError (B-026: валидация до ветвления)
  const extAttacker = ext.attacker === undefined ? 0 : intAny(ext.attacker, "external.attacker"); // D-146: null — RangeError
  const extDefender = ext.defender === undefined ? 0 : intAny(ext.defender, "external.defender");
  const attackerTarget = testTarget(intGE(ctx.attackerStrength, "attackerStrength"), [
    via === "half" ? 0 : 10,
    aim,
    extAttacker, // любого знака — усталость −10 и т. п. (п. 0, D-080 «г»)
  ]).target; // предел суммы модификаторов ±60 — D-016
  const defenderTarget = ctx.defenderStrength === undefined
    ? undefined
    : testTarget(intGE(ctx.defenderStrength, "defenderStrength"), [
      ctx.defenderSturdy === true ? 20 : 0,
      extDefender,
    ]).target;
  return { attackerTarget, defenderTarget };
}

/**
 * Исход сбивания (п. 4): `attackerWon` → `targetProne: true`, при `winnerDos ≥ 2` — `damageOption: true`
 * (п. 5, по выбору атакующего — тогда `damage` из `knockDownDamage`); `defenderWon` → при `winnerDos ≥ 2` —
 * `attackerProne: true`; `bothFailed` / `reroll` — ничего не меняется. Избегания и дубля нет (п. 0).
 * @rule OW-COMBAT-MANOEUVRES
 * @param {{opposed: object, via?: string, aimBonus?: number, damageChosen?: boolean, profile?: object, sb?: number, tb?: number, pieces?: object[], faces?: number[], unarmedFatigue?: boolean, threshold?: number, extraDamage?: number, rng?: Function}} ctx
 * @returns {{result: string, winnerDos?: number, targetProne: boolean, attackerProne: boolean, damageOption: boolean, damage?: object}}
 * @throws {RangeError} `via`/`aimBonus` вне множеств; `opposed` не по контракту
 */
export function knockDown(ctx) {
  ctx = requireRecord(ctx, "ctx"); // Q-266 R5: null/декорированный массив — RangeError
  const via = ctx.via === undefined ? "half" : ctx.via; // D-146: явный null ≠ отсутствие
  if (via !== "half" && via !== "afterMove" && via !== "charge") throw new RangeError(`via "${via}" вне half|afterMove|charge`);
  if (ctx.aimBonus !== undefined && ctx.aimBonus !== 0 && ctx.aimBonus !== 10 && ctx.aimBonus !== 20) {
    throw new RangeError(`aimBonus ${ctx.aimBonus} вне {0, 10, 20}`);
  }
  optionalBool(ctx.damageChosen, "ctx.damageChosen"); // Q-266 R5: boolean, не truthy
  assertKnockDownDamageForm(ctx); // D-149: форма полей урона — до семантических возвратов
  const { result, winnerDos } = opposedResult(ctx.opposed);
  if (result === "attackerWon") {
    const out = { result, winnerDos, targetProne: true, attackerProne: false, damageOption: winnerDos >= 2 };
    if (ctx.damageChosen === true) out.damage = knockDownDamage(ctx); // форма проверена до веток (D-149)
    return out;
  }
  if (result === "defenderWon") {
    return { result, winnerDos, targetProne: false, attackerProne: winnerDos >= 2, damageOption: false };
  }
  return { result, winnerDos, targetProne: false, attackerProne: false, damageOption: false };
}

/**
 * Урон сбивания (п. 5): одно попадание `{zone: 'body'}` с полным профилем безоружного удара атакующего
 * (`profile` из OW-COMBAT-UNARMED-GRAPPLE: `1к5−3+БС`, `unarmedRules: true`, или природное `1к10+БС`,
 * `unarmedRules: false`); урон и броня — ARMOUR/DAMAGE; «десятки = пятёрки» — только при
 * `profile.unarmedRules: true` (кейсы 21a/21b); значение грани в сумме ограничивает «Примитивное (Х)»
 * (кейс 21c); праведный гнев — по исходной грани против `threshold` (кейс 21d); изменение брони этой
 * карточкой не выполняется (ARMOUR не вызывается с коррозией). `unarmedFatigue` передаёт карточка
 * безоружного боя, здесь не пересчитывается: `fatigue = 1 + (unarmedFatigue ? 1 : 0)` (D-069).
 * @rule OW-COMBAT-MANOEUVRES
 * @param {{profile: object, sb: number, tb: number, pieces?: object[], faces?: number[], unarmedFatigue?: boolean, threshold?: number, extraDamage?: number, rng?: Function}} ctx
 * @returns {{face: number, raw: number, dealt: number, dealtTotal: number, fury: boolean, fatigue: number, pieces: object[]}}
 * @throws {RangeError} профиль/sb/tb не по контракту; `unarmedFatigue` не boolean; `faces` не одна грань
 */
/** Форма полей урона сбивания — при заданном, до семантических возвратов (Q-266 R5/D-149). */
function assertKnockDownDamageForm(ctx) {
  if (ctx.profile !== undefined) {
    const profile = ctx.profile;
    if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new RangeError("profile: требуется полный профиль безоружного удара");
    if (profile.primitive !== undefined) intGE(profile.primitive, "profile.primitive", 1);
    if (profile.sides !== undefined) intGE(profile.sides, "profile.sides", 1);
    if (profile.flat !== undefined) intAny(profile.flat, "profile.flat"); // flat может быть отрицательным (1к5−3+БС)
    if (profile.unarmedRules !== undefined && typeof profile.unarmedRules !== "boolean") throw new RangeError("profile.unarmedRules — boolean");
    if (profile.type !== undefined && (typeof profile.type !== "string" || profile.type.length === 0)) throw new RangeError("profile.type: непустая строка"); // Q-266 R5/C-076: полный профиль (п. 5)
  }
  if (ctx.sb !== undefined) intGE(ctx.sb, "sb");
  if (ctx.tb !== undefined) intGE(ctx.tb, "tb");
  optionalArray(ctx.pieces, "ctx.pieces");
  optionalBool(ctx.unarmedFatigue, "ctx.unarmedFatigue");
  if (ctx.threshold !== undefined) intGE(ctx.threshold, "ctx.threshold", 1);
  if (ctx.extraDamage !== undefined) intGE(ctx.extraDamage, "ctx.extraDamage");
  if (ctx.rng !== undefined && typeof ctx.rng !== "function") throw new RangeError("rng: требуется функция"); // D-149: null — RangeError
  if (ctx.faces !== undefined) {
    const fs = optionalArray(ctx.faces, "ctx.faces");
    for (const [i, f] of fs.entries()) if (f !== undefined) intGE(f, `faces[${i}]`, 1); // null в грани — RangeError (R5)
  }
}

export function knockDownDamage(ctx) {
  ctx = requireRecord(ctx, "ctx"); // Q-266 R5: null/декорированный массив — RangeError
  assertKnockDownDamageForm(ctx);
  const { profile, sb, tb } = ctx;
  if (profile === undefined) throw new RangeError("profile: требуется полный профиль безоружного удара");
  intGE(sb, "sb");
  intGE(tb, "tb");
  const unarmedFatigue = optionalBool(ctx.unarmedFatigue, "ctx.unarmedFatigue"); // B-064/C-067: отсутствие → false, null/не-boolean — RangeError
  const faces = optionalArray(ctx.faces, "ctx.faces"); // B-064/C-067: null/запись — RangeError; отсутствие → [] (длина проверяется ниже)
  if (faces.length !== 1) {
    throw new RangeError(`faces: урон сбивания — одно попадание, получено ${faces.length}`);
  }
  const faceValue = faces[0] === undefined ? rollFace(ctx.rng, "rng") : faces[0]; // D-146: faces: [null] — RangeError, не подмена RNG (R5)
  intGE(faceValue, "faces[0]", 1);
  const die = dieFromFace(profile, faceValue);
  if (ctx.extraDamage !== undefined) intGE(ctx.extraDamage, "ctx.extraDamage"); // B-064/C-067: null — RangeError
  const raw = rawDamage({ dice: [die], flat: (profile.flat ?? 0) + (ctx.extraDamage ?? 0), addSb: true, sb });
  const arm = resolveArmourHit({
    zone: "body",
    raw: raw.raw,
    tb,
    hit: { penCover: 0, penArmour: 0, penArmourNoViscous: 0 },
    pieces: optionalArray(ctx.pieces, "ctx.pieces"), // B-064/C-067: отсутствие → [], null/запись — RangeError
  });
  const fury = furyTriggered({ success: true, faces: [{ face: faceValue, origin: "rolled", furyEligible: true }], threshold: ctx.threshold === undefined ? 10 : intGE(ctx.threshold, "ctx.threshold", 1) }); // B-064/C-067: null — RangeError
  return {
    face: faceValue,
    raw: raw.raw,
    dealt: arm.dealt,
    dealtTotal: arm.dealtTotal,
    fury,
    fatigue: 1 + (unarmedFatigue ? 1 : 0),
    pieces: arm.pieces,
  };
}

/**
 * `via` сбивания в ходе (п. 3.1): `{id: 'charge', replaceAttack: 'knockDown'}` → `'charge'` (D-066);
 * `knockDown` после каталожного «Движения» частичным действием (`{id: 'move', type: 'half'}`, только до
 * сбивания) → `'afterMove'` (D-069: «Прыжок», «Манёвр», «Подъём на ноги» бонуса не дают); иначе `'half'`.
 * @rule OW-COMBAT-MANOEUVRES
 * @param {object[]} turnActions действия своего хода, уже принятые `validateTurn`
 * @param {number} i индекс сбивания
 * @returns {'charge'|'afterMove'|'half'}
 * @throws {RangeError} `i` вне `turnActions`; действие не `knockDown` и не `charge` с `replaceAttack: 'knockDown'`
 */
export function knockDownVia(turnActions, i) {
  if (!Array.isArray(turnActions)) throw new RangeError("turnActions: требуется массив");
  intGE(i, "i");
  for (const [j, x] of turnActions.entries()) {
    if (!x || typeof x !== "object" || Array.isArray(x)) throw new RangeError(`turnActions[${j}]: действие — запись`);
    if (typeof x.id !== "string" || x.id.length === 0) throw new RangeError(`turnActions[${j}]: id — непустая строка`);
    if (x.type !== undefined && typeof x.type !== "string") throw new RangeError(`turnActions[${j}]: type — строка`);
  }
  const a = turnActions[i];
  if (!a) throw new RangeError(`turnActions[${i}]: действия нет`);
  if (a.id === "charge" && a.replaceAttack === "knockDown") return "charge";
  if (a.id !== "knockDown") {
    throw new RangeError(`turnActions[${i}]: сбивание — knockDown или charge с replaceAttack: 'knockDown'`);
  }
  for (let j = 0; j < i; j += 1) {
    if (turnActions[j]?.id === "move" && turnActions[j]?.type === "half") return "afterMove";
  }
  return "half";
}

/**
 * Оглушение (п. 4). Цель теста: `ББ + модификаторы + external`, предел ±60; `attackMods` — выход
 * `attackTestModifiers({id: 'stun'})` (модификатор действия −20 уже в нём); `takedownTalent` (вторая
 * часть «Нокдауна») — −20 действия не применяется. Успех → ровно одно попадание («Молотящее» и прочие
 * умножители не действуют, D-069); дубль при товарище — `resolveDouble` (DOUBLES-COMRADE):
 * перенаправленное попадание последствий не имеет (D-069: товарищ не ранен, ARMOUR п. 7 не вызывается,
 * укрытие не изнашивается); оставшееся в цели (защищённый выбран, D-036, или все недосягаемы, D-039) —
 * обычная ветка. Бросок оглушения: `к10 + БС` против `БВ + headAP`; `headAP = max(0, zoneAP0(head) − penA)`
 * — текущая броня (коррозия, стёртый, качество по флагам попадания), без укрытия и apMul (D-069 «б»);
 * к10 оглушения — не бросок урона, гнева нет. `stunRoll ≥ resist` → `stunRounds = max(1, разница)`,
 * `fatigue = 1`; иначе `stunRounds = 0`, `fatigue = 0` (D-066).
 * @rule OW-COMBAT-MANOEUVRES
 * @param {{weapon: string, ws: number, roll: number, sb: number, tb: number, penA?: number, attackMods?: object[], external?: number, takedownTalent?: boolean, pieces?: object[], hit?: object, evaded?: boolean, comrades?: object[], rng?: Function}} ctx
 * @returns {{target: number, hit: boolean, comradeHit?: boolean, code?: string, stun?: object|null, pieces?: object[]}}
 * @throws {RangeError} характеристика/`penA`/`roll` не по контракту
 */
export function stunAttack(ctx) {
  ctx = requireRecord(ctx, "ctx"); // Q-266 R5: null/декорированный массив — RangeError
  // D-149: форма всего заданного входа — до семантического REQUIREMENT по weapon
  const ws = intGE(ctx.ws, "ws");
  const sb = intGE(ctx.sb, "sb");
  const tb = intGE(ctx.tb, "tb");
  const penA = ctx.penA === undefined ? 0 : intGE(ctx.penA, "penA"); // B-064/C-067: null — RangeError
  const roll = intGE(ctx.roll, "roll", 1);
  optionalBool(ctx.takedownTalent, "ctx.takedownTalent"); // Q-266 R5: boolean, не truthy
  optionalBool(ctx.evaded, "ctx.evaded");
  if (ctx.rng !== undefined && typeof ctx.rng !== "function") throw new RangeError("rng: требуется функция"); // null — RangeError (R5)
  const mods = optionalArray(ctx.attackMods, "ctx.attackMods"); // B-064/C-067: отсутствие → [], null/запись — RangeError
  const values = mods.map((m, i) => {
    if (!m || typeof m !== "object" || Array.isArray(m)) throw new RangeError(`attackMods[${i}] — запись { source, value }`); // Q-266 R5/C-076: выход attackTestModifiers
    if (typeof m.source !== "string" || m.source.length === 0) throw new RangeError(`attackMods[${i}].source: непустая строка`); // Q-266 R5/C-076 (D-149)
    return intGE(m.value, `attackMods[${i}].value`, -1000);
  });
  if (ctx.external !== undefined) values.push(intGE(ctx.external, "external", -1000));
  if (ctx.takedownTalent === true) values.push(20); // вторая часть «Нокдауна»: модификатор действия −20 не применяется
  if (typeof ctx.weapon !== "string") throw new RangeError("stunAttack.weapon: требуется строка 'melee' | 'unarmed'"); // Q-266 R5/C-076: форма weapon до REQUIREMENT (D-149)
  if (ctx.weapon !== "melee" && ctx.weapon !== "unarmed") return { target: undefined, hit: false, code: "REQUIREMENT" };
  const target = testTarget(ws, values).target;
  const test = resolveRolledTest(roll, target);
  if (!test.success) return { target, hit: false, comradeHit: false, stun: null };
  if (ctx.evaded === true) return { target, hit: false, comradeHit: false, stun: null }; // снятое попадание — оглушения нет
  const dbl = resolveDouble({ roll, target, comrades: optionalArray(ctx.comrades, "ctx.comrades"), totalHits: 1, rng: ctx.rng });
  if (dbl.comradeHits === 1) return { target, hit: false, comradeHit: true, stun: null }; // D-069: последствий нет
  // обычная ветка: бросок оглушения
  const zoneAP0 = zoneArmour({ zone: "head", pieces: optionalArray(ctx.pieces, "ctx.pieces"), hit: optionalObject(ctx.hit, "ctx.hit") }).zoneAP0;
  const headAP = Math.max(0, zoneAP0 - penA);
  const faceValue = rollFace(ctx.rng ?? Math.random, "rng");
  const stunRoll = faceValue + sb;
  const resist = tb + headAP;
  const stunned = stunRoll >= resist;
  return {
    target,
    hit: true,
    comradeHit: false,
    pieces: optionalArray(ctx.pieces, "ctx.pieces"), // текущая броня цели без изменений (коррозия этого попадания не считается); null/запись — RangeError
    stun: {
      face: faceValue,
      stunRoll,
      resist,
      stunRounds: stunned ? Math.max(1, stunRoll - resist) : 0,
      fatigue: stunned ? 1 : 0,
    },
  };
}

/**
 * Талант «Нокдаун» (п. 5). Объявление — только у melee `standardAttack` или `charge`; `replaceAttack`
 * несовместим (ACTIONS п. 2.11, кейс 36b). Попадания по цели проходят ARMOUR как обычно (урон, броня,
 * БВ, коррозия); порог — итоговый урон попадания `dealtTotal = dealt + excess`. Если хотя бы одно
 * попадание дало `dealtTotal ≥ 1`: весь урон атаки не засчитывается (`hitsDiscarded: true`),
 * RIGHTEOUS-FURY не вызывается — ран, крита и гнева нет; счётчики коррозии и стёртая броня сохраняются
 * (D-073 «в»); цель делает ОДИН средний (+0) тест Выносливости `+ (sturdy ? 20) + external` (D-069),
 * провал → `prone: true`, `stunRounds: 1`. Ни одного `dealtTotal ≥ 1` — ничего. Попадание, остановленное
 * укрытием, коррозии не вызывает (ARMOUR п. 0.2, кейс 41d). Без явных `zones` зона одиночного попадания —
 * по перевёрнутому броску атаки (D-033).
 * @rule OW-COMBAT-MANOEUVRES
 * @param {{action: string, replaceAttack?: string, ws: number, attackMods: number, roll: number, weapon?: object, sb?: number, tb: number, pieces?: object[], zones?: string[], hits?: number, faces?: number[], corrosionRoll?: number, cover?: object|null, hit?: object, defender: object, toughRoll?: number, external?: number}} ctx
 * @returns {{target: number, hit: boolean, hits: number, hitsDiscarded: boolean, prone: boolean, stunRounds: number, damage: object[], pieces?: object[], cover?: object, toughness?: object}}
 * @throws {RangeError} `action` не standardAttack/charge; `replaceAttack`; `attackMods` не целое; зоны/грани не по контракту; `defender`/`toughRoll` при пробитии
 */
export function takedown(ctx) {
  ctx = requireRecord(ctx, "ctx"); // Q-266 R5: null/декорированный массив — RangeError
  // D-149: форма всего заданного входа — до семантической ветки action
  if (ctx.replaceAttack !== undefined) throw new RangeError("takedown: replaceAttack несовместим с «Нокдауном» (ACTIONS п. 2.11)");
  optionalObject(ctx.weapon, "ctx.weapon");
  if (ctx.weapon !== undefined) {
    if (ctx.weapon.flat !== undefined) intGE(ctx.weapon.flat, "ctx.weapon.flat");
    if (ctx.weapon.sides !== undefined) intGE(ctx.weapon.sides, "weapon.sides", 1); // Q-266 R5/C-076: форма профиля до веток (D-149)
    if (ctx.weapon.primitive !== undefined) intGE(ctx.weapon.primitive, "weapon.primitive", 1); // Q-266 R5/C-076 (D-149)
    if (ctx.weapon.type !== undefined && (typeof ctx.weapon.type !== "string" || ctx.weapon.type.length === 0)) {
      throw new RangeError("weapon.type: непустая строка"); // Q-266 R5/C-076: профиль урона (п. 5)
    }
    optionalBool(ctx.weapon.corrosive, "ctx.weapon.corrosive");
  }
  if (ctx.sb !== undefined) intGE(ctx.sb, "sb");
  intGE(ctx.tb, "tb"); // Q-266 R5/C-076: tb обязателен — форма до ветки action и возвратов (D-149)
  if (ctx.external !== undefined) intGE(ctx.external, "external", -1000);
  if (ctx.corrosionRoll !== undefined) intGE(ctx.corrosionRoll, "corrosionRoll", 1);
  if (ctx.rng !== undefined && typeof ctx.rng !== "function") throw new RangeError("rng: требуется функция"); // null — RangeError (R5)
  if (ctx.defender !== undefined) {
    const d = ctx.defender;
    if (!d || typeof d !== "object" || Array.isArray(d) || !Number.isInteger(d.t)) throw new RangeError("defender: требуется {t, sturdy}");
    optionalBool(d.sturdy, "defender.sturdy");
  }
  if (ctx.toughRoll !== undefined) intGE(ctx.toughRoll, "toughRoll", 1);
  optionalArray(ctx.zones, "ctx.zones");
  optionalArray(ctx.faces, "ctx.faces");
  optionalArray(ctx.pieces, "ctx.pieces");
  optionalObject(ctx.hit, "ctx.hit");
  const { action } = ctx;
  if (action !== "standardAttack" && action !== "charge") {
    throw new RangeError(`takedown: action "${action}" — только melee standardAttack или charge (D-069)`);
  }
  const ws = intGE(ctx.ws, "ws");
  const attackMods = ctx.attackMods;
  if (!Number.isInteger(attackMods)) throw new RangeError(`attackMods: ${attackMods} — требуется целое`);
  const roll = intGE(ctx.roll, "roll", 1);
  const target = ws + attackMods;
  const test = resolveRolledTest(roll, target);
  const hitCount = ctx.hits === undefined ? 1 : intGE(ctx.hits, "ctx.hits", 1); // B-064/C-067: null — RangeError
  const out = { target, hit: test.success, hits: hitCount, hitsDiscarded: false, prone: false, stunRounds: 0, damage: [] };
  if (!test.success) return out;
  const weapon = optionalObject(ctx.weapon, "ctx.weapon"); // B-064/C-067: отсутствие → {}, null/массив — RangeError (профиль проверяет dieFromFace)
  const tb = intGE(ctx.tb, "tb");
  const zones = optionalArray(ctx.zones, "ctx.zones"); // B-064/C-067: отсутствие → [], null/запись — RangeError
  if (zones.length === 0) {
    if (hitCount !== 1) throw new RangeError("zones: у нескольких попаданий — зона каждого (серию D-033 задаёт вызывающая цепочка атаки)");
  } else if (zones.length !== hitCount) {
    throw new RangeError("zones: по зоне на попадание");
  }
  const faces = optionalArray(ctx.faces, "ctx.faces"); // B-064/C-067: отсутствие → [], null/запись — RangeError
  if (faces.length !== 0 && faces.length !== hitCount) throw new RangeError("faces: по грани на попадание или пусто");
  let pieces = optionalArray(ctx.pieces, "ctx.pieces"); // B-064/C-067: отсутствие → [], null/запись — RangeError
  let cover = ctx.cover ?? null; // cover: null разрешён карточкой ARMOUR («нет укрытия»)
  const damage = [];
  for (let h = 0; h < hitCount; h += 1) {
    const faceValue = faces.length !== 0 ? intGE(faces[h], `faces[${h}]`, 1) : rollFace(ctx.rng ?? Math.random, "rng");
    const die = dieFromFace(weapon, faceValue);
    const raw = rawDamage({ dice: [die], flat: weapon.flat ?? 0 });
    const arm = resolveArmourHit({
      zone: zones.length !== 0 ? zones[h] : zoneForNumber(reverseRoll(roll)),
      raw: raw.raw,
      tb,
      hit: { penCover: 0, penArmour: 0, penArmourNoViscous: 0, ...optionalObject(ctx.hit, "ctx.hit"), ...(weapon.corrosive === true ? { corrosive: true } : {}) },
      pieces,
      cover,
      corrosionRoll: ctx.corrosionRoll,
    });
    pieces = arm.pieces;
    cover = arm.cover;
    damage.push({
      zone: zones.length !== 0 ? zones[h] : zoneForNumber(reverseRoll(roll)),
      face: faceValue,
      raw: raw.raw,
      dealt: arm.dealt,
      dealtTotal: arm.dealtTotal,
      stoppedByCover: arm.stoppedByCover === true,
    });
  }
  out.pieces = pieces;
  out.cover = cover;
  out.damage = damage;
  if (!damage.some((d) => d.dealtTotal >= 1)) return out; // ни одно попадание не дало dealtTotal ≥ 1 — ничего (п. 5.3)
  out.hitsDiscarded = true; // весь урон атаки не засчитывается; коррозия/стёртая броня сохраняются (D-073 «в»)
  const def = ctx.defender;
  if (!def || typeof def !== "object" || !Number.isInteger(def.t)) throw new RangeError("defender: требуется {t, sturdy}");
  const toughModifiers = [def.sturdy === true ? 20 : 0, ctx.external ?? 0];
  const toughTarget = def.t + toughModifiers.reduce((a, b) => a + b, 0);
  const toughRoll = intGE(ctx.toughRoll, "toughRoll", 1);
  const toughness = resolveRolledTest(toughRoll, toughTarget);
  out.toughness = { target: toughTarget, roll: toughRoll, success: toughness.success };
  if (!toughness.success) {
    out.prone = true;
    out.stunRounds = 1;
  }
  return out;
}
