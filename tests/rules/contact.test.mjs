/**
 * Тест-кейсы карточки OW-COMBAT-CONTACT (контакт с товарищем: радиус, следование «след в след»,
 * разрыв и восстановление, приказы и защита). Ожидания — из таблицы «Тест-кейсы» карточки дословно.
 * Фикстуры: персонаж и один товарищ, `rangeMods = []`, преграды нет, `gmControlled = false`,
 * бюджет товарища нетронут. Радиусы источников: фронтир 15 [Ц12], ведомый на вылете 500 [Ц13].
 * Бюджет товарища — вход `validateTurn` (OW-COMBAT-ACTIONS); контакт — предикат без состояния.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contactRange, inContact, orderContact, directTarget, followMove, autoFollow, countInContact,
  isMoveOrder, MOVE_ORDER_IDS, FOLLOW_END_RANGE,
} from "../../system/module/data/contact.mjs";
import { validateTurn } from "../../system/module/data/actions.mjs";
import { resolveDouble, blastComrades } from "../../system/module/data/doubles-comrade.mjs";

/* ───────────── фикстуры ───────────── */

const frontier = [{ source: "frontier", range: 15 }];
const wingman = [{ source: "wingman", range: 500 }];
const free = { actions: [] }; // бюджет товарища нетронут
const rng0 = () => 0;

/* ───────────── п. 1 предикат `inContact` (кейсы 1–6, 22, 25, 26) ───────────── */

test("OW-COMBAT-CONTACT #1–2: дистанция 5 м — в контакте; 5,5 м — нет ([Ц1] включительно)", () => {
  assert.deepEqual(inContact({ distance: 5 }), true, "1: ровно 5 м — в контакте");
  assert.deepEqual(inContact({ distance: 5.5 }), false, "2: 5,5 м — вне контакта");
  assert.deepEqual(inContact({ distance: 0 }), true, "1: 0 м — в контакте");
});

test("OW-COMBAT-CONTACT #3: твёрдая преграда (персонаж в бункере, товарищ снаружи, 3 м) — не в контакте [Ц1]", () => {
  assert.deepEqual(inContact({ distance: 3, solidBarrier: true }), false, "3: преграда разрывает контакт");
  assert.deepEqual(inContact({ distance: 3, solidBarrier: false }), true, "3: без преграды — в контакте");
});

test("OW-COMBAT-CONTACT #4: фронтир — радиус 15: 12 и 15 м в контакте, 16 м нет [Ц12]", () => {
  assert.deepEqual(inContact({ distance: 12, rangeMods: frontier }), true, "4: 12 м");
  assert.deepEqual(inContact({ distance: 15, rangeMods: frontier }), true, "4: ровно 15 м — включительно");
  assert.deepEqual(inContact({ distance: 16, rangeMods: frontier }), false, "4: 16 м — нет");
  assert.deepEqual(contactRange(frontier), 15, "4: радиус фронтира");
});

test("OW-COMBAT-CONTACT #5: ведомый на боевом вылете — 450 м в контакте [Ц13]; без вылета — нет", () => {
  assert.deepEqual(inContact({ distance: 450, rangeMods: wingman }), true, "5: 450 м ≤ 500");
  assert.deepEqual(inContact({ distance: 450 }), false, "5: без источника — базовые 5 м");
  assert.deepEqual(contactRange(wingman), 500, "5: радиус ведомого");
});

test("OW-COMBAT-CONTACT #6: радиусы 15 и 500 одновременно, 200 м — в контакте (наибольший, не сумма)", () => {
  assert.deepEqual(contactRange([...frontier, ...wingman]), 500, "6: наибольший радиус");
  assert.deepEqual(inContact({ distance: 200, rangeMods: [...frontier, ...wingman] }), true, "6: 200 м ≤ 500");
  assert.deepEqual(inContact({ distance: 520, rangeMods: [...frontier, ...wingman] }), false, "6: 520 м — нет");
});

test("OW-COMBAT-CONTACT #26: distance −1 / NaN — RangeError (п. 0: число ≥ 0)", () => {
  assert.throws(() => inContact({ distance: -1 }), RangeError, "26: −1");
  assert.throws(() => inContact({ distance: Number.NaN }), RangeError, "26: NaN");
  assert.throws(() => inContact({}), RangeError, "26: без distance");
  assert.throws(() => inContact({ distance: 3, solidBarrier: "нет" }), RangeError, "26: solidBarrier не boolean");
});

