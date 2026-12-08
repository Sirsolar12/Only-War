# T-011 — Сценарии: особые товарищи в связке модулей (C-048)

- **Задание:** T-011 — интеграционные сценарии: особые товарищи в связке модулей (см.
  `TEST_QUEUE.md`).
- **Источник:** D-139 «а»–«е», D-141 «а»–«г» + тест-кейсы 1–47 карточки
  `rules-spec/08-combat/OW-COMBAT-SPECIAL-COMRADES.md` (снимок `fc0876ba`, код C-048,
  ревью Q-230 PASS).
- **Статус:** ГОТОВ (расчёт, тесты, проверки — ниже).
- **Владелец:** T-011. **Код движка не изменяется.**
- **Профили** (хранилище книги): огрин-товарищ — `Only War — Дополнения/Щит Человечества/03
  Пламя битвы/10 Товарищи-огрины.md` (с. 97–98, четыре состояния [Ц4]); «Клипей» — `.../12
  Товарищи-сервиторы.md` (с. 99–102: ББ 40/55, электрогладий 1к10+10 Э БП 5 «Силовое поле»
  «Шоковое» [Ц8], защитное поле [Ц9], директивы [Ц10]); ополченец-предатель — `Only War —
  Книга правил/11 Противники и NPC/Хаос/Ополченец-предатель.md` (ББ 35, Вын 35, БВ 3, 10 ран,
  гвардейская флак-броня 4, боевой нож 1к5+3 Р ББ 0). Укрытие (мешки ОБ 8, K 3, лазган ББ 0) —
  фикстуры кейса 37 карточки. Медик («Медикаe» 35, ранг 1 → +0) — фикстура тестировщика.

## Сценарии

| № | Сценарий | Итог |
|---|---|---|
| 1 | SCN-T-011-1 «Четыре стадии огрин-товарища»: дубль → `resolveDouble` → `comradeHit` → `lightlyWounded` (heal {7,1,0}) → «Медики» −10 (СУ 3) → healTick → второе попадание → `heavilyWounded`, срок перезапущен до 7 (D-141 «б») → «Медики» (СУ 2) → повторный тест `ALREADY_TREATED` → healTick до `healthy`; границы `hasFourStages` и `healMedicae` | совпало |
| 2 | SCN-T-011-2 «Клипей под „В укрытие!“»: `resolveArmourHit` маршрут товарища → `stoppedByCover` = ¬`comradeHit`; серия в одно укрытие: остановлено (поле цело, износ 8→7) → прошло после износа (поле поглощает) → прошло снова (ранен); `newBattle` → поле снова действует; GM-мгновенная смерть поле не тратит и не останавливает; границы raw 11/12 и обязательность `stoppedByCover` | совпало |
| 3 | SCN-T-011-3 «Гладиус Ультра»: директива (слух, без контакта) → атака товарища: ББ 40 + 10 стандартной + 10 контакта = 60; преторианец 55 → 75; вне контакта 50; приказ специальности после директивы допустим, второй — `ORDER_LIMIT`; атака персонажа после `pcAction` — `ATTACK_LIMIT`; `CAPPED`/`SURPRISED`/`NO_TARGET`/`ORDER_NOT_ALLOWED` | совпало |
| 4 | SCN-T-011-4 «Перехват против натиска»: директива в контакте → враг в 5 м → `interdictionTrigger` (+0, без +10 стандартной/контакта) → успех: электрогладий 1к10+10 Э через ARMOUR → DAMAGE/CRITICAL → «Шоковое» (QUALITY-ONHIT); `charge: true` → `redirect` независимо от теста → `comradeHit` (поле поглощает); второй враг — директива исчерпана; границы: темнота, авто 01/100, `RangeError` | совпало |
| 5 | SCN-T-011-5 «Ограничения хода»: «Гладиус» при исчерпанной атаке — `ATTACK_LIMIT`; персонаж застигнут врасплох — `SURPRISED`; «Перехват» вне контакта — `NOT_IN_CONTACT`; `CAPPED` по квоте действий; во всех случаях бюджет товарища и журнал приказов не меняются | совпало |

5 из 5 совпало; расхождений нет.

## Расчёт

### SCN-T-011-1 — Четыре стадии огрин-товарища (D-139 «а», D-141 «б»; кейсы 1, 2, 6–8, 10–12, 44)

