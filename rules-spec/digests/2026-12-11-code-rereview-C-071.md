# Q-268 — повторное ревью C-071 / B-064 по Q-263

**Снимок:** `f8894eae`
**База:** `680766f3`
**Объём:** `git diff 680766f3 f8894eae -- system tests` — 16 файлов, +297/−56.
**Вердикт: BLOCK.** Конкретные воспроизведения Q-263 №1–7 в основном исправлены, решения аналитика соблюдены, игровая механика на проверенных корректных входах не изменилась. Но дополнительный проход по изменённым функциям нашёл оставшиеся нарушения строгой формы входа (R1–R5), а одна добавленная группа проверок `interdiction` не защищена тестами от отката.

## Проверки

- На снимке `npm run -s check` завершился успешно: **1296/1296** тестов; `lint-v14`, i18n (262 ключа), карточки и tables (31) — OK. Остались три предупреждения `нет keywords` для `OW-DATA-ACTOR`, `OW-DATA-ITEM`, `OW-UI-ATTACK-SLICE`; это не ошибки прогона.
- На базе после `npm ci`: `npm test` — **1288/1288**.
- `git diff --check 680766f3 f8894eae -- system tests` чистый. После локальных мутаций сверено содержимое всех 16 файлов: оно совпадает со снимком `f8894eae`.
- Независимо выполнено 40 представительских проверок некорректных форм по Q-263 и решениям C-071: все ожидаемые случаи дали `RangeError`. Проверки решений: отсутствие `woundTerm`/счётчиков даёт 0, явный `null` для `wounds`/`tests` даёт `RangeError`; `group: null` остаётся допустимым, отсутствие `group` даёт `RangeError`; `fireAdmission` без `attack` и `fallbackProfile: null` дают `RangeError`.
- Сравнены 21 репрезентативный вызов с корректными входами на базе и снимке (`fireAdmission`, таланты, лечение, многорукие существа, характеристики, приказы, полёт и осечки): результаты совпали **21/21**. Единственное отдельно проверенное изменение для пропущенного поля — ожидаемое отклонение `fireAdmission({ target: { immune: [] } })`: база возвращает `{ admitted: true, reason: null }`, снимок — `RangeError`.

### Повтор Q-263 №1–7

| Пункт | Результат на снимке |
|---|---|
| №1 — `requireArray` | Экспорт есть; отсутствующее значение и не-массив дают `RangeError`. Тест helper-а ловит удаление проверки. |
| №2 — TALENTS-MISC | Прежние примеры с массивами вместо `ripperChargeMove`/`agilityTest`/`actionCheck`/`items[]` дают `RangeError`; `actionCheck.ok` проверяется как boolean; отсутствие `attack` отклоняется. |
| №3 — SPECIAL-COMRADES | `gladiusUltra` отклоняет массивы вместо `p`/`contact`; `woundTerm` соблюдает ruling для отсутствующих и `null` счётчиков. `interdiction` также содержит guards, но их мутационная защита отсутствует (см. ниже). |
| №4 — CREATURE-TRAITS | Проверки `creature`, `talents`, флагов, `arms`-контейнера, `ctx`, обязательного `group` и элементов `attacks` воспроизведены. `group: null` сохранён. |
| №5 — CRITICAL | `assertCharState` отвергает `c`-массив/`null`; `currentCharValue` отвергает массив/`null` для `mods`. |
| №6 — ORDERS | Воспроизведения для записей, boolean, обязательных `grants`/`contacts`/счётчиков и nullable-полей дают `RangeError` на проверенных обычных путях. Найдены обходы проверки ранними возвратами (R3–R4). |
| №7 — FLIGHT | `fallDamage` и `altitudeChange` отвергают массивы вместо верхней записи. |

Отдельное решение C-067 по `fallbackProfile` также исполнено: отсутствие поля сохраняет прежний путь, явный `null` и массив отвергаются.

### Мутации

Независимо повторены шесть мутаций из отчёта C-071; каждая роняет свой целевой файл тестов. Дополнительно проверено, что тесты helper-ов ловят снятие проверок `requireArray` и `requireBool`.

