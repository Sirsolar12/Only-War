import { toggleTokenTacticalAuras } from "../../canvas/tactical-auras.mjs";

/**
 * Stage 11 — Native Foundry VTT v14 `TokenHUD` & `CombatTracker` Extensions (`HTMLElement` only, zero jQuery!).
 * - `renderTokenHUD`: Quick Cover AP `[0 / 4 / 8 / 16 / 32]` presets + Tactical Aura Rings (`10m` / `Command`) toggle!
 * - `renderCombatTracker`: Remaining Reactions pips, Stance/Delay badge, Horde Magnitude badge, Aircraft Altitude badge!
 */
export function registerTokenAndCombatHudHooks({ getCockpitHud = () => null, getSquadHud = () => null } = {}) {
  if (!globalThis.Hooks) return;

  Hooks.on("controlToken", (token, controlled) => {
    const hud = getCockpitHud();
    if (hud?.rendered) {
      hud.bindActor(controlled ? token.actor : null);
    }
  });

  Hooks.on("renderTokenHUD", (app, element) => {
    const root = element instanceof HTMLElement ? element : element?.[0];
    const actor = app?.object?.actor;
    if (!root || !actor) return;

    const bar = document.createElement("div");
    bar.className = "ow-token-hud-bar";

    if (actor.system?.combatState) {
      for (const ap of [0, 4, 8, 16, 32]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "control-icon";
        btn.textContent = `${ap}`;
        btn.title = `Cover ${ap} AP`;
        btn.addEventListener("click", async ev => {
          ev.preventDefault();
          await actor.update({ "system.combatState.coverAp": ap });
        });
        bar.appendChild(btn);
      }
    }

    const auraBtn = document.createElement("button");
    auraBtn.type = "button";
    auraBtn.className = "control-icon";
    auraBtn.innerHTML = '<i class="fa-solid fa-bullseye"></i>';
    auraBtn.title = "10m Cohesion / Command Auras";
    auraBtn.addEventListener("click", ev => {
      ev.preventDefault();
      toggleTokenTacticalAuras(app.object);
    });
    bar.appendChild(auraBtn);

    const colRight = root.querySelector(".col.right") ?? root;
    colRight.appendChild(bar);
  });

  Hooks.on("renderCombatTracker", (_app, element) => {
    const root = element instanceof HTMLElement ? element : element?.[0];
    if (!root || !globalThis.game?.combat) return;

    for (const row of root.querySelectorAll(".combatant[data-combatant-id]")) {
      const cId = row.dataset.combatantId;
      const combatant = game.combat.combatants.get(cId);
      const actor = combatant?.actor;
      if (!actor) continue;

      const badgeWrap = document.createElement("span");
      badgeWrap.className = "ow-ct-badges";

      if (actor.system?.combatState) {
        const avail = actor.system.combatState.availableReactions ?? 1;
        badgeWrap.textContent = ` ⚡${avail}`;
      }
      if (actor.type === "npc" && actor.system.horde?.isHorde) {
        badgeWrap.textContent += ` [Орда ${actor.system.horde.magnitude.value}]`;
      }
      if (actor.type === "vehicle" && actor.system.isAircraft) {
        badgeWrap.textContent += ` [${actor.system.flight.altitude}]`;
      }

      const nameEl = row.querySelector(".token-name h4, .token-name");
      if (nameEl && !nameEl.querySelector(".ow-ct-badges")) {
        nameEl.appendChild(badgeWrap);
      }
    }

    const sq = getSquadHud();
    if (sq?.rendered) sq.render();
  });
}
