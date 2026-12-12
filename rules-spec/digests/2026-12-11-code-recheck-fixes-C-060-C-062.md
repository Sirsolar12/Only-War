# Q-258 — повторное ревью исправлений C-060 / C-062

**Проверяемый снимок:** `78430f4459a3dc0d30ea86daf3a8efef3fb2a1bc` (`78430f44`).
**Сверенный diff:** `git diff 9222c56ca6620ba02fbc7f286f70db4e378cba89 2e577908ce0d51804108116c40f065b69a96ec66 -- system/module/data tests/rules` — 11 файлов, 211 добавлений и 26 удалений.
**Итоговый вердикт:** **замечания** — есть блокирующие непроверенные формы входа и мутации, проходящие тесты.

## Вердикты по карточкам

| Карточка | Вердикт | Основание |
|---|---|---|
| `OW-COMBAT-TALENTS-MISC` | **замечания** | B2 исправлен и защищён; отдельно обнаружено, что `fireAdmission` принимает `attack: null`/массив и декорированный массив вместо записи target (подробно ниже). |
| `OW-COMBAT-SPECIAL-COMRADES` | **замечания** | Проверки B5 исправили исходные противоречия `state`/`heal`, но `heal: null` всё ещё принимается двумя функциями. |
| `OW-COMBAT-CREATURE-TRAITS` | **замечания** | B6 корректно отклоняет не-boolean в `harmAdmission`, но прямой `isIncorporeal` принимает некорректную форму `traits`; два соответствующих мутанта выжили. |
| `OW-COMBAT-FLIGHT` | **PASS** | FL-01/02 воспроизведены; обе регрессии ловятся целевыми тестами. |
| `OW-COMBAT-CRITICAL` | **замечания** | Реализация CD-01/02 отклоняет проверенные массивы и `null`, но тесты не ловят удаление двух отдельных Array-guard. |
| `OW-COMBAT-ORDERS` | **замечания** | OR-01/02/04/05 исправлены; при этом неверный `group` в уже сохранённой записи журнала даёт `TypeError` или принимается. |

Статусы карточек и код не менялись. B1 `@see` из исходной калибровки не входит в задачу и здесь не оценивался. B2 проверен, хотя `TALENTS-MISC` не входит в перечень карточек C-060/C-062: он явно включён в задание.

## Объём ревью и общие проверки

Сверены заявленные исправления C-060 и C-062 с `rules-spec/digests/2026-12-10-engine-calibration-recheck.md`, `rules-spec/digests/2026-12-10-engine-period-recheck.md`, `rules-spec/digests/2026-12-10-code-recheck-fixes-C-060.md` и `rules-spec/digests/2026-12-10-code-period-recheck-fixes-C-062.md` (включая ответы аналитика), а также с тестами, текущими участками модулей, применимыми пунктами формализаций и решениями. Для каждого из 14 пунктов ниже приведены вердикт, локус и фактическая калибровочная проба на снимке. В дополнение проверены числовой `multipleArms`, типы `daemonic`/`psyker`, а также `null`/массивы в позициях записей-объектов.

`npm ci --silent`, `npm run -s check`, `npm test` — завершились с кодом 0. Итог тестов: **1258/1258**, 0 падений. `check`: `lint-v14: OK`, i18n — 260 ключей, 54 карточки implemented, просмотрено 175 файлов кода/тестов, `tables: OK (31)`. Осталось предупреждение вне объёма: `rules-spec/ui/OW-UI-ATTACK-SLICE.md` без `keywords`. `git diff --check` проверяемого diff ошибок форматирования не обнаружил.

П. 8 `.agents/REVIEW_QUEUE.md` (Foundry: гонки, события, права, откат) **не применим**: среди этих 11 файлов нет `documents`, `applications`, `automation`, шаблонов или `only-war.mjs`; изменены чистые модули данных и unit-тесты. П. 9 соблюдён: ниже указаны конкретные `файл:строка`, вызовы и фактические результаты; есть отдельный раздел «Попытки сломать» с пятью и более пробами на каждый затронутый модуль. Все локальные мутации запускались по одному разу в `/tmp/ow-snap-q258`, исходник восстанавливался после каждой. После мутаций рабочее дерево снимка чистое.

## Вердикты по 14 замечаниям

