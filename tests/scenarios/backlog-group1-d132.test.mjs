import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTurn, canActOutOfTurn, useDelayedAction, canReact, spendReaction, attackTestModifiers } from "../../system/module/data/actions.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { testTarget, DIFFICULTIES } from "../../system/module/dice/modifiers.mjs";
import { hallucinogenicHit, shockingHit } from "../../system/module/data/quality-onhit.mjs";
import { giveOrder, repositionOutOfTurn } from "../../system/module/data/orders.mjs";
import { followMove } from "../../system/module/data/contact.mjs";
import { resolveDouble } from "../../system/module/data/doubles-comrade.mjs";
import { attackPermission } from "../../system/module/data/circumstances.mjs";
import { resolveHitDamage } from "../../system/module/data/critical.mjs";
import { burstHits, burstZones } from "../../system/module/data/burst-hits.mjs";
import { unarmedProfile, controllerAction } from "../../system/module/data/unarmed-grapple.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { applyFatigue } from "../../system/module/data/fatigue.mjs";
import { declareAreaAction, overwatchTrigger } from "../../system/module/data/suppression.mjs";
import { burnFate } from "../../system/module/data/fate.mjs";

// Only War — Книга правил/11 Противники и NPC/NPC/Имперский гвардеец.md
const flak = [{ ap: 4, zones: ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", quality: "common", layer: 0 }];
const has = (res, code) => res.errors.some((e) => e.code === code);
const reactionState = (over) => ({
  isComrade: false, ownTurn: false, ownTurnDone: false, surprisedThisRound: false,
  grants: [], reactionBans: [], normalUsed: false, usedExtra: [], evadedAttacks: [],
  defensiveStance: false, allOut: false, ...over,
});

test("SCN-T-008-1: «Червь!» — строка 0 и обязательное действие первым", () => {
  const h = hallucinogenicHit({ hit: true, x: 2, t: 35, breathing: "none", roll: 40, tableRoll: 10 });
  assert.equal(h.applied, true);
  assert.deepEqual(h.protection, { bonus: 0, reroll: false });
  assert.deepEqual([h.test.target, h.test.success, h.test.dof], [15, false, 3]);
  assert.equal(h.row, 0);
  assert.deepEqual(h.duration, { rounds: 4 });
  assert.deepEqual(h.instance, { kind: "hallucination", id: "hallucination", row: 0, duration: { rounds: 4 }, source: "weapon" });
  assert.deepEqual(h.compulsion, { row: 0, required: "attackWorm", autoHit: true });
  // СТЫК: held/inCover/prone для validateTurn задаёт владелец состояния по обстановке —
  // hallucinogenicHit их не возвращает, описательные поля выхода ACTIONS не читает (D-133).
  const ranged = { row: 0, held: "ranged" };
  const sa = (mode) => ({ id: "standardAttack", mode, compelled: true });
  assert.equal(validateTurn({ compulsion: ranged, actions: [sa("ranged"), { id: "move", type: "half" }] }).ok, true);
  for (const actions of [
    [{ id: "move", type: "half" }, sa("ranged")],
    [{ id: "move", type: "half" }, { id: "aim", type: "half" }],
  ]) {
    assert.ok(has(validateTurn({ compulsion: ranged, actions }), "COMPULSION"), actions.map((a) => a.id).join("+"));
  }
  assert.equal(validateTurn({ compulsion: ranged, actions: [sa("melee")] }).ok, true); // «стреляет … или бьёт»
  // пустые руки (D-133 «а»): безоружная атака первой, без «Подготовки»
  const none = { row: 0, held: "none" };
  assert.equal(validateTurn({ compulsion: none, actions: [sa("melee"), { id: "ready" }] }).ok, true);
  assert.ok(has(validateTurn({ compulsion: none, actions: [{ id: "ready" }, sa("melee")] }), "COMPULSION"));
  assert.ok(has(validateTurn({ compulsion: none, actions: [sa("ranged")] }), "COMPULSION"));
  assert.ok(has(validateTurn({ compulsion: none, actions: [{ id: "knockDown", compelled: true }] }), "COMPULSION"));
  // строка 3 без дистанционного оружия (D-133 «б»)
  const melee3 = { row: 3, held: "melee" };
  assert.equal(validateTurn({ compulsion: melee3, actions: [{ id: "allOut", compelled: true }] }).ok, true);
  assert.ok(has(validateTurn({ compulsion: melee3, actions: [{ id: "stun", compelled: true }] }), "COMPULSION"));
  assert.ok(has(validateTurn({ compulsion: melee3, actions: [{ id: "suppressingFire", compelled: true }] }), "COMPULSION"));
  assert.throws(() => validateTurn({ compulsion: { row: 3 }, actions: [{ id: "allOut", compelled: true }] }), RangeError);
  // строка 6 лежащего («Вы все следите за мной!», D-134 «г», D-135)
  const prone = { row: 6, prone: true };
  assert.equal(validateTurn({ compulsion: prone, actions: [{ id: "standUp", compelled: true }, { id: "move", type: "half" }] }).ok, true);
  assert.ok(has(validateTurn({ compulsion: prone, actions: [{ id: "standUp", compelled: true }, { id: "aim", type: "half" }] }), "COMPULSION"));
  assert.ok(has(validateTurn({ compulsion: prone, actions: [{ id: "move", type: "half", compelled: true }] }), "COMPULSION"));
  const cover = { row: 6, prone: true, inCover: true };
  assert.equal(validateTurn({ compulsion: cover, actions: [{ id: "aim", type: "half" }] }).ok, true);
  assert.equal(validateTurn({ compulsion: cover, actions: [{ id: "standUp", compelled: true }] }).ok, true);
});

test("SCN-T-008-2: «Спаситель» — одна атака, урон и раунд долга", () => {
  const guardian = { kind: "extraAction", id: "guardian", type: "reaction", subtypes: ["misc"], source: "guardian" };
  const base = reactionState({ grants: [guardian] });
  const fate = burnFate({ max: 2, value: 2, temporary: [] });
  assert.deepEqual([fate.max, fate.value], [1, 1]);
  assert.deepEqual(canReact(base, { kind: "guardian", attackId: "a1" }), { ok: true, right: "normal" });
  const after = spendReaction(base, { kind: "guardian", attackId: "a1" });
  assert.equal(after.normalUsed, true);
  // D-132 «а»: перенаправляется только эта атака — вторая снова по союзнику
  assert.deepEqual(canReact(after, { kind: "guardian", attackId: "a2" }), { ok: false, code: "REACTION_SPENT" });
  assert.deepEqual(canReact(reactionState({ grants: [guardian], ownTurn: true }), { kind: "guardian", attackId: "a1" }), { ok: false, code: "OWN_TURN" });
  // Кейс 76 (строка 2) буквально: доп. право избегания при потраченном обычном → REACTION_SPENT
  assert.deepEqual(
    canReact(reactionState({ grants: [guardian, { kind: "extraEvasion", source: "sidestep" }], normalUsed: true }), { kind: "guardian", attackId: "a1" }),
    { ok: false, code: "REACTION_SPENT" },
  );
  // …а при флаге defensiveStance код возвращает REQUIREMENT/stanceEvasionOnly раньше обычного
  // права (кейсы 38, 77) — расхождение с формулировкой кейса 76 («право «Защитной стойки»»);
  // в отчёт, тест фиксирует код без подгонки.
  assert.deepEqual(
    canReact(reactionState({ grants: [guardian], normalUsed: true, defensiveStance: true }), { kind: "guardian", attackId: "a1" }),
    { ok: false, code: "REQUIREMENT", reason: "stanceEvasionOnly" },
  );
  // урон по персонажу: сырой 9, ББ 4, флак 4, БВ 3 → 6 после брони, крит 4
  const raw = rawDamage({ dice: [9] }).raw;
  const armour = resolveArmourHit({ zone: "body", raw, tb: 3, hit: { penCover: 4, penArmour: 4, penArmourNoViscous: 4 }, pieces: flak, cover: null });
  assert.deepEqual([raw, armour.dealt, armour.dealtTotal], [9, 6, 6]);
  const dmg = resolveHitDamage({ wounds: { max: 10, damage: 8, crit: 0 }, n: armour.dealtTotal, attack: { kind: "ranged", damageType: "energy", zone: "body" } });
  assert.deepEqual([dmg.normal, dmg.overflow, dmg.critAdded, dmg.received], [2, 4, 4, 6]);
  assert.deepEqual(dmg.wounds, { max: 10, damage: 10, crit: 4 });
  assert.deepEqual(dmg.effect, { tableId: "table-8-8", row: 4 });
  // раунд долга: cap: 'all' и запрет реакций
  const caps = [{ source: "guardian", cap: "all" }];
  const bans = [{ source: "guardian", until: "round" }];
  assert.equal(validateTurn({ actions: [], actionCaps: caps }).ok, true);
  for (const actions of [[{ id: "other", type: "free" }], [{ id: "move", type: "half" }]]) {
    assert.ok(has(validateTurn({ actions, actionCaps: caps }), "CAPPED"), actions[0].id);
  }
  assert.ok(has(validateTurn({ actions: [], actionCaps: caps, sustain: "free" }), "CAPPED"));
  assert.deepEqual(canActOutOfTurn({ actionCaps: caps }), { ok: false, code: "CAPPED" });
  assert.deepEqual(canActOutOfTurn({ actionCaps: [{ source: "pinned", cap: "oneHalf" }] }), { ok: true });
  assert.throws(() => canActOutOfTurn({ actionCaps: [{ source: "s1", cap: "half" }] }), RangeError);
  assert.deepEqual(canReact(reactionState({ grants: [guardian], reactionBans: bans, normalUsed: true }), { kind: "evasion", attackId: "e1", attackMode: "ranged" }), { ok: false, code: "REACTION_BANNED" });
  const delayed = useDelayedAction({ delayedHalf: true, turnActions: [], action: { id: "move", type: "half" }, actionCaps: caps });
  assert.deepEqual(delayed, { ok: false, errors: [{ code: "CAPPED" }], delayedHalf: true }); // право сохранено (D-134 «б»)
  // контроль сектора, объявленный до раунда долга: выстрела нет, контроль не снимается
  assert.deepEqual(declareAreaAction({ kind: "overwatch", arcDeg: 45, action: "standardAttack" }),
    { kind: "overwatch", arcDeg: 45, action: "standardAttack" });
  assert.deepEqual(overwatchTrigger({ actionCaps: caps }), { ok: false, code: "CAPPED" });
});

test("SCN-T-008-3: «Контрольный выстрел» — итог СУ и число попаданий", () => {
  assert.equal(validateTurn({ actions: [{ id: "semiAuto" }] }).ok, true);
  const target = testTarget(35, attackTestModifiers({ id: "semiAuto" }).map((m) => m.value)).target;
  assert.equal(target, 35);
  const shot = resolveRolledTest(30, target);
  assert.deepEqual([shot.success, shot.dos], [true, 1]);
  const grant = { kind: "extraAction", id: "overkill", type: "reaction", subtypes: ["misc"], source: "overkill", ownTurn: true };
  const st = reactionState({ grants: [grant], ownTurn: true, lastAttack: { attackId: "a1", mode: "ranged", success: true }, actionsSinceAttack: 0 });
  assert.deepEqual(canReact(st, { kind: "overkill", attackId: "a1" }), { ok: true, right: "normal" });
  assert.equal(spendReaction(st, { kind: "overkill", attackId: "a1" }).normalUsed, true);
  // ветви кейса 77
  assert.deepEqual(canReact({ ...st, actionsSinceAttack: 1 }, { kind: "overkill", attackId: "a1" }), { ok: false, code: "REQUIREMENT", reason: "overkill" });
  assert.deepEqual(canReact({ ...st, lastAttack: { attackId: "a1", mode: "melee", success: true } }, { kind: "overkill", attackId: "a1" }), { ok: false, code: "REQUIREMENT", reason: "overkill" });
  assert.deepEqual(canReact({ ...st, lastAttack: { attackId: "a1", mode: "ranged", success: false } }, { kind: "overkill", attackId: "a1" }), { ok: false, code: "REQUIREMENT", reason: "overkill" });
  assert.deepEqual(canReact({ ...st, grants: [{ ...grant, ownTurn: undefined }] }, { kind: "overkill", attackId: "a1" }), { ok: false, code: "OWN_TURN" });
  assert.deepEqual(canReact({ ...st, normalUsed: true }, { kind: "overkill", attackId: "a1" }), { ok: false, code: "REACTION_SPENT" });
  // Восприятие Средний (+0): успех 2 СУ → итог 3 СУ
  const perTarget = testTarget(50, [0]).target;
  const per = resolveRolledTest(40, perTarget);
  assert.deepEqual([perTarget, per.success, per.dos], [50, true, 2]);
  const burst = burstHits({ mode: "semi", rof: 3, roll: 30, target, dosBonus: per.dos });
  assert.deepEqual(burst, { success: true, dos: 3, jammed: false, hits: 2, rof: 3, storm: false });
  // СТЫК: зона первого попадания — hitLocation по броску атаки; для сценария задана торс.
  assert.deepEqual(burstZones({ hits: burst.hits, first: "body" }), ["body", "body"]);
  // провал Восприятия: право потрачено, СУ атаки без изменений
  const perFail = resolveRolledTest(60, perTarget);
  assert.deepEqual([perFail.success, perFail.dof], [false, 2]);
  const burstFail = burstHits({ mode: "semi", rof: 3, roll: 30, target, dosBonus: perFail.success ? perFail.dos : 0 });
  assert.deepEqual([burstFail.dos, burstFail.hits], [1, 1]);
  // в чужом ходу при потраченном обычном праве
  assert.deepEqual(canReact(reactionState({ grants: [grant], normalUsed: true }), { kind: "evasion", attackId: "e1", attackMode: "ranged" }),
    { ok: false, code: "REACTION_SPENT" });
});

test("SCN-T-008-4: «Прикинься мёртвым» — дубли, следование и снятие приказом", () => {
  const order = { id: "playDead", kind: "acquired", tier: "simple" };
  const comrade = { id: "C1", type: "common", temporary: false, state: "healthy", turn: { actions: [] } };
  const taken = giveOrder({ order, comrade, contact: { distance: 8 }, canDeliver: true, canHear: true });
  assert.equal(taken.ok, true);
  assert.equal(taken.comrade.playingDead, true);
  assert.equal(taken.comrade.turn.actions.length, 1);
  assert.deepEqual([taken.comrade.turn.actions[0].id, taken.comrade.turn.actions[0].type], ["other", "full"]);
  const deaf = giveOrder({ order, comrade: taken.comrade, contact: { distance: 8 }, canDeliver: true, canHear: false });
  assert.deepEqual(deaf, { ok: false, code: "CANNOT_HEAR" }); // неуслышанный приказ притворство не снимает
  // дубли: 22 — в персонажа, 11 — по товарищу
  const pool = [{ inContact: true, reachable: true, protected: false, playingDead: true }];
  const d22 = resolveDouble({ roll: 22, target: 45, comrades: pool, rng: () => 0.4 });
  assert.deepEqual([d22.success, d22.isDouble, d22.comradeHits, d22.characterHits], [true, true, 0, 1]);
  const d11 = resolveDouble({ roll: 11, target: 45, comrades: pool, rng: () => 0.4 });
  assert.deepEqual([d11.comradeHits, d11.characterHits, d11.comradeIndex], [1, 0, 0]);
  // «Движение» персонажа — притворяющийся не следует (раньше проверки ранения)
  assert.deepEqual(
    followMove({ moveId: "move", distance: 3, endDistance: 4, comrade: { playingDead: true, state: "healthy", turn: { actions: [] } } }),
    { ok: false, code: "COMRADE_PLAYING_DEAD" },
  );
  // в следующем ходу «Огонь!» снимает притворство
  const fire = giveOrder({ order: { id: "fire", kind: "common" }, comrade: { ...taken.comrade, turn: { actions: [] } }, contact: { distance: 3 }, canDeliver: true });
  assert.equal(fire.ok, true);
  assert.equal(fire.playingDeadEnded, true);
  assert.equal(fire.comrade.playingDead, false);
  assert.deepEqual(fire.grant, { kind: "fireOrder", bonus: 5, afterIndex: 0, executor: "C1", until: "endOfTurn" });
});

test("SCN-T-008-5: «Тактическое отступление» и «Безобидный»", () => {
  const order = { id: "tacticalRepositioning", kind: "general" };
  const comrade = { id: "C1", type: "common", temporary: false, state: "healthy", turn: { actions: [] } };
  const given = giveOrder({ order, comrade, contact: { distance: 3 }, canDeliver: true, commandValue: 40, commandRoll: 35 });
  assert.equal(given.ok, true);
  assert.deepEqual(given.test, { target: 40, roll: 35, dos: 1, dof: 0 });
  const grant = given.grant;
  assert.deepEqual(grant, { kind: "typeOverride", id: "disengage", type: "free", source: "tacticalRepositioning" });
  const failed = giveOrder({ order, comrade, contact: { distance: 3 }, canDeliver: true, commandValue: 40, commandRoll: 55 });
  assert.deepEqual(failed, { ok: false, code: "COMMAND_FAILED", test: { target: 40, roll: 55, dos: 0, dof: 2 } });
  // A — отдающий, в своём ходу: «Отступление» свободным действием
  assert.equal(validateTurn({ actions: [{ id: "disengage", grant: "tacticalRepositioning" }], grants: [grant] }).ok, true);
  // B — вне своего хода; под долгом «Спасителя» не отступает и долга не получает
  assert.deepEqual(repositionOutOfTurn({ actionCaps: [] }), { ok: true, nextTurnCaps: [{ source: "tacticalRepositioning", cap: "oneHalf" }] });
  assert.deepEqual(repositionOutOfTurn({ actionCaps: [{ source: "guardian", cap: "all" }] }), { ok: false, code: "CAPPED" });
  // следующий ход — только одно частичное
  const caps = [{ source: "tacticalRepositioning", cap: "oneHalf" }];
  assert.equal(validateTurn({ actions: [{ id: "move", type: "half" }], actionCaps: caps }).ok, true);
  for (const actions of [[{ id: "move", type: "half" }, { id: "aim", type: "half" }], [{ id: "allOut" }]]) {
    assert.ok(has(validateTurn({ actions, actionCaps: caps }), "CAPPED"), actions.map((a) => a.id).join("+"));
  }
  // «Безобидный»: Рутинный (+20) Инт врага (Инт 30) → цель 50
  const intTarget = testTarget(30, [DIFFICULTIES.routine]).target;
  assert.equal(intTarget, 50);
  const firstTry = resolveRolledTest(60, intTarget);
  assert.deepEqual([firstTry.success, firstTry.dof], [false, 2]);
  const bans = [{ source: "overlooked", until: "turn" }];
  assert.deepEqual(
    attackPermission({ kind: "ranged", attackerEngaged: false, engagedWithTarget: false, band: "normal", attackBans: bans }),
    { ok: false, code: "TARGET_DETERRED" },
  );
  // запрет — первая проверка (раньше NOT_ENGAGED)
  assert.deepEqual(attackPermission({ kind: "melee", engagedWithTarget: false, attackBans: bans }), { ok: false, code: "TARGET_DETERRED" });
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: false, band: "normal", attackBans: [] }), { ok: true });
  assert.throws(() => attackPermission({ kind: "ranged", attackBans: [{ source: "overlooked", until: "round" }] }), RangeError);
  // в следующем ходу владелец снял запрет, новый тест — успех
  assert.equal(resolveRolledTest(45, intTarget).success, true);
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: false, band: "normal", attackBans: [] }), { ok: true });
});

