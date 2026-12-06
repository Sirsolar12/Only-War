# Очередь задач исполнителя (код по проверенным карточкам)

Решение пользователя **D-124**: роли разделены. Аналитик пишет карточки и **не пишет код**. Код пишет исполнитель, это отдельная сессия. Ревью кода проводит третья сессия через `.agents/REVIEW_QUEUE.md` (задачи с типом «ревью кода»).

- **Ведёт файл аналитик** (ветка `arena/921d72fd-only-war`). Исполнитель этот файл **не меняет**.
- Инструмент тот же, что у ревью, с ключом `--code`: `tools/review/queue.mjs --code next | claim C-NNN | status`.
- Задача с полем «Ждёт: C-NNN» не выдаётся, пока перечисленные задачи открыты. Параллельные исполнители берут разные задачи.

## Порядок для исполнителя

1. **Синхронизируй свою ветку с веткой аналитика и найди свободную задачу** (из корня репозитория). Это обязательный шаг **перед каждой задачей**, даже в той же сессии: аналитик между задачами переносит чужой код и правит карточки. Работа на старой базе — главная причина отказов при переносе (с 2026-12-06).
   ```bash
   git fetch -q origin refs/heads/arena/921d72fd-only-war
   git show FETCH_HEAD:tools/review/queue.mjs > /tmp/ow-queue.mjs && node /tmp/ow-queue.mjs --code status
   ```
   - **Все твои прошлые задачи `закрыта`** (аналитик их забрал) — сделай ветку копией ветки аналитика:
     ```bash
     git reset --hard FETCH_HEAD && git push --force-with-lease origin HEAD
     ```
   - **Есть твоя задача, которая ещё `открыта` с отчётом «ГОТОВ»** — `reset` не делай (аналитик её ещё не забрал). Слей ветку аналитика с перевесом его версии: `git merge --no-edit -X theirs --allow-unrelated-histories FETCH_HEAD`.
   - **Проверка (обязательно):** `git diff --name-status FETCH_HEAD HEAD` — пусто после `reset`; после `merge` — только файлы твоих незабранных задач. Любой другой файл верни: `git checkout FETCH_HEAD -- <файл>` (удалённый у тебя — тоже). **Никогда** не разрешай конфликт в пользу своей версии (`--ours`) в чужом файле.
   - Затем `node /tmp/ow-queue.mjs --code next`. Если свободных задач нет, сообщи пользователю и закончи.
   - **Добавляй в коммит только файлы задачи по именам** (`git add <модуль> <тесты> <карточка> <отчёт>`), не `git add -A` / `git add .`. PDF и прочие файлы в корне не коммить.
2. **Сразу возьми задачу:** `node /tmp/ow-queue.mjs --code claim C-NNN` (скрипт запушит заглушку отчёта в твою ветку).
3. **Прочитай всё, что нужно для задачи:**
   - карточку целиком: «Формализация», «Тест-кейсы», «Пробелы и решения», «Ловушки памяти»;
   - решения `.agents/DECISIONS.md`, на которые она ссылается;
   - соседние уже реализованные модули, чьи выходы карточка принимает на вход (`system/module/data/*.mjs`);
   - `.agents/RULES_VERIFICATION.md` §3 (роль «Исполнитель») и `.agents/TESTING.md`.
4. **Сначала тесты** — `tests/rules/<модуль>.test.mjs`:
   - каждый кейс карточки, ожидания **дословно из таблицы карточки**;
   - в имени `test()` указаны ID карточки и номера кейсов;
   - фикстуры по соглашению карточки.
5. **Потом код** — `system/module/data/<модуль>.mjs`:
   - чистые функции без Foundry, вход не мутировать;
   - на каждом экспорте JSDoc с `@rule <ID>` (или `@internal`) и `@see` на заметку хранилища;
   - таблицы только импортом из `system/module/data/tables`;
   - ошибки данных — `RangeError`; ошибки правил — так, как велит карточка (коды, `ok:false` и т. п.).
6. **Логики, которой нет в карточке, не добавляй.** Если карточка неоднозначна, неполна или противоречит себе либо решению D-NNN:
   - не угадывай;
   - реализуй остальное;
   - опиши проблему в разделе отчёта «Вопросы к карточке» (пункт карточки, пример входа, варианты).
   Допущения, без которых код не написать (форма входа или выхода, имя поля, которых карточка не задаёт), перечисли в отчёте в разделе «Допущения».
7. **В карточке можно менять только:**
   - `status: implemented`, `code: […]`, `tests: […]`;
   - короткую запись «**Код** (фаза N): …» в конце файла: экспорты, допущения, что не реализовано.
   **Сценарии `tests/scenarios/` (D-126) не трогай.** Исключение — задача «исправления по T-NNN»: сними пометку `todo` только с тестов, названных в задаче, ожидания внутри не меняй; если тест и после исправления не проходит, опиши это в отчёте.
   Формализацию, кейсы, цитаты, другие карточки, `DECISIONS`, `HANDOFFS`, `DATA_MODEL`, очереди и чужие модули **не трогай**. Если без правки существующего модуля не обойтись, опиши её в отчёте, но не делай (исключение — задача прямо это поручает).
8. **Проверки:** `npm ci --silent` (если нет `node_modules`), `npm run -s check`, `npm test` — всё зелёное. В отчёте укажи фактические результаты.
9. **Отчёт.** Перезапиши файл отчёта (путь в задаче) без строки-метки. Отчёт содержит:
   - вердикт: `готово` / `готово, есть вопросы` / `частично`;
   - список файлов;
   - экспорты;
   - соответствие кейсов тестам;
   - разделы «Допущения», «Вопросы к карточке», «Не реализовано»;
   - результаты проверок.
   Перед коммитом: снова `git fetch -q origin refs/heads/arena/921d72fd-only-war` и `git diff --name-status FETCH_HEAD HEAD` — в списке только файлы задачи (если появились чужие изменения аналитика — повтори синхронизацию шага 1 через `merge -X theirs`). Закоммить код, тесты, правку карточки и отчёт в **свою** ветку и запушь.
10. **Пользователю ответь коротко:** задача, вердикт, SHA коммита, ветка.

**Задача «исправления по Q-NNN»** (после ревью кода): исправь только замечания из указанного отчёта, добавь тесты, которые их ловят, а в отчёте пройди по каждому замечанию.

## Порядок для аналитика

