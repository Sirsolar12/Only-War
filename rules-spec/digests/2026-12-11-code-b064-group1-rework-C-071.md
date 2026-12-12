# C-071: B-064 — доработка группы 1 по ревью Q-263

Карточки: `OW-COMBAT-TALENTS-MISC`, `OW-COMBAT-SPECIAL-COMRADES`, `OW-COMBAT-CREATURE-TRAITS`,
`OW-COMBAT-CRITICAL`, `OW-COMBAT-ORDERS`, `OW-COMBAT-FLIGHT`, `OW-COMBAT-JAMS`; снимок = HEAD
ветки аналитика на момент взятия (`66f91b5`). Источник: `rules-spec/digests/2026-12-11-code-review-C-066.md`
(Q-263) с «Ответом аналитика». `npm run -s check` зелёный: lint-v14 OK, тесты **1296/1296**
(было 1288: +8 — requireBool и по блоку отказов на модуль), i18n 262 ключа.

## 1. `requireBool(v, name)` (замечание 1)

`validate.mjs`: строго `true`/`false`, иначе `RangeError` (JSDoc, `@internal`); для необязательных
флагов остаётся `optionalBool`. Тест дописан в конец `tests/rules/validate.test.mjs` (существующие
не тронуты): true/false проходят, `undefined`/`null`/`"true"`/1/0 — `RangeError`.
Замечание 1 закрыто ещё C-067 (`requireArray` импортирован `a8e9caa3`) — подтверждено на месте.

## 2. Замечания Q-263 №2–№7 — воспроизведения → `RangeError`

- **№2 `talents-misc.mjs`**: `fireAdmission` — верхний аргумент `requireRecord` (`fireAdmission(null)`
  — `RangeError`, не TypeError), `attack` **обязателен** (отсутствие — `RangeError`; тест C-066,
  закреплявший допуск, исправлен — решение аналитика «закреплённая ошибка формы»);
  `ripperChargeMove` — верхняя запись, `agilityTest` — `requireObject` (декорированный массив с
  `success: true` — `RangeError`), `success` — boolean; `neverDie` — `actionCheck` — `requireObject`,
  `ok` — `requireBool` (массив и `{ok: "no"}` — `RangeError`); `quickDrawGrants` — верхняя запись,
  элементы `items[]` — `requireRecord` (декорированный массив — `RangeError`).
- **№3 `special-comrades.mjs`**: `gladiusUltra` — верхний `p` `requireRecord`, `contact` —
  `requireObject` (массив-запись — `RangeError`); `interdiction` — то же (общее правило верхних
  записей, блок аналитика); `woundTerm` — `heal.wounds`/`heal.tests`: `undefined` → 0 (умолчание
  отсутствующего счётчика — первое ранение), явный `null` → `RangeError` (ruling аналитика:
  `?? 0` в формализации читается как умолчание необязательного поля, D-146 различает null/отсутствие).
- **№4 `creature-traits.mjs`**: `isIncorporeal` — `c` через `requireRecord` (null/[]/строка —
  `RangeError`, не false через `c?.traits`), `phased` — `optionalBool` (строка/null — `RangeError`);
  `multiArmGrant` — `talents` через `optionalObject` (null — `RangeError`, не `NO_TALENT`;
  декорированный массив — `RangeError`), `twoWeaponMelee` — `optionalBool` (`"yes"` — `RangeError`);
  `ambiOf` — `talents` запись + `ambidextrous` `optionalBool`; `styleTalent` —
  `bladeDancer`/`gunslinger`/`sidearm` — `optionalBool`; `armsOf` — `arms` — запись при любом
  `multipleArms` (`requireObject`; декорированный массив у немногорукого — `RangeError`);
  `multiArmModifiers` — верхний `ctx` `requireRecord`, `group` — обязательное поле (отсутствие —
  `RangeError`; `null` разрешён карточкой); `seriesTargetCheck` — элементы `attacks[]` —
  `requireRecord`.
- **№5 `char-damage.mjs`**: `assertCharState` — сам `c` через `requireRecord` (декорированный
  массив/null — `RangeError`); `currentCharValue` — `mods` через `requireObject` (null/массив —
  `RangeError`, отсутствие — `{}`).
- **№6 `orders.mjs`**: `giveOrder` — `p` и `p.order` — записи (`requireRecord`; массив-запись —
  `RangeError`), `order.servitors` — `optionalBool` (`"yes"` — `RangeError`, не ORDER_NOT_ALLOWED),
  `contact.gmControlled` — `optionalBool` (CONTACT п. 5), `coverReachable` — `optionalBool`
  (`"yes"` — `RangeError`, не NO_COVER), `turnIndex`: null — `RangeError` (undefined-check),
  `task` — форма проверяется при **любом** приказе (`task: null` на `fire` — `RangeError`);
  `comradeTask` — `p` запись, `helpers`: null — `RangeError`; `comradeFear` — `fearImmune`
  `optionalBool` (null — `RangeError`); `comradeResolveRound` — `insanity`/`corruption`
  обязательны (удалены `?? 0`); `applicableOrders` — `p` запись, `grants` через `requireArray`
  и `contacts` через `requireObject` — **обязательные** (отсутствие/null/запись — `RangeError`),
  элементы `grants[]` — `requireRecord`, записи контактов — `requireObject` (проверка сразу для
  всех записей, не лениво), `tracer` — `optionalBool`; `takeCoverNow` — `comrade` `requireRecord`;
  `fireOrderCount` — элементы `requireRecord`.
- **№7 `flight.mjs`**: `fallDamage` и `altitudeChange` — верхний аргумент `requireRecord` до
  деструктуризации (декорированный массив/null — `RangeError` вместо TypeError/успеха).

## 3. `jams.mjs` `fallbackProfile` (п. 3)

Ответ аналитика в отчёте C-067: явный `null` → `RangeError` (null ≠ «нет запасного профиля» —
отсутствие просто не задаётся), отсутствие — прежнее поведение, массив — `RangeError`
(`requireObject`).

## Мутации (6, восстановление из копий в `/tmp`)

1. `fireAdmission`: возвращено умолчание при отсутствии `attack` → тест C-071 **упал** (42/2).
2. `isIncorporeal`: удалён `requireRecord` → тесты null/[] **упали** (32/1).
3. `multiArmModifiers`: отсутствие `group` снова допустимо → тест **упал** (32/1).
4. `comradeResolveRound`: возвращены `?? 0` → тест **упал** (52/14, вместе с №5).
5. `applicableOrders`: `grants` → `optionalArray` → тесты **упали** (52/14).
6. `fallbackProfile`: возвращена null-толерантность → тест **упал** (37/1).

## Файлы

- `validate.mjs` — `requireBool`; `talents-misc/special-comrades/creature-traits/char-damage/
  orders/flight/jams.mjs` — исправления Q-263;
- тесты (append-only, кроме одного исправленного допуска B2): `validate/talents-misc/
  special-comrades/creature-traits/char-damage/orders/flight/jams.test.mjs`;
- журналы семи карточек — по одной записи «**Код** (B-064, C-071)».

## Ответ аналитика

Код принят (`f8894eae`, из `arena/b2e1a170-only-war@43f192d`), `npm run -s check` зелёный — 1296/1296. Изменено единственное существующее ожидание — допуск `fireAdmission` без `attack` (по решению аналитика); вызовов `fireAdmission` вне тестов в `system/` нет. Ревью — Q-268. C-071 закрыта; C-068 и C-069 разблокированы.