- Предикат `hasFourStages` (п. 1): огрин / сервитор-преторианец / `fourStages: 'zealot'` /
  `'littleUn'` → `true`; сервитор `combat` без корпуса / обычный → `false`; `fourStages: 'hardy'`
  → `RangeError` (кейс 1).
- Стык маршрута: дубль по персонажу — `resolveDouble({roll: 44, target: 45, totalHits: 1,
  comrades: [{inContact, reachable, protected: false}], rng})` (44 — дубль, успех): товарищу —
  первое попадание (`comradeHits: 1`, `comradeIndex: 0`), персонажу — `characterHits: 0`;
  дальше `comradeHit(огрин)` (п. 2 — единая точка, DOUBLES-COMRADE → SPECIAL-COMRADES).
- Шаги (числа заданы):
  1. `comradeHit` (healthy) → `lightlyWounded`, `heal {days: 7, wounds: 1, tests: 0}` —
     общий срок 7 дней (`HEAL_DAYS` ORDERS) [Ц3], кейс 2.
  2. Тест «Медики»: цель = `skillTestTarget(35, 1, [MEDICAE_MOD])` = 35 + 0 − 10 = **25**
     (трудный −10 [Ц3], ранг 1 → +0); бросок **5** → `resolveRolledTest(5, 25)` СУ **3** →
     `healMedicae` → `heal {4, 1, 1}` (days 7 − 3), кейс 6.
  3. `healTick 2` → `heal {2, 1, 1}` (кейс 7).
  4. Второе попадание → `heavilyWounded`, `heal {7, 2, 1}` — срок перезапущен до 7,
     прежнее сокращение (−3) потеряно, тесты учтены, новое ранение даёт право на тест
     (D-141 «б», кейсы 7, 44).
  5. Тест «Медики»: бросок **15** → СУ **2** → `heal {5, 2, 2}` (кейс 44).
  6. Повторный тест при `tests = wounds = 2` → `{ok: false, code: 'ALREADY_TREATED'}`
     (D-110 «г», кейсы 10, 44).
  7. `healTick 5` → days 0 → `healthy`, `heal` удалён — сразу с тяжёлой стадии
     (D-139 «а», кейс 8).
- Границы (кейс 11): `healMedicae` для обычного `wounded` и для здорового огрин-товарища →
  `RangeError`.
- Стыки: DOUBLES-COMRADE (`resolveDouble`) → SPECIAL-COMRADES (`comradeHit`); константы
  ORDERS (`HEAL_DAYS` 7, `MEDICAE_MOD` −10); тест умения — SKILLS (`skillTestTarget`),
  СУ — OW-CORE (`resolveRolledTest`).

### SCN-T-011-2 — «Клипей» под «В укрытие!» (D-141 «а», D-139 «б»; кейсы 37–40, 45, 46, 17, 15, 39)

- Вход ARMOUR п. 7 (кейс 37): `resolveArmourHit({raw, hit: {penCover: 0}, comrade: {takeCover: true, K: 3}, cover: {main: {ap: 8, wear: 0}}})`
  → `{route: 'comrade', coverAP, comradeHit, cover}`; вход `stoppedByCover` для `comradeHit`
  = ¬`armourOut.comradeHit` (D-141 «а»).
- Серия в одно укрытие (каждый шаг — вход `stoppedByCover` из выхода ARMOUR):
  1. `raw 10`, мешки 8 (wear 0): coverAP **8**, `comradeHit` 10 > 3+8=11 → `false` →
     `stoppedByCover: true` → без изменений, `absorbed: false`, `fieldSpent: false`;
     износ: raw 10 > coverAP 8 → wear +1 → мешки 8 → **7** (cur = ap − wear, кейс 37).
  2. `raw 11`, wear 1 (cur 7): coverAP **7**, 11 > 3+7=10 → `true` → поле поглощает:
     `absorbed: true`, `healthy`, `fieldSpent: true`; wear → 2.
  3. `raw 11`, wear 2 (cur 6): coverAP **6**, 11 > 9 → `true`, поле израсходовано →
     `wounded` (три состояния: `applyComradeHit` DOUBLES-COMRADE), `absorbed: false`.
  4. `newBattle` → `fieldSpent: false`; `raw 11`, wear 3 (cur 5): coverAP **5**, 11 > 8 →
     поле снова поглощает: `absorbed: true`, состояние `wounded` не меняется (кейс 17).
