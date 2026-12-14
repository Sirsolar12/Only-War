# Отчёт кода — B-064 фаззер, группа 1: исключения по D-149 (C-080)

Задача C-080: ответ аналитика в отчёте C-075 (`2026-12-11-code-b064-fuzz-group1-C-075.md`,
«Одно отступление от D-148») и **D-149** — `union`/`optional` в контрактных тестах задают
только JSDoc или карточка; «поле не читается в этой ветке» — не основание; экспорт проверяет
форму всего входа до ранних возвратов. Пройдены **все** `union`/`optional`/`nullable` пяти
контрактных файлов группы 1 (`tests/contracts/{special-comrades,orders,jams,creature-traits,
talents-misc}.contract.test.mjs`); известные места аналитика закрыты: `special-comrades`
(`days` при `HEAL_DAYS` — ещё C-079; `interdiction` при `NO_TARGET`; Клипей), `orders`
(`ratlingHiding` — ещё C-079; `playingDead`), `jams` (бросок без `rng`/`target`), `creature-traits`
(`dominantArm`), `talents-misc` (`fate`). Механика на корректном входе не менялась; ожидания
тестов не правились. Повторное ревью группы 1 и фаззера — Q-272 (после C-080).

## Правки кода (форма всего входа до ранних возвратов)

1. **`talents-misc.mjs` `neverDie`** (известное место «fate»): форма `actionCheck` (+ форма
   `errors`), `fate` (`assertFate`, обязателен по JSDoc), `pool`/`index`/`thresholds`/`d10`
   перенесена **до** семантических возвратов `NOT_IN_COMBAT`/`ALREADY_ACTIVE`/`INCAPACITATED`/
   отказа `actionCheck`. Было: `actionCheck` проверялся после трёх возвратов, `fate` — только
   в момент траты (`spendFate`) — неверная форма «тихо» принималась отказом ветки.
2. **`jams.mjs`**: форма **заданного** `rng` (`typeof rng !== "function"` → `RangeError`)
   добавлена до ранних возвратов во всех четырёх точках: `jamConsequences` (до вычислений),
   `resolveJam` (в блок форм, до возврата `kind: "melee"` п. 2.1), `overheatEffect` (до возврата
   `dropWeapon` п. 2.6 [Ц9]), `applyJam` (до возврата защиты — высшее качество/масло [Ц8][Ц22]).
   JSDoc `overheatEffect`: `rng?`/`target?` — «не нужны при dropWeapon (бросок оружия — до
   броска урона, п. 2.6 [Ц9]); заданный rng проверяется и там (D-149)».
3. **`jams.mjs` `detonationRaw`**: `halve` — обязательный boolean (было: отсутствие → «не
   половина»); основание — JSDoc `halve: boolean` без «?» и карточка п. 2.7 (выход `resolveJam`
   всегда содержит `halve`: true «barrel» / false «detonate»).
4. **`fate.mjs` `spendFate`**: пороги и `d10` — форма входа до семантического возврата `null`
   («очка нет»): невалидные пороги/`d10` при пустом пуле больше не «тихо» дают `null`.

`creature-traits.mjs` — правка кода не потребовалась: `dominantArm` уже проверяется формой
(`isStr` + ключ `arms`) до семантического `RangeError`; `ratlingHiding`/`gladiusUltra`/
`woundTerm` — перенесены в C-079, фаззер подтверждает (вызовы «ранний возврат после формы»).

## Таблица «было/стало» по каждой пометке

Файл — путь в `tests/contracts/`. Основание «стало» — JSDoc/карточка (D-149). Убранные
`nullable`/`union` проверены фаззером: соответствующие мутации бросают `RangeError`.