### B2 — исправлено; дополнительная проблема формы аргумента

**B2 закрыто по исходному замечанию.** В `system/module/data/talents-misc.mjs:107–115` цикл на строках 108–110 проверяет оба поля `flame` и `psychicFire`; регрессионная проверка добавлена в `tests/rules/talents-misc.test.mjs:131–135`.

Повтор калибровки Q-253:

```js
fireAdmission({ target: { immune: ["fire"] }, attack: { psychicFire: "yes" } })
// RangeError: attack.psychicFire должен быть boolean: yes
```

Мутация — исключить `psychicFire` из цикла проверки — **CAUGHT**: кейс 13 падает (41 pass / 1 fail). Значит именно заявленный B2 теперь защищён.

**Отдельно, по требованию задачи о `null` и массивах там, где ожидается объект:** тот же экспорт описан с `attack: { flame?, psychicFire? }` в `system/module/data/talents-misc.mjs:103–105`, а карточка задаёт `fireAdmission({ target, attack })`. Однако `fireAdmission` не проверяет форму `attack`, а проверяет только доступные через optional chaining флаги; проверка `target` также не отклоняет массив как запись (`system/module/data/talents-misc.mjs:107–115`; карточка `rules-spec/08-combat/OW-COMBAT-TALENTS-MISC.md:117–120`). На снимке:

```js
fireAdmission({ target: { immune: [] }, attack: null })
// { admitted: true, reason: null }
fireAdmission({ target: { immune: [] }, attack: [] })
// { admitted: true, reason: null }
fireAdmission({ target: Object.assign([], { immune: [] }), attack: {} })
// { admitted: true, reason: null }
```

Здесь ожидались объектные записи; явный `null` и массивы не должны молча превращаться в допустимый обычный удар. Эту форму не покрывает добавленный тест. Это отдельный блокер по дополнительному условию задачи, а не незакрытый первоначальный тестовый пробел B2.

### B3 — закрыто

`interdictionTrigger` передаёт итоговую цель с модификаторами в `resolveRolledTest` (`system/module/data/special-comrades.mjs:338–360`, в частности 354–360); правило D-014 находится в `system/module/dice/auto.mjs:18–24` (фактические special-comrades loci — `system/module/data/special-comrades.mjs:354–360`). Граничные тесты добавлены в `tests/rules/special-comrades.test.mjs:263–283`.

Повтор калибровки: ББ 40, модификатор −60, цель −20 — броски 01/02 дают `true/false`; модификатор +60, цель 100 — броски 99/100 дают `true/false`. Это совпадает с D-014. Мутация `resolveRolledTest(p.roll, target)` → сравнение `p.roll <= target` **CAUGHT** кейсом 33: файл падает на граничных ожиданиях.

### B4 — закрыто

`harmAdmission` проверяет, что `source` — объект-запись, а `source.psychic` и `source.force` — boolean (`system/module/data/creature-traits.mjs:254–262`), как требует п. 7 карточки (`rules-spec/08-combat/OW-COMBAT-CREATURE-TRAITS.md:252`). Кейс 29 закреплён в `tests/rules/creature-traits.test.mjs:301–305`.

Повтор калибровки:

```js
harmAdmission({
  attacker: { traits: {} },
  target: { traits: { incorporeal: true } },
  source: { psychic: false, force: "yes" },
})
// RangeError: source.psychic/source.force — boolean: false, yes
```

Мутация — удалить проверку `source.force` — **CAUGHT** кейсом 29.

### B5 — исходная комбинация состояний исправлена, но `heal: null` остаётся блокером

`checkHealConsistency` проверяет наличие четырёх стадий и раненое состояние, если `heal` задан (`system/module/data/special-comrades.mjs:70–75`). Проверка вызывается до ранних выходов в `comradeHit` (`system/module/data/special-comrades.mjs:108`), `healMedicae` (`system/module/data/special-comrades.mjs:145`) и `healTick` (`system/module/data/special-comrades.mjs:167`). Тесты — `tests/rules/special-comrades.test.mjs:112–129`.

Повтор калибровки Q-253/Q-254: `dead + heal` в `healTick` и `comradeHit`, `healthy + heal` в `healMedicae`, обычный товарищ без четырёх стадий с `heal` — все дают `RangeError`. Удаление каждого из трёх вызовов `checkHealConsistency` по отдельности **CAUGHT** соответствующим тестом B5.

