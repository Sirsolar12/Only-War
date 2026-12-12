# Отчёт кода — правки по ревью Q-270 и D-149 (C-079)

Задача C-079 (`.agents/CODE_QUEUE.md` § C-079): правки по отчёту ревью
`rules-spec/digests/2026-12-11-code-review-C-072-C-073.md` (Q-270, R1–R3 + «вне объёма») и
решению **D-149**, включая правило для фаззера D-148 («union/optional — только по JSDoc или
карточке, не по ветке исполнения»). Карточки: `OW-DATA-ITEM`, `OW-DATA-ACTOR`. Механика не
менялась; ожидания тестов не правились, кроме имени теста R3. Статус карточек не менялся.

## R1 — принадлежность реестру только по собственному ключу

`Object.hasOwn(registry, id)` вместо truthiness во всех проверках id по реестрам фазы 1
(Q-270 R1, кейсы ITEM 38 / ACTOR 32; дополнительно по `grep`):

- `item/weapon.mjs` — `qualities.validateKey` (`CONFIG.OW.weaponQualities`);
- `rules.mjs` — `assertSelector` (характеристика, умение `SKILLS`, `weapon:class`,
  `weapon:quality`) и `validateRule` (тип правила `CONFIG.OW.ruleTypes`);
- `model-checks.mjs` — `assertItemSystem` (зоны `hitLocations`, склонности таланта
  `CONFIG.OW.aptitudes`) и `assertActorSystem` (умения `SKILLS`, склонности character);
- `actor/base-actor.mjs` — `skills.validateKey` (`SKILLS`) и чтение `SKILLS[id]` в
  `prepareDerivedData` (наследуемое имя в частичном документе — «не умение», пропуск блока);
- `skills.mjs` — `getSkillRank`/`purchaseSkillRank` (`SKILLS`).

Регрессии: `toString`/`constructor` во всех затронутых проверках — `RangeError`
(`tests/foundry/data-item.test.mjs` — ITEM 38: validateKey, тип и четыре вида селектора правил,
зоны брони, склонности таланта; `tests/foundry/data-actor.test.mjs` — ACTOR 32: validateKey,
`assertActorSystem` у character и npc, `getSkillRank`, создание через схему). Контрольная
мутация «вернуть truthiness» падает на новых тестах.

## R2 — мок обвязки: `SetField` → `new Set()`, `HTMLField` → `""`

`tests/helpers/ow-foundry.mjs` (`initialFor`): ветка `SetField` перенесена **раньше** ветки
`ArrayField` (в v14 `SetField extends ArrayField` — прежний порядок делал Set-ветку недостижимой,
`initialFor` возвращал `[]`); инициализированное значение — `new Set()` (декларации `14_371`,
`fields.d.mts:3313–3318`). `HTMLField` получил начальное `""` (`InitialValue: ""`,
`fields.d.mts:5706–5718`) — раньше отсутствие `description` падало «обязательное поле без
начального значения», хотя `BaseItemData` создаёт `HTMLField({ required: true, blank: true })`.

Регрессия: `validateSystem` для **каждого** из шести типов предметов на входе без
`description` (броня — и без `erased`) проходит; `full.description === ""`, `full.erased
instanceof Set` размера 0; для `character`/`npc` — вход без `biography`/`notes` проходит,
начальные `""` (оба тестовых файла). Талант по-прежнему требует две склонности — инвариант
п. 8 (умолчания у «ровно двух» нет).

## R3 — кейс 30 отложен (B-066)

Тест `tests/foundry/data-item.test.mjs` переименован: «ammoById — функция каталога
боеприпасов: null/неизвестный id — RangeError»; номер «30» и формулировка «кейс 30» из имени
убраны, добавлен второй вызов с неизвестным id (проверка самой функции каталога, не кейса
карточки — потребителя `catalogId` в фазе 1 нет, D-149).

## D-149: склонности таланта — две различные (ITEM кейс 36)

`model-checks.mjs` (`assertItemSystem`, talent): после проверки «ровно две» —
`new Set(aptitudes).size !== 2` → `RangeError` («повтор удвоил бы совпадение и скидку»).
Регрессия: `["ws","ws"]` — отказ в `validateSystem(TalentData, …)` и в прямом
`assertItemSystem`; `["ws","ws","bs"]` — прежний отказ «ровно две».

