/**
 * Сторона атакующего среза Foundry (OW-UI-ATTACK-SLICE п. 3.1, D-144): `startAttack` — от кнопки
 * листа до карточки атаки в чате. Вычислений нет — только вызовы `attack-slice.mjs` в порядке
 * пп. 2.2–2.4 и API Foundry v14 (диалог, бросок, обойма, сообщение).
 * @rule OW-UI-ATTACK-SLICE
 */

import { attackActions, checkAttack, resolveAttack } from "./attack-slice.mjs";
import { showAttackDialog, defaultDistance } from "../applications/dialogs/attack-dialog.mjs";
import { handleDefence, renderAttackHTML } from "./socket.mjs";

/**
 * Предупреждение с локализованным текстом (`ui.notifications.warn`, п. 3.1 шаги 2–5).
 * @internal
 */
const warn = (key) => ui.notifications.warn(game.i18n.localize(key));

/**
 * `item.uuid` атак «в обработке» (п. 3.1 шаг 1, ревью Q-252 F-06): проверка и добавление —
 * синхронно, до первого `await`; снимается в `finally`. Второй одновременный вызов `startAttack`
 * того же оружия выходит без сообщения — две атаки не могут списать одну обойму.
 * @rule OW-UI-ATTACK-SLICE
 */
const attacksInFlight = new Set();

/**
 * Атака (п. 3.1): ровно одна цель (не сам атакующий, актёр `character`/`npc`) → пустой список
 * действий → диалог `AttackInput` → `checkAttack` до броска (отказ — локализованное
 * предупреждение, без броска и списания) → бросок `1d100` и `rng = CONFIG.Dice.randomUniform` →
 * `resolveAttack` → у дальнего боя `item.update` обоймы и осечки → `ChatMessage.create` с
 * `templates/chat/attack.hbs` и флагами п. 3.4 (`state = hits > 0 ? 'awaitingDefence' : 'resolved'`).
 * @rule OW-UI-ATTACK-SLICE
 * @param {object} actor документ актёра атакующего (владелец листа)
 * @param {object} item документ оружия (`weapon`)
 * @returns {Promise<object|null>} созданное сообщение или `null` (выход до сообщения)
 */
export async function startAttack(actor, item) {
  // Шаг 1 (ревью Q-252 F-04): атака выполняется на клиенте владельца атакующего;
  // кнопка на листе — не защита доступа
  if (actor.isOwner !== true) return warn("OW.Slice.notOwner"), null;
  // Шаг 1: блокировка по item.uuid — синхронно, до первого await (ревью Q-252 F-06)
  if (attacksInFlight.has(item.uuid)) return null;
  attacksInFlight.add(item.uuid);
  try {
    return await startAttackInner(actor, item);
  } finally {
    attacksInFlight.delete(item.uuid);
  }
}

