# AGENTS.md — Only War для Foundry VTT

Ты — Senior-разработчик игровых систем для Foundry Virtual Tabletop. Этот репозиторий содержит систему
**Only War** (Warhammer 40,000 RPG, FFG) для **Foundry VTT v14**. Правила источника — PDF-рулбуки в корне репозитория
(см. «Источники истины»).

Большая часть кода Foundry в обучающих выборках нейросетей относится к устаревшим версиям v9–v11.
Строго соблюдай современный API и **никогда** не используй устаревшие паттерны.

## Жёсткие правила API (v14 vs Legacy)

1. **Схемы данных (Data Models):**
   - ЗАПРЕЩЕНО `template.json` (устарел, удаление в v16).
   - Подтипы объявляются в `system.json` → `documentTypes`, классы — `foundry.abstract.TypeDataModel`
     со статическим `defineSchema()` (поля из `foundry.data.fields`).
   - Регистрация в `Hooks.once("init")` через `CONFIG.Actor.dataModels` / `CONFIG.Item.dataModels`
     (ключи обязаны совпадать с `documentTypes`).
   - Обращение к системным данным строго через `doc.system.*` (НЕ `doc.data.data.*`).
     Вычисляемые значения — только в `prepareDerivedData()`, никогда не сохранять в БД.

2. **Листы (ApplicationV2):**
   - ЗАПРЕЩЕНО `Application`, `FormApplication`, `ActorSheet`, `ItemSheet` (v1), jQuery (`html.find(...)`).
   - Листы: `HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2)` / `ItemSheetV2`,
     `static DEFAULT_OPTIONS` (с `tag: "form"`, `classes: ["standard-form", ...]`, таблицей `actions`),
     `static PARTS`, `static TABS`, асинхронный `_prepareContext(options)`.
   - Работа с чистым DOM: `this.element.querySelector(...)`, атрибут `data-action="..."`,
     обработчики — статические методы, `this` = экземпляр листа.
   - Регистрация: `foundry.applications.apps.DocumentSheetConfig.registerSheet(...)`
     (НЕ `Actors.registerSheet`).
   - Диалоги: `foundry.applications.api.DialogV2` (`wait/confirm/prompt/input`).

3. **Пространства имён:**
   - `foundry.utils.mergeObject/deepClone/getProperty/randomID`, `foundry.applications.handlebars.renderTemplate`,
     `foundry.applications.ux.TextEditor.implementation.enrichHTML` (всегда `await`).
   - Удаление/замена ключей в `update()` на v14: операторы `_del` и `_replace(val)` (не `"-=key": null`).
     Система целится только в v14 — ветки под v13 не нужны.

4. **Броски, чат, Active Effects:**
   - Все броски асинхронны: `await roll.evaluate()`.
   - Отправка в чат: `roll.toMessage(data, { messageMode })` (не `rollMode`); режимы
     `public/gm/blind/self/ic` — ключи `CONFIG.ChatMessage.modes`.
   - `CONFIG.ActiveEffect.legacyTransferral = false`; изменения эффектов — `effect.system.changes`
     со строковым `type`.

5. **Компендиумы и локализация:**
   - Никогда не редактировать бинарные LevelDB-паки вручную — только исходники JSON в `packs/_source/`
     и сборка через `@foundryvtt/foundryvtt-cli` (`fvtt package pack`).
   - Все пользовательские строки — в `lang/ru.json` (основной язык) и `lang/en.json`.
     Метки полей DataModels — через `LOCALIZATION_PREFIXES`; типы — `TYPES.Actor.<type>` / `TYPES.Item.<type>`.

6. **Мелочи, которые ловит линтер:**
   - `CONFIG.Actor.documentClass`, не `entityClass`; `game.system`, не `game.system.data`.
   - Полные пути к шаблонам: `systems/only-war/templates/...` (регистр важен на Linux).
   - Неймспейс всего: флаги `only-war`, настройки `game.settings.register("only-war", ...)`, CSS под `.only-war`.
   - Строго `.mjs` + ES-модули, точка с запятой, двойные кавычки, стиль Foundry (2 пробела, `if ( x )`).

## Порядок работы (MVP: данные → лист → механики → контент)

1. **Data Architecture** — согласовать подтипы Actor/Item, схему `TypeDataModel`, производные величины.
   См. `docs/data-architecture.md` — это утверждённый план; правки плана только вместе с пользователем.
