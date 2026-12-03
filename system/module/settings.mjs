import { SYSTEM_ID } from "./config.mjs";

/** Регистрация настроек мира. Вызывается в `init`. */
export function registerSettings() {
  game.settings.register(SYSTEM_ID, "systemMigrationVersion", {
    name: "OW.Setting.systemMigrationVersion.name",
    scope: "world",
    config: false,
    type: String,
    default: ""
  });
}