| Локальная мутация | Результат |
|---|---|
| Вернуть допуск отсутствующего `attack` в `fireAdmission` | Поймана: `talents-misc.test.mjs`, 42 pass / 2 fail из 44. |
| Удалить `requireRecord` из `isIncorporeal` | Поймана: `creature-traits.test.mjs`, 32/33 pass. |
| Снова разрешить отсутствующий `group` | Поймана: `creature-traits.test.mjs`, 32/33 pass. |
| Вернуть `?? 0` для `comradeResolveRound` | Поймана: `orders.test.mjs`, 65/66 pass. |
| Заменить обязательный `grants` на `optionalArray` | Поймана: `orders.test.mjs`, 65/66 pass. |
| Снова пропускать `fallbackProfile: null` | Поймана: `jams.test.mjs`, 37/38 pass. |
| Снять проверку `requireArray` / `requireBool` | Каждая поймана: `validate.test.mjs`, 10/11 pass. |
| Удалить новый `interdiction` top-record guard; отдельно — guard `contact` | **Обе мутации пережили тесты:** `special-comrades.test.mjs`, 37/37 pass. Сейчас код отклоняет декорированный `p`; без guard тот же вызов принимает директиву. Сейчас `contact: []` перед `CAPPED` даёт `RangeError`; без локального guard функция возвращает `CAPPED`. В тестах есть только успешный `interdiction` и `CAPPED` с корректным контактом — ни один новый guard не защищён от отката. |

## Блокирующие замечания

### R1 — верхние аргументы-записи не проверяются в трёх изменённых функциях

`system/module/data/talents-misc.mjs:171–172` деструктурирует `o` в `neverDie` без `requireRecord`. `system/module/data/orders.mjs:590–609` аналогично читает `p` в `comradeFear` и `comradeResolveRound` без проверки записи. Это те же формы, которые C-071 исправляет у соседних функций.

Воспроизведено на снимке:

```js
neverDie(Object.assign([], {
  category: "wounds", inCombat: true, active: [], incapacitated: false,
  actionCheck: { ok: true }, fate: { max: 1, value: 1, temporary: [] },
}));
// ACCEPT: успешный грант и списание fate.value 1 → 0

comradeFear(Object.assign([], { pcPassed: false, fearImmune: false }));
// ACCEPT: { acts: false, panic: true, shockRow: "81-00" }

comradeResolveRound(Object.assign([], { insanity: 0, corruption: 0 }));
// ACCEPT: { dead: false }
```

Передача `null` в эти входы даёт нативный `TypeError` (в `neverDie` — при деструктуризации), а не `RangeError`. JSDoc задаёт все три аргумента как записи/объекты. Нужен `requireRecord` до чтения полей и тесты как для `null`, так и для декорированного массива.

### R2 — `currentCharValue` не валидирует optional boolean `halved`

В `system/module/data/char-damage.mjs:92–99` новая проверка `mods` ограничивается формой записи; `halved` затем используется как truthy. JSDoc `:88` объявляет `halved?: boolean`.

```js
currentCharValue({ base: 35, permLoss: 0, damage: 0 }, { halved: "yes" }); // 18
currentCharValue({ base: 35, permLoss: 0, damage: 0 }, { halved: null }); // 35
```

Оба явно заданных значения не boolean, но не приводят к `RangeError`. Проверять `halved` через `optionalBool` и добавить тесты для строки и `null`.

### R3 — ранний возврат `giveOrder` обходит проверки переданных optional-полей

`giveOrder` возвращает успех для `kind: "general"` в `system/module/data/orders.mjs:223–242`, раньше проверок `task` и `coverReachable` на `:328–340`. Поэтому переданные значения, нарушающие их объявленные типы, никак не проверяются:

```js
const comrade = { id: "C", type: "common", temporary: false, state: "healthy", turn: { actions: [] } };
giveOrder({
  order: { id: "squadFire", kind: "general" }, comrade,
  contact: { distance: 8 }, canDeliver: true, task: null,
});
// ACCEPT: { ok: true, general: true }

giveOrder({
  order: { id: "squadFire", kind: "general" }, comrade,
  contact: { distance: 8 }, canDeliver: true, coverReachable: "yes",
});
// ACCEPT: { ok: true, general: true }
```

`p.task` объявлен необязательной записью (`orders.mjs:180–181`), `p.coverReachable` — необязательным boolean (`:177`); явно переданные `null`/строка должны быть ошибкой формы. Комментарий к `taskInput` на `:328–329` прямо заявляет проверку при любом приказе, но общий приказ до неё не доходит. Валидировать заданные optional-поля до веток с ранним возвратом.

### R4 — `applicableOrders` проверяет `tracer` только при наличии применимого огня