- `node tools/review/queue.mjs --code status` показывает, в каких ветках лежат готовые отчёты.
- **Забрать результат.** `git fetch origin refs/heads/<ветка>`, затем `git checkout FETCH_HEAD -- <код> <тесты> <отчёт>`. Поля карточки (`status`, `code`, `tests`, запись «Код») перенести вручную, потому что карточка могла измениться.
- После этого `npm run -s check` и `npm test`, коммит «C-NNN: код из <ветка>@<sha>». Закрыть задачу, «Итог» — в задаче.
- Сразу поставить задачу «ревью кода» в `REVIEW_QUEUE.md`: снимок — коммит импорта, поле «Исполнитель: <ветка>@<sha>».
- Вопросы к карточке разбирать как замечания к карточке: правка, при необходимости повторное ревью карточки или `ask_user`, затем новая задача C.
- Замечания ревью кода уходят исполнителю новой задачей C «исправления по Q-NNN». **Аналитик код не правит.**

---

## C-001 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-EVASION.md`
- Снимок: `2f11e4a`
- Модуль: `system/module/data/evasion.mjs`, тесты `tests/rules/evasion.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-evasion-C-001.md`
- Итог: импортировано из `arena/ed34ac10-only-war@365f645` в `d86f5b0`; вопросов к карточке нет; ревью кода — Q-144.

### Задание
Реализовать карточку `OW-COMBAT-EVASION` целиком (все пункты «Формализации», все 61 кейс) по «Порядку для исполнителя».
- Внезапность защищающегося на входе — выход `effectiveSurprised` из `actions.mjs` (передаётся как `defender.surprised`).
- Права реакций считает `canReact` (`actions.mjs`); EVASION их не дублирует.

## C-002 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-JAMS.md`
- Снимок: `2f11e4a`
- Модуль: `system/module/data/jams.mjs`, тесты `tests/rules/jams.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-jams-C-002.md`
- Итог: импортировано из `arena/ed34ac10-only-war@d51d778`; вопросов нет (❓ `unseize` — карточка ремонта); ревью кода — Q-147.

### Задание
Реализовать карточку `OW-COMBAT-JAMS` целиком (все пункты, все 106 кейсов) по «Порядку для исполнителя».
- `burst-hits.mjs` уже содержит `burstJammed` (только порог осечки очередей по BURST-HITS). JAMS — единственный владелец исхода осечки (`resolveJam`).
- Если для согласования нужна правка `burst-hits.mjs`, опиши её в отчёте, а не делай.

## C-003 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-DOUBLES-COMRADE.md`
- Снимок: `2f11e4a`
- Модуль: `system/module/data/doubles-comrade.mjs`, тесты `tests/rules/doubles-comrade.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-doubles-comrade-C-003.md`
- Итог: импортировано из `arena/ed34ac10-only-war@d51d778`; вопросов нет; ревью кода — Q-148.

### Задание
Реализовать карточку `OW-COMBAT-DOUBLES-COMRADE` целиком (все 26 кейсов) по «Порядку для исполнителя».

## C-004 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-SUPPRESSION.md`
- Снимок: `2f11e4a`
- Ждёт: C-002
- Модуль: `system/module/data/suppression.mjs`, тесты `tests/rules/suppression.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-suppression-C-004.md`
- Итог: импортировано из `arena/b2e1a170-only-war@a69fe2c` в `1fe6af4`; вопросов нет; ревью кода — Q-149.

### Задание
Реализовать карточку `OW-COMBAT-SUPPRESSION` целиком (все 47 кейсов) по «Порядку для исполнителя».
- Ограничения хода выдаются как `actionCaps` для `validateTurn` (`actions.mjs`, п. 2a).
- Осечки — через `jams.mjs` (задача C-002): бери его версию из ветки аналитика после импорта.

## C-005 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-BURST-HITS.md`
- Снимок: `d86f5b0`
- Модуль: `system/module/data/burst-hits.mjs`, `system/module/data/actions.mjs`; тесты в `tests/rules/burst-hits.test.mjs`, `tests/rules/actions.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q143-burst-stun-C-005.md`
- Итог: импортировано из `arena/b2e1a170-only-war@a69fe2c`; повторное ревью — Q-150.

### Задание
**Исправления по Q-143** (отчёт `rules-spec/digests/2026-12-06-actions-burst-code-review1-9da250d.md`), блокеры B1, B2, B5 и одно замечание. Только эти пункты; к каждому — тест, который ловит прежнюю ошибку.
- **B1** `burstHits`: исход теста — через общий разрешитель (`resolveRolledTest`, `dice/auto.mjs`: 01 — успех с 1 СУ, 100 — провал, D-014) **или** вход с уже разрешённым `{ success, dos }`; приоритет осечки сохраняется. Тесты: 01 при цели 0 → успех, 1 попадание, без осечки; 100 → осечка.
- **B2** `actionHits('stun', …)` — ровно одно попадание при успехе независимо от `hitMultiplier` (MANOEUVRES п. 4.3, D-069, кейс 33 MANOEUVRES).
- **B5** `burstZones`: `rng()` не конечное или вне [0, 1) → `RangeError`; `first` — только собственный ключ таблицы зон (`Object.hasOwn`), иначе `RangeError`. Тесты: `NaN`, границы 0 / 0.5 / 1, `first: 'toString'`.
- Замечание: `validateTurn` при `ok: false` не выдаёт эффектов хода (`evasionBonus`, `allOut`, `defensiveStance`) — как уже сделано для `delayedHalf`; тест отказа.

## C-006 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-ACTIONS.md`
- Снимок: `d86f5b0`
- Ждёт: Q-145, C-005
- Модуль: `system/module/data/actions.mjs`, тесты `tests/rules/actions.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q143-aim-parry-C-006.md`
- Итог: импортировано из `arena/b2e1a170-only-war@497157d` в `475f56f`; повторное ревью — Q-156.

### Задание
**Исправления по Q-143**, блокеры B3 и B4, по контрактам, которые аналитик дописал в ACTIONS (D-125 «в»).
- **B3** `aimAfter`: пара п. 3a — одно событие `{ kind: 'action', attack: true, pair: true }` (п. 4.2 «Протокол»). Кейс 53z переписать **исполняемо**: событие пары → `aimApplied` 10 → `attackTestModifiers` обеих атак → цели 45 и 45 (модификаторы пары — по TWO-WEAPON п. 3 в тесте как входы) → прицел сброшен; контроль сектора с `pairItem` — тоже одно событие.
- **B4** подтип `evasion` по умению: `dodge` → `move`, `parry` → `melee`, без умения → `RangeError` (кейс 53z2). Форму (каталог с вариантами или функция) выбери сам и опиши в отчёте; все потребители каталога в `actions.mjs` — учесть.
- Поле карточки «Код» — дописать, что изменено.

