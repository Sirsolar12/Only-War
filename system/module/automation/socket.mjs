/**
 * Сторона защиты среза Foundry (OW-UI-ATTACK-SLICE пп. 3.2–3.3, D-144): обработчик запроса
 * защиты `handleDefence` у активного Мастера, регистрация сокета `system.only-war` в `ready`,
 * сборка карточки урона. Вычислений правил нет — только вызовы `attack-slice.mjs` в порядке
 * пп. 2.5–2.8 и броски.
 * @rule OW-UI-ATTACK-SLICE
 */

import { resolveEvasion, resolveDamage, critText, canUndo } from "./attack-slice.mjs";

/**
 * `messageId` запросов защиты «в обработке» у активного Мастера (п. 3.2 шаг 4.1): проверка и
 * добавление — синхронно, до первого `await` (флаг `state` меняется только после ответа сервера
 * на `message.update`, поэтому сам по себе от двойного клика не защищает); запись снимается в
 * `finally` — и при успехе, и при игноре по правам, и при исключении.
 * @rule OW-UI-ATTACK-SLICE
 */
const inFlight = new Set();

/**
 * Обрабатывается ли сейчас запрос защиты для этого сообщения (п. 3.2, ревью Q-252 F-09):
 * обработчик «⇄» обязан проверить блокировку перед изменением зон.
 * @rule OW-UI-ATTACK-SLICE
 * @param {string} messageId id сообщения атаки
 * @returns {boolean}
 */
export function isDefenceInFlight(messageId) {
  return inFlight.has(messageId);
}

/**
 * `messageId` отмен урона «в обработке» (п. 3.3, ревью Q-252 F-05): синхронная блокировка
 * параллельных отмен одного сообщения; снимается в `finally`.
 * @rule OW-UI-ATTACK-SLICE
 */
const undoInFlight = new Set();

const ATTACK_TEMPLATE = "systems/only-war/templates/chat/attack.hbs";
const DAMAGE_TEMPLATE = "systems/only-war/templates/chat/damage.hbs";

/** @internal */
const renderHtml = (path, data) => foundry.applications.handlebars.renderTemplate(path, data);

/**
 * Значения отдельных костей броска (для `${n}d10` урона): `roll.dice[0].results[].result`,
 * резервный путь `roll.dice[0].values`.
 * @internal
 */
const diceOf = (roll) => {
  const die = roll.dice?.[0];
  if (!die) return [];
  return (die.results ?? die.values ?? []).map((r) => (typeof r === "object" ? r.result : r));
};

/**
 * Перерисовка карточки атаки из флагов сообщения (п. 3.2 шаги 4.6, п. 3.4): тот же шаблон,
 * нумерация попаданий, состояние и блок защиты после ответа.
 * @rule OW-UI-ATTACK-SLICE
 * @param {object} flag `flags["only-war"]` сообщения атаки
 * @returns {Promise<string>} HTML карточки
 * @internal
 */
export async function renderAttackHTML(flag) {
  const attack = { ...flag.result, hitList: flag.result.hitList.map((h, i) => ({ ...h, n: i + 1 })) };
  return renderHtml(ATTACK_TEMPLATE, {
    attackerName: flag.attackerName,
    defenderName: flag.defenderName,
    weaponName: flag.weaponName,
    attack,
    state: flag.state,
    evasion: flag.evasion,
  });
}

/**
 * Сборка карточки урона из флагов (п. 3.5): по каждому попаданию — зона, кости (заменённая
 * отмечена), сырой урон, ББ, БВ, итог, «Праведный гнев», добавленный критический урон;
 * крит. эффекты (`critEffect` и `furyEffect`) — заголовок и текст строки через `critText`.
 * @rule OW-UI-ATTACK-SLICE
 * @param {object} flag `flags["only-war"]` сообщения урона
 * @returns {Promise<string>} HTML карточки
 * @internal
 */
export async function renderDamageHTML(flag) {
  const hits = flag.hits.map((h) => ({
    ...h,
    // Ревью Q-252 F-10: заменённая кость — поле `replaced` на каждой кости (индекс 0 —
    // валиден; `and h.replaceIndex` в шаблоне считал 0 ложью)
    dice: (h.dice ?? []).map((value, idx) => ({ value, replaced: idx === h.replaceIndex,
      d10: h.d10?.[idx] ?? null })), // к5: исходная грань к10 — по ней гнев (D-014, прогон 3)
    critEffect: h.critEffect ? critText(h.critEffect) : null,
    furyEffect: h.furyEffect ? critText(h.furyEffect) : null,
  }));
  return renderHtml(DAMAGE_TEMPLATE, {
    defenderName: flag.defenderName,
    hits,
    woundsBefore: flag.woundsBefore,
    woundsAfter: flag.woundsAfter,
    undone: flag.undone === true,
  });
}