test("OW-COMBAT-CONTACT #22: «Герой» — два товарища в 4 м и 6 м → 1 (countInContact)", () => {
  assert.deepEqual(countInContact([{ distance: 4 }, { distance: 6 }]), 1, "22: в контакте один");
  assert.deepEqual(countInContact([{ distance: 4 }, { distance: 4, solidBarrier: true }]), 1, "22: преграда исключает второго");
  assert.deepEqual(countInContact([{ distance: 4, rangeMods: frontier }, { distance: 12, rangeMods: frontier }]), 2, "22: радиусы считаются по каждому");
  assert.throws(() => countInContact("пара"), RangeError, "22: не массив");
});

test("OW-COMBAT-CONTACT #25: товарищ психосилы («Брат по оружию») в 4 м — в контакте по общим правилам [Ц16]", () => {
  assert.deepEqual(inContact({ distance: 4 }), true, "25: без особых правил");
});

test("OW-COMBAT-CONTACT: contactRange валидация (п. 0)", () => {
  assert.throws(() => contactRange("frontier"), RangeError, "rangeMods не массив");
  assert.throws(() => contactRange([{ range: 15 }]), RangeError, "источник без source");
  assert.throws(() => contactRange([{ source: "frontier" }]), RangeError, "источник без range");
  assert.throws(() => contactRange([{ source: "x", range: 3 }]), RangeError, "радиус источника < 5");
  assert.deepEqual(contactRange(), 5, "без источников — базовые 5 м");
  assert.deepEqual(FOLLOW_END_RANGE, 5, "предел следования — буквально 5 м");
});

/* ───────────── п. 3 следование «след в след» (кейсы 7–12, 10a, 10b) ───────────── */

test("OW-COMBAT-CONTACT #7: персонаж «Движение» 8 м, товарищ в 3 м следует — частичное, конец в 4 м; остаток бюджета — 1 частичное [Ц2]", () => {
  const r = followMove({ moveId: "move", distance: 3, endDistance: 4, comrade: { turn: free } });
  assert.deepEqual(r.ok, true, "7: следование допустимо");
  assert.deepEqual(r.action, { id: "followMove", type: "half" }, "7: частичное действие followMove");
  assert.deepEqual(validateTurn({ actions: [r.action] }).ok, true, "7: остаток бюджета — ещё одно частичное");
});

test("OW-COMBAT-CONTACT #8: «Бег» персонажа на 30 м — здоровый товарищ следует за частичное (то же перемещение) [Ц2]", () => {
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "healthy", turn: free } }),
    { ok: true, action: { id: "followMove", type: "half" } }, "8: расстояние персонажа не важно; здоровый за «Бегом» следует");
});

test("OW-COMBAT-CONTACT #8a: раненый товарищ за «Бегом» не следует — COMRADE_WOUNDED; без state — RangeError (D-129 «б»)", () => {
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "wounded", turn: free } }),
    { ok: false, code: "COMRADE_WOUNDED" }, "8a: раненый отстаёт");
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "heavilyWounded", turn: free } }),
    { ok: false, code: "COMRADE_WOUNDED" }, "8a: тяжело раненый тоже");
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "lightlyWounded", turn: free } }).ok, true,
    "8a: огрин/преторианец lightlyWounded — без ограничений (п. 7 запрет — wounded/heavilyWounded)");
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "lightlyWounded", turn: free } }).ok, true,
    "8a: легко раненый следует");
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "healthy", turn: free } }).ok, true,
    "8a: здоровый следует");
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 5, comrade: { turn: free } }).ok, true,
    "8a: обычное перемещение — state не нужен");
  assert.throws(() => followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { turn: free } }), RangeError,
    "8a: state обязателен при run (Q-190 B5 — пропуск данных не обходит запрет)");
  assert.throws(() => followMove({ moveId: "", distance: 3, endDistance: 5, comrade: { state: "healthy", turn: free } }), RangeError,
    "8a: moveId обязателен (D-129 «б»)");
});

