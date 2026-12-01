import { ONLY_WAR } from "../../config.mjs";
import { placeAreaRegion } from "../../canvas/regions.mjs";
import { computeScatterOffset } from "../../helpers/weapon-qualities.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

// Real weapon profiles: Mole mortar (core Table 6-9), Earthshaker (core, Basilisk), Manticore standard rocket
// and the Master of Ordnance «Artillery Signal» strike («Дополнения»). `indirect` = Indirect (X); 0 = no scatter.
export const BARRAGE_PRESETS = Object.freeze({
  mortar: { label: "Миномёт «Крот»", shells: 1, radius: "4", damageFormula: "2d10+2", penetration: 2, indirect: 2, qualities: "Неточное, Шоковое" },
  earthshaker: { label: "Пушка «Сотрясатель»", shells: 1, radius: "20", damageFormula: "4d10+10", penetration: 8, indirect: 5, qualities: "Оглушающее (3)" },
  manticore: { label: "«Мантикора», стандартные ракеты", shells: 4, radius: "15+1d10", damageFormula: "4d10+12", penetration: 12, indirect: 4, qualities: "Оглушающее (5)" },
  artillerySignal: { label: "Сигнал артиллерии (удар)", shells: 1, radius: "2d10+5", damageFormula: "3d10+10", penetration: 16, indirect: 0, qualities: "Оглушающее (3)" }
});

/**
 * Stage 11 — GM Command Console & Battlefield Director (`ApplicationV2`):
 * - Live Platoon/Squad Matrix (Wounds, Crits, Fatigue, Fate, Insanity, Corruption, Soak, Passive Awareness);
 * - 1-Click Blind Group Rolls (`Awareness`, `Stealth`, `Psyniscience`, `Scholastic Lore`);
 * - 1-Click `Request Roll` Chat Cards (`Fear 1–4`, `Pinning`, `Gas Toughness`, `Blast Dodge`);
 * - Battlefield Director: Multi-shell Artillery/Airstrike Barrage with per-shell Scatter + 1-Click Hazard Regions!
 */