test("SCN-T-008-6: «Багряный медальон», временные раны и «Шоковое»", () => {
  const attack = { kind: "ranged", damageType: "rending", zone: "body" };
  const first = resolveHitDamage({ wounds: { max: 10, damage: 10, crit: 2 }, n: 5, attack, target: { firstDamageGuard: true, tempWounds: 3 } });
  assert.deepEqual([first.firstDamageGuardUsed, first.received, first.absorbed, first.tempWoundsLeft], [true, 4, 3, 0]);
  assert.deepEqual([first.normal, first.overflow, first.critAdded], [0, 1, 1]);
  assert.deepEqual(first.wounds, { max: 10, damage: 10, crit: 3 });
  assert.deepEqual(first.effect, { tableId: "table-8-20", row: 3 });
  // второе попадание — без медали (признак снят) и без временных ран
  const second = resolveHitDamage({ wounds: first.wounds, n: 5, attack, target: { firstDamageGuard: false, tempWounds: 0 } });
  assert.deepEqual([second.firstDamageGuardUsed, second.received, second.absorbed, second.tempWoundsLeft], [undefined, 5, 0, 0]);
  assert.deepEqual([second.normal, second.overflow, second.critAdded], [0, 5, 5]);
  assert.deepEqual(second.wounds, { max: 10, damage: 10, crit: 8 });
  assert.deepEqual(second.effect, { tableId: "table-8-20", row: 8 });
  // медаль 1 → 0: «Шоковое» не срабатывает
  const guard = resolveHitDamage({ wounds: { max: 10, damage: 0, crit: 0 }, n: 1, attack, target: { firstDamageGuard: true } });
  assert.deepEqual([guard.firstDamageGuardUsed, guard.received, guard.normal, guard.overflow], [true, 0, 0, 0]);
  assert.deepEqual(guard.wounds, { max: 10, damage: 0, crit: 0 });
  assert.deepEqual(shockingHit({ hit: true, received: guard.received, t: 35, roll: 10 }), { applied: false });
  // временные раны поглощают урон, но received 2 — тест есть
  const temp = resolveHitDamage({ wounds: { max: 10, damage: 0, crit: 0 }, n: 2, attack, target: { tempWounds: 3 } });
  assert.deepEqual([temp.received, temp.absorbed, temp.tempWoundsLeft, temp.normal, temp.overflow], [2, 2, 1, 0, 0]);
  assert.deepEqual(temp.wounds, { max: 10, damage: 0, crit: 0 });
  const shockTemp = shockingHit({ hit: true, received: temp.received, t: 35, roll: 60 });
  assert.equal(shockTemp.applied, true);
  assert.deepEqual([shockTemp.test.target, shockTemp.test.success, shockTemp.test.dof], [35, false, 3]);
  assert.deepEqual(shockTemp.stun, { kind: "stun", duration: { rounds: 3 }, source: "shocking" });
  // нож без пробития, праведный гнев: received 1 — тест есть
  const knife = resolveHitDamage({ wounds: { max: 10, damage: 0, crit: 0 }, n: 1, attack: { kind: "melee", damageType: "rending", zone: "body" } });
  assert.deepEqual([knife.received, knife.normal, knife.wounds.damage], [1, 1, 1]);
  const shockKnife = shockingHit({ hit: true, received: knife.received, t: 35, roll: 30 });
  assert.deepEqual([shockKnife.applied, shockKnife.test.target, shockKnife.test.success, shockKnife.test.dos], [true, 35, true, 1]);
  assert.equal(shockKnife.stun, undefined);
});