test("OW-COMBAT-CONTACT #9: конец следования в 6 м — FOLLOW_END_OUT_OF_RANGE; буквально 5 м даже при радиусе 15 (Q-161)", () => {
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 6, comrade: { turn: free } }),
    { ok: false, code: "FOLLOW_END_OUT_OF_RANGE" }, "9: 6 м > 5 м");
  assert.deepEqual(followMove({ moveId: "move", distance: 12, endDistance: 6, rangeMods: frontier, comrade: { turn: free } }),
    { ok: false, code: "FOLLOW_END_OUT_OF_RANGE" }, "9: 12 м в контакте (15), но конец — только 5 м");
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 5, comrade: { turn: free } }).ok, true, "9: ровно 5 м — ок");
});

test("OW-COMBAT-CONTACT #10: полное «Движение» 6 м — одно следование, одно частичное действие [Ц2]", () => {
  const r = followMove({ moveId: "move", distance: 2, endDistance: 2, comrade: { turn: free } });
  assert.deepEqual(r, { ok: true, action: { id: "followMove", type: "half" } }, "10: частичное, не полное");
});

test("OW-COMBAT-CONTACT #10a: два частичных «Движения» персонажа — SAME_HALF, ход недопустим (ACTIONS п. 3)", () => {
  const res = validateTurn({ actions: [{ id: "move", type: "half" }, { id: "move", type: "half" }] });
  assert.deepEqual(res.ok, false, "10a: ход персонажа недопустим");
  assert.deepEqual(res.errors.some((e) => e.code === "SAME_HALF"), true, "10a: два одинаковых частичных");
});

test("OW-COMBAT-CONTACT #10b: второе followMove в ходу — SAME_HALF (Q-100); грант «Партизанской войны» не переносится; вместо него — приказ «Движение»", () => {
  const spent = { actions: [{ id: "followMove" }] };
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 4, comrade: { turn: spent } }),
    { ok: false, code: "SAME_HALF" }, "10b: второе followMove — SAME_HALF");
  // грант вне бюджета ПЕРСОНАЖА в бюджет товарища не переносится: в turn товарища его нет —
  // проверка бюджета товарища отдаёт SAME_HALF и при «внебюджетном» перемещении персонажа
  const withGrant = { actions: spent.actions, grants: [{ kind: "extraAction", source: "partizanWar", id: "partizan", type: "half", subtypes: ["move"], outsideBudget: true }] };
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 4, comrade: { turn: withGrant } }),
    { ok: false, code: "SAME_HALF" }, "10b: грант персонажа не спасает");
  // вместо второго следования — приказ «Движение»: другой id частичного — бюджет позволяет
  assert.deepEqual(validateTurn({ actions: [...spent.actions, { id: "move", type: "half" }] }).ok, true,
    "10b: followMove + move — разные частичные");
  // а если приказ «Движение» уже потрачен — бюджета нет
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 4, comrade: { turn: { actions: [...spent.actions, { id: "move", type: "half" }] } } }),
    { ok: false, code: "COMRADE_NO_ACTIONS" }, "10b: два частичных потрачены — COMRADE_NO_ACTIONS");
});

test("OW-COMBAT-CONTACT #11: товарищ уже потратил полное действие — COMRADE_NO_ACTIONS; ушёл дальше 5 м — контакт разорван", () => {
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 3, comrade: { turn: { actions: [{ id: "move", type: "full" }] } } }),
    { ok: false, code: "COMRADE_NO_ACTIONS" }, "11: полное + частичное не сочетаются");
  assert.deepEqual(inContact({ distance: 7 }), false, "11: разрыв контакта — предикат");
});

test("OW-COMBAT-CONTACT #12: товарищ в 7 м (вне контакта), «следует» — NOT_IN_CONTACT [Ц5]", () => {
  assert.deepEqual(followMove({ moveId: "move", distance: 7, endDistance: 5, comrade: { turn: free } }),
    { ok: false, code: "NOT_IN_CONTACT" }, "12: следование только в контакте");
});