## C-007 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-CRITICAL.md`
- Снимок: `d712006`
- Ждёт: Q-146
- Модуль: `system/module/data/critical-effects.mjs`, `system/module/data/crit-rows.mjs` (и вызовы в `critical.mjs`); тесты `tests/rules/critical*.test.mjs`, `tests/rules/crit-rows*.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q140-crit-effects-C-007.md`
- Итог: импортировано из `arena/ed34ac10-only-war@5c83b24`; CRITICAL и CRIT-EXPLOSIVE → `implemented`; непокрытые кейсы ENERGY 3, 16, IMPACT 14b, RENDING 4b, 4d, 7, 10 → C-015; повторное ревью — Q-151.

### Задание
**Исправления по Q-140 и происхождение по Q-141** — по CRITICAL п. 4 «Происхождение», п. 5 (D-125 «б», «в»), кейсы 41–43.
- `settleCritEffects(effects, decide, apply)`: `apply` обязателен (функция), иначе `RangeError`; существующие вызовы в тестах и модулях привести к новому контракту (кейс 42 — обе ветки).
- `critTestPenalties(instances, char, ctx?)`: `allExceptT`, ключи через `+`, `all`, `limbTests` по `ctx.limb`; неизвестный `scope` — `RangeError` (кейс 41, с пределом ±60 там, где суммируешь).
- `critRowEffects({ …, applicationId })`: обязательный непустой `applicationId` → `origin = { tableId, row, applicationId }` во всех эффектах, вложенных и отложенных (`limbLossProcedure`, `recurringChance`); кейсы 43, 43a. Применение — один вызов `critRowEffects` (крит и праведный гнев одного попадания — разные `applicationId`, ревью Q-145). Все вызовы `critRowEffects` в коде и тестах — передать `applicationId`.
- Недублирование `bleeding` (CONDITIONS п. 4.1) **не** реализуй: карточка CONDITIONS — `draft`.
- Статусы: у CRITICAL и CRIT-ENERGY/EXPLOSIVE/IMPACT/RENDING код уже есть, но статус `verified`. Сверь кейсы этих карточек с тестами. Если покрыто всё — поставь `implemented` (поля `code`/`tests` уже заполнены) с записью «Код». Если нет — перечисли в отчёте непокрытые кейсы и пункты, статус не меняй.

## C-008 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-ARMOUR.md`
- Снимок: `d86f5b0`
- Ждёт: Q-145
- Модуль: `system/module/data/armour.mjs`, тесты `tests/rules/armour.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q141-armour-corrosion-C-008.md`
- Итог: импортировано из `arena/ed34ac10-only-war@5c83b24`; повторное ревью — Q-151.

### Задание
**Исправления по Q-141 (ARMOUR п. 5) и заметки Q-142.**
- Выбор ветки коррозии при варпе — по новому п. 5 (D-125 «а»): источники ОБ зоны (доспехи, щиты и имплантаты по покрытию п. 3, `natural`/`machine`/`synthskin`), порядок A → участвующий источник → B → только исключённые → нет → ничего → B. Кейсы 69l, 69m; 69b, 69i–69k остаются зелёными.
- Q-142 №1: автономный `coverAt` без `hit.penCover` → `RangeError` (как в `resolveArmourHit`, D-054, кейс 68d).
- Q-142 №2: тест неизменяемости входа `resolveArmourHit` (снимок `pieces`/`cover` до и после коррозийного попадания с износом).

## C-009 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-MANOEUVRES.md`
- Снимок: `1ce5b7a`
- Модуль: `system/module/data/manoeuvres.mjs`, тесты `tests/rules/manoeuvres.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-manoeuvres-C-009.md`
- Итог: импортировано из `arena/ed34ac10-only-war@f0eea7c` (без PDF из корня); ревью кода — Q-154.

### Задание
Реализовать карточку `OW-COMBAT-MANOEUVRES` целиком (все пункты «Формализации», все кейсы) по «Порядку для исполнителя». Маршрутизация приёмов в ходе уже есть в `validateTurn` (`actions.mjs`); здесь — исходы приёмов. «Оглушение» — ровно одно попадание (п. 4.3, D-069).

## C-010 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-UNARMED-GRAPPLE.md`
- Снимок: `1ce5b7a`
- Ждёт: C-009
- Модуль: `system/module/data/unarmed-grapple.mjs`, тесты `tests/rules/unarmed-grapple.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-unarmed-grapple-C-010.md`
- Итог: импортирован вариант `arena/b2e1a170-only-war@52e4dc5` в `62e02cb`; второй вариант из `arena/ed34ac10-only-war` (устаревшая база, допущение о `sides: 5`) не принят; ревью кода — Q-157.

### Задание
Реализовать карточку `OW-COMBAT-UNARMED-GRAPPLE` целиком по «Порядку для исполнителя». Исходы приёмов — из `manoeuvres.mjs` (C-009), состязательные тесты — `dice/opposed.mjs`.

## C-011 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-QUALITY-DAMAGE.md`
- Снимок: `1ce5b7a`
- Ждёт: C-007
- Модуль: `system/module/data/quality-damage.mjs`, тесты `tests/rules/quality-damage.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-quality-damage-C-011.md`
- Итог: импортировано из `arena/b2e1a170-only-war@497157d`; ревью кода — Q-155.

### Задание
Реализовать карточку `OW-COMBAT-QUALITY-DAMAGE` целиком по «Порядку для исполнителя». Стыки — `damage.mjs`, `righteous-fury.mjs`, `critical*.mjs` (после C-007 — с обязательными `apply` и `applicationId`).

## C-012 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-TWO-WEAPON.md`
- Снимок: `1ce5b7a`
- Ждёт: C-004, C-006
- Модуль: `system/module/data/two-weapon.mjs`, тесты `tests/rules/two-weapon.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-two-weapon-C-012.md`
- Итог: импортировано из `arena/b2e1a170-only-war@52e4dc5`; ревью кода — Q-158.

### Задание
Реализовать карточку `OW-COMBAT-TWO-WEAPON` целиком по «Порядку для исполнителя». Пара в ходе и прицел пары — `actions.mjs` (п. 3a, протокол `aimAfter` после C-006). Модификаторы условий боя (CIRCUMSTANCES) — вход от вызывающей стороны: эта карточка их не считает.

