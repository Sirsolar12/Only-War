

## C-039 · открыта
- Тип: мелкие исправления по бэклогу
- Карточка: `rules-spec/08-combat/OW-COMBAT-FIRE.md` (и ещё: `CONDITIONS`, `QUALITY-INDIRECT`, `EVASION`, `MANOEUVRES`, `ACTIONS`, `CRITICAL`)
- Снимок: `75bda39b`
- Модуль: `system/module/data/fire.mjs`, `conditions.mjs`, `quality-indirect.mjs`, `evasion.mjs`, `manoeuvres.mjs`, `quality-onhit.mjs`; тесты — соответствующие `tests/rules/*.test.mjs` (`actions.test.mjs`, `critical.test.mjs` — только фикстуры/кейсы)
- Отчёт: `rules-spec/digests/2026-12-06-code-backlog-C-039.md`

### Задание
**Пакет мелких правок из `.agents/BACKLOG.md`** (пункты «в работе»). Поведение, не названное ниже, не менять. К каждому пункту — тест или поправка теста.
- **B-030** `fire.mjs`: `exposureDamage` — необязательный `ctx.burning` (состояние или `null`); непустое → `{ raw: 0, burnAP: 0, n: 0, burning: true }` (кейс 21g). JSDoc: `ignite` на провале при уже горящем — слияние без нового состояния (O3, поведение не меняется); `since` — необязательное поле (O4).
- **B-032** `fire.mjs`: `directionD10` паники принимает `0` = 10, как `scatterDirection` (лучше — через неё; кейс 21h); грани урона к10 — по-прежнему 1–10. `quality-indirect.mjs`: `gmPenalties` попадают в `testModifiers` только при ¬`seesTarget` (O1, карточка п. 3).
- **B-028** `conditions.mjs`: `startVacuum` — валидация `mode` до проверки `suitAir` (O5); JSDoc `breathHoldTick` — −10 усталости добавляет вызывающая сторона через `modifiers` (O3); тест: единицы `deathAt` фиксируются при запуске (O2, карточка п. 6, кейс 25d).
- **Q-188 O1** `quality-onhit.mjs` `applyOnHit`: убрать fallback `ctx.dealt ?? ctx.n` — без `dealt` у особенности с порогом «dealt ≥ 1» (`crippling`, `toxic`, `shocking`, `concussive`) — `RangeError`; JSDoc. Проверить сценарии `tests/scenarios/`.
- **B-025** `evasion.mjs`: дубликат `id` в `meleeWeapons` → `RangeError`; нецелая цель `evasionTest` → `RangeError`; JSDoc `defender.evasionBonus` — число.
- **B-026** `manoeuvres.mjs` `knockDownTargets`: валидировать обе стороны `external` до ветвления.
- **B-014** `tests/rules/manoeuvres.test.mjs`: тест «Финт» против беспомощной цели — заголовок `#7b`.
- **B-012** `tests/rules/actions.test.mjs` 53z1, пятый вариант: тяжёлое оружие H — тяжёлый стаббер (`–/–/8`, `full > 0`), чтобы `REQUIREMENT` имел одну причину.
- **B-018** `tests/rules/critical.test.mjs` (или `crit-rows.test.mjs`): кейс 20a — 8-10/9 при «Долге превыше рассудка», обе ветви.
- Записи «Код» карточек — дописать.
- **Решения:** D-013…D-129 — правила.

Отчёт пиши строго в указанный файл.

## C-038 · открыта
- Тип: исправления по решению
- Карточка: `rules-spec/08-combat/OW-COMBAT-CIRCUMSTANCES.md` (и ещё: `CRIT-EXPLOSIVE`, `QUALITY-INDIRECT`, `TWO-WEAPON`, `ACTIONS`, `CRIT-IMPACT`, `CONTACT`, `AMMO`)
- Снимок: `75bda39b`
- Ждёт: Q-191
- Модуль: `system/module/data/circumstances.mjs`, `system/module/data/crit-rows/explosive.mjs`, `system/module/data/quality-indirect.mjs`, `system/module/data/two-weapon.mjs`, `system/module/data/contact.mjs`, `system/module/data/ammo.mjs` (и `actions.mjs` — только если тест 53n2 покажет расхождение); тесты — соответствующие `tests/rules/*.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-d127-d129-C-038.md`