/**
 * Права отправителя запроса защиты (п. 3.2 шаг 4.2): Мастер или владелец актёра-цели.
 * Неизвестный `userId` (`game.users.get` не нашёл) — запрос игнорируется.
 * @internal
 */
function senderAllowed(defender, userId) {
  const sender = game.users?.get?.(userId);
  if (sender == null) return false;
  if (sender.isGM === true) return true;
  return defender.testUserPermission(sender, "OWNER") === true;
}

/**
 * Обработчик запроса защиты у активного Мастера (п. 3.2 шаг 4):
 * 1. сообщение существует, `type === 'attack'`, `state === 'awaitingDefence'` — иначе игнор;
 * 2. отправитель — Мастер или `defender.testUserPermission(user, 'OWNER')` — иначе игнор;
 * 3. сразу `state = 'resolving'`;
 * 4. при `choice.skill` — бросок к100 и `resolveEvasion` по свежему `defender.sliceView()`;
 *    при `{ skill: null }` остаются все попадания;
 * 5. по каждому оставшемуся попаданию броски `${n}d10` и `1d10` (крит гнева), затем
 *    `resolveDamage` с `furyScope` из настройки `righteousFuryScope`; раны цели обновляются
 *    автоматически (`defender.update`, D-144 «б»); создаётся сообщение урона `damage.hbs`;
 * 6. сообщение атаки обновляется: `state = 'resolved'`, `evasion`, `damageMessageId`, контент
 *    перерисовывается из шаблона по новым флагам;
 * 7. при исключении — `state` возвращается в `'awaitingDefence'`, `console.error`,
 *    Мастеру выводится `ui.notifications.error`.
 * @rule OW-UI-ATTACK-SLICE
 * @param {{messageId: string, userId: string, choice: {skill: string|null, weaponId?: string}}} data
 * @returns {Promise<object|null>} обновлённое сообщение атаки или `null` (запрос проигнорирован)
 */
export async function handleDefence(data = {}) {
  const message = game.messages?.get?.(data.messageId);
  const flag = message?.flags?.["only-war"];
  // Шаг 1 + 4.1: проверки и занятие messageId — синхронно, до первого await
  if (!message || !flag || flag.type !== "attack" || flag.state !== "awaitingDefence") return null;
  if (inFlight.has(data.messageId)) return null;
  inFlight.add(data.messageId);
  const setFlag = (path, value) => message.update({ [`flags.only-war.${path}`]: value });
  let woundsRecorded = false; // «раны записаны» (п. 3.2 шаг 4.7, ревью Q-252 F-03)
  let applied = null; // результат resolveDamage — для console.error после сбоя
  let damageId = null; // id сообщения урона, если оно создано
  try {
    const defender = await fromUuid(flag.defenderUuid);
    if (!defender || !senderAllowed(defender, data.userId)) return null; // шаг 4.2
    await setFlag("state", "resolving"); // шаг 3
    const defView = defender.sliceView();
    let remaining = flag.result.hitList.map((h) => h.hitId);
    let evasion = null;
    if (data.choice?.skill) { // шаг 4
      const roll = await new Roll("1d100").evaluate();
      const ev = resolveEvasion({
        result: flag.result,
        attackerId: flag.attackerUuid,
        weaponId: flag.weaponId,
        defender: defView,
        engagedWithTarget: flag.input?.engagedWithTarget === true,
        choice: data.choice,
        roll: roll.total,
      });
      if (!ev.ok) throw new Error(`защита недоступна: ${ev.reason}`);
      evasion = ev;
      remaining = ev.remainingIds;
    }
    let damageMessage = null;
    if (remaining.length > 0) { // шаг 5
      const rolls = {};
      for (const hitId of remaining) {
        rolls[hitId] = {
          dice: diceOf(await new Roll(`${flag.weapon.damage.n}d10`).evaluate()),
          critD10: diceOf(await new Roll("1d10").evaluate())[0],
        };
      }
      const d = resolveDamage({
        result: flag.result,
        weapon: flag.weapon,
        attacker: flag.attacker,
        defender: defView,
        hitIds: remaining,
        rolls,
        furyScope: game.settings.get("only-war", "righteousFuryScope"),
      });
      await defender.update({ "system.wounds": d.woundsAfter }); // автоматически, без подтверждения (D-144 «б»)
      woundsRecorded = true; // после этого момента повтор защиты недопустим — только состояние failed
      applied = d;
      damageMessage = await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: defender }),
        content: await renderDamageHTML({ defenderName: defender.name, hits: d.hits,
          woundsBefore: d.woundsBefore, woundsAfter: d.woundsAfter, undone: false }),
        flags: { "only-war": { v: 1, type: "damage", attackMessageId: message.id,
          defenderUuid: flag.defenderUuid, defenderName: defender.name,
          hits: d.hits, woundsBefore: d.woundsBefore, woundsAfter: d.woundsAfter, undone: false } },
      });
      damageId = damageMessage.id;
    }
    // шаг 6: сообщение атаки — resolved + перерисовка по новым флагам
    const flagAfter = { ...flag, state: "resolved", evasion, damageMessageId: damageMessage?.id ?? null };
    await message.update({
      "flags.only-war.state": "resolved",
      "flags.only-war.evasion": evasion,
      "flags.only-war.damageMessageId": damageMessage?.id ?? null,
      content: await renderAttackHTML(flagAfter),
    });
    return message;
  } catch (error) { // шаг 7 (п. 3.2 шаг 4.7, ревью Q-252 F-03)
    console.error("only-war | handleDefence:", error, {
      woundsBefore: applied?.woundsBefore ?? null,
      woundsAfter: applied?.woundsAfter ?? null,
      damageMessageId: damageId,
    });
    // До записи ран — повтор разрешён (awaitingDefence); после — failed: повторного урона нет,
    // раны откатываются кнопкой «Отменить» карточки урона, если она создана
    const recoveryState = woundsRecorded ? "failed" : "awaitingDefence";
    try { // обновление state защищено от собственного исключения (F-03)
      await setFlag("state", recoveryState);
      if (recoveryState === "failed") { // карточка показывает текст failed, кнопок защиты нет (п. 3.2 шаг 4.7)
        await message.update({ content: await renderAttackHTML(message.flags["only-war"]) });
      }
    } catch (recoveryError) {
      console.error("only-war | handleDefence: не удалось восстановить состояние карточки:", recoveryError);
    }
    ui.notifications.error(game.i18n.localize(recoveryState === "failed" ? "OW.Slice.defenceFailed" : "OW.Slice.defenceError"));
    return null;
  } finally {
    inFlight.delete(data.messageId); // шаг 4.1: снимается при любом исходе
  }
}

