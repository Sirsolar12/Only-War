

## C-038 · открыта
- Тип: исправления по решению
- Карточка: `rules-spec/08-combat/OW-COMBAT-CIRCUMSTANCES.md` (и ещё: `CRIT-EXPLOSIVE`, `QUALITY-INDIRECT`, `TWO-WEAPON`, `ACTIONS`, `CRIT-IMPACT`, `CONTACT`, `AMMO`, `ORDERS`)
- Снимок: `36f81971`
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
- **ORDERS кейс 21a** (Q-191): тест замены задачи — код C-037 уже так работает, только тест (`tests/rules/orders.test.mjs`); если расходится — сообщить в отчёте, код не менять.
- Записи «Код» карточек — дописать.
- **Решения:** D-013…D-129 — правила.

Отчёт пиши строго в указанный файл.