- GM-мгновенная смерть (кейсы 15, 40): свежий «Клипей», `stoppedByCover: false`,
  `gmInstantKill: true` → `dead`, `absorbed: false`, `fieldSpent: false` — поле не
  останавливает и не тратится (D-139 «б»); укрытие проверяется до gm-убийства
  (допущение 7): `stoppedByCover: true` → без изменений, `fieldSpent: false`.
- Границы на свежих фикстурах (кейс 45): `raw 11` → 11 > 11 → `false` (остановлено,
  мешки 8 → 7); `raw 12` → `true` → поле поглощает (`fieldSpent: true`), мешки 8 → 7.
- Контракт входа (кейсы 46, 47): `takeCover: true` без `stoppedByCover` → `RangeError`;
  явный `false` → поле тратится (`absorbed: true`).
- Преторианец с `fieldSpent: true` (кейс 39): `stoppedByCover: false` → `lightlyWounded`,
  `heal {7, 1, 0}` — корпус поле не меняет, четыре стадии после поля (п. 4.3).
- Стык: ARMOUR п. 7 (`comradeHit` выхода) → SPECIAL-COMRADES п. 2 (`stoppedByCover`);
  обычный переход состояния — DOUBLES-COMRADE (`applyComradeHit`).

### SCN-T-011-3 — «Гладиус Ультра» (D-139 «в», D-141 «в»; кейсы 19–28, 41)

- Допуск (п. 7.1): не-сервитор / не-«Клипей» (`Пугнис`, огрин) → `ORDER_NOT_ALLOWED`
  (кейс 25); `targetInReach: false` → `NO_TARGET` (кейс 26); `canHear: false` →
  `CANNOT_HEAR`, `canHear` не задан → `RangeError` (кейс 22) — слух обязателен, контакт не
  требуется [Ц13].
- Успех (кейс 19): `ok`; `attack = {action: 'standardAttack', mode: 'melee', ws: 40,
  testModifiers: [{source: 'gladiusUltra', value: 10}], weapon: CLYPEUS_GLADIUS}`;
  `pcAction` = `{id: 'other', type: 'free', subtypes: ['attack']}`; журнал
  `[{comrade: 'K', order: 'gladiusUltra', kind: 'directive'}]`; товарищ тратит
  `standardAttack` (частичное). Итог теста (вызывающая сторона, стык ACTIONS п. 4):
  `testTarget(40, [10 (action), 10 (gladiusUltra)])` = **60**; с численным превосходством
  +10 (кейс 28) → **70**.
- Преторианец `heavilyWounded` с `heal {7, 2, 0}` (кейс 20): `ws` **55** → 55 + 10 + 10 =
  **75** — ранение ББ не меняет (п. 1).
- Вне контакта (`distance: 20`, кейс 21): `ok`, `testModifiers: []` → 40 + 10 = **50**.
- Квота приказов (кейс 27, D-141 «в»): в журнале принятый приказ специальности
  (`flameOfFaith`, `kind: 'specialty'`) → «Гладиус» `ok` (директива в квоту не входит) →
  второй приказ специальности (`flameOfFaith` товарищу B) → `ORDER_LIMIT` (ORDERS кейс 37);
  на чистом ходе: «Гладиус» `ok` → приказ специальности B `ok`.
- Лимиты хода персонажа (п. 6.1): в `pcTurn` уже `standardAttack` → `attackOrderCheck` →
  `ATTACK_LIMIT` (кейс 23); записанный `pcAction` + последующая атака → `ATTACK_LIMIT`
  (кейс 24, ACTIONS); `actionCaps [{source: 'guardian', cap: 'all'}]` → `CAPPED`;
  `surprisedThisRound: true` → `SURPRISED` (кейс 41) — во всех трёх `ok: false`,
  `code` первой ошибки, бюджет «Клипея» и журнал не тронуты (проверки до ORDERS).
- Стыки: ACTIONS (`attackOrderCheck` → `validateTurn`, +10 стандартной), ORDERS
  (`giveOrder`, журнал/квота, слух), CONTACT (`inContact` для +10), DICE (`testTarget`).

### SCN-T-011-4 — «Перехват» против натиска (D-139 «в»–«д», D-141 «г»; кейсы 29–36, 43, 35)

