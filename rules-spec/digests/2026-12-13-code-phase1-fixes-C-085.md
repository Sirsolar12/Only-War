# Отчёт кода — правки по ревью Q-273 (C-085, фаза 1)

Задача C-085 (`.agents/CODE_QUEUE.md` § C-085): правки по отчёту ревью
`rules-spec/digests/2026-12-11-code-rereview-phase1-C-079-C-081.md` (Q-273, R1–R3) с «Ответом
аналитика», решение по R3 — **D-151**. Карточки: `OW-DATA-ITEM`, `OW-DATA-ACTOR`. Механика не
менялась; существующие ожидания тестов не правились. Статус карточек и их формализация не менялись
(в «Журнал» обеих карточек добавлена строка «Код (C-085)»).

## Вердикт

**готово** — `npm run -s check` зелёный (1623/1623), `npm test` зелёный (1623/1623); механика
неизменна, дефекты R1/R3 закрыты, единый чек-лист переписан целиком (R2).

## Файлы

- `system/module/config.mjs` — `dict` строит **словарь без прототипа** (`Object.assign(Object.create(null), …)`); все `CONFIG.OW.*` — proto-free.
- `system/module/data/actor/character.mjs` — `prepareDerivedData()`: `Object.hasOwn(SKILLS, id)` в цикле `nextCost` (R1).
- `tests/helpers/ow-foundry.mjs` — `checkValue` для `StringField`/`HTMLField`: худший случай `_isValidChoice` — `value in choices` (D-151/R3).
- `tests/foundry/data-item.test.mjs` — регрессия R3 (все словарные `choices` предметов).
- `tests/foundry/data-actor.test.mjs` — регрессия R1 (`prepareDerivedData` с `skills.toString`/`constructor`) + R3 (`character.aptitudes`).
- `rules-spec/foundry/OW-DATA-ITEM.md`, `rules-spec/foundry/OW-DATA-ACTOR.md` — «Журнал»: строка «Код (C-085)».
- `rules-spec/digests/2026-12-13-code-phase1-fixes-C-085.md` — этот отчёт.

## Экспорты

Новых экспортов нет. Изменения внутри существующих:
- `config.mjs` `dict` (внутренняя) — теперь возвращает `Object.create(null)`-словарь; значения по-прежнему `{ label, abbr? }` (заморожены).
- `CharacterData.prepareDerivedData` (`@rule OW-DATA-ACTOR` §5.6) — добавлена проверка собственного ключа перед `SKILLS[id]`.
- `ow-foundry.mjs` `checkValue` (`@internal`) — ветка словарей `choices` эмулирует `value in choices`.

Побочный эффект для потребителей `CONFIG.OW.*`: словари теперь **без прототипа**. Все существующие
вызовы (`Object.keys`/`Object.entries`/`Object.hasOwn`/прямое чтение `CONFIG.OW.X[id].label`) безопасны;
проверено единственное место формирования выборов форм — `system/only-war.mjs` (через `Object.entries`,
работает на null-proto). Наследуемые имена `toString`/`constructor` перестали быть ключами реестров —
это и есть цель D-149/D-151, и это **улучшение**, а не регрессия.

## Соответствие кейсов тестам

- **R1 (Q-273 R1, D-149):** `tests/foundry/data-actor.test.mjs` —
  `OW-DATA-ACTOR R1 (C-085, D-149): prepareDerivedData пропускает унаследованные ключи skills (toString/constructor) без броска`. Прямой вызов `CharacterData.prepareDerivedData()` на модели (без документного `try/catch` `OnlyWarActor`) с `skills.toString`/`skills.constructor` — не бросает, ключу не присваивается `nextCost`. Контрольная мутация «вернуть truthiness `SKILLS[id]`» падает на этом тесте.
