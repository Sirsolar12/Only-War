# Инструкции для GitHub Copilot

Репозиторий: перенос НРИ **Only War** в **Foundry VTT v14** (система `only-war`, код в `system/`).

Полный контракт находится в [`AGENTS.md`](../AGENTS.md). Ниже приведена выжимка для автодополнения и Copilot Chat.

- Пиши JavaScript ES-модули (`.mjs`) с JSDoc. Комментарии к правилам пиши на русском, идентификаторы на английском.
- Данные описывай через `foundry.abstract.TypeDataModel` + `defineSchema()`. `template.json` не используй.
- Листы строй на `HandlebarsApplicationMixin(ActorSheetV2|ItemSheetV2)` со `static DEFAULT_OPTIONS/PARTS/TABS/actions`. Не используй `getData`, `activateListeners`, jQuery.
- Диалоги делай через `foundry.applications.api.DialogV2`. Регистрацию листов — через `foundry.applications.apps.DocumentSheetConfig.registerSheet`.
- В чат отправляй через `roll.toMessage(data, { messageMode })`. Не используй `rollMode`.
- Active Effects: изменения хранятся в `effect.system.changes`, `type` задаётся строкой. `legacyTransferral` не упоминай.
- Видимый текст бери только из `lang/ru.json` / `lang/en.json` (ключи `OW.*`).
- `NumberField` объявляй всегда с `{ required: true, nullable: false, integer: true, initial }`.
- Механики Only War реализуются только по проверенным карточкам `rules-spec/` (JSDoc `@rule OW-…`); числа и условия — только из цитат карточки, не по памяти.
- Цель — полная автоматизация. Действия идут через конвейер `module/automation/pipeline.mjs`, эффекты предметов описываются декларативно в `system.rules`, без `eval`. См. `.agents/AUTOMATION.md`.
