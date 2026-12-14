# Q-285 — повторное ревью C-094 (D-157)

Проверен снимок `75807941be8f28981ef2a0a3aad83d707c8f054c` (импорт C-094). Объём узкий: повтор Q-283 §§2.7–2.8, безопасность `show()` и работа мутации `nullProto` в режиме `module`. Известную неполноту D-157 п. 3 (замена значения любого типа, а не только записи) не переоткрываю: аналитик назначил её в C-088, шаг 0.

## Вердикт

**PASS — блокирующих замечаний по исправлениям Q-283 не найдено.** Пример Q-283 2.7 теперь отвергается на неописанном пути второго элемента `Array<TraitChange>`; оба примера Q-283 2.8 завершаются `RangeError`, а не ошибкой преобразования. `show()` возвращает строку на проверенных примитивах и экзотических объектах, не вызывая `toString`, `valueOf` или `Symbol.toPrimitive`. Мутация `nullProto` включена в модульном прогоне и ловит небезопасное форматирование.

## 1. Q-283 2.7 — неизвестное поле во втором элементе массива

В `tests/helpers/contract-fuzz.mjs:356–376` `collectPaths` обходит каждый индекс массива и элементы `Set`; `runModuleMode` проверяет каждый полученный путь через `typeAtPath` (`:736–756`). В `tests/helpers/jsdoc-shape.mjs:778–816` любой цифровой сегмент массива ведёт к типу элемента, а сегмент Set вида `set{i}` — к типу элемента Set. Неизвестное поле внутри записи второго элемента поэтому не теряется.

Повторил реальную форму `effectiveJamTraits` из JSDoc `system/module/data/jams.mjs:209–212` с корректными `weapon` и `grants` и двумя `TraitChange`, добавив `undocumented: true` во второй элемент. Вызов `fuzzContract(..., {module: "system/module/data/jams.mjs", ...})` завершился ожидаемой ошибкой:

```text
[fuzz] effectiveJamTraits: вызов 0, путь '2.1.undocumented' не описан в JSDoc system/module/data/jams.mjs:effectiveJamTraits — недокументированная ветка (D-152)
```

Это повторяет блокирующее воспроизведение Q-283 на реальной форме; регрессия закреплена в `tests/helpers/contract-fuzz.test.mjs:398–412`. Проверки `typeAtPath` для массива и Set — `tests/helpers/jsdoc-shape.test.mjs:234–251`.

## 2. Q-283 2.8 — безопасная диагностика

`show(v)` в `system/module/data/validate.mjs:17–30` ветвится по `typeof`, форматирует объекты как литералы, а исключение преобразования ловит и заменяет строкой-заглушкой. В изменённых диагностических путях `jams.mjs` потенциально непримитивные значения передаются через `show()` (например, `die()` — `:45–53`, `fallbackProfile` — `:112–121`, `jamConsequences`/`resolveJam` — `:287–303`, `:324–338`). Остальные интерполируемые значения в этих путях уже ограничены типом (строковые метки, целый `min`); `String()` в `show()` применяется только к примитивам. Небезопасной интерполяции непроверенного объектного входа в просмотренных сообщениях не осталось.

Повторил оба примера Q-283:

- `jamConsequences({ id: "x", fallbackProfile: { bad: { toString: "not callable" } } }, "single")` → **RangeError**, сообщение заканчивается на `[object]`.
- `jamConsequences({ id: "x", sensitive: true }, "single", () => ({ toString: "not callable" }))` → **RangeError**, сообщение `rng() должен быть в [0, 1): [object]`.

Проверка непосредственно `show()` охватила 19 значений: `null`/`undefined`, boolean, числа включая `NaN`/`Infinity`, bigint, строки, обычные и пустые `Symbol`, функцию, массив, запись без прототипа, объект с невызываемым `toString`, объект с бросающими `toString`/`valueOf`/`Symbol.toPrimitive`, proxy с бросающим `get` и отозванный proxy. Все вызовы вернули строки; для отозванного proxy — `<непреобразуемое значение>`. Счётчик пользовательских методов приведения остался **0**. Регрессии `validate.test.mjs:13–46` также проверяют пользовательские преобразователи и `RangeError` у валидаторов.

## 3. Мутация `nullProto` в режиме `module`

`runModuleMode` передаёт `{ undef: true, nullProto: true }` в генератор (`tests/helpers/contract-fuzz.mjs:805`); генератор создаёт `Object.create(null)` для записи (`:172–197`). Проверил обе стороны гейта: `listMutations([record])` не выдаёт `nullProto`, а `listMutations([record], { nullProto: true })` выдаёт её для пути `0`. Модульный self-test с небезопасным шаблонным преобразованием ловит именно мутацию «объект без прототипа» (`tests/helpers/contract-fuzz.test.mjs:442–453`); независимый запуск дал ожидаемую диагностику о `TypeError` мутанта внутри JSDoc-формы. Тем самым проверено, что мутация запускается и обнаруживает небезопасное форматирование. Полнота по значениям не-записям исключена из повторного объёма согласно ответу аналитика и C-088/0.

## Попытки сломать

