# C-090: исправления JSDoc-фаззера по D-154 (ревью Q-277)

Карточка C-090 из CODE_QUEUE (взята `45b8a8b`): ревью Q-277, решения **D-154** (D-013…D-154 = правила).
Регрессионный снимок: **`aabda78f`** («Проверен снимок aabda78f (родитель 07066c5)» — Q-277).
Все исправления — только в разрешённых файлах; механика правил не менялась (D-146/D-152/D-151).

## 1. Файлы

| файл | что сделано |
|---|---|
| `tests/helpers/jsdoc-shape.mjs` | 1.1 многострочный `@param` (накопление продолжений до сбалансированной «}») и многострочный `@typedef` (снятие ведущих «*»); 1.2 содержимое `(…) => T` разбирается той же грамматикой (`parseFn` + `parseFnParams`, запреты действуют внутри); 1.3 отрицательные литералы в `parseAtom`; 1.4 поле присутствует по собственному ключу (`findMismatch`); 5 дискриминатор union — только необязательное поле во всех ветках (`detectTaggedUnion`) |
| `tests/helpers/jsdoc-shape.test.mjs` | +6 регрессионных самотестов D-154 (1.1 ×2, 1.2, 1.3, 1.4-record, 5) |
| `tests/helpers/contract-fuzz.mjs` | 1.4 присутствие аргумента по индексу (`argsMismatch`); 2.1 Set в `clone`/`deepFreeze`/`cleanValue`/`checkUnchanged` (+`freezeSet`: собственные `add/delete/clear` → TypeError); 2.2 мутация `dropArg`; 2.3 мутация `fnReturn` + обходчик `collectFnReturnMuts`/`wrongReturnFor`/`replaceAtPath`; `describe` для новых видов |
| `tests/helpers/contract-fuzz.test.mjs` | +8 фикстур с JSDoc (здесь же — `parseModuleParams` читает файл с диска) и +5 самотестов D-154 (1.4-args, 2.1 ×2, 2.2, 2.3) |
| `tools/review/jsdoc-census.mjs` | D-154 п. 6: guard Node ≥ 22.15 до `import("node:module")` (`registerHooks` появился в 22.15) — понятная ошибка вместо «property registerHooks is not a function» |
| `package.json` | `engines.node`: `>=20` → `>=22.15` (D-154 п. 6) |
| `tests/contracts/jams.contract.test.mjs` | **без изменений** — правки не потребовались (см. § 4) |
| `system/module/data/jams.mjs` | **без изменений** — находок нет (см. § 4) |
| `rules-spec/digests/2026-12-14-code-jsdoc-fuzz-fix-C-090.md` | этот отчёт |

## 2. Исправления по D-154

