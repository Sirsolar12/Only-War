/**
 * Тест-кейсы карточки OW-COMBAT-ARMOUR. Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 * Соглашение карточки: «ББ X» на общем маршруте — все три входа ББ равны X; не указана — 0.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  permAP, isErased, syncErased, zoneArmour, warpFilter, burnAP, coverAt, resolveArmourHit, sabatorumZone, armourPenalties,
} from "../../system/module/data/armour.mjs";

const ALL = ["head", "rightArm", "leftArm", "body", "rightLeg", "leftLeg"];
const ARMS = ["rightArm", "leftArm"];
const LIMBS = ["rightArm", "leftArm", "rightLeg", "leftLeg"];
const piece = (ap, zones, extra = {}) => ({ ap, zones, type: "other", quality: "common", layer: 0, ...extra });
const vest = (extra = {}) => piece(3, ["body"], { type: "flak", ...extra });
const guardFlak = (extra = {}) => piece(4, ALL, { type: "flak", ...extra });
const guardFlakBody = (extra = {}) => piece(4, ["body"], { type: "flak", ...extra });
const ZA = (zone, pieces = [], wearer = {}, hit = {}) => zoneArmour({ zone, pieces, wearer, hit }).zoneAP0;
const pen = (x = 0) => ({ penCover: x, penArmour: x, penArmourNoViscous: x });
const run = ({ hit = {}, ...o }) => resolveArmourHit({ zone: "body", tb: 0, pieces: [], wearer: {}, cover: null, ...o, hit: { ...pen(0), ...hit } });
const bags = (ap = 8, zones = ["body", "rightLeg", "leftLeg"], extra = {}) => ({ main: { ap, wear: 0, zones, ...extra }, gunShield: null });
const comradeRun = ({ hit = {}, ...o }) => resolveArmourHit({ pieces: [], wearer: {}, ...o, hit: { penCover: 0, ...hit } });

test("OW-COMBAT-ARMOUR: кейсы 1–21, 35, 35a, 37, 38, 50–51, 53–53b (ОБ зоны, пп. 1–3, 9)", () => {
  assert.equal(ZA("body", [piece(2, ["body"], { type: "primitive" }), vest({ ap: 4, layer: 1 })]), 4, "1");
  assert.equal(ZA("body", [vest({ quality: "good" })], {}, { firstAttackThisRound: true }), 4, "2: первая атака");
  assert.equal(ZA("body", [vest({ quality: "good" })]), 3, "2: вторая");
  for (let i = 0; i < 3; i++) assert.equal(ZA("body", [vest({ quality: "good" })], {}, { firstAttackThisRound: true }), 4, "3");
  assert.equal(ZA("body", [vest({ quality: "best" }), piece(2, ["body"], { layer: 1 })]), 4, "4");
  assert.equal(ZA("body", [vest({ quality: "good" }), piece(1, [...ARMS, "body"], { quality: "best", layer: 1 })]), 3, "5");
  assert.equal(ZA("body", [vest({ quality: "poor" })]), 3, "6");
  assert.equal(armourPenalties([vest({ quality: "poor" })]).agility, -10, "6: −10 к Ловкости");
  assert.equal(ZA("head", [guardFlak()], { natural: 2, machine: 4 }), 8, "7");
  assert.deepEqual([ZA("body", [vest()], { natural: 3 }), ZA("head", [vest()], { natural: 3 })], [6, 3], "8");
  const sh2 = { shields: [{ ap: 2, arm: "leftArm" }] };
  assert.deepEqual(["body", "leftArm", "rightArm"].map((z) => ZA(z, [guardFlak()], sh2)), [6, 6, 4], "9");
  assert.equal(ZA("body", [vest()], { shields: [{ ap: 4, arm: "rightArm" }] }), 7, "10");
  assert.deepEqual([
    ZA("body", [vest()], {}, { blast: true }), ZA("body", [vest()], {}, { blast: true, inBlastCentre: true }), ZA("body", [vest()]),
  ], [4, 3, 3], "11");
  assert.equal(ZA("body", [piece(6, ["body"], { type: "carapace" })], {}, { blast: true }), 6, "12");
  const sub = { implants: [{ amount: 2, zones: ["body", ...LIMBS] }] };
  assert.deepEqual(["body", "head", "rightArm"].map((z) => ZA(z, [vest()], sub)), [5, 0, 2], "13");
  assert.equal(ZA("head", [piece(2, ["head"], { type: "flak" })], { implants: [{ amount: 1, zones: ["head"] }] }), 3, "14");
  assert.deepEqual([ZA("body", [vest()], { armourMonger: true }), ZA("head", [vest()], { armourMonger: true })], [4, 0], "15");
  const dfl = { deflectShot: true, wsBonus: 4, readyMeleeWeapon: true };
  assert.deepEqual([
    ZA("head", [], dfl, { ranged: true, primitive: true }), ZA("head", [], dfl, { ranged: true }),
    ZA("head", [], dfl, { thrown: true }), ZA("head", [], dfl, { primitive: true }),
  ], [4, 0, 4, 0], "16");
  assert.equal(ZA("head", [], { ...dfl, readyMeleeWeapon: false }, { ranged: true, primitive: true }), 0, "17");
  assert.deepEqual([ZA("head", [vest()], { synthskin: true }), ZA("body", [vest()], { synthskin: true })], [2, 3], "18");
  assert.equal(ZA("rightArm", [piece(1, ARMS, { type: "flak" }), piece(2, ARMS, { type: "flak", layer: 1 })]), 2, "19");
  const brig = guardFlak({ mods: [{ amount: 1, zones: ["body"], when: "always" }] });
  assert.deepEqual([ZA("body", [brig]), ZA("rightLeg", [brig])], [5, 4], "20");
  const mutant = guardFlak({ mods: [{ amount: -1, zones: "all", when: "always" }] });
  for (const z of ALL) assert.equal(ZA(z, [mutant]), 3, `21: ${z}`);
  assert.deepEqual([armourPenalties([piece(8, ALL)]).stealth, armourPenalties([piece(6, ["body"], { type: "carapace" })]).stealth], [-30, 0], "35");
  const lightPower = piece(7, ALL, { quality: "best" });
  assert.deepEqual([ZA("body", [lightPower]), armourPenalties([lightPower]).stealth], [8, 0], "35a");
  const imp = { natural: 2, implants: [{ amount: 2, zones: ["body", ...LIMBS] }, { amount: 1, zones: ["body"] }] };
  assert.deepEqual([ZA("body", [], imp), ZA("rightArm", [], imp)], [3, 2], "37");
  assert.equal(ZA("rightArm", [], { machine: 4, implants: [{ amount: 2, zones: ["body", ...LIMBS] }] }), 4, "38");
  const sh = { armourMonger: true, shields: [{ ap: 2, arm: "leftArm" }] };
  assert.deepEqual(["body", "leftArm", "rightArm"].map((z) => ZA(z, [], sh)), [2, 2, 0], "50");
  const shs = { synthskin: true, shields: [{ ap: 2, arm: "leftArm" }] };
  assert.deepEqual([ZA("body", [], shs), ZA("rightArm", [], shs)], [4, 2], "51");
  const wraps = piece(1, ARMS, { type: "flak", quality: "good", mods: [{ amount: -1, zones: "all", when: "always" }] });
  assert.equal(permAP(wraps, "rightArm"), 0, "53: permAP 0");
  assert.deepEqual([ZA("rightArm", [wraps], {}, { firstAttackThisRound: true }), ZA("rightArm", [wraps])], [1, 0], "53");
  assert.deepEqual([ZA("rightArm", [wraps], {}, { blast: true }), ZA("rightArm", [wraps], {}, { blast: true, firstAttackThisRound: true })], [1, 2], "53a");
  assert.equal(ZA("rightArm", [wraps], { synthskin: true }), 0, "53b");
});

test("OW-COMBAT-ARMOUR: кейсы 22–26a, 39–43, 52, 55–55b, 57–57b, 60, 60a (укрытие, п. 6)", () => {
  const r22 = run({ raw: 15, tb: 3, hit: pen(4), pieces: [guardFlakBody()], cover: bags() });
  assert.deepEqual([r22.coverAP, r22.rawAfterCover, r22.dealtTotal, r22.cover.main.wear], [4, 11, 8, 1], "22");
  const r23 = run({ raw: 15, tb: 3, pieces: [guardFlakBody()], cover: bags() });
  assert.deepEqual([r23.dealtTotal, r23.cover.main.wear], [0, 1], "23");
  const r24 = run({ zone: "head", raw: 15, tb: 3, pieces: [piece(4, ["head"])], cover: bags() });
  assert.deepEqual([r24.dealtTotal, r24.cover.main.wear], [8, 0], "24");
  const r25 = run({ raw: 6, cover: bags() });
  assert.deepEqual([r25.stoppedByCover, r25.cover.main.wear], [true, 0], "25");
  const r26 = run({ raw: 12, wearer: { isPC: true }, cover: { ...bags(), heroPosition: true } });
  assert.deepEqual([r26.coverAP, r26.dealtTotal], [10, 2], "26");
  assert.equal(run({ raw: 5, wearer: { isPC: true }, cover: { main: null, gunShield: null, heroPosition: true } }).dealtTotal, 5, "26a");
  const both = { main: { ap: 8, wear: 0, zones: ["body"] }, gunShield: { ap: 4, wear: 0, zones: ["body"] } };
  const r39 = run({ raw: 15, tb: 3, cover: both });
  assert.deepEqual([r39.coverAP, r39.dealtTotal, r39.cover.main.wear, r39.cover.gunShield.wear], [12, 0, 1, 0], "39");
  const r40 = run({ raw: 6, hit: pen(4), cover: bags() });
  assert.deepEqual([r40.rawAfterCover, r40.cover.main.wear], [2, 1], "40");
  let c41 = { main: { ap: 8, wear: 7, zones: ["body"] }, gunShield: { ap: 4, wear: 0, zones: ["body"] }, heroPosition: true };
  const seq = [];
  for (let i = 0; i < 3; i++) {
    const r = run({ raw: 10, wearer: { isPC: true }, cover: c41 });
    seq.push([r.coverAP, r.dealtTotal]);
    c41 = r.cover;
  }
  assert.deepEqual(seq, [[7, 3], [6, 4], [5, 5]], "41: укрытие 7 / 6 / 5");
  assert.deepEqual([c41.main.wear, c41.gunShield.wear], [8, 2], "41: мешки 0, щит 2");
  const c42 = { main: { ap: 8, wear: 8, zones: ["body"] }, gunShield: { ap: 4, wear: 4, zones: ["body"] }, heroPosition: true };
  assert.equal(coverAt({ zone: "body", cover: c42, wearer: { isPC: true }, hit: { penCover: 0 } }).active, false, "42");
  const r43 = run({ raw: 10, cover: bags(12) });
  assert.deepEqual([r43.stoppedByCover, r43.cover.main.wear], [true, 0], "43: гнев не проверяется");
  const r52 = run({ raw: 9, tb: 2, hit: pen(7), pieces: [piece(5, ["body"])], cover: bags(4) });
  assert.deepEqual([r52.coverAP, r52.dealtTotal, r52.cover.main.wear], [0, 7, 1], "52");
  const c55 = { main: { ap: 8, wear: 0, zones: ["body", "rightLeg", "leftLeg"] }, gunShield: { ap: 4, wear: 0, zones: ["head", "body"] } };
  assert.deepEqual(["body", "rightLeg", "head"].map((zone) => coverAt({ zone, cover: c55, hit: { penCover: 0 } }).coverAP), [12, 8, 4], "55");
  assert.equal(coverAt({ zone: "rightArm", cover: c55, hit: { penCover: 0 } }).active, false, "55: рука — укрытия нет");
  const r55a = run({ zone: "head", raw: 6, cover: c55 });
  assert.deepEqual([r55a.rawAfterCover, r55a.cover.gunShield.wear, r55a.cover.main.wear], [2, 1, 0], "55a");
  const r55b = run({ zone: "rightLeg", raw: 10, cover: c55 });
  assert.deepEqual([r55b.rawAfterCover, r55b.cover.main.wear, r55b.cover.gunShield.wear], [2, 1, 0], "55b");
  const r57 = run({ raw: 0, hit: pen(4), cover: bags(4) });
  assert.deepEqual([r57.stoppedByCover, r57.cover.main.wear], [true, 0], "57");
  const r57a = run({ raw: 0, hit: pen(4) });
  assert.deepEqual([r57a.stoppedByCover, r57a.cancelled, r57a.dealtTotal], [false, false, 0], "57a: дальше — гнев (1 урон)");
  assert.equal(run({ raw: 0, cover: bags(4) }).stoppedByCover, true, "57b");
  const voidArmour = (corrosion) => piece(6, ALL, { quality: "best", corrosion });
  const h60 = { penCover: 7, penArmour: 4, penArmourNoViscous: 4 };
  const r60 = run({ raw: 12, tb: 2, hit: h60, pieces: [voidArmour({ body: 2 })], cover: bags() });
  assert.deepEqual([r60.rawAfterCover, r60.dealtTotal, r60.cover.main.wear], [11, 8, 1], "60");
  const r60a = run({ raw: 12, tb: 2, hit: h60, pieces: [voidArmour({})], cover: bags() });
  assert.deepEqual([r60a.dealtTotal, r60a.cover.main.wear], [6, 1], "60a");
});

test("OW-COMBAT-ARMOUR: кейсы 26b–29b, 56–56b, 63–63d, 64f, 65b, 66b, 67d (товарищ, п. 7)", () => {
  const ct = (K = 3) => ({ takeCover: true, K });
  assert.equal(comradeRun({ raw: 12, comrade: ct(), cover: { ...bags(), heroPosition: true } }).comradeHit, true, "26b");
  assert.deepEqual([11, 12].map((raw) => comradeRun({ raw, comrade: ct(), cover: bags() }).comradeHit), [false, true], "27");
  assert.deepEqual([14, 15].map((raw) => comradeRun({ raw, comrade: ct(6), cover: bags() }).comradeHit), [false, true], "28");
  const r29 = comradeRun({ raw: 10, comrade: ct(), cover: bags(), hit: { penCover: 2 } });
  assert.deepEqual([r29.coverAP, r29.comradeHit, r29.cover.main.wear], [6, true, 1], "29");
  const r29a = resolveArmourHit({ raw: 10, comrade: { takeCover: false }, cover: bags() });
  assert.deepEqual([r29a.comradeHit, r29a.cover.main.wear], [true, 0], "29a: ББ не передаётся, износа нет");
  const r29b = comradeRun({ raw: 9, comrade: ct(), cover: bags(), hit: { penCover: 2 } });
  assert.deepEqual([r29b.comradeHit, r29b.cover.main.wear], [false, 1], "29b");
  const b56 = bags(8, ["body"]);
  const r56 = [10, 8, 12].map((raw) => comradeRun({ raw, comrade: ct(), cover: b56, zone: "body" }));
  assert.deepEqual(r56.map((r) => [r.comradeHit, r.cover.main.wear]), [[false, 1], [false, 0], [true, 1]], "56");
  const r56a = comradeRun({ raw: 10, comrade: ct(), cover: b56, hit: { penCover: 0, corrosive: true } });
  assert.deepEqual([r56a.comradeHit, r56a.cover.main.wear, r56a.corrosion], [false, 1, undefined], "56a");
  assert.equal(resolveArmourHit({ raw: 2, comrade: { takeCover: false } }).comradeHit, true, "56b");
  const c63 = { main: { ap: 8, wear: 0, zones: ["body", "rightLeg", "leftLeg"] }, gunShield: { ap: 4, wear: 0, zones: ["head", "body"] } };
  const r63 = [13, 16].map((raw) => comradeRun({ zone: "head", raw, comrade: ct(), cover: c63 }));
  assert.deepEqual(r63.map((r) => [r.comradeHit, r.cover.main.wear, r.cover.gunShield.wear]), [[false, 1, 0], [true, 1, 0]], "63");
  const r63a = comradeRun({ raw: 10, comrade: ct(), cover: c63, hit: { penCover: 2 } });
  assert.deepEqual([r63a.coverAP, r63a.comradeHit, r63a.cover.main.wear], [10, false, 0], "63a");
  const c63b = { main: { ap: 8, wear: 0 }, gunShield: { ap: 4, wear: 0 } };
  const r63b = comradeRun({ raw: 13, comrade: ct(), cover: c63b });
  assert.deepEqual([r63b.comradeHit, r63b.cover.main.wear], [false, 1], "63b: без zones");
  const c63c = { main: { ap: 8, wear: 8 }, gunShield: { ap: 4, wear: 0 } };
  const r63c = comradeRun({ raw: 5, comrade: ct(), cover: c63c });
  assert.deepEqual([r63c.comradeHit, r63c.cover.gunShield.wear], [false, 1], "63c");
  const r63d = resolveArmourHit({ raw: 5, comrade: { takeCover: false }, cover: c63c });
  assert.deepEqual([r63d.comradeHit, r63d.cover.gunShield.wear], [true, 0], "63d");
  const r64f = [19, 20].map((raw) => comradeRun({ raw, comrade: ct(), cover: bags(), hit: { penCover: 0, doubleAP: true } }));
  assert.deepEqual(r64f.map((r) => [r.comradeHit, r.cover.main.wear]), [[false, 1], [true, 1]], "64f");
  const r65b = comradeRun({ raw: 10, comrade: ct(), cover: bags(), hit: { penCover: 0, ignoreCover: true } });
  assert.deepEqual([r65b.comradeHit, r65b.cover.main.wear], [true, 0], "65b");
  const r66b = comradeRun({ raw: 10, comrade: ct(), cover: bags(), hit: { penCover: 0, suppressing: true } });
  assert.deepEqual([r66b.comradeHit, r66b.cover.main.wear], [false, 0], "66b");
  assert.throws(() => comradeRun({ raw: 12, comrade: ct(), wearer: { inFieldPit: true }, cover: bags() }), RangeError, "67d");
});

test("OW-COMBAT-ARMOUR: кейсы 30–32d, 44–49, 54, 59, 61–62c (коррозия, стирание, п. 4)", () => {
  const h = { corrosive: true };
  const r30 = run({ raw: 10, tb: 3, hit: h, pieces: [guardFlakBody()], corrosionRoll: 6 });
  assert.deepEqual([r30.pieces[0].corrosion.body, r30.excess, r30.dealt, r30.dealtTotal], [6, 2, 7, 9], "30");
  const r31 = run({ raw: 10, tb: 3, hit: h, pieces: [guardFlakBody()], corrosionRoll: 3 });
  assert.deepEqual([r31.pieces[0].corrosion.body, r31.zoneAP, r31.excess, r31.dealt], [3, 1, 0, 6], "31");
  const r32 = run({ raw: 10, tb: 3, hit: h, pieces: r31.pieces, corrosionRoll: 2 });
  assert.deepEqual([r32.pieces[0].corrosion.body, r32.zoneAP, r32.excess], [5, 0, 1], "32");
  const w32a = { armourMonger: true, implants: [{ amount: 2, zones: ["body", ...LIMBS] }] };
  assert.equal(ZA("body", [vest()], w32a), 6, "32a: до попадания");
  const r32a = run({ raw: 10, tb: 3, hit: h, pieces: [vest()], wearer: w32a, corrosionRoll: 5 });
  assert.deepEqual([r32a.corrosion.absorbed, r32a.zoneAP, r32a.excess, r32a.dealt, isErased(r32a.pieces[0], "body", w32a)], [4, 1, 0, 6, true], "32a");
  assert.equal(ZA("body", r32a.pieces, w32a), 2, "32a: следующее попадание");
  const hides = piece(1, [...ARMS, "body"], { type: "primitive" });
  const r32b = run({ raw: 10, hit: h, pieces: [hides, vest({ layer: 1 })], corrosionRoll: 4 });
  assert.deepEqual([r32b.zoneAP, r32b.excess, ZA("body", r32b.pieces)], [0, 0, 1], "32b");
  const r32c = run({ raw: 10, hit: h, wearer: { natural: 2 }, corrosionRoll: 5 });
  assert.deepEqual([r32c.zoneAP, r32c.excess, r32c.corrosion.branch, ZA("body", [], { natural: 2 })], [0, 3, "B", 2], "32c / 59");
  const gloves = piece(2, ARMS, { type: "flak", layer: 1 });
  const r32d = run({ raw: 10, hit: h, pieces: [vest(), gloves], corrosionRoll: 3 });
  assert.deepEqual([ZA("body", r32d.pieces), ZA("rightArm", r32d.pieces)], [0, 2], "32d");
  const r44 = run({ raw: 8, hit: h, pieces: [vest()], cover: bags(), corrosionRoll: 5 });
  assert.deepEqual([r44.stoppedByCover, r44.pieces[0].corrosion], [true, undefined], "44");
  const r45 = run({ raw: 10, tb: 3, hit: h, pieces: [vest()], cover: bags(), corrosionRoll: 4 });
  assert.deepEqual([r45.rawAfterCover, r45.excess, r45.dealt, r45.dealtTotal, r45.cover.main.wear], [2, 1, 0, 1, 1], "45");
  const r46 = run({ raw: 10, tb: 10, hit: h, pieces: [guardFlakBody()], corrosionRoll: 6 });
  assert.deepEqual([r46.zoneAP, r46.excess, r46.dealt, r46.dealtTotal], [0, 2, 0, 2], "46");
  const m = { armourMonger: true };
  assert.equal(ZA("body", [vest({ corrosion: { body: 4 } })], { ...m, synthskin: true }, { blast: true }), 2, "47");
  assert.equal(ZA("body", [vest({ corrosion: { body: 3 } })], { ...m, synthskin: true }, { blast: true }), 2, "47a");
  const r48 = run({ raw: 10, hit: { ...h, firstAttackThisRound: true }, pieces: [vest({ quality: "good" })], corrosionRoll: 3 });
  assert.deepEqual([r48.corrosion.absorbed, r48.zoneAP], [3, 0], "48");
  for (const order of [0, 1]) {
    const ps = [vest({ layer: 1 }), piece(3, ["body"], { type: "primitive", layer: 2 })];
    const list = order ? [ps[1], ps[0]] : ps;
    const r49 = run({ raw: 10, hit: h, pieces: list, corrosionRoll: 2 });
    const chain = r49.pieces.find((p) => p.layer === 2);
    assert.deepEqual([chain.corrosion.body, r49.zoneAP, ZA("body", r49.pieces, {}, { blast: true })], [2, 3, 4], `49 (порядок ${order})`);
  }
  const r54a = run({ raw: 10, hit: h, pieces: [vest()], wearer: m, corrosionRoll: 3 });
  assert.deepEqual([r54a.zoneAP, r54a.excess, isErased(r54a.pieces[0], "body", m)], [1, 0, false], "54: c = 3");
  const r54b = run({ raw: 10, hit: h, pieces: [vest()], wearer: m, corrosionRoll: 5 });
  assert.deepEqual([r54b.zoneAP, r54b.excess, isErased(r54b.pieces[0], "body", m)], [0, 1, true], "54: c = 5");
  const v61 = vest({ ap: 0, mods: [{ amount: -1, zones: "all", when: "always" }] });
  assert.equal(isErased(v61, "body"), false, "61: без коррозии не стёрт");
  const r61 = run({ raw: 10, hit: h, pieces: [v61], corrosionRoll: 1 });
  assert.deepEqual([r61.corrosion.branch, r61.excess], ["A", 1], "61: излишек 1, не 2");
  const erasedVest = vest({ corrosion: { body: 3 }, erased: ["body"] });
  assert.equal(ZA("body", [erasedVest], m), 0, "62");
  assert.equal(ZA("body", [vest({ corrosion: {}, erased: [] })], m), 4, "62a");
  let v = vest({ corrosion: { body: 3 } });
  const s1 = ZA("body", [syncErased(v, m)], m);
  v = syncErased(v, {});
  const s2 = ZA("body", [v], {});
  v = syncErased(v, m);
  const s3 = ZA("body", [v], m);
  assert.deepEqual([s1, s2, s3, v.erased], [1, 0, 0, ["body"]], "62b");
  const g62c = guardFlak({ corrosion: { body: 4 }, mods: [{ amount: 1, zones: ["body"], when: "always" }] });
  const s62c = syncErased(g62c, m);
  assert.deepEqual([s62c.erased ?? [], permAP(s62c, "body", m), ZA("body", [s62c], m)], [[], 2, 2], "62c");
});

test("OW-COMBAT-ARMOUR: кейсы 33, 33a, 34, 64–68b (горение, Сабаторум, «Дум-дум», игнор укрытия, подавление, яма, «Вязкая»)", () => {
  assert.deepEqual([burnAP({ machine: 3 }), burnAP({ natural: 2 })], [3, 0], "33");
  const r33a = resolveArmourHit({ zone: "body", raw: 10, tb: 3, hit: { burning: true }, wearer: { machine: 3 }, pieces: [guardFlak()], cover: bags() });
  assert.deepEqual([r33a.route, r33a.burnAP], ["burning", 3], "33a");
  assert.deepEqual([13, 14, 15, 5].map(sabatorumZone), ["leftArm", "leftArm", "body", "head"], "34");
  const dd = { doubleAP: true };
  assert.deepEqual([run({ raw: 10, hit: dd, pieces: [vest()] }).dealtTotal, run({ raw: 10, pieces: [vest()] }).dealtTotal, run({ raw: 8, pieces: [vest()] }).dealtTotal], [4, 7, 5], "64");
  assert.equal(run({ raw: 20, hit: dd, pieces: [vest()], wearer: { natural: 2 } }).dealtTotal, 10, "64a: 5 × 2 = 10");
  assert.equal(run({ raw: 10, hit: { ...dd, ...pen(2) }, pieces: [vest()] }).dealtTotal, 6, "64b");
  const r64c1 = run({ raw: 15, tb: 3, hit: dd, pieces: [vest()], cover: bags() });
  assert.deepEqual([r64c1.coverAP, r64c1.stoppedByCover, r64c1.cover.main.wear], [16, true, 0], "64c: 15");
  const r64c2 = run({ raw: 18, tb: 3, hit: dd, pieces: [vest()], cover: bags() });
  assert.deepEqual([r64c2.rawAfterCover, r64c2.dealtTotal, r64c2.cover.main.wear], [2, 0, 1], "64c: 18");
  const r64d = run({ raw: 13, hit: { ...dd, penCover: 4 }, cover: bags() });
  assert.deepEqual([r64d.coverAP, r64d.rawAfterCover, r64d.cover.main.wear], [12, 1, 1], "64d");
  const r64e3 = run({ raw: 10, tb: 3, hit: { ...dd, corrosive: true }, pieces: [guardFlakBody()], corrosionRoll: 3 });
  const r64e6 = run({ raw: 10, tb: 3, hit: { ...dd, corrosive: true }, pieces: [guardFlakBody()], corrosionRoll: 6 });
  assert.deepEqual([r64e3.dealtTotal, r64e6.excess, r64e6.dealtTotal], [5, 2, 9], "64e");
  const r65 = run({ raw: 10, hit: { spray: true, ignoreCover: true }, cover: bags() });
  assert.deepEqual([r65.dealtTotal, r65.cover.main.wear], [10, 0], "65");
  const r65a = run({ raw: 6, hit: { ignoreCover: true }, cover: bags() });
  assert.deepEqual([r65a.dealtTotal, r65a.stoppedByCover, r65a.cancelled, r65a.cover.main.wear], [6, false, false, 0], "65a");
  const r65c = run({ raw: 0, tb: 2, hit: { ignoreCover: true }, cover: bags() });
  assert.deepEqual([r65c.stoppedByCover, r65c.cancelled, r65c.dealtTotal, r65c.cover.main.wear], [false, false, 0, 0], "65c");
  assert.equal(run({ raw: 6, tb: 2, hit: { ignoreCover: true }, cover: bags() }).dealtTotal, 4, "65d");
  const r66 = run({ raw: 9, hit: { suppressing: true }, cover: bags() });
  assert.deepEqual([r66.rawAfterCover, r66.cover.main.wear], [1, 0], "66");
  const r66a = run({ raw: 10, tb: 3, hit: { suppressing: true, corrosive: true }, pieces: [guardFlakBody()], corrosionRoll: 6 });
  assert.deepEqual([r66a.pieces[0].corrosion, r66a.excess, r66a.dealtTotal], [undefined, 0, 3], "66a");
  const pit = { inFieldPit: true };
  const r67 = run({ raw: 20, hit: { corrosive: true }, wearer: pit, pieces: [vest()] });
  assert.deepEqual([r67.cancelled, r67.stoppedByCover, r67.dealtTotal, r67.pieces[0].corrosion], [true, false, 0, undefined], "67");
  assert.deepEqual([run({ raw: 4, cover: bags(4) }).stoppedByCover, run({ raw: 4, cover: bags(4) }).cancelled], [true, false], "67-flag: остановка укрытием (raw ≤ ОБ укрытия) — stoppedByCover true, cancelled false");
  assert.deepEqual([run({ raw: 20, tb: 3, pieces: [vest()] }).stoppedByCover, run({ raw: 20, tb: 3, pieces: [vest()] }).cancelled], [false, false], "67-flag: дошло до шагов 3–4 — оба false (в т.ч. dealtTotal = 0)");
  assert.deepEqual([run({ raw: 0, tb: 3, pieces: [vest()] }).stoppedByCover, run({ raw: 0, tb: 3, pieces: [vest()] }).cancelled, run({ raw: 0, tb: 3, pieces: [vest()] }).dealtTotal], [false, false, 0], "67-flag: dealtTotal = 0 после вычетов — оба false");
  assert.equal(run({ zone: "head", raw: 20, tb: 3, wearer: pit, pieces: [piece(2, ["head"], { type: "flak" })] }).dealtTotal, 15, "67a");
  assert.equal(run({ raw: 12, tb: 3, hit: { blast: true }, wearer: pit, pieces: [vest()] }).dealtTotal, 5, "67b");
  assert.equal(run({ zone: "rightLeg", raw: 9, tb: 3, hit: { spray: true, ignoreCover: true }, wearer: pit }).dealtTotal, 6, "67c");
  const visc = piece(3, ["body"], { viscous: true });
  const h68 = { penCover: 4, penArmour: 2, penArmourNoViscous: 4, corrosive: true };
  const r68 = run({ raw: 10, hit: h68, pieces: [visc], wearer: { machine: 4 }, corrosionRoll: 3 });
  assert.deepEqual([r68.zoneAP, r68.penA, r68.dealtTotal], [4, 4, 10], "68");
  const r68a = run({ raw: 10, hit: h68, pieces: [visc], wearer: { machine: 4 }, corrosionRoll: 2 });
  assert.deepEqual([r68a.zoneAP, r68a.penA, r68a.dealtTotal], [5, 2, 7], "68a");
  const r68b = run({ raw: 4, hit: h68, pieces: [visc], wearer: { machine: 4 }, cover: bags(), corrosionRoll: 3 });
  assert.deepEqual([r68b.stoppedByCover, r68b.cancelled, r68b.pieces[0].corrosion, r68b.cover.main.wear], [true, false, undefined, 0], "68b");
});

test("OW-COMBAT-ARMOUR: кейсы 69–69k (варп-оружие, п. 5)", () => {
  const w = { warp: true };
  const breast = piece(4, ["body"], { type: "carapace" });
  const r69 = run({ raw: 12, tb: 4, hit: w, wearer: { machine: 4 }, pieces: [breast], cover: bags() });
  assert.deepEqual([r69.coverAP, r69.zoneAP, r69.dealtTotal, r69.cover.main.wear], [0, 0, 8, 0], "69");
  assert.equal(run({ raw: 12, tb: 4, hit: w, wearer: { machine: 4 }, pieces: [{ ...breast, warded: true }], cover: bags() }).dealtTotal, 4, "69a");
  const wc = { warp: true, corrosive: true, ...pen(4) };
  const r69b = run({ raw: 10, tb: 3, hit: wc, pieces: [guardFlakBody()], corrosionRoll: 3 });
  assert.deepEqual([r69b.dealtTotal, r69b.excess, r69b.pieces[0].corrosion], [7, 0, undefined], "69b");
  const wardedErased = guardFlakBody({ warded: true, corrosion: { body: 4 } });
  const r69i = run({ raw: 10, tb: 4, hit: wc, wearer: { machine: 4 }, pieces: [wardedErased], corrosionRoll: 3 });
  assert.deepEqual([r69i.corrosion.branch, r69i.excess, r69i.dealtTotal, r69i.pieces[0].corrosion.body], ["B", 3, 9, 4], "69i");
  const r69j = run({ raw: 10, tb: 4, hit: wc, wearer: { machine: 4 }, corrosionRoll: 3 });
  assert.deepEqual([r69j.corrosion.branch, r69j.excess, r69j.dealtTotal], [null, 0, 6], "69j");
  const r69k1 = run({ raw: 10, tb: 4, hit: wc, pieces: [wardedErased, vest({ layer: 1 })], corrosionRoll: 3 });
  assert.deepEqual([r69k1.excess, r69k1.dealtTotal, r69k1.pieces[1].corrosion], [3, 9, undefined], "69k: со стёртым warded");
  const r69k2 = run({ raw: 10, tb: 4, hit: wc, pieces: [vest()], corrosionRoll: 3 });
  assert.deepEqual([r69k2.excess, r69k2.dealtTotal], [0, 6], "69k: только исключённый");
  assert.equal(run({ raw: 9, tb: 3, hit: w, wearer: { inFieldPit: true } }).cancelled, true, "69c");
  const r69d1 = comradeRun({ raw: 9, comrade: { takeCover: true, K: 3 }, cover: bags(), hit: { penCover: 0, warp: true } });
  const r69d2 = comradeRun({ raw: 9, comrade: { takeCover: true, K: 3 }, cover: bags(8, undefined, { warded: true }), hit: { penCover: 0, warp: true } });
  assert.deepEqual([r69d1.comradeHit, r69d1.cover.main.wear, r69d2.comradeHit, r69d2.cover.main.wear], [true, 0, false, 1], "69d");
  const c69e = { main: { ap: 8, wear: 0, zones: ["body"] }, gunShield: { ap: 4, wear: 0, zones: ["body"], warded: true } };
  const r69e = run({ raw: 11, tb: 3, hit: w, cover: c69e });
  assert.deepEqual([r69e.dealtTotal, r69e.cover.gunShield.wear, r69e.cover.main.wear], [4, 1, 0], "69e");
  const r69f = run({ raw: 8, tb: 3, hit: { warp: true, penCover: 4, penArmour: 2, penArmourNoViscous: 4 },
    pieces: [guardFlakBody({ warded: true }), piece(3, ["body"], { viscous: true, layer: 1 })] });
  assert.deepEqual([r69f.penA, r69f.dealtTotal], [4, 5], "69f");
  assert.equal(run({ raw: 6, tb: 2, hit: { warp: true, ranged: true, primitive: true }, wearer: { deflectShot: true, wsBonus: 3, readyMeleeWeapon: true } }).dealtTotal, 4, "69g");
  const r69h = run({ raw: 9, tb: 3, hit: w, pieces: [guardFlakBody({ warded: true })], cover: bags() });
  assert.deepEqual([r69h.dealtTotal, r69h.cover.main.wear], [2, 0], "69h");
  assert.equal(warpFilter({ wearer: { machine: 4 } }).excludedOnZone("head"), true, "«Машина» — исключённый источник ОБ (ревью Q-137)");
});

test("OW-COMBAT-ARMOUR: кейсы 36, 68c, 68d (ошибки данных)", () => {
  assert.throws(() => ZA("body", [piece(-1, ["body"])]), RangeError, "ОБ −1");
  assert.throws(() => ZA("tail", [vest()]), RangeError, "зона «хвост»");
  assert.throws(() => ZA("body", [], { shields: [{ ap: 2, arm: "body" }] }), RangeError, "щит на body");
  assert.throws(() => ZA("body", [vest(), vest()]), RangeError, "одинаковый layer");
  assert.throws(() => run({ raw: 10, cover: { main: { ap: 8, wear: 0 }, gunShield: null } }), RangeError, "main без zones на общем маршруте");
  assert.throws(() => resolveArmourHit({ raw: 10, tb: 0, hit: pen(0) }), RangeError, "zone не задана");
  assert.throws(() => comradeRun({ zone: "tail", raw: 10, comrade: { takeCover: true, K: 3 } }), RangeError, "товарищ с зоной «хвост»");
  assert.throws(() => comradeRun({ raw: 10, comrade: { takeCover: true, K: 4 } }), RangeError, "K = 4");
  assert.throws(() => run({ raw: 10, cover: { main: null, gunShield: { ap: 3, wear: 0, zones: ["body"] } } }), RangeError, "gunShield.ap ≠ 4");
  assert.throws(() => ZA("body", [piece({ body: 3, head: 2 }, ["body"])]), RangeError, "ap вне zones");
  assert.throws(() => ZA("body", [vest({ erased: ["head"] })]), RangeError, "erased вне zones");
  assert.throws(() => ZA("body", [vest({ corrosion: { body: -1 } })]), RangeError, "corrosion < 0");
  assert.throws(() => resolveArmourHit({ zone: "body", raw: 10, tb: 0, hit: { penCover: 4, penArmour: 2 }, pieces: [piece(3, ["body"], { viscous: true })] }), RangeError, "68c");
  assert.throws(() => resolveArmourHit({ zone: "body", raw: 10, tb: 0, hit: { penArmour: 4, penArmourNoViscous: 4 } }), RangeError, "68d: нет penCover");
  assert.throws(() => resolveArmourHit({ zone: "body", raw: 10, tb: 0, hit: { penCover: 4, penArmourNoViscous: 4 } }), RangeError, "68d: нет penArmour");
  assert.throws(() => resolveArmourHit({ raw: 10, comrade: { takeCover: true, K: 3 }, cover: bags() }), RangeError, "68d: товарищ без penCover");
  assert.throws(() => run({ raw: 10, hit: { corrosive: true }, pieces: [vest()] }), RangeError, "коррозия без броска к10");
  assert.throws(() => run({ raw: 10.5 }), RangeError, "нецелый raw");
});

test("OW-COMBAT-ARMOUR: кейсы 69l, 69m (ревью Q-141, D-125 «а»); Q-142: coverAt без penCover, неизменяемость входа", () => {
  const wc = { warp: true, corrosive: true, ...pen(4) };
  // 69l: гвардеец БВ 3 без доспехов и прочей брони, в правой руке неосвящённый щит ОБ 2; c = 3
  const shWearer = { shields: [{ ap: 2, arm: "rightArm" }] };
  const r69l1 = run({ raw: 10, tb: 3, hit: wc, wearer: shWearer, corrosionRoll: 3 });
  assert.deepEqual([r69l1.corrosion.branch, r69l1.excess, r69l1.dealtTotal], [null, 0, 7], "69l: торс — щит исключён → п. 5.3, коррозии нет");
  const r69l2 = run({ zone: "leftLeg", raw: 10, tb: 3, hit: wc, wearer: shWearer, corrosionRoll: 3 });
  assert.deepEqual([r69l2.corrosion.branch, r69l2.excess, r69l2.dealtTotal], ["B", 3, 10], "69l: нога — щит её не закрывает, источников нет → ветка B, excess 3");
  const r69l3 = run({ raw: 10, tb: 3, hit: wc, wearer: { implants: [{ amount: 2, zones: ["body"] }] }, corrosionRoll: 3 });
  assert.deepEqual([r69l3.corrosion.branch, r69l3.excess, r69l3.dealtTotal], [null, 0, 7], "69l: вместо щита неосвящённая подкожная броня +2 на торсе → 7");
  // 69m: сервитор БВ 4, «Машина» 4 освящена (machineWarded), доспехов и укрытия нет; c = 6
  const r69m1 = run({ raw: 10, tb: 4, hit: wc, wearer: { machine: 4, machineWarded: true }, corrosionRoll: 6 });
  assert.deepEqual([r69m1.corrosion.branch, r69m1.zoneAP, r69m1.excess, r69m1.dealtTotal], ["B", 0, 2, 8], "69m: машина участвует, covering пуст → ветка B, Z = 4");
  const r69m2 = run({ raw: 10, tb: 4, hit: wc, wearer: { machine: 4, machineWarded: true }, pieces: [vest()], corrosionRoll: 6 });
  assert.deepEqual([r69m2.corrosion.branch, r69m2.excess, r69m2.dealtTotal, r69m2.pieces[0].corrosion],
    ["B", 2, 8, undefined], "69m: жилет исключён, машина участвует → то же 8 (не 6); счётчики жилета не меняются");
  // Q-142 №1: автономный coverAt без hit.penCover → RangeError (как в resolveArmourHit, D-054, кейс 68d)
  assert.throws(() => coverAt({ zone: "body", cover: bags() }), RangeError, "coverAt без penCover");
  // Q-142 №2: вход resolveArmourHit не изменяется (коррозийное попадание с износом укрытия)
  const input = {
    zone: "body", raw: 15, tb: 3,
    hit: { corrosive: true, penCover: 2, penArmour: 2, penArmourNoViscous: 2 },
    pieces: [guardFlakBody()], wearer: {}, cover: bags(), corrosionRoll: 3,
  };
  const snapshot = JSON.stringify({ pieces: input.pieces, cover: input.cover });
  const rIm = resolveArmourHit(input);
  assert.deepEqual([rIm.corrosion.branch, rIm.pieces[0].corrosion.body, rIm.cover.main.wear], ["A", 3, 1],
    "неизменяемость: коррозия ветки A и износ укрытия состоялись в результате");
  assert.equal(JSON.stringify({ pieces: input.pieces, cover: input.cover }), snapshot, "неизменяемость: вход не изменён");
});

// B-064 C-067 (D-146): формы входа — null/массив/строка вместо записи/массива — RangeError; отсутствие — прежнее поведение
test("B-064 C-067: permAP/isErased/syncErased — piece и piece.mods/corrosion/erased: null и чужие формы — RangeError", () => {
  const piece = () => ({ zones: ["body"], ap: 4, corrosion: {}, erased: [], mods: [] });
  for (const bad of [null, [], "flak", 7]) {
    assert.throws(() => permAP(bad, "body"), RangeError, `piece ${String(bad)} — RangeError`);
    assert.throws(() => isErased(bad, "body"), RangeError, `isErased piece ${String(bad)} — RangeError`);
    assert.throws(() => syncErased(bad), RangeError, `syncErased piece ${String(bad)} — RangeError`);
  }
  assert.throws(() => permAP({ ...piece(), mods: null }, "body"), RangeError, "piece.mods null — RangeError");
  assert.throws(() => permAP({ ...piece(), corrosion: null }, "body"), RangeError, "piece.corrosion null — RangeError");
  assert.throws(() => isErased({ ...piece(), erased: null }, "body"), RangeError, "piece.erased null — RangeError");
  assert.throws(() => permAP(piece(), "body", null), RangeError, "wearer null — RangeError");
  assert.equal(permAP(piece(), "body"), 4, "отсутствие wearer/mods-пустые — прежнее поведение");
  assert.equal(isErased(piece(), "body"), false, "isErased без коррозии — прежнее поведение");
});

test("B-064 C-067: burnAP/zoneArmour/resolveArmourHit/warpFilter — wearer/hit/pieces: null и чужие формы — RangeError", () => {
  assert.throws(() => burnAP(null), RangeError, "burnAP wearer null — RangeError");
  assert.throws(() => burnAP({ machine: null }), RangeError, "machine null — RangeError");
  assert.equal(burnAP(), 0, "burnAP без wearer — прежнее поведение");
  assert.throws(() => zoneArmour({ zone: "body", pieces: [], wearer: {}, hit: null }), RangeError, "hit null — RangeError");
  assert.throws(() => resolveArmourHit({ zone: "body", raw: 3, tb: 0, hit: null, pieces: [], wearer: {} }), RangeError, "resolveArmourHit hit null — RangeError");
  assert.throws(() => warpFilter({ pieces: null }), RangeError, "warpFilter pieces null — RangeError");
  assert.throws(() => warpFilter({ pieces: [], wearer: null }), RangeError, "warpFilter wearer null — RangeError");
  assert.equal(warpFilter({}).pieces.length, 0, "warpFilter без pieces — прежнее поведение");
  // checkWearer: implants/shields/natural/machine null — RangeError (через zoneArmour)
  assert.throws(() => zoneArmour({ zone: "body", pieces: [], wearer: { implants: null } }), RangeError, "wearer.implants null — RangeError");
  assert.throws(() => zoneArmour({ zone: "body", pieces: [], wearer: { shields: "x" } }), RangeError, "wearer.shields строка — RangeError");
  assert.throws(() => zoneArmour({ zone: "body", pieces: [], wearer: { natural: null } }), RangeError, "wearer.natural null — RangeError");
});