## C-013 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-CIRCUMSTANCES.md`
- Снимок: `1ce5b7a`
- Ждёт: C-010, C-012
- Модуль: `system/module/data/circumstances.mjs`, тесты `tests/rules/circumstances.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-circumstances-C-013.md`
- Итог: `arena/ed34ac10-only-war@0f40250` (старая база; взяты только файлы задачи). 48 тестов, карточка `implemented`. Ревью кода — Q-163.

### Задание
Реализовать карточку `OW-COMBAT-CIRCUMSTANCES` целиком по «Порядку для исполнителя». Бонус внезапности — вход `surpriseBonusApplied` (п. 4.2, ACTIONS п. 4.6). Открытые ❓ карточки («Плечом к плечу», Полутьма, Тень) не реализуй: перечисли в «Не реализовано».

## C-014 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-JAMS.md`
- Снимок: `1fe6af4`
- Ждёт: Q-153
- Модуль: `system/module/data/jams.mjs`, тесты `tests/rules/jams.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q147-jams-C-014.md`
- Итог: `arena/ed34ac10-only-war@cd4800e` (взяты только файлы задачи). Кейсы 73, 74, 74a. Повторное ревью кода — Q-164.

### Задание
**Исправления по Q-147** (отчёт `rules-spec/digests/2026-12-06-jams-code-review1-1ce5b7a.md`, раздел 6), по уточнённой карточке JAMS:
- п. 1: для оружия ББ (`weapon.melee: true`; `resolveJam` с `kind: 'melee'` передаёт признак сам) шаги качества 1–3 пропускаются — кейс 73;
- п. 4: метод `order` требует `sameSquad` (bool, обязателен; `false` → `REQUIREMENT`; отсутствует → `RangeError`) — кейс 74;
- п. 4 (уточнено по Q-152): `comradeDistance` — до владельца оружия, `comradeHears` — товарищ слышит отдающего приказ; кейс 74a;
- опечатка в тексте ошибки `sprayJamFaces` («чёрный прометий»).
- **Внимание:** перед работой обязательно слей ветку аналитика (шаг 1 порядка). Без этого в карточке не будет кейса 74a, а в коде — модулей C-004…C-012.
Запись «Код» карточки — дописать.

## C-015 · закрыта
- Тип: тесты по карточкам
- Карточка: `rules-spec/08-combat/OW-COMBAT-CRIT-ENERGY.md`
- Снимок: `1fe6af4`
- Модуль: `tests/rules/crit-rows.test.mjs` (и при необходимости `system/module/data/crit-rows/*.mjs`)
- Отчёт: `rules-spec/digests/2026-12-06-code-crit-rows-coverage-C-015.md`
- Итог: импортировано из `arena/ed34ac10-only-war@f0eea7c`; CRIT-ENERGY/IMPACT/RENDING → `implemented`; ревью — Q-156.

### Задание
**Покрыть тестами непокрытые кейсы строк критов** (аудит C-007): CRIT-ENERGY 3, 16; CRIT-IMPACT 14b; CRIT-RENDING 4b, 4d, 7, 10. Ожидания — дословно из таблиц карточек.
- Если кейс проходит на текущем коде — после покрытия всех кейсов карточки поставь ей `implemented` с записью «Код».
- Если код не даёт ожидаемого — **не** меняй ожидание: исправь код только в пределах формализации карточки или, если формализации недостаточно, опиши в «Вопросах к карточке».
- Кейсы, чьё ожидание целиком лежит у другой карточки (опасная зона / «лужа крови» — владелец `area`/`hazard`; доп. атака — ACTIONS), проверяй на выходе этой карточки (эффект строки с параметрами), а не на чужом механизме. Перечисли такие кейсы в отчёте.

## C-016 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-MANOEUVRES.md`
- Снимок: `62e02cb`
- Модуль: `system/module/data/manoeuvres.mjs`, тесты `tests/rules/manoeuvres.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q154-manoeuvres-C-016.md`
- Итог: `arena/b2e1a170-only-war@855f2cf`. B1, B2 исправлены, +2 теста. Повторное ревью кода — Q-165.

### Задание
**Исправления по Q-154** (отчёт `rules-spec/digests/2026-12-06-manoeuvres-code-review1-475f56f.md`). К каждому пункту — тест, который ловит прежнюю ошибку.
- **B1** `knockDownTargets`: `external.attacker` / `external.defender` — целые **любого знака** (усталость −10 и т. п., п. 0). Тест: `attackerStrength 40, via 'half', external.attacker −10` → цель 30; то же для защитника.
- **B2** `knockDownTargets`: сумма модификаторов каждой стороны — через `testTarget` / `sumModifiers` с пределом ±60 (D-016, п. 0), как в `stunAttack`. Тест: `40, via 'charge', aimBonus 20, external.attacker 40` → цель 100.
- Запись «Код» карточки — дописать.

## C-017 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-UNARMED-GRAPPLE.md`
- Снимок: `5711117`
- Модуль: `system/module/data/unarmed-grapple.mjs`, тесты `tests/rules/unarmed-grapple.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q157-unarmed-grapple-C-017.md`
- Итог: `arena/b2e1a170-only-war@b8dc30c`. B1 и O2 исправлены, кейсы 21d–21f. Повторное ревью кода — Q-169.

### Задание
**Исправления по Q-157** (отчёт `rules-spec/digests/2026-12-06-unarmed-grapple-code-review1-62e02cb.md`), по уточнённой карточке (п. 4.4, кейсы 21d–21f). К каждому пункту — тест.
- **B1** `controllerAction` с `vsComrade: true`: исход теста — `resolveVsComrade`, дальше по виду действия: `damage` → `comradeHit` (как сейчас); `throw` → `victimProneByThrow: true` (и +10 +10 к следующим тестам контролирующего, кейс 21d); `push` → `pushMeters = min(1 + winnerDos, halfMove)` (21e); `lift` → `bothStand`, `victimProneByThrow: false` (21f). Попадания по товарищу у `throw`/`push`/`lift` нет.
- O2: уточни в записи «Код» формулировку допущения 6 (размерный бонус в ветви товарища применяется, если передан `other.size`).
- Запись «Код» карточки — дописать; строку «Код отстаёт до задачи исполнителя (C-017)» не трогай.

