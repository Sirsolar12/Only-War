/**
 * Контракты экспортов jams.mjs (B-064, D-148/D-150, C-075/C-082): осечки, перегрев, взрывы, снятие
 * (OW-COMBAT-JAMS). Исключения — раздельно по виду мутации (optional=только delete, nullable=только null,
 * union=только перечисленные смены типа), каждое с основанием (D-150). Условно обязательные поля (R5)
 * задаются per-call.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  effectiveJamTraits, jamConsequences, resolveJam, detonationRaw, overheatEffect,
  canAttackWith, clearJam, applyJam,
} from "../../system/module/data/jams.mjs";

const FRAG_DAMAGE = { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" };
// detonationRaw читает только ammo.damage (полный профиль снаряда проверяет resolveJam)
const SHOT = { damage: FRAG_DAMAGE };

const WEAPON_BOOL_FLAGS_0 = {
  "0.reliable": "JSDoc/п. 0: reliable?: boolean (отсутствие = нет)",
  "0.unreliable": "JSDoc/п. 0: unreliable?: boolean (отсутствие = нет)",
  "0.overheats": "JSDoc/п. 0: overheats?: boolean (отсутствие = нет)",
  "0.sensitive": "JSDoc/п. 0: sensitive?: boolean (отсутствие = нет)",
  "0.acid": "JSDoc/п. 0: acid?: boolean (отсутствие = нет)",
  "0.stub": "JSDoc/п. 0: stub?: boolean (отсутствие = нет)",
  "0.plasma": "JSDoc/п. 0: plasma?: boolean (отсутствие = нет)",
  "0.melee": "JSDoc/п. 0: melee?: boolean (признак ББ; отсутствие = дистанционное)",
  "0.quality": "JSDoc/п. 0: quality?: 'poor'|'common'|'good'|'best' (отсутствие = common)",
};

const WEAPON_NULLABLE_0 = {
  "0.integrated": "JSDoc п. 0: integrated: null | 'connected' | 'disconnected' (null объявлен)",
  "0.explosive": "JSDoc п. 0: explosive: null | 'grenade' | 'launcher' (null объявлен)",
  "0.powered": "JSDoc п. 0: powered: null | 'chain' | 'power' (null объявлен)",
  "0.sprayJamFaces": "JSDoc п. 0: sprayJamFaces: null | [8,9] (null объявлен, default)",
};

test("контракт: effectiveJamTraits", () => {
  fuzzContract(effectiveJamTraits, {
    name: "effectiveJamTraits",
    calls: [
      [{}, {}, []],
      [{ unreliable: true, quality: "poor" }, {}, []], // шаг 1: jamOnMiss
      [{ unreliable: true }, { jamOnMiss: true }, []], // шаг 5
      [{ quality: "best" }, {}, [{ op: "degrade" }]], // шаг 3 + degrade после качества
      [{ reliable: true }, {}, [{ op: "remove", trait: "reliable" }]],
    ],
    optional: {
      ...WEAPON_BOOL_FLAGS_0,
      "1": "JSDoc: grants? — необязательный аргумент (отсутствие = {})",
      "1.jamOnMiss": "JSDoc/п. 0: jamOnMiss?: boolean (грант/эффект)",
      "1.makeItWork": "JSDoc/п. 0: makeItWork?: boolean (грант/эффект)",
      "1.holyOilShotsLeft": "JSDoc/п. 0: holyOilShotsLeft?: number (необязательное поле грантов)",
      "2": "JSDoc: traitChanges? — необязательный аргумент (отсутствие = [])",
      "2.0.trait": "JSDoc/п. 0: trait? — у degrade не задаётся",
      "2.0.source": "JSDoc/п. 0: source? — необязательная строка источника изменения",
    },
    nullable: { ...WEAPON_NULLABLE_0 },
  });
});

test("контракт: jamConsequences", () => {
  fuzzContract(jamConsequences, {
    name: "jamConsequences",
    calls: [
      [{ id: "лазган" }, "single", () => 0.5],
      [{ id: "фламер" }, "spray", () => 0.5],
      [{ id: "цеп", integrated: null, sensitive: true }, "external", () => 0.05], // seized, rng используется
      [{ id: "интегрированное", integrated: "connected" }, "external", () => 0.5], // ранняя ветка (no jam) — rng задан (D-150/R4)
    ],
    optional: {
      ...WEAPON_BOOL_FLAGS_0,
      "0.integrated": "JSDoc/п. 0: integrated? — необязательное поле (null отдельно разрешён)",
      "0.jam": "JSDoc/п. 0: jam?: object|null — сохранённая осечка (необязательное поле)",
      "0.damage": "JSDoc/п. 0: damage? — профиль урона (необязательное поле)",
      "0.fallbackProfile": "JSDoc/п. 0: fallbackProfile? — запасной профиль (необязательное поле, Q-263 C-071)",
      "0.ammoProfile": "JSDoc/п. 0: ammoProfile? — полный профиль снаряда (необязательное для не-explosive)",
    },
    nullable: { ...WEAPON_NULLABLE_0 },
  });
});

test("контракт: resolveJam", () => {
  const weaponFlags = WEAPON_BOOL_FLAGS_0;
  const weaponNull = WEAPON_NULLABLE_0;
  const ctxCommon = {
    "0.traitChanges": "JSDoc/п. 0: traitChanges? — отсутствие = []",
    "0.grants": "JSDoc/п. 0: grants? — отсутствие = {}",
    "0.settings": "JSDoc/п. 0: settings? — отсутствие = {}",
    "0.rng": "JSDoc: rng? — инъекция случайности (не нужна на всех путях, но форма проверяется D-149)",
    "0.ammoSpent": "JSDoc/п. 0: ammoSpent? — отсутствие = 1 (melee = 0)",
  };
  fuzzContract(resolveJam, {
    name: "resolveJam",
    calls: [
      // single
      [{ roll: 55, testSuccess: true, kind: "single", weapon: { id: "автоган" } }],
      // burst + quality (качество задано в фикстуре)
      { args: [{ roll: 55, testSuccess: false, kind: "burst", weapon: { id: "лазган", quality: "best" } }] },
      // spray
      [{ kind: "spray", weapon: { id: "фламер" }, sprayDice: [3, 5] }],
      // melee — ранняя ветка, rng задан (D-150/R4)
      [{ roll: 10, kind: "melee", weapon: { id: "силовой кулак" }, rng: () => 0.5 }],
      // single, осечка
      [{ roll: 97, testSuccess: true, kind: "single", weapon: { id: "автоган" } }],
    ],
    optional: {
      ...ctxCommon,
      "0.weapon.reliable": "JSDoc/п. 0: reliable?: boolean (отсутствие = нет)",
      "0.weapon.unreliable": "JSDoc/п. 0: unreliable?: boolean (отсутствие = нет)",
      "0.weapon.overheats": "JSDoc/п. 0: overheats?: boolean (отсутствие = нет)",
      "0.weapon.sensitive": "JSDoc/п. 0: sensitive?: boolean (отсутствие = нет)",
      "0.weapon.acid": "JSDoc/п. 0: acid?: boolean (отсутствие = нет)",
      "0.weapon.stub": "JSDoc/п. 0: stub?: boolean (отсутствие = нет)",
      "0.weapon.plasma": "JSDoc/п. 0: plasma?: boolean (отсутствие = нет)",
      "0.weapon.melee": "JSDoc/п. 0: melee?: boolean (признак ББ; отсутствие = дистанционное)",
      "0.weapon.quality": "JSDoc/п. 0: quality?: 'poor'|'common'|'good'|'best' (отсутствие = common)",
      "0.weapon.jam": "JSDoc/п. 0: jam?: object|null — сохранённая осечка",
      "0.weapon.damage": "JSDoc/п. 0: damage? — профиль урона",
      "0.weapon.fallbackProfile": "JSDoc/п. 0: fallbackProfile? — запасной профиль (Q-263 C-071)",
      "0.weapon.ammoProfile": "JSDoc/п. 0: ammoProfile? — полный профиль снаряда (для explosive обязателен)",
    },
    nullable: {
      "0.weapon.integrated": "JSDoc п. 0: integrated: null | 'connected' | 'disconnected' (null объявлен)",
      "0.weapon.explosive": "JSDoc п. 0: explosive: null | 'grenade' | 'launcher' (null объявлен)",
      "0.weapon.powered": "JSDoc п. 0: powered: null | 'chain' | 'power' (null объявлен)",
      "0.weapon.sprayJamFaces": "JSDoc п. 0: sprayJamFaces: null | [8,9] (null объявлен, default)",
      "0.weapon.jam": "JSDoc/п. 0: jam: object|null",
    },
  });
});

test("контракт: detonationRaw", () => {
  fuzzContract(detonationRaw, {
    name: "detonationRaw",
    calls: [
      [{ ammo: SHOT, halve: true }, 10],
      [{ ammo: SHOT, halve: false }, 10], // halve обязателен (JSDoc без «?», карточка п. 2.7)
    ],
  });
});

test("контракт: overheatEffect", () => {
  fuzzContract(overheatEffect, {
    name: "overheatEffect",
    calls: [
      // R4: бросок оружия (ранний возврат) — rng задан, форма проверяется (D-149/D-150)
      [{ weapon: { id: "плазмаган", damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: true, wraps: false, round: 3, rng: () => 0.5 }],
      // бросок оружия без rng — минимальный путь
      [{ weapon: { id: "плазменный пистолет", damage: { dice: { count: 2, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: true, wraps: false, round: 0 }],
      // R6: нормальный маршрут (не dropWeapon), wraps false — обязательные поля присутствуют
      [{ weapon: { id: "плазмаган", damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "one", holdingArm: "rightArm", dropWeapon: false, wraps: false, round: 1, rng: () => 0.5, target: { tb: 3, pieces: [], wearer: {}, cover: null } }],
      // R6: нормальный маршрут, wraps true
      [{ weapon: { id: "плазмаган", damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "one", holdingArm: "rightArm", dropWeapon: false, wraps: true, round: 1, rng: () => 0.5, target: { tb: 3, pieces: [], wearer: {}, cover: null } }],
    ],
    optional: {
      // weapon flags (JSDoc п. 0)
      "0.weapon.overheats": "JSDoc/п. 0: overheats?: boolean",
      "0.weapon.reliable": "JSDoc/п. 0: reliable?: boolean",
      "0.weapon.unreliable": "JSDoc/п. 0: unreliable?: boolean",
      "0.weapon.sensitive": "JSDoc/п. 0: sensitive?: boolean",
      "0.weapon.acid": "JSDoc/п. 0: acid?: boolean",
      "0.weapon.stub": "JSDoc/п. 0: stub?: boolean",
      "0.weapon.plasma": "JSDoc/п. 0: plasma?: boolean",
      "0.weapon.quality": "JSDoc/п. 0: quality?: poor|common|good|best",
      "0.weapon.melee": "JSDoc/п. 0: melee?: boolean",
      "0.weapon.jam": "JSDoc/п. 0: jam?: object|null",
      "0.weapon.fallbackProfile": "JSDoc/п. 0: fallbackProfile?",
      "0.weapon.ammoProfile": "JSDoc/п. 0: ammoProfile?",
      // ctx optional (JSDoc)
      "0.rng": "JSDoc: rng? — инъекция случайности (задана на ранней ветке D-150/R4; необязательна при dropWeapon)",
      "0.target": "JSDoc: target? — данные стрелка (default {}); не нужен при dropWeapon",
      "0.target.pieces": "JSDoc: pieces? — отсутствие = [] (optionalArray)",
      "0.target.wearer": "JSDoc: wearer? — отсутствие = {} (optionalObject)",
      "0.target.cover": "JSDoc: cover? — отсутствие/null = нет укрытия",
      "0.target.tb": "JSDoc: tb? — отсутствие = 0 (код: target.tb === undefined ? 0)",
      "0.holdingArm": "JSDoc: holdingArm? — обязателен только при hands: 'one' (в one-hand вызовах задан)",
    },
    nullable: {
      "0.weapon.integrated": "JSDoc п. 0: integrated null|connected|disconnected",
      "0.weapon.explosive": "JSDoc п. 0: explosive null|grenade|launcher",
      "0.weapon.powered": "JSDoc п. 0: powered null|chain|power",
      "0.weapon.sprayJamFaces": "JSDoc п. 0: sprayJamFaces null|[8,9]",
      "0.weapon.jam": "JSDoc/п. 0: jam: object|null",
      "0.target.cover": "JSDoc: cover null = нет укрытия",
    },
  });
});

test("контракт: canAttackWith", () => {
  fuzzContract(canAttackWith, {
    name: "canAttackWith",
    calls: [
      [{ id: "автоган" }, 3],
      [{ id: "автоган", cannotAttackUntilRound: 2 }, 3], // остывание прошло
    ],
    optional: {
      "0.cannotAttackUntilRound": "JSDoc: cannotAttackUntilRound? — состояние после перегрева (п. 2.6), иначе поля нет",
    },
  });
});

test("контракт: clearJam", () => {
  const jam = { weaponId: "лазган", source: "misfire", ammoLossOnClear: "none" };
  const commonOptional = {
    // weapon fields (JSDoc п. 0)
    "0.weapon.jammed": "JSDoc/п. 0: jammed?: boolean (отсутствие = false)",
    "0.weapon.seized": "JSDoc/п. 0: seized?: boolean",
    "0.weapon.stub": "JSDoc/п. 0: stub?: boolean",
    "0.weapon.loaded": "JSDoc/п. 0: loaded?: number (отсутствие = 0)",
    // ctx flags (JSDoc): форма принимает undefined
    "0.comradeDistance": "JSDoc: comradeDistance? — используется для order; undefined -> REQUIREMENT (форма ок)",
    "0.comradeHears": "JSDoc: comradeHears? — используется для order; undefined -> REQUIREMENT (форма ок)",
    "0.canTouch": "JSDoc: canTouch? — используется для ritual",
    "0.atJamMoment": "JSDoc: atJamMoment? — используется для symbol",
    "0.turnState": "JSDoc/п. 0: turnState? — отсутствие = {}",
    "0.grants": "JSDoc/п. 0: grants? — отсутствие = {}",
  };
  const optionalWhenNotOrder = {
    "0.sameSquad": "JSDoc: sameSquad? — обязателен только для method: order (R5/D-150: не optional в order-вызове)",
  };
  const optionalWhenNoTest = {
    "0.testSuccess": "JSDoc: testSuccess? — обязателен по форме только для standard/ritual/symbol (не optional в standard-вызове)",
  };
  fuzzContract(clearJam, {
    name: "clearJam",
    calls: [
      // oil — testSuccess/sameSquad не обязательны
      { args: [{ method: "oil", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, testSuccess: true }], optional: { ...optionalWhenNoTest, ...optionalWhenNotOrder } },
      // standard — testSuccess обязателен (формально), sameSquad необязателен
      { args: [{ method: "standard", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, testSuccess: false }], optional: { ...optionalWhenNotOrder } },
      // order — R5 (D-150): sameSquad условно обязателен для method: "order" (НЕ optional в этом вызове)
      { args: [{ method: "order", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, sameSquad: true, comradeDistance: 3, comradeHears: true }], optional: { ...optionalWhenNoTest } },
      // NOT_JAMMED (oil) — testSuccess/sameSquad не обязательны
      { args: [{ method: "oil", weapon: { id: "лазган", jammed: false } }], optional: { ...optionalWhenNoTest, ...optionalWhenNotOrder } },
    ],
    optional: commonOptional,
    nullable: {
      "0.weapon.jam": "JSDoc: jam — объект|null (при jammed: true обязателен; null отдельно в типе)",
    },
  });
});

test("контракт: applyJam", () => {
  fuzzContract(applyJam, {
    name: "applyJam",
    calls: [
      // защита neverJam — ранняя ветка, rng задан (D-150/R4)
      [{ id: "автоган" }, { source: "попадание гранаты", protection: { neverJam: true, holyOilShotsLeft: 0 }, rng: () => 0.5 }],
      // защита маслом — ранняя ветка, rng задан (D-150/R4)
      [{ id: "автоган" }, { source: "попадание гранаты", ammoLossOnClear: "none", protection: { neverJam: false, holyOilShotsLeft: 2 }, rng: () => 0.5 }],
      [{ id: "цеп" }, { source: "внешняя осечка", protection: { neverJam: false, holyOilShotsLeft: 0 }, rng: () => 0.5 }],
      [{ id: "цеп", sensitive: true }, { source: "внешняя осечка", protection: { neverJam: false, holyOilShotsLeft: 0 }, rng: () => 0.05 }],
    ],
    optional: {
      ...WEAPON_BOOL_FLAGS_0,
      "0.jam": "JSDoc/п. 0: jam?: object|null",
      "0.damage": "JSDoc/п. 0: damage?: профиль урона",
      "0.fallbackProfile": "JSDoc/п. 0: fallbackProfile?: запасной профиль",
      "0.ammoProfile": "JSDoc/п. 0: ammoProfile?: профиль снаряда",
      "1.ammoLossOnClear": "JSDoc/п. 0: ammoLossOnClear?: 'all'|'none' (default 'all')",
      "1.rng": "JSDoc: rng? — инъекция случайности (задана на ранних ветках защиты D-150/R4; необязательна по форме)",
      "1.protection.neverJam": "JSDoc/п. 0: neverJam?: boolean (отсутствие = false)",
    },
    nullable: { ...WEAPON_NULLABLE_0, "0.jam": "JSDoc/п. 0: jam: object|null" },
  });
});