test("OW-COMBAT-CONTACT: followMove валидация входов (п. 0)", () => {
  assert.throws(() => followMove({ moveId: "move", distance: 3, endDistance: -1, comrade: { turn: free } }), RangeError, "endDistance −1");
  assert.throws(() => followMove({ moveId: "move", distance: 3, endDistance: Number.NaN, comrade: { turn: free } }), RangeError, "endDistance NaN");
  assert.throws(() => followMove({ moveId: "move", distance: 3, endDistance: 3, comrade: { turn: { actions: "нет" } } }), RangeError, "turn.actions не массив");
  assert.throws(() => followMove({ moveId: "move", distance: 3, endDistance: 3, comrade: "он" }), RangeError, "comrade не объект");
  assert.throws(() => followMove({ moveId: "move", distance: 3, endDistance: 3, gmControlled: "нет", comrade: { turn: free } }), RangeError, "gmControlled не boolean");
});

/* ───────────── п. 2 приказы, видпередатчик, защита (кейсы 10c, 13–21) ───────────── */

test("OW-COMBAT-CONTACT #10c: не-дубль 23 (ДБ 35) не переходит в товарища в контакте (общее правило); дубль 33 — переходит; «Телохранитель» — владелец", () => {
  assert.deepEqual(inContact({ distance: 3 }), true, "10c: CONTACT поставляет inContact");
  const no = resolveDouble({ roll: 23, target: 35, comrades: [{ inContact: true, reachable: true, protected: false }], rng: rng0 });
  assert.deepEqual([no.comradeHits, no.characterHits], [0, 1], "10c: без дубля — попадание остаётся в персонаже");
  const dbl = resolveDouble({ roll: 33, target: 35, comrades: [{ inContact: true, reachable: true, protected: false }], rng: rng0 });
  assert.deepEqual([dbl.comradeHits, dbl.characterHits], [1, 0], "10c: дубль переносит попадание в товарища [Ц10]");
});

test("OW-COMBAT-CONTACT #13: в контакте приказ «Бег» к укрытию в 20 м — допустимо (полное), конец 20 м — контакт разорван (D-109 «а», [Ц7])", () => {
  assert.deepEqual(isMoveOrder("run"), true, "13: «Бег» — действие передвижения по приказу");
  assert.deepEqual(orderContact({ inContact: true, requiresContact: false }), { ok: true }, "13: оговорка — без требования контакта");
  assert.deepEqual(validateTurn({ actions: [{ id: "run" }] }).ok, true, "13: полное действие товарища");
  assert.deepEqual(inContact({ distance: 20 }), false, "13: конец дальше range — разорван (п. 1)");
});

test("OW-COMBAT-CONTACT #14: вне контакта (9 м) приказ «Движение», конец в 4 м — допустимо, сразу в контакте [Ц5], D-109 «б»", () => {
  assert.deepEqual(isMoveOrder("move"), true, "14: «Движение» — передвижение по приказу");
  assert.deepEqual(orderContact({ inContact: false, requiresContact: false }), { ok: true }, "14: передвижение — исключение из [Ц6]");
  assert.deepEqual(inContact({ distance: 4 }), true, "14: восстановление контакта без действия и теста");
  assert.deepEqual(followMove({ moveId: "move", distance: 4, endDistance: 5, comrade: { turn: free } }).ok, true,
    "14: следующее передвижение можно сопровождать");
});

test("OW-COMBAT-CONTACT #15: вне контакта обычный приказ без оговорки — NOT_IN_CONTACT [Ц6]", () => {
  assert.deepEqual(orderContact({ inContact: false }), { ok: false, code: "NOT_IN_CONTACT" }, "15");
  assert.deepEqual(orderContact({ inContact: true }), { ok: true }, "15: в контакте — ок");
});

test("OW-COMBAT-CONTACT #16: видпередатчик — отдача «Огонь!» вне контакта возможна, выгода не действует до возврата [Ц15], D-114 «д», D-112 «б»", () => {
  const r = orderContact({ inContact: inContact({ distance: 9 }), deliverOutOfContact: true });
  assert.deepEqual(r, { ok: true, outOfContact: true }, "16: приказ донесён (оба снаряжены, ведущий разрешил)");
  // исполнитель вне контакта в момент теста: грант fireOrder (+5) не применим — ДБ 35 + 10 = 45
  const executorInContact = (d) => inContact({ distance: d });
  assert.deepEqual(35 + 10 + (executorInContact(9) ? 5 : 0), 45, "16: вне контакта — 45");
  assert.deepEqual(35 + 10 + (executorInContact(5) ? 5 : 0), 50, "16: вернулся в контакт в срок — 50");
});