- Отдача (кейс 29): `interdiction({contact: {distance: 1}, …})` → `ok`,
  `comrade.interdiction = {spent: false}`, товарищ тратит полное
  `{id: 'other', type: 'full', subtypes: []}`, `pcAction` = `{id: 'other', type: 'free',
  subtypes: []}`; вне контакта (`distance: 20`) → `NOT_IN_CONTACT` [Ц16]; после частичного
  действия товарища → `COMRADE_NO_ACTIONS`.
- Срабатывание (кейс 30): `interdictionTrigger({roll: 35, charge: false})` — цель
  `testTarget(40, [])` = **40**, 35 ≤ 40 → успех; выход:
  `{triggered: true, success: true, hit: {hits: 1, weapon: CLYPEUS_GLADIUS}, comrade.interdiction.spent: true}`,
  `redirect` нет.
- Второй враг (кейс 32): `roll: 10, charge: true` → `{triggered: false}` — один перехват
  на директиву (D-139 «г»); «Натиск» второго врага уходит в персонажа (решает вызывающая
  сторона).
- Натиск с провалом (кейс 31): `roll: 50, charge: true` → `success: false`, `hit: null`,
  `redirect: {to: 'K'}` — перенаправление **не зависит** от теста (D-139 «д»); попадание
  перенаправленного «Натиска» → `comradeHit(K, {})` → поле поглощает (`absorbed: true`,
  `healthy`, `fieldSpent: true`, кейс 35).
- Конвейер урона электрогладием (заданные кости): `rawDamage({dice: [7], flat: 10, addSb: false})`
  → raw **17** (1к10+10, без бонуса Силы, D-139 «е») → `resolveArmourHit` (тело ополченца:
  флак 4, БВ 3, `penArmour: 5`) → dealt **14** (AP 4 пробит PEN 5 → 17 − 3) →
  `resolveHitDamage` (wounds {10, 0, 0}) → normal 10, overflow 4, крит **4** → эффект
  `table-8-8` строка 4, `received` 14, раны `{10, 10, 4}` → «Шоковое»
  `shockingHit({hit: true, received: 14, t: 35, roll})` — средний тест Выносливости
  (кейс ополченца): бросок **45** → провал → `stun {rounds: 2}`; бросок **25** → успех,
  оглушения нет (каждое попадание — отдельный тест).
- Прочие модификаторы (D-141 «г», кейс 43): темнота `[{source: 'darkness', value: −20}]`
  → цель 40 − 20 = **20**: `roll 30` → провал, `roll 15` → успех; элемент
  `{source: 'contact'}` → `RangeError` (исключён вместе со `standardAttack`, D-139 «в»).
- Автоисход и границы (кейсы 33, 34, 36): `roll 97` → провал, `roll 02` → успех;
  преторианец: `roll 50` → успех (цель 55), `roll 97` → провал; мёртвый «Клипей» или после
  `interdictionExpire` → `{triggered: false}`; `roll 0` / `charge: 'yes'` → `RangeError`.
- Стыки: QUALITY-ONHIT (`shockingHit`), DAMAGE (`rawDamage`), ARMOUR (`resolveArmourHit`),
  CRITICAL (`resolveHitDamage`), DICE (`testTarget`, `resolveRolledTest`), ORDERS
  (`interdictionExpire`).

### SCN-T-011-5 — Ограничения хода (D-141 «в»; кейсы 23, 29, 41, 42)

- «Гладиус» при уже исчерпанной атаке персонажа (`pcTurn.actions` содержит
  `standardAttack`) → `{ok: false, code: 'ATTACK_LIMIT'}`; у результата нет полей
  `comrade`/`ordersThisTurn` — бюджет «Клипея» (его `turn`) и журнал приказов не изменены
  (глубокое сравнение с входом).
- Персонаж застигнут врасплох (`surprisedThisRound: true`) → `SURPRISED`; то же —
  результат без `comrade`/`ordersThisTurn` (кейс 41).
- «Перехват» вне контакта → `NOT_IN_CONTACT`; бюджет и журнал не тронуты (кейс 29).
- Квота действий (`actionCaps [{source: 'guardian', cap: 'all'}]`) → `directiveCheck` →
  `CAPPED`, товарищ действие не тратит; без ограничений → `ok`, `pcAction`
  `{id: 'other', type: 'free', subtypes: []}` (кейс 42).