Но контракт данных карточки требует `heal` как объект `{ days, wounds, tests }` и разрешает только отсутствие поля у здорового/мёртвого (`rules-spec/08-combat/OW-COMBAT-SPECIAL-COMRADES.md:137`). `checkHealConsistency` пропускает только `undefined`, не проверяя форму (`system/module/data/special-comrades.mjs:70–75`). Явный `null` проходит так:

```js
healTick({ comrade: { id: "O", type: "ogryn", state: "lightlyWounded", heal: null }, days: 1 })
// возвращает исходный объект с heal: null без ошибки (system/module/data/special-comrades.mjs:167–169)
comradeHit({ id: "O", type: "ogryn", state: "lightlyWounded", heal: null })
// принимает попадание и создаёт heal: { days: 7, wounds: 1, tests: 0 }
// woundTerm нормализует null в {}: system/module/data/special-comrades.mjs:49–52
```

Для сравнения, `heal: []` бросает `RangeError` в `comradeHit`/`healTick`, а `healMedicae(... heal: null ...)` тоже бросает `RangeError` из-за отсутствующего счётчика. Значит проблема узкая, но реальна: `null` не равен отсутствующему полю в `healTick`/`comradeHit`. B5 не закрыто полностью; теста на `heal: null` нет.

### B6 — основная логика исправлена; строгая форма и защита тестами не завершены

`boolTraitsOk` требует boolean (`system/module/data/creature-traits.mjs:31–36`); вызовы стоят в `phaseShiftGrant` (`system/module/data/creature-traits.mjs:228–232`) и `harmAdmission` (`system/module/data/creature-traits.mjs:254–274`). `Boolean(...)` убран: `daemonic` и `psyker` сравниваются строго с `true` (`system/module/data/creature-traits.mjs:270–273`). Числовая многорукая характеристика не затронута: `multiArmsOf` принимает целое ≥ 2 (`system/module/data/creature-traits.mjs:38–43`), `multiArmAttacks(3)` возвращает **2**, а `multiArmGrant({ traits: { multipleArms: 3 }, ... })` принимает числовое свойство и возвращает `attacks: 2`; тест диапазона — `tests/rules/creature-traits.test.mjs:63–67`.

Повтор калибровки: `daemonic: true` допускает удар по бесплотной цели; `psyker: true` вместе с `source.force: true` тоже допускает; `daemonic: false` и `psyker: false` принимаются как boolean и не дают допуска. Строки `"no"` и числа `3`/`4` для `daemonic`/`psyker` сейчас дают `RangeError`. То есть текущая логика в `harmAdmission` отвечает требованию строгого `true`/`false`.

Остались две проблемы.

1. Прямая экспортируемая `isIncorporeal` обходит `creatureOf`: `system/module/data/creature-traits.mjs:95–99` подменяет `traits: null` на `{}` (`?? {}`), а `boolTraitsOk` вызывается для любого объекта, включая массив, без `Array.isArray`. Форма существа/`traits` описана в карточке как объект (`rules-spec/08-combat/OW-COMBAT-CREATURE-TRAITS.md:202–208`). Фактические результаты:

   ```js
   isIncorporeal({ traits: null }) // false
   isIncorporeal({ traits: [] })   // false
   ```

   В тех же формах `phaseShiftGrant` и `harmAdmission` бросают `RangeError` через `creatureOf` (`system/module/data/creature-traits.mjs:18–21`). Мутация, удаляющая прямую проверку `boolTraitsOk` из `isIncorporeal`, **SURVIVED** весь `creature-traits.test.mjs` (31/31); тесты не вызывают этот экспорт с неверно типизированным признаком напрямую.

2. Числовая строгость не защищена тестом. Кейс 29 (`tests/rules/creature-traits.test.mjs:306–309`) проверяет строковые `"no"`, но не `daemonic: 3` / `psyker: 4` → `RangeError`. Мутация, разрешающая числовые значения только для этих двух полей, **SURVIVED** (31/31). При этом текущий неизменённый код на снимке числа действительно отклоняет. Поэтому исправление работает, но регрессионная гарантия для чисел, прямо отмеченных карточкой как нормализуемых вызывающей стороной, отсутствует.

