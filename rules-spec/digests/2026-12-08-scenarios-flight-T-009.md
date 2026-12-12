# T-009 — полёт в связке модулей (D-137): ручной расчёт

Статус: ГОТОВ (расчёт, тесты, проверки — ниже).

Снимок задачи `568afde0` (код C-046, ревью кода Q-222 PASS), база ветки `49c2b9e`. Расчёт зафиксирован до написания и запуска тестов; кости, геометрия и решения Мастера заданы явно. Ожидания взяты из карточки `OW-COMBAT-FLIGHT` на снимке и решений D-013…D-141; где пункт расходится с карточками — правы карточки.

## Источники и допущения

- Карточка `rules-spec/08-combat/OW-COMBAT-FLIGHT.md` (цитаты [Ц1]–[Ц14], кейсы 1–36, допущения A1–A9) и решения D-137 «а»–«в» (`.agents/DECISIONS.md`): высокий атакует только высоких; бреющая для правил низкой высоты — наземная; ближний бой только на одной высоте (земля и бреющая — одна группа).
- **«Порабощённый херувим»** — `Only War — Книга правил/11 Противники и NPC/Хаос/Порабощённый херувим.md` (с. 337): «Летун (6)», «Размер (Маленький (2))», ДБ 05, 5 ран, «Машина» БВ 2, «Молниеносные рефлексы».
- **«Марионетка колдуна»** — тот же раздел: ДБ 30, автопистолет (дальность 30 м), 10 ран — носитель левитационной катушки в сценарии 4.
- **«Машина боли „Талос“»** — `…/Тёмные эльдары/Машина боли «Талос» и машина-паразит «Кронос».md`: «Парящий (4)», «Размер (Большой (6))» — «Парящее» в сценарии 1 (предел высоты).
- **Имперский гвардеец (NPC книги)** — `Only War — Книга правил/11 Противники и NPC/NPC/Имперский гвардеец.md`: ДБ 35, Вын 35 (БВ 3), Лов 40, раны 10, флак 4 — стрелок в сценарии 1.
- **Летун-штурмовик (сценарии 3 и 5)** — игровой гвардеец: специальность «Штурмовик» даёт талант «Мягкое падение» (требование Ловкость 30; `Only War — Книга правил/03 Создание персонажа/17 Штурмовик.md`, талант с. 142), ранец «Алат» даёт «Летун (12)» (`Only War — Дополнения/Щит Человечества/03 Пламя битвы/18 Кибернетические имплантаты.md`): Лов 35 → БЛ 3, Вын 35 → БВ 3, ДБ 35, раны 10. Срок «Летуна» (1 минута) и тест Выносливости после использования ранца — владелец имплантата (стык, карточек нет).
- **Левитационная катушка** — `Only War — Книга правил/06 Арсенал/36 Вживляемые системы.md` (с. 36): парение 20–30 см держится частичным действием управления каждый раунд; для FLIGHT носитель — на `altitude: ground` (п. 0, A9, ревью Q-214 B1/Q-216 B1); смягчение падения до 1к10+3 — владелец имплантата, вместо п. 5 (в сценариях не используется).
- Допущения: высота цели и момент потери полёта — Master/владелец состояния (A2, A3); журнал фактически выполненных действий (`turnActions`) ведёт владелец хода (Q-213 B2); `highFallMeters` — решение Мастера (в сценарии задано явно); геометрия атак (дистанция, полоса) — Master/интерфейс; зону падения задаёт к100 (кости в расчёте); разрешение зенитки по цели на высокой — Master (`gmAllowsHigh`). Кости зафиксированы в расчёте.

## Сценарии

| # | Суть | Модули | Итог |
|---|---|---|---|
| SCN-T-009-1 | Взлёт (move → бреющая, run → высокая) и бой на высотах: −10 наземному стрелку по низкой, OUT_OF_REACH с/по высокой, зенитка | flight, actions, circumstances | совпало |
| SCN-T-009-2 | Бреющая = земля (D-137 «б», «в»): melee и ranged между всеми парами высот | flight | совпало |
| SCN-T-009-3 | Обязательное движение: ход без движения → падение 15 м, «Мягкое падение», урон/зона/крит, второго падения нет | flight, actions, hit-location, damage, armour, critical, wounds | совпало |
| SCN-T-009-4 | Левитационная катушка (A9): носитель на ground, обязательного движения нет, атаки по низкой как с земли | flight, actions, circumstances | совпало |
| SCN-T-009-5 | Высокая: падение по решению Мастера (40 м), границы костей и `highFallMeters` | flight, damage | совпало |

5 из 5 совпало; расхождений нет.

## Расчёт

