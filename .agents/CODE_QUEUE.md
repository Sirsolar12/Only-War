## C-041 · открыта
- Тип: код по правкам карточек
- Карточка: `rules-spec/08-combat/OW-COMBAT-ACTIONS.md` (и ещё: `ORDERS`, `DOUBLES-COMRADE`, `CONTACT`, `CIRCUMSTANCES`, `CRITICAL`, `UNARMED-GRAPPLE`, `QUALITY-ONHIT`, `CRIT-IMPACT`, `SUPPRESSION`)
- Снимок: `ae919a16`
- Модуль: `system/module/data/actions.mjs`, `orders.mjs`, `doubles-comrade.mjs`, `contact.mjs`, `circumstances.mjs`, `critical.mjs`, `unarmed-grapple.mjs`, `quality-onhit.mjs` (имена файлов — по факту); тесты — соответствующие `tests/rules/*.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-07-code-backlog-group1-C-041.md`

### Задание
**Код по D-132…D-135** (бэклог B-024, B-041, B-043, B-049, B-050, B-052, B-053, B-054, B-056; `git diff 70e9e4bf ae919a16 -- rules-spec/08-combat/` — карточки после ревью Q-203–Q-206). **Где пункт ниже расходится с карточкой — права карточка на снимке.** Поведение, не названное ниже, не менять. К каждому пункту — тест по кейсу карточки.
- **actions.mjs `validateTurn`:** вход `compulsion`, поле действия `compelled`, код `COMPULSION` (п. 12: строки 3/4/0/6, «первым», `inCover`, неприменимость при `actionCaps`/внезапности, `RangeError`; 72–74); `actionCaps` `cap: 'all'` — включая свободные и `outsideBudget` (75).
- **actions.mjs `canReact`:** реакция «Спасителя» — существующий путь гранта `extraAction` (76 — тест без нового кода, если проходит); поле гранта `ownTurn` (bool, только `type: 'reaction'`) снимает `OWN_TURN`, требования `lastAttack { attackId, mode: 'ranged', success }`, `actionsSinceAttack = 0` → `REQUIREMENT`, обычное право (77).
- **orders.mjs:** `kind: 'acquired'` + `tier` (`simple`/`veteran`; ветеранский — только `type: 'veteran'`; временным и сервиторам — как не-обычные; лимиты специальности и D-114 «а» не применяются); `playDead` — без контакта, полное действие, `playingDead: true`; новый приказ снимает `playingDead` до прочих проверок (30); «Тактическое отступление» — `kind: 'general'`, выход по успеху теста (форма — на выбор, описать в JSDoc: грант отдающему, список имеющих право, долг `oneHalf`) (31).
- **doubles-comrade.mjs:** `playingDead` — после случайного выбора: попадание товарищу только при 11, иначе персонажу; с `protected` — персонажу (25–26). **contact.mjs `followMove`:** `playingDead` → `COMRADE_PLAYING_DEAD` до проверки ранения (27).
- **circumstances.mjs `attackPermission`:** `attackBans[]` `{ source, until: 'turn'|'state' }` → `TARGET_DETERRED` первой проверкой (36).
- **critical.mjs `resolveHitDamage`:** `target.firstDamageGuard` (1а) и `target.tempWounds` (1б), выходы `firstDamageGuardUsed`, `tempWoundsLeft`; порядок 1а → 1б → `splitDamage` (44–45).
- **unarmed-grapple.mjs:** профиль `luminen` (`1к10+БСВ`, energy, «Шоковое», `unarmedRules: false`), `unarmedAttack` — без −20 при `ctx.luminen`; `damage` в захвате с `luminen` — без «Борца», усталость жертвы 1 (51–52). Тест Выносливости владельца — выход-признак (`ownerToughnessTest: true` или аналог в JSDoc).
- **Поправки D-133 (поверх пунктов выше):**
  - `validateTurn` п. 12: `compulsion = { row, held?, inCover? }` (описательные поля выхода QUALITY-ONHIT не читать); режим действия (`ranged`/`melee`/`byMode` + `mode`); строка 3 — `full` + `attack`, `id` ∉ {overwatch, stun, grapple}, режим по `held`; строка 0 — `id` ∉ {overwatch, stun, grapple, knockDown, suppressingFire}, режим по `held` (`ranged` — любой); строки 4/6 — подтип `move` без `attack` (4 — `full`); «Невозможность» — по всем `actionCaps` сразу; новые `RangeError` (`held`, `mode`); кейсы 72–73 (исправлены), 78–80.
  - `cap: 'all'` — также `sustain` ≠ null → `CAPPED`; перечень допустимых `cap` + `all`; новый экспорт `canActOutOfTurn({ actionCaps })` (81); `canReact` вне своего хода для `ownTurn`-гранта, несовпадение `attackId` (82).
  - `orders.mjs`: вход `canHear` для `playDead` (`CANNOT_HEAR`, `RangeError`); притворство снимается только принятым приказом, выход `playingDeadEnded: true`; п. 1.7 — получатель вне хода через `canActOutOfTurn` (32, 34; кейс 33 — данные владельца, тест — по входам `attackPermission`).
  - `quality-onhit.mjs`: вход `firstDamageGuardUsed`, `received = max(0, dealt − медаль)` — порог пп. 2, 3, 7 (QUALITY-ONHIT 32–33); `critical.mjs` — кейс 46 (связка выхода 1а с порогом).
  - `unarmed-grapple.mjs`: `damage` с `luminen` — **с** прибавкой «Борца» `+ winnerDos` (52 пересчитан: `raw` 10, `dealt` 3).
  - CRIT-IMPACT 8-17 вне хода и выстрел контроля сектора — проверка `canActOutOfTurn` там, где такой путь есть в коде (иначе — экспорт + запись в отчёте).
  - Кейсы CIRCUMSTANCES 37, DOUBLES-COMRADE 27 — тесты.