B6 — **частично закрыто**: исправлен исходный truthy-дефект, но есть незакрытая форма объекта в `isIncorporeal` и два пропуска регрессионного покрытия.

### FL-01 — закрыто

`fallDamage` проверяет заданное `meterReductions` до `?? []` (`system/module/data/flight.mjs:184–199`); тест — `tests/rules/flight.test.mjs:163–173`.

Повтор калибровки: `fallDamage({ meters: 3, roll: 5, meterReductions: null })` → `RangeError`; поле без значения → `raw: 8`; валидный элемент `{ source: "catfall", value: 2 }` → `raw: 6`. Элемент-массив с присвоенными свойствами также даёт `RangeError` (`system/module/data/flight.mjs:192–194`). Мутация удаления проверки явного `null` **CAUGHT** кейсами 31–33.

### FL-02 — закрыто

`optBool(gmAllowsHigh, "gmAllowsHigh")` стоит до ветвления атаки (`system/module/data/flight.mjs:139–155`); тест — `tests/rules/flight.test.mjs:112–117`.

Повтор калибровки с `gmAllowsHigh: "yes"` даёт `RangeError`; корректная пара `antiAir: true`, `gmAllowsHigh: true` проходит. Мутация удаления проверки `gmAllowsHigh` **CAUGHT** кейсом 23.

### CD-01 — код исправлен, один массивный guard не защищён тестом

Текущий код отдельно отклоняет массивы для `wounds` (`system/module/data/char-damage.mjs:25–30`), входного `lock` (`system/module/data/char-damage.mjs:38–44`), элемента сохранённого `locks` (`system/module/data/char-damage.mjs:62–73`) и контейнера `locks` (`system/module/data/char-damage.mjs:63`). Новый тест — `tests/rules/char-damage.test.mjs:163–175`.

На снимке `assertCharState` с декорированным массивом `locks[i]`, `applyCharDamage` с массивом `lock.wounds`, `releaseWoundsHealed` с массивом `wounds`, а также `locks: {}` — все бросают `RangeError`. Прямой вызов с декорированным массивом именно в `options.lock` тоже бросает `RangeError` в `assertLockParam`.

Однако мутация, снимающая `Array.isArray(lock)` в `assertLockParam` (`system/module/data/char-damage.mjs:38–44`), **SURVIVED** тесты (`tests/rules/char-damage.test.mjs`: 14/14). Текущий guard верен, но для отката проверки массива в самом `lock` нет регрессионного теста. Остальные проверенные мутации CD-01 — массив `wounds`, массив строки `locks[i]` и неверный контейнер `locks` — **CAUGHT**. CD-01 в рамках требования mutation testing закрыто не полностью.

### CD-02 — `null` исправлен, массив options не защищён тестом

`applyCharDamage` теперь валидирует options как объект без массива до деструктуризации (`system/module/data/char-damage.mjs:116–127`); тест — `tests/rules/char-damage.test.mjs:177–182`.

Повтор калибровки: `applyCharDamage(state, 1, null)` → `RangeError`, отсутствие третьего аргумента сохраняет прежний результат (`damage: 1`, без `locks`). Сам `options: []` на текущем снимке также даёт `RangeError` (`system/module/data/char-damage.mjs:121`).

Мутация всего options-guard **CAUGHT** тестом на `null`, но более узкая мутация, разрешающая массив (`Array.isArray(options)` удалён при сохранении остальных условий), **SURVIVED** (`tests/rules/char-damage.test.mjs`: 14/14). CD-02 исправляет исходный null-TypeError, но обязательная защита тестами для массива options отсутствует.

### OR-01 — закрыто

Вход `order.group` проверяется всякий раз, когда поле задано (`system/module/data/orders.mjs:281–287`); тест — `tests/rules/orders.test.mjs:548–553`. Повтор калибровки с `group: null` и `group: []` → `RangeError`. Мутация, снова трактующая `null` как отсутствие группы, **CAUGHT** тестом OR-01.

### OR-02 — закрыто для верхнего уровня журнала и его элементов

`ordersThisTurn` по умолчанию пуст только при `undefined`; заданный контейнер должен быть массивом, а элемент — не-null, не-массивной записью (`system/module/data/orders.mjs:203–209`). Тесты — `tests/rules/orders.test.mjs:554–564`.

