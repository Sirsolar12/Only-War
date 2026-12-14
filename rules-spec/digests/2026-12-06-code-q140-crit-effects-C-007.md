# C-007: OW-COMBAT-CRITICAL — исправления по Q-140/Q-141/Q-145 и сверка статусов CRIT-*

**Вердикт**: три контракта кода приведены к пп. 4–5 (D-125 «б», «в») — `apply` в `settleCritEffects` обязателен, `critTestPenalties` понимает `allExceptT`/`limbTests`/неизвестный scope, `critRowEffects` требует `applicationId` и ставит `origin {tableId, row, applicationId}` во все эффекты (включая вложенные и отложенные); кейсы 41, 42, 43, 43a добавлены и зелёные. Сверка кейсов: **CRITICAL и CRIT-EXPLOSIVE покрыты полностью → `implemented`**; у CRIT-ENERGY / CRIT-IMPACT / CRIT-RENDING есть непокрытые кейсы → статусы не менялись (перечень ниже). `npm run -s check` зелёный целиком (255 тестов).

## Файлы
- `system/module/data/critical-effects.mjs` — правки: `settleCritEffects` (apply обязателен), `critTestPenalties` (scopes).
- `system/module/data/crit-rows.mjs` — правка: `critRowEffects` (applicationId → origin).
- `tests/rules/critical-effects.test.mjs` — кейсы 41, 42; обновление вызовов под новые контракты.
- `tests/rules/crit-rows.test.mjs` — кейсы 43, 43a; обновление вызовов; ожидание источника смерти дополнено `applicationId`.
- `tests/rules/righteous-fury.test.mjs` — обновление вызова `critRowEffects` (1b).
- `rules-spec/08-combat/OW-COMBAT-CRITICAL.md` — `status: implemented`, запись «**Код** (фаза 4, исправления C-007 …)».
- `rules-spec/08-combat/OW-COMBAT-CRIT-EXPLOSIVE.md` — `status: implemented`, запись «**Код** (фаза 4, задача C-007)».

## Изменения кода
1. **`settleCritEffects(effects, decide, apply)` — `apply` обязателен (Q-140, кейс 42).** `typeof apply !== "function"` → `RangeError` даже если в списке нет условных эффектов; из тела убраны необязательные ветки — `apply` вызывается для каждого наложенного эффекта сразу, до следующего `decide` (D-086 «б»), включая внутри ветвей.
2. **`critTestPenalties(instances, char, ctx?)` — словарь scope (Q-140, кейс 41).** `all` — любой тест; `allExceptT` — любой, кроме `char = 't'`; ключи через «+» (`per+int`, `ws+bs`) — тест одной из перечисленных характеристик; `limbTests` — применяется только при `ctx.limb === instance.limb` (связь теста с конечностью — на вызывающей стороне), без `ctx.limb` не применяется; неизвестный scope — `RangeError` (валидация **не** зависит от совпадения с `char`). Предел ±60 — по-прежнему у вызывающей стороны (`sumModifiers`, D-016).
3. **`critRowEffects({tableId, row, applicationId}, {zone})` — происхождение (Q-141/Q-145, кейсы 43, 43a).** `applicationId` — обязательная непустая строка (иначе `RangeError`); `origin = { tableId, row, applicationId }` ставится всем эффектам строки через `bind` (включая вложенные ветви `onFail`/`onSuccess`/`bands`, дефолтный `limbLossProcedure` через `carry` и `recurringChance`). Один вызов `critRowEffects` = одно применение: строка от крит. урона и строка от праведного гнева одного попадания — разные `applicationId` (Q-145).

## Соответствие кейсов (новые)
- **41**: экземпляры `allExceptT −10` и `per+int −10` → `ws`: [−10] / `per`: [−10, −10] / `t`: []; `limbTests −30` (`limb: rightArm`) при `ctx.limb = rightArm` → [−30] / `leftArm` → [] / без `ctx` → []; `scope: 'tail'` → `RangeError`.
- **42**: без `apply` / с `apply`-не-функцией / список без условных эффектов — `RangeError`; 8-13/3: усталость 2 применена **до** теста (цель 35 − 10 = 25), бросок 30 — провал → оба `charDamage` (Вос, Тов).
- **43**: `critRowEffects` 8-19/8 без `applicationId` / с пустой строкой — `RangeError`; с `'h1'` — у всех эффектов строки, включая вложенные ветви (`death`, `stun`, `bleeding`), `origin = {tableId: 'table-8-19', row: 8, applicationId: 'h1'}`; `limbLossProcedure` у этой строки нет (прямая ампутация, D-094 «а»); 8-22/6 с `'h2'`, Вын 35, бросок 36 — провал → `limbLossProcedure {foot, rightLeg}` несёт `origin` с `'h2'`.
- **43a**: цепной меч (натуральная 10, raw 15, флак 4/ББ 2 → dealt 10) → `resolveHitDamage`: 7 ран + 3 крит. урона → 8-22/3 (`'a1'`); гнев (натуральная 10 в тесте, к5 = 5) → 8-22/5 (`'a2'`); два применения — два `applicationId`, два независимых `bleeding` (D-083 «в»).

