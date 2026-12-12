/**
 * Контракты экспортов ammo-special.mjs (B-064, D-148, C-077): каталог необычных боеприпасов,
 * совместимость, применение типа `modifier`/`profile`, «Кровопийца», трассеры (OW-COMBAT-AMMO-SPECIAL).
 * Списки optional/nullable/union — по JSDoc/карточке; свободные поля профиля/магазина — union.
 * Спеки разделены, когда требование поля зависит от ветки (урон — только у модов урона).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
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
  fuzzContract(ammoById, {
    name: "ammoById",
    calls: [
      ["stormBolts"],
      [{ id: "stormBolts", kind: "modifier", fits: ["autogun"], mods: MODS.stormBolts }], // объект — как есть, с проверкой
    ],
    optional: ["0.mods", "0.mods.damageType", "0.mods.vsMachine", "0.mods.add", "0.mods.add.shocking",
      "0.madeFor", "0.damage", "0.pen", "0.pen.table", "0.traits", "0.traits.blast", "0.traits.corrosive",
      "0.traits.toxic", "0.rangeDivisor", "0.accurateOff", "0.blind"],
    nullable: ["0.mods.damageType", "0.mods.vsMachine", "0.mods.add", "0.mods.add.shocking",
      "0.madeFor", "0.damage", "0.pen.table"],
    union: ["0.mods", "0.mods.damageType", "0.mods.vsMachine", "0.mods.add", "0.mods.add.shocking",
      "0.madeFor", "0.damage", "0.pen", "0.traits", "0.traits.blast", "0.traits.corrosive",
      "0.traits.toxic", "0.rangeDivisor", "0.accurateOff", "0.blind"],
  });
});

test("контракт: canLoad", () => {
  fuzzContract(canLoad, {
    name: "canLoad",
    calls: [
      [{ weapon: GUN, ammo: "stormBolts" }], // fits ∩ tags — ok
      [{ weapon: { id: "потрошитель", tags: ["pistol"], noSpecialAmmo: "all" }, ammo: "stormBolts" }], // [Ц23] — FORBIDDEN
      [{ weapon: { id: "кроты", tags: ["launchers"], noSpecialAmmo: "exceptMadeFor" }, ammo: "stormBolts" }], // не madeFor — FORBIDDEN
      [{ weapon: { id: "лазган", tags: ["las"] }, ammo: "stormBolts" }], // нет пересечения — AMMO_TYPE
    ],
    optional: ["0.weapon.noSpecialAmmo", "0.weapon.tags.0"],
    nullable: ["0.weapon.noSpecialAmmo"], // noSpecialAmmo?: 'all'|'exceptMadeFor'|null (JSDoc)
    union: ["0.ammo", "0.weapon.tags.0"], // ammo — id каталога или объект; теги — свободный список строк
  });
});

test("контракт: loadSpecialAmmo", () => {
  fuzzContract(loadSpecialAmmo, {
    name: "loadSpecialAmmo",
    calls: [
      [{}, "stormBolts"], // зарядка поля special
      [{ special: "stormBolts" }, "stormBolts"], // тот же тип — no-op
      [{ special: "manStopper" }, "stormBolts"], // второй тип — ONE_SPECIAL_PER_MAG
      [{ special: "stormBolts" }, null], // разрядка поля
    ],
    optional: ["0.special"],
    nullable: ["0.special", "1"], // special: ammoId|null (JSDoc); ammoId null — разрядка
    union: ["0.special"],
  });
});

test("контракт: applyAmmo (урон / ББ / особенности)", () => {
  fuzzContract(applyAmmo, {
    name: "applyAmmo",
    calls: [
      [{ damage: DAMAGE }, "stormBolts"], // vsMachine + тип + add
      [{ damage: DAMAGE }, "explosiveArrows"], // тип + remove + attackMod
      [{ damage: DAMAGE }, "flash"], // damageFlat + penFloors + add/remove + magSize
    ],
    optional: ["0.damage.flat", "0.damage.type", "0.damage.dice", "0.damage.dice.count", "0.damage.dice.sides"],
    nullable: ["0.damage.flat", "0.damage.dice"],
    union: ["0.damage.flat", "0.damage.type", "0.damage.dice", "0.damage.dice.count", "0.damage.dice.sides"],
  });
});

test("контракт: applyAmmo (прочие моды / флотский пистолет [Ц24])", () => {
  fuzzContract(applyAmmo, {
    name: "applyAmmo",
    calls: [
      [{}, "bloodletter"], // onDamage
      [{}, "tracer"], // pointBlankFlame
      [{ tearing: true, loseTearingForeign: true }, "bloodletter"], // [Ц24] — чужой теряет «Разрывное»
      [{ tearing: true, loseTearingForeign: true, nativeAmmo: "bloodletter" }, "bloodletter"], // свой — сохраняет
    ],
    optional: ["0.tearing", "0.nativeAmmo", "0.loseTearingForeign", "1.mods.pointBlankFlame"],
    nullable: ["0.tearing", "0.nativeAmmo", "0.loseTearingForeign"],
    union: ["0.tearing", "0.loseTearingForeign", "0.nativeAmmo", "1.mods.pointBlankFlame"], // nativeAmmo читается только !==
  });
});

test("контракт: applyAmmoProfile (тип profile)", () => {
  fuzzContract(applyAmmoProfile, {
    name: "applyAmmoProfile",
    calls: [
      [{ range: 90 }, "mk16-toxic"], // дальность ÷ 2 вверх (D-045)
      [{ range: 90, accurate: true }, "mk16-toxic"], // «Точное» не действует [Ц18]
      [{ range: 40 }, "mk16-blind"], // ослепляющие [Ц17][Ц19]
    ],
    optional: ["0.accurate", "1.traits", "1.traits.blast", "1.traits.corrosive", "1.traits.toxic",
      "1.rangeDivisor", "1.accurateOff", "1.blind", "1.pen.table"],
    nullable: ["0.accurate", "1.damage", "1.pen.table", "1.traits.blast", "1.traits.corrosive",
      "1.traits.toxic", "1.rangeDivisor", "1.accurateOff", "1.blind"], // ослепляющие — damage: null [Ц17]
    union: ["0.accurate", "1.traits", "1.traits.blast", "1.traits.corrosive", "1.traits.toxic",
      "1.rangeDivisor", "1.accurateOff", "1.blind"],
  });
});

test("контракт: blindRounds", () => {
  fuzzContract(blindRounds, {
    name: "blindRounds",
    calls: [[1], [10], [21]], // 1 / 2 / 3 раунда
  });
});

test("контракт: bloodletterHit / bloodletterRaw", () => {
  fuzzContract(bloodletterHit, {
    name: "bloodletterHit",
    calls: [
      [{ dealt: 3 }], // урон есть — кровотечение и метка
      [{ dealt: 0 }], // урона нет
      [{ dealt: 3, demonic: true }], // «Демоническое» — нет
      [{ dealt: 3, machine: true }], // «Машина» — нет
    ],
    optional: ["0.demonic", "0.machine"],
  });
  fuzzContract(bloodletterRaw, {
    name: "bloodletterRaw",
    calls: [
      [5, { marked: true }], // +2
      [5, { marked: false }], // без метки
      [5, { marked: true, fromAttack: false }], // не атака — без прибавки
    ],
    optional: ["1.fromAttack"],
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
  fuzzContract(tracerFlame, {
    name: "tracerFlame",
    calls: [
      [{ profile: { pointBlankFlame: true }, pointBlank: true }], // в упор — «Огненное»
      [{ profile: {}, pointBlank: true }], // без трассеров
      [{ profile: { pointBlankFlame: true }, pointBlank: false }], // не в упор
    ],
    optional: ["0.profile.pointBlankFlame"],
    union: ["0.profile.pointBlankFlame"],
  });
  fuzzContract(vsMachineRaw, {
    name: "vsMachineRaw",
    calls: [
      [5, { profile: { vsMachine: 3 }, machine: true }], // +3
      [5, { profile: { vsMachine: 3 }, machine: false }], // не «Машина»
      [5, {}], // без профиля
    ],
    optional: ["1.profile", "1.machine", "1.profile.vsMachine"],
    nullable: ["1.profile", "1.profile.vsMachine"],
    union: ["1.machine", "1.profile", "1.profile.vsMachine"], // vsMachine читается typeof === "number"
  });
});

test("контракт: magIsTracer / fireMods", () => {
  fuzzContract(magIsTracer, {
    name: "magIsTracer",
    calls: [
      [{ special: "tracer" }], // трассирующий
      [{}, ], // без особого боеприпаса
      [null], // магазин не заряжен (JSDoc object|null)
    ],
    optional: ["0", "0.special"],
    nullable: ["0", "0.special"],
    union: ["0.special"],
  });
  fuzzContract(fireMods, {
    name: "fireMods",
    calls: [
      [{ igniteMod: -10, burningWpMod: -20 }], // алхимический прометий [Ц14]
      [{ tearing: true }], // без боеприпасных модов
    ],
    optional: ["0.igniteMod", "0.burningWpMod"],
    nullable: ["0.igniteMod", "0.burningWpMod"],
    union: ["0.tearing", "0.igniteMod", "0.burningWpMod"], // читаются typeof === "number"
  });
});
