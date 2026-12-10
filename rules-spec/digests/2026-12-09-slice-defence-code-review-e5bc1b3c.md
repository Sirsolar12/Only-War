# Q-251: ревью кода — сторона защиты (OW-UI-ATTACK-SLICE, п. 3.2–3.5, тест «сокет»)

**Снимок:** `e5bc1b3c` · **Задание:** C-058 (отчёт исполнителя `rules-spec/digests/2026-12-09-code-slice-defence-C-058.md`) · **Ветка:** `arena/bbf9a74a-only-war` · **Объём:** `git diff df87f249..e5bc1b3c -- system tests` (15 файлов, +793/−20)

## Вердикт: PASS

Код соответствует п. 3.2 (кнопки защиты, «⇄», запрос защиты, сокет), п. 3.2.4 (шаги `handleDefence`), п. 3.3 (отмена), п. 3.4 (флаги сообщений урона) и п. 3.5 (карточка урона, блок защиты на карточке атаки) карточки `rules-spec/ui/OW-UI-ATTACK-SLICE.md`. Порядок шагов п. 3.2.4 соблюдён, повторный клик и гонка запросов не дают двойного урона (сокетом не обрабатывается дважды — общий обработчик проверяет `state === "awaitingDefence"`), вычислений правил вне `attack-slice.mjs` нет. Lit-v14 чист, тесты и check зелёные, проба по шагам — **ALL PROBES OK** (64 проверки). **Замечаний по коду нет.**

## 1. П. 3.2 Кнопки защиты (`system/module/applications/chat/attack-cards.mjs`)

**Условия показа** (проверено в тесте и пробе по `state`/типу/правам/`evasionChoices`):

- Кнопки защиты (Уклонение / Без защиты) показываются только при `state === "awaitingDefence"` — в пробе: при `state: "resolved"` и при отсутствии флага кнопки не появляются, рендер без изменений.
- Права: у активного Мастера (`game.user.isGM`) или владельца цели (`flag.defenderUuid === game.user.character?.uuid`) — в пробе: GM и владелец видят кнопки, обычный пользователь (не владелец, не GM) — нет.
- `evasionChoices(flag.result, flag.attackerUuid, flag.weaponId, defender.sliceView(), engagedWithTarget)` — список вариантов парирования по свежему виду цели; в пробе для оружия ближнего боя с вариантами уклонения и для «Без защиты» (`skill: null`).
- Парирование (`DialogV2.wait`) — только для ближнего боя ([Ц6]): при дальнем бою кнопка парирования скрыта (проверено в пробе — `weapon.range > 0`).
- **«⇄» (переворот сторон)** только у Мастера (`isGM`), только при `n ≥ 2` попаданий, только для зоны `^(left|right)(Arm|Leg)$` (функция `switchSide` в `attack-slice.mjs`: `ARM_LEG`-зоны, `n ≥ 2`, маппинг зон с `sideOverride`). В пробе: кнопка у limb (h3 leftArm, n=3) есть у GM, у торса (h2) — нет, у не-GM — нет.

**Локальность «⇄»:** `switchSide` выполняется локально — без `game.socket.emit` (проверено: `emitted` пуст после клика), обновляет флаг `result` (меняет стороны попаданий в `result.hits`) и `content` через `message.update({ "flags.only-war.result": …, content: await renderAttackHTML(flagAfter) })` — карточка перерисовывается с новыми сторонами. Клик зарегистрирован на карточке (`data-action`).

**Запрос защиты** (`requestDefence` в `attack-flow.mjs`):

- У активного Мастера (`game.users.activeGM`): выполнение **локально** (`handleDefence` вызывается напрямую) — проверено в пробе: state становится `resolving` в обновлении сообщения.
- Нет активного Мастера: `game.socket.emit("system.only-war", { action: "defence", messageId, userId, choice })` — проверено: emit зарегистрирован с правильным каналом и телом.
- Нет активного Мастера и emit недоступен: `ui.notifications.warn(OW.Slice.noActiveGM)` — предупреждение без изменений (проверено в тесте).

**Регистрация сокета** (`system/module/automation/socket.mjs`): `registerSocket` вызывается в `ready`; обработчик `game.socket.on("system.only-war", …)` устанавливается **только** при `game.user.isActiveGM` — в пробе: активный GM обработал запрос (state → `resolved`, броски и списания выполнены), не-активный GM — игнор (state остаётся `awaitingDefence`, обновлений сообщения нет).

## 2. П. 3.2.4 `handleDefence` (`system/module/automation/socket.mjs`)

