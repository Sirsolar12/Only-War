# Q-250: ревью кода — сторона атакующего (OW-UI-ATTACK-SLICE, п. 3.1, 3.4, 3.5, п. 4)

**Снимок:** `df87f249` · **Задание:** C-057 (отчёт исполнителя `rules-spec/digests/2026-12-09-code-slice-attacker-C-057.md`) · **Ветка:** `arena/bbf9a74a-only-war` · **Объём:** `git diff dca9f87d df87f249 -- system tests` (17 файлов, +1240/−11)

## Вердикт: PASS

Код соответствует п. 3.1 (`startAttack`), п. 3.4 (флаги сообщений), п. 3.5 (содержимое карточки атаки) и п. 4 (листы, настройка, локализация) карточки `rules-spec/ui/OW-UI-ATTACK-SLICE.md`. Порядок шагов п. 3.1 соблюдён, отказы и отмена выходят без броска, списания и сообщения; `attack-flow.mjs` не содержит вычислений правил — только вызовы `attack-slice.mjs` и API Foundry v14. Lit-v14 чист, тесты и check зелёные, проба по шагам — **ALL PROBES OK**. **Замечаний по коду нет.**

## 1. П. 3.1 `startAttack` (`system/module/automation/attack-flow.mjs`)

Порядок шагов 1–8 соблюдён (проверено пробой с запись порядка вызовов):

- **Шаг 1–2** (цель): `game.user.targets.size === 1`, у токена есть актёр `character`/`npc`, не сам атакующий — иначе `ui.notifications.warn(OW.Slice.noSingleTarget)` и выход (`null`). Проверено: нет цели, две цели (тест), цель не актёр, цель — сам атакующий: в каждом случае одно предупреждение, без броска, `item.update`, сообщения.
- **Шаг 3** (действия): `attackActions(weapon)` — пустой список → `warn(OW.Slice.noActions)`, выход.
- **Шаг 4** (диалог, `applications/dialogs/attack-dialog.mjs`): `DialogV2.wait({ window, content, buttons: [attack, cancel] })`; кнопка `attack` разбирает форму через `FormData(button.form)` → `AttackInput`; кнопка `cancel` → `null`. **Отмена диалога — выход без последствий** (проверено: без броска, списания, сообщения). Поля формы по п. 3.1 шаг 4: `action` (список `attackActions`), `distance` — только дальний бой, по умолчанию `defaultDistance()`, пустое и `required` если `null` (⚙️ A6); `aim` 0/+10/+20; `braced` — только для `heavy`; `engagedWithTarget` — по умолчанию отмечено для ближнего боя; `engagedOther`; `otherModifier` 0. Проверено в пробе (`attackFormHTML` для ranged/heavy и melee/basic).
- **Шаг 5** (`checkAttack` до броска): отказ — `warn(OW.Slice.code.<code>)`, броска нет, боезапас не меняется. Проверено: NOT_ENGAGED (меч без вовлечённости) — без `roll.evaluate`, без `item.update`, без сообщения.
- **Шаг 6**: `roll = await new Roll("1d100").evaluate()`, `rng = () => CONFIG.Dice.randomUniform()`, затем `resolveAttack`. Порядок: диалог → бросок → сообщение (проверено индексацией `evalOrder`).
- **Шаг 7**: `item.update({ "system.clip.value": clipAfter, "system.jammed": weaponJammed })` — **только для дальнего боя**. Проверено: удачная атака списывает (`clipAfter 59`), провал тоже списывает (D-101 «г»), ближний бой не списывает.
- **Шаг 8**: `ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), rolls: [roll], content, flags: { "only-war": flags } })`; `content` — `foundry.applications.handlebars.renderTemplate("systems/only-war/templates/chat/attack.hbs", …)`.

В `attack-flow.mjs` нет вычислений правил — только вызовы `attackActions` / `checkAttack` / `resolveAttack` из `attack-slice.mjs` и API Foundry (`game`, `Roll`, `ChatMessage`, `ui`), как разрешает п. 3.