## C-018 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-QUALITY-AREA.md`
- Снимок: `5711117`
- Модуль: `system/module/data/quality-area.mjs`, тесты `tests/rules/quality-area.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-quality-area-C-018.md`
- Итог: `arena/ed34ac10-only-war@22ccb31` — ветка чистая (новый шаг 1 соблюдён). 50 тестов, карточка `implemented`. Ревью кода — Q-167.

### Задание
Реализовать карточку `OW-COMBAT-QUALITY-AREA` целиком по «Порядку для исполнителя»: общее для атак по площади (п. 0: порядок «попадания → JAMS → маршрут товарища», бросок урона на каждое взрывное попадание, одна замена ступенями на атаку D-032, безуронное попадание), «Взрыв (X)», «Распыляющее», «Дымовое», «Электромагнитное», «Разброс», подрывной заряд. Стыки — реализованные `armour.mjs` (`blast`, `inBlastCentre`, `ignoreCover`), `evasion.mjs`, `jams.mjs` (`sprayDice`, `noDamage`, `detonationRaw`), `damage.mjs`, `quality-damage.mjs`, `doubles-comrade.mjs`, `circumstances.mjs`. Входы от ещё не реализованных карточек (ONHIT, INDIRECT, ORDERS) — входы вызывающей стороны, перечисли в «Допущениях». Открытые ❓ карточки — в «Не реализовано».

## C-019 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-CONDITIONS.md`
- Снимок: `5711117`
- Модуль: `system/module/data/conditions.mjs`, тесты `tests/rules/conditions.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-conditions-C-019.md`
- Итог: `arena/b2e1a170-only-war@8d2b13c`. 45 тест-блоков, карточка `implemented`. Ревью кода — Q-168.

### Задание
Реализовать карточку `OW-COMBAT-CONDITIONS` целиком по «Порядку для исполнителя»: кровотечение (п. 1, в т. ч. недублирование по `origin.applicationId` — п. 4.1, D-125 «б»: крит и гнев одного попадания — два применения), слепота и глухота, бесполезная конечность и риск потери, ампутация (хирургическая и прямая), падение, удушье, вакуум, сводка п. 8. Стыки — `critical.mjs` / `critical-effects.mjs` (`critRowEffects`, `applicationId`), `fatigue.mjs`, `armour.mjs`, `hit-location.mjs`, `circumstances.mjs`, `actions.mjs`, `wounds.mjs`. Огонь — карточка FIRE (ещё `draft`): нужное от неё — вход вызывающей стороны, перечисли в «Допущениях». Открытые ❓ (таймер смерти при удушье и др.) — в «Не реализовано».

## C-020 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-FIRE.md`
- Снимок: `56419242`
- Модуль: `system/module/data/fire.mjs`, тесты `tests/rules/fire.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-fire-C-020.md`
- Итог: `arena/b2e1a170-only-war@0c3b64b`. 29 блоков тестов, карточка `implemented`. Ревью кода — Q-171.

### Задание
Реализовать карточку `OW-COMBAT-FIRE` целиком по «Порядку для исполнителя»: горение (урон в начале хода, усталость, тест СВ и паника, тушение), пребывание в огне (D-120 «д»), защита `burnAP` (ARMOUR п. 5), иммунитет. Стыки — реализованные `armour.mjs`, `damage.mjs`, `wounds.mjs`, `critical.mjs`, `fatigue.mjs`, `actions.mjs`, `conditions.mjs`. Поджог `ignite` приходит от ONHIT (ещё `draft`) и критов — вход вызывающей стороны; направление паники — D-119 (вход). Открытые ❓ — в «Не реализовано».

## C-021 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-QUALITY-AREA.md`
- Снимок: `bc068015`
- Модуль: `system/module/data/quality-area.mjs`, тесты `tests/rules/quality-area.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q167-quality-area-C-021.md`
- Итог: `arena/b2e1a170-only-war@3cdc71d`. B1, O1 исправлены. Повторное ревью кода — Q-172.

### Задание
**Исправления по Q-167** (отчёт `rules-spec/digests/2026-12-06-quality-area-code-review1-56419242.md`). К каждому пункту — тест.
- **B1** `resolveSprayDamage`: принять `replaceIndex` / `dos` / `alreadyReplaced` и передать в `areaDamageBase` (D-032, п. 0): замена общей кости — для всех задетых; замена к5 приказа одного задетого — только его `raw`; вторая замена за атаку — `RangeError`. Порядок п. 0 / 2.3–2.4 (`sprayDice` — натуральные грани до замены, затем `resolveJam`) сохранить.
- **O1** `sprayHits`: тест Ловкости — через `resolveRolledTest` (01 — успех, 100 — провал, D-014), как `areaEvasion`.
- Запись «Код» карточки — дописать.

## C-022 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-CONDITIONS.md`
- Снимок: `bc068015`
- Модуль: `system/module/data/conditions.mjs`, тесты `tests/rules/conditions.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q168-conditions-C-022.md`
- Итог: `arena/ed34ac10-only-war@76181cf`. O1, O4 исправлены (47 блоков). Повторное ревью кода — Q-172.

### Задание
**Исправления по Q-168** (отчёт `rules-spec/digests/2026-12-06-conditions-code-review1-56419242.md`, O1, O4) по уточнённой карточке. К каждому пункту — тест.
- **O1** (п. 4, кейс 29h): потерянные части — `[{ part, side }]`; `side` обязателен для `hand`/`arm`/`foot`/`leg` (из зоны попадания), необязателен для `eye`; `mergeAmputations` поглощает меньшую часть только на той же стороне. Обнови вызовы и тесты, где список строк.
- **O4** (п. 5, кейс 19a): `fallDamage` — `gmMod` целое любого знака (`n = max(0, raw − tb)` уже страхует).
- Запись «Код» карточки — дописать; строку «Код отстаёт до задачи исполнителя (C-022)» не трогай.

## C-023 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-CONTACT.md`
- Снимок: `bc068015`
- Модуль: `system/module/data/contact.mjs`, тесты `tests/rules/contact.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-contact-C-023.md`
- Итог: `arena/b2e1a170-only-war@3cdc71d`. `contact.mjs`, 31 блок тестов, карточка `implemented`. Ревью кода — Q-173.

