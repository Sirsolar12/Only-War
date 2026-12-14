# C-091: код D-155 (талант через интерфейс) и итоговый чек-лист ручной проверки phase-1

**Статус:** отчёт-код + итоговый чек-лист (переписан целиком). Основа чек-листа —
`rules-spec/digests/2026-12-14-code-phase1-checklist-C-087.md` (пп. 1–21), все требования C-087 к
блокам действуют; исправления — ревью Q-278 (№1–5) и D-155.
**Карточки:** `rules-spec/foundry/OW-DATA-ITEM.md` (п. 6, кейсы 39–40), `rules-spec/foundry/OW-DATA-ACTOR.md`
(п. 8). Снимок: HEAD ветки аналитика на момент взятия (`2448a9a`).
**Решения:** D-013…D-155 — правила; D-145 (агенты Foundry не запускают — ручная проверка),
D-147 (свежий мир, миграций нет), D-155 (склонности 0 или 2, два select, кейсы 39–40).

## 1. Код по D-155

1. **Схема** `system/module/data/item/talent.mjs:31–32`: у `ArrayField` снят `min: 2`
   (`initial: []`, `max: 2` остаётся) — пустой Create Item создаёт талант; `choices` и `required`
   без изменений.
2. **Инвариант** `system/module/data/model-checks.mjs:45–56`: длина 0 — ок (строка 47), иначе
   прежние проверки: длина ≠ 2 → отказ (сообщение «ровно две склонности, не N» — кейсы 18/27/32
   и regex `model-checks.test.mjs` сохранены), неизвестная склонность (строка 51), повтор
   (строки 53–54). Кейсы 36/38 не менялись.
3. **Лист таланта**: `system/templates/item/debug-sheet.hbs:91–92` — два
   `<select name="system.aptitudes.0/.1">` с пустым вариантом «—»; контекст
   `aptitudeChoices`/`aptitude0`/`aptitude1` — `debug-item-sheet.mjs:93–101` (подписи
   локализованы контекстом, пустой вариант без ключа локализации).
4. **Отправка формы** `debug-item-sheet.mjs:115–131`: `_prepareSubmitData` (синхронный хук
   ApplicationV2, без исключений) → чистая `prepareAptitudes(v0, v1)` (`debug-item-sheet.mjs:23–28`):
   одна выбранная → `undefined` (ключ не уходит, на документе остаётся `[]`), ни одной → `[]`,
   две → массив. Обрабатывает и плоские ключи формы, и расширение суперкласса.
5. **Стоимость** не менялась: талант вне актёра — `cost null` (`talent.mjs:47–51`), строка 0
   Таблицы 3-18 (`talentCost(0, tier) = 600`) действует только у таланта на персонаже — кейсы 15–17
   без изменений.
6. **Языки**: подпись поля — «Склонности (0 или 2)» / «Aptitudes (0 or 2)»
   (`system/lang/ru.json:639`, `system/lang/en.json:639`).
7. **Кейс 39** (`tests/foundry/data-item.test.mjs`): `validateSystem(Model, {})` для всех 6 типов
   предметов; талант без актёра — `aptitudes []`, `cost null`. В `tests/foundry/data-actor.test.mjs`:
   оба типа актёров с пустым `system`.
8. **Кейс 40** (`tests/foundry/slice-templates.test.mjs`): `prepareAptitudes` (все ветки), рендер
   двух select с пустым вариантом и selected-состояниями, `_prepareSubmitData` офлайн (одна —
   ключа нет; ни одной — `[]`; две — массив).

**Изменённые ожидания (разрешение D-155, кейс 39):** только два —
`tests/data/model-checks.test.mjs:35` (`[]` был отказ → принят) и `:37` (отсутствие поля → `[]` →
принят). Ни одно другое ожидание не правилось: кейсы 18 (`["ws"]`), 27 (update → 1), 32 (неизвестная),
36 (повтор), 38 (наследуемое имя) по-прежнему отказывают; `tests/foundry/data-item.test.mjs:324`
(update `["ws"]` → отказ) и `:445` (три элемента → отказ) не менялись.

## 2. Исправления по Q-278 №1–5 и D-155 (к блокам C-087)

1. **Все пути импортов в блоках** — `/systems/only-war/module/…` (без второго `system/`), D-155:
   блоки п. 14, 18, 20 (`attack-flow.mjs`), новые сверки п. 14/20 (`armour.mjs`, `penetration.mjs`).
2. **п. 1а (новый, Q-278 №1):** ручное Create Item шести типов с именами `UI-*`; блок проверяет
   существование и верный тип; у `UI-талант` — `aptitudes = []` и `cost null`; затем на листе
   пользователь выбирает две склонности — блок ждёт ≤120 с (с подсказкой) и проверяет массив из
   двух; отдельно — выбор одной склонности не вызывает ошибки (форма сохраняет `tier`) и не
   сохраняется; очистка (п. 22) удаляет всё с префиксом `UI-`.
3. **п. 10 (Q-278 №2):** набор ключей `skills` **равен** `Object.keys(CONFIG.OW.skills)`
   (длина равна + каждый ключ из словаря), а не `>= 25`.
4. **п. 19 (Q-278 №3):** без API-обновлений: блок только запоминает исходный набор и ждёт ≤120 с,
   пока пользователь отметит на листе «Дальний бой» (`bs`) и сохранится, затем ждёт снятия —
   набор равен исходному.
5. **п. 20 (Q-278 №4):** две конфигурации **без сравнения id**: шкуры `sort 100` / флак `200` →
   шкуры внутренние; затем шкуры `200` / флак `100` → флак внутренний; каждая через
   `armourPieces()` и `sliceView().armour`.
6. **пп. 14 и 20 (Q-278 №5):** броня на цели — атакует «Ксенос» встроенным стрелковым оружием по
   «Солдату»; блок проверяет попадание в `body` (промах или другая зона → понятное сообщение
   «повторите блок»); затем пользователь на карточке атаки выбирает защиту **«Без защиты»**
   (третья кнопка блока «Защита», `data-defence="take"`); блок ждёт сообщение урона с
   `attackMessageId` атаки ≤120 с; проверяет: зона `body`, `dealt` равен `resolveArmourHit(...)`
   с теми же аргументами, что в `attack-slice.mjs` (`resolveDamage`), и `pieces: pc.sliceView().armour`;
   импорт движка тем же путём `/systems/only-war/module/data/armour.mjs`.
7. **п. 7 (D-155):** консольный путь — создание таланта с `aptitudes: []` принято (новая строка
   блока), отказы `["ws"]`/3 элемента/повтор/неизвестная — прежние; номера строк инварианта и
   `prepareDerivedData` обновлены.
8. Исправления R2 из C-087 (Q-276, все 7) сохранены в блоках без изменений.

## 3. Покрытие п. 8 обеих карточек и дополнений

| Пункт чек-листа | Что покрывает |
|---|---|
| 1 | OW-DATA-ITEM п. 8: консольное создание шести типов + лист отладки всех шести; отказ при повторе склонности таланта (кейс 36) |
| 1а | Q-278 №1 / D-155: Create Item `UI-*` ×6, талант `aptitudes []` + `cost null`, два select (две склонности ≤120 с; одна — не сохраняется и без ошибки), очистка `UI-` |
| 2 | OW-DATA-ITEM п. 8: «оружию особенность и перезарядка "2 ПД" — сохраняются» (кейсы 8–9), `damage.formula` |
| 3 | OW-DATA-ITEM п. 2: неизвестная особенность — отказ, ключ не появился (Q-262 B1, кейс 10) |
| 4 | OW-DATA-ITEM п. 7 + дополнение C-079 (R1): наследуемые имена не id реестров |
| 5 | OW-DATA-ITEM п. 8: «best + коррозия торса 3 → common — торс в erased, снова best — торс остаётся» (D-049) |
| 6 | OW-DATA-ITEM п. 8 (инварианты): `erased ⊆ locations` (кейс 13) |
| 7 | OW-DATA-ITEM п. 8: 0 или 2 различные склонности таланта + производная `cost` (кейсы 15–17, 33–36, D-155) |
| 8 | OW-DATA-ITEM п. 5: `catalogId` null / `flash` / `xyz` (кейс 14) |
| 9 | OW-DATA-ITEM п. 1/7: строгий вход `weight`/`quantity`, `validateRule` |
| 10 | OW-DATA-ACTOR п. 8 п. 1: персонаж и NPC через интерфейс и `Actor.create`; набор ключей `skills` равен `Object.keys(CONFIG.OW.skills)` (Q-278 №2) |
| 11 | OW-DATA-ACTOR п. 8 п. 2: `skills.notASkill` — отказ, ключа нет |
| 12 | OW-DATA-ACTOR п. 8 п. 2 + C-079 (R1): `skills.toString`, `aptitudes` с наследуемым именем |
| 13 | OW-DATA-ACTOR п. 8 п. 3: `damage 8` + `max 5` — отказ, данные прежние |
| 14 | OW-DATA-ACTOR п. 8 п. 4 + Q-278 №5: две брони на «Солдате», атака «Ксеноса» в торс, защита «Без защиты», `dealt == resolveArmourHit(...)`, `pieces = sliceView().armour` |
| 15 | OW-DATA-ACTOR п. 8 п. 5: статблок NPC `body 3` + шлем `head 2` |
| 16 | OW-DATA-ACTOR п. 8 п. 7: специализация ранга 1 и удаление ключа оператором `-=` |
| 17 | OW-DATA-ACTOR п. 8 п. 8: `aptitudes` с неизвестным элементом — отказ, склонности прежние |
| 18 | OW-DATA-ACTOR п. 8 п. 6: атаки среза — стрелковая и ближняя, по персонажу и NPC; листы предметов |
| 19 | Дополнение C-081 п. 19 + Q-278 №3: лист с `aptitudes` без API-обновлений; «Дальний бой» (bs) отметка/снятие, возврат к исходному набору |
| 20 | Дополнение C-081 п. 20 + Q-278 №4/№5: две конфигурации `sort` без id (шкуры/флак внутренние), `armourAP`, атака по цели с проверкой урона |
| 21 | Дополнение C-081 п. 21: полная замена вложенного значения оператором `==` |
| 22 | Очистка: удаляет всё созданное чек-листом, включая предметы `UI-*` |

