# Код: OW-COMBAT-QUALITY-AREA (C-018)

- **Задача**: реализовать карточку целиком по «Порядку для исполнителя»: общее для атак по площади (п. 0: порядок «попадания → JAMS → маршрут товарища», бросок урона на каждое взрывное попадание, одна замена ступенями на атаку D-032, безуронное попадание), «Взрыв (X)», «Распыляющее», «Дымовое», «Электромагнитное», «Разброс», подрывной заряд. Входы от ещё не реализованных карточек (ONHIT, INDIRECT, ORDERS) — входы вызывающей стороны. Открытые ❓ карточки — в «Не реализовано».
- **Вердикт**: `готово`. `status: implemented`, `code: [system/module/data/quality-area.mjs]`, `tests: [tests/rules/quality-area.test.mjs]`.

## Список файлов

- `system/module/data/quality-area.mjs` — модуль (21 экспорт с `@rule`).
- `tests/rules/quality-area.test.mjs` — 50 тестов по кейсам 1–37.
- `rules-spec/08-combat/OW-COMBAT-QUALITY-AREA.md` — `status`/`code`/`tests`, запись «**Код** (фаза 4, C-018)».
- `rules-spec/digests/2026-12-06-code-quality-area-C-018.md` — этот отчёт.

## Экспорты

`blastRating`, `blastTargets`, `areaDamageBase`, `areaHitDamage`, `blastDetonation`, `scatterMissPoint`, `ogrynBlast`, `sprayHits`, `resolveSprayDamage`, `areaEvasion`, `sprayOrigin`, `smokeCloud`, `smokeExpiry`, `smokeBlocks`, `haywireRollLevel`, `haywireField`, `haywireLevelAt`, `haywireEffects`, `scatterModifier`, `demolitionCharge`, `calledShotCheck`. Импорты: `rawDamage` (`damage.mjs`), `resolveJam`, `detonationRaw` (`jams.mjs`), `evasionTest` (`evasion.mjs`). Тесты дополнительно используют `resolveArmourHit` (`armour.mjs`: `hit.blast`/`inBlastCentre`/`ignoreCover`, маршрут товарища п. 0/7), `applyComradeHit`/`blastComrades` (`doubles-comrade.mjs`), `furyTriggered`/`furyCritRoll` (`righteous-fury.mjs`), `circumstanceModifiers`/`rangeBand` (`circumstances.mjs`) — стыки, названные карточкой.

## Соответствие кейсов тестам

Все 37 строк таблицы: 1, 2, 2a, 3, 3a, 3b, 3c, 4, 5, 6, 7, 7a, 7b, 7c, 7d, 7e, 8, 9, 10, 11, 12, 13, 14, 15, 15a, 15b, 15c, 15d, 16, 17, 18, 18a, 18b, 19, 19a, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37 — 50 тестов `tests/rules/quality-area.test.mjs`, ожидания дословно из таблицы. Кейсы 4/9/10/11/20 проверяют, в том числе, констаты входов (поле сработало, две базы, зона `body`, облако даёт `obscured`) поверх проверяемых вычислений.

## Допущения

- **ONHIT (п. 4, D-112 «а»)**: расчёт кости приказа (`orderDie`) — вход от вызывающей стороны (`{raw}` — натуральная к10); значение в урон `ceil(raw/2)`, пул `orderBonus`, `faces` — натуральная к10 (согласовано с примером 28g карточки ONHIT и кейсом 15b).
- **INDIRECT (п. 1)**: смещение при промахе — `scatterMissPoint` возвращает `{direction, distance}`; геометрия новой точки (включая ориентацию «2» — от бросающего, D-119) — вызывающая сторона; смещение «Навесного» — та же карточка, здесь не реализовано.
- **ORDERS**: условия кости приказа (горит до попадания, приказ на цели) и передача `sprayOriginMax`/`weatherRounds` — входы вызывающей стороны.
- **«Взрыв (X)»**: `blastRating({x, maxMode})` принимает готовый `x` профиля; карточка режима передаёт итог.
- **grants**: в `resolveSprayDamage` — объект (форма JAMS для `resolveJam`); гранты площади в форме массива (`circumstances.mjs`) конвертирует вызывающая сторона.
- **Жаломёт/огнемёт «ББ 2»** — бронебойность (pen 2) профиля; проверено арифметикой кейсов 7e/13/15b (`6 − (4 − 2) − 3 = 1`).
- `areaEvasion` принимает готовый `target` теста уклонения (назначение — `OW-COMBAT-EVASION` п. 2); `constrained` — авто-провал (EVASION п. 1.7).
- Пустой `fields` в `haywireLevelAt` → `null` (поля нет).

## Вопросы к карточке

- Нет. Пробелы карточки закрыты решениями D-100/D-104/D-114 «б»/D-116/D-119 и ревью Q-106/Q-115/Q-128.

## Не реализовано (открытые ❓ карточки)

- ❓ **Правила спецэффектов для товарищей** (п. 0, ревью Q-128): безуронные эффекты (ослепление фотонной и т. п.) задетому товарищу передаются владельцу эффекта — карточки боеприпасов/ONHIT; правил для товарищей книга не даёт (❓ Мастеру) — в модуле только констата `noDamage`.
- ❓ **«Плечом к плечу» и «Мастер рукопашной»** к этой карточке не относятся (в «Пробелах» её нет) — вне объёма.
- Прочие ❓ текста карточки отсутствуют; входы ONHIT/INDIRECT/ORDERS перечислены в «Допущениях».

## Проверки

- `node --test tests/rules/quality-area.test.mjs`: первый прогон 35/50 → после сверки контрактов (`resolveArmourHit` требует `hit.penCover`; `furyTriggered` — объекты `{face, furyEligible}`; `furyCritRoll` — к5 и возвращает число; `faces` кости приказа — натуральная к10; погрешности моих тестовых входов) — **50/50**.
- `npm ci --silent`; `npm test`: **509/509** (было 459 + 50 новых).
- `npm run -s check`: OK (115 файлов, линтер без ошибок; таблицы OK (31)).

## Проверка чистоты перед коммитом

```
git fetch -q origin refs/heads/arena/921d72fd-only-war && git diff --name-status FETCH_HEAD HEAD
```
Вывод (только файлы задачи):
```
M	rules-spec/08-combat/OW-COMBAT-QUALITY-AREA.md
A	rules-spec/digests/2026-12-06-code-quality-area-C-018.md
A	system/module/data/quality-area.mjs
A	tests/rules/quality-area.test.mjs
```
