import { SYSTEM_ID } from "../config.mjs";

/**
 * Запуск миграций данных мира. Вызывается в `ready` только активным ГМом.
 * Фаза 0: миграций ещё нет — только запоминаем версию системы.
 */
export async function runMigrations() {
  const current = game.system.version;
  const stored = game.settings.get(SYSTEM_ID, "systemMigrationVersion");
  if (stored === current) return;
  // Здесь появятся шаги миграций по версиям (ARCHITECTURE.md, migrations/<версия>.mjs).
  await game.settings.set(SYSTEM_ID, "systemMigrationVersion", current);
}
