/**
 * Контракты экспортов unarmed-grapple.mjs (B-064, D-148, C-077): безоружная атака, захват,
 * действия контролирующего и жертвы (OW-COMBAT-UNARMED-GRAPPLE). Списки optional/nullable/union —
 * по JSDoc/карточке. Спеки с одинаковыми обязательными полями разделены, когда требование поля
 * зависит от ветки (D-148: вызовы покрывают ветки раннего возврата с заполненными опциональными).
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  unarmedProfile, unarmedAttack, unarmedFatigue, unarmedHitEffects, grappleAttempt, grappleState,
  attackModifierAgainstGrappled, validateGrappleTurn, controllerAction, victimAction, resolveVsComrade,
} from "../../system/module/data/unarmed-grapple.mjs";

const GRAPPLE = { controllerId: "vet", victimId: "guard", victimProneByThrow: false };
const SELF = { char: 35, roll: 15, size: 4 };
const WIN_OTHER = { char: 35, roll: 60, size: 4 };
const LOSE_OTHER = { char: 35, roll: 15, size: 4 };

test("контракт: unarmedProfile", () => {
    const FB0_0 = "JSDoc unarmed-grapple.mjs:unarmedProfile — флаги читаются === true";
  const FB0_1 = "JSDoc unarmed-grapple.mjs:unarmedProfile — ?? 0";
  const FB0_2 = "JSDoc unarmed-grapple.mjs:unarmedProfile";
  fuzzContract(unarmedProfile, {
    name: "unarmedProfile",
    calls: [
      [{ sb: 4, ab: 3 }],
      [{ sb: 2 }],
      [{ sb: 4, ab: 3, unarmedWarrior: true, unarmedMaster: true, rabbitPunch: true, primitive: true }],
    ],
    optional: { ...ex(FB0_2, ["0.sb", "0.ab", "0.unarmedWarrior", "0.unarmedMaster", "0.rabbitPunch", "0.primitive"]) },
    nullable: { ...ex(FB0_1, ["0.sb", "0.ab"]), ...ex(FB0_2, ["0.unarmedWarrior", "0.unarmedMaster", "0.rabbitPunch", "0.primitive"]) }, // ?? 0
    union: {
      "0.unarmedWarrior": { types: ["bool"], basis: FB0_0 },
      "0.unarmedMaster": { types: ["bool"], basis: FB0_0 },
      "0.rabbitPunch": { types: ["bool"], basis: FB0_0 },
      "0.primitive": { types: ["bool"], basis: FB0_0 }
    }, // флаги читаются === true
  });
});

test("контракт: unarmedAttack", () => {
    const FB1_0 = "JSDoc unarmed-grapple.mjs:unarmedAttack";
  const FB1_1 = "JSDoc unarmed-grapple.mjs:unarmedAttack — null = отсутствие";
  fuzzContract(unarmedAttack, {
    name: "unarmedAttack",
    calls: [
      [{ attacker: { weapon: false, natural: false }, defender: { weapon: true, natural: false }, engaged: true }], // −20
      [{ attacker: { weapon: false, natural: false }, defender: { weapon: false, natural: false }, engaged: true }], // 0
      [{ attacker: { weapon: false, natural: true }, defender: { weapon: true, natural: false }, engaged: true }], // природное — 0
      [{ attacker: {}, defender: {}, engaged: false }], // NOT_ENGAGED
    ],
    nullable: { ...ex(FB1_1, ["0.attacker", "0.defender", "0.attacker.weapon", "0.attacker.natural", "0.defender.weapon", "0.defender.natural", "0.engaged"]) },
    optional: { ...ex(FB1_0, ["0.attacker", "0.defender", "0.attacker.weapon", "0.attacker.natural", "0.defender.weapon",
      "0.defender.natural", "0.engaged"]) },
    union: {
      "0.attacker": { types: ["recordToArray"], basis: FB1_0 },
      "0.defender": { types: ["recordToArray"], basis: FB1_0 },
      "0.attacker.weapon": { types: ["bool"], basis: FB1_0 },
      "0.attacker.natural": { types: ["bool"], basis: FB1_0 },
      "0.defender.weapon": { types: ["bool"], basis: FB1_0 },
      "0.defender.natural": { types: ["bool"], basis: FB1_0 },
      "0.engaged": { types: ["bool"], basis: FB1_0 }
    },
  });
});

test("контракт: unarmedFatigue / unarmedHitEffects", () => {
  fuzzContract(unarmedFatigue, {
    name: "unarmedFatigue",
    calls: [
      [{ unarmedRules: true }, 3, 2], // dealtTotal 3 ≥ БВ 2 → +1
      [{ unarmedRules: true }, 0, 0], // dealtTotal 0 → нет
      [{ unarmedRules: false }, 2, 3], // безоружное правило отключено → нет
    ],
  });
  fuzzContract(unarmedHitEffects, {
    name: "unarmedHitEffects",
    calls: [
      [{ profile: { unarmedRules: true }, dealtTotal: 3, targetTB: 2 }],
      [{ profile: { unarmedRules: false }, dealtTotal: 0, targetTB: 3 }],
    ],
  });
});

test("контракт: grappleAttempt", () => {
  const base = {
    attack: { id: "standardAttack", grapple: true }, ws: 42, roll: 30,
    attackerId: "vet", defenderId: "guard",
    attacker: { holdsWeapon: false, holdsItem: false, naturalWeapon: false },
    defender: { holdsWeapon: true, naturalWeapon: false, sturdy: false },
    engaged: true,
  };
    const FB4_0 = "JSDoc unarmed-grapple.mjs:grappleAttempt";
  const FB4_1 = "JSDoc unarmed-grapple.mjs:grappleAttempt — external ?? 0; id — свободные";
  const FB4_2 = "JSDoc unarmed-grapple.mjs:grappleAttempt — нет стороны / не держит — не вооружён";
  fuzzContract(grappleAttempt, {
    name: "grappleAttempt",
    calls: [
      [{ ...base }], // попытка захвата
      [{ ...base, attack: { id: "charge", grapple: true }, roll: 40 }], // натиск
      [{ ...base, alreadyGrappled: true }], // ALREADY_GRAPPLED
      [{ ...base, engaged: false }], // NOT_ENGAGED
      [{ ...base, evaded: true }], // reaction evasion
      [{ ...base, external: -10 }], // внешние модификаторы
    ],
    optional: { ...ex(FB4_2, ["0.attackerId", "0.defenderId", "0.alreadyGrappled", "0.evaded", "0.external",
      "0.engaged",   
      "0.attacker.naturalWeapon",  "0.defender.naturalWeapon", "0.defender.sturdy",
      "0.defender", "0.defender.holdsWeapon"]) }, // нет стороны / не держит — не вооружён
    nullable: { ...ex(FB4_1, ["0.external", "0.attackerId", "0.defenderId"]), ...ex(FB4_0, ["0.alreadyGrappled", "0.evaded", "0.engaged", "0.attacker.naturalWeapon", "0.defender.holdsWeapon", "0.defender.naturalWeapon", "0.defender.sturdy"]) }, // external ?? 0; id — свободные
    union: {
      "0.attackerId": { types: ["str"], basis: FB4_0 },
      "0.defenderId": { types: ["str"], basis: FB4_0 },
      "0.alreadyGrappled": { types: ["bool"], basis: FB4_0 },
      "0.evaded": { types: ["bool"], basis: FB4_0 },
      "0.engaged": { types: ["bool"], basis: FB4_0 },
      "0.attacker.naturalWeapon": { types: ["bool"], basis: FB4_0 },
      "0.defender.holdsWeapon": { types: ["bool"], basis: FB4_0 },
      "0.defender.naturalWeapon": { types: ["bool"], basis: FB4_0 },
      "0.defender.sturdy": { types: ["bool"], basis: FB4_0 }
    },
  });
});

test("контракт: grappleState", () => {
    const FB5_0 = "JSDoc unarmed-grapple.mjs:grappleState";
  fuzzContract(grappleState, {
    name: "grappleState",
    calls: [
      [GRAPPLE],
      [GRAPPLE, {}],
      [GRAPPLE, { victimDead: true }], // мёртв — окончен
      [GRAPPLE, { escaped: true }], // освобождён — запрет снят
      [GRAPPLE, { victimComrade: true }], // товарищ в захвате
    ],
    optional: { ...ex(FB5_0, [ "1.victimDead", "1.escaped", "1.victimComrade", "0.victimProneByThrow"]) },
    union: {
      "0": { types: ["recordToArray"], basis: FB5_0 }
    },
  });
});

test("контракт: attackModifierAgainstGrappled", () => {
    const FB6_0 = "JSDoc unarmed-grapple.mjs:attackModifierAgainstGrappled";
  fuzzContract(attackModifierAgainstGrappled, {
    name: "attackModifierAgainstGrappled",
    calls: [
      [GRAPPLE, "ally", { mode: "melee" }], // +20
      [GRAPPLE, "enemy"], // враг — тоже +20
      [GRAPPLE, "ally", { mode: "ranged" }], // 0
    ],
    optional: { ...ex(FB6_0, [ "2.mode", "0.victimProneByThrow"]) },
    union: {
      "0": { types: ["recordToArray"], basis: FB6_0 }
    },
  });
});

test("контракт: validateGrappleTurn", () => {
    const FB7_0 = "JSDoc unarmed-grapple.mjs:validateGrappleTurn";
  fuzzContract(validateGrappleTurn, {
    name: "validateGrappleTurn",
    calls: [
      [{ actions: [{ id: "grapple", type: "full" }], ownTurn: true }, "victim"], // только «Захват» — ok
      [{ actions: [], ownTurn: true }, "controller"],
      [{ actions: [{ id: "release" }], ownTurn: true }, "controller"], // ended: released
      [{ actions: [{ id: "standardAttack", mode: "melee" }], ownTurn: true }, "victim"], // GRAPPLE_ONLY
      [{ actions: [{ id: "standardAttack" }], ownTurn: false }, "controller"], // не в свой ход — noAction
    ],
    optional: { ...ex(FB7_0, ["0.actions.0.type", "0.actions.0.mode",  "0.actions.0.id"]) },
    nullable: { ...ex(FB7_0, ["0.actions.0"]), ...ex(FB7_0, ["0.actions.0.id", "0.actions.0.mode"]) },
    union: {
      "0.actions.0": { types: ["recordToArray"], basis: FB7_0 },
      "0.actions.0.id": { types: ["str"], basis: FB7_0 },
      "0.actions.0.mode": { types: ["str"], basis: FB7_0 }
    },
  });
});

test("контракт: controllerAction (состязательные: damage/throw/push/lift)", () => {
    const FB8_0 = "JSDoc unarmed-grapple.mjs:controllerAction";
  const FB8_1 = "JSDoc unarmed-grapple.mjs:controllerAction — null не читается в ветке провала; удаление на победе — RangeError";
  const FB8_2 = "JSDoc unarmed-grapple.mjs:controllerAction — профиль/стороны/грани читаются только при победе в damage";
  fuzzContract(controllerAction, {
    name: "controllerAction",
    calls: [
      [{ kind: "damage", grapple: GRAPPLE, self: SELF, other: WIN_OTHER, profile: { unarmedRules: true, dice: { count: 1, sides: 5 }, sides: 5, flat: 0, type: "impact", pen: 0 }, tb: 3, face: 5 }], // победа → hit
      [{ kind: "damage", grapple: GRAPPLE, self: { char: 35, roll: 50, size: 4 }, other: LOSE_OTHER, profile: { unarmedRules: true, dice: { count: 1, sides: 5 }, sides: 5, flat: 0, type: "impact", pen: 0 }, tb: 3 }], // провал
      [{ kind: "throw", grapple: GRAPPLE, self: SELF, other: WIN_OTHER }], // сбит с ног
      [{ kind: "push", grapple: GRAPPLE, self: SELF, other: WIN_OTHER, halfMove: 3 }], // толчок
      [{ kind: "lift", grapple: GRAPPLE, self: SELF, other: WIN_OTHER }], // оба встают
    ],
    optional: { ...ex(FB8_2, [  "0.tb", "0.grapple.victimProneByThrow", "0.self.char", "0.self.roll", "0.self.size",
      "0.other.char", "0.other.roll", "0.other.size", "0.profile", "0.profile.dice", "0.profile.sides", "0.profile.flat",
      "0.profile.type", "0.profile.pen", "0.profile.dice.count", "0.profile.dice.sides", "0.profile.unarmedRules"]), ...ex(FB8_0, ["0.self", "0.other"]) }, // профиль/стороны/грани читаются только при победе в damage
    nullable: { ...ex(FB8_1, ["0.tb"]), ...ex(FB8_0, ["0.profile", "0.profile.dice", "0.profile.sides", "0.profile.flat", "0.profile.type", "0.profile.pen", "0.profile.dice.count", "0.profile.dice.sides", "0.profile.unarmedRules", "0.self", "0.other", "0.self.char", "0.self.roll", "0.self.size", "0.other.char", "0.other.roll", "0.other.size"]) }, // null не читается в ветке провала; удаление на победе — RangeError
    union: {
      "0.tb": { types: ["num"], basis: FB8_0 },
      "0.profile": { types: ["recordToArray"], basis: FB8_0 },
      "0.profile.dice": { types: ["recordToArray"], basis: FB8_0 },
      "0.profile.sides": { types: ["num"], basis: FB8_0 },
      "0.profile.flat": { types: ["num"], basis: FB8_0 },
      "0.profile.type": { types: ["str"], basis: FB8_0 },
      "0.profile.pen": { types: ["num"], basis: FB8_0 },
      "0.profile.dice.count": { types: ["num"], basis: FB8_0 },
      "0.profile.dice.sides": { types: ["num"], basis: FB8_0 },
      "0.profile.unarmedRules": { types: ["bool"], basis: FB8_0 },
      "0.grapple": { types: ["recordToArray"], basis: FB8_0 },
      "0.self": { types: ["recordToArray"], basis: FB8_0 },
      "0.other": { types: ["recordToArray"], basis: FB8_0 },
      "0.self.char": { types: ["num"], basis: FB8_0 },
      "0.self.roll": { types: ["num"], basis: FB8_0 },
      "0.self.size": { types: ["num"], basis: FB8_0 },
      "0.other.char": { types: ["num"], basis: FB8_0 },
      "0.other.roll": { types: ["num"], basis: FB8_0 },
      "0.other.size": { types: ["num"], basis: FB8_0 }
    },
  });
});

test("контракт: controllerAction (use / ready / товарищ)", () => {
    const FB9_0 = "JSDoc unarmed-grapple.mjs:controllerAction";
  const FB9_1 = "JSDoc unarmed-grapple.mjs:controllerAction — null = отсутствие";
  fuzzContract(controllerAction, {
    name: "controllerAction",
    calls: [
      [{ kind: "use", grapple: GRAPPLE }], // использование безоружного
      [{ kind: "ready", grapple: GRAPPLE, item: "нож" }], // готовит своё
      [{ kind: "ready", grapple: GRAPPLE, victimItem: "нож", gmAllowsVictimItem: true }], // готовит предмет жертвы
      [{ kind: "damage", grapple: GRAPPLE, vsComrade: true, self: SELF }], // товарищ — ранение
      [{ kind: "throw", grapple: GRAPPLE, vsComrade: true, self: SELF }], // товарищ — сбитие
      [{ kind: "push", grapple: GRAPPLE, vsComrade: true, self: SELF, halfMove: 3 }],
      [{ kind: "lift", grapple: { ...GRAPPLE, victimProneByThrow: true }, vsComrade: true, self: SELF }],
      // (grapple — свободная форма: union ниже)
    ],
    nullable: { ...ex(FB9_1, ["0.vsComrade", "0.gmAllowsVictimItem", "0.victimItem", "0.self", "0.self.char", "0.self.roll", "0.self.size"]) },
    optional: { ...ex(FB9_0, ["0.vsComrade", "0.gmAllowsVictimItem",  "0.self",  "0.self.char",
      "0.self.roll", "0.self.size", "0.grapple.victimProneByThrow"]) },
    union: {
      "0.vsComrade": { types: ["bool"], basis: FB9_0 },
      "0.gmAllowsVictimItem": { types: ["bool"], basis: FB9_0 },
      "0.grapple": { types: ["recordToArray"], basis: FB9_0 },
      "0.victimItem": { types: ["str"], basis: FB9_0 },
      "0.self": { types: ["recordToArray"], basis: FB9_0 },
      "0.self.char": { types: ["num"], basis: FB9_0 },
      "0.self.roll": { types: ["num"], basis: FB9_0 },
      "0.self.size": { types: ["num"], basis: FB9_0 }
    },
  });
});

test("контракт: victimAction (escape / reverse)", () => {
    const FB10_0 = "JSDoc unarmed-grapple.mjs:victimAction";
  const FB10_1 = "JSDoc unarmed-grapple.mjs:victimAction — chosen читается только при победе";
  const FB10_2 = "JSDoc unarmed-grapple.mjs:victimAction — null = отсутствие";
  fuzzContract(victimAction, {
    name: "victimAction",
    calls: [
      [{ kind: "escape", grapple: GRAPPLE, self: SELF, other: WIN_OTHER, chosen: { id: "standardAttack" } }], // победа — грант
      [{ kind: "escape", grapple: GRAPPLE, self: { char: 35, roll: 50, size: 4 }, other: LOSE_OTHER, chosen: { id: "standardAttack" } }],
      [{ kind: "reverse", grapple: GRAPPLE, self: SELF, other: WIN_OTHER }], // реверс
    ],
    nullable: { ...ex(FB10_2, ["0.chosen", "0.chosen.id"]) },
    optional: { ...ex(FB10_1, ["0.grapple.victimProneByThrow",   
         "0.chosen", "0.chosen.id"]) }, // chosen читается только при победе
    union: {
      "0.chosen": { types: ["recordToArray"], basis: FB10_0 },
      "0.chosen.id": { types: ["str"], basis: FB10_0 },
      "0.grapple": { types: ["recordToArray"], basis: FB10_0 },
      "0.self": { types: ["recordToArray"], basis: FB10_0 },
      "0.other": { types: ["recordToArray"], basis: FB10_0 }
    },
  });
});

test("контракт: victimAction (slip / товарищ)", () => {
    const FB11_0 = "JSDoc unarmed-grapple.mjs:victimAction";
  fuzzContract(victimAction, {
    name: "victimAction",
    calls: [
      [{ kind: "slip", grapple: GRAPPLE, self: { ag: 35, rank: 1, roll: 15 }, chosen: { id: "standardAttack" } }], // ускользание — грант
      [{ kind: "slip", grapple: GRAPPLE, self: { ag: 35, rank: 0, roll: 99 } }], // провал — без гранта
      [{ kind: "escape", grapple: GRAPPLE, isComrade: true }], // у товарища действий жертвы нет
    ],
    optional: { ...ex(FB11_0, ["0.self.rank",      "0.grapple.victimProneByThrow"]) },
    nullable: { ...ex(FB11_0, ["0.self.rank"]) },
    union: {
      "0.grapple": { types: ["recordToArray"], basis: FB11_0 }
    },
  });
});

test("контракт: resolveVsComrade", () => {
    const FB12_0 = "JSDoc unarmed-grapple.mjs:resolveVsComrade — ?? 1 / ?? 0";
  const FB12_1 = "JSDoc unarmed-grapple.mjs:resolveVsComrade";
  fuzzContract(resolveVsComrade, {
    name: "resolveVsComrade",
    calls: [
      [{ success: true, dos: 3, bonus: 3, roll: 15 }], // победа — ступени победителя
      [{ success: false, dos: 0, bonus: 3, roll: 50 }], // провал
    ],
    optional: { ...ex(FB12_1, ["0.bonus", "0.roll", "0.dos"]) },
    nullable: { ...ex(FB12_0, ["0.roll", "0.dos"]) }, // ?? 1 / ?? 0
  });
});
