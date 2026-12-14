# C-021 — код: исправления по Q-167 (`OW-COMBAT-QUALITY-AREA`)

## Вердикт
готово. Блокер B1 ревью Q-167 (`rules-spec/digests/2026-12-06-quality-area-code-review1-56419242.md`) устранён, наблюдение O1 унифицировано; к каждому пункту — тест, ловящий прежнюю ошибку. Остальной код не менялся.

## Файлы
- `system/module/data/quality-area.mjs` — правки только в `resolveSprayDamage` (+ импорт `resolveRolledTest`, тест Ловкости в `sprayHits`).
- `tests/rules/quality-area.test.mjs` — +2 тест-блока (#Q167-B1, #Q167-O1); остальные 50 не тронуты.
- `rules-spec/08-combat/OW-COMBAT-QUALITY-AREA.md` — запись «**Код** (фаза 4, C-018)» дополнена.

## Правка B1 — замена ступенями (D-032) в пути «Распыляющего»
`resolveSprayDamage` принимал `dos`, но не `replaceIndex`/`alreadyReplaced` — правило замены п. 0 («один бросок урона … на распыление», «замена — одна на атаку: на общую кость или к5 одного задетого») было недостижимо через owning-функцию.
Стало:
- `replaceIndex < baseDice.length` — замена общей кости: передаётся в `areaDamageBase` **каждого** задетого → действует на всех; грани для гнева не меняются (D-031);
- `replaceIndex = baseDice.length` — слот к5 приказа: заменяется к5 **одного** задетого — только его `raw`; при нескольких костях приказа без `replaceHitId` — `RangeError` (неоднозначно), с `replaceHitId` — названный задетый (без его кости приказа — `RangeError`); `replaceHitId` с общей костью или без `replaceIndex` — `RangeError`; грань к10 приказа в `faces` сохраняется (D-112 «а»), пул `orderBonus` → `dos` без «Примитивного» (DAMAGE шаг 1, кейс 18o);
- `alreadyReplaced` — передаётся в `areaDamageBase` прозрачно → вторая замена за атаку — `RangeError` (D-032);
- порядок п. 0 / 2.3–2.4 сохранён: `sprayDice` — натуральные грани **до** замены → `resolveJam` → (осечка `noDamage` — raws null, замена неприменима) → raws с заменой.
Тест #Q167-B1: общая кость — A и B оба 9 (6 → 5 + flat 4), грани [6]; к5 приказа одного — A 15 / B 10 (без замены); две кости приказа — RangeError, с `replaceHitId: "B"` — только B (15 vs A 13); `replaceIndex: 2` — вне костей; `alreadyReplaced` — RangeError; осечка (9 живая) — raws null.

## Правка O1 — тест Ловкости распыления через `resolveRolledTest`
`sprayHits` сравнивал `roll > ag` напрямую — при цели 0 грань 01 трактовалась как попадание (провал теста), что противоречит D-014 (01 — автоуспех). Стало `resolveRolledTest(roll, ag).success` — как `areaEvasion`/`evasionTest` той же карточки. На входах с целью 1–99 поведение не меняется.
Тест #Q167-O1: `roll 1, ag 0` → не задет (прежде — попадание); `roll 100, ag 100` → задет; 35/36 при цели 35 — как раньше.

## Не менялось
- `areaDamageBase` (механика замены — её контракт, ревью P1 подтвердило), порядок `sprayDice` → `resolveJam`, осечки, геометрия, дым, электромагнитное, «Разброс», подрывной заряд.
- Наблюдения O2 (одинаковость `ammo` в `blastDetonation`/`detonationRaw` — контракт вызывающего) и O3 (к5 приказа при замене — `dos` без деления, DAMAGE/Q-155) — не дефекты, задачей не назначены.

## Проверка
`npm run -s check`: lint-v14 OK; тесты **588/588** (586 + 2 новых блока; QUALITY-AREA 52); i18n OK (131); карточек 49 (draft 6, verified 2, implemented 41); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-06. Снимок карточки `bc068015`, ревью `56419242`.