---

## Как пользоваться

- Свежий мир без миграций (D-147); консоль разработчика Foundry v14; GM-пользователь.
- Каждый пункт — **один блок**: копируется целиком в новую вкладку консоли либо выполняется после
  указанных пунктов (у каждого блока явно написано: «Вкладка: новая» или «Вкладка: продолжение п. N»).
  Все переменные объявлены `var` в том же блоке (повторный запуск в той же вкладке безопасен) либо
  берутся по имени документа (`game.actors.getName` / `game.items.getName`).
- Результат каждой проверки — только выражение: `console.assert(…)` (или вывод значения). Строка
  `Assertion failed: …` в консоли = провал пункта. Ожидания никогда не описаны одним комментарием.
- Для каждого ожидаемого значения указаны функция и строка кода, которая его даёт.
- Ручные шаги интерфейса помечены «Ручной шаг» и выполняются **до** блока пункта.
- `await` верхнего уровня в консоли v14 работает; `startAttack` не экспортируется в `game`, поэтому
  блоки атак импортируют модуль динамически: `await import("/systems/only-war/…")`.
## Чек-лист

### п. 1 — Предметы шести типов (OW-DATA-ITEM п. 8)

**Вкладка:** новая (всё объявлено в блоке).
**Ручной шаг:** создание через интерфейс (Create Item) — обязательный путь проверяется в **п. 1а**
(Q-278 №1); здесь — консольный путь того же кода схемы и лист отладки всех шести типов.

```js
var six1 = [
  ["Лазган М36", "weapon", { class: "basic", range: 100, rof: { single: true, semi: 0, full: 0 }, damage: { n: 1, s: 10, flat: 3, type: "energy" }, pen: 0, clip: { value: 60, max: 60 }, jammed: false, reload: { type: "full", count: 2 }, qualities: {}, quantity: 1, weight: 4, availability: "common", craftsmanship: "common", equipped: true, rules: [] }],
  ["Флак-жилет", "armour", { ap: 3, locations: ["body"], type: "flak", layer: 1, corrosion: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 }, erased: [], quantity: 1, weight: 8, availability: "average", craftsmanship: "common", rules: [] }],
  ["Рация", "gear", { quantity: 1, weight: 1, availability: "common", craftsmanship: "common", equipped: false, rules: [] }],
  ["Граната", "ammo", { quantity: 1, weight: 0.5, availability: "common", craftsmanship: "common", equipped: false, catalogId: null, rules: [] }],
  ["Тестовый талант", "talent", { tier: 1, aptitudes: ["ws", "bs"], prerequisites: "", specialization: "", stackable: false, rules: [] }],
  ["Тестовая черта", "trait", { category: "creature", value: null, rules: [] }],
];
for (var s1 of six1) await Item.create({ name: s1[0], type: s1[1], system: s1[2] });
console.assert(six1.every(x => !!game.items.getName(x[0])), "предметы шести типов созданы");
var w = game.items.getName("Лазган М36");
console.assert(w.weaponProfile().reload === "full" && !("reliable" in w.weaponProfile().traits), "reload по умолчанию full, особенность ещё не задана");
console.assert(w.system.damage.formula === "1к10+3", "damage.formula = 1к10+3");
var talent = game.items.getName("Тестовый талант");
console.assert(talent.system.aptitudes.length === 2 && new Set(talent.system.aptitudes).size === 2, "талант: две различные склонности приняты");
var dupThrew = false;
try { await talent.update({ "system.aptitudes": ["ws", "ws"] }); } catch { dupThrew = true; }
console.assert(dupThrew, "обновление с повтором склонности отклонено");
console.assert(new Set(game.items.getName("Тестовый талант").system.aptitudes).size === 2, "склонности таланта не изменились");
for (var n1 of six1) { var d1 = game.items.getName(n1[0]); d1.sheet.render(true); console.assert(d1.sheet.rendered === true, "лист «" + n1[0] + "» открыт"); }
```

**Ожидания и источник:** шесть типов = `ITEM_TYPES` `system/module/data/model-checks.mjs:15`
(типы также зарегистрированы в `system/system.json` `documentTypes.Item`); `reload "full"` —
`WeaponData.defineSchema` `system/module/data/item/weapon.mjs:52–54` (`initial: "full"` строка 53);
`traits` пуст без `qualities` — `OnlyWarItem.weaponProfile` `system/module/documents/item.mjs:72–75`;
`damage.formula` — `WeaponData.prepareDerivedData` `system/module/data/item/weapon.mjs:78–79` через
`formatDamage` `system/module/data/item-damage.mjs:50` (кейс 7: «1к10+3»); две различные склонности —
`assertItemSystem` `system/module/data/model-checks.mjs:45–56` (длина 47–48, повтор 53–54; D-155: длина 0 пропускается строкой 47);
отказ обновления — тот же инвариант на пути `OnlyWarItem._preUpdate`
`system/module/documents/item.mjs:118–131` (`assertItemSystem` строка 131); листы всех шести типов —
`DebugItemSheet` `system/module/applications/sheets/debug-item-sheet.mjs:30`.

### п. 1а — Создание через интерфейс: шесть типов `UI-*` и два select склонности (Q-278 №1, D-155)

**Вкладка:** новая; выполняется после п. 1 (названия не пересекаются).
**Ручной шаг 1 (до блока):** в интерфейсе **Create Item** создайте шесть предметов БЕЗ заполнения
полей: `UI-оружие` (weapon), `UI-броня` (armour), `UI-снаряжение` (gear), `UI-боеприпас` (ammo),
`UI-талант` (talent), `UI-черта` (trait).

```js
var uiTypes1a = [["UI-оружие", "weapon"], ["UI-броня", "armour"], ["UI-снаряжение", "gear"], ["UI-боеприпас", "ammo"], ["UI-талант", "talent"], ["UI-черта", "trait"]];
for (var u1a of uiTypes1a) {
  var d1a = game.items.getName(u1a[0]);
  console.assert(!!d1a && d1a.type === u1a[1], u1a[0] + ": существует, тип " + u1a[1]);
}
var t1a = game.items.getName("UI-талант");
console.assert(Array.isArray(t1a.system.aptitudes) && t1a.system.aptitudes.length === 0, "UI-талант: aptitudes [] (склонности не заданы)");
console.assert(t1a.system.cost === null, "UI-талант: cost null (талант вне актёра)");
```

**Ожидания и источник:** шесть типов — `ITEM_TYPES` `system/module/data/model-checks.mjs:15`;
начальные значения без введённых полей — `initial` схем (`TalentData.defineSchema`
`system/module/data/item/talent.mjs:31–32` — `initial: []` и `max: 2` без `min`, D-155); прохождение
пустого `system` — инвариант `assertItemSystem` `model-checks.mjs:45–49` (длина 0 пропускается
строкой 47) + кейс 39 `tests/foundry/data-item.test.mjs` (все 6 типов) и
`tests/foundry/data-actor.test.mjs` (оба типа актёров); `cost null` вне актёра —
`TalentData.prepareDerivedData` `talent.mjs:47–51` (`null` строка 51).

**Ручной шаг 2 (продолжение):** откройте лист `UI-талант` и в двух select склонностей выберите
**две** (второй select — любую другую). Блок ждёт сохранения ≤120 с.

```js
var t1ab = game.items.getName("UI-талант");
var t01a = Date.now();
while (!(Array.isArray(t1ab.system.aptitudes) && t1ab.system.aptitudes.length === 2)) {
  if (Date.now() - t01a > 120000) throw new Error("UI-талант: две склонности не сохранились — повторите блок");
  ui.notifications.info("Лист «UI-талант»: выберите две склонности (оба select) — блок продолжится сам");
  await new Promise(r => setTimeout(r, 500));
  t1ab = game.items.getName("UI-талант");
}
var apt1a = [...t1ab.system.aptitudes];
console.assert(new Set(apt1a).size === 2, "сохранены две различные склонности: " + apt1a.join(","));
console.assert(apt1a.every(a => Object.hasOwn(CONFIG.OW.aptitudes, a)), "элементы — из CONFIG.OW.aptitudes");
console.assert(t1ab.system.cost === null, "cost по-прежнему null (мировой талант)");
```

**Ожидания и источник:** выборки контекста — `aptitudeChoices`/`aptitude0`/`aptitude1`
`debug-item-sheet.mjs:93–101`, два select в шаблоне — `system/templates/item/debug-sheet.hbs:91–92`
(пустой вариант «—» — `aptitudeChoices` строка 98); отправка формы — `_prepareSubmitData`
`debug-item-sheet.mjs:115–131` (нормализация строки 121 → `prepareAptitudes`
`debug-item-sheet.mjs:23–28`; две склонности — массив строки 126–129); две различные —
`model-checks.mjs:53–54` на пути `OnlyWarItem._preUpdate` `system/module/documents/item.mjs:118–131`
(`assertItemSystem` строка 131); подпись поля — «Склонности (0 или 2)» `system/lang/ru.json:639`;
оффлайн-покрытие логики и рендера — кейс 40 `tests/foundry/slice-templates.test.mjs`.

