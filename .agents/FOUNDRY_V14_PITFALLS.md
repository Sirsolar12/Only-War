# Ловушки Foundry VTT v14

Цель системы — **v14 (14.369)**. Обучающие данные моделей переполнены кодом v9–v11, поэтому «уверенный» ответ по памяти часто оказывается устаревшим. Здесь собраны типичные ошибки и правильные замены. Сводная таблица запретов — в `AGENTS.md` §4.

## 1. Как проверить API, а не угадать

1. Исходники установленной версии: `resources/app/client/**`, `resources/app/common/**`. Ищи `export class X`, `static DEFAULT_OPTIONS`, `logCompatibilityWarning`.
2. Скилл `fvtt-v14-skill`: `node scripts/fvtt-api.mjs find <Name>`, `... deprecations`, `... hooks` (нужны Node ≥ 24 и путь к Foundry).
3. Скилл `foundry-v14-system-skill`: `references/v14-changes.md`, `references/*.md`.
4. MCP Context7.
5. Открой консоль (F12) в тестовом мире. Каждое предупреждение `Deprecated since vX, until vY` считается ошибкой, которую нужно исправить.

## 2. Манифест

- `id` = `only-war` = имя папки. `version` задаётся в semver.
- `compatibility: { "minimum": "14", "verified": "14.369" }`. Поле `maximum` не ставим.
- `documentTypes` обязателен (`template.json` не используем). Ключ каждого подтипа должен совпадать с ключом в `CONFIG.<Doc>.dataModels`.
- `esmodules: ["only-war.mjs"]`, `styles: [{ "src": "styles/only-war.css", "layer": "system" }]` — **без** ведущего `/`.
- `languages`:
  - `[{ "lang": "ru", "name": "Русский", "path": "lang/ru.json" }, { "lang": "en", "name": "English", "path": "lang/en.json" }]`.
- `packs`: `{ "name", "label", "path": "packs/<name>", "type": "Item"|"Actor"|"JournalEntry"|"RollTable"|..., "system": "only-war", "ownership": {...} }`. Папки компендиумов задаются через `packFolders`.
- `grid: { "distance": 1, "units": "м" }`: в Only War дистанции указаны в метрах.
- `primaryTokenAttribute: "wounds"`.
- `initiative: "1d10 + @characteristics.ag.bonus"`.
- `flags.hotReload` для `hbs`, `css`, `json` упрощает разработку.

## 3. Порядок подготовки данных

```
DataModel._initialize → system.prepareBaseData() → actor.prepareBaseData()
→ actor.prepareEmbeddedDocuments() (items готовят свои данные; применяются Active Effects)
→ system.prepareDerivedData() → actor.prepareDerivedData()
```

- В `prepare*` **нельзя** вызывать `update()`, `create*()` и делать `await`.
- Значения, которые читают Active Effects, инициализируются в `prepareBaseData` (например, `modifier` у умений, если он вычисляется).
- Броня по зонам и вес носимого считаются там, где `this.parent.items` уже подготовлены: в `actor.prepareDerivedData()` или в конце `system.prepareDerivedData()` с оглядкой на порядок.
- `EmbeddedDataField` и вложенные модели не вызывают свой `prepareDerivedData` автоматически. Вызывай его вручную.

## 4. Поля схемы

- `NumberField` по умолчанию `nullable: true, required: false`, поэтому всегда указывай `required: true, nullable: false, initial`.
- `NumberField` с `min`, `max` **и** `step` рендерится в `{{formInput}}` как ползунок. Если ползунок не нужен, не задавай все три.
- `StringField({ choices })` принимает объект, массив или функцию. Используй функцию `() => CONFIG.OW.xxx`, если словарь может расширяться модулями.
- `SetField` хранится как массив, а в рантайме это `Set`. В шаблонах перебирай через хелпер.
- `TypedObjectField` подходит для карт с произвольными ключами (умения, специализации). `ObjectField` без схемы не используй.
- `FilePathField` требует `categories: ["IMAGE"]`.
- `HTMLField` нужно перечислить в `documentTypes.<type>.htmlFields`, чтобы работали обогащение и поиск.
- `DocumentUUIDField({ type: "Actor" })` используется для ссылок.
- `LOCALIZATION_PREFIXES = ["OW.Actor.Character"]` вместе с ключами `OW.Actor.Character.FIELDS.<path>.label/hint` дают автоматические подписи в `{{formGroup}}`.