В `system/module/data/orders.mjs:487–489` `optionalBool(p.tracer, "tracer")` вызывается лишь внутри `if (fires.length > 0)`. При корректной записи аргументов, но пустом списке грантов, неверный boolean тихо проходит:

```js
applicableOrders({ grants: [], contacts: {}, tracer: "yes" });
// ACCEPT: { testModifiers: [], grants: [] }
```

Вызов с применимым ranged `fireOrder` уже даёт `RangeError`, поэтому тест C-071 проверяет только этот путь. `tracer` объявлен как optional boolean (`orders.mjs:446`); его тип следует валидировать на входе, независимо от того, применится ли грант.

### R5 — проверки вложенных записей и типов элементов остаются поверхностными

После проверки `arms` как контейнера `multiArmGrant` читает `arms[k].mode`/`oneHanded`/`id` без проверки самих предметов как записей (`system/module/data/creature-traits.mjs:146–160`). Карточка CREATURE-TRAITS требует для каждого ненулевого значения `arms` форму предмета из TWO-WEAPON (`rules-spec/08-combat/OW-COMBAT-CREATURE-TRAITS.md:205`). Декорированные массивы вместо обоих предметов проходят и создают грант:

```js
const a = Object.assign([], { id: "A", mode: "melee", oneHanded: true });
const b = Object.assign([], { id: "B", mode: "melee", oneHanded: true });
multiArmGrant({
  traits: { multipleArms: 2 }, talents: { twoWeaponMelee: true }, arms: { L: a, R: b },
});
// ACCEPT: grant.items = ["A", "B"]
```

Есть и неглубокая проверка массивов/optional-полей в изменённых функциях:

- `fireAdmission` проверяет, что `target.immune` — массив, но не что его элементы — строки (`talents-misc.mjs:108, 123`): `immune: [null]` возвращает `{ admitted: true, reason: null }`, хотя JSDoc задаёт `string[]`.
- `neverDie` проверяет `active` только как массив (`talents-misc.mjs:164–178`): `active: [null]` не вызывает ошибку и путь тратит Fate, хотя JSDoc задаёт `string[]`.
- `quickDrawGrants` проверяет `items[]` как запись, но не валидирует заданные `mode`/`weaponClass` как строки (`talents-misc.mjs:202–223`): `{ id: "A", mode: 7, oneHanded: true }` молча даёт `[]`, несмотря на строковый тип полей в JSDoc.

Эти элементы и поля должны валидироваться по контрактам, а не молча превращаться в «предмет/иммунитет/активный эффект отсутствует».

## Недостающая мутационная защита `interdiction`

Это не ошибка поведения текущего кода: `interdiction` действительно проверяет верхний `p` и `contact` через `requireRecord`/`requireObject` (`system/module/data/special-comrades.mjs:315–320`). Но тестовый блок C-071 (`tests/rules/special-comrades.test.mjs:421–437`) проверяет только `gladiusUltra` и `woundTerm`; новый `interdiction` guard не имеет отдельной проверки. В локальном мутанте удаление проверки `p` пропускает декорированный массив и позволяет отдать приказ; удаление проверки `contact` при `contact: []` и `pcTurn` с cap `all` меняет требуемый `RangeError` на ранний `{ ok: false, code: "CAPPED" }`. В обоих случаях весь `special-comrades.test.mjs` остаётся зелёным (**37/37**). Добавить тесты, воспроизводящие обе формы до семантического раннего возврата.

## Итог

Q-263 №1–7 и аналитические rulings подтверждены на исходных примерах; все шесть заявленных мутаций C-071 независимым прогоном пойманы, механика на проверенных корректных входах совпадает с базой. **C-071 пока не принимать:** R1–R5 оставляют входы вне контракта принятыми/нормализованными, и проверки `interdiction` не защищены требуемыми регрессионными тестами.

## Ответ аналитика

Принято: **BLOCK**, R1–R5 и отсутствие мутационной защиты `interdiction`. Решения аналитика соблюдены, механика не изменилась — спасибо за дифференциальную проверку.

Дальше B-064 идёт через контрактный фаззер (D-148). R1–R5 — частные случаи того, что фаззер ловит автоматически:
- верхняя запись;
- `optionalBool`;
- проверка за ранним возвратом — примеры обязаны проходить ветку общего приказа с заполненными `task`/`coverReachable`;
- `tracer` при пустых грантах;
- элементы массивов и вложенные записи.

Доработка — C-075 вместе с самим фаззером, повторное ревью — после неё.