**Ручной шаг 3 (продолжение):** на том же листе уберите одну склонность (второй select — «—») и
**подтвердите форму сменой уровня** (tier 1 → 2): смена уровня — наблюдаемый признак успешной
отправки (сохранится и tier, и прежний набор склонностей).

```js
var t01b = Date.now();
while (game.items.getName("UI-талант").system.tier !== 2) {
  if (Date.now() - t01b > 120000) throw new Error("UI-талант: уровень не сохранился — повторите блок (оставьте одну склонность и поставьте tier 2)");
  ui.notifications.info("Лист «UI-талант»: оставьте ОДНУ склонность и поставьте уровень 2 — блок продолжится сам");
  await new Promise(r => setTimeout(r, 500));
}
var t1ac = game.items.getName("UI-талант");
console.assert(t1ac.system.tier === 2, "форма отправилась без ошибки: tier 2 сохранён");
console.assert([...t1ac.system.aptitudes].join(",") === apt1a.join(","), "одна склонность НЕ сохранена: " + [...t1ac.system.aptitudes].join(","));
```

**Ожидания и источник:** одна выбранная склонность не уходит в данные обновления —
`prepareAptitudes` возвращает `undefined` (`debug-item-sheet.mjs:23–28`, ветка строки 27) и ключ
`system.aptitudes` не формируется (`_prepareSubmitData` `debug-item-sheet.mjs:121–129`); отправка
без ошибок — хук синхронный и не бросает (комментарий `debug-item-sheet.mjs:107`); сохранение
`tier` — обычный `update` на пути `OnlyWarItem._preUpdate` `item.mjs:118–133`; оффлайн-покрытие
обеих веток — кейс 40 (`_prepareSubmitData` офлайн, `slice-templates.test.mjs`).

### п. 2 — Особенность и перезарядка «2 ПД»: `multiFull` в create и в update

**Вкладка:** новая; требует выполненного п. 1 («Лазган М36»).

```js
var w = game.items.getName("Лазган М36");
console.assert(!!w, "лазган из п. 1 найден");
// путь update: особенность и «2 ПД» задаются обновлением
await w.update({ "system.qualities": { reliable: null }, "system.reload": { type: "multiFull", count: 2 } });
console.assert(w.weaponProfile().reload === 2, "update: reload = 2 (multiFull читает count)");
console.assert(w.weaponProfile().traits.reliable === true, "update: traits.reliable = true");
console.assert(w.weaponProfile().quality === "common", "update: quality = craftsmanship");
console.assert(w.system.damage.formula === "1к10+3", "update: damage.formula = 1к10+3");
// путь create: то же значение читается сразу при создании
var w2 = await Item.create({ name: "Лазган М36-2ПД", type: "weapon", system: { class: "basic", range: 100, rof: { single: true, semi: 0, full: 0 }, damage: { n: 1, s: 10, flat: 3, type: "energy" }, pen: 0, clip: { value: 60, max: 60 }, jammed: false, reload: { type: "multiFull", count: 2 }, qualities: { reliable: null }, quantity: 1, weight: 4, availability: "common", craftsmanship: "common", equipped: true, rules: [] } });
console.assert(w2.weaponProfile().reload === 2, "create: reload = 2");
console.assert(w2.weaponProfile().traits.reliable === true, "create: traits.reliable = true");
```

**Ожидания и источник:** `reload` в форме входа `reloadHalf`, `multiFull → count` —
`OnlyWarItem.weaponProfile` `system/module/documents/item.mjs:63–71` (ветка `multiFull` строка 67);
`traits = { <id>: X ?? true }` — `item.mjs:72–74`; `quality = craftsmanship` — `item.mjs:75`;
`damage.formula` — `weapon.mjs:78–79` + `item-damage.mjs:50`; схема `reload`/`qualities` —
`weapon.mjs:52–66` (валидация ключей `validateKey` 61–66).

### п. 3 — Неизвестная особенность оружия (Q-262 B1)

**Вкладка:** новая; требует п. 1.

```js
var w = game.items.getName("Лазган М36");
var t3 = false;
try { await w.update({ "system.qualities.notAQuality": null }); } catch { t3 = true; }
console.assert(t3, "неизвестная особенность отклонена");
console.assert(!Object.hasOwn(w.system.qualities, "notAQuality"), "ключ notAQuality не появился");
```

**Ожидания и источник:** `validateKey` `TypedObjectField` бросает `RangeError` —
`WeaponData.defineSchema` `system/module/data/item/weapon.mjs:59–66` (бросок строки 65); в v14
молчаливое `false` удалило бы ключ — поэтому именно `RangeError` (Q-262 B1, комментарий `weapon.mjs:57–58`).

### п. 4 — Наследуемые имена не id реестров (дополнение C-079, R1)

**Вкладка:** новая; требует п. 1.

```js
var w = game.items.getName("Лазган М36");
var cases4 = [
  { "system.qualities.toString": null },
  { "system.rules": [{ type: "toString", selector: "test", value: 1, mode: "always" }] },
  { "system.rules": [{ type: "modifier", selector: "characteristic:toString", value: 1, mode: "always" }] },
  { "system.rules": [{ type: "modifier", selector: "skill:constructor", value: 1, mode: "always" }] },
];
for (var c4 of cases4) {
  var t4 = false;
  try { await w.update(c4); } catch { t4 = true; }
  console.assert(t4, "отклонено: " + JSON.stringify(c4).slice(0, 90));
}
console.assert(!Object.hasOwn(w.system.qualities, "toString") && w.system.rules.length === 0, "данные прежние: qualities без toString, rules []");
```

**Ожидания и источник:** принадлежность реестру только собственным ключом —
`weapon.mjs:63–65` (`Object.hasOwn(CONFIG.OW.weaponQualities, …)`), `assertSelector`
`system/module/data/rules.mjs:53–85` (`characteristic:toString` — строка 57–59, `skill:constructor` —
строки 61–67, прочее — `fail` строка 84), `validateRule` `rules.mjs:87–91` (`rule.type`),
`assertItemSystem → assertRules` `model-checks.mjs:32` + `rules.mjs:131–133`; словари без
прототипа — `dict` `system/module/config.mjs` (D-149/D-151).

### п. 5 — Стирание коррозией: best → (коррозия 3 + common) → best (OW-DATA-ITEM п. 8, D-049)

**Вкладка:** новая (самодостаточный; переменная `a` пригодится в п. 6 — п. 6 выполняется в этой же вкладке).

```js
var a = await Item.create({ name: "Флак-жилет (стирание)", type: "armour", system: { ap: 3, locations: ["body"], type: "flak", layer: 1, corrosion: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 }, erased: [], quantity: 1, weight: 8, availability: "average", craftsmanship: "best", rules: [] } });
console.assert(new Set(a.system.erased).size === 0, "create (best, коррозии нет): erased пуст");
console.assert(a.armourPiece().quality === "best" && a.armourPiece().erased.length === 0, "armourPiece(): quality best, erased []");
// одно обновление: коррозия 3 и best→common вместе → permAP = 3 + 0 − 3 = 0 → зона стирается
await a.update({ "system.corrosion.body": 3, "system.craftsmanship": "common" });
console.assert(new Set(a.system.erased).has("body"), "после common + коррозия 3: body в erased");
// возврат качества: стёртая зона не восстанавливается без ремонта
await a.update({ "system.craftsmanship": "best" });
console.assert(new Set(a.system.erased).has("body"), "после возврата best: body остаётся в erased");
console.assert(a.armourPiece().erased.includes("body"), "armourPiece().erased: body остаётся");
```

**Ожидания и источник:** `permAP` (табличный ОБ + «высшее качество» +1 − коррозия) —
`system/module/data/armour.mjs:138–153` (best +1 и вычитание коррозии строки 151–152);
`syncErased` добавляет зону при `corrosion > 0 && permAP ≤ 0` и **никогда не удаляет** —
`armour.mjs:176–187` (цикл 184–186); фиксация на пути обновления — `OnlyWarItem._preUpdate`
`system/module/documents/item.mjs:123–129` (`changes.system.erased` строка 127); на создании —
`OnlyWarItem._preCreate` `item.mjs:99–106` (`syncErased` строка 104); форма `armourPiece()` —
`item.mjs:86–91` + `pieceFrom` `item.mjs:17–27` (`erased` строка 26, `quality` строка 24).

### п. 6 — `erased` вне `locations` — отказ (OW-DATA-ITEM п. 8, кейс 13)

**Вкладка:** продолжение п. 5 (та же вкладка, используется переменная `a`).

```js
var t6 = false;
try { await a.update({ "system.erased": ["head"] }); } catch { t6 = true; }
console.assert(t6, "erased вне locations отклонён");
console.assert(new Set(a.system.erased).has("body") && !new Set(a.system.erased).has("head"), "erased прежний: только body");
```

**Ожидания и источник:** инвариант `erased ⊆ locations` — `assertItemSystem`
`system/module/data/model-checks.mjs:39–40`; вызов на обновлении — `OnlyWarItem._preUpdate`
`item.mjs:131`; данные не меняются, потому что ошибка пробрасывается до сохранения —
`item.mjs:118–133` (комментарий `item.mjs:112–116`).

### п. 7 — Таланты: 0 или две склонности и производная `cost` (OW-DATA-ITEM п. 8, кейсы 15–17, 33–36, D-155)