## D-149: `parseDamage` — безопасные целые, n ≥ 1 (ITEM кейс 37)

`item-damage.mjs`: `parseDamage` — `n` и `flat` после разбора — `Number.isSafeInteger`
(иначе `RangeError` «вне диапазона безопасных целых JS» — вместо молчаливой потери точности
`9007199254740993к10+…` → `2^53`); `n ≥ 1` — прежний `requireInt` (`"0к10 Э"` — отказ).
`formatDamage` — тот же класс для `n`/`s`/`flat` (иначе показ «1к10+1e+42» научной записью,
Q-270 «вне объёма»). Регрессия: оба воспроизведения Q-270, граничное
`9007199254740991к10 Э` принимается, `formatDamage({flat: 1e42})` — `RangeError`.

## Интеграция кейсов 15–17 на настоящей модели актёра C-074

`tests/foundry/data-item.test.mjs`: стоимость таланта повторена на моделях C-074 —
`validateSystem(CharacterData, …)` со склонностями, талант с `parent.actor = { type:
"character", system: <полный source> }`: 15 — `[general, ag, finesse]` → 600 ОО (совпадений 0,
`general` учтён всегда), 16 — `[general, ws, finesse]` → 300 ОО (совпадение 1), 17 — у `npc`
(`validateSystem(NpcData, {})`) и без актёра — `cost === null`. Искусственный
`parent.actor.system.aptitudes` из старых тестов больше не используется (модель настоящая —
SetField/схема, D-149).

## D-149 (по отчёту C-075): форма всего входа до ранних возвратов

Правило аналитика: `union`/`optional` в фаззере D-148 — только для полей, которые по JSDoc
или карточке допускают несколько типов/необязательность; «поле не читается в этой ветке» —
не основание (экспорт проверяет форму всего входа, как Q-268 R3). Правки:

- `special-comrades.mjs` `gladiusUltra` — форма **всего** входа до возвратов `NO_TARGET`/кода
  pcTurn: `canDeliver` boolean, `canHear` boolean (обязателен), `turnIndex`/`round` целые,
  `attackOrderCheck(p.pcTurn)` (форма + код) до `NO_TARGET`, форма контакта CONTACT п. 1
  (`distance` число ≥ 0, `solidBarrier` boolean, `rangeMods` массив) и `gmControlled`;
  локальный `assertOrdersThisTurnForm` — форма журнала как на входе `giveOrder` (полная
  проверка остаётся за единственным владельцем). Обёртка-делегат `interdiction` —
  соответствует (формы проверяются `giveOrder`/`directiveCheck` до её возвратов).
- `orders.mjs` `ratlingHiding` — `round`/`commandValue`/`commandRoll` проверяются до раннего
  возврата не-ратлинга/здорового (возврат только по факту состояния).
- `special-comrades.mjs` `woundTerm` — заданный `heal.days` проверяется (`isInt`), хотя вывод
  берёт `HEAL_DAYS`.
- Контрактные тесты C-075: блоки «ранний возврат + union» (`gladiusUltra-earlyReturn`,
  `ratlingHiding-earlyReturn`) убраны — ранние ветки вошли в основные блоки; `union`
  оставлен только там, где несколько типов объявлены JSDoc (`zeroCharEffect`: `char` — union
  строк-имён). `woundTerm` — без `union`; `endCoverByMove` без `nullable` на `hiding`
  (проверено: `null` отвергается кодом).

## Проверки

`npm run -s check` — **1499/1499**, eslint чисто (было 1492 — +7 новых тестов). Мутационный
контроль R1: truthiness-вариант проверок падает на новых тестах ITEM 38 / ACTOR 32.

## Единый чек-лист ручной проверки Foundry (пользователь, сборка dev; D-145)

Объединяет чек-листы C-073 (`2026-12-11-code-phase1-item-C-073.md`) и C-074
(`2026-12-11-code-phase1-actor-C-074.md`) с дополнениями R1. Свежий мир (миграций нет — D-147).

**Предметы (`OW-DATA-ITEM` п. 8):**

