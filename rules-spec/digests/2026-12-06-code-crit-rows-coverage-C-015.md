# C-015: покрытие тестами непокрытых кейсов строк критов (аудит C-007)

**Вердикт**: все семь непокрытых кейсов покрыты — CRIT-ENERGY 3 и 16, CRIT-IMPACT 14b, CRIT-RENDING 4b, 4d, 7, 10 — и **все прошли на текущем коде с первого прогона** (ожидания дословно из таблиц карточек, ничего в коде править не пришлось — правки существующих модулей не делались). Кейсы распределились так: 6 проверяют выход построчной карточки (`critRowEffects` + `settleCritEffects` + `rollEffectDice` + сроки), 1 (14b) — параметры гранта на выходе строки; кейсы, чьё ожидание целиком у другой карточки, перечислены ниже. Три карточки → `implemented`: CRIT-ENERGY, CRIT-IMPACT, CRIT-RENDING (все их кейсы теперь покрыты). `npm test` 310/310, `npm run -s check` зелёный.

## Файлы
- `tests/rules/crit-rows.test.mjs` — 3 новых `test()` (кейсы 3+16 ENERGY; 4b+4d+7+10 RENDING; 14b IMPACT), +3 к прежним 12.
- `rules-spec/08-combat/OW-COMBAT-CRIT-ENERGY.md`, `OW-COMBAT-CRIT-IMPACT.md`, `OW-COMBAT-CRIT-RENDING.md` — `status: implemented`, записи «**Код** (фаза 4, C-015): …»; `code:` построчного модуля уточнён до `crit-rows/<тип>.mjs` (общий движок `crit-rows.mjs` не несёт `@rule` карточки — требование чекера для `implemented`).
- Код (`system/module/data/crit-rows.mjs`, `crit-rows/*.mjs`, `critical-effects.mjs`, `char-damage.mjs`) — **без изменений**: ожидания совпали.

## Покрытые кейсы
- **CRIT-ENERGY 3** (`table-8-7/7`): `limbBroken @leftArm untilMedical` + `stun r1` + 1к5 усталости (к10 3 → 2); «затем медпомощь — рука снова считается» — `isEffectActive` для экземпляра `untilMedical`: без `medicalReceived` действует, с ним — нет.
- **CRIT-ENERGY 16** (стык 8-10/4 → 8-10/5 от второго крита): два экземпляра `move half` (один `r2к10`, другой `untilMedical`) → `effectiveInstances` оставляет **одно** значение `half` (группа взаимоисключения п. 4 CRITICAL); `move noRunCharge untilMedical` — до медпомощи действует, после неё снят, а `half r2к10` снова действует (D-083 «в» — в группе действует последний активный, истёкший возвращает предыдущего).
- **CRIT-RENDING 4b** (`table-8-19/8`): ампутация правой руки **до теста при любом исходе** (D-094 «а») — провал T → `death`; успех T → `stun r1к10` + `bleeding`.
- **CRIT-RENDING 4d** (`table-8-19/10+`): к100 04 — шанс 5 % сработал; area-эффект `strayShot {radius: '2к10', who: 'randomInRadius', hits: 1}` — параметры цели по D-118 «б» (радиус = 2к10, в кейсе 7 м; цель — равновероятно один из персонажей в радиусе, союзник или враг; никого — попадания нет).
- **CRIT-RENDING 7** (`table-8-20/5`): `hazard {bloodPools, endOfCombat, passingThrough, Ag → провал: prone}` + `charDamage t 1к10` (1к10 = 3 → Вын 35 → 32 временно, `applyCharDamage`/`currentCharValue`) + `bleeding`; «после боя опасности нет» — `isEffectActive` с `combatOver: true` → false.
- **CRIT-RENDING 10** (`table-8-20/10+`): `death` (includesPrevious строки 9) + `hazard {gore, radius: 4, endOfCombat, moving, Ag → провал: prone}` — в 3 м идущий касается (радиус 4), в 5 м — нет.
- **CRIT-IMPACT 14b** (`table-8-17/10+` ×3): три применения с `applicationId` c1/c2/c3 → три отдельных гранта `extraAttack {id: 'standardAttack', type: 'half', rangedMode: 'single', sameWeapon, noMove, outsideBudget, outsideLimit, grantSource: 'crit-8-17'}`; `origin.applicationId` различны — каждый грант независим, цепочка не ограничена (D-094 «в»).

## Кейсы, чьё ожидание целиком у другой карточки (проверены на выходе этой карточки)
- **CRIT-RENDING 4d** — розыгрыш цели выстрела (бросок 2к10 = радиус 7, равновероятный выбор между союзником А и врагом Б, пустой пул → попадания нет) — владелец `area` (Мастер / карта), механика вне построчной карточки. Проверены параметры строки (`who: 'randomInRadius'`, `radius: '2к10'`, `hits: 1`), кодирующие этот протокол.
- **CRIT-RENDING 7 и 10** — срабатывание `hazard` на конкретном проходящем (Ag 40 против 30 → союзник сбит с ног; противник в 3 м идёт → сбит с ног / в 5 м — не касается) — владелец `hazard` (Мастер / карточка опасной зоны). Проверены параметры (`passingThrough`/`moving`, `radius`, ветка `Ag → провал: prone`, срок `endOfCombat` — «после боя опасности нет» через `isEffectActive`).
- **CRIT-IMPACT 14b** — «третья атака разрешена» — механизм грантов ACTIONS 53m (владелец OW-COMBAT-ACTIONS; уже покрыт в `tests/rules/actions.test.mjs`: «53m», «53m: c1, c2», поворот и дубликаты). Здесь проверен выход строки: каждое срабатывание 8-17/10+ — отдельный грант с уникальным `origin.applicationId` (= instance) и полным набором параметров, который 53m требует.

## Допущения
1. **Кости кейсов, где бросок не назван**: RENDING 4b успех — 1к10 оглушения = 4 (произвольный, кейс проверяет ветку, а не число раундов); ENERGY 3 — 1к5 усталости = к10 3 → 2; ENERGY 16 — 2к10 = 6 (4+2). Числа подставлены детерминированно через `dice`/`outcomes`-помощник, как в остальных кейсах файла.
2. **«Рука снова считается»** (ENERGY 3) проверена на контракте сроков (`isEffectActive` / `untilMedical` / `medicalReceived`) — фактическое применение медпомощи (навык «Медики») — карточка навыка/состояний.
3. **Экземпляры для `effectiveInstances`** (ENERGY 16) собраны из выходов строки с `appliedAt`/`targetId` фикстурными — форма экземпляра определена п. 4 CRITICAL (`isEffectActive`); порядок наложения — строка 4, затем строка 5 (по тексту кейса).
4. **Вын 32 «временно»** (RENDING 7) — через `applyCharDamage` (`damage`, не `permLoss`) — семантика «временного урона» из CRITICAL п. 8 / char-damage.

## Вопросы к карточке
Нет блокирующих.

## Результаты проверок
- `node --test tests/rules/crit-rows.test.mjs` — 15/15 pass (новые кейсы прошли с первого прогона; ожидания не подгонялись).
- `npm test` — 310/310 pass (было 307, +3).
- `npm run -s check` — зелёный целиком: eslint; i18n; rules (49 карточек: draft 10, verified 6, implemented 33); tables.