### Задание
**Код по решениям D-127 и D-129** (`.agents/DECISIONS.md`). К каждому пункту — тест по кейсу карточки.
- **«г»** `resolveOpposedVsHelpless`: полная ничья `dos` и `bonus` → `{ winner: 'a', outcome: 'win', dos: auto.dos }`; если автоуспех у обеих сторон (форма входа — по карточке п. 5) → `gmDecision`. Кейс 32d; старые тесты 32b (последний вариант → победа A) и 32c (второй вариант — обе с автоуспехом) — по карточке после Q-190 B1; JSDoc.
- **«д»** CIRCUMSTANCES: тень — `target.dim` (снимается `ignoreDim`), `target.obscured` — туман, дымка, дым; поправить JSDoc/подписи источников модификаторов (поведение флагов не меняется). Кейс 32e.
- **«в»** `crit-rows/explosive.mjs`, 8-12/10+: радиус волны — радиус `ammoBlast` строки 9, если детонация была; иначе свой 1к10. Форма выхода — по выбору исполнителя в рамках DSL (`radius` со ссылкой на радиус детонации), с JSDoc; кейсы 10, 10a.
- **«л»** `quality-indirect.mjs`: `suppressingFire` и `calledShot` по невидимой цели — штраф −10 (снимается `comradeAssist`), `actionType`/`grant` — `null` (тип и так полный), «Бомбардир» не уменьшает; прочие действия — `outsideScope` как сейчас; вход `action` п. 0 расширен (Q-190 B3). Кейс 13z («Аккатран Mk III»).
- **«м»** `two-weapon.mjs`: предмет пустой руки `{ id: 'unarmed:left'|'unarmed:right', mode: 'melee', unarmed: true, oneHanded: true, weaponClass: null, traits: { balanced: false } }` (форма — карточка п. 0 после Q-190 B4) принимается как оружие пары (вызывающая сторона подаёт его только при природном оружии / «Кулачном бойце»); `null` — по-прежнему `NOT_TWO_ITEMS`. Кейс 15a.
- **D-129 «а»** ACTIONS: тест 53n2 — серия «Вихря» с грантом `crit-8-17` (вставка между атаками серии — `WHIRLWIND`; после серии — ok). Если `validateTurn` уже даёт это — код не трогать, только тест. Вне своего хода — вне `validateTurn`, кода нет (запись в JSDoc гранта не обязательна).
- **D-129 «б»** `contact.mjs` `followMove` (и `autoFollow` через него): `p.moveId` (`id` действия передвижения персонажа) — **обязателен** (`RangeError`), `comrade.state` — обязателен при `moveId === 'run'` (`RangeError`; Q-190 B5); `moveId === 'run'` ∧ `state ∈ {wounded, heavilyWounded}` → `{ ok: false, code: 'COMRADE_WOUNDED' }` — после `NOT_IN_CONTACT`/`GM_CONTROLLED`, до бюджета. Существующие вызовы `followMove`/`autoFollow` в тестах — дополнить `moveId`. Импорт `orders.mjs` в `contact.mjs` недопустим (цикл) — набор состояний задать в `contact.mjs` или вынести общий предикат в модуль без зависимостей. Кейс 8a.
- **D-129 «в»** `ammo.mjs` `reload`: сигнал `jamFreeReload` при `type: 'extended'` меняет магазин (не `NOT_COMPLETED`). Кейс 27h; прочие проверки (`AMMO_TYPE`, `EMPTY`) — как раньше.
- Записи «Код» карточек — дописать.
- **Решения:** D-013…D-129 — правила.

Отчёт пиши строго в указанный файл.
