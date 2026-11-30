# AGENTS.md — Игровая система Only War для Foundry VTT v14

Единый системный контракт и архитектурный регламент для всех ИИ-агентов (Arena Agent Mode, Claude Code, Cursor, Codex, Roo Code, GitHub Copilot), работающих в этом репозитории.

> **Целевая платформа:** строго **Foundry Virtual Tabletop v14** (`minimum: "14"`, `verified: "14.369"`).  
> Большая часть кода в обучающей выборке LLM относится к версиям Foundry v9–v12 (а часть советов — к переходной v13). Перед написанием любого файла сверяйся со справочниками в `.agents/skills/` и таблицей правил ниже.

---

## 1. Источники истины (в порядке приоритета)

1. **Книги правил в корне репозитория и глоссарий:**
   - `Only_War_Core_Rulebook_Rus (5) (1) (1).pdf` — Базовая книга правил Only War (включая Набор Мастера и Эррату 1.0).
   - `Дополнения.pdf` — три книги дополнений: *«Молот Императора»* (стр. 1–9), *«Щит Человечества»* (стр. 9–17) и *«Братья по оружию»* (стр. 17–27: Воины Империума, Псайкана Милитарум, Жизнь гвардейца, Аэронавтика Империалис).
   - [`docs/GLOSSARY.md`](docs/GLOSSARY.md) — канонические русские термины перевода, сокращения и системные ключи (`ws`…`fel`, 19 склонностей, 28 умений и т.д.). **Никогда не подменяй термины перевода «по памяти»** (например, пиши *Выносливость*, а не «Стойкость»; *Товарищество*, а не «Общительность»; *Праведный гнев*, а не «Праведная ярость»; *Среднее/Высшее качество*, а не «Обычное/Лучшее»).
2. **Утверждённая архитектура данных и мастер-план проекта:**
   - [`docs/data-architecture.md`](docs/data-architecture.md) — все подтипы `Actor` (4) и `Item` (14), схемы `TypeDataModel`, фазы `ActiveEffect` и математические формулы правил. Любое изменение схемы сначала фиксируется в `docs/data-architecture.md`.
   - [`docs/MASTER_DEVELOPMENT_PLAN.md`](docs/MASTER_DEVELOPMENT_PLAN.md) — полный сводный план разработки Этапов 7–12 (`v0.7.0` → `v1.0.0`): 100% автоматизация правил, талантов, черт, приказов, инвентаря, псайканы, техники, среды, укрытий, полка, 5 тактических HUD, Штаба Операций и Командования, Мастерской ГМа и Картографического Штаба «Tactica Imperialis».
3. **Локальные верифицированные справочники Foundry VTT v14 (build 14.369):**
   - [`.agents/skills/foundry-v14-system/SKILL.md`](.agents/skills/foundry-v14-system/SKILL.md) и `references/` (`v14-changes.md`, `manifest.md`, `data-models.md`, `documents.md`, `sheets-appv2.md`, `active-effects.md`, `rolls-chat.md`).
   - [`.agents/skills/foundry-vtt-dev/SKILL.md`](.agents/skills/foundry-vtt-dev/SKILL.md) и `references/` (`applications-v2.md`, `data-models.md`, `dice-chat-combat.md`, `canvas.md`, `manifest-and-packaging.md`, `testing.md`).

---

## 2. Жёсткие правила API Foundry VTT v14 (v14 vs Legacy)

| Область | Строго использовать в v14 | ЗАПРЕЩЕНО (Legacy v9–v13) |
|---|---|---|
| **Схемы данных** | `system.json -> documentTypes` (с `htmlFields` и `gmOnlyFields`) + классы `foundry.abstract.TypeDataModel` со `static defineSchema()`, регистрация в `CONFIG.Actor.dataModels` / `CONFIG.Item.dataModels` | `template.json` (депрецирован в v14) |
| **Доступ к данным** | `doc.system.*`; хранимые исходники — `doc.system._source.*`; производные расчёты — строго в `prepareDerivedData()` | `doc.data.data.*`, запись вычисляемых полей в БД |
| **Листы и окна** | `HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2)` и `ItemSheetV2`, `ApplicationV2`, `DialogV2`; `static DEFAULT_OPTIONS` (`tag: "form"`, `classes: ["only-war", "standard-form", ...]`, `actions`), `static PARTS`, `static TABS`, `async _prepareContext(options)` | `Application`, `FormApplication`, `ActorSheet`, `ItemSheet` (AppV1), `defaultOptions`, `getData()`, `activateListeners()` |
| **DOM и события** | Нативный DOM (`this.element.querySelector`, `this.element.ownerDocument` для поддержки `detachWindow`), `data-action="..."` | jQuery (`$(...)`, `html.find(...)`), глобальный `document` внутри методов окон |
| **Регистрация листов** | `foundry.applications.apps.DocumentSheetConfig.registerSheet(...)` | `Actors.registerSheet(...)`, `Items.registerSheet(...)` |
| **Утилиты и шаблоны** | `foundry.utils.mergeObject`, `foundry.utils.deepClone`, `foundry.utils.randomID`, `foundry.applications.handlebars.loadTemplates` / `renderTemplate`, `await foundry.applications.ux.TextEditor.implementation.enrichHTML(...)` | Глобальные `mergeObject`, `duplicate`, `randomID`, `loadTemplates`, `renderTemplate`, `TextEditor.enrichHTML`, TinyMCE |
| **Операторы `update()`** | Глобальные операторы v14 `_del` и `_replace(val)` (`foundry.data.operators`) | Синтаксис ключей `"-=key": null` и `"==key": val` |
| **Броски и чат** | `await roll.evaluate()`, отправка с `{ messageMode }` (`public`/`gm`/`blind`/`self`/`ic`), настройка `core.messageMode`, хук `renderChatMessageHTML`, `ChatLog.CHAT_COMMANDS` | Синхронные броски, `rollMode`, `CONST.DICE_ROLL_MODES`, хук `renderChatMessage`, `ChatLog.MESSAGE_PATTERNS` |
| **Active Effects V2** | Изменения строго в `effect.system.changes`, строковый `type` (`"add"`, `"subtract"`, `"multiply"`, `"upgrade"`, `"downgrade"`, `"override"`, `"custom"`), `phase` (`"initial"` / `"final"`). `CONFIG.statusEffects` — объект с ключами по `id` | `effect.changes`, числовой `mode` / `CONST.ACTIVE_EFFECT_MODES`, удалённый в v14 `CONFIG.ActiveEffect.legacyTransferral` |
| **Шаблоны площадей** | `RegionDocument` / слой Scene `Regions` (для `Взрыва (X)`, `Распыляющего`, `Дымового`) | `MeasuredTemplate` / `MeasuredTemplateDocument` (удалены в v14!) |
| **Локализация** | `game.i18n.localize(key, data)` (или глобальный алиас `_loc(key, data)`), `static LOCALIZATION_PREFIXES` на `TypeDataModel`, ключи `TYPES.Actor.<type>` и `TYPES.Item.<type>` | `game.i18n.format(...)` (слит в `localize` в v14), захардкоженные русские/английские строки в JS/HBS |