- **R3 (Q-273 R3, D-151), предметы:** `tests/foundry/data-item.test.mjs` —
  `OW-DATA-ITEM R3 (C-085, D-151): словарные choices отвергают унаследуемые имена toString/constructor`. Для каждого словарного `choices` фазы 1 (`weapon.class`, `weapon.damage.type`, `armour.type`, `gear.availability`, `gear.craftsmanship`, `armour.locations`→`hitLocations`, `armour.erased`→`hitLocations`, `talent.aptitudes`, `rules[].type`→`ruleTypes`) `validateSystem(…, {… <поле>: "toString" | "constructor" …})` бросает `RangeError`; корректные значения по-прежнему принимаются.
- **R3 (Q-273 R3, D-151), актёр:** `tests/foundry/data-actor.test.mjs` —
  `OW-DATA-ACTOR R3 (C-085, D-151): character.aptitudes отвергает унаследуемые имена toString/constructor`. `validateSystem(CharacterData, charSystem({ aptitudes: ["toString","ws"] }))` и `["constructor","ws"]` — `RangeError`.
- **Мок (D-151/R3):** `tests/helpers/ow-foundry.mjs` — `checkValue` для `StringField`/`HTMLField` с dict-`choices` использует `value in choices` (худший случай рантайма v14). Контрольная мутация «вернуть `Boolean(choices?.[value])`» (старое поведение, пропускавшее унаследованные имена) падает на обоих R3-тестах.
- Существующие 1621 тест (включая ITEM 38 / ACTOR 32 по `validateKey`/`assertActorSystem`/`getSkillRank`) остаются зелёными — механика неизменна.

## Допущения

1. **Форма проверки choices.** Поведение `_isValidChoice` в рантайме v14 декларациями не подтверждено (Q-273). Исходим из худшего (`value in choices`, D-151): схема не должна зависеть от прототипа. Решение — словарь без прототипа (`Object.create(null)`), который отвергает унаследованные имена при **любой** реализации (`value in choices`, `choices[value] !== undefined`, `includes`). Это сохраняет форму карточек `choices: CONFIG.OW.X` без их правки.
2. **Объём правки `dict`.** Сделал proto-free **все** `CONFIG.OW.*`, а не только те, что используются как `choices` (weaponClasses/damageTypes/armourTypes/aptitudes/hitLocations/availability/craftsmanship/ruleTypes). Причина: единая точка, и все остальные (`skills`/`characteristics`/`weaponQualities`/`actionTypes`/`difficulties`) читаются только через `Object.keys`/`hasOwn`/`entries`/прямое свойство — безопасно под null-proto (проверено по `system/only-war.mjs`, `rules.mjs`, `weapon.mjs`, тестам). Если аналитик хочет ограничить proto-free только choices-словарями — правка локальна в `config.mjs`.
3. **`trait.category` и прочие array-`choices`** (`["creature","regiment","vehicle"]`, `["scene","session"]`, `[5,10]`, `[…MODES]`, `Object.keys(AMMO_CATALOG)`) уже были массивами собственных id — R3 вне объёма, не трогал.
4. **Строка-метка отчёта** `<!-- review-claim: в работе -->` из заглушки удалена (требование «без строки-метки»).

## Вопросы к карточке

Нет. Карточки `OW-DATA-ITEM`/`OW-DATA-ACTOR` не менялись, кроме строки «Код (C-085)» в «Журнал». Дефекты R1/R3 полностью покрыты цитатами из Q-273 и решением D-151.

## Не реализовано

Нет. Закрыты R1, R2, R3.

## Проверки

- `npm ci --silent` — успешно (lockfile present).
- `npm run -s check` — **1623/1623** тестов, eslint без ошибок; i18n **337** ключей (OK); таблицы **31** (OK); карточек 56 (verified 2, implemented 54). Три предупреждения `нет keywords` на `OW-DATA-ACTOR.md`/`OW-DATA-ITEM.md`/`OW-UI-ATTACK-SLICE.md` — **предсуществующие** (метаданные карточек, не связаны с правкой; финальный статус проверки `OK`).
- `npm test` — **1623/1623** (pass 1623, fail 0).

## Единый чек-лист ручной проверки Foundry (R2, переписан целиком)