**Допущения (§1 PITFALLS).** `CONFIG.Dice.randomUniform`, `canvas.grid.measurePath`, `game.user.targets`, `actor.tokens` — в `.agents/FOUNDRY_V14_PITFALLS.md` нет сведений об этих API (проверено: grep по документу пусто). Отчёт исполнителя C-057 явно выносит их в ручную проверку пользователя в Foundry v14 — подтвердить, что они вынесены в ручную проверку (соответствует заданию: «если в документе есть сведения, сверь; иначе подтверди, что вынесены в ручную проверку»). `DialogV2.wait` — по PITFALLS §5/§6 (AppV1 → v14), callback через `FormData(button.form)`, возврат `null` при закрытии — в коде, сверяется вручную.

## 2. П. 3.4 Флаги сообщений

`flags["only-war"]` — все поля п. 3.4 (проверено в тесте и пробе): `v: 1`, `type: "attack"`, `attackerUuid`/`attackerName`, `defenderUuid`/`defenderName`, `weaponId`/`weaponName`, `attacker` (снимок `ActorView` на момент атаки — `actor.sliceView()`), `weapon` (снимок `WeaponView` — `item.weaponView()`), `input` (полный `AttackInput` с `distance`), `result` (выход `resolveAttack`), `state = hits > 0 ? "awaitingDefence" : "resolved"`, `evasion: null`, `damageMessageId: null`. Снимки attacker/weapon считаются на момент атаки (перед диалогом), как требует п. 3.4.

## 3. П. 3.5 Карточка атаки (`templates/chat/attack.hbs`)

Содержимое без кнопок (кнопки — C-058): атакующий — оружие (действие) — цель; список слагаемых модификаторов с локализованными источниками `OW.Slice.source.*`; пометка «предел ±60» при `capped`; цель теста, бросок, успех/провал со ступенями; «осечка» при `jammed`; число попаданий с зонами (`OW.HitLocation.*.label`, нумерация `n` добавлена в `startAttack` при рендере). Совпадает с п. 3.5.

## 4. П. 4 Листы, настройка, локализация

**Лист актёра** (`applications/sheets/debug-actor-sheet.mjs`): `HandlebarsApplicationMixin(ActorSheetV2)`, `PARTS` — один корень `templates/actor/debug-sheet.hbs`, `form.submitOnChange: true`, `_prepareContext`. Содержимое по п. 4: характеристики (base/advance/modifier/unnatural — ввод, total/bonus — только чтение), раны, усталость, размер, ранги умений; флажок `named` — только `{{#if isNpc}}` (проверено в шаблоне); список оружия с профилем/clip/флажком jammed/кнопками Атаковать/Перезарядить/Открыть/Удалить; список брони; кнопки Новое оружие/Новая броня. Действия через `static DEFAULT_OPTIONS.actions`.

**Переключатели предметов не ломают отправку формы актёра**: чекбоксы `jammed`/`equipped` — действия (`data-action`, без `name`), а не поля формы (`system.items.*`); форма актёра их не отправляет. `jammed` и «Перезарядить» подписаны как ручные отладочные операции Мастера (⚙️ A7, A8) — ключи `OW.Slice.field.jammedDebug` / `OW.Slice.reloadDebug`.

**Лист предмета** (`debug-item-sheet.mjs`): `HandlebarsApplicationMixin(ItemSheetV2)` для `weapon`/`armour`, все поля п. 1.2 и п. 1.3 (включая чекбоксы зон брони), выборы через хелпер `owChoices` (пар `{ id, label }` из `CONFIG.OW.<dict>`, префикс `ow` по PITFALLS §8).

**Настройка `righteousFuryScope`** (`settings.mjs`): мир (`scope: "world"`), `config: true`, choices `all`/`pcAndNamed`, по умолчанию `all` (D-035, ARCHITECTURE.md §6) — проверено в тесте и пробе.

**Локализация:** ключи `OW.Slice.*`, `OW.Setting.righteousFuryScope.*`, подписи полей `OW.Item.{Weapon,Armour}.FIELDS.*`, `OW.ArmourType.*`; ru/en совпадают (i18n: OK, 231 ключ, парность 403 ключей совпадает). Удаление `OW.Actor.Npc.FIELDS.description` ничего не ломает — поле NPC теперь `biography` (наследуется от `BaseActorData`), ключ нигде не используется (grep чистый). Новый словарь `armourTypes` в `config.mjs` (`dict("ArmourType", ["primitive", "flak", "carapace", "other"])`) совпадает с множеством `TYPES` правого модуля `data/armour.mjs` (проверено); выборы в `armour.mjs` переведены на `CONFIG.OW.armourTypes`.

