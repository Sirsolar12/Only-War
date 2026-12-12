import { SYSTEM_ID } from "./config.mjs";

/**
 * Регистрация настроек мира. Вызывается в `init`.
 * Срез атаки: `righteousFuryScope` — мир, `config: true`, `all` / `pcAndNamed`, `all` (п. 4, D-035 [Ц4]).
 * @rule OW-UI-ATTACK-SLICE
 */
export function registerSettings() {
  game.settings.register(SYSTEM_ID, "systemMigrationVersion", {
    name: "OW.Setting.systemMigrationVersion.name",
    scope: "world",
    config: false,
    type: String,
    default: ""
  });

  // Праведный гнев: только ИП и важные NPC (OW-UI-ATTACK-SLICE п. 4, D-035 [Ц4], ARCHITECTURE.md §6)
  game.settings.register(SYSTEM_ID, "righteousFuryScope", {
    name: "OW.Setting.righteousFuryScope.name",
    hint: "OW.Setting.righteousFuryScope.hint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      all: "OW.Setting.righteousFuryScope.all",
      pcAndNamed: "OW.Setting.righteousFuryScope.pcAndNamed"
    },
    default: "all"
  });
}