### Задание
Реализовать карточку `OW-COMBAT-CONTACT` (фаза 8, чистые правила) по «Формализации» пп. 0–5 и всем тест-кейсам: предикат `inContact` (п. 1: `range = max(5, …rangeMods)`, ≤ включительно, `solidBarrier`, без хранимого состояния, D-109 «б»); проверка требования контакта приказа (п. 2: `NOT_IN_CONTACT`, флаг `deliverOutOfContact` — только отдача); `followMove` (п. 3: условие на момент траты, частичное действие в бюджете товарища, конец ≤ 5 м иначе `FOLLOW_END_OUT_OF_RANGE`; сервитор `autoFollow` — п. 4); `gmControlled` → `GM_CONTROLLED` (п. 5, D-109 «в»). Стыки — `actions.mjs` (бюджет товарища, `followMove`), `doubles-comrade.mjs` (вход `comrades[].inContact`), `suppression.mjs`. Карточки приказов (ORDERS) и INDIRECT ещё без кода — форму выхода опиши в отчёте. Открытые ❓ и B-029 — в «Не реализовано».

## C-024 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-AMMO.md`
- Снимок: `71cfdeb`
- Модуль: `system/module/data/ammo.mjs`, тесты `tests/rules/ammo.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-ammo-C-024.md`
- Итог: `arena/ed34ac10-only-war@94a0287`. `ammo.mjs` (15 экспортов), 43 теста, карточка `implemented`. Вопросы к карточке → B-031. Ревью кода — Q-175.

### Задание
Реализовать карточку `OW-COMBAT-AMMO` (`verified`) целиком по «Формализации» и всем тест-кейсам: магазины и их классы, расход по режимам (`ammoSpent`), `NO_AMMO`, `AMMO_TYPE`, перезарядка (полная / частичная / длительная с сигналом `completed` по ACTIONS п. 2, подпункт 6), метательное оружие. Стыки — `actions.mjs`, `jams.mjs`, `burst-hits.mjs`, `penetration.mjs`, `quality-area.mjs`, `two-weapon.mjs`, `suppression.mjs`. QUALITY-USE (draft, без кода) — его входы бери как данные вызывающей стороны и опиши в отчёте. Выход должен годиться для AMMO-SPECIAL (поле магазина `special`, C-026) и INDIRECT (`shotsFired`, C-025).

## C-025 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-QUALITY-INDIRECT.md`
- Снимок: `71cfdeb`
- Модуль: `system/module/data/quality-indirect.mjs`, тесты `tests/rules/quality-indirect.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-quality-indirect-C-025.md`
- Итог: `arena/b2e1a170-only-war@7073bde`. `quality-indirect.mjs`, 23 блока тестов, карточка `implemented`. Ревью кода — Q-176.

### Задание
Реализовать карточку `OW-COMBAT-QUALITY-INDIRECT` (`verified`) целиком по «Формализации» и всем тест-кейсам: «Непрямое (X)», точки падения, осечка (`impacts = []`, ревью Q-108), схема направлений (D-119 «б»), корректировщик (`comradeAssist` требует `inContact` — `contact.mjs`, D-103 «в»). Стыки — `actions.mjs`, `burst-hits.mjs`, `quality-area.mjs` (`scatterMissPoint` и др.), `doubles-comrade.mjs`, `jams.mjs`, `evasion.mjs`. `shotsFired` — вход (от AMMO, C-024, ещё без кода); QUALITY-USE / ONHIT (draft) — входы вызывающей стороны, опиши в отчёте. Направление паники FIRE (`directionD10`) — тот же сектор, проверь совместимость с `fire.mjs`.

## C-026 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-AMMO-SPECIAL.md`
- Снимок: `15ea19a`
- Модуль: `system/module/data/ammo-special.mjs`, тесты `tests/rules/ammo-special.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-ammo-special-C-026.md`
- Итог: `arena/b2e1a170-only-war@2da7bbc`. `ammo-special.mjs` (13 экспортов), 27 блоков тестов, карточка `implemented`. Ревью кода — Q-178.

### Задание
Реализовать карточку `OW-COMBAT-AMMO-SPECIAL` (`verified`) целиком по «Формализации» и всем тест-кейсам: допустимость типа для оружия, один тип на магазин (`special`), изменения профиля (урон, тип, ББ — `penetration.mjs` `adds`/`floors`, особенности), «Дум-дум» → `hit.doubleAP: true` (ARMOUR п. 0, D-051, кейс 14a), трассеры, «Вспышка» (`magSize 1`). Стыки — `ammo.mjs` (C-024, уже в ветке аналитика; поле магазина `special`), `armour.mjs`, `damage.mjs`, `quality-damage.mjs`, `quality-area.mjs`, `fire.mjs`, `conditions.mjs`, `circumstances.mjs`, `jams.mjs`. ONHIT (draft) — выход особенностей опиши как данные для него.

## C-027 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-UNARMED-GRAPPLE.md`
- Снимок: `71cfdeb`
- Модуль: `system/module/data/unarmed-grapple.mjs`, тесты `tests/rules/unarmed-grapple.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q162-grapple-C-027.md`
- Итог: `arena/b2e1a170-only-war@7073bde`. Тест 21g, код не менялся. Ревью — Q-176 п. 2.

### Задание
**Только тест** по уточнению п. 4.4 (ревью Q-162, отчёт `rules-spec/digests/2026-12-06-q157-159-card-fix-review-5711117.md`): кейс 21g — `controllerAction({kind:'use', vsComrade:true, …})` → `{ result: 'use', attackModifier: 0 }` (без `resolveVsComrade` и без `comradeHit`; попадание считает стандартная атака). Если код уже так работает — код не менять, только тест и запись «Код» карточки.

## C-028 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-QUALITY-USE.md`
- Снимок: `15ea19a`
- Модуль: `system/module/data/quality-use.mjs`, тесты `tests/rules/quality-use.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-quality-use-C-028.md`
- Итог: `arena/ed34ac10-only-war@6a2d71e`. `quality-use.mjs`, 23 теста, карточка `implemented`. Вопрос о нейтральных `reliable`/`unreliable` — Q-179 п. 2.

### Задание
Реализовать карточку `OW-COMBAT-QUALITY-USE` (`verified`) целиком по «Формализации» и всем тест-кейсам. Ссылки: расход и окончание длительного действия — ACTIONS п. 2, подпункт 6; парирование и `meleeWeapons[].canWield` — EVASION пп. 0–1 (кейсы EVASION 26a, USE 10a); спаренное + распыление — только удвоение перезарядки (допущение карточки). Стыки — `actions.mjs`, `evasion.mjs`, `burst-hits.mjs`, `quality-damage.mjs`, `jams.mjs`, `quality-area.mjs`, `ammo.mjs` (перезарядка спаренного — проверь, что не дублируешь уже реализованное в `ammo.mjs`, а используешь его). Открытые ❓ — в «Не реализовано».