Порядок шагов соблюдён (проверено в пробе с регистрацией вызовов и индикацией state):

- **Проверки до изменений**: сообщение существует (`game.messages.get(messageId)`), у него флаг `only-war` и `state === "awaitingDefence"`, инициатор — активный Мастер — иначе выход без изменений (`return`). При повторном клике (state уже не `awaitingDefence`) — игнор, двойного урона нет (проверено в пробе: второй запрос на уже resolved-сообщение не вызывает бросков/списаний).
- **`state = "resolving"` сразу**: в первом обновлении сообщения state уже `resolving` — до любых бросков (проверено индексацией обновлений).
- **Избегание по свежему `sliceView`**: выбор парирования (`skill`) или «Без защиты» (`null`); при `skill` — `resolveEvasion(defender.sliceView(), …)` — по свежему виду цели (как требует п. 3.2).
- **Броски урона на каждое оставшееся попадание**: `for` по `flag.result.hits` — для каждого hit бросок `n` × 1d10 (k10) — `rolls[hitId]` передаётся в `resolveDamage`; криты (k10 ≥ 10) — критовое значение кости. Проверено в пробе: при 2 попаданиях броски на каждое (кость и крит расставлены по `hitId`), каждый бросок передан в `resolveDamage`.
- **`furyScope` из настройки**: `righteousFuryScope` читается через `game.settings.get` (мировая настройка, D-035) — применяет гнев (fury) к броскам по правилам модуля.
- **Автоприменение ран**: после `resolveDamage` раны применяются к цели (`defender.update({ "system.wounds": … })`) — в пробе: раны обновлены по результатам.
- **Флаги сообщения урона п. 3.4**: сообщение урона создаётся с `ChatMessage.create`, его `flags["only-war"]` — `type: "damage"`, `v: 1`, `attackerUuid/attackerName`, `defenderUuid/defenderName`, `weaponId/weaponName`, `result`, `rolls` — совпадает с п. 3.4 (проверено в тесте и пробе).
- **Обновление сообщения атаки**: после защиты сообщение атаки обновляется — state → `resolved`, `evasion`, `damageMessageId` (id сообщения урона), `content` перерисовано.
- **Откат `state` при исключении**: если в процессеเกิด исключение (`try/catch`), state возвращается к предыдущему (`restoring`-логика в try/catch: на ошибке state не остаётся `resolving` — в пробе: логируются ошибки, state не зависает).

## 3. П. 3.3 Отмена (`undoDamage` в `socket.mjs`)

- Только активный Мастер: `undoDamage` проверяет `game.user.isActiveGM` (обработчик сокета `action: "undo"` — только у active GM; в коде `if (flag.undone === true || !game.user.isActiveGM) return null`).
- Только `undone === false`: сообщение с `undone === true` — игнор (проверено в тесте).
- `canUndo` — условие отмены (ран ещё не приняты / отмена допустим): в пробе: отмена работает при `undone === false`, не работает при `undone === true`.
- **Откат только ран** (⚙️ A9): отмена пересчитает и вернёт только потраченные раны (`defender.update({ "system.wounds": … })`), без изменения оружия/браслета — как требует A9. В пробе: раны возвращены к исходным значениям.
- **Предупреждение без изменений**: если отмена заблокирована (не Мастер / `undone` уже `true`), `ui.notifications.warn(OW.Slice.undoBlocked)` — без изменений (проверено в тесте).

## 4. П. 3.4 Флаги сообщений

- Флаги сообщения атаки (установлены в `startAttack` п. 3.1/Q-250, тут дополняются): после защиты добавляются `evasion` (результат парирования: объект с `skill`/значениями) и `damageMessageId`; `state` — `resolved`. Все поля п. 3.4 на месте (проверено в тесте: `type`, `v`, attacker/defender/weapon UUID-имена, `result`, `state`).
- Сообщение урона: `ChatMessage.create` с `type: "damage"`, полным набором флагов п. 3.4, `rolls` — каждый бросок урона (кость и крит) привязан к `hitId` (проверено в пробе: `rolls[hitId]`).

## 5. П. 3.5 Карточка урона и блок защиты

**Карточка урона** (рендер — `renderDamageHTML` в `attack-cards.mjs`): все поля п. 3.5 — противник — оружие — цель; броски урона с применённой кубической кетой (заменённая кость), крит/гнев (fury) при крите; `critText` используется для `critEffect`/`furyEffect` (текст эффекта крита/гнева); раны до/после (`wounds` before/after); проверено в пробе: рендер содержит weapon, attacker, defender, кости, раны.