**Вкладка:** новая (самодостаточный: носители создаются в блоке).

```js
// носитель-персонаж со склонностями для расчёта стоимости
var carrier = game.actors.getName("Талант-Носитель");
if (!carrier) carrier = await Actor.create({ name: "Талант-Носитель", type: "character" });
await carrier.update({ "system.aptitudes": ["general", "ws", "finesse"] });
console.assert([...carrier.system.aptitudes].join(",") === "general,ws,finesse", "носитель: склонности заданы");
var npcC = game.actors.getName("Талант-NPC");
if (!npcC) npcC = await Actor.create({ name: "Талант-NPC", type: "npc" });
// отказы при создании: длина ≠ 0 и ≠ 2, повтор, неизвестная склонность (D-155: длина 0 — ок)
for (var bad7 of [["ws"], ["ws", "bs", "ag"], ["ws", "ws"], ["ws", "notAnAptitude"]]) {
  var created7 = true;
  try { await Item.create({ name: "Талант-ошибки", type: "talent", system: { tier: 1, aptitudes: bad7, prerequisites: "", specialization: "", stackable: false, rules: [] } }); created7 = false; } catch (e) {}
  console.assert(created7, "создание aptitudes [" + bad7 + "] отклонено");
}
var t0p7 = await Item.create({ name: "Талант-пустой", type: "talent", system: { tier: 1, aptitudes: [], prerequisites: "", specialization: "", stackable: false, rules: [] } });
console.assert(t0p7.system.aptitudes.length === 0, "создание с aptitudes [] принято (D-155, кейс 39)");
var t2 = await Item.create({ name: "Талант2", type: "talent", system: { tier: 1, aptitudes: ["ws", "bs"], prerequisites: "", specialization: "", stackable: false, rules: [] } });
for (var badU7 of [["ws"], ["ws", "ws"]]) {
  var tU7 = false;
  try { await t2.update({ "system.aptitudes": badU7 }); } catch { tU7 = true; }
  console.assert(tU7, "обновление aptitudes [" + badU7 + "] отклонено");
}
// стоимость у владельца-персонажа: таланты встроены в носителя
var t300 = (await carrier.createEmbeddedDocuments("Item", [{ name: "Талант-300", type: "talent", system: { tier: 1, aptitudes: ["ws", "bs"], prerequisites: "", specialization: "", stackable: false, rules: [] } }]))[0];
var t600 = (await carrier.createEmbeddedDocuments("Item", [{ name: "Талант-600", type: "talent", system: { tier: 1, aptitudes: ["bs", "ag"], prerequisites: "", specialization: "", stackable: false, rules: [] } }]))[0];
console.assert(t300.system.cost === 300, "1 совпадение (ws) → cost 300");
console.assert(t600.system.cost === 600, "0 совпадений → cost 600");
// без владельца и на NPC → null
console.assert(t2.system.cost === null, "талант вне актёра: cost null");
var tNpc = (await npcC.createEmbeddedDocuments("Item", [{ name: "Талант-NPC-вложенный", type: "talent", system: { tier: 1, aptitudes: ["ws", "bs"], prerequisites: "", specialization: "", stackable: false, rules: [] } }]))[0];
console.assert(tNpc.system.cost === null, "талант на NPC: cost null");
```

**Ожидания и источник:** «0 или ровно две различные склонности, все из `CONFIG.OW.aptitudes`» (D-155) —
`assertItemSystem` `model-checks.mjs:45–56` (длина 47–48, неизвестная 51, повтор 53–54; длина 0 — ок, D-155);
`cost` считается **только** у таланта на актёре `character`: `TalentData.prepareDerivedData`
`system/module/data/item/talent.mjs:47–56` (`parent?.actor` строка 48, `null` строка 51, формула
строка 55; при `aptitudes: []` у таланта вне актёра — `null` строка 51, D-155); `cost = talentCost(countMatchingAptitudes(aptitudes, actorApt ∪ general), tier)` —
`talentCost` `system/module/data/advancement.mjs:80–82` (Таблица 3-18, `TALENT_COSTS` строка 17) и
`countMatchingAptitudes` `advancement.mjs:33–36`; числа 300/600 при 1/0 совпадениях — кейсы 15–16
карточки `OW-DATA-ITEM` (Таблица 3-18); `cost === null` вне персонажа — `talent.mjs:47–51`.

### п. 8 — Боеприпасы: `catalogId` (OW-DATA-ITEM п. 5, кейс 14)

**Вкладка:** новая; требует п. 1 («Граната»).

```js
var am = game.items.getName("Граната");
console.assert(!!am && am.system.catalogId === null, "ammo из п. 1: catalogId null");
await am.update({ "system.catalogId": "flash" });
console.assert(am.system.catalogId === "flash", "catalogId flash принят");
var t8 = false;
try { await am.update({ "system.catalogId": "xyz" }); } catch { t8 = true; }
console.assert(t8 && am.system.catalogId === "flash", "catalogId xyz отклонён, прежнее значение сохранено");
```

**Ожидания и источник:** `catalogId` — `StringField` c `choices: Object.keys(AMMO_CATALOG)` и
`initial: null` — `system/module/data/item/ammo.mjs:30`; `null` — обычные боеприпасы (комментарий
`ammo.mjs:17–19`); «xyz» вне `choices` → отказ (схема, `required/choices` — `OW-DATA-ITEM` п. 8
«Поля»).

### п. 9 — Строгий вход: `weight`, `quantity`, `rules` (OW-DATA-ITEM п. 1/7)

**Вкладка:** новая; требует п. 1.

```js
var w = game.items.getName("Лазган М36");
console.assert(!!w, "лазган из п. 1 найден");
var ups9 = [
  { "system.weight": -1 },
  { "system.weight": null },
  { "system.quantity": 1.5 },
  { "system.rules": [{ type: "bogus", selector: "test", value: 1, mode: "always" }] },
  { "system.rules": [{ type: "modifier", selector: "weapon:group:las", value: 1, mode: "always" }] },
];
for (var u9 of ups9) {
  var t9 = false;
  try { await w.update(u9); } catch { t9 = true; }
  console.assert(t9, "отклонено: " + JSON.stringify(u9).slice(0, 90));
}
console.assert(w.system.weight === 4 && w.system.quantity === 1 && w.system.rules.length === 0, "данные прежние: weight 4, quantity 1, rules []");
```

**Ожидания и источник:** `quantity` целое (`intField`, min 0) и `weight` дробный `≥ 0`, но
`nullable: false` — `system/module/data/item/physical.mjs:20–21`; `weight` обязателен явно
(комментарий `physical.mjs:12`); неизвестный тип правила — `validateRule` `rules.mjs:87–91`;
`weapon:group:las` вне грамматики фазы 1 — `assertSelector` `rules.mjs:53–85` (ветка `weapon`
строки 69–79, `fail` строка 84); вызов на обновлении — `assertItemSystem → assertRules`
`model-checks.mjs:32` + `rules.mjs:131–133`.

### п. 10 — Персонаж и NPC: интерфейс и `Actor.create` (OW-DATA-ACTOR п. 8 п. 1)

**Вкладка:** новая.
**Ручной шаг (до блока, по карточке):** в интерфейсе (Create Actor) создайте персонажа
«Интерфейс-персонаж» и NPC «Интерфейс-NPC». Перед п. 14/18/20 дополнительно перетащите токены
«Солдат» и «Ксенос» на активную сцену.

```js
var pc = await Actor.create({ name: "Солдат", type: "character" });
var npc = await Actor.create({ name: "Ксенос", type: "npc" });
console.assert(pc.type === "character" && npc.type === "npc", "консольное создание: character и npc");
var ui1 = game.actors.getName("Интерфейс-персонаж");
var ui2 = game.actors.getName("Интерфейс-NPC");
console.assert(!!ui1 && ui1.type === "character", "интерфейсный персонаж создан");
console.assert(!!ui2 && ui2.type === "npc", "интерфейсный NPC создан");
var all10 = [pc, npc, ui1, ui2].filter(Boolean);
var skillIds10 = Object.keys(CONFIG.OW.skills);
console.assert(all10.every(a => { var ks = Object.keys(a.system.skills); return ks.length === skillIds10.length && ks.every(k => Object.hasOwn(CONFIG.OW.skills, k)) && Object.values(a.system.skills).every(s => (s?.rank ?? -1) === 0); }), "у всех ровно все умения CONFIG.OW.skills с рангом 0");
```

**Ожидания и источник:** `Actor.create({name, type})` — карточка `OW-DATA-ACTOR` п. 8 п. 1
(типы `character`/`npc` — `ACTOR_TYPES` `model-checks.mjs:58`); начальные `skills` — запись
`{rank: 0, modifier: 0, specialities: {}}` для каждого id реестра —
`BaseActorData.defineSchema` `system/module/data/actor/base-actor.mjs:44` (реестр `SKILLS`
`system/module/data/skills.mjs:18`, 28 умений); **набор ключей равен** `Object.keys(CONFIG.OW.skills)`
(Q-278 №2: длина равна и каждый ключ есть в словаре — словарь `CONFIG.OW.skills`
`system/module/config.mjs:34` — тот же список, что `SKILLS`; членство — `Object.hasOwn`,
`validateKey` `base-actor.mjs:45–46`); лист отладки актёра —
`DebugActorSheet` `system/module/applications/sheets/debug-actor-sheet.mjs:16`.

### п. 11 — Неизвестное умение при обновлении (OW-DATA-ACTOR п. 8 п. 2)

**Вкладка:** новая; требует п. 10.