1. **Взлёт и бой на высотах.** План хода гвардейца-летуна подтверждается `validateTurn`: `[move half]` ok, `[run]` ok (каталог: `run` — full), `[charge]` ok; эффективные `id`/`type` уходят в `altitudeChange` (стык: тип действия — ACTIONS). Летун-херувим («Летун (6)») на земле: `altitudeChange({from:'ground', to:'nap', actionId:'move', actionType:'half', flight:'flyer'})` → `{ok:true, levels:1}` [Ц1]; `nap → high` c `move full` → `ALTITUDE_STEP` (2 уровня одним движением, кейс 2); `nap → high` c `run` → `{ok:true, levels:2}`, то же с `charge` (кейс 3); `ground → high` c `run` → `ALTITUDE_STEP` (3 уровня, кейс 4). «Талос» («Парящий (4)»): `nap → low` c `run` → `ALTITUDE_LIMIT` (кейс 5), `ground → nap` c `move half` → ok 1; `flight: null`: `ground → nap` → `ALTITUDE_LIMIT` (кейс 7); `flight:'hoverer'` с `from:'low'` и `move` без `actionType` → `RangeError` (кейс 9). Стрельба гвардейца (ДБ 35) с земли по херувиму на низкой (размер 2): `rangeBand({distance:70, range:30})` → полоса `long` (70 > 2×30, ≤ 3×30); `circumstanceModifiers({test:'rangedAttack', range, target:{size:2}})` → `[{range, −10}, {size, −20}]` (дистанция и размер — у вызывающей стороны, CIRCUMSTANCES п. 4.1/4.2, Таблица 5-6); `altitudeAttack({attackerAltitude:'ground', targetAltitude:'low', kind:'ranged'})` → `[{lowAltitude, −10, source:'flight'}]` [Ц3]; `attackTestModifiers({id:'standardAttack', mode:'ranged'})` → `[{action, +10}]`. Внешние модификаторы объединяет вызывающая сторона (стык Q-213 B1): `[+10, −10, −10, −20]`, сумма −30 → `testTarget(35, …)` = **5**; `resolveRolledTest(5, 5)` → успех, 1 СУ. По цели на высокой: `altitudeAttack({ground, high, ranged})` → `OUT_OF_REACH`; с высокой по наземной: `ranged` и `melee` → `OUT_OF_REACH` (D-137 «а», кейсы 20/22); `high → high` ranged → `ok`, `modifiers: []`; зенитка `antiAir:true, gmAllowsHigh:true` → `ok`, без модификаторов, `gmAllowsHigh:false` или `antiAir:false` → `OUT_OF_REACH` (кейс 21, [Ц12]).
2. **Бреющая = земля (D-137 «б», «в»).** Melee: `nap → ground` ok, `ground → nap` ok, `nap → nap` ok, `low → low` ok (одна высота); `nap → low` и `low → ground` → `OUT_OF_REACH` (кейс 17). Ranged: `ground → low` и `nap → low` → `ok` с `[{lowAltitude, −10}]` (кейс 18, D-137 «б» — и для бреющего атакующего); `low → ground`, `low → nap`, `low → low`, `ground → nap` → `ok` с `[]` (кейс 19 — по низкой «без штрафов», обратно по бреющей без модификатора).
3. **Обязательное движение и падение.** Летун-штурмовик («Алат») на низкой; план `[aim half, standardAttack half]` → `validateTurn` ok, но в журнале выполненных действий движения нет: `flightUpkeep({altitude:'low', turnActions:['aim','standardAttack']})` → `{fell:true, altitude:'ground', fallMeters:15, damage:true}` [Ц6]. Дальше по цепочке: `fallDamage({meters:15, roll:7, meterReductions:[{source:'catfall', value:3}]})` → `m = max(0, 15 − 3) = 12`, `raw = 7 + 12 = 19`, `damageType:'impact'`, `armour:0`, `zoneRoll:'random'` (кейс 31; «Мягкое падение» уменьшает только дистанцию для урона [Ц13]). Зона: `zoneForNumber(41)` → `body` (Таблица 8-3 без перестановки, A6/кейс 24; границы: 1 → `head`, 100 → `leftLeg`). Броня не защищает [Ц11]: `dealtDamage({raw:19, pen:0, armour:0, tb:3})` → `effectiveArmour 0`, `dealt = 19 − 3 = 16`; то же даёт и `resolveArmourHit` без элементов брони (`pieces: []`) — стык согласован (A5: исключена только броня, БВ вычитается). Запись: `resolveHitDamage({wounds:{max:10, damage:0, crit:0}, n:16, attack:{kind:'other', damageType:'impact', zone:'body'}})` → `splitDamage`: обычный `min(16, 10) = 10`, излишек 6 → `critIncrement` (kind `other`, без талантов) = 6 → итог `{max:10, damage:10, crit:6}`, `effect {tableId:'table-8-16', row:6}` (ударный, торс — Таблица 8-16, CRITICAL п. 2), `received` 16; гнев не проверяется (A7). Второго падения в том же ходу нет: `flightUpkeep({altitude:'ground', turnActions:['aim']})` → `{fell:false}` (кейс 30). Границы: `flightUpkeep({altitude:'low', turnActions:['disengage']})` → падение 15 м (кейс 14 — `disengage` не в `FLIGHT_MOVES`); `flightUpkeep({altitude:'nap', turnActions:[]})` → `{fell:true, fallMeters:0, damage:false}` (кейс 12).
4. **Левитационная катушка (A9).** Носитель на `ground` (катушка — не источник `flight`): `flightUpkeep({altitude:'ground', turnActions:['aim','standardAttack']})` → `{fell:false}` и `flightUpkeep({altitude:'ground', turnActions:['aim']})` → `{fell:false}` (кейс 34 — ни в одном варианте падения нет; продолжение/прекращение парения и срок — владелец имплантата). Его атаки по цели на низкой — как с земли: `altitudeAttack({ground, low, ranged})` → `[{lowAltitude, −10}]`; `{ground, low, melee}` → `OUT_OF_REACH` (кейс 35, D-137 «в»). Цепочка вызывающей стороны (кейс 35): херувим (размер 2) на 20 м, полоса `normal` → `circumstanceModifiers` даёт только `[{size, −20}]` (0 не записывается); внешние `[+10 (действие), −10 (высота), −20 (размер)]` → `testTarget(30, …)` = **10**. `{ground, high, ranged}` → `OUT_OF_REACH` (кейс 36).
5. **Высокая — падение по решению Мастера.** `flightLost({altitude:'high', highFallMeters:40})` → `{fell:true, altitude:'ground', fallMeters:40, damage:true}` [Ц6]. Урон: `fallDamage({meters:40, roll:10, meterReductions:[{source:'catfall', value:3}]})` → `m = 37`, `raw = 10 + 37 = 47` (к10 задан 10 — верх кости); `dealtDamage({raw:47, armour:0, pen:0, tb:3})` → `dealt` 44. Границы: `flightLost({altitude:'high'})` без `highFallMeters` → 25 м (по умолчанию); `highFallMeters:20` → `RangeError` (кейс 13, ровно 25 — минимум); `flightLost({altitude:'nap'})` → `{fell:true, fallMeters:0, damage:false}` (кейс 15); `fallDamage({meters:15, roll:1, …catfall 3})` → `raw = 1 + 12 = 13` (к10 = 1); `fallDamage({meters:0, roll:2, gmModifier:-5})` → `raw 0` (минимум, кейс 27); `fallDamage({meters:3, roll:0})` → `RangeError` (кейс 26).

