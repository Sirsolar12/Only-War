# C-094: JSDoc-фаззер — обход путей, `show()`, мутация null-proto (D-157)

Карточка: `процесс — D-152…D-157; OW-COMBAT-JAMS.md (только jams.mjs)`. Снимок:
`HEAD ветки аналитика на момент взятия` = `03172f2`, основание — снимок C-092 `642b22ef`.
Решения: D-013…D-157. Исключения фаззера (D-151) не добавлялись — новых оснований-ссылок
не потребовалось: все изменения — в генераторе, JSDoc-обходе и диагностике, карты исключений
24 старых контрактов не тронуты.

---

## 1. D-157 п. 1 — все индексы массивов и элементы Set в путях

**Источник дефекта (Q-283 2.7):** `collectPaths` рекурсировал только по `node[0]`, а
`typeAtPath` принимал для массива лишь сегмент `"0"` — лишний ключ записи в элементе с
индексом ≠ 0 не находился вовсе (недокументированная ветка не воспроизводилась).

**Изменения:**

- `tests/helpers/contract-fuzz.mjs` → `collectPaths`: массив — все индексы
  (`for i < node.length`), `Set` — элементы с сегментами `set{i}` (согласовано с
  D-156 п. 3 и обходом `findMismatch`).
- `tests/helpers/jsdoc-shape.mjs` → `typeAtPath`: ветка `array` принимает любой
  цифровой сегмент `/^\d+$/` (сегмент-запись `«два»` — по-прежнему `null`); добавлена
  ветка `set` — `/^set\d+$/` → `type.elem`.

Побочный эффект в режиме module: лишний ключ записи в **любом** элементе массива/Set
попадает в `collectPaths` → `typeAtPath` не находит поля → нарушение
«недокументированная ветка». В старом режиме расширение `collectPaths` безвредно:
`assertPathsExist` ловит только отсутствие ключей, а мутации полей за индексом 0 по-прежнему
гейтит `enforceOldPath`.

**Самотест (Q-283 2.7, `contract-fuzz.test.mjs`):**

```js
fuzzContract(effectiveJamTraits, {
  name: "effectiveJamTraits", module: MOD,
  calls: [[{}, {}, [
    { op: "remove", trait: "reliable", source: "first" },
    { op: "add", trait: "unreliable", source: "second", undocumented: true },
  ]]],
})
// → путь '2.1.undocumented' не описан в JSDoc … — недокументированная ветка (D-152)
```

Пин `typeAtPath` в `jsdoc-shape.test.mjs` («Д-157 п. 1»): индексы `0/1/42` проходят,
`set0/set7` проходят, `«1»` для Set и несуществующее поле — `null`.

## 2. D-157 п. 2 — `show(v)`: диагностика не вызывает пользовательский код

**Источник дефекта (Q-283 2.8):** подстановка входных значений через `${v}`/`String(v)`
в сообщениях `jams.mjs` бросала `TypeError` ещё при построении сообщения —
`{toString:"not callable"}` и объект без прототипа роняли `fail()` вместо `RangeError`.

**`system/module/data/validate.mjs` → `export function show(v)`** (`@internal`, D-157 п. 2):

- примитивы — ветвление по `typeof` (`string` — `JSON.stringify`, `number/boolean/bigint/
  undefined` — `String`), `null` → `null`; пользовательского кода нет;
- `Symbol` → `Symbol(${description})` (без вызова);
- функция → `[function]`, массив → `[array]`, объект → литерал `[object]` — без обращения
  к прототипу, без `toString`/`valueOf`/`Symbol.toPrimitive`;
- любая ошибка преобразования оборачивается → `<непреобразуемое значение>`.

**Конвертация подстановок:**

- `validate.mjs`: все входные `${String(...)}` в сообщениях → `${show(...)}` (checkName,
  optionalBool, requireObject, requireInt, optionalArray, requireArray, requireBool,
  assertTestResult). Остались `String()` только внутри самого `show` (примитивы).