## C-029 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-CONDITIONS.md`
- Снимок: `bb38c24a`
- Модуль: `system/module/data/conditions.mjs`, тесты `tests/rules/conditions.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q170-conditions-C-029.md`
- Итог: Принято (`b2e1a170@8be3745`): `limbLossProcedure` → `amputation {part, side, surgical:true}`, `side` из `limb` (29c, 29i), экспорт `amputationSide`. Ревью кода — Q-184.

### Задание
**Исправления по Q-170** (отчёт `rules-spec/digests/2026-12-06-q161-q162-q168-card-fix-review-71cfdeb.md`, блокер CONDITIONS) по уточнённой карточке (п. 3, шаги 2–3; п. 4). К каждому пункту — тест.
- `limbLossProcedure`: выход `amputation { part, side, surgical: true }`, `side` — из `limb` эффекта (`right*` → `right`, `left*` → `left`), при немедленной и отложенной операции; кейс 29c (стороны) и 29i (обе ветви).
- Прямые ампутации строк крита (`amputation(part, limb)`): если где-то в `conditions.mjs` / `critical-effects.mjs` зона превращается в запись списка потерянных частей — `side` из зоны попадания; `origin.applicationId` и порядок кровотечения не менять.
- Запись «Код» карточки — дописать; строку «Код отстаёт до задачи исполнителя (C-029)» не трогай.

## C-030 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-AMMO.md`
- Снимок: `bb38c24a`
- Модуль: `system/module/data/ammo.mjs`, тесты `tests/rules/ammo.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q175-ammo-C-030.md`
- Итог: Принято (`b2e1a170@687791d`): B1 — грант при любом изменившем `n` шаге (флаг `changed`, М36 2→3→2 → `source:'accelerated'`); O2 — `[null]` → `RangeError`. Ревью кода — Q-181.

### Задание
**Исправления по Q-175** (отчёт `rules-spec/digests/2026-12-06-ammo-code-review1-15ea19a.md`). К каждому пункту — тест.
- **B1** `reloadHalf`: грант `typeOverride` выдаётся, если **хотя бы один шаг** 2–4 изменил `n` (в том числе при компенсации, итог равен профилю), а не только при `n !== n0`; `source` — шаг, изменивший `n` последним (D-117). Исправь ожидание мини-теста п. 3 (скомпенсированный пример — грант с `source`) и добавь пример ревьюера (лазган М36: уход +1, «Ускорение» −1 → грант `source: 'accelerated'`).
- **O2**: валидация `reloadAdjust` (каждая корректировка — объект со `step`) — **до** `map`/`filter`; `[null]` → `RangeError`, не `TypeError`.
- Запись «Код» карточки — дописать.

## C-031 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-INITIATIVE.md`
- Снимок: `bb38c24a`
- Модуль: `system/module/data/initiative.mjs`, тесты `tests/rules/initiative.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-initiative-C-031.md`
- Итог: Принято (`b2e1a170@577a150`): `initiative.mjs` (9 экспортов), 23 тест-блока; INITIATIVE → `implemented` (в записи «Код» исправлено «фаза 8» → «фаза 4»). Ревью кода — Q-182.

### Задание
Реализовать карточку `OW-COMBAT-INITIATIVE` (`verified`) целиком по «Формализации» и всем тест-кейсам (в т. ч. 15a, 16–16d): бросок инициативы (к10 + бонус Ловкости, модификаторы среды — к броску; ничья — по `agBInit`), порядок хода, группы NPC с общим броском, внезапность (`surprised`, `effectiveSurprised` — ACTIONS; +30 по захваченным — выход ACTIONS п. 4.6, в CIRCUMSTANCES — `surpriseBonusApplied`, D-080 «в»), `gmReinitiative` и дополнительный раунд внезапности (D-121), позднее вступление в бой. Стыки — `actions.mjs`, `circumstances.mjs`, `fate.mjs` (очко судьбы на инициативу), `characteristics.mjs`. Открытые ❓ — в «Не реализовано».

## C-032 · закрыта
- Тип: исправления по сценариям
- Карточка: `rules-spec/08-combat/OW-COMBAT-ARMOUR.md`
- Снимок: `d8e96637`
- Модуль: `system/module/data/armour.mjs`, тесты `tests/rules/armour.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-t001-armour-C-032.md`
- Итог: Принято (`b2e1a170@ed2b241`): маршрут `general` всегда с `cancelled`/`stoppedByCover` (`boolean`). Ревью кода — Q-184.

### Задание
**Исправления по T-001** (отчёт `rules-spec/digests/2026-12-06-scenarios-ranged-T-001.md`, стык) по ARMOUR п. 0, шаг 5. К каждому пункту — тест.
- `resolveArmourHit`, маршрут `general`: выход **всегда** содержит `cancelled: boolean` и `stoppedByCover: boolean` — отмена ямой `cancelled: true, stoppedByCover: false`; остановка укрытием `cancelled: false, stoppedByCover: true`; дошло до шагов 3–4 (и при `dealtTotal = 0`) — оба `false`. Маршруты `burning`/`comrade` не трогать.
- Проверь потребителей (`manoeuvres.mjs` — `arm.stoppedByCover === true` остаётся верным); `tests/scenarios/*` не правь (это файлы тестировщика).
- Запись «Код» карточки — дописать.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.

## C-033 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-AMMO-SPECIAL.md`
- Снимок: `30c8c8e1`
- Модуль: `system/module/data/ammo-special.mjs`, тесты `tests/rules/ammo-special.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q178-ammo-special-C-033.md`
- Итог: Принято (`b2e1a170@9cf8468`): `fits` по нормативной таблице п. 0 (узкие теги «Бури»/«Вспышек»), O1, O3 `manStopper`, кейсы 26a–26e. Ревью кода — Q-187.

### Задание
**Исправления по Q-178** (отчёт `rules-spec/digests/2026-12-06-ammo-special-code-review1-bb38c24a.md`) по уточнённой карточке. К каждому пункту — тест.
- **B1**: `fits` каталога — строго по нормативной таблице п. 0 (в т. ч. `handCrossbow`, `lowTechRanged`, `stub`, без `bolt` у взрывных стрел); кейсы 26a, 26b, 26c, 26d, 26e (дробовик «Потрошитель» без запрета, Q-183) (уточнение Q-180: «Буря» и «Вспышки» — узкие теги); кейс 26 (флотский пистолет `stub`+`autopistol`) — зелёный.
- **O1**: удалить неиспользуемый `weaponTraits` в `applyAmmoProfile`.
- **O3**: id бронебойных пуль `telescopic` → `manStopper` (все ссылки и тесты).
- Запись «Код» карточки — дописать.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.

