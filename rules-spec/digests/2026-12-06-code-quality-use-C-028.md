# C-028: код OW-COMBAT-QUALITY-USE («Спаренное», «Огриноустойчивое»)

**Задача**: код по карточке `rules-spec/08-combat/OW-COMBAT-QUALITY-USE.md` (статус до задачи: verified, снимок `15ea19a`): «Спаренное» — бонус +20 к тесту атаки, дополнительное попадание при 2+ ступенях, удвоение перезарядки; «Огриноустойчивое» и «Неуклюжий» — допуск оружия.

**Вердикт: ГОТОВ** — тесты 711/711 (новых 23), `npm run -s check` OK.

## Файлы

- `system/module/data/quality-use.mjs` — новый модуль, 4 экспорта, чистые функции (Foundry не используется), ошибки данных — `RangeError`; JSDoc `@rule OW-COMBAT-QUALITY-USE` на каждом экспорте.
- `tests/rules/quality-use.test.mjs` — новый, 23 теста: кейсы 1–15 таблицы дословно (6a покрыт двумя тестами — модификатор п. 1 и попадания п. 2).
- `rules-spec/08-combat/OW-COMBAT-QUALITY-USE.md` — status `verified → implemented`, `code`/`tests`, запись «Код (фаза 4, C-028)» в журнал.

## Экспорты `system/module/data/quality-use.mjs`

| Функция | Пункт карточки | Контракт |
|---|---|---|
| `twinLinkedModifiers({weapon, barrelsFiring, spray?})` | 1 | `{testModifiers: [{source:'twinLinked', value: 20}]}` при `twinLinked ∧ barrelsFiring ≥ 2 ∧ ¬spray` [Ц1], иначе пусто; выход кладётся рядом с `attackTestModifiers` (ACTIONS п. 4), сумма и предел ±60 — `OW-CORE-DIFFICULTY` (D-016); один ствол / выведенный из строя — нет (вывод из [Ц1]) |
| `twinLinkedHits({weapon, barrelsFiring, hits, dos, jam?})` | 2 | `{hits, extra}`: `dos ≥ 2` → `+1`, со «Штурмовым» `+2` (D-098 «д»), сверх потолка режима (D-096 «г»); `jam` — исход `resolveJam` (JAMS п. 7): `forcedMiss` → `{hits: 0, extra: 0}` — база не считается (ревью Q-114, кейс 5a) |
| `twinLinkedReload({weapon, carefulCare?, accelerated?, rapidReload?, reloadAdjust?})` | 3 | удвоение профиля **до** талантов (D-098 «е») — расчёт через `ammo.mjs` `reloadHalf({weapon, twinLinked: true, ...})` (используется, не дублируется); свободная (0) → `{halfActions: 0, type: 'free', grant: null}`; возврат `{halfActions, type, grant}` — грант `typeOverride` D-068 при изменении |
| `canWield(actor, weapon, grants?)` | 4 | `{ok: true}` / `{ok: false, code: 'CLUMSY'}`: `actor.clumsy` ∧ ¬`weapon.ogrynProof` ∧ ¬грант `clumsyExempt {classes[]}` на `weapon.class` → запрет, не штраф [Ц3]; гранты: «Хваткие пальцы» `basic/thrown/melee`, «Бешеный стрелок» `heavy`; без «Неуклюжего» — всегда `ok` [Ц2] |

## Соответствие кейсов

Кейсы 1–15 таблицы — покрыты дословно (ожидания без изменений):

- **1** (модификаторы +10 стандартная + +20 «Спаренное») — `attackTestModifiers` (ACTIONS) + `twinLinkedModifiers`.
- **2** (dos 1/2/5 → 1/2/2), **3** (BURST-HITS 3 → итог 4), **4** (2+1=3), **14** (storm min(3,4)=3, +2 → 5) — база `actionHits`/`burstHits` + `twinLinkedHits` (+1 / +2 D-098 «д»).
- **5** (осечка → 0, без доп.), **5a** (цель 95, бросок 94: JAMS `forcedMiss` → 0, не 1 из нейтрализованного BURST-HITS), **5b** (56 → 1 СУ → 1 / 55 → 2 СУ → 2) — `resolveJam` (JAMS п. 7) + `twinLinkedHits`.
- **6** (один ствол, dos 3 → без +20, 1 попадание), **6a** (оба ствола roll 35 цель 55 dos 3 → min(2, 1+1)+1 = 3; один ствол, те же 3 СУ → 2) — `twinLinkedModifiers`/`twinLinkedHits`.
- **6b** («Владыка бури», спаренный тяжёлый огнемёт: `testModifiers` пуст, BURST-HITS не вызывается; Лов 35/36 → нет попадания / 1 попадание без доп.; уклонение — выход из площади) — `twinLinkedModifiers({spray: true})` + `sprayHits` + `areaEvasion` (AREA п. 2, EVASION п. 4).
- **6c** (подавление короткой: 35 − 20 + 20 = 35, бросок 25 → 2 СУ → ACTIONS min(2, 1+1) = 2 + 1 доп. = 3, не 2 по BURST-HITS) — `attackTestModifiers` + `actionHits('suppressingFire')` (ревью Q-127) + `twinLinkedHits`.
- **6d** (storm suppressing длинная rof 4, `hitMultiplier 2`, 2 СУ → 4 + 2 = 6, не 4) — `actionHits` с `hitMultiplier 2` (ревью Q-137 — база повторно не удваивается) + `twinLinkedHits`.
- **7** («Спаренное» + «Точное», прицел, dos 4 → 2 попадания, каждому 2к10) — `twinLinkedHits` + `accurateBonusCount` (QUALITY-DAMAGE п. 5.2, D-096 «г»).
- **8** (2 попадания, «Уклонение» 1 СУ → снято 1, остаётся 1) — `evasionTarget`/`applyEvasion` (EVASION).
- **9** (перезарядка ЧД/ПД/2 ПД/свободная → 2/4/8/0), **15** (2 ПД + «Ускорение» → 7 частичных, длительное; ACTIONS старт `{type:'extended', halfActions: 7, instance}`, грант D-068 `source: 'accelerated'`) — `twinLinkedReload` (через `ammo.reloadHalf`).
- **10** (Огрин: «Потрошитель» → true / лазган → CLUMSY), **10a** (парирование: нож `canWield false` → EVASION `NO_PARRY_WEAPON`, руки заняты (D-063); «Потрошителем» → цель 40 = EVASION 26a), **11** (гвардеец → true), **12** (фраг-граната → true), **13** («Хваткие пальцы»: лазган true / тяжёлый болтер CLUMSY; «Бешеный стрелок» heavy true) — `canWield` + `evasionOptions`/`evasionTarget`.