export default class GmCommandConsoleApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "ow-gm-command-console",
    classes: ["only-war", "ow-sheet", "ow-gm-console"],
    tag: "div",
    position: { width: 880, height: 720 },
    window: {
      icon: "fa-solid fa-satellite",
      title: "ONLY_WAR.GM.consoleTitle",
      resizable: true
    },
    actions: {
      blindGroupRoll: GmCommandConsoleApp.#onBlindGroupRoll,
      postRequestRoll: GmCommandConsoleApp.#onPostRequestRoll,
      fireArtilleryBarrage: GmCommandConsoleApp.#onFireArtilleryBarrage,
      placeHazardZone: GmCommandConsoleApp.#onPlaceHazardZone,
      openActorSheet: GmCommandConsoleApp.#onOpenActorSheet
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/gm/gm-command-console.hbs",
      scrollable: [""]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.config = ONLY_WAR;
    context.barrages = Object.entries(BARRAGE_PRESETS).map(([key, b]) => ({ key, ...b }));

    const squadActors = [...(globalThis.game?.actors ?? [])].filter(a => a.type === "character");
    context.squadRows = squadActors.map(a => ({
      id: a.id,
      name: a.name,
      wounds: `${a.system.wounds.value}/${a.system.wounds.max}`,
      critical: a.system.wounds.critical,
      fatigue: `${a.system.fatigue.value}/${a.system.fatigue.max}`,
      fate: `${a.system.fate.value}/${a.system.fate.max}`,
      insanity: a.system.insanity.points,
      corruption: a.system.corruption.points,
      bodySoak: a.system.armour?.body?.totalSoak ?? 0,
      passiveAwareness: a.getSkillTarget?.("awareness")?.target ?? a.system.characteristics?.per?.total ?? 30,
      comrade: a.system.comrade?.name || "—"
    }));
    return context;
  }

  static async #onBlindGroupRoll(_event, target) {
    const skillKey = target.dataset.skill || "awareness";
    const chars = [...(globalThis.game?.actors ?? [])].filter(a => a.type === "character");
    const lines = [];
    for (const c of chars) {
      const sk = c.getSkillTarget(skillKey);
      const r = await new Roll("1d100").evaluate();
      const pass = r.total <= sk.target;
      lines.push(`<li><strong>${c.name}:</strong> ${r.total} / ${sk.target} — ${pass ? "✅" : "❌"}</li>`);
    }
    const gmIds = globalThis.game?.users?.filter?.(u => u.isGM)?.map(u => u.id) ?? [];
    await ChatMessage.implementation.create({
      whisper: gmIds,
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>Тайная проверка взвода (${skillKey})</h3></header><ul>${lines.join("")}</ul></div>`
    });
  }

  static async #onPostRequestRoll(_event, target) {
    const reqType = target.dataset.req || "pinning";
    const labels = {
      fear1: "Проверка Страха (1) — Заурядная (+0)",
      fear2: "Проверка Страха (2) — Трудно (−10)",
      fear3: "Проверка Страха (3) — Очень трудно (−20)",
      fear4: "Проверка Страха (4) — Кошмарно (−30)",
      pinning: "Проверка Силы Воли от Подавления огнём",
      gas: "Проверка Выносливости против Газа / Токсина",
      blastDodge: "Проверка Уклонения от Взрыва"
    };
    await ChatMessage.implementation.create({
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>++ ТРЕБУЕТСЯ ПРОВЕРКА ОТДЕЛЕНИЯ ++</h3></header><p><strong>${labels[reqType] ?? reqType}</strong></p></div>`
    });
  }

  static async #onFireArtilleryBarrage() {
    const key = this.element?.querySelector("[name='barrageKey']")?.value || "mortar";
    const preset = BARRAGE_PRESETS[key] ?? BARRAGE_PRESETS.mortar;
    const crewBs = Math.max(1, Number(this.element?.querySelector("[name='barrageCrewBs']")?.value || 30));
    const baseOrigin = { x: 1000, y: 1000 };
    const lines = [];

    for (let i = 0; i < preset.shells; i += 1) {
      const radiusRoll = await new Roll(preset.radius).evaluate();
      let sc = { dxMeters: 0, dyMeters: 0, finalDistanceMeters: 0, directionLabel: "" };
      let outcome = "";
      if (preset.indirect > 0) {
        // Indirect fire at a point the crew cannot see: BS −10. Hit → d10 − BS bonus; miss → Xd10 m.
        const attack = await new Roll("1d100").evaluate();
        const hit = attack.total <= crewBs - 10;
        const dirRoll = await new Roll("1d10").evaluate();
        if (hit) {
          sc = computeScatterOffset({ directionRoll: dirRoll.total, indirectHit: true, ballisticBonus: Math.floor(crewBs / 10) });
        } else {
          const distRoll = await new Roll(`${preset.indirect}d10`).evaluate();
          sc = computeScatterOffset({ directionRoll: dirRoll.total, distanceMeters: distRoll.total });
        }
        outcome = `${attack.total} — ${hit ? "попадание" : "промах"}, ${game.i18n.localize(sc.directionLabel)} ${sc.finalDistanceMeters} м`;
      }
      const pxScale = (globalThis.canvas?.grid?.size || 100) / (globalThis.canvas?.scene?.grid?.distance || 2);
      await placeAreaRegion({
        shapeType: "circle",
        radiusMeters: radiusRoll.total,
        origin: {
          x: Math.round(baseOrigin.x + sc.dxMeters * pxScale),
          y: Math.round(baseOrigin.y + sc.dyMeters * pxScale)
        },
        color: "#dc2626",
        label: `${preset.label} #${i + 1}`
      });
      lines.push(`<li>#${i + 1}: Взрыв (${radiusRoll.total})${outcome ? ` • ${outcome}` : ""}</li>`);
    }
    await ChatMessage.implementation.create({
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>++ ${preset.label} ×${preset.shells} ++</h3></header><p>Урон: ${preset.damageFormula} В • ББ ${preset.penetration} • ${preset.qualities}${preset.indirect ? ` • Навесное (${preset.indirect}) • ДБ расчёта ${crewBs}` : ""}</p><ul>${lines.join("")}</ul></div>`
    });
  }

  static async #onPlaceHazardZone(_event, target) {
    const hz = target.dataset.hazard || "minefield";
    const colors = { minefield: "#ef4444", promethiumFire: "#f97316", toxicGas: "#22c55e", smoke: "#94a3b8" };
    await placeAreaRegion({
      shapeType: "circle",
      radiusMeters: 6,
      color: colors[hz] || "#ef4444",
      label: hz
    });
  }

  static #onOpenActorSheet(_event, target) {
    const actor = globalThis.game?.actors?.get?.(target.dataset.actorId);
    actor?.sheet?.render({ force: true });
  }
}
