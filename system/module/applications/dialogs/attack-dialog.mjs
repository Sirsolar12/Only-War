/**
 * Диалог атаки среза Foundry (OW-UI-ATTACK-SLICE п. 3.1 шаг 4, D-144): поля `AttackInput` (п. 2.1).
 * Только сборка ввода — вычислений нет, порядок проверок делает `attack-slice.mjs`.
 * @rule OW-UI-ATTACK-SLICE
 */

/**
 * HTML-форма диалога (п. 3.1 шаг 4): `action` — список `attackActions`; `distance` — только для
 * дальнего боя (по умолчанию расстояние между токенами `canvas.grid.measurePath`, иначе пустое
 * и обязательное ⚙️ A6); `aim` 0/+10/+20; `braced` — только для `heavy`; `engagedWithTarget`
 * по умолчанию отмечено для ближнего боя; `engagedOther`; `otherModifier` 0.
 * @rule OW-UI-ATTACK-SLICE
 * @param {{weapon: object, mode: string, actions: string[], distance: number|null}} c
 * @returns {string} HTML формы
 * @internal
 */
export function attackFormHTML({ weapon, mode, actions, distance }) {
  const L = (key) => game.i18n.localize(key);
  const actionOptions = actions
    .map((a) => `<option value="${a}">${L(`OW.Slice.action.${a}`)}</option>`)
    .join("");
  const aimOptions = [0, 10, 20]
    .map((v) => `<option value="${v}">${v > 0 ? `+${v}` : "0"}</option>`)
    .join("");
  const ranged = mode === "ranged";
  const heavy = weapon.class === "heavy";
  const melee = mode === "melee";
  return `<div class="only-war ow-attack-dialog">
  <label>${L("OW.Slice.input.action")}<select name="action" data-action-value>${actionOptions}</select></label>
  ${ranged ? `<label>${L("OW.Slice.input.distance")}<input type="number" name="distance" min="0" step="any" value="${distance ?? ""}" ${distance === null ? "required" : ""}></label>` : ""}
  <label>${L("OW.Slice.input.aim")}<select name="aim">${aimOptions}</select></label>
  ${heavy ? `<label><input type="checkbox" name="braced"> ${L("OW.Slice.input.braced")}</label>` : ""}
  <label><input type="checkbox" name="engagedWithTarget" ${melee ? "checked" : ""}> ${L("OW.Slice.input.engagedWithTarget")}</label>
  <label><input type="checkbox" name="engagedOther"> ${L("OW.Slice.input.engagedOther")}</label>
  <label>${L("OW.Slice.input.otherModifier")}<input type="number" name="otherModifier" value="0" step="1"></label>
</div>`;
}

/**
 * Разбор формы в `AttackInput` (п. 2.1). Пустое `distance` у дальнего боя остаётся пустым —
 * обязательность проверяет браузер по `required` (⚙️ A6); неизвестное действие — ошибка формы.
 * @rule OW-UI-ATTACK-SLICE
 * @param {HTMLFormElement} form форма диалога
 * @param {{mode: string, actions: string[]}} c
 * @returns {object} `AttackInput`
 * @throws {RangeError} действие вне `actions`
 * @internal
 */
export function parseAttackForm(form, { mode, actions }) {
  const data = new FormData(form);
  const action = String(data.get("action") ?? "");
  if (!actions.includes(action)) throw new RangeError(`действие вне списка: ${action}`);
  const input = {
    action,
    aim: Number(data.get("aim") ?? 0) || 0,
    braced: data.get("braced") === "on",
    engagedWithTarget: data.get("engagedWithTarget") === "on",
    engagedOther: data.get("engagedOther") === "on",
    otherModifier: Number(data.get("otherModifier") ?? 0) || 0,
  };
  if (mode === "ranged") {
    const raw = String(data.get("distance") ?? "").trim();
    if (raw !== "") input.distance = Number(raw);
  }
  return input;
}

/**
 * Диалог `DialogV2` (п. 3.1 шаг 4). Отмена диалога — `null` (выход без последствий).
 * @rule OW-UI-ATTACK-SLICE
 * @param {{weapon: object, mode: string, actions: string[], distance: number|null}} c
 * @returns {Promise<object|null>} `AttackInput` или `null`
 */
export async function showAttackDialog({ weapon, mode, actions, distance }) {
  const content = attackFormHTML({ weapon, mode, actions, distance });
  const cfg = {
    window: { title: game.i18n.localize("OW.Slice.attackTitle") },
    content,
    buttons: [
      {
        action: "attack",
        icon: "fas fa-crosshairs",
        label: game.i18n.localize("OW.Slice.attack"),
        callback: (event, button) => parseAttackForm(button.form, { mode, actions }),
      },
      {
        action: "cancel",
        icon: "fas fa-ban",
        label: game.i18n.localize("OW.Slice.cancel"),
        callback: () => null,
      },
    ],
  };
  const result = await foundry.applications.api.DialogV2.wait(cfg);
  // v14: обработчик вернул null → wait отдаёт идентификатор кнопки ("cancel"); закрытие окна → null.
  // Всё, что не объект AttackInput, — отмена (п. 3.1 шаг 4, прогон 2).
  return result && typeof result === "object" ? result : null;
}

/**
 * Расстояние между токенами по умолчанию (п. 3.1 шаг 4, ⚙️ A6): `canvas.grid.measurePath`
 * между центрами токенов атакующего и цели, если оба на текущей сцене; иначе `null`
 * (поле пустое и обязательное). Имена API `canvas.grid.measurePath` / `game.user.targets`
 * сверяются с исходниками установленной v14 (§1 `FOUNDRY_V14_PITFALLS.md`).
 * @rule OW-UI-ATTACK-SLICE
 * @param {object} attackerDoc документ актёра атакующего
 * @param {object} defenderDoc документ актёра цели
 * @returns {number|null} расстояние в метрах или `null`
 */
export function defaultDistance(attackerDoc, defenderDoc) {
  // v14: токены текущей сцены — getActiveTokens() (свойства Actor.tokens нет — ревью Q-252 F-08)
  const [at] = attackerDoc.getActiveTokens?.() ?? [];
  const [dt] = defenderDoc.getActiveTokens?.() ?? [];
  if (!canvas || !at || !dt) return null;
  try {
    const path = canvas.grid.measurePath([at.center, dt.center]);
    return path?.distance ?? null;
  } catch {
    return null;
  }
}