## Допущения

- **Нейтрализованный BURST-HITS** (п. 2, JAMS п. 7 — единственный владелец осечки): `burstHits` вызывается с `reliable: true` — её собственная проверка осечки подавлена (на 94+ нейтральный вызов дал бы `jammed` и 0 попаданий), её `jammed` не используется как исход; реальную осечку решает `resolveJam`. Кейс 5a подтверждает: нейтрализованный BURST-HITS дал бы 1, итог с `forcedMiss` — 0. Для бросков < 94 различия нет.
- **Свободная перезарядка** (кейс 9, «0»): профиль `reload: 0` обрабатывается в `twinLinkedReload` (→ `{halfActions: 0, type: 'free', grant: null}`), т.к. `ammo.reloadHalf` принимает профили ЧД/ПД/N/«-» (карточка AMMO) и 0 не валидирует. Удвоение 0 = 0 — п. 3 «свободная перезарядка (0) остаётся 0».
- **Таланты перезарядки** («Ускорение», «Быстрая», «Тщательный уход», `reloadAdjust`) — флаги/данные вызывающей стороны (QUALITY-USE draft), порядок применения задаёт `ammo.reloadHalf` (D-098 «е» совпадает с D-101 «в»).
- **`canWield`** принимает гранты объектом `grants.clumsyExempt {classes[]}` (грант владельца предмета — «Хваткие пальцы»/«Бешеный стрелок» выдают карточки особенностей); класс оружия — строка `weapon.class`, перечисление не фиксируется карточкой. Последствия у пушкаря (поломка при осечке) — карточка специалиста, не здесь.
- **`barrelsFiring`** — вход вызывающей (карточка оружия передаёт `twinLinked` и `barrelsFiring`, «Гаст»); по умолчанию все стволы профиля — решение вызывающей.
- Доп. попадание п. 2 не имеет собственного потолка (сверх RoF, D-096 «г»); зоны следующей колонкой Т8-2 и перенос на соседние цели — BURST-HITS (вызывающая).

## Вопросы к карточке

- ❓ Открытых вопросов в карточке нет; пробелы карточки закрыты решениями (D-096 «г», D-098 «д»/«е», вывод Q-105).
- Уточнение формулировки п. 2 «с нейтральными `reliable`/`unreliable`» реализовано как подавление собственной осечки BURST-HITS (`reliable: true`) — иначе на бросках 94+ нейтральный вызов даёт 0 попаданий и кейс 5a «не 1 из нейтрализованного» не воспроизводится. Если подразумевалось иное — правка в одну строку теста.

## Не реализовано (вне рамки C-028)

- Особенность техники «Неуклюжий» (манёвренность) — другое правило, карточка техники.
- Поломка при осечке у пушкаря («Бешеный стрелок») — карточка специалиста.
- Выдача грантов `clumsyExempt` — карточки особенностей владельцев («Башковитый», «Пушкарь»).
- Психосила/«Создание модели», выдающие «Спаренное» — источники данных, вызывающая передаёт `twinLinked`.

## Проверки

- `npm ci --silent` — OK.
- `npm run -s check` — OK (lint-v14: OK; i18n: OK, 131 ключей; карточек 49 — draft 3, verified 2, implemented 44; tables: OK (31)).
- `npm test` — **711/711** (на базе аналитика `17557f5` 688; +23 новых теста `tests/rules/quality-use.test.mjs`).

## Diff-проверка (правило 4)

`git fetch -q origin refs/heads/arena/921d72fd-only-war && git diff --name-status FETCH_HEAD HEAD` перед коммитом:

```
M	rules-spec/08-combat/OW-COMBAT-QUALITY-USE.md
A	rules-spec/digests/2026-12-06-code-quality-use-C-028.md
A	system/module/data/quality-use.mjs
A	tests/rules/quality-use.test.mjs
```

— только файлы задачи (карточка, отчёт, модуль, тесты).