Объединяет чек-листы C-079 (`2026-12-11-code-phase1-fixes-C-079.md`, пп. 1–18) и дополнения C-081
(`2026-12-11-code-phase1-actor-fixes-C-081.md`, пп. 19–21). Каждая команда — **полная**, выполняется
как есть в консоли разработчика v14 (top-level `await` поддерживается). Свежий мир (миграций нет —
D-147). Талант требует ровно две **различные** склонности сразу (`system.aptitudes`), иначе — отказ
(кейс 36; `["ws","ws"]` — отказ как неразличные).

**Предметы (`OW-DATA-ITEM` п. 8):**

1. Создать предмет каждого из шести типов через консоль (талант — сразу с двумя различными склонностями):
   ```js
   await Item.create({ name: "Лазган М36", type: "weapon", system: { class: "basic", range: 100, rof: { single: true, semi: 0, full: 0 }, damage: { n: 1, s: 10, flat: 3, type: "energy" }, pen: 0, clip: { value: 60, max: 60 }, jammed: false, reload: { type: "full", count: 2 }, qualities: { reliable: null }, quantity: 1, weight: 4, availability: "common", craftsmanship: "common", equipped: true, rules: [] } });
   await Item.create({ name: "Флак-жилет", type: "armour", system: { ap: 3, locations: ["body"], type: "flak", layer: 1, corrosion: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 }, erased: [], quantity: 1, weight: 8, availability: "average", craftsmanship: "common", rules: [] } });
   await Item.create({ name: "Рация", type: "gear", system: { quantity: 1, weight: 1, availability: "common", craftsmanship: "common", equipped: false, rules: [] } });
   await Item.create({ name: "Граната", type: "ammo", system: { quantity: 1, weight: 0.5, availability: "common", craftsmanship: "common", equipped: false, catalogId: null, rules: [] } });
   const talent = await Item.create({ name: "Тестовый талант", type: "talent", system: { tier: 1, aptitudes: ["ws", "bs"], prerequisites: "", specialization: "", stackable: false, rules: [] } });
   await Item.create({ name: "Тестовая черта", type: "trait", system: { category: "creature", value: null, rules: [] } });
   ```
   Проверка дубля — отдельным `update` уже созданного таланта (без `system.aptitudes` при создании, или с ≠2, или с повтором — отказ, кейс 36):
   ```js
   await talent.update({ "system.aptitudes": ["ws", "ws"] }); // ожидается отказ (повтор — неразличные склонности)
   ```
2. Оружию задать особенность и перезарядку «2 ПД» через консоль:
   ```js
   const w = await Item.create({ name: "Лазган М36", type: "weapon", system: { class: "basic", range: 100, rof: { single: true, semi: 0, full: 0 }, damage: { n: 1, s: 10, flat: 3, type: "energy" }, pen: 0, clip: { value: 60, max: 60 }, jammed: false, reload: { type: "full", count: 2 }, qualities: {}, quantity: 1, weight: 4, availability: "common", craftsmanship: "common", equipped: true, rules: [] } });
   await w.update({ "system.qualities.reliable": null, "system.reload": { type: "full", count: 2 } });
   // w.system.weaponProfile().reload === 2, w.system.qualities.traits/reliable === true, quality "common";
   // у лазгана w.system.damage.formula === "1к10+3"
   ```
3. Неизвестная особенность — ошибка, ключ не появляется (Q-262 B1):
   ```js
   await w.update({ "system.qualities.notAQuality": null }); // ошибка «неизвестная особенность оружия»
   ```
4. **R1:** наследуемые имена не id реестра:
   ```js
   await w.update({ "system.qualities.toString": null });   // ошибка «неизвестная особенность»
   await w.update({ "system.rules": [{ type: "toString", selector: "test", value: 1, mode: "always" }] }); // ошибка типа правила
   await w.update({ "system.rules": [{ type: "modifier", selector: "characteristic:toString", value: 1, mode: "always" }] }); // ошибка селектора
   await w.update({ "system.rules": [{ type: "modifier", selector: "skill:constructor", value: 1, mode: "always" }] });      // ошибка селектора
   ```