Повтор калибровки: `ordersThisTurn: null`, `ordersThisTurn: {}`, `ordersThisTurn: [null]` и `[[]]` → `RangeError`. Отсутствие поля по-прежнему даёт пустой журнал. Мутации восстановления `?? []`, снятия проверки контейнера и снятия проверки элемента журнала все **CAUGHT** соответствующими OR-02 тестами.

### OR-03 — сканирование всех конфликтующих записей исправлено; вложенная форма `group` не проверяется

Сверяются все строки того же `instance` (`system/module/data/orders.mjs:288–295`); OR-03 проверяет конфликт `max` и `order.id`, а также согласованный журнал (`tests/rules/orders.test.mjs:565–586`). Мутация, возвращающая сверку только с первой строкой, **CAUGHT**.

Но журнал валидирует лишь внешнюю запись на `system/module/data/orders.mjs:207–208`. Вложенный `group` сохранённой записи не проверяется: на `system/module/data/orders.mjs:290` код сразу читает `e.group.instance`. При новом групповом приказе с `ordersThisTurn: [{ kind: "specialty", group: null, ... }]` фактически получен нативный `TypeError: Cannot read properties of null (reading 'instance')`, не требуемый `RangeError`. Декорированный массив `{ instance: "mom1", max: 3 }` в поле сохранённого `group` принимается и позволяет принять следующего исполнителя. П. 1.8 требует запись `group = { instance, max }` (`rules-spec/08-combat/OW-COMBAT-ORDERS.md:144,166`); текущий OR-03 тест проверяет конфликты значений, но не неверную вложенную форму.

Следовательно, OR-03 устраняет исходное сравнение только первой записи, но блок проверки повреждённого сохранённого журнала не закрыт.

### OR-04 — закрыто

Проверка количества мест и повторного исполнителя находится в `system/module/data/orders.mjs:298–302`; новый тест — `tests/rules/orders.test.mjs:589–596`.

Повтор калибровки для `max: 3`: после принятия S1 повтор S1 при свободных местах → `ORDER_LIMIT`; другой исполнитель S2 → принят. Мутация удаления проверки уникальности исполнителя **CAUGHT** (кейс OR-04), в отличие от исходного теста, где исчерпанный `max` мог маскировать эту ветвь.

### OR-05 — закрыто

`canRun` проверяет объект/не-массив, нормализованный набор `state` и затем правило бега (`system/module/data/orders.mjs:633–642`). Тест — `tests/rules/orders.test.mjs:604–608`.

Повтор калибровки: `canRun({ state: "bogus" })`, `{}` и огрин с `state: "wounded"` дают `RangeError`; огрин с `lightlyWounded` возвращает `true`. Мутация удаления проверки state **CAUGHT** кейсом OR-05.

## «Попытки сломать» — фактические пробы по модулям

Первые строки в группах воспроизводят калибровки Q-253/Q-255; остальные проверяют строгие границы, названные в задаче. Результат указывается как фактический выход снимка. Невалидные случаи отмечены как пробелы, если вместо требуемого `RangeError` принят вход или возник другой тип исключения.

### `talents-misc.mjs`

| Вызов | Результат |
|---|---|
| `fireAdmission({target:{immune:["fire"]},attack:{psychicFire:"yes"}})` | `RangeError` |
| `fireAdmission({target:{immune:[]},attack:null})` | `{admitted:true,reason:null}` — **пробел: null вместо объектного attack** |
| `fireAdmission({target:{immune:[]},attack:[]})` | `{admitted:true,reason:null}` — **пробел: массив вместо записи attack** |
| `fireAdmission({target:Object.assign([],{immune:[]}),attack:{}})` | `{admitted:true,reason:null}` — **пробел: массив вместо записи target** |
| `fireAdmission({target:null,attack:{}})` | `RangeError` |

### `special-comrades.mjs`