test("SCN-T-008-6a: «Светоносный удар» с «Борцом» в захвате", () => {
  const profile = unarmedProfile({ luminen: true, wpb: 3 });
  assert.deepEqual([profile.kind, profile.type, profile.bonus, profile.unarmedRules], ["luminen", "energy", 3, false]);
  assert.equal(profile.features.shocking, true);
  const res = controllerAction({
    kind: "damage",
    grapple: { controllerId: "A", victimId: "B" },
    self: { char: 40, roll: 25, size: 4, wrestler: true },
    other: { char: 35, roll: 60, size: 4 },
    profile, tb: 3, pieces: flak, face: 5,
  });
  assert.equal(res.result, "attackerWon");
  assert.deepEqual([res.selfTarget, res.otherTarget, res.winnerDos], [40, 35, 2]);
  assert.deepEqual([res.hit.zone, res.hit.face, res.hit.raw, res.hit.dealt, res.hit.dealtTotal], ["body", 5, 10, 3, 3]);
  assert.equal(res.hit.fury, false);
  assert.equal(res.hit.fatigue, 1); // безусловный 1, второй уровень нет (unarmedRules: false)
  assert.deepEqual(res.hit.ownerToughnessTest, { char: "t", mod: 0 });
  // жертва: 1 уровень усталости, в сознании
  assert.deepEqual(applyFatigue(3, 0, res.hit.fatigue), { fatigue: 1, unconscious: false });
  // владелец: Средний (+0) тест Выносливости, провал → +1 уровень
  const owner = resolveRolledTest(50, testTarget(45, [0]).target);
  assert.deepEqual([owner.success, owner.dof], [false, 1]);
  assert.deepEqual(applyFatigue(3, 0, owner.success ? 0 : 1), { fatigue: 1, unconscious: false });
});
