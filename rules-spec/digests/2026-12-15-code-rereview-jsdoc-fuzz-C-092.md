# Q-283 — повторное ревью JSDoc-фаззера после C-092

Проверен снимок `642b22efd45ed36125709b4eeef5f3b8d6d17b2e` (импорт C-092; источник C-092 в отчёте исполнителя — `308f6a0`). Сверены решения D-152…D-156, отчёт исполнителя `rules-spec/digests/2026-12-15-code-jsdoc-fuzz-gen-C-092.md` и предыдущий отчёт Q-281 `rules-spec/digests/2026-12-14-code-rereview-jsdoc-fuzz-C-090.md`.

## Вердикт

**BLOCK.** Воспроизведения Q-281 2.4–2.6 закрыты, но остались две блокирующие проблемы на реальных формах JSDoc из `system/module/data/*`: D-152-проверка не замечает неизвестное поле во втором элементе массива записей, а новые проверки `jams.mjs` могут выбросить `TypeError` при форматировании значения, до вызова `fail()` с `RangeError`.

## 1. Повтор Q-281 2.4–2.6

| Воспроизведение Q-281 | Результат на `642b22ef` |
|---|---|
| 2.4(a): обязательный `number` принимает явный `undefined` | **PASS:** D-156-тест ловит мутацию `undefArg` как вход вне JSDoc. |
| 2.4(b): обязательный параметр пропущен вызовом без аргумента | **PASS:** мутация `truncArg` обнаруживается. |
| 2.4(c): лишний позиционный аргумент | **Не finding:** он намеренно не мутируется по D-156 п. 1; это закреплено самотестом. |
| 2.4(d): явный `undefined` у optional вызывает `TypeError` | **PASS:** недопустимый `TypeError` обнаруживается. |
| 2.5(a): неверный элемент `Set<number>` | **PASS:** элементная мутация `0.set0` ловит мутант. |
| 2.5(b): неверный второй элемент `Array<number>` | **PASS:** путь `0.1` мутируется и ловит мутант. |
| 2.6(a): неверный результат callback, включая `Symbol` | **PASS:** `Symbol("fuzz")` ловит мутант из предыдущего union-примера; фактический `rng?: () => number` в `jams.mjs` также проверяется контрактом `jams`. |
| 2.6(b): второй callback в массиве | **PASS** в helper-фикстуре; отсутствие такой формы в JSDoc модулей отмечено в «Наблюдениях», это не finding. |

## 2. Блокирующие замечания

### 2.7. Неизвестное поле во втором элементе массива проходит D-152

D-152 требует отклонять путь входного примера, которого нет в JSDoc. После расширения генератора на все элементы массивов D-156 эта проверка всё ещё ограничена индексом `0`:

- `tests/helpers/contract-fuzz.mjs:352–360`, `collectPaths()`, рекурсирует только в `node[0]`;
- `tests/helpers/jsdoc-shape.mjs:791–794`, `typeAtPath()`, для массива принимает только сегмент `"0"`;
- `findMismatch()` для записи проверяет описанные поля, затем возвращает соответствие, не отклоняя дополнительные ключи (`tests/helpers/jsdoc-shape.mjs:477–495`).

Это затрагивает существующую форму, а не гипотетический тип: `TraitChange` объявлен в `system/module/data/jams.mjs:147–150`, а `effectiveJamTraits` принимает `[traitChanges]` как `Array<TraitChange>` в строке 210.

**Воспроизведение на реальном экспорте и его JSDoc:**

```js
const weapon = { reliable: true, unreliable: false, melee: false, quality: "common" };
const grants = {
  initiatedMaintenance: false, plasmaExpertise: false, stubExpertise: false,
  jamOnMiss: false, technicalKnock: false, symbolOfSanctity: false,
  makeItWork: false, holyOilShotsLeft: 0,
};
fuzzContract(effectiveJamTraits, {
  name: "effectiveJamTraits",
  module: "system/module/data/jams.mjs",
  calls: [[weapon, grants, [
    { op: "remove", trait: "reliable", source: "first" },
    { op: "add", trait: "unreliable", source: "second", undocumented: true },
  ]]],
});
```