| Вызов | Результат |
|---|---|
| «Перехват»: roll 01, ББ 40, −60 (target −20) | `success: true` |
| «Перехват»: roll 02, ББ 40, −60 (target −20) | `success: false` |
| «Перехват»: roll 99, ББ 40, +60 (target 100) | `success: true` |
| «Перехват»: roll 100, ББ 40, +60 (target 100) | `success: false` |
| `healTick(dead + {days:1,wounds:1,tests:0})` | `RangeError` |
| `healMedicae(healthy + валидный heal)` | `RangeError` |
| `healTick(lightlyWounded + heal:null)` | исходный объект возвращён с `heal:null` — **пробел** |
| `comradeHit(lightlyWounded + heal:null)` | переход в `heavilyWounded`, heal пересоздан — **пробел** |

### `creature-traits.mjs`

| Вызов | Результат |
|---|---|
| `multiArmAttacks(3)`; `multiArmGrant({traits:{multipleArms:3},...})` | `2`; grant принимает числовое поле, `attacks: 2` |
| `harmAdmission(daemonic:true, цель incorporeal, source false/false)` | `{admitted:true,reason:null}` |
| `harmAdmission(daemonic:false, psyker:false, цель incorporeal, source false/true)` | `{admitted:false,reason:"INCORPOREAL_TARGET"}` — оба boolean принимаются |
| `harmAdmission(psyker:true, source.force:true, цель incorporeal)` | `{admitted:true,reason:null}` |
| Те же пробы с `daemonic:3` / `psyker:4` | `RangeError` |
| `phaseShiftGrant({traits:null})` и `phaseShiftGrant({traits:[]})` | `RangeError` |
| `isIncorporeal({traits:null})` / `isIncorporeal({traits:[]})` | `false` / `false` — **пробел формы прямого экспорта** |

### `flight.mjs`

| Вызов | Результат |
|---|---|
| `fallDamage({meters:3,roll:5,meterReductions:null})` | `RangeError` |
| `fallDamage({meters:3,roll:5})` | `raw: 8` |
| `fallDamage({meters:3,roll:5,meterReductions:[{source:"catfall",value:2}]})` | `raw: 6` |
| Элемент reductions — декорированный массив `{source:"x",value:1}` | `RangeError` |
| `altitudeAttack(... gmAllowsHigh:"yes")` | `RangeError` |
| `altitudeAttack(... antiAir:true, gmAllowsHigh:true)` | `{ok:true,modifiers:[]}` |

### `char-damage.mjs`

| Вызов | Результат |
|---|---|
| `applyCharDamage(state,1,null)` | `RangeError` |
| `applyCharDamage(state,1,[])` | `RangeError` |
| `applyCharDamage(state,1,{lock: decorated-array})` | `RangeError` |
| `applyCharDamage(state,1,{lock:{until:"woundsHealed",wounds:decorated-array,...}})` | `RangeError` |
| `assertCharState({...,locks:[decorated-array]})` | `RangeError` |
| `assertCharState({...,locks:{...}})` | `RangeError` |
| `releaseWoundsHealed(...,decorated-array)` | `RangeError` |

### `orders.mjs`

| Вызов | Результат |
|---|---|
| Новый `order.group:null` / `order.group:[]` | `RangeError` |
| `ordersThisTurn:null` / `ordersThisTurn:{}` | `RangeError` |
| `ordersThisTurn:[null]` / `[[]]` | `RangeError` |
| Сохранённая строка с `group:null` при новом групповом приказе | нативный `TypeError` — **пробел OR-03** |
| Сохранённая строка с декорированным массивом в `group` | принимается — **пробел OR-03** |
| `max:3`: S1 принят, повтор S1, затем S2 | `true`, `ORDER_LIMIT`, `true` |
| `canRun({state:"bogus"})` | `RangeError` |

## Результаты локальных мутаций

Каждая мутация запускалась отдельно командой `node --test` для своего файла: B2 — `tests/rules/talents-misc.test.mjs`; B3/B5 — `tests/rules/special-comrades.test.mjs`; B4/B6 — `tests/rules/creature-traits.test.mjs`; FL — `tests/rules/flight.test.mjs`; CD — `tests/rules/char-damage.test.mjs`; OR — `tests/rules/orders.test.mjs`. После каждой мутации исходный файл восстанавливался. **CAUGHT** — таргетный файл упал, мутант обнаружен; **SURVIVED** — тесты завершились успешно.