5. Флак-броня `best`, ОБ 3, торс; `corrosion.body = 3`, затем качество `common` в том же обновлении; вернуть `best`:
   ```js
   const a = await Item.create({ name: "Флак-жилет", type: "armour", system: { ap: 3, locations: ["body"], type: "flak", layer: 1, corrosion: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 }, erased: [], quantity: 1, weight: 8, availability: "average", craftsmanship: "common", rules: [] } });
   await a.update({ "system.corrosion.body": 3, "system.craftsmanship": "best" }); // body попадает в erased
   await a.update({ "system.craftsmanship": "common" }); // body остаётся в erased (D-049)
   ```
6. `erased: ["head"]` при `locations: ["body"]` — ошибка (D-049):
   ```js
   await a.update({ "system.erased": ["head"] }); // ошибка «erased вне locations», данные прежние
   ```
7. Талант: число склонностей ≠ 2 при создании/обновлении — отказ; стоимость на персонаже:
   ```js
   const t2 = await Item.create({ name: "Талант2", type: "talent", system: { tier: 1, aptitudes: ["ws", "bs"], prerequisites: "", specialization: "", stackable: false, rules: [] } });
   await t2.update({ "system.aptitudes": ["ws"] });        // отказ (ровно две)
   await t2.update({ "system.aptitudes": ["ws", "ws"] });   // отказ (неразличные)
   // на персонаже со склонностями [general, ws, finesse]: t2.system.cost === 300 (Таблица 3-18); без совпадений — 600; у NPC и без владельца cost === null (кейсы 15–17)
   ```
8. Боеприпасы:
   ```js
   const am = await Item.create({ name: "Граната", type: "ammo", system: { quantity: 1, weight: 0.5, availability: "common", craftsmanship: "common", equipped: false, catalogId: null, rules: [] } });
   await am.update({ "system.catalogId": "flash" }); // принято
   await am.update({ "system.catalogId": "xyz" });    // отказ (неизвестный id)
   ```
9. Строгий вход:
   ```js
   await w.update({ "system.weight": -1 });            // отказ
   await w.update({ "system.weight": null });          // отказ (nullable: false)
   await w.update({ "system.quantity": 1.5 });         // отказ (дробное)
   await w.update({ "system.rules": [{ type: "bogus", selector: "test", value: 1, mode: "always" }] }); // отказ типа
   await w.update({ "system.rules": [{ type: "modifier", selector: "weapon:group:las", value: 1, mode: "always" }] }); // отказ селектора
   ```

**Актёры (`OW-DATA-ACTOR` п. 8):**

10. Создать персонажа и NPC через консоль (у персонажа все умения с рангом 0):
    ```js
    const pc = await Actor.create({ name: "Солдат", type: "character", system: { characteristics: Object.fromEntries(["ws","bs","s","t","ag","int","per","wp","fel"].map(k => [k, { base: 25, advance: 0, modifier: 0, unnatural: 0 }])), wounds: { max: 10, damage: 0, crit: 0 }, fatigue: 0, size: 4, skills: {}, aptitudes: ["general"], armour: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 } } });
    const npc = await Actor.create({ name: "Ксенос", type: "npc", system: { characteristics: Object.fromEntries(["ws","bs","s","t","ag","int","per","wp","fel"].map(k => [k, { base: 25, advance: 0, modifier: 0, unnatural: 0 }])), wounds: { max: 10, damage: 0, crit: 0 }, fatigue: 0, size: 4, skills: {}, named: false, armour: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 } } });
    ```
11. Неизвестное умение при обновлении — ошибка, ключ не появился:
    ```js
    await pc.update({ "system.skills.notASkill": { rank: 1, modifier: 0, specialities: {} } }); // ошибка «неизвестное умение»
    ```
12. **R1:** наследуемые имена не id реестров:
    ```js
    await pc.update({ "system.skills.toString": { rank: 1, modifier: 0, specialities: {} } });      // ошибка «неизвестное умение»
    await pc.update({ "system.aptitudes": ["constructor", "ws"] });                                   // ошибка «неизвестная склонность»
    ```