1. Создать предмет **каждого из шести типов** через интерфейс (лист отладки открывается для
   всех шести) и через консоль `Item.create({name, type: "…"})` — без ошибок; **талант** — с
   двумя склонностями сразу (`{"system.aptitudes": ["ws","bs"]}`): инвариант «ровно две»
   умолчания не имеет (кейс 36 — и **различные**: `["ws","ws"]` — отказ).
2. Оружию задать особенность и перезарядку «2 ПД» через предусмотренные вводы/консоль;
   `item.weaponProfile()` показывает `reload: 2`, `traits: {reliable: true}`,
   `quality: "common"`; у лазгана `system.damage.formula` = «1к10+3».
3. Неизвестная особенность: `item.update({"system.qualities.notAQuality": null})` — ошибка,
   ключ не появляется (Q-262 B1).
4. **R1:** `item.update({"system.qualities.toString": null})` — ошибка «неизвестная
   особенность» (наследуемое имя не id реестра); правило
   `item.update({"system.rules": [{type: "toString", selector: "test", value: 1}]})` и селектор
   `characteristic:toString` / `skill:constructor` — ошибки.
5. Флак-броня `best`, ОБ 3, торс: `corrosion.body = 3`, затем качество `common` — `body` в
   `erased` в том же обновлении; вернуть `best` — `body` остаётся в `erased` (D-049).
6. `erased: ["head"]` при `locations: ["body"]` — ошибка, данные прежние.
7. Талант: создание/обновление с числом склонностей ≠ 2 — отказ; на персонаже со
   склонностями `[general, ws, finesse]` `talent.system.cost` = 300 (Таблица 3-18), без
   совпадений — 600; у NPC и без владельца `cost === null` (кейсы 15–17).
8. Боеприпасы: `catalogId: null` и `"flash"` — принимаются; `"xyz"` — отказ.
9. Строгий вход: `weight: -1/null`, `quantity: 1.5`, правило с неизвестным типом и селектор
   `weapon:group:las` — ошибки.

**Актёры (`OW-DATA-ACTOR` п. 8):**

10. Создать персонажа и NPC через интерфейс и `Actor.create({name, type})` — без ошибок, у
    персонажа все умения с рангом 0.
11. `actor.update({"system.skills.notASkill": {rank: 1}})` — ошибка, ключ не появился.
12. **R1:** `actor.update({"system.skills.toString": {rank: 1}})` — ошибка «неизвестное
    умение»; `actor.update({"system.aptitudes": ["constructor", "ws"]})` — ошибка
    «неизвестная склонность» (наследуемые имена не id реестров).
13. `actor.update({"system.wounds.max": 5})` при `damage 8` — ошибка, значение не изменилось.
14. Два доспеха на торс с одинаковым слоем (шкуры ОБ 1 примитивная, флак ОБ 3 флак) —
    `armourAP.body` = 3, атака по торсу работает.
15. NPC: статблок `body 3`, шлем `head 2` — `armourAP` торс 3, голова 2.
16. Специализация «Общие знания (Имперская Гвардия)» ранг 1, затем удаление оператором v14 —
    удаление сохраняется, ошибок нет.
17. `actor.update({"system.aptitudes": ["general", "notAnAptitude"]})` — ошибка, склонности
    прежние (неверный элемент не отброшен молча).
18. Атака среза (стрелковая и ближняя) по персонажу и NPC работает как в сборке 0.1.3; в
    листе предмета — выбор перезарядки (weapon) и минимальные поля gear/ammo/talent/trait.

## Ответ аналитика

Код принят (`bdb942e4`, из `arena/b2e1a170-only-war@cf96f5c`), `npm run -s check` — 1499/1499.

**Процесс:** ветка исполнителя не была синхронизирована с веткой аналитика (общий предок `5c12843e`). В коммите лежали карточки `OW-DATA-ITEM`/`OW-DATA-ACTOR` без правок D-149 (кейсы 36–38, ACTOR 32, отложенный кейс 30). При импорте я взял из карточек только строки журнала. **Перед каждой задачей выполняй шаг 1 «Порядка для исполнителя»** — синхронизацию и проверку `git diff`.

Ревью Q-271 нашло ещё два дефекта C-074: `Set` на листе персонажа и `Item.sort`. Они в C-081. Единый чек-лист этого отчёта пользователь пройдёт после C-081, дополненный её пунктами. Повторное ревью C-079 и C-081 — Q-273.