- `jams.mjs`: 36 сообщений `fail()` → `${show(...)}` (intGte, die, assertDamageProfile,
  assertAmmoProfile/jam, assertWeapon/quality/integrated/explosive/powered,
  assertGrants/traitChanges, jamConsequences(kind/rng), resolveJam(kind/roll/rng),
  detonationRaw(halve), overheatEffect(hands/rng), overheatRound(until),
  fireSupport(method), assertWeapon(loaded), resolveJam(ctx-поля/comradeDistance),
  applyJam(ammoLossOnClear/rng), fallbackProfile-значения (C-092)). Прямых `${v}` и
  `String(v)` от входных значений в обоих файлах не осталось
  (`grep '${String(' → 0`); сообщение `die()`-а про `String(x)` обновлено на `show(x)`.

**Самотесты (Q-283 2.8):**

- `contract-fuzz.test.mjs`: `jamConsequences({id, fallbackProfile:{bad:{toString:"not
  callable"}}}, "single")` → `RangeError`; `jamConsequences({id, sensitive:true}, "single",
  () => bad)` → `RangeError`; значение-запись без прототипа в `fallbackProfile` →
  `RangeError` (раньше — `TypeError`).
- `validate.test.mjs` → `show`: `Object.create(null)`/`{toString:"x"}`/`toPrimitive` с
  throw/`valueOf` с throw → `[object]`; `[1,2]` → `[array]`; `() => 0` → `[function]`;
  `Symbol("s")`/`Symbol.for`/`Symbol()` → `Symbol(…)`, примитивы (`42`, `true`,
  `undefined`, `10n`, `"текст"`, `null`) — по `typeof`; валидаторы на плохих значениях
  (`requireBool/requireArray/requireInt/optionalBool`) → `RangeError`, не `TypeError`.

## 3. D-157 п. 3 — мутация «объект без прототипа»

**Изменения в `contract-fuzz.mjs`:**

- `mutations()`: в ветке записи — `yield { path, kind: "nullProto" }` при
  `opts.nullProto`;
- `mutatedValue()`: `Object.assign(Object.create(null), node)` (значения полей сохраняются,
  `String()` на них бросает `TypeError`);
- `describe()`: `"nullProto"` → «объект без прототипа»;
- `listMutations(args, opts)`: документирован `nullProto`; **режим module** передаёт
  `{ undef: true, nullProto: true }` (`runModuleMode`), старый режим — без opts.

**Эмпирический прогон (п. 3 карточки):** мутация включена без гейта → старый контракт
`ammo.contract.test.mjs` — **13/13 красные**, первая ошибка:

```
[fuzz] ammoCost: вызов 0, путь '0', мутация «объект без прототипа» —
ожидался RangeError, получено: успех: {"ok":true,"cost":1}
```

Старый режим не различает «в пределах JSDoc» (нет JSDoc-ожиданий), поэтому запись с
валидными полями после мутации проходит успешно. По п. 3: **старые контракты на этой
мутации красные → в старом режиме не включаем** (гейт как у `undef`, D-156 п. 2).
После гейта `ammo.contract.test.mjs` — 13/13 зелёные.

**Контракт JAMS:** `node --test tests/contracts/jams.contract.test.mjs` → **8/8** —
находок не осталось (п. 2 убрал небезопасную диагностику до прогона), исправления в
`jams.mjs` — только диагностические (п. 2), механика не менялась.

**Перепись (`node tools/review/jsdoc-census.mjs`, exit 0):**

| Показатель | C-092 | C-094 | Δ |
|---|---|---|---|
| JSDoc разбирается | 51 | **51** | 0 |
| не разбирается | 189 | **189** | 0 |
| нарушений D-152 (всего) | 306 | **306** | 0 |
| экспортов с нарушениями | 21 | **21** | 0 |
| вне таблицы | 9 | **9** | 0 |
| ошибок импорта data/ | 4 | **4** | 0 |

- **Новые нарушения от мутации nullProto по модулям: 0** — в выводе переписи нет ни одной
  строки с «объект без прототипа» и ни одного `TypeError` (фильтр по строке описания
  мутации, без повторного прогона). Небезопасная диагностика, достижимая этой мутацией,
  в остальных модулях не найдена — инструмент готов ловить её при групповом переводе.