Для воспроизводимости: `bad = { toString: "not callable" }`; `hostile` — объект с бросающими `toString`, `valueOf` и `Symbol.toPrimitive` и счётчиком вызовов. В пунктах ниже `hostileKind`/`hostileValue` — тот же объект.

### `system/module/data/validate.mjs` — безопасное представление и валидаторы

1. `show({toString: "not callable"})` → `[object]`.
2. `show(Object.create(null))` → `[object]`.
3. `show(hostile)` для объекта с бросающими `toString`, `valueOf` и `Symbol.toPrimitive` → `[object]`; счётчик методов не изменился.
4. `show(отозванный Proxy)` → `<непреобразуемое значение>`, исключение наружу не вышло.
5. `requireBool(объект с пользовательскими методами, "flag")` → `RangeError`, не `TypeError`.
6. `requireInt(Symbol("bad"), "n")` → `RangeError` с `Symbol(bad)`.
7. `requireArray(объект с пользовательскими методами, "xs")` → `RangeError`, сообщение содержит `[object]`.

Реализация: `validate.mjs:17–30`, `:54–59`, `:85–89`, `:152–155`, `:167–170`.

### `system/module/data/jams.mjs` — реальные диагностические пути

1. Вызов `fuzzContract(effectiveJamTraits, ...)` с `undocumented` в `traitChanges[1]` → D-152-ошибка на пути `2.1.undocumented`.
2. `jamConsequences({id: "x", fallbackProfile: {bad}}, "single")`, где `bad.toString` — строка → `RangeError`, `[object]`.
3. `jamConsequences({id: "x", sensitive: true}, "single", () => bad)` → `RangeError` из `die()`, `[object]`.
4. `jamConsequences({id: "x"}, hostileKind)` с бросающим `Symbol.toPrimitive` → `RangeError`, `[object]`; преобразователь не вызван.
5. `effectiveJamTraits({quality: hostileValue})` → `RangeError`, `[object]`.
6. `resolveJam({kind: hostileKind, weapon: {id: "x"}})` → `RangeError`, `[object]`.
7. `jamConsequences({id: "x"}, "single", hostileValue)` → `RangeError`, `[object]`.

Пути: `jams.mjs:112–121`, `:215–221`, `:287–303`, `:324–338`.

### `tests/helpers/contract-fuzz.mjs` — обход путей и мутация

1. `listMutations([record])` → мутации `nullProto` нет (legacy mode).
2. `listMutations([record], {nullProto: true})` → `nullProto@0`.
3. `listMutations([{a:[{b:true},{c:1}]}], {nullProto:true})` → создаёт мутации второго элемента, включая `nullProto@0.a.1`.
4. Модульный `fuzzContract` с мутантом, который форматирует входную запись шаблонной интерполяцией → ошибка именно для «объекта без прототипа», с фактическим `TypeError` мутанта.
5. `fuzzContract(effectiveJamTraits, реальный пример с undocumented в traitChanges[1])` → D-152-ошибка на `2.1.undocumented`.
6. Корректный профиль `effectiveJamTraits` (два известных `TraitChange`, без лишнего ключа) → проходит модульный аудит, **91 мутация**.

Реализация: `contract-fuzz.mjs:172–224`, `:356–376`, `:736–756`, `:805`; самотесты — `contract-fuzz.test.mjs:398–453`.

### `tests/helpers/jsdoc-shape.mjs` — соответствие путей типам

1. `typeAtPath(params, ["0", "0", "tag"])` для `Array<{tag:string}>` → тип `string`.
2. Индекс массива `1` (`["0", "1", "tag"]`) → тип `string`.
3. Большой индекс массива `42` (`["0", "42", "tag"]`) → тип `string`.
4. Неописанное поле элемента (`["0", "1", "bogus"]`) → `null`.
5. Элемент Set `set0` (`["1", "set0", "tag"]`) → тип `string`.
6. Элемент Set `set7` (`["1", "set7", "tag"]`) → тип `string`.
7. Неописанное поле элемента Set (`["1", "set0", "bogus"]`) → `null`.
8. Цифровой сегмент для Set (`["1", "0", "tag"]`) → `null`.

Реализация `typeAtPath`: `jsdoc-shape.mjs:778–816`; все восемь проверок закреплены в `jsdoc-shape.test.mjs:234–251`. Эти атаки проверяют именно diff C-094; новых находок на реальных формах не получено.

## Проверки

- `npm ci && npm run -s check` на снимке `75807941` — **exit 0**, **1689/1689**, fail 0; lint-v14, i18n (337 ключей) и таблицы (31) — OK. Три предупреждения `нет keywords` для `OW-DATA-ACTOR.md`, `OW-DATA-ITEM.md` и `OW-UI-ATTACK-SLICE.md`.
- `npm test` — **1689/1689**, fail 0.
- `node --test tests/helpers/contract-fuzz.test.mjs tests/helpers/jsdoc-shape.test.mjs tests/rules/validate.test.mjs tests/contracts/jams.contract.test.mjs` — **90/90**, fail 0.
- Самостоятельные воспроизведения Q-283 2.7/2.8, пробы `show()` и модульной мутации — ожидаемые результаты, описанные выше.
- `git diff --check 642b22efd45ed36125709b4eeef5f3b8d6d17b2e 75807941` — замечаний нет.