## C-034 · закрыта
- Тип: исправления по сценариям
- Карточка: `rules-spec/08-combat/OW-COMBAT-UNARMED-GRAPPLE.md`
- Снимок: `a6569c0b`
- Модуль: `system/module/data/unarmed-grapple.mjs`, тесты `tests/rules/unarmed-grapple.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-t002-grapple-C-034.md`
- Итог: Принято (`b2e1a170@c59f5c8`): `external` сторон в `sideOf` (кейс 50a); `todo` у SCN-T-002-4 снят, сценарий зелёный (795 тестов, 0 todo). Ревью кода — Q-187.

### Задание
**Исправления по T-002** (отчёт `rules-spec/digests/2026-12-06-scenarios-melee-T-002.md`, расхождение №4) по п. 0 карточки. К каждому пункту — тест.
- Стороны тестов захвата (`controllerAction`, `victimAction` — `escape`/`reverse`/`slip`, сопротивление): вход `self.external` / `other.external` (целое, по умолчанию 0, `RangeError` на нецелое) входит в сумму модификаторов стороны до предела ±60 (D-016); JSDoc обновить. Кейс 50a.
- **Разрешено исключение из D-126:** в `tests/scenarios/melee.test.mjs` только снять `todo` у `SCN-T-002-4` (ожидания тестировщика не менять); тест должен пройти.
- Запись «Код» карточки — дописать.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.

## C-035 · закрыта
- Тип: исправления по ревью
- Карточка: `rules-spec/08-combat/OW-COMBAT-INITIATIVE.md`
- Снимок: `a6569c0b`
- Модуль: `system/module/data/initiative.mjs`, тесты `tests/rules/initiative.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-q182-initiative-C-035.md`
- Итог: Принято (`b2e1a170@ccce657`): O1 — копирование участников, вход не мутируется; O3 — `RangeError` на не-объект в `endOfRound`; O2 — JSDoc; косметика #16. Ревью кода — Q-186.

### Задание
**Исправления по Q-182** (отчёт `rules-spec/digests/2026-12-06-initiative-code-review1-d8e96637.md`, наблюдения). К каждому пункту — тест.
- **O1**: `adjustInitiative` и `initiativeOrder` не мутируют входные объекты участников (копировать перед изменением), как обещает JSDoc.
- **O3**: `endOfRound` — элемент `effects`, не являющийся объектом, → `RangeError`, как в остальном модуле.
- **O2**: только JSDoc `surpriseRoundActors` — `surpriseBonusApplied: true` означает «раунд внезапности» и выдаётся безусловно.
- Косметика теста #16: убрать повторный вызов и тривиальный ассерт.
- Запись «Код» карточки — дописать.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.

## C-036 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-QUALITY-ONHIT.md`
- Снимок: `30c8c8e1`
- Модуль: `system/module/data/quality-onhit.mjs`, тесты `tests/rules/quality-onhit.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-quality-onhit-C-036.md`
- Итог: Принято (`b2e1a170@51e178e`): `quality-onhit.mjs`, 44 теста (кейсы 1–31, 28j–28o); ONHIT → `implemented`. Ревью кода — Q-188.

### Задание
Реализовать карточку `OW-COMBAT-QUALITY-ONHIT` (`verified`) целиком по «Формализации» пп. 0–9 и всем тест-кейсам (в т. ч. 28j–28o).
- П. 0: вход на одно попадание; `hit = landed ∧ ¬cancelled ∧ ¬stoppedByCover` по выходу `resolveArmourHit` (ARMOUR п. 0, шаг 5 — флаги всегда `boolean`, C-032); безуронное прямое попадание — отмена ямой по зоне и `blast`/`spray` без `raw`; безуронный площадной «Взрыв» — без отмены (D-053).
- П. 1: порядок — урон и критический эффект записаны **до** тестов особенностей (усталость крита влияет на цель теста, кейс 28m).
- Пп. 2–9: «Калечащее», «Токсичное», «Огненное» (событие `ignite` → `fire.mjs`), «Галлюциногенное», «Оглушающее», «Шоковое», «Опутывающее», «Освященное» (признак для БВ и CRITICAL, не кость приказа).
- Стыки — только живыми импортами существующих модулей (`armour`, `damage`, `wounds`, `critical`, `fire`, `fatigue`, `conditions`, `circumstances`, `dice/*`); не дублировать их формулы.
- Запись «Код» карточки и `code:`/`tests:`/`status: implemented` — по процедуре.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.

## C-037 · закрыта
- Тип: код по карточке
- Карточка: `rules-spec/08-combat/OW-COMBAT-ORDERS.md`
- Снимок: `30c8c8e1`
- Модуль: `system/module/data/orders.mjs`, тесты `tests/rules/orders.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-orders-C-037.md`
- Итог: Принято (`b2e1a170@216affc`): `orders.mjs`, 41 тест (кейсы 1–29a) + `magIsTracer` в `ammo-special.mjs`; ORDERS → `implemented`. Все 49 карточек боя — `implemented`. Ревью кода — Q-189.

### Задание
Реализовать карточку `OW-COMBAT-ORDERS` (`verified`) целиком по «Формализации» пп. 0–7 и всем тест-кейсам.
- П. 1 `giveOrder`: требования `sameSquad` (C-014), контакт — через `contact.mjs` (C-023: `inContact`, `orderContact`, `MOVE_ORDER_IDS`), без собственной геометрии.
- П. 2 «Огонь!»: один выход `fireOrder = max(bonus) + tracer` (Q-170; D-123 «а» — только лучший), трассеры — `ammo-special.mjs`; кость приказа — `orderDie` `ceil(raw/2)` (C-018), один раз на атаку.
- П. 3 «В бой!», п. 4 «В укрытие!», п. 5 обстоятельства (`circumstances.mjs`), п. 6 `comradeTask`, п. 7 состояния и исцеление (`doubles-comrade.mjs`).
- Стыки — только живыми импортами (`contact`, `actions`, `armour`, `circumstances`, `suppression`, `doubles-comrade`, `ammo-special`); не дублировать формулы.
- Запись «Код» карточки и `code:`/`tests:`/`status: implemented` — по процедуре.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.