## 5. Листы (ApplicationV2)

- Базовый класс: `class X extends foundry.applications.api.HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2)`.
- `static DEFAULT_OPTIONS = { classes: ["only-war", "sheet", "actor", "character"], position: {width, height}, window: { resizable: true, contentClasses: ["standard-form"] }, form: { submitOnChange: true }, actions: { rollSkill: X.#onRollSkill } }`.
- `static PARTS`: каждый part — **один корневой элемент**. Вкладки делаются через `static TABS` + `templates/generic/tab-navigation.hbs`.
- `_prepareContext(options)` используется вместо `getData()`. Для значений инпутов бери `context.source` (сырые данные), для отображения — `context.system` (подготовленные).
- Обработчики подключаются через `data-action="rollSkill"` в шаблоне. Сигнатура: `static #onRollSkill(event, target)`, `this` — лист. Ручной `addEventListener` вешай только в `_onRender` и только на элементы, которые пересоздаются.
- Drag & drop предметов уже реализован в `ActorSheetV2` (`class="draggable"` + `data-item-id`). Свою логику дропа делай через `_onDropItem` и т. п.
- Лист режима «только чтение» и для владельца: проверяй `this.isEditable`.
- **Помощники Handlebars (проверено в Foundry v14 пользователем, 2026-12-10).** Ядро регистрирует: `localize`, `checked`, `disabled`, `concat`, `ifThen`, `numberFormat`, `numberInput`, `object`, `radioBoxes`, `selectOptions`, `formInput`, `formGroup`, `filePicker`, `rangePicker`, `editor` (декларации `foundry.applications.handlebars`) и сравнения `eq`, `ne`, `lt`, `lte`, `gt`, `gte`, `and`, `or`, `not`; плюс встроенные Handlebars (`if`, `unless`, `each`, `with`, `lookup`, `log`). **Нет** `selected`, `join`, `contains`, `includes` и других «привычных» помощников — шаблон падает с `Missing helper`. Выбор в `<select>` — `{{selectOptions choices selected=value localize=true}}`; списки и признаки «входит ли» — готовить в `_prepareContext`. Свой помощник — только `Handlebars.registerHelper` в `init` с префиксом `ow`. В тестах с настоящим Handlebars регистрировать **только** этот перечень и помощники системы — подставной `join` в тестах скрыл ошибку среза.
- **Несколько значений в одно поле-массив** (`ArrayField`/`SetField` строк): элемент ядра `<multi-checkbox name="system.x"><option value="a" selected>…</option></multi-checkbox>` (или `<multi-select>`) — отдаёт форме массив. Не делай несколько `<input type="checkbox">` с одним `name`: форма отдаёт у чекбокса `checked` (boolean), а не `value`.
- **Прокрутка листа.** Содержимое окна ApplicationV2 само не прокручивается: задай `position.height` и в CSS системы `overflow-y: auto` для корня части (или `.window-content` своего класса листа); иначе нижняя часть листа недоступна.
- **`DialogV2.wait`**: если обработчик кнопки вернул `null`/`undefined`, результат — **идентификатор кнопки** (`"cancel"`), закрытие крестиком — `null` (при `rejectClose: false`). Проверяй тип результата (`typeof r === "object"`), а не только истинность. Проверено в Foundry пользователем (прогон 2).
- **Поле имени** на своём листе документа делай явно: `<input type="text" name="name" value="…">` — стандартного заголовка-поля у ApplicationV2-листа нет.
- **Прототип токена** персонажа (зрение, `actorLink`, расположение) задавай в `_preCreate` документа через `this.updateSource`, не перезаписывая явно переданные поля; умолчание Foundry — зрение выключено.
- Не храни состояние UI в документе. Свёрнутые секции, фильтры и т. п. держи в полях класса или во флагах пользователя.

## 6. Броски и чат

```js
const roll = await new Roll("1d100").evaluate();
await roll.toMessage(
  { speaker: ChatMessage.getSpeaker({ actor }), flavor, flags: { "only-war": { type: "test", target, dos, dof } } },
  { messageMode }   // undefined → текущий режим пользователя (core.messageMode)
);
```

