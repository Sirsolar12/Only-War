/**
 * Stage 12 — Hotbar Macro Drop Integration (`hotbarDrop` hook & smart executor).
 * Dragging any Weapon, Skill, Psychic Power, Order, or Consumable onto Macro Hotbar slots `1–0`
 * generates an intelligent `script` Macro with the item's Grimdark SVG icon!
 */

export function buildHotbarMacroScript({ itemName = "", itemType = "weapon" } = {}) {
  const safeName = String(itemName).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const safeType = String(itemType).replace(/"/g, "");
  return `game.onlyWar.executeHotbarMacro({ itemName: "${safeName}", itemType: "${safeType}" });`;
}

export async function executeHotbarMacro({ itemName = "", itemType = "" } = {}) {
  const speaker = globalThis.ChatMessage?.implementation?.getSpeaker?.() ?? {};
  const actor = (speaker.token ? globalThis.game?.actors?.tokens?.[speaker.token] : null)
    ?? (speaker.actor ? globalThis.game?.actors?.get?.(speaker.actor) : null)
    ?? globalThis.canvas?.tokens?.controlled?.[0]?.actor
    ?? globalThis.game?.user?.character
    ?? null;

  if (!actor) {
    globalThis.ui?.notifications?.warn(globalThis.game?.i18n?.localize?.("ONLY_WAR.HUD.selectTokenHint") || "Select a token.");
    return null;
  }

  const item = [...(actor.items ?? [])].find(
    i => i.name === itemName && (!itemType || i.type === itemType)
  ) ?? [...(actor.items ?? [])].find(i => i.name === itemName);

  if (!item) return null;

  if (item.type === "weapon") return actor.rollWeapon(item.id);
  if (item.type === "psychicPower") return actor.rollPower(item.id);
  if (item.type === "skill") return actor.rollSkill(item.system?.slug || item.name);
  if (item.type === "order") return actor.toggleOrderEffect ? actor.toggleOrderEffect(item) : item.roll();
  if (item.type === "gear") return actor.useConsumableOrGadget ? actor.useConsumableOrGadget(item.id) : item.postToChat();
  return item.roll ? item.roll() : item.postToChat();
}

export function registerHotbarDropHook() {
  if (!globalThis.Hooks) return;

  Hooks.on("hotbarDrop", (_bar, data, slot) => {
    if (data?.type !== "Item" || !data?.uuid) return true;
    (async () => {
      const item = await fromUuid(data.uuid);
      if (!item) return;
      const command = buildHotbarMacroScript({ itemName: item.name, itemType: item.type });
      let macro = [...(globalThis.game?.macros ?? [])].find(m => m.name === item.name && m.command === command);
      if (!macro) {
        macro = await Macro.implementation.create({
          name: item.name,
          type: "script",
          img: item.img || "systems/only-war/assets/icons/lasgun.svg",
          command,
          flags: { "only-war": { itemMacro: true } }
        });
      }
      if (macro && globalThis.game?.user?.assignHotbarMacro) {
        await game.user.assignHotbarMacro(macro, slot);
      }
    })();
    return false;
  });
}