test("OW-COMBAT-CONTACT #17–18: в контакте прямой выбор цели запрещён (COMRADE_PROTECTED); вне — по общим правилам [Ц10][Ц11]", () => {
  assert.deepEqual(directTarget({ inContact: true }), { canTargetDirectly: false, code: "COMRADE_PROTECTED" }, "17");
  assert.deepEqual(directTarget({ inContact: false }), { canTargetDirectly: true }, "18");
  assert.throws(() => directTarget({}), RangeError, "18: inContact обязателен (boolean)");
});

test("OW-COMBAT-CONTACT #19: взрыв по площади задевает товарища в контакте (задетые — независимо от дубля) [Ц10]", () => {
  assert.deepEqual(blastComrades({ comrades: [{ inContact: true, reachable: true, protected: false }] }),
    { hitIndexes: [0], protectedIndexes: [], redirectedHits: 0 }, "19: площадное задевание возможно");
});

test("OW-COMBAT-CONTACT #20: вне контакта приказ «Отступление» — допустимо, Мастер не перехватывает (D-109 «в»)", () => {
  assert.deepEqual(isMoveOrder("disengage"), true, "20: «Отступление» — передвижение по приказу");
  assert.deepEqual(orderContact({ inContact: false, requiresContact: false, gmControlled: false }), { ok: true }, "20");
});

test("OW-COMBAT-CONTACT #21: gmControlled — приказы GM_CONTROLLED [Ц9], следование и автоследование отклоняются (п. 5)", () => {
  assert.deepEqual(orderContact({ gmControlled: true, inContact: true }), { ok: false, code: "GM_CONTROLLED" }, "21: любой приказ");
  assert.deepEqual(followMove({ moveId: "move", distance: 2, endDistance: 2, gmControlled: true, comrade: { turn: free } }),
    { ok: false, code: "GM_CONTROLLED" }, "21: следование — действия определяет Мастер");
  assert.deepEqual(autoFollow({ moveId: "move", distance: 2, endDistance: 2, gmControlled: true, comrade: { turn: free } }),
    { ok: false, code: "GM_CONTROLLED" }, "21: автоследование тоже");
});

test("OW-COMBAT-CONTACT: orderContact валидация входов (п. 0)", () => {
  assert.throws(() => orderContact({ inContact: "да" }), RangeError, "inContact не boolean");
  assert.throws(() => orderContact({ inContact: true, gmControlled: 1 }), RangeError, "gmControlled не boolean");
  assert.throws(() => orderContact({ inContact: true, requiresContact: null }), RangeError, "requiresContact не boolean");
  assert.throws(() => orderContact({ inContact: true, deliverOutOfContact: "both" }), RangeError, "deliverOutOfContact не boolean");
});

/* ───────────── п. 4 автоследование сервитора (кейсы 23–24), каталог ───────────── */

test("OW-COMBAT-CONTACT #23: сервитор без приказа — autoFollow: частичное действие, конец ≤ 5 м [Ц14]", () => {
  assert.deepEqual(autoFollow({ moveId: "move", distance: 3, endDistance: 5, comrade: { turn: free } }),
    { ok: true, action: { id: "followMove", type: "half" } }, "23: то же частичное действие без приказа");
  assert.deepEqual(autoFollow({ moveId: "move", distance: 3, endDistance: 6, comrade: { turn: free } }),
    { ok: false, code: "FOLLOW_END_OUT_OF_RANGE" }, "23: предел тот же");
});

test("OW-COMBAT-CONTACT #24: сервитор с приказом «оставаться» — без autoFollow [Ц14]", () => {
  assert.deepEqual(autoFollow({ disabled: true, distance: 3, endDistance: 5, comrade: { turn: free } }),
    { ok: false, code: "AUTO_FOLLOW_OFF" }, "24: приказ «иначе» отключает до отмены");
  assert.throws(() => autoFollow({ disabled: "нет", distance: 3, endDistance: 5, comrade: { turn: free } }), RangeError, "24: disabled не boolean");
});