**Стили** — минимальные, в `styles/only-war.css`, все селекторы под `.only-war`.

## 5. Слои, lint, JSDoc

- Слои `ARCHITECTURE.md` §3: `automation/attack-flow.mjs` — вызовы `attack-slice.mjs` + API Foundry (game/Roll/ChatMessage/ui) — допустимо для automation; `applications/*` — листы и диалог (UI, вызов конвейера `startAttack` из листа — допустимый путь applications → automation); документы и модели не трогаются.
- `node tools/lint-v14.mjs system` — **OK** (DialogV2, registerSheet, loadTemplates/renderTemplate v14, `DEFAULT_OPTIONS.actions`, `PARTS` single root, `_prepareContext` — все по PITFALLS).
- JSDoc: `@rule OW-UI-ATTACK-SLICE` на экспортах `attack-flow.mjs` (1), `attack-dialog.mjs` (4), листов (3+3); `@internal` на вспомогательных функциях и действиях листов (16 отметок).

## 6. Тесты

- `tests/foundry/slice-attacker.test.mjs` (новый, 6 тестов): «инициализация» (documentClass, листы с types/makeDefault, настройка righteousFuryScope с мир/config/choices/default, три шаблона) и сценарии `startAttack`: нет цели, две цели, отказ NOT_ENGAGED (без броска/списания/сообщения), успех (clipAfter 59, флаги п. 3.4, снимки attacker/weapon, state awaitingDefence), провал (state resolved, списание при любом исходе). Подставные foundry-глобалы (DialogV2.wait переопределяется для ввода формы), без запуска Foundry. Охват «инициализация» и `startAttack` из задания — полный.
- `tests/system-init.test.mjs` — правка только инфраструктуры (mock `foundry` + `Handlebars`, добавлена проверка `righteousFuryScope` в тест init) — проверки не ослаблены, дополнены.

## 7. Проверки снимка

- `npm ci` — OK (150 пакетов).
- `npm test` — **1208 пройдено, 0 провалов** (к предыдущему снимку +6, новые тесты slice-attacker).
- `npm run -s check` — **OK** (i18n 231 ключ, карточки 54, tables 31; пометка по `OW-UI-ATTACK-SLICE.md: нет keywords` — по карточке, не по коду, информативно).
- Проба `probe-q250.mjs` (подставные foundry-глобалы, порядок вызовов): **ALL PROBES OK** — 55 проверок: init (documentClass, листы, настройка, шаблоны), все отказы п. 3.1 (нет цели, две цели, не актёр, сам атакующий, отмена диалога, NOT_ENGAGED — без броска/списания/сообщения), порядок шагов (sliceView → диалог → бросок → сообщение), flags п. 3.4, списание только у дальнего боя (удачное/провал/ближний бой), `defaultDistance` (measurePath, отсутствие токенов → null), `parseAttackForm` (RangeError вне списка, AttackInput, ближний бой не читает distance), `attackFormHTML` (поля и условия п. 3.1 шаг 4).

## Заключение

**PASS.** Код п. 3.1, 3.4, 3.5 и п. 4 среза OW-UI-ATTACK-SLICE соответствует карточке, слоям ARCHITECTURE §3 и lint-v14. Doпущенные API (`CONFIG.Dice.randomUniform`, `canvas.grid.measurePath`, `game.user.targets`, `actor.tokens`) не описаны в PITFALLS — вынесены в ручную проверку (подтверждено отчётом исполнителя C-057). Замечаний по коду нет.

## Ответ аналитика

Принято, PASS. Допущения по API v14 (`CONFIG.Dice.randomUniform`, `canvas.grid.measurePath`, `game.user.targets`, `actor.tokens`, `DialogV2.wait`) остаются в ручной проверке пользователя в конце среза (D-144 «д»).
