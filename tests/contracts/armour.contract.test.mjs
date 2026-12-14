/**
 * Контракты экспортов armour.mjs (B-064, D-148, C-076): ОБ зоны, варп-оружие, укрытие, маршрут
 * попадания (OW-COMBAT-ARMOUR). Списки optional/nullable/union — по JSDoc и карточке; верхние записи
 * и форма всего входа до ранних возвратов маршрутов — Q-266 R3 (C-076).
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  permAP, isErased, syncErased, zoneArmour, warpFilter, burnAP, coverAt, resolveArmourHit,
  sabatorumZone, armourPenalties,
} from "../../system/module/data/armour.mjs";

const ALL = ["head", "rightArm", "leftArm", "body", "rightLeg", "leftLeg"];
const piece = (ap, zones, extra = {}) => ({ ap, zones, type: "other", quality: "common", layer: 0, ...extra });
const vest = (extra = {}) => piece(3, ["body"], { type: "flak", ...extra });
const wearer = (over = {}) => ({
  natural: 0, machine: 0, isPC: false, armourMonger: false, deflectShot: false, readyMeleeWeapon: false,
  synthskin: false, inFieldPit: false, sabatorum: false, naturalWarded: false, machineWarded: false,
  synthskinWarded: false, implants: [], shields: [], ...over,
});
const pen = (x = 0) => ({ penCover: x, penArmour: x, penArmourNoViscous: x });
const bags = (ap = 8, zones = ["body", "rightLeg", "leftLeg"], extra = {}) => ({ main: { ap, wear: 0, zones, ...extra }, gunShield: null });
const wearerOptional = (w) => [
  `${w}.natural`, `${w}.machine`, `${w}.isPC`, `${w}.armourMonger`, `${w}.deflectShot`, `${w}.readyMeleeWeapon`,
  `${w}.synthskin`, `${w}.inFieldPit`, `${w}.sabatorum`, `${w}.naturalWarded`, `${w}.machineWarded`,
  `${w}.synthskinWarded`, `${w}.implants`, `${w}.shields`,
];

test("контракт: permAP / isErased / syncErased", () => {
    const FB0_0 = "JSDoc armour.mjs:permAP — коррозия: зона без ключа = 0 (п. 1)";
  fuzzContract(permAP, {
    name: "permAP",
    calls: [
      [vest(), "body"],
      [vest(), "head"], // зона не закрыта → 0
      [piece(3, ["body"], { quality: "best" }), "body", { armourMonger: true }], // высшее + «Бронник»
      [piece(3, ["body"], { corrosion: { body: 1 }, mods: [{ amount: 1, zones: "all", when: "always" }] }), "body"],
    ],
    optional: { ...ex(FB0_0, ["0.type", "0.quality", "0.layer", "0.corrosion", "0.mods", "0.corrosion.body",  "2.armourMonger"]) }, // коррозия: зона без ключа = 0 (п. 1)
  });
    const FB1_0 = "JSDoc armour.mjs:isErased — коррозия: зона без ключа = 0 (п. 1)";
  fuzzContract(isErased, {
    name: "isErased",
    calls: [
      [vest(), "body"],
      [piece(3, ["body"], { corrosion: { body: 3 } }), "body"], // ОБ упал до 0 — стёрт
    ],
    optional: { ...ex(FB1_0, ["0.type", "0.quality", "0.layer", "0.corrosion", "0.corrosion.body"]) }, // коррозия: зона без ключа = 0 (п. 1)
  });
    const FB2_0 = "JSDoc armour.mjs:syncErased — коррозия: ключ не обязателен (п. 1)";
  fuzzContract(syncErased, {
    name: "syncErased",
    calls: [
      [{ zones: ["body"], ap: 4, corrosion: {}, erased: [] }], // без коррозии — тот же объект
      [piece(3, ["body"], { corrosion: { body: 3 } }), {}], // фиксация стирания
      [piece(3, ["body"], { corrosion: { body: 3 } }), { armourMonger: false }], // wearer пробрасывается в permAP — форма { armourMonger? }
    ],
    optional: { ...ex(FB2_0, ["0.type", "0.quality", "0.layer", "0.corrosion", "0.erased",  "0.corrosion.body",  "1.armourMonger"]) }, // коррозия: ключ не обязателен (п. 1)
  });
});

test("контракт: zoneArmour", () => {
    const FB3_0 = "JSDoc armour.mjs:zoneArmour";
  fuzzContract(zoneArmour, {
    name: "zoneArmour",
    calls: [
      [{ zone: "body", pieces: [vest()], wearer: wearer() }],
      [{ zone: "head", pieces: [piece(4, ALL, { type: "flak" })], wearer: wearer({ natural: 2, machine: 4 }), hit: { blast: true } }],
      [{ zone: "head", pieces: [], wearer: wearer({ deflectShot: true, wsBonus: 4, readyMeleeWeapon: true }), hit: { ranged: true, primitive: true } }],
      [{ zone: "head", pieces: [], wearer: wearer({ deflectShot: true, wsBonus: 4, readyMeleeWeapon: true }), hit: { thrown: true } }],
      [{ zone: "body", pieces: [vest()], wearer: wearer({ synthskin: true }), hit: { warp: true } }], // маршрут варп-фильтра п. 5
    ],
    optional: { ...ex(FB3_0, ["0.pieces", "0.pieces.0.type", "0.pieces.0.quality", "0.pieces.0.layer",  
         // форма доспеха п. 1: только zones/ap обязательны
      "0.wearer", "0.hit", ...wearerOptional("0.wearer"),
      "0.hit.warp", "0.hit.ranged", "0.hit.thrown", "0.hit.primitive", "0.hit.blast", 
         "0.wearer.wsBonus"]) },
  });
});

test("контракт: warpFilter / burnAP", () => {
    const FB4_0 = "JSDoc armour.mjs:warpFilter — cover object|null; источники null (JSDoc/п. 5)";
  const FB4_1 = "JSDoc armour.mjs:warpFilter — зоны не используются для товарища (D-049)";
  fuzzContract(warpFilter, {
    name: "warpFilter",
    calls: [
      [{ pieces: [vest()], wearer: wearer() }], // ничего не warded — исключено
      [{ pieces: [piece(3, ["body"], { warded: true })], wearer: wearer({ naturalWarded: true }),
        cover: { main: { ap: 5, wear: 0, zones: ["body"] }, gunShield: null } }], // warded-источники остаются
    ],
    optional: { ...ex(FB4_1, ["0.pieces", "0.pieces.0.type", "0.pieces.0.quality", "0.pieces.0.layer",  
        "0.pieces.0.warded", "0.wearer", ...wearerOptional("0.wearer"),
      "0.cover", "0.cover.main", "0.cover.main.wear", "0.cover.main.zones", "0.cover.gunShield", ]) }, // зоны не используются для товарища (D-049)
    nullable: { ...ex(FB4_0, ["0.cover", "0.cover.main"]) }, // cover object|null; источники null (JSDoc/п. 5)
  });
    const FB5_0 = "JSDoc armour.mjs:burnAP";
  fuzzContract(burnAP, {
    name: "burnAP",
    calls: [[{ machine: 4 }], [{}]], // форма по п. 5: горение читает только «Машину»
    optional: { ...ex(FB5_0, ["0.machine"]) },
  });
});

test("контракт: coverAt", () => {
    const FB6_0 = "JSDoc armour.mjs:coverAt";
  fuzzContract(coverAt, {
    name: "coverAt",
    calls: [
      [{ zone: "body", cover: bags(5, ["body"]), wearer: wearer(), hit: { penCover: 0 } }],
      [{ zone: "body", cover: null, wearer: wearer(), hit: { penCover: 2 } }], // укрытия нет
      [{ zone: "rightArm", cover: { main: { ap: 5, wear: 0, zones: ["body"] }, gunShield: { ap: 4, wear: 0, zones: ["rightArm"] } },
        wearer: wearer({ isPC: true }), hit: { penCover: 0, ignoreCover: false, doubleAP: true } }], // щит, позиция героя, «Дум-дум»
    ],
    optional: { ...ex(FB6_0, ["0.cover", "0.cover.main", "0.cover.main.wear", "0.cover.gunShield", "0.cover.gunShield.wear",
       "0.wearer", ...wearerOptional("0.wearer"),  "0.hit.ignoreCover", "0.hit.doubleAP"]) },
    nullable: { ...ex(FB6_0, ["0.cover", "0.cover.main", "0.cover.gunShield"]) },
  });
});

test("контракт: resolveArmourHit", () => {
    const FB7_0 = "JSDoc armour.mjs:resolveArmourHit — укрытия может не быть (п. 0: main | null)";
  const FB7_1 = "JSDoc armour.mjs:resolveArmourHit";
  fuzzContract(resolveArmourHit, {
    name: "resolveArmourHit",
    calls: [
      [{ zone: "body", raw: 5, tb: 0, hit: pen(0), pieces: [], wearer: wearer() }], // общий маршрут
      [{ zone: "body", raw: 5, tb: 0, hit: { ...pen(0), burning: true }, pieces: [], wearer: wearer({ machine: 4 }) }], // горение: raw/tb заданы — форма до возврата (D-149)
      [{ raw: 5, hit: { penCover: 0 }, pieces: [], wearer: wearer(), comrade: { takeCover: true, K: 6 } }], // товарищ за укрытием
      [{ raw: 5, hit: { penCover: 0 }, pieces: [], wearer: wearer(), comrade: { takeCover: false } }], // товарищ вне укрытия
      [{ zone: "body", raw: 20, tb: 3, hit: { ...pen(0), blast: true }, pieces: [vest()], wearer: wearer(), cover: bags(4) }], // укрытие, износ
      [{ zone: "body", raw: 8, tb: 0, hit: { ...pen(0), corrosive: true }, pieces: [vest({ corrosion: {} })], wearer: wearer(), corrosionRoll: 5 }], // коррозия, ветка A
      [{ zone: "body", raw: 8, tb: 0, hit: { ...pen(0), warp: true }, pieces: [piece(3, ["body"], { warded: true })], wearer: wearer() }], // варп
    ],
    optional: { ...ex(FB7_1, ["0.raw", "0.tb", "0.pieces", "0.pieces.0.type", "0.pieces.0.quality", "0.pieces.0.layer", "0.pieces.0.corrosion",
         "0.pieces.0.warded", 
      "0.zone", "0.wearer", "0.cover", "0.cover.main", "0.cover.gunShield", "0.cover.main.wear",   "0.comrade.takeCover", // zone/raw/tb не нужны на маршрутах горения и товарища (JSDoc п. 0); wear — по умолчанию 0
      "0.hit", "0.comrade.K", ...wearerOptional("0.wearer"), // K? — JSDoc (карточка: K = 3 | 6 при заданном)
      "0.hit.warp",    "0.hit.blast", 
         "0.hit.corrosive", "0.hit.burning",
         
      "0.hit.penCover", "0.hit.penArmour", "0.hit.penArmourNoViscous"]) },
    nullable: { ...ex(FB7_0, ["0.cover", "0.cover.main"]) }, // укрытия может не быть (п. 0: main | null)
  });
});

test("контракт: sabatorumZone / armourPenalties", () => {
  fuzzContract(sabatorumZone, {
    name: "sabatorumZone",
    calls: [[1], [50], [100]],
  });
    const FB9_0 = "JSDoc armour.mjs:armourPenalties";
  fuzzContract(armourPenalties, {
    name: "armourPenalties",
    calls: [[[vest()]], [[piece(8, ALL)]]],
    optional: { ...ex(FB9_0, ["0.0.type", "0.0.quality", "0.0.layer"]) },
  });
});