## Аудит статусов CRIT-* (кейсы ↔ тесты)
- **OW-COMBAT-CRITICAL** — кейсы 1–43a: покрыты все (1–4, 6–14 — critical.test.mjs; 15–21, 28–29, 32–33, 38, 40 — critical-effects.test.mjs; 22–26, 34–35 — char-damage.test.mjs; 5 — crit-rows.test.mjs 8-10/4–5; 27, 30–31, 36–37, 39 — critical.test.mjs; 41–43a — добавлены). → `implemented`.
- **OW-COMBAT-CRIT-EXPLOSIVE** — кейсы 1–20, 7a, 7b: покрыты все (блоки «кейсы 1–9, 11, 12», «10, 13–20», 7a/7b). → `implemented`.
- **OW-COMBAT-CRIT-ENERGY** — **непокрыты кейс 3** (8-7/7: рука считается отсутствующей `limbBroken untilHealed` + оглушение + усталость; затем медпомощь — рука снова считается) **и кейс 16** (8-10 строки 4 и 5 от двух критов: два экземпляра `move half` дают одно значение — стык взаимоисключения п. 4 с `noRunCharge`). Статус не менялся.
- **OW-COMBAT-CRIT-IMPACT** — **непокрыт кейс 14b** (третий экземпляр гранта `crit-8-17` с другим `instance` → третья доп. атака разрешена, D-094 «в», ACTIONS 53m; 14/14a покрыты). Статус не менялся.
- **OW-COMBAT-CRIT-RENDING** — **непокрыты кейсы 4b** (8-19/8, T 36/30: потеря руки и смерть / рука + оглушение 1к10 + кровотечение), **4d** (2к10 м: союзник А или враг Б с вероятностью 1/2 / никого — D-118 «б»), **7** (8-20/5: hazard «лужа крови» — союзник сбит с ног; после боя опасности нет), **10** (8-20/10: противник в 3 м сбит с ног / в 5 м — не касается). Статус не менялся.

## Допущения
1. **Валидация scope** — список допустимых ключей характеристик (`ws, bs, s, t, ag, int, per, wp, fel`) задан в `critTestPenalties`; scope валиден, если это `all`/`allExceptT`/`limbTests` или непустая «+»-цепочка таких ключей; всё остальное («tail») — `RangeError` даже если не совпадает с `char`. Карточка не определяет полный словарь допустимых ключей — при расширении списка строками (CRIT-*) множество надо дополнить.
2. **`allExceptT` проверяется по `char`**, а не по существованию теста: для `char = 't'` вклад пуст, для остальных — применяется.
3. **Ожидание кейса 4c (CRIT-RENDING) в существующем тесте** («п. 7 — смерть с источником») дополнено полем `applicationId: 't'` в `source` — форма `origin` изменилась по п. 4; суть кейса (ампутация остаётся при спасении судьбой) не тронута.
4. **Фикстурный `applicationId: 't'`** добавлен во все прежние вызовы `critRowEffects` в тестах (значение произвольное — кейсы не проверяют его у этих строк, кроме 43/43a).
5. **Кейс 43a** собирается конвейером (`rawDamage` → `resolveArmourHit` → `resolveHitDamage` → `resolveFury`/`critTable` → `critRowEffects`) — соответствие «п. 0, п. 3, п. 4, RIGHTEOUS-FURY кейс 1a»; запись ран после гнева (второе `resolveHitDamage`) не выполнялась — кейс проверяет только два `applicationId` и два независимых `bleeding`.
6. **`critTestPenalties` и подавление**: подавленный (`ignoreCritEffects`) экземпляр с неизвестным scope не бросает — он исключён до валидации (как и прежде — подавленные не учитываются вовсе).
7. **Не валидируется связка `limb` при `scope: 'limbTests'`** в данных строки: если у экземпляра нет `limb`, а `ctx.limb` задан, вклад пуст (сравнение `ctx.limb === i.limb` не пройдёт); отдельная ошибка данных не бросается — карточка не требует.

## Вопросы к карточке
Нет блокирующих. (Словарь допустимых `scope`-ключей — см. Допущение 1; если появятся новые области в будущих строках CRIT-*, множество ключей расширяется вместе с ними.)

## Не реализовано (прямо вне рамок задачи)
- **Недублирование `bleeding`** по `origin.applicationId` (CONDITIONS п. 4.1) — **не реализовано по прямому указанию задачи** (карточка CONDITIONS — `draft`); тест 43a проверяет лишь независимость экземпляров двух применений.
- Применение эффектов к состоянию персонажа (конвейер хода) — владельцы: карточки состояний / будущий конвейер.

## Результаты проверок
- `node --test tests/rules/crit-rows.test.mjs tests/rules/critical-effects.test.mjs tests/rules/righteous-fury.test.mjs` — 32/32 pass.
- `npm test` — 255/255 pass (было 250, +5 новых проверок кейсов 41–43a).
- `npm run -s check` — ОК: eslint / i18n (131 ключ) / rules (49 карточек: draft 10, verified 10, implemented 29) / tables (31) — всё зелёное.
