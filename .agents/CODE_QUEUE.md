## C-041 · открыта
- Тип: код по правкам карточек
- Карточка: `rules-spec/08-combat/OW-COMBAT-ACTIONS.md` (и ещё: `ORDERS`, `DOUBLES-COMRADE`, `CONTACT`, `CIRCUMSTANCES`, `CRITICAL`, `UNARMED-GRAPPLE`)
- Снимок: `7b765b2e`
- Ждёт: Q-203
- Модуль: `system/module/data/actions.mjs`, `orders.mjs`, `doubles-comrade.mjs`, `contact.mjs`, `circumstances.mjs`, `critical.mjs`, `unarmed-grapple.mjs` (имена файлов — по факту); тесты — соответствующие `tests/rules/*.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-07-code-backlog-group1-C-041.md`

### Задание
**Код по D-132** (бэклог B-024, B-041, B-043, B-049, B-050, B-052, B-053, B-054, B-056; `git diff 70e9e4bf 7b765b2e -- rules-spec/08-combat/`). Поведение, не названное ниже, не менять. К каждому пункту — тест по кейсу карточки.
- **actions.mjs `validateTurn`:** вход `compulsion`, поле действия `compelled`, код `COMPULSION` (п. 12: строки 3/4/0/6, «первым», `inCover`, неприменимость при `actionCaps`/внезапности, `RangeError`; 72–74); `actionCaps` `cap: 'all'` — включая свободные и `outsideBudget` (75).
- **actions.mjs `canReact`:** реакция «Спасителя» — существующий путь гранта `extraAction` (76 — тест без нового кода, если проходит); поле гранта `ownTurn` (bool, только `type: 'reaction'`) снимает `OWN_TURN`, требования `lastAttack { attackId, mode: 'ranged', success }`, `actionsSinceAttack = 0` → `REQUIREMENT`, обычное право (77).
- **orders.mjs:** `kind: 'acquired'` + `tier` (`simple`/`veteran`; ветеранский — только `type: 'veteran'`; временным и сервиторам — как не-обычные; лимиты специальности и D-114 «а» не применяются); `playDead` — без контакта, полное действие, `playingDead: true`; новый приказ снимает `playingDead` до прочих проверок (30); «Тактическое отступление» — `kind: 'general'`, выход по успеху теста (форма — на выбор, описать в JSDoc: грант отдающему, список имеющих право, долг `oneHalf`) (31).
- **doubles-comrade.mjs:** `playingDead` — после случайного выбора: попадание товарищу только при 11, иначе персонажу; с `protected` — персонажу (25–26). **contact.mjs `followMove`:** `playingDead` → `COMRADE_PLAYING_DEAD` до проверки ранения (27).
- **circumstances.mjs `attackPermission`:** `attackBans[]` `{ source, until: 'turn'|'state' }` → `TARGET_DETERRED` первой проверкой (36).
- **critical.mjs `resolveHitDamage`:** `target.firstDamageGuard` (1а) и `target.tempWounds` (1б), выходы `firstDamageGuardUsed`, `tempWoundsLeft`; порядок 1а → 1б → `splitDamage` (44–45).
- **unarmed-grapple.mjs:** профиль `luminen` (`1к10+БСВ`, energy, «Шоковое», `unarmedRules: false`), `unarmedAttack` — без −20 при `ctx.luminen`; `damage` в захвате с `luminen` — без «Борца», усталость жертвы 1 (51–52). Тест Выносливости владельца — выход-признак (`ownerToughnessTest: true` или аналог в JSDoc).
- JSDoc; записи «Код» карточек.
- **Решения:** D-013…D-132 — правила.

Отчёт пиши строго в указанный файл.

