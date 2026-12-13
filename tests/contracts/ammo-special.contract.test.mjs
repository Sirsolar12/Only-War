/**
 * Контракты экспортов ammo-special.mjs (B-064, D-148, C-077): каталог необычных боеприпасов,
 * совместимость, применение типа `modifier`/`profile`, «Кровопийца», трассеры (OW-COMBAT-AMMO-SPECIAL).
 * Списки optional/nullable/union — по JSDoc/карточке; свободные поля профиля/магазина — union.
 * Спеки разделены, когда требование поля зависит от ветки (урон — только у модов урона).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  AMMO_CATALOG, ammoById, canLoad, loadSpecialAmmo, applyAmmo, applyAmmoProfile, blindRounds,
  bloodletterHit, bloodletterRaw, tracerDos, tracerFlame, vsMachineRaw, magIsTracer, fireMods,
} from "../../system/module/data/ammo-special.mjs";

const GUN = { id: "автоган", tags: ["autogun"] };
const DAMAGE = { dice: { count: 1, sides: 10 }, flat: 0, type: "explosive" };
const MODS = {
  stormBolts: { vsMachine: 3, damageType: "energy", add: { shocking: true } },
  explosiveArrows: { damageType: "explosive", remove: ["primitive"], attackMod: -10 },
  flash: { damageFlat: 1, penFloors: [4], add: { tearing: true }, remove: ["reliable"], magSize: 1 },
  bloodletter: { onDamage: "bloodletter" },
  tracer: { pointBlankFlame: true },
};

test("контракт: AMMO_CATALOG (константа — не функция)", () => {
  // форма каталога фиксируется тестами карточки (п. 2–3); фаззеру нечего мутировать
  assert.equal(typeof AMMO_CATALOG, "object");
  assert.ok(Object.isFrozen(AMMO_CATALOG));
  for (const a of Object.values(AMMO_CATALOG)) {
    assert.equal(typeof a.id, "string");
    assert.ok(a.kind === "modifier" || a.kind === "profile");
    assert.ok(Array.isArray(a.fits) && a.fits.length > 0);
  }
});

test("контракт: ammoById (id каталога / объект)", () => {
    const FB0_0 = "JSDoc ammo-special.mjs:ammoById";
  fuzzContract(ammoById, {
    name: "ammoById",
    calls: [
      ["stormBolts"],
      [{ id: "stormBolts", kind: "modifier", fits: ["autogun"], mods: MODS.stormBolts }], // объект — как есть, с проверкой
    ],
    optional: { ...ex(FB0_0, ["0.mods", "0.mods.damageType", "0.mods.vsMachine", "0.mods.add", "0.mods.add.shocking",
            
        ]) },
    nullable: { ...ex(FB0_0, ["0.mods.damageType", "0.mods.vsMachine", "0.mods.add", "0.mods.add.shocking",
       ]), ...ex(FB0_0, ["0.mods"]) },
    union: {
      "0.mods": { types: ["recordToArray"], basis: FB0_0 },
      "0.mods.damageType": { types: ["str"], basis: FB0_0 },
      "0.mods.vsMachine": { types: ["num"], basis: FB0_0 },
      "0.mods.add": { types: ["recordToArray"], basis: FB0_0 },
      "0.mods.add.shocking": { types: ["bool"], basis: FB0_0 }
    },
  });
});

test("контракт: canLoad", () => {
    const FB1_0 = "JSDoc ammo-special.mjs:canLoad — noSpecialAmmo?: 'all'|'exceptMadeFor'|null (JSDoc)";
  const FB1_1 = "JSDoc ammo-special.mjs:canLoad";
  fuzzContract(canLoad, {
    name: "canLoad",
    calls: [
      [{ weapon: GUN, ammo: "stormBolts" }], // fits ∩ tags — ok
      [{ weapon: { id: "потрошитель", tags: ["pistol"], noSpecialAmmo: "all" }, ammo: "stormBolts" }], // [Ц23] — FORBIDDEN
      [{ weapon: { id: "кроты", tags: ["launchers"], noSpecialAmmo: "exceptMadeFor" }, ammo: "stormBolts" }], // не madeFor — FORBIDDEN
      [{ weapon: { id: "лазган", tags: ["las"] }, ammo: "stormBolts" }], // нет пересечения — AMMO_TYPE
    ],
    optional: { ...ex(FB1_1, ["0.weapon.noSpecialAmmo"]) },
    nullable: { ...ex(FB1_0, ["0.weapon.noSpecialAmmo"]) }, // noSpecialAmmo?: 'all'|'exceptMadeFor'|null (JSDoc)
     // ammo — id каталога или объект; теги — свободный список строк
  });
});

test("контракт: loadSpecialAmmo", () => {
    const FB2_0 = "JSDoc ammo-special.mjs:loadSpecialAmmo";
  const FB2_1 = "JSDoc ammo-special.mjs:loadSpecialAmmo — special: ammoId|null (JSDoc); ammoId null — разрядка";
  fuzzContract(loadSpecialAmmo, {
    name: "loadSpecialAmmo",
    calls: [
      [{}, "stormBolts"], // зарядка поля special
      [{ special: "stormBolts" }, "stormBolts"], // тот же тип — no-op
      [{ special: "manStopper" }, "stormBolts"], // второй тип — ONE_SPECIAL_PER_MAG
      [{ special: "stormBolts" }, null], // разрядка поля
    ],
    optional: { ...ex(FB2_0, ["0.special"]) },
    nullable: { ...ex(FB2_1, ["0.special", "1"]) }, // special: ammoId|null (JSDoc); ammoId null — разрядка
    union: {
      "0.special": { types: ["str"], basis: FB2_0 }
    },
  });
});

test("контракт: applyAmmo (урон / ББ / особенности)", () => {
    const FB3_0 = "JSDoc ammo-special.mjs:applyAmmo";
  fuzzContract(applyAmmo, {
    name: "applyAmmo",
    calls: [
      [{ damage: DAMAGE }, "stormBolts"], // vsMachine + тип + add
      [{ damage: DAMAGE }, "explosiveArrows"], // тип + remove + attackMod
      [{ damage: DAMAGE }, "flash"], // damageFlat + penFloors + add/remove + magSize
    ],
    optional: { ...ex(FB3_0, ["0.damage.flat", "0.damage.type", "0.damage.dice", "0.damage.dice.count", "0.damage.dice.sides"]) },
    nullable: { ...ex(FB3_0, ["0.damage.flat", "0.damage.dice"]), ...ex(FB3_0, ["0.damage.type", "0.damage.dice.count", "0.damage.dice.sides"]) },
    union: {
      "0.damage.flat": { types: ["num"], basis: FB3_0 },
      "0.damage.type": { types: ["str"], basis: FB3_0 },
      "0.damage.dice": { types: ["recordToArray"], basis: FB3_0 },
      "0.damage.dice.count": { types: ["num"], basis: FB3_0 },
      "0.damage.dice.sides": { types: ["num"], basis: FB3_0 }
    },
  });
});

test("контракт: applyAmmo (прочие моды / флотский пистолет [Ц24])", () => {
    const FB4_0 = "JSDoc ammo-special.mjs:applyAmmo — nativeAmmo читается только !==";
  const FB4_1 = "JSDoc ammo-special.mjs:applyAmmo";
  fuzzContract(applyAmmo, {
    name: "applyAmmo",
    calls: [
      [{}, "bloodletter"], // onDamage
      [{}, "tracer"], // pointBlankFlame
      [{ tearing: true, loseTearingForeign: true }, "bloodletter"], // [Ц24] — чужой теряет «Разрывное»
      [{ tearing: true, loseTearingForeign: true, nativeAmmo: "bloodletter" }, "bloodletter"], // свой — сохраняет
    ],
    optional: { ...ex(FB4_1, ["0.tearing", "0.nativeAmmo", "0.loseTearingForeign"]) },
    nullable: { ...ex(FB4_1, ["0.tearing", "0.nativeAmmo", "0.loseTearingForeign"]) },
    union: {
      "0.tearing": { types: ["bool"], basis: FB4_0 },
      "0.loseTearingForeign": { types: ["bool"], basis: FB4_0 },
      "0.nativeAmmo": { types: ["str"], basis: FB4_0 }
    }, // nativeAmmo читается только !==
  });
});

test("контракт: applyAmmoProfile (тип profile)", () => {
    const FB5_0 = "JSDoc ammo-special.mjs:applyAmmoProfile";
  const FB5_1 = "JSDoc ammo-special.mjs:applyAmmoProfile — ослепляющие — damage: null [Ц17]";
  fuzzContract(applyAmmoProfile, {
    name: "applyAmmoProfile",
    calls: [
      [{ range: 90 }, "mk16-toxic"], // дальность ÷ 2 вверх (D-045)
      [{ range: 90, accurate: true }, "mk16-toxic"], // «Точное» не действует [Ц18]
      [{ range: 40 }, "mk16-blind"], // ослепляющие [Ц17][Ц19]
    ],
    optional: { ...ex(FB5_0, ["0.accurate",    
        ]) },
    nullable: { ...ex(FB5_1, ["0.accurate",    
        ]) }, // ослепляющие — damage: null [Ц17]
    union: {
      "0.accurate": { types: ["bool"], basis: FB5_0 }
    },
  });
});

test("контракт: blindRounds", () => {
  fuzzContract(blindRounds, {
    name: "blindRounds",
    calls: [[1], [10], [21]], // 1 / 2 / 3 раунда
  });
});

test("контракт: bloodletterHit / bloodletterRaw", () => {
    const FB7_0 = "JSDoc ammo-special.mjs:bloodletterHit";
  fuzzContract(bloodletterHit, {
    name: "bloodletterHit",
    calls: [
      [{ dealt: 3 }], // урон есть — кровотечение и метка
      [{ dealt: 0 }], // урона нет
      [{ dealt: 3, demonic: true }], // «Демоническое» — нет
      [{ dealt: 3, machine: true }], // «Машина» — нет
    ],
    optional: { ...ex(FB7_0, ["0.demonic", "0.machine"]) },
  });
    const FB8_0 = "JSDoc ammo-special.mjs:bloodletterRaw";
  fuzzContract(bloodletterRaw, {
    name: "bloodletterRaw",
    calls: [
      [5, { marked: true }], // +2
      [5, { marked: false }], // без метки
      [5, { marked: true, fromAttack: false }], // не атака — без прибавки
    ],
    optional: { ...ex(FB8_0, ["1.fromAttack"]) },
  });
});

test("контракт: tracerDos / tracerFlame / vsMachineRaw", () => {
  fuzzContract(tracerDos, {
    name: "tracerDos",
    calls: [
      [4, { longBurst: true }], // +⌈dos₀/2⌉
      [4, { longBurst: false }], // короткая — без прибавки
    ],
  });
    const FB10_0 = "JSDoc ammo-special.mjs:tracerFlame";
  const FB10_1 = "JSDoc ammo-special.mjs:tracerFlame — null = отсутствие";
  fuzzContract(tracerFlame, {
    name: "tracerFlame",
    calls: [
      [{ profile: { pointBlankFlame: true }, pointBlank: true }], // в упор — «Огненное»
      [{ profile: {}, pointBlank: true }], // без трассеров
      [{ profile: { pointBlankFlame: true }, pointBlank: false }], // не в упор
    ],
    nullable: { ...ex(FB10_1, ["0.profile.pointBlankFlame"]) },
    optional: { ...ex(FB10_0, ["0.profile.pointBlankFlame"]) },
    union: {
      "0.profile.pointBlankFlame": { types: ["bool"], basis: FB10_0 }
    },
  });
    const FB11_0 = "JSDoc ammo-special.mjs:vsMachineRaw — vsMachine читается typeof === \"number\"";
  const FB11_1 = "JSDoc ammo-special.mjs:vsMachineRaw";
  fuzzContract(vsMachineRaw, {
    name: "vsMachineRaw",
    calls: [
      [5, { profile: { vsMachine: 3 }, machine: true }], // +3
      [5, { profile: { vsMachine: 3 }, machine: false }], // не «Машина»
      [5, {}], // без профиля
    ],
    optional: { ...ex(FB11_1, ["1.profile", "1.machine", "1.profile.vsMachine"]) },
    nullable: { ...ex(FB11_1, ["1.profile", "1.profile.vsMachine"]) },
    union: {
      "1.profile": { types: ["recordToArray"], basis: FB11_0 },
      "1.profile.vsMachine": { types: ["num"], basis: FB11_0 }
    }, // vsMachine читается typeof === "number"
  });
});

test("контракт: magIsTracer / fireMods", () => {
    const FB12_0 = "JSDoc ammo-special.mjs:magIsTracer";
  fuzzContract(magIsTracer, {
    name: "magIsTracer",
    calls: [
      [{ special: "tracer" }], // трассирующий
      [{}, ], // без особого боеприпаса
      [null], // магазин не заряжен (JSDoc object|null)
    ],
    optional: { ...ex(FB12_0, [ "0.special"]) },
    nullable: { ...ex(FB12_0, ["0", "0.special"]) },
    
  });
    const FB13_0 = "JSDoc ammo-special.mjs:fireMods — читаются typeof === \"number\"";
  const FB13_1 = "JSDoc ammo-special.mjs:fireMods";
  fuzzContract(fireMods, {
    name: "fireMods",
    calls: [
      [{ igniteMod: -10, burningWpMod: -20 }], // алхимический прометий [Ц14]
      [{ tearing: true }], // без боеприпасных модов
    ],
    optional: { ...ex(FB13_1, ["0.igniteMod", "0.burningWpMod"]), ...ex(FB13_1, ["0.tearing"]) },
    nullable: { ...ex(FB13_1, ["0.igniteMod", "0.burningWpMod"]), ...ex(FB13_1, ["0.tearing"]) },
    union: {
      "0.tearing": { types: ["bool"], basis: FB13_0 },
      "0.igniteMod": { types: ["num"], basis: FB13_0 },
      "0.burningWpMod": { types: ["num"], basis: FB13_0 }
    }, // читаются typeof === "number"
  });
});