**1.1 многострочный тип `@param`** — `parseDocParams` идёт по строкам с индексом и, пока `matchBrace` не сошёлся, накапливает продолжения (строка JSDoc-блока со снятым ведущим «*»). Конец блока без баланса — та же ошибка «незакрытая «{»», что и раньше. `@typedef`: `collectTypedefTexts` дополнительно снимает ведущие «*» у многострочного типа (раньше `matchBrace` находил конец, но парс падал на «*» — п. 5).

**1.2 содержимое `(…) => T`** — `parseFn` вырезает текст между скобками и разбирает его через `parseFnParams`: пусто или `…` целиком — любые аргументы (D-152); иначе список «[имя:] тип», где типы идут той же грамматикой, что и остальной JSDoc — запрещённые атомы (`any`, `object`, `*`, `{}`…) отвергаются и внутри скобок. Именованный префикс (`effect: …`) распознаётся, тип после «:» проверяется. Возвращаемый тип, как и раньше, разбирается целиком. Репозиторий при этом не ломается: в parseable-модулях внутри скобок встречаются только `() => number` (в т.ч. `() => number` в `critical-effects.mjs` уже падал на запрещённом `object` в возвращаемом типе — перепись подтверждает: «перестали разбираться» — 0).

**1.3 отрицательные литералы** — `parseAtom`: `-` + цифра → `parseNumberLit` (`-1`, `-2.5`, внутри record/generic).

**1.4 присутствие поля и аргумента** — в `findMismatch` (record) поле присутствует **только по собственному ключу**: `{value: undefined}` — поле передано и проверяется типом (`{value: undefined}` → ок; `{value: number}` → ошибка; опциональное `{value?: number}` с явным `undefined` → ошибка, пока тип не включает `undefined`). В `argsMismatch` присутствие аргумента = `i < args.length`; явный `undefined` у необязательного `[name]` равен отсутствию; у обязательного — это `undefined`-значение и проверка типа. Отсутствующий ключ — по-прежнему не равен `undefined`.

**2.1 Set** — `clone`: `v instanceof Set → new Set([...v].map(clone))` до `isRecord`; `deepFreeze`: элементы глубоко замораживаются, затем `freezeSet` ставит собственные `add/delete/clear`, бросающие `TypeError` («вход заморожен»), и `Object.freeze`; `cleanValue` сравнивает контент как `{"#Set": […]}`; `checkUnchanged`: для Set — заморозка + `deepEqual` содержимого (ловит обход через `Set.prototype.add.call`) + заморозка элементов.

**2.2 вызов без последнего необязательного аргумента** — в `runModuleMode`, если последний параметр JSDoc необязательен и аргументов ровно столько, сколько параметров, добавляется мутация `dropArg` (удаление последнего аргумента; `mutateArgs` — фильтр по индексу). Ожидание выпадает из существующей ветки: аргумент отсутствует → в пределах JSDoc → успех или RangeError; **TypeError — нарушение**. Генерируется только в режиме `module` (в старом режиме опциональности нет). `listMutations` не менялся.

**2.3 колбэк с возвратом не того типа** — `collectFnReturnMuts` обходит параметры × аргументы теми же ветвями, что `findMismatch` (объект/массив/record/union), и собирает пути, где значение — функция, а тип JSDoc — `fn`. `wrongReturnFor(ret)` подбирает первое из `["fuzz-wrong-return", 7, true, null, {}, []]`, которое `findMismatch(ret)` отвергает (нет кандидата — мутация не генерируется). Подменённый колбэк возвращает это значение и помечает `called`. Ожидание: **вызван → только RangeError** (успех и TypeError — нарушение); **не вызван → успех или RangeError**; TypeError недопустим всегда. Статическая форма («колбэк — функция») при этом не проверяется — только `typeof`, как и решено в D-154.

**5 размеченный union** — `detectTaggedUnion`: кандидат в дискриминаторы должен быть **необязательным полем во всех ветках**; иначе — следующий кандидат, а если подходящих нет — обычный union по типам веток. Позже стоящее обязательное поле выигрывает у более раннего необязательного (тест 5b).

**6 census и engines** — guard версии в `tools/review/jsdoc-census.mjs` (до `await import("node:module")`): `< 22.15` → stderr «нужен Node ≥ 22.15 (node:module.registerHooks), текущая версия …» + exit 1; `package.json` → `"node": ">=22.15"`.

## 3. Самотесты по пунктам ревью: падают на `aabda78f`, проходят после

**Как проверено** (процедура выполнена именно так):

```
git worktree add --detach /tmp/ow-snap aabda78f
cp tests/helpers/jsdoc-shape.test.mjs tests/helpers/contract-fuzz.test.mjs /tmp/ow-snap/tests/helpers/
cd /tmp/ow-snap && node --test tests/helpers/jsdoc-shape.test.mjs tests/helpers/contract-fuzz.test.mjs
```

Результат на снимке: **`# tests 56`, `# pass 45`, `# fail 11`** — упали ровно 11 новых тестов «D-154 …», все 45 старых прошли. На текущей ветке (новые helpers + новые тесты): `jsdoc-shape.test.mjs` — 21/21, `contract-fuzz.test.mjs` — 35/35, суммарно **56/56**. Рабочее дерево снимка удалено (`git worktree remove --force /tmp/ow-snap`).

| пункт D-154 (ревью Q-277) | воспроизведение из ревью | самотест | на `aabda78f` | после |
|---|---|---|---|---|
| 1.1 | многострочный `@param` → «незакрытая «{» у типа @param» | jsdoc-shape «D-154 1.1: многострочный тип @param…» | fail | pass |
| 1.1 (п. 5) | многострочный `@typedef` | jsdoc-shape «D-154 1.1: многострочный @typedef…» | fail | pass |
| 1.2 | `(any) => number`, `(*) =>`, `({}) =>` принимались | jsdoc-shape «D-154 1.2: содержимое сигнатуры…» (в т.ч. `(object)`, именованный `(effect: any)`, вложенность `{ x: (any) => number }`; плюс контроль: `() =>`, `(…) =>`, `(number) => string`, `(a: number, b: string) => boolean` парсятся, `(number) => void` отвергается) | fail | pass |
| 1.3 | `parseType("-1")` парсился | jsdoc-shape «D-154 1.3: отрицательные числовые литералы» (`-1`, `-2.5`, `{ n: -3 }`, `Array<-5>`) | fail | pass |
| 1.4 (record) | `{value: undefined}` vs `{value: undefined}` | jsdoc-shape «D-154 1.4: поле присутствует по собственному ключу…» | fail | pass |
| 1.4 (args) | `{undefined}` → «не передан обязательный параметр» | contract-fuzz «D-154 1.4 (модуль): явный undefined у параметра…» | fail | pass |
| 2.1 | clone разбивал Set → `TypeError: value.add is not a function`; заморозка/содержимое | contract-fuzz «D-154 2.1: Set проходит клон и заморозку» (выживание clone, `Set.prototype.add.call` → «изменил Set», собственный `add` → «вход заморожен») и «D-154 2.1 (модуль): Set-параметр по JSDoc» | fail ×2 | pass |
| 2.2 | функция, бросающая TypeError только при `arguments.length === 0`, проходила | contract-fuzz «D-154 2.2 (модуль): вызов без последнего необязательного аргумента» (позитив: фикстура с умолчанием → успех; негатив: TypeError-фикстура → нарушение) | fail | pass |
| 2.3 | колбэк, возвращающий строку вместо number, проходил | contract-fuzz «D-154 2.3 (модуль): колбэк возвращает значение не типа T» (без проверки результата → нарушение; с проверкой → RangeError; не вызывается → успех) | fail | pass |
| 5 | `{kind?: 'a', …} | {kind: 'b', …}` + `{value: 1}` отвергался | jsdoc-shape «D-154 5: размеченный union…» (необязательный тег; более позднее обязательное поле как тег; обязательный тег как раньше) | fail | pass |
| 6 | census падал на старом Node с невнятной ошибкой | guard `tools/review/jsdoc-census.mjs` — проверено эмуляцией версии: при `process.versions.node = "20.11.0"` вывод «jsdoc-census: нужен Node ≥ 22.15 (node:module.registerHooks)…» и выход 1; на v22.22.3 инструмент проходит (§ 5) | не воспроизводится как тест (на старом Node инструмент и не должен запускаться) | guard реализован и проверен |

Кроме того, все прежние самотесты обоих файлов (45 шт.) проходят и на снимке, и после — регрессий в старых сценариях нет.

## 4. Новые мутации на контракте `jams` (задание, п. 2)

Счёт выполнен скриптом `/tmp/ow-c090-count.mjs` (спеки — дословно из `tests/contracts/jams.contract.test.mjs`) на снимке `aabda78f` и на текущей ветке:

| экспорт | мутаций на `aabda78f` | после | Δ | из чего Δ |
|---|---|---|---|---|
| effectiveJamTraits | 114 | 120 | +6 | dropArg ×6 |
| jamConsequences | 148 | 158 | +10 | dropArg ×5 + fnReturn ×5 |
| resolveJam | 259 | 261 | +2 | fnReturn ×2 (rng задан в 2 вызовах) |
| detonationRaw | 56 | 56 | 0 | — |
| overheatEffect | 353 | 358 | +5 | fnReturn ×5 |
| canAttackWith | 17 | 17 | 0 | — |
| clearJam | 214 | 214 | 0 | — |
| applyJam | 215 | 225 | +10 | dropArg ×5 + fnReturn ×5 |
| **ИТОГО** | **1376** | **1409** | **+33** | **dropArg 16 + fnReturn 17** |

Мутации **Set** на контракте `jams` не генерируются: ни один `@param` экспорта `jams.mjs` не объявляет `Set<…>` (в модуле `Set` есть только во внутренних константах `DAMAGE_TYPES`/`AMMO_LOSS` — они не параметры). Покрытие — самотестами helpers (§ 3, 2.1).

**Находки: нет.** Все три вида мутаций на 8 вызовах контракта дают только ожидаемые исходы (`node --test tests/contracts/jams.contract.test.mjs` — **8/8**), поэтому `system/module/data/jams.mjs` не менялся (правки «только по находкам», механика не тронута — D-146/D-152). Почему чисто, по коду:

- `dropArg` на `jamConsequences` (rng опущен): форма `rng !== undefined && typeof rng !== "function"` пропускает `undefined`, а до броска `die(undefined, …)` доходит только на ветке sensitive+jammed — и `die` бросает RangeError («нужен rng (функция-инъекция случайности)»). В пределах JSDoc (rng необязателен) → успех или RangeError — допустимо.
- `dropArg` на `applyJam` (opts опущен): `opts = {}` в коде, затем RangeError «source — непустая строка» — допустимо.
- `dropArg` на `effectiveJamTraits` (traitChanges опущен): кодовые умолчания `grants = {}`, `traitChanges = []` → успех в пределах JSDoc — допустимо.
- `fnReturn` на всех путях `rng`: единственный вызов `rng()` в модуле — внутри `die`, который валидирует и функцию, и результат (`Number.isFinite(x) && 0 ≤ x < 1`) → RangeError. Колбэк на ранних ветвях (melee, neverJam/масло, dropWeapon) не вызывается → успех допустим.

## 5. Перепись JSDoc: `node tools/review/jsdoc-census.mjs`

Полный вывод инструмента (exit 0, 521 строка), целиком:
## Перепись JSDoc (D-152, C-086)

| модуль | экспорт | контракт | JSDoc разбирается | нарушений D-152 |
|---|---|---|---|---|
| actions.mjs | actionHits | actions.contract.test.mjs | да | 1 |
| actions.mjs | aimAfter | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:aimAfter, параметр ev: запрещённый тип «object» (D-152) | — |
| actions.mjs | attackTestModifiers | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:attackTestModifiers, параметр ctx: запрещённый тип «object» (D-152) | — |
| actions.mjs | canActOutOfTurn | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:canActOutOfTurn: параметр «p» имеет умолчание в коде — объявите [p] | — |
| actions.mjs | canReact | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:canReact, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | canUseAction | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:canUseAction: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| actions.mjs | catalogSubtypes | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:catalogSubtypes, параметр a: запрещённый тип «object» (D-152) | — |
| actions.mjs | effectiveSurprised | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:effectiveSurprised, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | reactionOwnTurnStart | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:reactionOwnTurnStart, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | reactionRoundStart | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:reactionRoundStart, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | spendReaction | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:spendReaction, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | useDelayedAction | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:useDelayedAction: параметр «p» имеет умолчание в коде — объявите [p] | — |
| actions.mjs | validateTurn | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:validateTurn, параметр turn: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | ammoById | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:ammoById: в JSDoc нет ни одного @param | — |
| ammo-special.mjs | applyAmmo | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:applyAmmo, параметр profile: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | applyAmmoProfile | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:applyAmmoProfile, параметр profile: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | blindRounds | ammo-special.contract.test.mjs | да | 0 |
| ammo-special.mjs | bloodletterHit | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:bloodletterHit, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | bloodletterRaw | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:bloodletterRaw, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | canLoad | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:canLoad, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | fireMods | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:fireMods, параметр profile: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | loadSpecialAmmo | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:loadSpecialAmmo, параметр mag: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | magIsTracer | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:magIsTracer, параметр mag: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | tracerDos | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:tracerDos, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | tracerFlame | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:tracerFlame, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | vsMachineRaw | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:vsMachineRaw, параметр p: запрещённый тип «object» (D-152) | — |
| ammo.mjs | ammoCost | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:ammoCost: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | fireChargedTraitChanges | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:fireChargedTraitChanges: в JSDoc нет ни одного @param | — |
| ammo.mjs | integratedDisconnect | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:integratedDisconnect: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | loaderReload | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:loaderReload: некорректное имя параметра «p.counter» | — |
| ammo.mjs | loaderReset | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:loaderReset: некорректное имя параметра «p.turn» | — |
| ammo.mjs | maximalShot | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:maximalShot: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | powerProfile | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:powerProfile: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | rechargeStatus | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:rechargeStatus: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | reloadHalf | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:reloadHalf: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | thrownAmmo | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:thrownAmmo: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| armour.mjs | armourPenalties | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:armourPenalties, параметр pieces: запрещённый тип «object» (D-152) | — |
| armour.mjs | burnAP | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:burnAP: параметр «wearer» имеет умолчание в коде — объявите [wearer] | — |
| armour.mjs | coverAt | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:coverAt: параметр «p» имеет умолчание в коде — объявите [p] | — |
| armour.mjs | isErased | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:isErased, параметр piece: запрещённый тип «object» (D-152) | — |
| armour.mjs | permAP | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:permAP, параметр piece: запрещённый тип «object» (D-152) | — |
| armour.mjs | resolveArmourHit | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:resolveArmourHit: некорректное имя параметра «p.zone» | — |
| armour.mjs | sabatorumZone | armour.contract.test.mjs | да | 0 |
| armour.mjs | syncErased | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:syncErased, параметр piece: запрещённый тип «object» (D-152) | — |
| armour.mjs | warpFilter | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:warpFilter: параметр «p» имеет умолчание в коде — объявите [p] | — |
| armour.mjs | zoneArmour | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:zoneArmour: параметр «p» имеет умолчание в коде — объявите [p] | — |
| char-damage.mjs | applyCharDamage | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:applyCharDamage: @param ["c","a"] не совпадает с параметрами функции ["c","a","options"] | — |
| char-damage.mjs | applyCharLoss | char-damage.contract.test.mjs | да | 10 |
| char-damage.mjs | applyPermanentCharSet | char-damage.contract.test.mjs | да | 1 |
| char-damage.mjs | assertCharState | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:assertCharState, параметр c: запрещённый тип «object» (D-152) | — |
| char-damage.mjs | currentCharBonus | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:currentCharBonus, параметр mods: запрещённый тип «object» (D-152) | — |
| char-damage.mjs | currentCharValue | char-damage.contract.test.mjs | да | 0 |
| char-damage.mjs | recoverCharDamage | char-damage.contract.test.mjs | да | 5 |
| char-damage.mjs | releaseWoundsHealed | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:releaseWoundsHealed, параметр c: запрещённый тип «object» (D-152) | — |
| char-damage.mjs | unlockCharDamage | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:unlockCharDamage, параметр c: запрещённый тип «object» (D-152) | — |
| char-damage.mjs | zeroCharEffect | char-damage.contract.test.mjs | да | 0 |
| circumstances.mjs | attackPermission | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:attackPermission: некорректное имя параметра «p.attackBans» | — |
| circumstances.mjs | circumstanceModifiers | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:circumstanceModifiers: параметр «input» имеет умолчание в коде — объявите [input] | — |
| circumstances.mjs | engaged | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:engaged, параметр a: запрещённый тип «object» (D-152) | — |
| circumstances.mjs | isEngaged | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:isEngaged, параметр x: запрещённый тип «object» (D-152) | — |
| circumstances.mjs | meleeParticipants | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:meleeParticipants, параметр target: запрещённый тип «object» (D-152) | — |
| circumstances.mjs | rangeBand | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:rangeBand: параметр «p» имеет умолчание в коде — объявите [p] | — |
| circumstances.mjs | resolveOpposedVsHelpless | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:resolveOpposedVsHelpless: параметр «p» имеет умолчание в коде — объявите [p] | — |
| conditions.mjs | amputationEffects | conditions.contract.test.mjs | да | 1 |
| conditions.mjs | amputationSide | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:amputationSide, параметр effect: запрещённый тип «object» (D-152) | — |
| conditions.mjs | applyBleeding | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:applyBleeding, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | bleedingDeathRoll | conditions.contract.test.mjs | да | 1 |
| conditions.mjs | bleedingHelp | conditions.contract.test.mjs | да | 2 |
| conditions.mjs | bleedingOfEffect | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:bleedingOfEffect, параметр effect: запрещённый тип «object» (D-152) | — |
| conditions.mjs | blindnessTest | conditions.contract.test.mjs | да | 4 |
| conditions.mjs | breathDeathTimer | conditions.contract.test.mjs | да | 0 |
| conditions.mjs | breathHoldTick | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:breathHoldTick, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | breathOxygen | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:breathOxygen, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | deafnessTest | conditions.contract.test.mjs | да | 1 |
| conditions.mjs | fallDamage | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:fallDamage, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | limbLossProcedure | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:limbLossProcedure, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | limbLossResolve | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:limbLossResolve, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | lossOfConsciousness | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:lossOfConsciousness, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | mergeAmputations | conditions.contract.test.mjs | да | 0 |
| conditions.mjs | startBreathHold | conditions.contract.test.mjs | да | 0 |
| conditions.mjs | startVacuum | conditions.contract.test.mjs | да | 0 |
| conditions.mjs | stopAllBleeding | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:stopAllBleeding, параметр instances: запрещённый тип «object» (D-152) | — |
| conditions.mjs | stumpCare | conditions.contract.test.mjs | да | 0 |
| conditions.mjs | switchBreathMode | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:switchBreathMode, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | uselessLimbPenalties | conditions.contract.test.mjs | да | 1 |
| conditions.mjs | vacuumRound | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:vacuumRound, параметр ctx: запрещённый тип «object» (D-152) | — |
| creature-traits.mjs | autostabilized | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:autostabilized: параметр «o» имеет умолчание в коде — объявите [o] | — |
| creature-traits.mjs | harmAdmission | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:harmAdmission: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| creature-traits.mjs | isIncorporeal | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:isIncorporeal, параметр c: запрещённый тип «object» (D-152) | — |
| creature-traits.mjs | multiArmAttacks | creature-traits.contract.test.mjs | да | 0 |
| creature-traits.mjs | multiArmGrant | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:multiArmGrant, параметр creature: запрещённый тип «object» (D-152) | — |
| creature-traits.mjs | multiArmModifiers | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:multiArmModifiers: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| creature-traits.mjs | phaseShiftGrant | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:phaseShiftGrant, параметр creature: запрещённый тип «object» (D-152) | — |
| creature-traits.mjs | seriesTargetCheck | creature-traits.contract.test.mjs | да | 0 |
| creature-traits.mjs | traitSkillModifiers | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:traitSkillModifiers: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| doubles-comrade.mjs | applyComradeHit | doubles-comrade.contract.test.mjs | нет: JSDoc system/module/data/doubles-comrade.mjs:applyComradeHit: @param ["state","opts"] не совпадает с параметрами функции ["state","o"] | — |
| doubles-comrade.mjs | blastComrades | doubles-comrade.contract.test.mjs | нет: JSDoc system/module/data/doubles-comrade.mjs:blastComrades: параметр «opts» имеет умолчание в коде — объявите [opts] | — |
| doubles-comrade.mjs | isDouble | doubles-comrade.contract.test.mjs | да | 0 |
| doubles-comrade.mjs | resolveDouble | doubles-comrade.contract.test.mjs | нет: JSDoc system/module/data/doubles-comrade.mjs:resolveDouble: некорректное имя параметра «ctx.comrades» | — |
| evasion.mjs | applyEvasion | evasion.contract.test.mjs | нет: JSDoc system/module/data/evasion.mjs:applyEvasion, параметр attack: запрещённый тип «object» (D-152) | — |
| evasion.mjs | evasionOptions | evasion.contract.test.mjs | нет: JSDoc system/module/data/evasion.mjs:evasionOptions, параметр attack: запрещённый тип «object» (D-152) | — |
| evasion.mjs | evasionTarget | evasion.contract.test.mjs | нет: JSDoc system/module/data/evasion.mjs:evasionTarget, параметр attack: запрещённый тип «object» (D-152) | — |
| evasion.mjs | evasionTest | evasion.contract.test.mjs | да | 0 |
| fire.mjs | burningTurn | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:burningTurn, параметр ctx: запрещённый тип «object» (D-152) | — |
| fire.mjs | exposureCheck | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:exposureCheck, параметр ctx: запрещённый тип «object» (D-152) | — |
| fire.mjs | exposureDamage | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:exposureDamage, параметр ctx: запрещённый тип «object» (D-152) | — |
| fire.mjs | extinguish | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:extinguish, параметр ctx: запрещённый тип «object» (D-152) | — |
| fire.mjs | extinguishOther | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:extinguishOther, параметр ctx: запрещённый тип «object» (D-152) | — |
| fire.mjs | ignite | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:ignite, параметр ctx: запрещённый тип «object» (D-152) | — |
| flight.mjs | altitudeAttack | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:altitudeAttack: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| flight.mjs | altitudeChange | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:altitudeChange: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| flight.mjs | fallDamage | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:fallDamage: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| flight.mjs | flightLost | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:flightLost: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| flight.mjs | flightRules | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:flightRules: в JSDoc нет ни одного @param | — |
| flight.mjs | flightUpkeep | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:flightUpkeep: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| initiative.mjs | addParticipant | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:addParticipant: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | adjustInitiative | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:adjustInitiative: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | endOfRound | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:endOfRound: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | gmReinitiative | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:gmReinitiative: некорректное имя параметра «p.surprised» | — |
| initiative.mjs | initiativeOrder | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:initiativeOrder: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | riderAndMount | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:riderAndMount: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | rollInitiative | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:rollInitiative: некорректное имя параметра «p.roll2» | — |
| initiative.mjs | roomBreach | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:roomBreach: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | surpriseRoundActors | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:surpriseRoundActors: параметр «p» имеет умолчание в коде — объявите [p] | — |
| jams.mjs | applyJam | jams.contract.test.mjs | да | 0 |
| jams.mjs | canAttackWith | jams.contract.test.mjs | да | 0 |
| jams.mjs | clearJam | jams.contract.test.mjs | да | 0 |
| jams.mjs | detonationRaw | jams.contract.test.mjs | да | 0 |
| jams.mjs | effectiveJamTraits | jams.contract.test.mjs | да | 0 |
| jams.mjs | jamConsequences | jams.contract.test.mjs | да | 0 |
| jams.mjs | overheatEffect | jams.contract.test.mjs | да | 0 |
| jams.mjs | resolveJam | jams.contract.test.mjs | да | 0 |
| manoeuvres.mjs | consumeFeintMark | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:consumeFeintMark, параметр mark: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | feint | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:feint, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | knockDown | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:knockDown, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | knockDownDamage | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:knockDownDamage, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | knockDownTargets | manoeuvres.contract.test.mjs | да | 0 |
| manoeuvres.mjs | knockDownVia | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:knockDownVia, параметр turnActions: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | manoeuvre | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:manoeuvre, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | opposedResult | manoeuvres.contract.test.mjs | да | 0 |
| manoeuvres.mjs | stunAttack | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:stunAttack, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | takedown | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:takedown, параметр ctx: запрещённый тип «object» (D-152) | — |
| orders.mjs | applicableOrders | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:applicableOrders: некорректное имя параметра «p.testKind» | — |
| orders.mjs | canRun | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:canRun, параметр comrade: запрещённый тип «object» (D-152) | — |
| orders.mjs | comradeFear | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:comradeFear: некорректное имя параметра «p.fearImmune» | — |
| orders.mjs | comradeResolveRound | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:comradeResolveRound: параметр «p» имеет умолчание в коде — объявите [p] | — |
| orders.mjs | comradeTask | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:comradeTask: некорректное имя параметра «p.helpers» | — |
| orders.mjs | endCoverByMove | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:endCoverByMove, параметр comrade: запрещённый тип «object» (D-152) | — |
| orders.mjs | fireOrderCount | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:fireOrderCount, параметр grants: запрещённый тип «object» (D-152) | — |
| orders.mjs | giveOrder | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:giveOrder: некорректное имя параметра «p.ordersThisTurn» | — |
| orders.mjs | hasFourStages | orders.contract.test.mjs | да | 0 |
| orders.mjs | healWound | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:healWound: некорректное имя параметра «p.healDays» | — |
| orders.mjs | ratlingHiding | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:ratlingHiding: @param ["p","p","p","p","p"] не совпадает с параметрами функции ["p"] | — |
| orders.mjs | repositionOutOfTurn | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:repositionOutOfTurn: параметр «p» имеет умолчание в коде — объявите [p] | — |
| orders.mjs | takeCoverNow | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:takeCoverNow, параметр comrade: запрещённый тип «object» (D-152) | — |
| quality-area.mjs | areaDamageBase | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:areaDamageBase: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | areaEvasion | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:areaEvasion: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | areaHitDamage | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:areaHitDamage: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | blastDetonation | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:blastDetonation: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | blastRating | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:blastRating: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | blastTargets | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:blastTargets: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | calledShotCheck | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:calledShotCheck: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | demolitionCharge | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:demolitionCharge: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | haywireEffects | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:haywireEffects: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | haywireField | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:haywireField: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | haywireLevelAt | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:haywireLevelAt: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | haywireRollLevel | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:haywireRollLevel: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | ogrynBlast | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:ogrynBlast: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | resolveSprayDamage | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:resolveSprayDamage: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | scatterMissPoint | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:scatterMissPoint: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | scatterModifier | quality-area.contract.test.mjs | да | 0 |
| quality-area.mjs | smokeBlocks | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:smokeBlocks: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | smokeCloud | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:smokeCloud: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | smokeExpiry | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:smokeExpiry: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | sprayHits | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:sprayHits: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | sprayOrigin | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:sprayOrigin: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-damage.mjs | accurateBonusCount | quality-damage.contract.test.mjs | да | 10 |
| quality-damage.mjs | accurateTestModifiers | quality-damage.contract.test.mjs | да | 4 |
| quality-damage.mjs | clampRating | quality-damage.contract.test.mjs | да | 0 |
| quality-damage.mjs | reduceQualities | quality-damage.contract.test.mjs | да | 0 |
| quality-damage.mjs | replacementTarget | quality-damage.contract.test.mjs | нет: JSDoc system/module/data/quality-damage.mjs:replacementTarget, параметр hit: запрещённый тип «object» (D-152) | — |
| quality-damage.mjs | resolveHit | quality-damage.contract.test.mjs | нет: JSDoc system/module/data/quality-damage.mjs:resolveHit, параметр ctx: запрещённый тип «object» (D-152) | — |
| quality-use.mjs | canWield | quality-use.contract.test.mjs | нет: JSDoc system/module/data/quality-use.mjs:canWield, параметр actor: запрещённый тип «object» (D-152) | — |
| quality-use.mjs | twinLinkedHits | quality-use.contract.test.mjs | нет: JSDoc system/module/data/quality-use.mjs:twinLinkedHits: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-use.mjs | twinLinkedModifiers | quality-use.contract.test.mjs | нет: JSDoc system/module/data/quality-use.mjs:twinLinkedModifiers: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-use.mjs | twinLinkedReload | quality-use.contract.test.mjs | нет: JSDoc system/module/data/quality-use.mjs:twinLinkedReload: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | attackOrderCheck | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:attackOrderCheck, параметр pcTurn: запрещённый тип «object» (D-152) | — |
| special-comrades.mjs | clypeusWS | special-comrades.contract.test.mjs | да | 10 |
| special-comrades.mjs | comradeHit | special-comrades.contract.test.mjs | да | 1 |
| special-comrades.mjs | directiveCheck | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:directiveCheck, параметр pcTurn: запрещённый тип «object» (D-152) | — |
| special-comrades.mjs | gladiusUltra | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:gladiusUltra: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | hasFourStages | orders.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:hasFourStages: в файле нет экспорта с таким именем | — |
| special-comrades.mjs | healMedicae | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:healMedicae: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | healTick | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:healTick: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | interdiction | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:interdiction: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | interdictionExpire | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:interdictionExpire, параметр comrade: запрещённый тип «object» (D-152) | — |
| special-comrades.mjs | interdictionTrigger | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:interdictionTrigger: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | newBattle | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:newBattle: в JSDoc нет ни одного @param | — |
| special-comrades.mjs | woundTerm | special-comrades.contract.test.mjs | да | 0 |
| suppression.mjs | declareAreaAction | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:declareAreaAction: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| suppression.mjs | overwatchOrder | suppression.contract.test.mjs | да | 0 |
| suppression.mjs | overwatchTrigger | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:overwatchTrigger: @param ["ctx"] не совпадает с параметрами функции ["o"] | — |
| suppression.mjs | pinnedDbModifiers | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinnedDbModifiers: в JSDoc нет ни одного @param | — |
| suppression.mjs | pinnedMove | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinnedMove: @param ["ctx"] не совпадает с параметрами функции ["o"] | — |
| suppression.mjs | pinnedState | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinnedState: @param ["ctx"] не совпадает с параметрами функции ["o"] | — |
| suppression.mjs | pinningRecovery | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinningRecovery, параметр ctx: запрещённый тип «object» (D-152) | — |
| suppression.mjs | pinningTest | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinningTest, параметр ctx: запрещённый тип «object» (D-152) | — |
| suppression.mjs | suppressionBurstMode | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:suppressionBurstMode, параметр shots: запрещённый тип «object» (D-152) | — |
| talents-misc.mjs | fireAdmission | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:fireAdmission: параметр «o» имеет умолчание в коде — объявите [o] | — |
| talents-misc.mjs | neverDie | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:neverDie: параметр «o» имеет умолчание в коде — объявите [o] | — |
| talents-misc.mjs | quickDrawGrants | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:quickDrawGrants: параметр «o» имеет умолчание в коде — объявите [o] | — |
| talents-misc.mjs | ripperChargeGrant | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:ripperChargeGrant: в JSDoc нет ни одного @param | — |
| talents-misc.mjs | ripperChargeMove | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:ripperChargeMove: параметр «o» имеет умолчание в коде — объявите [o] | — |
| talents-misc.mjs | ripperChargeShot | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:ripperChargeShot: параметр «o» имеет умолчание в коде — объявите [o] | — |
| two-weapon.mjs | hipShootingShots | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:hipShootingShots, параметр wielder: запрещённый тип «object» (D-152) | — |
| two-weapon.mjs | pairSuppressingFire | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:pairSuppressingFire, параметр wielder: запрещённый тип «object» (D-152) | — |
| two-weapon.mjs | pairSuppression | two-weapon.contract.test.mjs | да | 0 |
| two-weapon.mjs | pairTargetCheck | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:pairTargetCheck, параметр ctx: запрещённый тип «object» (D-152) | — |
| two-weapon.mjs | twoWeaponGrant | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:twoWeaponGrant, параметр wielder: запрещённый тип «object» (D-152) | — |
| two-weapon.mjs | twoWeaponModifiers | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:twoWeaponModifiers, параметр ctx: запрещённый тип «object» (D-152) | — |
| unarmed-grapple.mjs | attackModifierAgainstGrappled | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:attackModifierAgainstGrappled: @param ["grapple","attackerId","opts"] не совпадает с параметрами функции ["grapple","attackerId","o"] | — |
| unarmed-grapple.mjs | controllerAction | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:controllerAction, параметр ctx: запрещённый тип «object» (D-152) | — |
| unarmed-grapple.mjs | grappleAttempt | unarmed-grapple.contract.test.mjs | да | 99 |
| unarmed-grapple.mjs | grappleState | unarmed-grapple.contract.test.mjs | да | 11 |
| unarmed-grapple.mjs | resolveVsComrade | unarmed-grapple.contract.test.mjs | да | 6 |
| unarmed-grapple.mjs | unarmedAttack | unarmed-grapple.contract.test.mjs | да | 47 |
| unarmed-grapple.mjs | unarmedFatigue | unarmed-grapple.contract.test.mjs | да | 0 |
| unarmed-grapple.mjs | unarmedHitEffects | unarmed-grapple.contract.test.mjs | да | 0 |
| unarmed-grapple.mjs | unarmedProfile | unarmed-grapple.contract.test.mjs | да | 22 |
| unarmed-grapple.mjs | validateGrappleTurn | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:validateGrappleTurn, параметр turn: запрещённый тип «object» (D-152) | — |
| unarmed-grapple.mjs | victimAction | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:victimAction, параметр ctx: запрещённый тип «object» (D-152) | — |
| validate.mjs | assertTestResult | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:assertTestResult, параметр r: запрещённый тип «*» (D-152) | — |
| validate.mjs | optionalArray | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:optionalArray, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | optionalBool | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:optionalBool, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | optionalObject | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:optionalObject, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireArray | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireArray, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireBool | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireBool, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireInt | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireInt, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireObject | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireObject, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireRecord | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireRecord, параметр v: запрещённый тип «*» (D-152) | — |

### Нарушения по экспортам

- **system/module/data/actions.mjs:actionHits** — 1:
  - [fuzz] actionHits: необязательное поле/параметр '1.replaceAttack' из JSDoc system/module/data/actions.mjs:actionHits не встречается ни в одном вызове (D-152)
- **system/module/data/char-damage.mjs:applyCharLoss** — 10:
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks.0' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks.0.amount' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks.0.source' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks.0.until' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks.0' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks.0.amount' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks.0.source' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks.0.until' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
- **system/module/data/char-damage.mjs:applyPermanentCharSet** — 1:
  - [fuzz] applyPermanentCharSet: необязательное поле/параметр '3.setValue' из JSDoc system/module/data/char-damage.mjs:applyPermanentCharSet не встречается ни в одном вызове (D-152)
- **system/module/data/char-damage.mjs:recoverCharDamage** — 5:
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks.0' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks.0.amount' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks.0.source' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks.0.until' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
- **system/module/data/conditions.mjs:amputationEffects** — 1:
  - [fuzz] amputationEffects: необязательное поле/параметр '0.secondEye' из JSDoc system/module/data/conditions.mjs:amputationEffects не встречается ни в одном вызове (D-152)
- **system/module/data/conditions.mjs:bleedingDeathRoll** — 1:
  - [fuzz] bleedingDeathRoll: необязательное поле/параметр '0.skipBleedRoll' из JSDoc system/module/data/conditions.mjs:bleedingDeathRoll не встречается ни в одном вызове (D-152)
- **system/module/data/conditions.mjs:bleedingHelp** — 2:
  - [fuzz] bleedingHelp: необязательное поле/параметр '0.rank' из JSDoc system/module/data/conditions.mjs:bleedingHelp не встречается ни в одном вызове (D-152)
  - [fuzz] bleedingHelp: необязательное поле/параметр '0.modifiers' из JSDoc system/module/data/conditions.mjs:bleedingHelp не встречается ни в одном вызове (D-152)
- **system/module/data/conditions.mjs:blindnessTest** — 4:
  - [fuzz] blindnessTest: вызов 0, путь '0.kind', мутация «строка → число 7» — вне JSDoc system/module/data/conditions.mjs:blindnessTest, ожидался RangeError, получено: успех
  - [fuzz] blindnessTest: вызов 1, путь '0.kind', мутация «строка → число 7» — вне JSDoc system/module/data/conditions.mjs:blindnessTest, ожидался RangeError, получено: успех
  - [fuzz] blindnessTest: вызов 2, путь '0.tag', мутация «строка → число 7» — вне JSDoc system/module/data/conditions.mjs:blindnessTest, ожидался RangeError, получено: успех
  - [fuzz] blindnessTest: вызов 3, путь '0.kind', мутация «строка → число 7» — вне JSDoc system/module/data/conditions.mjs:blindnessTest, ожидался RangeError, получено: успех
- **system/module/data/conditions.mjs:deafnessTest** — 1:
  - [fuzz] deafnessTest: вызов 0, путь '0.tag', мутация «строка → число 7» — вне JSDoc system/module/data/conditions.mjs:deafnessTest, ожидался RangeError, получено: успех
- **system/module/data/conditions.mjs:uselessLimbPenalties** — 1:
  - [fuzz] uselessLimbPenalties: необязательное поле/параметр '0.dominantHand' из JSDoc system/module/data/conditions.mjs:uselessLimbPenalties не встречается ни в одном вызове (D-152)
- **system/module/data/quality-damage.mjs:accurateBonusCount** — 10:
  - [fuzz] accurateBonusCount: вызов 0, путь '0.aimApplied', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateBonusCount, ожидался RangeError, получено: успех
  - [fuzz] accurateBonusCount: вызов 0, путь '0.mode', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateBonusCount, ожидался RangeError, получено: успех
  - [fuzz] accurateBonusCount: вызов 0, путь '0.hit', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateBonusCount, ожидался RangeError, получено: успех
  - [fuzz] accurateBonusCount: вызов 0, путь '0.dos', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateBonusCount, ожидался RangeError, получено: успех
  - [fuzz] accurateBonusCount: вызов 1, путь '0.aimApplied', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateBonusCount, ожидался RangeError, получено: успех
  - [fuzz] accurateBonusCount: вызов 1, путь '0.mode', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateBonusCount, ожидался RangeError, получено: успех
  - [fuzz] accurateBonusCount: вызов 1, путь '0.hit', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateBonusCount, ожидался RangeError, получено: успех
  - [fuzz] accurateBonusCount: вызов 1, путь '0.dos', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateBonusCount, ожидался RangeError, получено: успех
  - [fuzz] accurateBonusCount: корректный вызов 2 не соответствует JSDoc: параметр «ctx»: 0: нет обязательного поля «dos» (тип {accurate?: boolean, ranged: boolean, aimApplied: boolean, mode: string, weaponClass?: string, accurateAsBasic?: boolean, hit: boolean, dos: number})
  - [fuzz] accurateBonusCount: корректный вызов 3 не соответствует JSDoc: параметр «ctx»: 0: нет обязательного поля «aimApplied» (тип {accurate?: boolean, ranged: boolean, aimApplied: boolean, mode: string, weaponClass?: string, accurateAsBasic?: boolean, hit: boolean, dos: number})
- **system/module/data/quality-damage.mjs:accurateTestModifiers** — 4:
  - [fuzz] accurateTestModifiers: необязательное поле/параметр '0.mode' из JSDoc system/module/data/quality-damage.mjs:accurateTestModifiers не встречается ни в одном вызове (D-152)
  - [fuzz] accurateTestModifiers: вызов 0, путь '0.aimApplied', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateTestModifiers, ожидался RangeError, получено: успех
  - [fuzz] accurateTestModifiers: вызов 1, путь '0.aimApplied', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateTestModifiers, ожидался RangeError, получено: успех
  - [fuzz] accurateTestModifiers: корректный вызов 2 не соответствует JSDoc: параметр «ctx»: 0: нет обязательного поля «aimApplied» (тип {accurate?: boolean, ranged: boolean, aimApplied: boolean, mode?: string})
- **system/module/data/special-comrades.mjs:clypeusWS** — 10:
  - [fuzz] clypeusWS: вызов 0, путь '0.id' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 0, путь '0.type' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 0, путь '0.servitorKind' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 0, путь '0.temporary' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 0, путь '0.state' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.id' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.type' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.servitorKind' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.temporary' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.state' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
- **system/module/data/special-comrades.mjs:comradeHit** — 1:
  - [fuzz] comradeHit: вызов 0: optional запрещён в режиме module (D-152) — режимы не смешиваются
- **system/module/data/unarmed-grapple.mjs:grappleAttempt** — 99:
  - [fuzz] grappleAttempt: необязательное поле/параметр '0.attack.calledShot' из JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt не встречается ни в одном вызове (D-152)
  - [fuzz] grappleAttempt: необязательное поле/параметр '0.attack.takedown' из JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt не встречается ни в одном вызове (D-152)
  - [fuzz] grappleAttempt: необязательное поле/параметр '0.attack.stun' из JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt не встречается ни в одном вызове (D-152)
  - [fuzz] grappleAttempt: необязательное поле/параметр '0.attacker.unarmedWarrior' из JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt не встречается ни в одном вызове (D-152)
  - [fuzz] grappleAttempt: вызов 0, путь '0.attacker.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.attacker.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.defender.holdsWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.defender.holdsWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.defender.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.defender.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.defender.sturdy', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.defender.sturdy', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 0, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.attacker.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.attacker.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.defender.holdsWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.defender.holdsWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.defender.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.defender.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.defender.sturdy', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.defender.sturdy', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 1, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.attackerId', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.attackerId', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.attackerId', мутация «строка → число 7» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defenderId', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defenderId', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defenderId', мутация «строка → число 7» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.attacker.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.attacker.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defender.holdsWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defender.holdsWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defender.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defender.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defender.sturdy', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.defender.sturdy', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.alreadyGrappled', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 2, путь '0.alreadyGrappled', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.attackerId', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.attackerId', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.attackerId', мутация «строка → число 7» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defenderId', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defenderId', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defenderId', мутация «строка → число 7» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.attacker.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.attacker.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defender.holdsWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defender.holdsWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defender.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defender.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defender.sturdy', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.defender.sturdy', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 3, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.attackerId', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.attackerId', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.attackerId', мутация «строка → число 7» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defenderId', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defenderId', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defenderId', мутация «строка → число 7» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.attacker.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.attacker.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defender.holdsWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defender.holdsWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defender.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defender.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defender.sturdy', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.defender.sturdy', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.evaded', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 4, путь '0.evaded', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.attackerId', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.attackerId', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.attackerId', мутация «строка → число 7» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defenderId', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defenderId', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defenderId', мутация «строка → число 7» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.attacker.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.attacker.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defender.holdsWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defender.holdsWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defender.naturalWeapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defender.naturalWeapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defender.sturdy', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.defender.sturdy', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
  - [fuzz] grappleAttempt: вызов 5, путь '0.external', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt, ожидался RangeError, получено: успех
- **system/module/data/unarmed-grapple.mjs:grappleState** — 11:
  - [fuzz] grappleState: необязательное поле/параметр '1.released' из JSDoc system/module/data/unarmed-grapple.mjs:grappleState не встречается ни в одном вызове (D-152)
  - [fuzz] grappleState: необязательное поле/параметр '1.noAction' из JSDoc system/module/data/unarmed-grapple.mjs:grappleState не встречается ни в одном вызове (D-152)
  - [fuzz] grappleState: необязательное поле/параметр '1.controllerDown' из JSDoc system/module/data/unarmed-grapple.mjs:grappleState не встречается ни в одном вызове (D-152)
  - [fuzz] grappleState: необязательное поле/параметр '1.otherEffect' из JSDoc system/module/data/unarmed-grapple.mjs:grappleState не встречается ни в одном вызове (D-152)
  - [fuzz] grappleState: необязательное поле/параметр '1.victimUnconscious' из JSDoc system/module/data/unarmed-grapple.mjs:grappleState не встречается ни в одном вызове (D-152)
  - [fuzz] grappleState: необязательное поле/параметр '1.controllerUnconscious' из JSDoc system/module/data/unarmed-grapple.mjs:grappleState не встречается ни в одном вызове (D-152)
  - [fuzz] grappleState: вызов 0, путь '0', мутация «record → декорированный массив» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleState, ожидался RangeError, получено: успех
  - [fuzz] grappleState: вызов 1, путь '0', мутация «record → декорированный массив» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleState, ожидался RangeError, получено: успех
  - [fuzz] grappleState: вызов 2, путь '0', мутация «record → декорированный массив» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleState, ожидался RangeError, получено: успех
  - [fuzz] grappleState: вызов 3, путь '0', мутация «record → декорированный массив» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleState, ожидался RangeError, получено: успех
  - [fuzz] grappleState: вызов 4, путь '0', мутация «record → декорированный массив» — вне JSDoc system/module/data/unarmed-grapple.mjs:grappleState, ожидался RangeError, получено: успех
- **system/module/data/unarmed-grapple.mjs:resolveVsComrade** — 6:
  - [fuzz] resolveVsComrade: вызов 0, путь '0.roll', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 0, путь '0.roll', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 1, путь '0.dos', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 1, путь '0.dos', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 1, путь '0.roll', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 1, путь '0.roll', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
- **system/module/data/unarmed-grapple.mjs:unarmedAttack** — 47:
  - [fuzz] unarmedAttack: необязательное поле/параметр '0.luminen' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedAttack: вызов 0, путь '0.attacker', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.attacker.weapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.attacker.weapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.attacker.natural', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.attacker.natural', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.defender.weapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.defender.weapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.defender.natural', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.defender.natural', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 0, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.attacker', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.attacker.weapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.attacker.weapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.attacker.natural', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.attacker.natural', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.defender.weapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.defender.weapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.defender.natural', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.defender.natural', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 1, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.attacker', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.attacker.weapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.attacker.weapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.attacker.natural', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.attacker.natural', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.defender', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.defender', мутация «record → декорированный массив» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.defender.weapon', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.defender.weapon', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.defender.natural', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.defender.natural', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 2, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 3, путь '0.attacker', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 3, путь '0.attacker', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 3, путь '0.attacker', мутация «record → декорированный массив» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 3, путь '0.defender', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 3, путь '0.defender', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 3, путь '0.defender', мутация «record → декорированный массив» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 3, путь '0.engaged', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
  - [fuzz] unarmedAttack: вызов 3, путь '0.engaged', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack, ожидался RangeError, получено: успех
- **system/module/data/unarmed-grapple.mjs:unarmedProfile** — 22:
  - [fuzz] unarmedProfile: вызов 2, путь '0.primitive' не описан в JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile — недокументированная ветка (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.naturalWeapon' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.deadlyNaturalWeapon' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.naturalProfile' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.naturalProfile.sides' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.naturalProfile.flat' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.naturalProfile.type' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.naturalProfile.primitive' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.naturalProfile.pen' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.luminen' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: необязательное поле/параметр '0.wpb' из JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile не встречается ни в одном вызове (D-152)
  - [fuzz] unarmedProfile: вызов 0, путь '0.sb', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 0, путь '0.ab', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 1, путь '0.sb', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 2, путь '0.sb', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 2, путь '0.ab', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 2, путь '0.unarmedWarrior', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 2, путь '0.unarmedWarrior', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 2, путь '0.unarmedMaster', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 2, путь '0.unarmedMaster', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 2, путь '0.rabbitPunch', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех
  - [fuzz] unarmedProfile: вызов 2, путь '0.rabbitPunch', мутация «boolean → "yes"» — вне JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile, ожидался RangeError, получено: успех

### Вне system/module/data/ (не в таблице): 9
- ammo.contract.test.mjs: resolveAmmoDraw
- ammo.contract.test.mjs: reload
- ammo.contract.test.mjs: applyClearJam
- ammo.contract.test.mjs: rechargeInFire
- ammo.contract.test.mjs: rechargeFromSource
- ammo.contract.test.mjs: integratedConnect(laser)
- ammo.contract.test.mjs: integratedConnect(flame/plasma/melta)
- ammo.contract.test.mjs: integratedJamLoss
- quality-area.contract.test.mjs: areaDamageBase

### Ошибки импорта модулей data/
- system/module/data/_module.mjs: foundry is not defined
- system/module/data/fields.mjs: foundry is not defined
- system/module/data/model-checks.mjs: foundry is not defined
- system/module/data/rules.mjs: foundry is not defined


**Изменения по сравнению с C-086** (базовый прогон того же инструмента на `aabda78f` — `/tmp/ow-c086-census.md`):

| метрика | C-086 (`aabda78f`) | C-090 | Δ |
|---|---|---|---|
| строк в таблице (экспорт × контракт) | 240 | 240 | 0 |
| JSDoc разбирается | 40 | **51** | **+11** |
| не разбирается | 200 | 189 | −11 |
| нарушений D-152 (всего) | 40 | 237 | +197 |
| экспортов с нарушениями | 10 | 19 | +9 |
| вне `system/module/data/` | 9 | 9 | 0 |
| ошибки импорта Foundry | 4 | 4 | 0 |

- **Стали разбираться (+11)** — все со старой причиной «незакрытая «{» у типа @param», т.е. ровно дефект 1.1, который исправлен: `actions.mjs:actionHits`, `conditions.mjs:amputationEffects`, `conditions.mjs:bleedingHelp`, `conditions.mjs:blindnessTest`, `conditions.mjs:breathDeathTimer`, `conditions.mjs:startVacuum`, `quality-damage.mjs:accurateBonusCount`, `unarmed-grapple.mjs:grappleAttempt`, `unarmed-grapple.mjs:grappleState`, `unarmed-grapple.mjs:unarmedAttack`, `unarmed-grapple.mjs:unarmedProfile`.
- **Перестали разбираться: 0** — ни один экспорт не регрессировал (в т.ч. после разбора содержимого `(…) => T`).
- **Нарушения**: +197 — все в 9 вновь разбираемых экспортах (`actions.mjs:actionHits` 0→1, `conditions.mjs:amputationEffects` 0→1, `bleedingHelp` 0→2, `blindnessTest` 0→4, `quality-damage.mjs:accurateBonusCount` 0→10, `unarmed-grapple.mjs:grappleAttempt` 0→99, `grappleState` 0→11, `unarmedAttack` 0→47, `unarmedProfile` 0→22). Это ранее скрытые несоответствия контракт↔JSDoc, ставшие видимыми после починки разбора: перепись — только отчёт, «остаток модулей аналитик делит по таблице» (шапка инструмента). Существовавшие 40 нарушений в 10 уже разбиравшихся экспортах **не изменились** (в т.ч. jams — 0), контракт `jams` в диффе отсутствует.
- `breathDeathTimer`, `startVacuum` разбираются и без нарушений (0).

## 6. Проверки (фактические числа)

- `npm ci` — успешно: 52 packages, 0 vulnerabilities.
- `npm run -s check` — **EXIT=0**, все стадии зелёные:
  - `lint` (eslint + lint-v14) — без находок;
  - `npm test` — **1668/1668** тестов (на C-087 было 1657/1657; +11 — новые самотесты D-154: 6 в `jsdoc-shape.test.mjs`, 5 в `contract-fuzz.test.mjs`);
  - `i18n:check` — OK (337 ключей);
  - `rules:check` — OK (56 карточек; 3 прежних предупреждения `нет keywords:` у OW-DATA-ACTOR/OW-DATA-ITEM/OW-UI-ATTACK-SLICE — были и до задачи);
  - `tables:check` — OK (31).
- `node --test tests/contracts/jams.contract.test.mjs` — **8/8** (с новыми мутациями `dropArg`/`fnReturn` в прогоне).
- `node --test tests/helpers/jsdoc-shape.test.mjs` — 21/21; `node --test tests/helpers/contract-fuzz.test.mjs` — 35/35.
- `node tools/review/jsdoc-census.mjs` — exit 0, вывод в § 5; guard Node проверен эмуляцией `process.versions.node = "20.11.0"` → сообщение об ошибке и exit 1.
- Регрессия на снимке `aabda78f` — см. § 3: 11/11 новых самотестов падают, 45 старых проходят.

## 7. Не сделано

- **D-154 п. 7** (правка `source?` в карточке OW-COMBAT-JAMS) — по заданию это работа аналитика, не трогал.
- **Нарушения во вновь разбираемых экспортах (9 экспортов, +197)** не исправлялись: перепись по определению «только отчёт, без правок» (D-152/C-086); группировка остатка — за аналитиком.
- **`tests/contracts/jams.contract.test.mjs` и `system/module/data/jams.mjs` — без правок**: новых вызовов не добавлял (существующие 8 вызовов уже активируют все три вида мутаций — фактический счёт в § 4), находок в коде нет — править нечего.
- **Мутации Set на контракте `jams` не выполнялись физически** — в JSDoc экспортов `jams.mjs` нет `Set<…>`-параметров, генератор их не создаёт (§ 4); покрытие — самотестами helpers (§ 3, 2.1).
- **Автоматического самотеста guard-версии Node нет** — проверка эмуляцией версии (§ 3, строка 6); на CI-старом Node инструмент завершится с кодом 1 и сообщением.
- Секция с ответом аналитика к отчёту не создавалась — её добавляет аналитик после разбора.

## Ответ аналитика

Импортировано коммитом `4ff8e2c2`. Проверка зелёная, 1668 тестов. Повторное ревью — Q-281, снимок `4ff8e2c2`.
- В § 2 п. 5 опечатка: в коде (`jsdoc-shape.mjs`, `detectTaggedUnion`) дискриминатор — **обязательное** поле во всех ветках (`f.optional → continue`), как требует D-154 п. 4.
- Рост нарушений переписи (+197) — ожидаемый: 11 экспортов стали разбираться. Их исправят группы перевода.
- Проверка регрессий на снимке `aabda78f` (11 новых самотестов падают, 45 старых проходят) — хорошая практика; так делать и дальше.
- Ссылки на `/tmp/…` в отчёте — по-прежнему невоспроизводимы. Скрипт подсчёта мутаций можно было не хранить, но в следующих отчётах подобные скрипты нужно либо приводить в отчёте, либо не ссылаться на них.
