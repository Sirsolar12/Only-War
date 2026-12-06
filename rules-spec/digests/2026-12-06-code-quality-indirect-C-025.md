# C-025 — код: `OW-COMBAT-QUALITY-INDIRECT` («Навесное (X)»)

## Вердикт
готово. Карточка (`verified`, ревью Q-130 PASS) реализована целиком по «Формализации» пп. 0–5 и всем тест-кейсам (1–15, 1a, 7a, 7b, 10a, 10b, 13a): модуль `quality-indirect.mjs` (7 экспортов), 23 тест-блока. Осечки — через `resolveJam` (JAMS), взрыв в точке — через `blastTargets`/`areaDamageBase`/`resolveArmourHit` (AREA/ARMOUR).

## Файлы
- `system/module/data/quality-indirect.mjs` — новый модуль.
- `tests/rules/quality-indirect.test.mjs` — новый, 23 блока.
- `rules-spec/08-combat/OW-COMBAT-QUALITY-INDIRECT.md` — `status: implemented`, `code:`/`tests:`, запись «**Код** (фаза 4, C-025)», строка журнала.

## Реализация (по пунктам карточки)
- **П. 0** — `indirectRating({ profile: { id, indirect } })`: число ≥ 1 → X; `true` без числа → запасное по D-113 («Сотрясатель»/«Василиск» → 5, «Аккатран» → 2) или 1 (D-103 «а»); `false`/`null`/нет → `null` — особенность снята ([Ц9], кейс 14: «Василиск» без особенности — обычная стрельба, модуль не применяется). Вход `hitList[] = { hitId, aimPoint }` — список **итоговых** попаданий с точкой каждого (Q-108): элементы валидируются (`aimPoint` обязателен). `shotsFired` и `jam` — входы (AMMO / JAMS, ещё/уже с кодом); `jam` — весь выход `resolveJam` (`{ jammed, forcedMiss, dud, detonation, destroyed }`, не один флаг — Q-108).
- **П. 1** — `indirectAttack({ action, seesTarget, knownLocation, comradeAssist, bombardier, targeter, gmPenalties })`: ¬`knownLocation` → `{ ok: false, code: 'NO_TARGET_LOCATION' }` [Ц2]; выход `testModifiers` (собственный, рядом с ACTIONS п. 4; сумма и ±60 — один раз, D-016): `indirect` −10 при ¬`seesTarget` и без `comradeAssist` [Ц2][Ц5], `targeter` +20 [Ц7], `gmPenalties` — отдельные элементы (Q-117, кейсы 1a/11); тип — `full` грантом `typeOverride` `{ kind, source: 'indirect', id, type }` для ACTIONS, «Бомбардир» — `half` [Ц8]; видимая цель — обычный тип без штрафа (смещение всё равно действует, D-103 «б», кейс 6). Действия вне `INDIRECT_ACTIONS` (standardAttack/semiAuto/fullAuto) → `{ outsideScope: true }` — штраф и полное не применяются, видимость — карточка действия (❓ п. 1 остаётся в «Пробелах»).
- **П. 5** — `SCATTER_DIAGRAM` + `scatterDirection(roll)`: 8 секторов (1 ↖ 315°, 2 ↑ 0°, 3 ↗ 45°, 4 ← 270°, 5 → 90°, 6–7 ↙ 225°, 8 ↓ 180°, 9–10 ↘ 135°), «0» = 10; совпадает с `directionD10` паники `fire.mjs` (fire передаёт грань как есть — совместимость проверена, D-119).
- **П. 2** — `shiftHits({ hitList, bsBonus, rolls, bombardierRolls, chosen })`: по каждому попаданию к10 → `{ kind: 'hit', hitId, from: aimPoint, direction, angle, distance: max(0, к10 − bsBonus) }` [Ц3]; 0 — в саму цель; «Бомбардир» — пара бросков: без `chosen` → `{ options: […2], pending: true }`, с `chosen: 0|1` → резолв целиком одного броска [Ц8].
- **П. 3** — `missImpacts({ indirect, misses, primaryAim, comradeAssist, directionRolls, distanceRolls, … })`: `{ kind: 'miss', from: primaryAim, direction, distance }`; расстояние — сумма X граней (к10; с `comradeAssist` к5 — грани 1–5 валидируются) [Ц4][Ц5]; «Бомбардир» — бандлы `{ directionRoll: [d1, d2], distanceRolls: [грани1, грани2] }` с тем же выбором [Ц8] (кейс 12: выбран второй — 4 м в направлении 8).
- **П. 2–3 вместе** — `scatterImpacts({ jam, shotsFired, hitList, primaryAim, indirect, bsBonus, …rolls })`: осечка (`jam.jammed === true` или `jam.dud != null` — Q-108) → `{ jammed: true, misses: 0, impacts: [] }` — точек падения нет, расход полная стоимость (D-101 «г»), физический исход — только JAMS; иначе попадания (п. 2) + `misses = max(0, shotsFired − hitList.length)` и промахи (п. 3) — «Спаренное» сверх режима не даёт отрицательных промахов.
- **П. 4** — контракт центра с AREA соблюдён в тесте 13a: расстояния в `blastTargets` — до **фактической** точки падения; A (основная цель, отнесённая смещением на 2 м) — `inBlastCentre: false` (ОБ 5 = флак 4 + 1 вне центра, ББ 3 → 12 − 2 − 3 = 7), B в точке — `true` (12 − 1 − 3 = 8).