```js
var pc = game.actors.getName("Солдат");
console.assert(!!pc, "персонаж из п. 10 найден");
var t11 = false;
try { await pc.update({ "system.skills.notASkill": { rank: 1, modifier: 0, specialities: {} } }); } catch { t11 = true; }
console.assert(t11, "неизвестное умение отклонено");
console.assert(!Object.hasOwn(pc.system.skills, "notASkill"), "ключ notASkill не появился");
```

**Ожидания и источник:** ключи `skills` — только из `SKILLS`: `assertActorSystem`
`system/module/data/model-checks.mjs:86–87` (бросок 87) на пути `OnlyWarActor._preUpdate`
`system/module/documents/actor.mjs:39–45` (`assertActorSystem` строка 44); тот же запрет на уровне
схемы — `validateKey` `base-actor.mjs:45–46`.

### п. 12 — Наследуемые имена не id реестров актёра (дополнение C-079, R1)

**Вкладка:** новая; требует п. 10.

```js
var pc = game.actors.getName("Солдат");
console.assert(!!pc, "персонаж из п. 10 найден");
var t12a = false;
try { await pc.update({ "system.skills.toString": { rank: 1, modifier: 0, specialities: {} } }); } catch { t12a = true; }
console.assert(t12a && !Object.hasOwn(pc.system.skills, "toString"), "skills.toString отклонён, ключа нет");
var t12b = false;
try { await pc.update({ "system.aptitudes": ["constructor", "ws"] }); } catch { t12b = true; }
console.assert(t12b && ![...pc.system.aptitudes].includes("constructor"), "aptitudes с constructor отклонены, склонности прежние");
```

**Ожидания и источник:** `Object.hasOwn(SKILLS, id)` — `model-checks.mjs:87` и
`base-actor.mjs:45–46`; элементы `aptitudes` только из `CONFIG.OW.aptitudes` —
`assertActorSystem` `model-checks.mjs:109–110` и `choices` поля `SetField`
`system/module/data/actor/character.mjs:33`; словари без прототипа — `dict` `config.mjs`
(D-149/D-151).

### п. 13 — Раны: `damage 8` и отказ `max 5` (OW-DATA-ACTOR п. 8 п. 3)

**Вкладка:** новая; требует п. 10.

```js
var pc = game.actors.getName("Солдат");
console.assert(!!pc, "персонаж из п. 10 найден");
console.assert(pc.system.wounds.max === 10 && pc.system.wounds.damage === 0, "свежий мир: wounds max 10, damage 0");
await pc.update({ "system.wounds.damage": 8 });
console.assert(pc.system.wounds.damage === 8, "damage 8 принят (8 ≤ max)");
var t13 = false;
try { await pc.update({ "system.wounds.max": 5 }); } catch { t13 = true; }
console.assert(t13, "wounds.max 5 при damage 8 отклонён");
console.assert(pc.system.wounds.max === 10 && pc.system.wounds.damage === 8, "данные не изменились: max 10, damage 8");
```

**Ожидания и источник:** инвариант `damage ≤ max` — `assertActorSystem`
`system/module/data/model-checks.mjs:79–81` (бросок 81), вызывается в `OnlyWarActor._preUpdate`
`actor.mjs:42–44` на будущем состоянии (комментарий `actor.mjs:33–36`); умолчания `max 10`,
`damage 0` — `woundsField` `system/module/data/fields.mjs:39–43`.

### п. 14 — Броня на цели: две брони «Солдата», атака «Ксеноса» в торс (OW-DATA-ACTOR п. 8 п. 4, Q-278 №5)

**Вкладка:** новая; требует п. 10.
**Ручной шаг (до блока):** токены «Солдат» и «Ксенос» на активной сцене; **цель атаки — «Солдат»**
(выделите токен «Солдат»; атакует «Ксенос» встроенным стрелковым оружием). Если атака отклонена
кодом `NOT_ENGAGED`/`ENGAGED_RANGED`/`OUT_OF_RANGE` — поправьте диалог/цель и перезапустите блок
(он идемпотентен).

```js
var pc = game.actors.getName("Солдат");
var npc = game.actors.getName("Ксенос");
console.assert(!!pc && !!npc, "актёры из п. 10 найдены");
for (var it14 of pc.items.filter(i => i.type === "armour" && i.name.startsWith("Проверка"))) await it14.delete();
var hides = (await pc.createEmbeddedDocuments("Item", [{ name: "Проверка доспех худший", type: "armour", system: { ap: 1, locations: ["rightArm", "leftArm", "body"], type: "primitive", layer: 0, quantity: 1, weight: 2, availability: "common", craftsmanship: "common", rules: [] } }]))[0];
var flak = (await pc.createEmbeddedDocuments("Item", [{ name: "Проверка доспех лучший", type: "armour", system: { ap: 3, locations: ["body"], type: "flak", layer: 0, quantity: 1, weight: 8, availability: "common", craftsmanship: "common", rules: [] } }]))[0];
console.assert(hides.system.equipped === true && flak.system.equipped === true, "у armour equipped = true (надеты сразу)");
console.assert(pc.system.armourAP.body === 3, "armourAP.body = 3 (наибольший ОБ на зоне)");
console.assert(pc.system.armourAP.rightArm === 1, "armourAP.rightArm = 1 (шкуры)");
var pieces14 = pc.armourPieces();
console.assert(pieces14.length === 2 && pieces14.map(p => p.layer).join() === "0,1", "armourPieces(): два доспеха, слои перенумерованы 0,1");
console.assert(pc.sliceView().armour.length === 2, "sliceView().armour: два доспеха");
// встроенное стрелковое оружие «Ксеноса» — создаётся один раз (п. 18 переиспользует)
var rangedN14 = npc.items.getName("Проверка дальнее NPC");
if (!rangedN14) rangedN14 = (await npc.createEmbeddedDocuments("Item", [{ name: "Проверка дальнее NPC", type: "weapon", system: { class: "basic", range: 300, clip: { value: 60, max: 60 }, damage: { n: 1, s: 10, flat: 0, type: "impact" }, quantity: 1, weight: 4, availability: "common", craftsmanship: "common", equipped: true, rules: [] } }]))[0];
await rangedN14.update({ "system.range": 300, "system.clip": { value: 60, max: 60 } });
var wait14 = async function (name) {
  var t0 = Date.now();
  while (![...game.user.targets].some(t => t.actor?.name === name)) {
    if (Date.now() - t0 > 120000) throw new Error("нет выделенного токена «" + name + "»");
    ui.notifications.info("Выделите токен «" + name + "» — атака начнётся автоматически");
    await new Promise(r => setTimeout(r, 500));
  }
};
await wait14("Солдат");
var { startAttack } = await import("/systems/only-war/module/automation/attack-flow.mjs");
var before14 = new Set(game.messages.contents.map(m => m.id));
await startAttack(npc, rangedN14);
var atk14 = game.messages.contents.filter(m => !before14.has(m.id) && m.flags?.["only-war"]?.type === "attack");
console.assert(atk14.length === 1, "сообщение атаки «Ксеноса» по бронированной цели создано");
var flag14 = atk14[0].flags["only-war"];
var zones14 = (flag14.result?.hitList ?? []).map(h => h.zone);
if (!(flag14.result?.hits > 0 && zones14.includes("body"))) {
  throw new Error("нет попадания в body (hits=" + flag14.result?.hits + ", зоны: " + (zones14.join(",") || "—") + ") — повторите блок");
}
// Ручной шаг: на карточке атаки нажмите «Без защиты» (третья кнопка защиты, data-defence="take")
var dmg14 = null;
var t0d14 = Date.now();
while (!dmg14) {
  dmg14 = game.messages.contents.find(m => m.flags?.["only-war"]?.type === "damage" && m.flags["only-war"].attackMessageId === atk14[0].id);
  if (!dmg14) {
    if (Date.now() - t0d14 > 120000) throw new Error("нет сообщения урона — нажмите «Без защиты» на карточке атаки (повторите блок)");
    ui.notifications.info("Карточка атаки: нажмите «Без защиты» — блок продолжится сам");
    await new Promise(r => setTimeout(r, 500));
  }
}
var hits14 = dmg14.flags["only-war"].hits;
console.assert(hits14.length === 1 && hits14[0].zone === "body", "зона урона: body (" + hits14.map(h => h.zone).join(",") + ")");
console.assert(pc.sliceView().armour.length === 2, "pieces для сверки — pc.sliceView().armour (два доспеха)");
// dealt сверяется с resolveArmourHit — те же аргументы, что у resolveDamage (attack-slice.mjs)
var { resolveArmourHit } = await import("/systems/only-war/module/data/armour.mjs");
var { hitPenetration } = await import("/systems/only-war/module/data/penetration.mjs");
var p14 = hitPenetration({ profile: { table: flag14.weapon.pen }, dos: flag14.result.dos, target: { halvePen: false, zoneViscous: false } });
var a14 = resolveArmourHit({
  zone: hits14[0].zone, raw: hits14[0].raw, tb: hits14[0].tb,
  hit: { penCover: p14.cover, penArmour: p14.armour, penArmourNoViscous: p14.armourNoViscous, ranged: flag14.result.mode === "ranged" },
  pieces: pc.sliceView().armour, wearer: { isPC: pc.type === "character" },
});
console.assert(a14.dealtTotal === hits14[0].dealt, "dealt " + hits14[0].dealt + " == resolveArmourHit → " + a14.dealtTotal);
```