- Стыки: ACTIONS (`validateTurn`: `ATTACK_LIMIT`, `CAPPED`, `SURPRISED`), ORDERS
  (бюджет товарища `COMRADE_NO_ACTIONS`, журнал).

### Модули сценариев

`special-comrades` (четыре стадии, исцеление, поле, директивы), `orders` (`giveOrder`,
квота, `HEAL_DAYS`/`MEDICAE_MOD`), `doubles-comrade` (`resolveDouble`, `applyComradeHit`),
`armour` (маршрут товарища), `actions` (`validateTurn`, `attackTestModifiers`), `contact`
(`inContact`), `damage` (`rawDamage`), `critical` (`resolveHitDamage`), `quality-onhit`
(`shockingHit`), `skills` (`skillTestTarget`), `dice` (`testTarget`, `resolveRolledTest`).

## Исправления расчёта

Не было: все ожидания подтвердились с первого запуска теста, изменений после коммита расчёта нет.

## Расхождения

Не выявлено: все пять сценариев сошлись с карточками на снимке `fc0876ba` и решениями
D-139/D-141 (5/5 «совпало»). Код движка не изменялся; ожидания в тесте не подгонялись.

## Стыки без описания

1. **Имя источника модификатора стандартной атаки:** `attackTestModifiers` (ACTIONS п. 4)
   возвращает `{source: 'action', value: 10}`, а `interdictionTrigger` (п. 8.2) запрещает
   элементы с `source` `standardAttack`/`contact` — имена не совпадают; карточки не говорят,
   каким именем вызывающая сторона обязана помечать +10 стандартной, чтобы запрет сработал.
2. **`stoppedByCover` на трёх сторонах:** вход `comradeHit` (SPECIAL-COMRADES п. 2.1a,
   условная обязательность), флаг `comrade.takeCover` (ORDERS п. 0) и вход
   `comrade: {takeCover, K}` маршрута ARMOUR п. 7 — одно понятие в трёх контрактах; карточки
   связывают их по смыслу, формально поле одно в разных объектах.
3. **Обязательные поля comrade-маршрута ARMOUR:** на маршруте товарища не нужны `zone` и `tb`
   (кейс 37 их не передаёт), но нужны `hit.penCover` и `comrade.K` ∈ {3, 6}; набор
   обязательных полей по маршрутам в карточке ARMOUR описан для общего маршрута.
4. **Кто считает тест «Медики»:** `healMedicae` принимает готовый `dos` (п. 3.2); цель
   считает вызывающая сторона — `skillTestTarget` (SKILLS) + `MEDICAE_MOD` (ORDERS) —
   в карточке SPECIAL-COMRADES это не расписано.
5. **Перенос состояния «Перехвата»:** `interdictionTrigger` возвращает обновлённого
   товарища (`spent: true`) и не мутирует вход — «один перехват на директиву» работает,
   только если вызывающая сторона подставляет `out.comrade` в следующий вызов.
6. **Порядок конвейера урона «Перехвата»:** карточка п. 8.2 перечисляет «тест → попадание»,
   но запись ран (`resolveHitDamage` → `received`) и тест «Шокового» (`shockingHit` с этим
   `received`) — два отдельных вызова; их порядок задан QUALITY-ONHIT/CRITICAL, в карточке
   SPECIAL-COMRADES не расписан.
7. **Журнал приказов — только принятые** (ORDERS п. 1.8, формат `{comrade, order, kind}`):
   утверждение карточки «журнал не тронут» при отказе тест проверяет отсутствием поля
   `ordersThisTurn` в ответе — формальная сторона контракта отказа в карточке не описана.

## Проверки

```text
npx node --test tests/scenarios/special-comrades-d139.test.mjs   → 5/5 (pass 5, fail 0)
npm run -s check                                                 → OK (i18n: 131 ключей; Карточек: 53 (implemented: 53); Файлов кода/тестов: 155; таблиц: 31)
npm test                                                         → 1127/1127
```

Состав коммитов T-011: 1) этот отчёт (расчёт); 2) `tests/scenarios/special-comrades-d139.test.mjs`,
`tests/scenarios/_fixtures.mjs` + этот отчёт (итоги и разделы выше). Изменений движка нет;
свои файлы — только эти три.