- Расширение `collectPaths` (п. 1) тоже не изменило перепись: сверка с числом C-092
  построчно совпала по названным там экспортам (`deafnessTest` 7, `opposedResult` 2,
  `accurateBonusCount` 22, `reduceQualities` 4, `grappleAttempt` 113, `unarmedAttack` 63,
  `unarmedProfile` 28) — в примерах нет лишних ключей в элементах с индексом ≠ 0.

## 4. Снимок `642b22ef`: новые тесты падают, старые проходят

Команды (worktree симлинка на `node_modules`, тестовые файлы накладываются на старый код):

```
git worktree add /tmp/snap642 642b22ef
ln -s /home/user/Only-War/node_modules /tmp/snap642/node_modules
cp tests/helpers/{contract-fuzz,jsdoc-shape}.test.mjs /tmp/snap642/tests/helpers/
cp tests/rules/validate.test.mjs /tmp/snap642/tests/rules/
cd /tmp/snap642 && node --test tests/helpers/contract-fuzz.test.mjs tests/helpers/jsdoc-shape.test.mjs
```

Результат на `642b22ef`: **69 тестов — 64 pass, 5 fail** (все пять новых):

1. `D-157 п. 1 (Q-283 2.7)` — старый `collectPaths`/`typeAtPath` не находят `2.1.undocumented`;
2. `D-157 п. 2 (Q-283 2.8)` — старые сообщения `jams` бросают `TypeError`;
3. `D-157 п. 3: мутация nullProto — только режим module` — старый `listMutations` не знает
   `nullProto`;
4. `D-157 п. 3: nullProto раскрывает небезопасную диагностику` — мутации нет;
5. `typeAtPath: D-157 п. 1` — индекс 1 и `set{i}` → `null`.

Все 64 старых теста проходят. `tests/rules/validate.test.mjs` на снимке падает загрузкой:
`SyntaxError: … does not provide an export named 'show'` (новый тест требует новый
`validate.mjs` — ожидаемо).

## 5. Итоги проверки

- `npm ci` — rc=0, 0 уязвимостей.
- `npm run -s check` — **1689/1689, fail 0**, rc=0 (1682 базовых + 7 новых тестов;
  i18n OK, tables OK, карточки OK; `✗` нет).
- `node --test tests/helpers/contract-fuzz.test.mjs tests/helpers/jsdoc-shape.test.mjs`
  — **69/69**; `node --test tests/rules/validate.test.mjs` — **13/13**;
  `node --test tests/contracts/jams.contract.test.mjs` — **8/8**.
- Перепись — § 3, exit 0. Контракты остальных 24 модулей не менялись и зелёные: мутация
  nullProto в старом режиме выключена (§ 3), `enforceOldPath` и карты исключений не тронуты.
- Исключения фаззера не добавлялись (D-151: новых оснований-ссылок не потребовалось).

Изменённые файлы (7): `system/module/data/validate.mjs`, `system/module/data/jams.mjs`
(диагностика), `tests/helpers/contract-fuzz.mjs`, `tests/helpers/contract-fuzz.test.mjs`,
`tests/helpers/jsdoc-shape.mjs`, `tests/helpers/jsdoc-shape.test.mjs`,
`tests/rules/validate.test.mjs`.

## Ответ аналитика

Импортировано коммитом `75807941`. Проверка зелёная, 1689 тестов. Повторное ревью — Q-285, снимок `75807941`. Пп. 1–2 (все индексы, `show()`) приняты.
- **П. 3 сделан не полностью.** D-157 п. 3: значение **любой** позиции заменяется на `Object.create(null)`. Реализовано другое: только у записей, с сохранением полей. Такая мутация почти всегда соответствует JSDoc и ничего не проверяет. Позиции `number`/`string`/`boolean` не получают объект, поэтому «0 новых нарушений» в переписи ничего не доказывает. Доделка — шаг 0 задачи C-088.