**Ожидания и источник:** `armourAP` строит `OnlyWarActor.prepareDerivedData`
`system/module/documents/actor.mjs:55–64` (цикл 60–63, `zoneArmour` строка 62) — на зоне берётся
наибольший ОБ: `zoneBreakdown` `system/module/data/armour.mjs:209–213` (`worn` через `Math.max`
строка 211), `zoneArmour` `armour.mjs:232`; `equipped` у `armour` по умолчанию `true` —
`system/module/data/item/armour.mjs:37`; `armourPieces()` (надетые, слои перенумерованы) —
`actor.mjs:91–112` (`layer: i` строка 104); `sliceView().armour = armourPieces()` — `actor.mjs:153`;
атака «Ксеноса» по «Солдату»: `startAttack` `system/module/automation/attack-flow.mjs:37–52`
(одна цель, `weaponView`, диалог, `checkAttack`, бросок), сообщение с флагом `only-war` —
`attack-flow.mjs:108–121` (`result.hitList`/`hits`/`dos`/`mode` в `flag.result`, `type: "attack"`
строка 109); попадание в `body` — `hitList` из `resolveAttack` (`attack-slice.mjs:198–210`);
отказы входа — `checkAttack` `attack-slice.mjs:111–136` и `attackPermission`
`system/module/data/circumstances.mjs:93–116`; кнопка защиты — `system/templates/chat/attack.hbs:42–45`
(«Без защиты» — `data-defence="take"`, локализация `OW.Slice.defence.take` «Без защиты»
`system/lang/ru.json:797`), выборка защиты — `requestDefence` `attack-flow.mjs:139–147`;
сообщение урона с `attackMessageId` атаки — `system/module/automation/socket.mjs:191`; `dealt` —
`resolveDamage` `attack-slice.mjs:364` (вызов `resolveArmourHit` строки 393 и 434 с
`pieces: defender.armour`, где `defender.armour = sliceView().armour`), `hitPenetration`
`system/module/data/penetration.mjs:45` (построение `hit` — `attack-slice.mjs:391–392`);
импорт движка брони — `/systems/only-war/module/data/armour.mjs` (D-155).

### п. 15 — NPC: статблок и шлем (OW-DATA-ACTOR п. 8 п. 5)

**Вкладка:** новая; требует п. 10.

```js
var npc = game.actors.getName("Ксенос");
console.assert(!!npc, "NPC из п. 10 найден");
await npc.update({ "system.armour.body": 3 });
var helm = npc.items.getName("Проверка шлем");
if (!helm) helm = (await npc.createEmbeddedDocuments("Item", [{ name: "Проверка шлем", type: "armour", system: { ap: 2, locations: ["head"], type: "flak", layer: 0, quantity: 1, weight: 2, availability: "common", craftsmanship: "common", rules: [] } }]))[0];
console.assert(helm.system.equipped === true, "шлем надет (equipped = true)");
console.assert(npc.system.armourAP.body === 3, "armourAP.body = 3 (статблок)");
console.assert(npc.system.armourAP.head === 2, "armourAP.head = 2 (шлем)");
var pieces15 = npc.armourPieces();
var pseudo15 = pieces15.find(p => p.layer === -1);
console.assert(!!pseudo15 && pseudo15.type === "other" && pseudo15.zones.includes("body") && pseudo15.ap.body === 3, "псевдодоспех: layer −1, type other, ap.body 3");
var helmPiece15 = pieces15.find(p => p.layer === 0);
console.assert(!!helmPiece15 && helmPiece15.ap === 2 && helmPiece15.zones.includes("head"), "шлем: слой 0, ap 2, зона head");
console.assert(npc.sliceView().armour.length === pieces15.length, "sliceView().armour = armourPieces()");
```

**Ожидания и источник:** `system.armour` статблока — `zoneIntsField` `system/module/data/actor/npc.mjs:27`;
псевдодоспех `{ap: {zone: n}, zones, type: "other", layer: -1}` из зон со значением > 0 —
`OnlyWarActor.armourPieces` `system/module/documents/actor.mjs:113–126` (`unshift` 117, `ap` 118,
`layer: -1` 121); `armourAP` — `actor.mjs:59–64` + `zoneArmour` `armour.mjs:232`;
`sliceView().armour` — `actor.mjs:153`; `equipped: true` у брони — `armour.mjs:37` (item).

### п. 16 — Специализация: добавление и удаление `-=` (OW-DATA-ACTOR п. 8 п. 7)

**Вкладка:** новая; требует п. 10.
Здесь **только** удаление ключа оператором `-=`; полная замена значения — отдельный п. 21.

```js
var pc = game.actors.getName("Солдат");
console.assert(!!pc, "персонаж из п. 10 найден");
await pc.update({ "system.skills.commonLore": { rank: 0, modifier: 0, specialities: { imperialGuard: { label: "Имперская Гвардия", rank: 1, modifier: 0 } } } });
console.assert(pc.system.skills.commonLore.rank === 0, "корень commonLore = 0 (специализированное умение)");
console.assert(pc.system.skills.commonLore.specialities.imperialGuard?.rank === 1, "imperialGuard: rank 1");
await pc.update({ "system.skills.commonLore.specialities": { "-=imperialGuard": null } });
console.assert(!Object.hasOwn(pc.system.skills.commonLore.specialities, "imperialGuard"), "imperialGuard удалён, ошибок нет");
```

**Ожидания и источник:** ранг на корне специализированного умения запрещён — `assertActorSystem`
`model-checks.mjs:88–91` (бросок 91); `commonLore` — специализированное (`specialist: true`),
реестр `SKILLS` `system/module/data/skills.mjs:34`; форма специализации `{label, rank, modifier}` —
`specialityField` `system/module/data/fields.mjs:61–65`; умения `{rank, modifier, specialities}` —
`skillField` `fields.mjs:74–78` с начальным `specialities: {}` — `base-actor.mjs:44`; операторы
`-=` применяются при слиянии — `OnlyWarActor._preUpdate` `actor.mjs:42–43` (`applyOperators: true`).

### п. 17 — Неизвестный элемент `aptitudes` не отброшен молча (OW-DATA-ACTOR п. 8 п. 8)

**Вкладка:** новая; требует п. 10.

```js
var pc = game.actors.getName("Солдат");
console.assert(!!pc, "персонаж из п. 10 найден");
var before17 = [...pc.system.aptitudes].join(",");
var t17 = false;
try { await pc.update({ "system.aptitudes": ["general", "notAnAptitude"] }); } catch { t17 = true; }
console.assert(t17, "неизвестная склонность отклонена (не отброшена молча)");
console.assert([...pc.system.aptitudes].join(",") === before17, "склонности прежние: " + before17);
```

**Ожидания и источник:** элементы только из `CONFIG.OW.aptitudes` — `assertActorSystem`
`model-checks.mjs:109–110` и `choices` `SetField`-поля `character.mjs:33` (без
`dropInvalidElements` — `OW-DATA-ITEM` п. 8 «Поля»); `SetField` отдаёт в рантайме `Set` —
нормализация через `[...]` (кейс 31: форма может отдавать массив — допустимо).

### п. 18 — Атаки среза: стрелковая и ближняя, по персонажу и NPC (OW-DATA-ACTOR п. 8 п. 6)

**Вкладка:** новая; требует п. 10 (и п. 1 — «Лазган М36»).
**Ручной шаг (до блока):** токены «Солдат» и «Ксенос» на активной сцене. Блок четыре раза ждёт
выделения нужного токена (подсказка в уведомлениях) и четыре раза открывает диалог атаки: в
диалоге **ближней** атаки отметьте «вовлечён с целью», в диалоге **стрелковой** эту отметку снимите.

```js
var pc = game.actors.getName("Солдат");
var npc = game.actors.getName("Ксенос");
console.assert(!!pc && !!npc, "актёры из п. 10 найдены");
var ranged = game.items.getName("Лазган М36");
await ranged.update({ "system.range": 300, "system.clip": { value: 60, max: 60 } });
var melee1 = pc.items.getName("Проверка ближняя");
if (!melee1) melee1 = (await pc.createEmbeddedDocuments("Item", [{ name: "Проверка ближняя", type: "weapon", system: { class: "melee", damage: { n: 1, s: 10, flat: 0, type: "impact" }, quantity: 1, weight: 1, availability: "common", craftsmanship: "common", equipped: true, rules: [] } }]))[0];
var meleeN = npc.items.getName("Проверка ближняя NPC");
if (!meleeN) meleeN = (await npc.createEmbeddedDocuments("Item", [{ name: "Проверка ближняя NPC", type: "weapon", system: { class: "melee", damage: { n: 1, s: 10, flat: 0, type: "impact" }, quantity: 1, weight: 1, availability: "common", craftsmanship: "common", equipped: true, rules: [] } }]))[0];
var rangedN = npc.items.getName("Проверка дальнее NPC");
if (!rangedN) rangedN = (await npc.createEmbeddedDocuments("Item", [{ name: "Проверка дальнее NPC", type: "weapon", system: { class: "basic", range: 300, clip: { value: 60, max: 60 }, damage: { n: 1, s: 10, flat: 0, type: "impact" }, quantity: 1, weight: 4, availability: "common", craftsmanship: "common", equipped: true, rules: [] } }]))[0];
// листы предметов: у weapon — выбор перезарядки, у gear/ammo/talent/trait — минимальные поля
for (var n18 of ["Лазган М36", "Рация", "Граната", "Тестовый талант", "Тестовая черта"]) {
  var d18 = game.items.getName(n18);
  d18.sheet.render(true);
  console.assert(d18.sheet.rendered === true, "лист «" + n18 + "» открыт");
}
var { startAttack } = await import("/systems/only-war/module/automation/attack-flow.mjs");
var wait18 = async function (name) {
  var t0 = Date.now();
  while (![...game.user.targets].some(t => t.actor?.name === name)) {
    if (Date.now() - t0 > 120000) throw new Error("нет выделенного токена «" + name + "»");
    ui.notifications.info("Выделите токен «" + name + "» — атака начнётся автоматически");
    await new Promise(r => setTimeout(r, 500));
  }
};
var before18 = new Set(game.messages.contents.map(m => m.id));
await wait18("Ксенос"); await startAttack(pc, ranged);    // стрелковая по NPC
await wait18("Ксенос"); await startAttack(pc, melee1);    // ближняя по NPC
await wait18("Солдат"); await startAttack(npc, rangedN);   // стрелковая по персонажу
await wait18("Солдат"); await startAttack(npc, meleeN);    // ближняя по персонажу
var atk18 = game.messages.contents.filter(m => !before18.has(m.id) && m.flags?.["only-war"]?.type === "attack");
console.assert(atk18.length === 4, "создано сообщений атак: " + atk18.length + " из 4");
```