/** Тело атаки после проверок входа (шаги 2–9). @internal */
async function startAttackInner(actor, item) {
  // Объявления, нужные шагам 8–9 и обработчику ошибок данных (C-059: до try)
  let defender, weapon, attacker, input, roll, result, mode; // нужны в шагах 7–9 и обработчике ошибок
  try {
    // Шаг 2: ровно одна цель
    const targets = game.user.targets ?? new Set();
    if (targets.size !== 1) return warn("OW.Slice.noSingleTarget"), null;
    const [token] = targets;
    defender = token.actor;
    if (!defender || (defender.type !== "character" && defender.type !== "npc") || defender === actor) {
      return warn("OW.Slice.noSingleTarget"), null;
    }
    weapon = item.weaponView();
    mode = weapon.class === "melee" ? "melee" : "ranged";
    // Шаг 3: пустой список действий
    const actions = attackActions(weapon);
    if (actions.length === 0) return warn("OW.Slice.noActions"), null;
    attacker = actor.sliceView();
    // Шаг 4: диалог; отмена — выход без последствий
    input = await showAttackDialog({ weapon, mode, actions, distance: mode === "ranged" ? defaultDistance(actor, defender) : null });
    if (!input) return null;
    // Шаг 5: проверка до броска — отказ: предупреждение с локализованным кодом, без броска и списания
    const chk = checkAttack({ attacker, weapon, defender: defender.sliceView(), input });
    if (!chk.ok) return warn(`OW.Slice.code.${chk.code}`), null;
    // Шаг 6: бросок и разрешение
    roll = await new Roll("1d100").evaluate();
    const rng = () => CONFIG.Dice.randomUniform();
    result = resolveAttack({ attacker, weapon, defender: defender.sliceView(), input, roll: roll.total, rng });
  } catch (error) {
    // Прогон 1 п. 5, граница Q-257-1: перехват RangeError как «ошибки данных» — только для шагов
    // до записи: виды (sliceView/weaponView), checkAttack, бросок, resolveAttack. console.error и
    // ui.notifications.error «Ошибка данных: <сообщение>»; иные исключения — как раньше
    // (необработанные). item.update шага 7 — вне этого перехвата: отказ обновления предмета
    // после броска не маскируется под ошибку данных
    if (!(error instanceof RangeError)) throw error;
    console.error("only-war | startAttack: ошибка данных:", error);
    ui.notifications.error(game.i18n.localize("OW.Slice.dataError", { message: error.message }));
    return null;
  }
  // Шаг 7: обойма и осечка — только дальний бой. ВНЕ перехвата ошибок данных (Q-257-1):
  // исключение обновления предмета обрабатывается как раньше, блокировка снимается внешним finally.
  // Q260-1 (C-070): v14 Document.update → Promise<this | undefined> — `undefined` (обновление
  // отменено `_preUpdate`/хуком) останавливает атаку так же, как исключение: карточка не создаётся,
  // ui.notifications.error «Ошибка данных», блокировка снимается внешним finally
  if (mode === "ranged") {
    const updated = await item.update({ "system.clip.value": result.clipAfter, "system.jammed": result.weaponJammed });
    if (updated === undefined) {
      console.error("only-war | startAttack: item.update вернул undefined (отмена _preUpdate/хуком) — атака остановлена");
      ui.notifications.error(game.i18n.localize("OW.Slice.dataError", { message: "item update cancelled" }));
      return null;
    }
  }
  // Шаг 8: сообщение с карточкой атаки (content из шаблона по флагам п. 3.4)
  const flag = {
    v: 1, type: "attack",
    attackerUuid: actor.uuid, attackerName: actor.name,
    defenderUuid: defender.uuid, defenderName: defender.name,
    weaponId: item.id, weaponName: item.name,
    attacker, weapon, input, result,
    state: result.hits > 0 ? "awaitingDefence" : "resolved",
    evasion: null, damageMessageId: null,
  };
  // Шаг 9 (ревью Q-252 F-07): исключение рендера или создания — console.error с результатом,
  // ui.notifications.error; боезапас не возвращается — его правит Мастер на листе (⚙️ A8, A9)
  try {
    return await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      rolls: [roll],
      content: await renderAttackHTML(flag),
      flags: { "only-war": flag },
    });
  } catch (error) {
    console.error("only-war | startAttack: сообщение атаки не создано, обойма уже списана:", error, result);
    ui.notifications.error(game.i18n.localize("OW.Slice.attackError"));
    return null;
  }
}

/**
 * Запрос защиты (п. 3.2 шаг 3): у активного Мастера обрабатывается локально `handleDefence`;
 * иначе отправляется сокетом `system.only-war`; без активного Мастера — предупреждение,
 * запрос не отправляется.
 * @rule OW-UI-ATTACK-SLICE
 * @param {object} message документ сообщения атаки
 * @param {{skill: "dodge"|"parry"|null, weaponId?: string}} choice выбор защиты
 * @returns {Promise<object|null>|null} результат `handleDefence` (локально) или `null`
 */
export function requestDefence(message, choice) {
  if (game.user.isActiveGM) {
    return handleDefence({ messageId: message.id, userId: game.user.id, choice });
  }
  if (!game.users?.activeGM) {
    ui.notifications.warn(game.i18n.localize("OW.Slice.noActiveGM"));
    return null;
  }
  return game.socket.emit("system.only-war", { action: "defence", messageId: message.id, userId: game.user.id, choice });
}