## Интеграции, проверенные тестами
- **JAMS (кейс 10/10a/10b)**: `resolveJam` для `explosive: 'launcher'` — очередь 94+: `dud 'dud'` (rng 0,4 → грань 5; снаряд потерян, `jammed: true`) / `dud 'barrel'` (rng 0,95 → грань 10; `detonation { centre: 'shooter', halve: true }`, `destroyed`, `jammed: false`, `forcedMiss: true`); в обоих случаях `scatterImpacts` → `impacts = []`; `detonationRaw` → 12 → 6 (вполсилы). Высшее качество («Бомбардир»-миномёт, 96) — `forcedMiss` без осечки → обычный промах 2к10 (10b).
- **AREA (13/13a)**: взрыв в смещённой точке; задетые в 5 м — торс; центр — по фактической точке.
- **fire.mjs**: `directionD10` паники — та же схема направлений (`scatterDirection` принимает ту же грань 1–10 / 0 = 10).
- **ACTIONS**: грант `typeOverride` соответствует `validateGrants` (`kind/source/id/type`); смещение попаданий очереди — `hitList` от BURST-HITS (кейс 9: второе попадание в B, смещается от своей точки).

## Формы выхода для владельцев (ещё без кода)
- **AMMO (C-024, открытая)**: `shotsFired` = `ammoSpent` режима (одиночный 1, очереди X / Y) — вход `scatterImpacts`; при осечке расход полная стоимость (D-101 «г») независимо от `impacts = []`.
- **QUALITY-USE (draft) / «Спаренное»**: доп. попадание п. 2 — ещё один элемент `hitList` (смещается от своей точки); чтобы `misses = 0` при доп. попадании сверх режима, `shotsFired` остаётся режимным, а `hitList.length` его перекрывает (`max(0, …)`).
- **ONHIT (draft)**: галлюцинация 3 — особые значения схемы («7» — себе под ноги, «0» — в воздух) — владелец; `scatterDirection` возвращает сектор, интерпретацию особых значений ONHIT делает сам.
- **ACTIONS/BURST-HITS/USE** формируют `hitList[]`; «Огонь на подавление»/«Прицельный выстрел» без видимости — `outsideScope`, решает их карточка (❓).

## Не реализовано (границы объёма карточки)
- Открытый ❓ п. 1 (подавление/прицельный без видимости) — остаётся в «Пробелах» карточки.
- Авиабомбы (воздушный бой), техника (фаза 12), приказы мастера-артиллериста, «Рассчитанный артобстрел» (SUPPRESSION + талант) — владельцы.
- Невесомость (вертикальная плоскость схемы) — карточка среды.

## Проверка
`node --test tests/rules/quality-indirect.test.mjs` — 23/23 (одна правка теста: в проверке к5 товарища пропущен `comradeAssist: true` — код верен). `npm run -s check`: lint-v14 OK; тесты **644/644** (619 + 23 моих + 2 от C-022 в merge аналитика); i18n OK (131); карточек 49 (draft 4, verified 2, implemented 43); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-06. Снимок карточки `71cfdeb`, задание — очередь C-025.