**Ожидания и источник:** вход атаки (владелец, ровно одна цель, диалог, `checkAttack`, бросок,
`resolveAttack`, сообщение) — `startAttack` `attack-flow.mjs:37–52` и `startAttackInner`
`attack-flow.mjs:54+`; сообщение с флагами п. 3.4 — `attack-flow.mjs:108–121`; `melee →
standardAttack`, у `basic` — `rof.single` → `standardAttack` — `attackActions` `attack-slice.mjs:77–85`;
отказы до броска (`MODE`, `NO_AMMO`, `JAMMED`, `NOT_ENGAGED`, `ENGAGED_RANGED`, `OUT_OF_RANGE`) —
`checkAttack` `attack-slice.mjs:111–136` и `attackPermission` `circumstances.mjs:93–116`; кнопка
«Атаковать» на листе — `debug-actor-sheet.mjs:95–98`; открытие листа предмета —
`DebugItemSheet` `debug-item-sheet.mjs:13` (выбор перезарядки и минимальные поля — по карточке
`OW-DATA-ITEM` п. 8 «Регистрация», наблюдение в листе).

### п. 19 — Отладочный лист: `aptitudes` без API-обновлений (дополнение C-081 п. 19, Q-278 №3)

**Вкладка:** новая; требует п. 10.
**Ручной шаг (до блока):** откройте лист «Солдата» и **запомните исходный набор склонностей**
(он виден на листе). Блок ждёт ≤120 с и проверяет ваши действия: отметьте на листе склонность
**«Дальний бой»** (`bs` — подпись склонности на листе), дождитесь сохранения, затем **снимите её**.
Блок **не делает API-обновлений** — только наблюдает за документом (Q-278 №3).

```js
var pc = game.actors.getName("Солдат");
console.assert(!!pc, "персонаж из п. 10 найден");
console.assert(Array.isArray(pc.system.aptitudes) || pc.system.aptitudes instanceof Set, "aptitudes — Set/SetField (нормализация iterable)");
pc.sheet.render(true);
console.assert(pc.sheet.rendered === true, "лист отладки character открыт без ошибок");
var snap19 = [...pc.system.aptitudes].join(",");
console.assert(snap19.length > 0, "исходный набор запомнен: " + snap19);
var t0s = Date.now();
while ([...pc.system.aptitudes].join(",") === snap19) {
  if (Date.now() - t0s > 120000) throw new Error("«Дальний бой» (bs) не отметился — повторите блок");
  ui.notifications.info("Лист «Солдат»: отметьте склонность «Дальний бой» (bs) — блок продолжится сам");
  await new Promise(r => setTimeout(r, 500));
}
console.assert([...pc.system.aptitudes].includes("bs"), "bs в наборе после отметки: " + [...pc.system.aptitudes].join(","));
var t0u = Date.now();
while ([...pc.system.aptitudes].join(",") !== snap19) {
  if (Date.now() - t0u > 120000) throw new Error("«Дальний бой» (bs) не снялся — повторите блок");
  ui.notifications.info("Лист «Солдат»: снимите склонность «Дальний бой» (bs) — блок продолжится сам");
  await new Promise(r => setTimeout(r, 500));
}
console.assert([...pc.system.aptitudes].join(",") === snap19, "после снятия набор равен исходному: " + snap19);
```

**Ожидания и источник:** `aptitudes` — `SetField` с `choices` и начальным `["general"]` —
`system/module/data/actor/character.mjs:33` (runtime-форма `Set` — нормализация в `SetField`);
лист отладки — `DebugActorSheet._prepareContext`
`system/module/applications/sheets/debug-actor-sheet.mjs:16, 45`; подпись «Дальний бой» —
`OW.Aptitude.bs.label` `system/lang/ru.json:148–150` (реестр `CONFIG.OW.aptitudes`
`system/module/config.mjs:42–45`, ключ `bs`); смена набора — обычное `update` на пути
`OnlyWarActor._preUpdate` `system/module/documents/actor.mjs:42–44` (валидация `model-checks.mjs:78+`,
элементы — строки 109–110); **никаких API-обновлений в блоке нет** — только чтение документа
(Q-278 №3); равенство исходному набору после снятия — тот же `update`-путь в обратную сторону.

### п. 20 — Порядок `Item.sort`: две конфигурации и атака по бронированной цели (дополнение C-081 п. 20, Q-278 №4/№5)

**Вкладка:** новая; требует п. 10.
**Ручной шаг (до блока):** токены «Солдат» и «Ксенос» на активной сцене; **цель атаки — «Солдат»**
(выделите токен «Солдат»); блок ждёт выделение сам (подсказка в уведомлениях).

```js
var pc = game.actors.getName("Солдат");
var npc = game.actors.getName("Ксенос");
console.assert(!!pc && !!npc, "актёры из п. 10 найдены");
for (var it20 of pc.items.filter(i => i.type === "armour" && i.name.startsWith("Проверка"))) await it20.delete();
var h20 = (await pc.createEmbeddedDocuments("Item", [{ name: "Проверка шкуры", type: "armour", system: { ap: 1, locations: ["rightArm", "leftArm", "body"], type: "primitive", layer: 0, quantity: 1, weight: 2, availability: "common", craftsmanship: "common", rules: [] } }]))[0];
var f20 = (await pc.createEmbeddedDocuments("Item", [{ name: "Проверка флак", type: "armour", system: { ap: 3, locations: ["body"], type: "flak", layer: 0, quantity: 1, weight: 8, availability: "common", craftsmanship: "common", rules: [] } }]))[0];
// Конфигурация А: шкуры sort 100 (внутренние), флак sort 200 — без сравнения id (Q-278 №4)
await h20.update({ sort: 100 });
await f20.update({ sort: 200 });
var pieces20a = pc.armourPieces();
console.assert(pieces20a.length === 2 && pieces20a[0].type === "primitive" && pieces20a[1].type === "flak", "А: armourPieces — шкуры внутренние (sort 100 < 200)");
var sv20a = pc.sliceView().armour;
console.assert(sv20a.length === 2 && sv20a[0].type === "primitive", "А: sliceView().armour повторяет порядок armourPieces");
console.assert(pc.system.armourAP.body === 3 && pc.system.armourAP.rightArm === 1, "А: armourAP — body 3, rightArm 1");
// Конфигурация Б: шкуры sort 200, флак sort 100 — внутренний флак (тот же порядок id, другой sort)
await h20.update({ sort: 200 });
await f20.update({ sort: 100 });
var pieces20b = pc.armourPieces();
console.assert(pieces20b.length === 2 && pieces20b[0].type === "flak" && pieces20b[1].type === "primitive", "Б: armourPieces — флак внутренний (sort 100 < 200)");
var sv20b = pc.sliceView().armour;
console.assert(sv20b.length === 2 && sv20b[0].type === "flak", "Б: sliceView().armour повторяет порядок armourPieces");
console.assert(pc.system.armourAP.body === 3 && pc.system.armourAP.rightArm === 1, "Б: armourAP прежний (на зоне — максимум ОБ)");
// Атака «Ксеноса» по бронированному «Солдату» — как в п. 14 (Q-278 №5)
var rangedN20 = npc.items.getName("Проверка дальнее NPC");
if (!rangedN20) rangedN20 = (await npc.createEmbeddedDocuments("Item", [{ name: "Проверка дальнее NPC", type: "weapon", system: { class: "basic", range: 300, clip: { value: 60, max: 60 }, damage: { n: 1, s: 10, flat: 0, type: "impact" }, quantity: 1, weight: 4, availability: "common", craftsmanship: "common", equipped: true, rules: [] } }]))[0];
await rangedN20.update({ "system.range": 300, "system.clip": { value: 60, max: 60 } });
var wait20 = async function (name) {
  var t0 = Date.now();
  while (![...game.user.targets].some(t => t.actor?.name === name)) {
    if (Date.now() - t0 > 120000) throw new Error("нет выделенного токена «" + name + "»");
    ui.notifications.info("Выделите токен «" + name + "» — атака начнётся автоматически");
    await new Promise(r => setTimeout(r, 500));
  }
};
await wait20("Солдат");
var { startAttack } = await import("/systems/only-war/module/automation/attack-flow.mjs");
var before20 = new Set(game.messages.contents.map(m => m.id));
await startAttack(npc, rangedN20);
var atk20 = game.messages.contents.filter(m => !before20.has(m.id) && m.flags?.["only-war"]?.type === "attack");
console.assert(atk20.length === 1, "атака по цели в броне: сообщение создано");
var flag20 = atk20[0].flags["only-war"];
var zones20 = (flag20.result?.hitList ?? []).map(h => h.zone);
if (!(flag20.result?.hits > 0 && zones20.includes("body"))) {
  throw new Error("нет попадания в body (hits=" + flag20.result?.hits + ", зоны: " + (zones20.join(",") || "—") + ") — повторите блок");
}
// Ручной шаг: на карточке атаки нажмите «Без защиты» (data-defence="take")
var dmg20 = null;
var t0d20 = Date.now();
while (!dmg20) {
  dmg20 = game.messages.contents.find(m => m.flags?.["only-war"]?.type === "damage" && m.flags["only-war"].attackMessageId === atk20[0].id);
  if (!dmg20) {
    if (Date.now() - t0d20 > 120000) throw new Error("нет сообщения урона — нажмите «Без защиты» на карточке атаки (повторите блок)");
    ui.notifications.info("Карточка атаки: нажмите «Без защиты» — блок продолжится сам");
    await new Promise(r => setTimeout(r, 500));
  }
}
var hits20 = dmg20.flags["only-war"].hits;
console.assert(hits20.length === 1 && hits20[0].zone === "body", "зона урона: body (" + hits20.map(h => h.zone).join(",") + ")");
console.assert(pc.sliceView().armour.length === 2, "pieces для сверки — pc.sliceView().armour (конфигурация Б)");
var { resolveArmourHit } = await import("/systems/only-war/module/data/armour.mjs");
var { hitPenetration } = await import("/systems/only-war/module/data/penetration.mjs");
var p20 = hitPenetration({ profile: { table: flag20.weapon.pen }, dos: flag20.result.dos, target: { halvePen: false, zoneViscous: false } });
var a20 = resolveArmourHit({
  zone: hits20[0].zone, raw: hits20[0].raw, tb: hits20[0].tb,
  hit: { penCover: p20.cover, penArmour: p20.armour, penArmourNoViscous: p20.armourNoViscous, ranged: flag20.result.mode === "ranged" },
  pieces: pc.sliceView().armour, wearer: { isPC: pc.type === "character" },
});
console.assert(a20.dealtTotal === hits20[0].dealt, "dealt " + hits20[0].dealt + " == resolveArmourHit → " + a20.dealtTotal);
```