---

## 3. Архитектурная маршрутизация по слоям

Перед любой правкой определи, к какому слою относится задача, и **не смешивай ответственность слоёв**:

```text
Config (module/config.mjs)
  ──▶ Data Models (module/data/**)          [схемы полей, миграции, prepareBaseData / prepareDerivedData]
        ──▶ Documents (module/documents/**) [getRollData, ActiveEffect#isSuppressed, CRUD-хуки, экипировка]
              ──▶ Rules & Dice (module/dice/**, module/canvas/**) [к100, DoS/DoF, урон, криты, варп, Regions]
                    ──▶ Presentation (module/applications/**, templates/**, styles/**) [AppV2 листы, диалоги, чат]
                          ──▶ Content & Compendiums (packs/_source/**, tools/**) [парсеры PDF, сборка LevelDB]
```

- Шаблоны `.hbs` содержат **только отображение подготовленного контекста** и атрибуты `data-action` / `name="system.*"` — никаких математических вычислений правил внутри шаблонов.
- CSS-правила изолируются под корневым селектором `.only-war` и опираются на CSS-переменные Foundry v14 (`.theme-dark` / `.theme-light`).
- Структурный код (имена файлов в `kebab-case.mjs`, имена классов, ключи полей схем) пишется на английском языке; пользовательский интерфейс локализуется через `lang/ru.json` и `lang/en.json` с **полным паритетом ключей**.

---

## 4. Правила работы с компендиумами (`packs/`)

1. **ЗАПРЕЩЕНО** редактировать бинарные файлы баз LevelDB в `packs/<name>/` вручную.
2. Единственный источник данных компендиумов — JSON-исходники в `packs/_source/<pack-name>/`.
3. Каждый документ в `packs/_source/` обязан соответствовать схеме своего `TypeDataModel` из `docs/data-architecture.md` и содержать:
   - валидный 16-символьный алфавитно-цифровой `_id` (`/^[A-Za-z0-9]{16}$/`, генерируемый детерминированно от `pack:slug`);
   - корректный `_key` (`!items!<_id>`, `!actors!<_id>`, `!journal!<_id>`, `!tables!<_id>`);
   - валидный объект `_stats` с числовыми `createdTime` и `modifiedTime` (обязательны в Foundry v14).
4. Сборка в LevelDB выполняется скриптом на базе `@foundryvtt/foundryvtt-cli` (`compilePack`).

---

## 5. Регламент работы и обязательная валидация

### Порядок переноса
1. **Data Architecture:** согласование подтипов и схем в `docs/data-architecture.md`.
2. **Data Models & Documents:** реализация `TypeDataModel`, классов документов и unit-тестов производных формул.
3. **Dice, Combat & ApplicationV2 Sheets:** механика бросков, чата, Regions и листов персонажей/предметов/техники/полка.
4. **Compendiums & Wizards:** детерминированный перенос контента из PDF (сначала `Core Rulebook`, затем `Дополнения.pdf`) и пошаговые мастера создания/прокачки.

### Команды проверки (обязательны перед коммитом любого кода системы)

```bash
# 1. Проверка синтаксиса всех ES-модулей
find . -name "*.mjs" -not -path "./.agents/*" -not -path "./node_modules/*" -exec node --check {} +

# 2. Статический линтер Foundry VTT v14 (из скилла foundry-vtt-dev)
node .agents/skills/foundry-vtt-dev/scripts/fvtt-lint.mjs .

# 3. Проверка манифеста, соответствия documentTypes <-> dataModels, htmlFields и отсутствия legacy API
python3 .agents/skills/foundry-v14-system/scripts/check_system.py .

# 4. Модульные тесты правил и паритета ключей локализации (после инициализации package.json)
npm test
```

Все ошибки (`ERROR`) линтеров и тестов должны быть равны **0** до завершения задачи.
