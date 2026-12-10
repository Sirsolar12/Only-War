/**
 * Карточки чата среза Foundry (OW-UI-ATTACK-SLICE пп. 3.2–3.3, D-144): хук
 * `renderChatMessageHTML` показывает кнопки защиты только при `type === 'attack'` и
 * `state === 'awaitingDefence'`, разрешённые — по `evasionChoices` от свежего `sliceView()`
 * цели; «⇄» — только Мастеру у вторичных попаданий в руку или ногу (локально, без сокета);
 * «Отменить» на карточке урона — только Мастеру при `undone === false`.
 * @rule OW-UI-ATTACK-SLICE
 */

import { switchSide, evasionChoices } from "../../automation/attack-slice.mjs";
import { requestDefence } from "../../automation/attack-flow.mjs";
import { undoDamage, renderAttackHTML, isDefenceInFlight } from "../../automation/socket.mjs";

const ARM_LEG = /^(left|right)(Arm|Leg)$/;

/**
 * Регистрация карточек чата (вызывается в `init`).
 * @rule OW-UI-ATTACK-SLICE
 */
export function registerChatCards() {
  Hooks.on("renderChatMessageHTML", (message, html) => prepareCard(message, html));
}

/** @internal */
const localize = (key) => game.i18n.localize(key);

/**
 * Настройка карточки по типу (п. 3.2, п. 3.3). Кнопки не условия доступа не прошедшие —
 * удаляются из DOM (п. 3.2 «остальным кнопки скрываются», «запрещённая кнопка не показывается»).
 * @internal
 */
async function prepareCard(message, html) {
  const flag = message.flags?.["only-war"];
  if (!flag || typeof html.addEventListener !== "function") return;
  if (flag.type === "attack") await prepareAttackCard(message, flag, html);
  else if (flag.type === "damage") prepareDamageCard(message, flag, html);
}

/** @internal */
async function prepareAttackCard(message, flag, html) {
  const defenceButtons = html.querySelectorAll("[data-defence]");
  const sideButtons = html.querySelectorAll("[data-side]");
  if (flag.state !== "awaitingDefence") { // зоны фиксируются до избегания и урона
    defenceButtons.forEach((b) => b.remove());
    sideButtons.forEach((b) => b.remove());
    return;
  }
  // Права кнопок защиты (п. 3.2 п. 1): Мастер (любой, isGM) или владелец актёра-цели
  const defender = await fromUuid(flag.defenderUuid);
  const canDefend = game.user.isGM || (defender?.testUserPermission(game.user, "OWNER") === true);
  if (!canDefend) defenceButtons.forEach((b) => b.remove());
  else {
    // Разрешённые реакции по evasionChoices от свежего ActorView цели; запрещённая не показывается
    const choices = evasionChoices(flag.result, flag.attackerUuid, flag.weaponId,
      defender.sliceView(), flag.input?.engagedWithTarget === true);
    if (choices.dodge.allowed === false) html.querySelector('[data-defence="dodge"]')?.remove();
    if (choices.parry.allowed === false) html.querySelector('[data-defence="parry"]')?.remove();
  }
  // «⇄» — только Мастеру (любому, isGM) и только у вторичного попадания (n ≥ 2) в руку или ногу
  if (!game.user.isGM) sideButtons.forEach((b) => b.remove());
  else sideButtons.forEach((b) => {
    const hit = flag.result.hitList.find((h) => h.hitId === b.dataset.hitId);
    const n = flag.result.hitList.findIndex((h) => h.hitId === b.dataset.hitId) + 1;
    if (!hit || n < 2 || !ARM_LEG.test(hit.zone)) b.remove();
  });
  html.addEventListener("click", (event) => {
    const defence = event.target.closest("[data-defence]")?.dataset.defence;
    if (defence) void onDefenceButton(message, flag, defence);
    else {
      const hitId = event.target.closest("[data-side]")?.dataset.hitId;
      if (hitId) void onSideButton(message, flag, hitId);
    }
  });
}

/**
 * Кнопка защиты (п. 3.2 шаги 2–3): парирование с несколькими оружиями ближнего боя открывает
 * `DialogV2` выбора оружия, с одним — выбирается сразу; «Без защиты» — `{ skill: null }`.
 * @internal
 */
async function onDefenceButton(message, flag, defence) {
  if (defence === "dodge") return requestDefence(message, { skill: "dodge" });
  if (defence === "take") return requestDefence(message, { skill: null });
  // parry: выбор оружия ближнего боя из свежего ActorView цели
  const defender = await fromUuid(flag.defenderUuid);
  const weapons = defender?.sliceView().meleeWeapons ?? [];
  if (weapons.length === 0) return requestDefence(message, { skill: "parry" });
  if (weapons.length === 1) return requestDefence(message, { skill: "parry", weaponId: weapons[0].id });
  const buttons = weapons.map((w) => {
    const name = defender.items?.get?.(w.id)?.name ?? w.id;
    return {
      action: w.id,
      label: name,
      callback: () => requestDefence(message, { skill: "parry", weaponId: w.id }),
    };
  });
  await foundry.applications.api.DialogV2.wait({
    window: { title: localize("OW.Slice.defence.parryChoose") },
    buttons,
  });
  return null;
}

/**
 * Кнопка «⇄» (п. 3.2 п. 1, п. 2.4а): Мастер локально применяет `switchSide`, обновляет флаг
 * `result` и перерисовывает `content`; запрос через сокет не нужен.
 * @internal
 */
async function onSideButton(message, flag, hitId) {
  // Ревью Q-252 F-09: state перечитывается из флагов сообщения, а не из snapshot кнопки;
  // пока защита «в обработке», зоны менять нельзя — клик игнорируется
  const state = message.flags?.["only-war"]?.state;
  if (state !== "awaitingDefence" || isDefenceInFlight(message.id)) return;
  const result = switchSide(flag.result, hitId);
  const flagAfter = { ...flag, result };
  await message.update({ "flags.only-war.result": result, content: await renderAttackHTML(flagAfter) });
}

/** @internal */
function prepareDamageCard(message, flag, html) {
  const undoButton = html.querySelector("[data-undo]");
  if (!undoButton) return;
  if (flag.undone === true || !game.user.isGM) { // п. 3.3: любой Мастер (isGM) и при undone === false
    undoButton.remove();
    return;
  }
  // Обработчик срабатывает только по клику на саму кнопку «Отменить» (п. 3.3)
  html.addEventListener("click", (event) => {
    if (!event.target.closest("[data-undo]")) return;
    void undoDamage(message, flag);
  });
}