**Ожидания и источник:** сортировка доспехов — хранимый `system.layer`, затем **документный**
`Item.sort`, затем `id` — `OnlyWarActor.armourPieces` `system/module/documents/actor.mjs:95–97`
(`sort` строка 96, Q-271 R2/C-081); **две конфигурации без сравнения id** (Q-278 №4): при
`sort 100/200` внутренний по `sort` — шкуры, при обратном — флак; если бы порядок был по `id`,
вторая конфигурация дала бы тот же внутренний предмет; перенумерация слоёв `0, 1, …` — `actor.mjs:104`;
`armourAP` — `actor.mjs:59–64` + `zoneArmour`/`zoneBreakdown` `armour.mjs:232, 209–213`;
`sliceView().armour` — `actor.mjs:153`; обновление `sort` — обычный документный `update`
(`OnlyWarActor._preUpdate` `actor.mjs:42–44`); атака и урон по цели — источники п. 14
(`startAttack` `attack-flow.mjs:37–52`, сообщение `attack-flow.mjs:108–121`, кнопка «Без защиты»
`attack.hbs:45`, `attackMessageId` `socket.mjs:191`, `resolveArmourHit`-сверка `attack-slice.mjs:393/434`
с `pieces: pc.sliceView().armour`); импорт движка — `/systems/only-war/module/data/armour.mjs` (D-155).

### п. 21 — Полная замена вложенного значения оператором `==` (дополнение C-081 п. 21)

**Вкладка:** новая; требует п. 10 (используется объявленный `pc`; подготовка с `imperialGuard`
выполняется в блоке, п. 16 не обязателен).

```js
var pc = game.actors.getName("Солдат");
console.assert(!!pc && pc.type === "character", "персонаж из п. 10 найден (pc, а не необъявленный actor)");
await pc.update({ "system.skills.commonLore": { rank: 0, modifier: 0, specialities: { imperialGuard: { label: "Имперская Гвардия", rank: 1, modifier: 0 } } } });
console.assert(Object.hasOwn(pc.system.skills.commonLore.specialities, "imperialGuard"), "подготовка: imperialGuard есть");
await pc.update({ "system.skills.commonLore": { "==specialities": { imperialCult: { label: "Имперский культ", rank: 1, modifier: 0 } } } });
var sp21 = pc.system.skills.commonLore.specialities;
console.assert(Object.hasOwn(sp21, "imperialCult") && !Object.hasOwn(sp21, "imperialGuard"), "specialities заменена целиком: " + Object.keys(sp21).join(","));
```

**Ожидания и источник:** операторы v14 применяются при слиянии `changes` —
`OnlyWarActor._preUpdate` `system/module/documents/actor.mjs:42–43`
(`{ inplace: false, applyOperators: true }`); `==` заменяет значение по пути целиком (форма
`{ "==specialities": … }` — дополнение C-081 п. 21, подтверждается рантаймом Foundry v14);
после замены ключ `imperialGuard` отсутствует, `imperialCult` присутствует —
`specialities`-схема `fields.mjs:61–65`, корень `commonLore` ранга 0 — `model-checks.mjs:88–91`.

### п. 22 — Очистка: удаление всего созданного чек-листом

**Вкладка:** новая; выполняется в конце проверки.

```js
var ours22 = new Set(["Солдат", "Ксенос", "Интерфейс-персонаж", "Интерфейс-NPC", "Талант-Носитель", "Талант-NPC"]);
for (var tk22 of canvas.tokens.placeables.filter(t => ours22.has(t.actor?.name ?? ""))) await tk22.document.delete();
for (var a22 of game.actors.filter(a => ours22.has(a.name))) await a22.delete();
var names22 = ["Лазган М36", "Лазган М36-2ПД", "Флак-жилет", "Флак-жилет (стирание)", "Рация", "Граната", "Тестовый талант", "Тестовая черта", "Талант2", "Талант-пустой"];
for (var i22 of game.items.filter(i => names22.includes(i.name) || i.name.startsWith("Проверка") || i.name.startsWith("Талант-ошибки") || i.name.startsWith("UI-"))) await i22.delete();
for (var m22 of game.messages.contents.filter(m => { var f = m.flags?.["only-war"]; return f?.type === "attack" && (ours22.has(f.attackerName) || ours22.has(f.defenderName)); })) await m22.delete();
console.assert(game.actors.filter(a => ours22.has(a.name)).length === 0, "актёры чек-листа удалены");
console.assert(game.items.filter(i => names22.includes(i.name) || i.name.startsWith("Проверка") || i.name.startsWith("Талант-ошибки") || i.name.startsWith("UI-")).length === 0, "предметы чек-листа удалены");
console.assert(!canvas.tokens.placeables.some(t => ours22.has(t.actor?.name ?? "")), "токены чек-листа удалены");
```

**Ожидания и источник:** встроенные предметы («Талант-300/600», «Проверка …», шлем, оружие атак)
удаляются вместе с актёрами (удаление документа удаляет embedded-коллекцию — `Actor.delete`);
сообщения атаки опознаются по флагу `only-war.type === "attack"` и именам участников —
`attack-flow.mjs:108–121`. Предметы `UI-*` из п. 1а удаляются по префиксу `startsWith("UI-")`. Остаточный вывод пустых списков подтверждает полноту очистки.

---

## Проверки

- `npm ci --silent` — выполнен (пересборка `node_modules` в этой сессии).
- `npm run -s check` — **1674/1674** тестов, eslint без ошибок; i18n 337 ключей (OK); таблицы 31 (OK);
  карточек 56 (verified 2, implemented 54); финальный статус `OK`. Три предупреждения «нет keywords»
  (`OW-DATA-ACTOR.md`, `OW-DATA-ITEM.md`, `OW-UI-ATTACK-SLICE.md`) — предсуществующие.
- Изменённые файлы кода/тестов: `system/module/data/item/talent.mjs`,
  `system/module/data/model-checks.mjs`, `system/module/applications/sheets/debug-item-sheet.mjs`,
  `system/templates/item/debug-sheet.hbs`, `system/lang/ru.json`, `system/lang/en.json`,
  `tests/data/model-checks.test.mjs`, `tests/foundry/data-item.test.mjs`,
  `tests/foundry/data-actor.test.mjs`, `tests/foundry/slice-templates.test.mjs`,
  Журнал обеих карточек; этот отчёт.

## Вопросы к карточке

Нет. Правки соответствуют D-155 и ревью Q-278; решения D-013…D-155 — правила.

## Не реализовано

Нет. Ручные шаги интерфейса (Create Item, клики в листе, диалоги атак) — обязательная часть D-145
(агенты Foundry не запускают): каждый такой шаг сопровождается блоком консоли, проверяющим результат
выражением; оффлайн-логика (кейсы 39–40) покрыта тестами.

## Ответ аналитика

Импортировано коммитом `fd7bf2e7`. Проверка зелёная, 1674 теста. Ревью — Q-282, снимок `fd7bf2e7`. Удалённые ожидания (`[]` и `{}` у таланта как отказ) перечислены и соответствуют D-155.
- **Под вопросом для ревью:** в настоящем v14 `DocumentSheetV2._prepareSubmitData` может валидировать данные (`document.validate`) **внутри** `super` — до того, как переопределение уберёт одиночную склонность. Тогда выбор одной склонности даст ошибку, и логику нужно перенести в `_processFormData`. Q-282 проверит по декларациям или исходникам v14.