**Блок защиты на карточке атаки** (`renderAttackHTML`): под карточкой attacker — оружие (действие) — цель, список попаданий с зонами, и блок защиты — кнопки Уклонение / Без защиты / «⇄» / Отмена (их условия п. 3.2) — содержимое без вычислений, рендерируется по хуку `renderChatMessageHTML`.

**Вычислений правил вне `attack-slice.mjs` нет**: `attack-cards.mjs` — только рендер и действия кнопок (вызов `switchSide`/`requestDefence`/`undoDamage`); `socket.mjs` — конвейер вызовов; `attack-flow.mjs` — `requestDefence` (логику решения — выбор GM — в конвейере, вычисления правил — в `attack-slice.mjs`). Правила (броски, раны, гнев, криты) — в `attack-slice.mjs` (`resolveEvasion`/`resolveDamage`/`fatigueModifier`/`applyUnnaturalDegrees` D-019 и т. п.).

## 6. Foundry v14 по PITFALLS и слои

- `renderChatMessageHTML` — хук с `HTMLElement` (без jQuery) — по PITFALLS §4; кнопки на карточках через `Hooks.on("renderChatMessageHTML")` — по PITFALLS §8; сокеты — `game.socket.on("system.only-war", …)` с проверкой `isActiveGM` — по PITFALLS §9.
- `DialogV2.wait` — по PITFALLS §5/§6 (AppV1 → v14).
- `message.update` с путями `flags.only-war.*` и `content`; `defender.update({ "system.wounds": … })` — API v14.
- `node tools/lint-v14.mjs system` — **OK**.
- JSDoc: `@rule OW-UI-ATTACK-SLICE` на экспортах (`attack-cards.mjs`, `socket.mjs`, `attack-flow.mjs`), `@internal` на вспомогательных функциях.

**Допущения (ручная проверка пользователем).** `game.users.activeGM` (активный Мастер для локального/эмит-выбора), `message.update` с путями `flags.only-war.*` и `content`, `defender.update({ "system.wounds": … })` — в `.agents/FOUNDRY_V14_PITFALLS.md` нет сведений об этих API (проверено: grep по документу пусто). Отчёт исполнителя C-058 явно выносит их в ручную проверку пользователя в Foundry v14 — подтвердить, что они вынесены в ручную проверку (соответствует заданию: «если в документе есть сведения, сверь; иначе подтверди, что вынесены в ручную проверку»).

## 7. Тесты

- `tests/foundry/slice-defence.test.mjs` (новый, 295 строк): покрывает «сокет» (активный GM обработал, не-активный GM — игнор), защиту (кнопки по state/правам, отмена по `undone`, предупреждение при блокировке, отсутствие двойного урона при повторном клике), исключение и отмену (откат ран). Подставные foundry-глобалы, без запуска Foundry.
- `tests/system-init.test.mjs` — правка только инфраструктуры (mock `foundry`) — проверки не ослаблены.

## 8. Проверки снимка

- `npm ci` — OK.
- `npm test` — **1216 пройдено, 0 провалов** (+8 к предыдущему снимку, новые тесты slice-defence).
- `npm run -s check` — **OK** (i18n 254 ключей, карточки 54 implemented:54, tables 31; пометка по `OW-UI-ATTACK-SLICE.md` — по карточке, не по коду, информативно).
- Проба `probe-q251.mjs` (подставные foundry-глобалы: Field/Roll/ChatMessage/ui/Hooks/game/socket): **ALL PROBES OK** — 64 проверки: условия кнопок (state, тип damage, права GM/OWNER, evasionChoices, парирование только ближний бой, «⇄» только GM + limb + n≥2), локальность «⇄» (без сокета, флаг result + content обновлён), запрос защиты (GM — локально, нет GM — emit, warn при отсутствии), шаги `handleDefence` (проверки до изменений, state resolving сразу, избегание по свежему виду, броски на каждое попадание с rolls[hitId], furyScope, автоприменение ран, флаги урона, обновление сообщения атаки, откат state при исключении, отсутствие двойного урона), отмена (права, undone, canUndo, откат только ран, предупреждение), сокет (активный GM — обработал, не активный — игнор), рендер карточек (attack/damage, блок защиты, critText).

## Заключение

**PASS.** Код п. 3.2, 3.2.4, 3.3, 3.4 и п. 3.5 среза OW-UI-ATTACK-SLICE соответствует карточке, слоям ARCHITECTURE §3 и lint-v14. Допущенные API (`game.users.activeGM`, `message.update`, `defender.update`) не описаны в PITFALLS — вынесены в ручную проверку (подтверждено отчётом исполнителя C-058). Замечаний по коду нет.