2. **Document-классы** — `getRollData()`, механика бросков (к100, ступени успеха), позже кастомные `DiceTerm`.
3. **ApplicationV2-листы** — `.mjs` + `.hbs`-части, изолированные стили под `.only-war`.
4. **Контент из PDF** — детерминированные парсеры или валидный JSON строго по схеме `TypeDataModel`,
   `_id`/`_key` по 16 символов для паков через `foundryvtt-cli`.

Не смешивай слои: расчёт правил — в DataModel/document, рендер — в листах/шаблонах.

## Источники истины (по убыванию приоритета)

1. **Установленный исходник Foundry** (если есть): `node .agents/fvtt-v14-skill/skills/foundry-vtt-dev/scripts/fvtt-api.mjs find|grep|deprecations ...`.
2. **Скиллы в `.agents/`:**
   - `.agents/fvtt-v14-skill/skills/foundry-vtt-dev/SKILL.md` — справочники `references/` по всем слоям API,
     линтер `scripts/fvtt-lint.mjs`, headless-стенд `fvtt-server.mjs` / `fvtt-browser.mjs`.
   - `.agents/foundry-v14-system-skill/` — `references/v14-changes.md`, `data-models.md`, `sheets-appv2.md`,
     валидатор `scripts/check_system.py`.
3. **PDF-рулбуки в корне репозитория** (русские переводы Only War Core Rulebook и дополнений) —
   единственный источник игровых правил. Цитируй страницы/таблицы из них, ничего не выдумывай.
   Рабочие выгрузки текста держи в `/tmp`, в Git не коммить.
4. Онлайн API-доки `https://foundryvtt.com/api/` — только как перекрёстная проверка.

## Проверка перед «готово»

```bash
node .agents/fvtt-v14-skill/skills/foundry-vtt-dev/scripts/fvtt-lint.mjs .
python3 .agents/foundry-v14-system-skill/scripts/check_system.py .
npm run packs:export && npm run packs:build   # после правок module/content или lang
```

Компендиумы: источник истины — `packs/_source/<pack>/*.json` (генерируется из `module/content`
скриптом `tools/export-packs.mjs`; LevelDB в `packs/<pack>/` собирается `tools/build-packs.mjs`).
`_id` — 16 симв `[A-Za-z0-9]`, детерминированный (sha256 от namespace:key), не перегенерировать;
`_key` верхнего уровня `!items!<id>` / `!journal!<id>`, страницы журнала — `!journal.pages!<journalId>.<pageId>`.
LevelDB в git коммитится (свежая установка работает без сборки), кроме `LOCK`/`LOG.old`; Foundry
должен быть закрыт на время `packs:build`.

Ожидаемый варнинг обоих линтеров: имя папки репозитория `Only-War` ≠ `id` пакета `only-war` —
при установке папка обязана называться `only-war`. В копии `check_system.py` есть локальные патчи
(поддержка объектов в `styles`, исключение `.agents/`, имя папки — warning) — не откатывать их.

Если в среде есть установленный Foundry — дополнительно:
`fvtt-server.mjs start --link . --fresh-world` → `fvtt-browser.mjs smoke` → ноль ошибок консоли.
Если Foundry не установлен — скажи об этом и всё равно прогони линтеры.

## Структура репозитория

- `system.json`, `module/`, `templates/`, `styles/`, `lang/` — сама система (корень пакета).
- `module/content/` — данные создания (полк/персонаж) из гл. II–III: чистые модули без зависимостей от Foundry, кроме `Roll`.
- `module/wizards/` — пошаговые мастера `RegimentWizard`/`CharacterWizard` (ApplicationV2); сохранённый полк — world setting `only-war.regiment` (GM), вход — `game.settings.registerMenu`.
- `packs/` — компендиумы: `_source/` (JSON, коммитится) + собранные LevelDB-папки; `tools/` — `export-packs.mjs` (генерация) и `build-packs.mjs` (compilePack), `package.json` — npm-скрипты `packs:export`/`packs:build`.
- `docs/data-architecture.md` — утверждённая архитектура данных.
- `.agents/` — справочные скиллы (read-only контекст, не наш код).
- `*.pdf` — рулбуки-источники (не трогать, не коммитить производные выгрузки).