test("OW-COMBAT-CONTACT: MOVE_ORDER_IDS — пять действий передвижения по приказу (п. 4)", () => {
  assert.deepEqual([...MOVE_ORDER_IDS].sort(), ["disengage", "move", "run", "standUp", "tacticalAdvance"],
    "п. 4: «Отступление», «Движение», «Бег», «Подъём на ноги», «Тактическое перемещение»");
  assert.deepEqual(isMoveOrder("charge"), false, "«Штурм» — не передвижение по приказу");
  assert.deepEqual(isMoveOrder("aim"), false, "«Прицеливание» — не передвижение");
});

test("OW-COMBAT-CONTACT #8b: раненый с «Через „не могу“!» следует за «Бегом» (D-130 «б», B-051)", () => {
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "wounded", runDespiteWounds: "scene", turn: free } }).ok, true,
    "8b: wounded с грантом следует");
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "heavilyWounded", runDespiteWounds: "scene", turn: free } }).ok, true,
    "8b: огрин heavilyWounded с грантом следует");
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "wounded", turn: free } }),
    { ok: false, code: "COMRADE_WOUNDED" }, "8b: другой wounded без гранта — отстаёт");
  assert.throws(() => followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: { state: "healthy", runDespiteWounds: "round", turn: free } }), RangeError,
    "8b: иное значение runDespiteWounds — RangeError (копия проверки ORDERS п. 7)");
});

/* ───────────── п. 3: притворяющийся мёртвым не следует (D-132, B-052, кейс 27) ───────────── */

test("OW-COMBAT-CONTACT кейс 27 (D-132): followMove — притворяющийся мёртвым не следует, раньше проверки ранения; не boolean — RangeError", () => {
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 4, comrade: { turn: free, playingDead: true } }),
    { ok: false, code: "COMRADE_PLAYING_DEAD" }, "27: «Движение» — COMRADE_PLAYING_DEAD");
  // раненый с playingDead за «Бегом»: проверка притворства РАНЬШЕ проверки ранения
  assert.deepEqual(followMove({ moveId: "run", distance: 3, endDistance: 4, comrade: { state: "wounded", turn: free, playingDead: true } }),
    { ok: false, code: "COMRADE_PLAYING_DEAD" }, "27: и за «Бегом» — COMRADE_PLAYING_DEAD (раньше canRun)");
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 4, comrade: { turn: free, playingDead: false } }).ok, true, "27: false — следует");
  assert.throws(() => followMove({ moveId: "move", distance: 3, endDistance: 4, comrade: { turn: free, playingDead: "yes" } }), RangeError, "27: не boolean — RangeError");
});

// B-064 C-069 (критерии Q-263): верхние записи и comrade — null/чужие формы — RangeError
test("OW-COMBAT-CONTACT B-064/C-069: верхние записи, rangeMods, comrade.turn — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { distance: 2 }), "p", 7]) {
    assert.throws(() => inContact(bad), RangeError, `inContact ${String(typeof bad)} — RangeError`);
    assert.throws(() => orderContact(bad), RangeError, `orderContact ${String(typeof bad)} — RangeError`);
    assert.throws(() => directTarget(bad), RangeError, `directTarget ${String(typeof bad)} — RangeError`);
    assert.throws(() => followMove(bad), RangeError, `followMove ${String(typeof bad)} — RangeError`);
    assert.throws(() => autoFollow(bad), RangeError, `autoFollow ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => contactRange(null), RangeError, "contactRange null — RangeError (мутация «вернуть []» падает)");
  assert.throws(() => inContact({ distance: 2, rangeMods: null }), RangeError, "rangeMods null — RangeError");
  assert.throws(() => followMove({ moveId: "move", distance: 2, endDistance: 2, comrade: { turn: null } }), RangeError, "comrade.turn null — RangeError (мутация «вернуть ?? {actions: []}» падает)");
  assert.throws(() => followMove({ moveId: "move", distance: 2, endDistance: 2, comrade: Object.assign([], { turn: { actions: [] } }) }), RangeError, "comrade-массив — RangeError");
  assert.equal(inContact({ distance: 2 }), true, "корректный вход — прежнее поведение");
  assert.equal(contactRange(), 5, "без rangeMods — прежнее поведение");
  assert.deepEqual(directTarget({ inContact: true }), { canTargetDirectly: false, code: "COMRADE_PROTECTED" }, "прямой выбор в контакте — прежнее поведение");
});