- `evaluate()` асинхронный, всегда используй `await`. Синхронный `evaluateSync` подходит только для детерминированных формул.
- Свою карточку рендери через `foundry.applications.handlebars.renderTemplate(path, data)` и передавай в `content`. Броски передавай через `rolls: [roll]`, чтобы работали Dice So Nice и инлайн-детали.
- Кнопки на карточках обрабатывай в `Hooks.on("renderChatMessageHTML", (message, html) => {...})`. Здесь `html` — HTMLElement.
- Настраиваемые броски: `class OnlyWarRoll extends Roll` регистрируется в `CONFIG.Dice.rolls`.

## 7. Active Effects (v14)

- `effect.system.changes = [{ key: "system.characteristics.ag.modifier", type: "add", value: 10, phase: "initial", priority: null }]`.
- Эффекты предметов (`transfer: true`) применяются к актёру-владельцу, если предмет «активен». Правило активности (надет, изучен) задаётся через `isSuppressed` / `shouldApplyChange` в своём классе эффекта.
- `CONFIG.statusEffects` — объект: `CONFIG.statusEffects.stunned = { id: "stunned", name: "OW.Status.Stunned", img: "systems/only-war/assets/icons/status/stunned.svg" }`.

## 8. Прочее

- **Regions** вместо MeasuredTemplate для «Взрыв (X)», «Распыляющее», психосил по площади: `RegionDocument` с формой круга или конуса либо режим Measured Template в слое регионов. Цели внутри региона определяются через API регионов.
- **Сокеты:** в манифесте `"socket": true`, канал `system.only-war`, обработчик выполняется только у `game.user.isActiveGM`.
- **Настройки:** регистрируются в `init`. `scope: "world"` для хоумрулов, `"client"` для UI-предпочтений. Для `config: true` нужна локализованная подпись.
- **Хелперы Handlebars:** регистрируются в `init` с префиксом `ow` (`owSigned`, `owLocalizeKey`), чтобы не конфликтовать с модулями.
- **Миграции** запускаются только в `ready`, только активным ГМом и с уведомлением `ui.notifications`.
- **`foundry.utils`**: `mergeObject`, `deepClone`, `getProperty`, `setProperty`, `randomID(16)`. Глобальные алиасы без `foundry.utils.` не используй.
- **Совместимость с модулями** (Dice So Nice, Drag Ruler, Token Action HUD) — только через их публичные хуки и API, в отдельном файле `module/integrations/*.mjs`, с проверкой `game.modules.get(id)?.active`.

## 9. Частые ошибки моделей (стоп-лист)

| Симптом в коде | Почему плохо | Исправление |
|---|---|---|
| `this.actor.data.data.wounds` | API v9 | `this.actor.system.wounds` |
| `getData() { const data = super.getData(); ... }` | AppV1 | `async _prepareContext(options)` |
| `html.find(".rollable").click(...)` | jQuery + AppV1 | `data-action` + `static actions` |
| `Actors.registerSheet("only-war", ...)` | Устаревшая регистрация | `DocumentSheetConfig.registerSheet(Actor, ...)` |
| `new Dialog({ title, content, buttons })` | AppV1 | `await DialogV2.wait({...})` / `DialogV2.prompt` |
| `ChatMessage.create({ ..., rollMode })` | Устарело | `ChatMessage.applyMode(data, messageMode)` |
| `CONFIG.ActiveEffect.legacyTransferral = false` | Удалено в v14 (ошибка или мусор) | Ничего не писать |
| `effect.changes.push(...)`, `mode: 2` | AE v1 | `system.changes`, `type: "add"` |
| `canvas.templates.createTemplate(...)`, `MeasuredTemplate.create` | Удалено | Regions |
| `actor.update({ "system.-=foo": null })` | Устаревший синтаксис | `{ "system.foo": _del }` из `foundry.data.operators` |
| `{{selected (eq a b)}}`, `{{join list ", "}}`, `{{contains list x}}` | Таких помощников в v14 нет (`Missing helper`) | `selectOptions`; строки и флаги — в `_prepareContext` |
| `game.i18n.format("OW.X", data)` | Слито в `localize` | `game.i18n.localize("OW.X", data)` |
| `item.update(...)` внутри `prepareDerivedData` | Бесконечный цикл, гонки | Вычислять и не сохранять |
| Хук `updateActor` без проверки `userId` | Действие выполняется у каждого клиента | `if (userId !== game.user.id) return;` |