13. `wounds.damage 8`; обновление только `wounds.max 5` — ошибка, значение не изменилось:
    ```js
    await pc.update({ "system.wounds.max": 5 }); // ошибка «больше wounds.max», max остался 10
    ```
14. Два доспеха на торс с одинаковым слоем (шкуры ОБ 1 примитивная, флак ОБ 3 флак):
    ```js
    // надеть на персонажа две брони: flak (ap 3, body, type flak, layer 0) и hides (ap 1, [rightArm,leftArm,body], type primitive, layer 0)
    // armourAP.body === 3; атака по торсу работает
    ```
15. NPC: статблок `body 3`, шлем `head 2`:
    ```js
    // у npc броня: статблок body 3, helmet head 2 → armourAP торс 3, голова 2
    ```
16. Специализация «Общие знания (Имперская Гвардия)» ранг 1, затем удаление оператором v14:
    ```js
    await pc.update({ "system.skills.commonLore": { rank: 0, modifier: 0, specialities: { imperialGuard: { label: "Имперская Гвардия", rank: 1, modifier: 0 } } } });
    await pc.update({ "system.skills.commonLore": { "==specialities": {} } }); // или -=imperialGuard ниже
    await pc.update({ "system.skills.commonLore.specialities": { "-=imperialGuard": null } }); // удаление сохраняется, ошибок нет
    ```
17. Неверный элемент `aptitudes` не отброшен молча:
    ```js
    await pc.update({ "system.aptitudes": ["general", "notAnAptitude"] }); // ошибка «неизвестная склонность», склонности прежние
    ```
18. Атака среза (стрелковая и ближняя) по персонажу и NPC работает как в сборке 0.1.3; в листе предмета — выбор перезарядки (weapon) и минимальные поля gear/ammo/talent/trait.

**Дополнения C-081 (пользователь проходит после C-081):**

19. Открыть debug-лист `character` с инициализированным `aptitudes: Set` — ошибок нет, отмеченные склонности соответствуют данным; отметить/снять склонность — сохранение меняет набор (форма отдаёт массив — допустимый набор; кейс 31 фильтрует неверный элемент с ошибкой).
20. К пункту 14: два доспеха с одинаковым `system.layer: 0`, но `Item.sort` 100/200 и обратным порядком id в коллекции — `armourPieces()`/`sliceView().armour` дают слои 0/1 по `Item.sort` (шкуры внутренние при меньшем `sort`), затем `armourAP` и атака по зоне.
21. К пункту 16: замена вложенного значения через `Actor.update` — `actor.update({ "system.skills.commonLore": { "==specialities": { imperialCult: { label: "Имперский культ", rank: 1, modifier: 0 } } } })` — `specialities` заменена целиком, `imperialGuard` исчезла, ошибок нет (поведение `==` подтверждается рантаймом; офлайн-мок эмулирует обе deprecated-формы).

Через настоящий `Actor.update`/`Item.update` (создание/сохранение/откат) обвязка документное API по-прежнему не эмулирует — конечное сохранение и откат остаются за пунктами 1, 4, 5, 6, 11–13, 16, 19–21 чек-листа (ручная проверка, D-145).

## Примечание исполнителя (было ошибочно озаглавлено «Ответ аналитика»)

Код готов к импорту в ветку аналитика (`arena/4f81e741-only-war`). Повторное ревью — Q-276. Файлы
задачи запушены отдельным коммитом; в «Журнал» обеих карточек — строка «Код (C-085)».

## Ответ аналитика

Импортировано коммитом `b1a4314f`. Проверка зелёная, сборка для разработки успешна. Повторное ревью — Q-276, снимок `b1a4314f`.
- `dict` без прототипа для всех `CONFIG.OW.*` — принято. Q-276 проверит шаблоны листов и все места, где у словарей вызываются методы прототипа.
- **Замечание:** раздел «Ответ аналитика» пишет только аналитик. Исполнитель в своём отчёте его не создаёт.