/**
 * Регистрация сокета (п. 3.2 шаг 5, манифест `socket: true`): канал `system.only-war`,
 * обработчик выполняется только у активного Мастера.
 * @rule OW-UI-ATTACK-SLICE
 */
export function registerSocket() {
  if (!game.socket?.on) return;
  game.socket.on("system.only-war", (data) => {
    if (data?.action !== "defence" || !game.user.isActiveGM) return;
    handleDefence(data);
  });
}

/**
 * Отмена урона (п. 3.3): кнопка «Отменить» — только Мастеру и при `undone === false`.
 * При совпадении ран (`canUndo` по `max`, `damage`, `crit`) — откат на `woundsBefore`,
 * `undone = true` и перерисовка карточки; иначе предупреждение, ничего не меняется.
 * Боезапас, осечку и избегание кнопка не откатывает (⚙️ A9).
 * @rule OW-UI-ATTACK-SLICE
 * @param {object} message документ сообщения урона
 * @param {object} flag `flags["only-war"]` сообщения урона
 * @returns {Promise<object|null>} обновлённое сообщение или `null`
 */
export async function undoDamage(message, flag) {
  if (flag.undone === true || !game.user.isGM) return null; // п. 3.3: любой Мастер, не только активный
  // Блокировка повторной отмены (п. 3.3, ревью Q-252 F-05): синхронно до первого await, снятие в finally
  if (undoInFlight.has(message.id)) return null;
  undoInFlight.add(message.id);
  try {
    const defender = await fromUuid(flag.defenderUuid);
    if (!defender) return null;
    // Раны читаются после fromUuid, непосредственно перед записью (F-05)
    if (!canUndo({ current: defender.system.wounds, after: flag.woundsAfter })) {
      ui.notifications.warn(game.i18n.localize("OW.Slice.undoBlocked")); // «Раны цели изменились…»
      return null;
    }
    await defender.update({ "system.wounds": flag.woundsBefore });
    const flagAfter = { ...flag, undone: true };
    try {
      await message.update({ "flags.only-war.undone": true, content: await renderDamageHTML(flagAfter) });
    } catch (error) { // раны уже возвращены; повторная отмена получит предупреждение canUndo (F-05)
      console.error("only-war | undoDamage: раны откачены, но сообщение не обновлено:", error);
      ui.notifications.error(game.i18n.localize("OW.Slice.undoUpdateError"));
    }
    return message;
  } finally {
    undoInFlight.delete(message.id);
  }
}