- **Поправки D-134 (поверх D-133):**
  - `validateTurn` п. 12: поля приёмов (`grapple`, `takedown`, `replaceAttack`, `whirlwind`) у обязательной атаки строк 3/0 → `COMPULSION`; строки 4/6 — только перемещающие `id` (`move`, `run`, `disengage`, `tacticalAdvance`; строка 6 + `jump`); вход `prone` (строка 6 — `standUp` первым, следующее не-свободное — перемещающее; строка 4 — `standUp` первым); «Невозможность» — перебор кандидатов (каталог + `state.grants`) через проверку п. 2a хода из одного действия; `CAPPED` раньше `COMPULSION`; кейсы 72, 74, 80 (фикстуры), 83–87.
  - `canActOutOfTurn` — использовать в путях вне хода, где они есть в коде: доп. атака 8-17 (грант сгорает), выстрел контроля сектора (`suppression.mjs` или где он живёт; контроль не снимается), `delayedHalf` (право сохраняется); CRIT-IMPACT 14d, SUPPRESSION 28.
  - `critical.mjs`: выход `received` (`n` после 1 и 1а, до 1б); `quality-onhit.mjs`: вход `received` (обязателен при `crippling`/`toxic`/`shocking`, иначе `RangeError`) вместо `dealt`-порога и флага медали; кейсы CRITICAL 46, QUALITY-ONHIT 32–34. **Это меняет прежнее поведение** (гнев 1 при непробитии теперь даёт тест «Шокового») — обновить существующие тесты осознанно, по D-134 «в».
- **Поправки D-135:** строка 6 — `prone` + `inCover` → требования нет; после `standUp` перемещение обязательно только при существовании кандидата `[standUp, кандидат]` (пп. 2, 2a, гранты); `compelled` при неактивном требовании не проверяется; флаги приёмов — только `true`/заданный `replaceAttack`; `received` QUALITY-ONHIT обязателен только при `hit`; кейсы ACTIONS 86 (полные гранты), 88–90, QUALITY-ONHIT 35, SUPPRESSION 28 (хронология).
- **Q-206 (фикстуры):** ACTIONS кейсы 89 (элемент `only` с `cap`), 91–92 (флаги приёмов `false`, `replaceAttack: false` → `RangeError`, элемент без `cap` → `RangeError`; проверка остатка — именно этот подъём хода с его типом/грантом); QUALITY-ONHIT 6, 10, 21 — явный `received`.
- JSDoc; записи «Код» карточек.
- **Решения:** D-013…D-135 — правила.

Отчёт пиши строго в указанный файл.