| Пункт | Мутация | Результат |
|---|---|---|
| B2 | Исключить `psychicFire` из проверки типов | **CAUGHT**, кейс 13 |
| B3 | Подменить `resolveRolledTest` сравнением `roll <= target` | **CAUGHT**, кейс 33 |
| B4 | Убрать проверку типа `source.force` | **CAUGHT**, кейс 29 |
| B5 | Убрать `checkHealConsistency` из `comradeHit` | **CAUGHT**, B5 |
| B5 | Убрать `checkHealConsistency` из `healMedicae` | **CAUGHT**, B5 |
| B5 | Убрать `checkHealConsistency` из `healTick` | **CAUGHT**, B5 |
| B6 | Исключить `daemonic` из списка валидируемых признаков | **CAUGHT**, кейс 29 |
| B6 | Исключить `psyker` из списка валидируемых признаков | **CAUGHT**, кейс 29 |
| B6 | Убрать проверку `phase` в `phaseShiftGrant` | **CAUGHT**, кейс 29 |
| B6 | Убрать прямой `boolTraitsOk` из `isIncorporeal` | **SURVIVED**, 31/31 |
| B6 | Разрешить числа вместо boolean только для `daemonic`/`psyker` | **SURVIVED**, 31/31 |
| FL-01 | Убрать раннюю проверку `meterReductions` до `?? []` | **CAUGHT**, кейсы 31–33 |
| FL-02 | Убрать проверку `gmAllowsHigh` | **CAUGHT**, кейс 23 |
| CD-01 | Убрать отказ от массива в `assertWoundsShallow` | **CAUGHT**, CD-01 |
| CD-01 | Убрать отказ от массива в `assertLockParam` | **SURVIVED**, 14/14 |
| CD-01 | Убрать отказ от массива в записи `locks[i]` | **CAUGHT**, CD-01 |
| CD-01 | Убрать проверку контейнера `locks` | **CAUGHT**, CD-01 |
| CD-02 | Убрать весь type-guard options | **CAUGHT**, CD-02 (`null`) |
| CD-02 | Убрать только `Array.isArray(options)` | **SURVIVED**, 14/14 |
| OR-01 | Снова считать `group:null` отсутствующим полем | **CAUGHT**, OR-01 |
| OR-02 | Снова нормализовать явный null через `?? []` | **CAUGHT**, OR-02 |
| OR-02 | Убрать проверку контейнера журнала на массив | **CAUGHT**, OR-02 |
| OR-02 | Убрать проверку строк журнала на запись-объект | **CAUGHT**, OR-02 |
| OR-03 | Сверять только первую запись группы | **CAUGHT**, OR-03 |
| OR-04 | Убрать проверку повторного исполнителя | **CAUGHT**, OR-04 |
| OR-05 | Убрать проверку допустимого `state` в `canRun` | **CAUGHT**, OR-05 |

**Итого:** 26 мутаций: **22 CAUGHT**, **4 SURVIVED**. Выжившие — B6 direct-helper и numeric-проверка, CD-01 `lock`-массив и CD-02 options-массив; это не теоретические предположения, а успешные прогоны мутированных таргетных файлов.

## Ограничения

- Проверен только заданный diff `9222c56c…2e577908` в `system/module/data` и `tests/rules`, перечисленные калибровки и дополнительные проверки объектных форм по заданию. Полный новый поиск по хранилищам не выполнялся.
- Foundry runtime/smoke не проводился и не требовался: код Foundry в diff отсутствует.
- Карточки, `.agents/DECISIONS.md`, `.agents/REVIEW_QUEUE.md`, реализация и тесты в рабочей ветке не изменялись; в отчёте зафиксирован вердикт по каждому пункту и каждой затронутой карточке.

## Ответ аналитика

Принято полностью. Все остатки — тот же класс дефекта, что B-064 (явный `null`/массив вместо записи, непокрытые тестом `Array.isArray`). По решению пользователя D-146 B-064 выполняется механическим проходом; остатки этого ревью — первая часть задачи **C-066** (п. 2): B2 (`fireAdmission` — `attack`/`target`), B5 (`heal: null`), B6 (`isIncorporeal` — форма `traits` и числа в `daemonic`/`psyker`), CD-01/CD-02 (тесты на `Array.isArray`), OR-03 (вложенный `group` записи журнала). FL-01/FL-02, B3, B4, OR-01/02/04/05 — закрыты. Пункт 10 «Строгая форма входа» добавлен в раздел «Ревью кода».