## Исправления расчёта

Не было: при написании тестов ожидания не менялись, все пять сценариев сошлись с расчётом с первого запуска.

## Расхождения

- Расхождений нет: все промежуточные и итоговые результаты совпали с расчётом по карточке `OW-COMBAT-FLIGHT` и D-137.

## Стыки без описания

- **План хода → `altitudeChange`/`flightUpkeep`:** эффективные `id`/`type` действий (в том числе по гранту) из `validateTurn` в `altitudeChange` и журнал фактически выполненных `turnActions` в `flightUpkeep` передаёт владелец хода — `validateTurn` список выполненных не возвращает (Q-213 B2, п. 2 карточки).
- **Внешние модификаторы теста ДБ:** объединение `attackTestModifiers` (ACTIONS п. 4), `circumstanceModifiers` (CIRCUMSTANCES п. 4.1/4.2) и `modifiers` `altitudeAttack` (FLIGHT п. 4) в один список — работа вызывающей стороны конвейера атаки (стык Q-213 B1, кейс 28); каждый элемент один раз, сумма и предел ±60 — OW-CORE-DIFFICULTY (D-016).
- **`flightUpkeep`/`flightLost` → п. 5:** вызов в момент потери полёта (A2/A3), кости `roll`, `gmModifier` и `meterReductions` («Мягкое падение» — `{source:'catfall', value: БЛ}`) передаёт владелец состояния/таланта; `highFallMeters` — Master.
- **Падение → DAMAGE/CRITICAL:** `zoneRoll:'random'` → `zoneForNumber(к100)` — число к100 задаёт владелец/интерфейс; `armour:0, pen:0` → `dealtDamage` (или `resolveArmourHit` без элементов — пути согласованы); `kind: 'other'` для `resolveHitDamage` карточка не задаёт (падение — не атака, A7) — выбрано тестировщиком, гнев и таланты атаки не действуют.
- **Левитационная катушка (A9, Q-216 B2):** продолжение/прекращение парения, срок и поддержание — владелец имплантата; `flightUpkeep({altitude:'ground'})` даёт только `fell:false` и парение не проверяет.
- **Ранец «Алат»:** срок «Летуна» (1 минута) и тест Выносливости после использования — владелец имплантата (карточки нет).
- **Решения Master:** высота цели, момент потери полёта, разрешение зенитки (`gmAllowsHigh`), геометрия и дистанция атаки.

## Проверки

- `node --test tests/scenarios/flight-d137.test.mjs` — 5/5 (SCN-T-009-1…5).
- `npm ci --silent` — зависимости установлены (после синхронизации ветки `node_modules` отсутствовал).
- `npm run -s check` — lint-v14 OK, i18n OK (131 ключ), Карточек 53 (draft: 2, implemented: 51), Файлов кода/тестов просмотрено: 148, tables OK (31).
- `npm test` — 1034/1034, 0 падений.
