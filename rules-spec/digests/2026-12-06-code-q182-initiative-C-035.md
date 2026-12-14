# C-035 — код: исправления по ревью Q-182 (`OW-COMBAT-INITIATIVE`, наблюдения)

## Вердикт
готово. К каждому наблюдению — тест. Дайджест ревью `2026-12-06-initiative-code-review1-d8e96637.md` в репозитории ещё не был опубликован — работа выполнена по заданию очереди (O1/O2/O3, косметика #16); формулировки совпадают с ним по тексту задания.

## Правки в `system/module/data/initiative.mjs`
- **O1 — неизменяемость входа** (`initiativeOrder`, `adjustInitiative`): `p.actors.map(assertActor)` возвращал те же ссылки — `me.init += delta` шефа менял исходный объект участника, а элементы `order` делили ссылки с входом (JSDoc `adjustInitiative` обещал «исходный не меняется»). Стало: `p.actors.map((a) => ({ ...assertActor(a) }))` в обеих функциях — вход не мутируется, `order` состоит из независимых копий (мутация выхода не бьёт по входу, два вызова — независимые копии). `addParticipant`/`gmReinitiative`/`roomBreach`/`riderAndMount` вход не мутируют и прежде; их поведение не менялось.
- **O3 — строгий `endOfRound`**: элемент `effects`, не являющийся объектом (`5`, `null`, строка), раньше молча оставался в списке (`isObj(e) && …`). Стало: `RangeError` «effects[i] должен быть объектом { expire?: string, … }» — как в остальном модуле (`assertActor`, `assertActor2`); объектная обработка (кейс 20) не изменилась. JSDoc `@throws` дополнен.
- **O2 — только JSDoc `surpriseRoundActors`**: уточнено — `surpriseBonusApplied: true` означает «раунд внезапности» и возвращается **безусловно** (сам вызов означает раунд внезапности, в т.ч. дополнительный после `gmReinitiative`); «обычный» раунд флага не имеет. Код функции не менялся.

## Тесты (`tests/rules/initiative.test.mjs`, 25/25)
- **+O1**: вход не меняется после `adjustInitiative` (−dos) и `initiativeOrder`; элементы `order` — копии (`assert.notEqual`); мутация `order[0].init` не меняет вход; два вызова — независимые копии. Ничья перебрасывается двумя различными значениями `rng` из [0, 1).
- **+O3**: `5` и `null` в `effects` → `RangeError`; объектная пара `expire: 'endOfRound'`/`'startOfRound'` — как раньше (кейс 20).
- **Косметика #16**: убраны повторный вызов `surpriseRoundActors` с тем же входом и тривиальный ассерт `normal.acts.includes("Б") === false` (уже покрыт `deepEqual` выше); смысловые проверки сохранены.

## Файлы
- `system/module/data/initiative.mjs` — копии в `initiativeOrder`/`adjustInitiative`, строгий `endOfRound`, JSDoc (O1 `@returns`, O2, O3 `@throws`).
- `tests/rules/initiative.test.mjs` — +2 блока, косметика #16.
- `rules-spec/08-combat/OW-COMBAT-INITIATIVE.md` — запись «**Код, ревью Q-182** (C-035)».

## Не менялось
`rollInitiative`, `addParticipant`, `gmReinitiative`, `roomBreach`, `riderAndMount`, `tieOrder`, `effectiveSurprised` (ACTIONS), контракты `surpriseBonusApplied` в CIRCUMSTANCES; решения D-013…D-126 — правила, не код.

## Проверка
`node --test tests/rules/initiative.test.mjs` — 25/25. `npm run -s check`: lint-v14 OK; тесты **777/777** (после merge аналитика в начале хода; +2 моих блока); i18n OK (131); карточек 49 (verified 2, implemented 47); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-06. Снимок карточки `a6569c0b`.