| № | Файл · вызов | Пометка | Было (основание) | Стало |
|---|---|---|---|---|
| 1 | special-comrades · woundTerm | `union: ["0.days"]` | «days не читается (в выводе HEAL_DAYS)» | **убран** — days? проверяется кодом (isInt при заданном, C-079); optional по JSDoc `{days?, wounds?, tests?}` |
| 2 | special-comrades · comradeHit, healTick, newBattle, clypeusWS, interdictionExpire, gladiusUltra ×2, interdiction, interdictionTrigger | `nullable: ["0.comrade.servitorKind"]` | «явный null — RangeError» (само-противоречие) | **убраны** — null не объявлен (п. 0 «?» = отсутствие); `checkComradeBase` у сервитора бросает |
| 3 | special-comrades · gladiusUltra (NO_TARGET) | `optional: ["0.pcTurn.actions"]`, `nullable: ["0.pcTurn.actions"]` | скрытая легализация | **убраны** — actions обязателен (`checkPcTurn`); форма pcTurn до NO_TARGET (C-079) |
| 4 | special-comrades · gladiusUltra (NO_TARGET) | `optional: ["0.contact.distance"]` | «delete → умолчания контакта» | **убран** — `distance` обязателен (CONTACT п. 1: число ≥ 0); `solidBarrier?`/`rangeMods?` оставлены с основанием CONTACT п. 1 |
| 5 | special-comrades · interdictionTrigger | `optional` (комментарий) | «delete → "не Клипей" — ранний отказ» | комментарий заменён: `testModifiers?` — JSDoc п. 8.2; `servitorKind?` — модель п. 0 |
| 6 | orders · endCoverByMove | `nullable: ["0.hiding"]` + дубль `"0.hiding"` в optional | «hiding — null недопустим? нет: … delete exempt выше» | **убраны** — `hiding` — `'scene'` или отсутствует (п. 4 [Ц23]); null → `RangeError` |
| 7 | orders · все вызовы | комментарии optional | «delete → … (легитимно)» без основания | переписаны: `turn?`/`turnIndex=0`/`round?`/`coverReachable?` — JSDoc giveOrder; `actionCaps?`/`only?` — JSDoc п. 7; `testKind?`/`testIndex?`/`opponent?`/`tracer?` — JSDoc applicableOrders (без записи `contacts.c1` — исполнитель вне контакта, словарь по товарищам); `inCover?`/`takeCover?`/`takeCoverFrom?` — JSDoc; `fearImmune=false` — JSDoc [Ц6]; `helpers=0`/`testMod?` — JSDoc п. 6; `healDays=7`/`treated=false` — JSDoc п. 7; `playingDead?`/`runDespiteWounds?` — модель п. 0 |
| 8 | jams · jamConsequences | `optional: […, "1"]` | kind-аргумент скрыт (без основания) | **убран** — kind обязателен (JSDoc п. 2.4): delete/строка→7 предъявляются |
| 9 | jams · resolveJam | `optional: ["0.kind"…"4.kind", "0.sprayDice", "2.sprayDice"]` | «kind — union по JSDoc; delete — вид не задан» | **убраны** — kind обязателен; sprayDice обязателен для spray (п. 2); «0.sprayDice» — мёртвая (ключа нет в вызове) |
| 10 | jams · detonationRaw | `optional: ["0.halve"]` | «halve — необязательный boolean» | **убран** — `halve: boolean` без «?» (JSDoc), карточка п. 2.7; фикс-вызов дополнен `halve: false` (минимальная валидная форма) |
| 11 | jams · detonationRaw | `nullable: ["0.ammo.damage"]` | «у безуронного снаряда damage: null — контракт неприменим» | **убран** — `damage: null` → `RangeError` по карточке п. 2.7 («при damage = null вызов — RangeError») |
| 12 | jams · clearJam | `optional: ["0.method"…"3.method"]` | delete метода скрыт | **убраны** — method обязателен (JSDoc без «?»); флаги состояния п. 0 и `testSuccess?`/`sameSquad?`/`comradeDistance?`/… оставлены по JSDoc |
| 13 | jams · applyJam | `nullable: ["1.rng"]` | «rng читается только у "Чувствительного"» (нечитаемый путь) | **убран** — `rng: null` → `RangeError` (форма заданного rng до возврата защиты); optional `"1.rng"` оставлен — JSDoc `rng?` |
| 14 | jams · overheatEffect | комментарий fixture | «бросок оружия — без rng и target (ранний возврат)» | дополнен: заданный rng проверяется и там (D-149); JSDoc `rng?`/`target?` с основанием п. 2.6 [Ц9] |
| 15 | creature-traits · multiArmGrant/multiArmModifiers | комментарии | «dominantArm не читается (JSDoc)», «(легитимно)» | переписаны: грант пары — по двум выбранным рукам (п. 1); у multiArmModifiers форма `dominantArm` проверяется кодом (`isStr` + ключ `arms`) до `RangeError` — правка кода не потребовалась |
| 16 | talents-misc · neverDie | fixture-вызов 3 без `fate`; `optional: […, "0.fate.temporary.0"]` | «fate не читается (не задан)» | вызов дополнен `fate: FATE` (fate обязателен по JSDoc, форма до возвратов); `"0.fate.temporary.0"` — мёртвая (пустой массив) — убрана; `"0.fate.temporary"` оставлен — JSDoc `temporary?` |
| 17 | talents-misc · fireAdmission | `optional: […, "0.target.immune.0"]` | «delete → не иммунен» | **убрана** — delete у элементов массива не предъявляется; null/не-строка предъявляются и бросают (элементы `immune` валидируются) |

## Проверки

`npm run -s check` — **1499/1499**, eslint чисто. Все пять контрактных файлов группы 1 зелёные
после снятия исключений (37 вызовов `fuzzContract`). Контрактные файлы групп 2–3 (validate,
char-damage, flight) не тронуты — их повторное ревью Q-272.

## Ограничения

- Механика на корректном входе не изменилась: все правки — только порядок/полнота проверок
  формы; 24 вызова `neverDie` в правилах-тестах и сценариях проходят без правок ожиданий.
- Фикс-вызовы контрактов дополнены до минимальной валидной формы (`halve: false`, `fate: FATE`)
  — прецедент C-075 (дополнение входа, ожидания не менялись).

## Ответ аналитика

Код принят (`bdb942e4`). Пометки `union`/`optional` переобоснованы по JSDoc и карточкам, форма входа проверяется до ранних возвратов. Повторное ревью группы 1 и фаззера — Q-272 на снимке `bdb942e4`.