Вызов проходит: **`PASS; mutations=91`**; прямой вызов экспорта с теми же аргументами также завершается успешно. Неописанный путь `2.1.undocumented` пропускается: preflight не обходит второй элемент, а проверка типа записи игнорирует дополнительные ключи. Мутации нового генератора этого не исправляют — после них путь всё равно считается находящимся в JSDoc и успешный исход допускается.

Это нарушение D-152 на реальной `Array<TraitChange>`-форме, усиленное расширением обхода по D-156 п. 3. Нужно согласовать обход всех фактических индексов массива в сборе путей и `typeAtPath` (и согласованно проверять вложенные ключи), чтобы пример с недокументированным полем завершался ошибкой.

### 2.8. `String(value)` может выбросить `TypeError` вместо `RangeError`

C-092 добавил проверки в `system/module/data/jams.mjs`, но формирование диагностического сообщения ещё может вызвать исключение до `fail()`:

- `die()` интерполирует `${String(x)}` (`jams.mjs:45–52`); фактический JSDoc задаёт `rng?: () => number` для `jamConsequences` (строка 282) и `resolveJam` (строка 317).
- `assertWeapon()` интерполирует `${String(v)}` для неверного значения `fallbackProfile` (`jams.mjs:113–120`); фактическая форма `Weapon` объявляет `fallbackProfile?: Record<string, string|number|boolean|null>` (строка 155).

**Воспроизведение:** значение ниже допустимо как JSON-объект, но не соответствует ни `number`, ни типу значений `fallbackProfile`:

```js
const bad = { toString: "not callable" };
const damage = { dice: { count: 1, sides: 10 }, flat: 0, type: "impact" };

jamConsequences({ id: "x", damage, fallbackProfile: { bad } }, "single");
jamConsequences({ id: "x", damage, sensitive: true }, "single", () => bad);
```

Оба вызова на снимке выбрасывают **`TypeError: Cannot convert object to primitive value`**: `String(bad)` падает до `fail()`. По D-152 неверное значение должно давать `RangeError`; для результата вызванного callback это также ожидание D-154. Проверка только `Symbol` не покрывает такую coercion-ошибку. Диагностика должна формироваться без небезопасного преобразования значения либо гарантировать, что ошибка преобразования не заменит требуемый `RangeError`.

## 3. Проверки

На снимке `642b22ef` выполнены:

- `npm ci && npm run -s check` — **exit 0**, **1682/1682**, fail 0; `npm ci` сообщил 0 уязвимостей. Остались предупреждения о пустом `keywords` в `OW-DATA-ACTOR.md`, `OW-DATA-ITEM.md` и `OW-UI-ATTACK-SLICE.md`.
- `node --test tests/helpers/contract-fuzz.test.mjs tests/helpers/jsdoc-shape.test.mjs` — **64/64**.
- `node --test tests/contracts/jams.contract.test.mjs` — **8/8**.
- `node tools/review/jsdoc-census.mjs` — **exit 0**.
- `git diff --check 4ff8e2c26c02b7618f4a5c688bd969a8b897b119..642b22efd45ed36125709b4eeef5f3b8d6d17b2e` — замечаний нет.

## 4. Наблюдения

- В JSDoc `system/module/data/*` не найдено `Set<T>`; Q-281 2.5(a) проходит helper-фикстуру, но отсутствие такой производственной формы не использовано как BLOCK.
- В JSDoc модулей не найден тип массива callback-функций. Самотест второго callback проходит, но это не доказательство производственного покрытия и не finding. Реальные callback-формы `() => number` в `jams.mjs` проверены отдельно выше.
- Переход legacy-режима `enforceOldPath()` намеренно пропускает мутации полей внутри элементов массива с индексом не `0` (и внутри `Set`). Это отдельное ограничение старого режима; в BLOCK выше оно не засчитано, поскольку фильтр не используется при `spec.module` и текущий finding 2.7 воспроизведён именно в JSDoc-режиме.

В ревью изменён только этот отчёт; код, тесты и решения не менялись.

## Ответ аналитика

Принято: **BLOCK**, 2.7 и 2.8 — оба на реальных формах; спасибо, что гипотетическое вынесено в наблюдения. Решения — D-157. Исправление — C-094 до перевода групп, повторное ревью — Q-285 (узкое). Наблюдение про старый режим не исправляем: он будет удалён после перевода (D-153 п. 6).
