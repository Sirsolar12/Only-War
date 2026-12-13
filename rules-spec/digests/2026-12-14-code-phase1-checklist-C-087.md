# C-087: единый чек-лист ручной проверки phase-1 в Foundry v14 (переписан целиком)

**Статус:** отчёт-чек-лист. Код и тесты не менялись (чек-листовая задача).
**Основа:** раздел «Единый чек-лист ручной проверки Foundry» в `rules-spec/digests/2026-12-13-code-phase1-fixes-C-085.md`
(пп. 1–21), дополнения C-079 (`2026-12-11-code-phase1-fixes-C-079.md`, пп. 1–18) и C-081
(`2026-12-11-code-phase1-actor-fixes-C-081.md`, пп. 19–21), замечания R2 из
`rules-spec/digests/2026-12-13-code-rereview-phase1-C-085.md` (Q-276 R2, все 7).
**Карточки:** `OW-DATA-ITEM` п. 8 (предметы → пп. 1–9), `OW-DATA-ACTOR` п. 8 (актёры → пп. 10–18),
дополнения C-079 (пп. 4, 12) и C-081 (пп. 19–21). Решения D-013…D-153, D-145 (агенты Foundry не
запускают — ручная проверка), D-147 (свежий мир, миграций нет).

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

## Исправления по замечаниям R2 (Q-276)

1. **п. 2** — `multiFull` теперь и в `create` («Лазган М36-2ПД»), и в `update` («Лазган М36»):
   `weaponProfile().reload === 2` проверяется в обоих путях; исправлен неверный путь вызова
   `w.system.weaponProfile()` → `w.weaponProfile()`; ожидания — `console.assert`, не комментарии.
2. **п. 13** — сначала `wounds.damage: 8` (принимается), затем `wounds.max: 5` **отклоняется**, и
   блок доказывает, что данные не изменились (`max` остался 10, `damage` остался 8).
3. **п. 5** — последовательность из карточки: создание с `craftsmanship: "best"`; **одно** обновление
   ставит `corrosion.body: 3` **и** `common` вместе (permAP = 3 + 0 − 3 = 0 → зона стирается);
   затем возврат `best` — зона **остаётся** в `erased` (D-049, «никогда не удаляет»).
4. **п. 7** — таланты проверяются **встроенными** в персонажа-носителя с заданными склонностями
   (300 при одном совпадении, 600 без совпадений); отдельно `cost === null` для таланта без
   владельца и для таланта, встроенного в NPC.
5. **пп. 14, 15, 18, 19, 20** — из прозы превращены в полные исполняемые команды: создание/обновление
   брони, `armourAP`, `armourPieces()`/`sliceView().armour`, псевдодоспех NPC, порядок `Item.sort`,
   открытие листов и реальные атаки (`startAttack` → сообщение с флагом `only-war.type === "attack"`).
6. **п. 16** — только удаление оператором `-=`; полная замена `==` вынесена в **п. 21** (раздельно).
7. **п. 21** — используется объявленный `pc` (`game.actors.getName("Солдат")`), никаких необъявленных
   `actor`.

## Покрытие п. 8 обеих карточек и дополнений

| Пункт чек-листа | Что покрывает |
|---|---|
| 1 | OW-DATA-ITEM п. 8: «создать по предмету каждого из шести типов» + лист отладки всех шести типов; отказ при повторе склонности таланта (кейс 36) |
| 2 | OW-DATA-ITEM п. 8: «оружию особенность и перезарядка "2 ПД" — сохраняются» (кейсы 8–9), `damage.formula` |
| 3 | OW-DATA-ITEM п. 2: неизвестная особенность — отказ, ключ не появился (Q-262 B1, кейс 10) |
| 4 | OW-DATA-ITEM п. 7 + дополнение C-079 (R1): наследуемые имена не id реестров (`qualities.toString`, `rules[].type/selector`) |
| 5 | OW-DATA-ITEM п. 8: «best + коррозия торса 3 → common — торс в erased, снова best — торс остаётся» (D-049) |
| 6 | OW-DATA-ITEM п. 8 (инварианты): `erased ⊆ locations` (кейс 13) |
| 7 | OW-DATA-ITEM п. 8: ровно две различные склонности таланта + производная `cost` (кейсы 15–17, 33–36) |
| 8 | OW-DATA-ITEM п. 5: `catalogId` null / `flash` / `xyz` (кейс 14) |
| 9 | OW-DATA-ITEM п. 1/7: строгий вход `weight`/`quantity`, `validateRule` (тип, селектор) |
| 10 | OW-DATA-ACTOR п. 8 п. 1: персонаж и NPC через интерфейс и `Actor.create`, умения ранга 0 |
| 11 | OW-DATA-ACTOR п. 8 п. 2: `skills.notASkill` — отказ, ключа нет |
| 12 | OW-DATA-ACTOR п. 8 п. 2 + дополнение C-079 (R1): `skills.toString`, `aptitudes` с наследуемым именем |
| 13 | OW-DATA-ACTOR п. 8 п. 3: `damage 8` + `max 5` — отказ, данные прежние |
| 14 | OW-DATA-ACTOR п. 8 п. 4: две брони на торс, `armourAP.body = 3`, атака по торсу |
| 15 | OW-DATA-ACTOR п. 8 п. 5: статблок NPC `body 3` + шлем `head 2` |
| 16 | OW-DATA-ACTOR п. 8 п. 7: специализация ранга 1 и удаление ключа оператором `-=` |
| 17 | OW-DATA-ACTOR п. 8 п. 8: `aptitudes` с неизвестным элементом — отказ, склонности прежние |
| 18 | OW-DATA-ACTOR п. 8 п. 6: атаки среза — стрелковая и ближняя, по персонажу и NPC; листы предметов |
| 19 | Дополнение C-081 п. 19: отладочный лист с `aptitudes` (Set/SetField), отметка/снятие склонности |
| 20 | Дополнение C-081 п. 20: два доспеха `layer: 0`, `Item.sort` противоположен id → слои 0/1, `armourAP`, атака по зоне |
| 21 | Дополнение C-081 п. 21: полная замена вложенного значения оператором `==` |
| 22 | Очистка: удаляет всё созданное чек-листом |

---

## Чек-лист

### п. 1 — Предметы шести типов (OW-DATA-ITEM п. 8)

**Вкладка:** новая (всё объявлено в блоке).
**Ручной шаг (опционально, по карточке):** создание через интерфейс (Create Item) любого одного типа —
тот же путь схемы; блок проверяет консольный путь и открывает лист отладки каждого из шести типов.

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
`assertItemSystem` `system/module/data/model-checks.mjs:44–53` (длина 45–46, повтор 51–52);
отказ обновления — тот же инвариант на пути `OnlyWarItem._preUpdate`
`system/module/documents/item.mjs:118–131` (`assertItemSystem` строка 131); листы всех шести типов —
`DebugItemSheet` `system/module/applications/sheets/debug-item-sheet.mjs:13`.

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

### п. 7 — Таланты: две склонности и производная `cost` (OW-DATA-ITEM п. 8, кейсы 15–17, 33–36)

**Вкладка:** новая (самодостаточный: носители создаются в блоке).

```js
// носитель-персонаж со склонностями для расчёта стоимости
var carrier = game.actors.getName("Талант-Носитель");
if (!carrier) carrier = await Actor.create({ name: "Талант-Носитель", type: "character" });
await carrier.update({ "system.aptitudes": ["general", "ws", "finesse"] });
console.assert([...carrier.system.aptitudes].join(",") === "general,ws,finesse", "носитель: склонности заданы");
var npcC = game.actors.getName("Талант-NPC");
if (!npcC) npcC = await Actor.create({ name: "Талант-NPC", type: "npc" });
// отказы при создании: ≠2, повтор, неизвестная склонность
for (var bad7 of [["ws"], ["ws", "bs", "ag"], ["ws", "ws"], ["ws", "notAnAptitude"]]) {
  var created7 = true;
  try { await Item.create({ name: "Талант-ошибки", type: "talent", system: { tier: 1, aptitudes: bad7, prerequisites: "", specialization: "", stackable: false, rules: [] } }); created7 = false; } catch (e) {}
  console.assert(created7, "создание aptitudes [" + bad7 + "] отклонено");
}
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

**Ожидания и источник:** «ровно две различные склонности, обе из `CONFIG.OW.aptitudes`» —
`assertItemSystem` `model-checks.mjs:44–53` (длина 45–46, неизвестная 49, повтор 51–52);
`cost` считается **только** у таланта на актёре `character`: `TalentData.prepareDerivedData`
`system/module/data/item/talent.mjs:45–53` (`parent?.actor` строка 46, `null` строка 49, формула
строка 53); `cost = talentCost(countMatchingAptitudes(aptitudes, actorApt ∪ general), tier)` —
`talentCost` `system/module/data/advancement.mjs:80–82` (Таблица 3-18, `TALENT_COSTS` строка 17) и
`countMatchingAptitudes` `advancement.mjs:33–36`; числа 300/600 при 1/0 совпадениях — кейсы 15–16
карточки `OW-DATA-ITEM` (Таблица 3-18); `cost === null` вне персонажа — `talent.mjs:46–49`.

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
console.assert(all10.every(a => Object.keys(a.system.skills).length >= 25 && Object.values(a.system.skills).every(s => (s?.rank ?? -1) === 0)), "у всех есть все умения с рангом 0");
```

**Ожидания и источник:** `Actor.create({name, type})` — карточка `OW-DATA-ACTOR` п. 8 п. 1
(типы `character`/`npc` — `ACTOR_TYPES` `model-checks.mjs:58`); начальные `skills` — запись
`{rank: 0, modifier: 0, specialities: {}}` для каждого id реестра —
`BaseActorData.defineSchema` `system/module/data/actor/base-actor.mjs:44` (реестр `SKILLS`
`system/module/data/skills.mjs:18`, 28 умений); лист отладки актёра —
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

### п. 14 — Две брони на торс и атака (OW-DATA-ACTOR п. 8 п. 4)

**Вкладка:** новая; требует п. 10.
**Ручной шаг (до блока):** токены «Солдат» и «Ксенос» на активной сцене; в блоке токен цели
выделяется автоматически (ожидание с подсказкой). Если атака отклонена кодом
`NOT_ENGAGED`/`ENGAGED_RANGED`/`OUT_OF_RANGE` — поправьте диалог/цель и перезапустите блок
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
var ranged = game.items.getName("Лазган М36");
await ranged.update({ "system.range": 300, "system.clip": { value: 60, max: 60 } });
var wait14 = async function (name) {
  var t0 = Date.now();
  while (![...game.user.targets].some(t => t.actor?.name === name)) {
    if (Date.now() - t0 > 120000) throw new Error("нет выделенного токена «" + name + "»");
    ui.notifications.info("Выделите токен «" + name + "» — атака начнётся автоматически");
    await new Promise(r => setTimeout(r, 500));
  }
};
await wait14("Ксенос");
var { startAttack } = await import("/systems/only-war/system/module/automation/attack-flow.mjs");
var before14 = new Set(game.messages.contents.map(m => m.id));
await startAttack(pc, ranged);
var atk14 = game.messages.contents.filter(m => !before14.has(m.id) && m.flags?.["only-war"]?.type === "attack");
console.assert(atk14.length === 1, "сообщение атаки по цели в броне создано");
```

**Ожидания и источник:** `armourAP` строит `OnlyWarActor.prepareDerivedData`
`system/module/documents/actor.mjs:55–64` (цикл 60–63, `zoneArmour` строка 62) — на зоне берётся
наибольший ОБ: `zoneBreakdown` `system/module/data/armour.mjs:209–213` (`worn` через `Math.max`
строка 211), `zoneArmour` `armour.mjs:232`; `equipped` у `armour` по умолчанию `true` —
`system/module/data/item/armour.mjs:37`; `armourPieces()` (надетые, слои перенумерованы) —
`actor.mjs:91–112` (`layer: i` строка 104); `sliceView().armour = armourPieces()` — `actor.mjs:153`;
атака: `startAttack` `system/module/automation/attack-flow.mjs:37–52` (одна цель, `weaponView`,
диалог, `checkAttack`, бросок), сообщение с флагом `only-war` — `attack-flow.mjs:117–121`
(`type: "attack"` строка 109, `state` строка 114); действия оружия — `attackActions`
`system/module/automation/attack-slice.mjs:77–85`; отказы входа — `checkAttack`
`attack-slice.mjs:111–136` и `attackPermission` `system/module/data/circumstances.mjs:93–116`
(`NOT_ENGAGED` 110–112, `ENGAGED_RANGED`/`OUT_OF_RANGE` 114–116).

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
var { startAttack } = await import("/systems/only-war/system/module/automation/attack-flow.mjs");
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

### п. 19 — Отладочный лист: `aptitudes` (дополнение C-081 п. 19)

**Вкладка:** новая; требует п. 10.
**Ручной шаг (наблюдение):** на открытом листе отметьте/снимите склонность — сохранение меняет набор;
форма может отдавать массив (допустимый набор, кейс 31). Блок ниже проверяет то же через `update`.

```js
var pc = game.actors.getName("Солдат");
console.assert(!!pc, "персонаж из п. 10 найден");
console.assert(Array.isArray(pc.system.aptitudes) || pc.system.aptitudes instanceof Set, "aptitudes — Set/SetField (нормализация iterable)");
console.assert([...pc.system.aptitudes].includes("general"), "general в наборе");
pc.sheet.render(true);
console.assert(pc.sheet.rendered === true, "лист отладки character открыт без ошибок");
var snap19 = [...pc.system.aptitudes].join(",");
await pc.update({ "system.aptitudes": ["general", "ws"] });
console.assert([...pc.system.aptitudes].join(",") === "general,ws", "после отметки склонности: general,ws");
await pc.update({ "system.aptitudes": snap19.split(",") });
console.assert([...pc.system.aptitudes].join(",") === snap19, "после снятия склонности: " + snap19);
```

**Ожидания и источник:** `aptitudes` — `SetField` с `choices` и начальным `["general"]` —
`character.mjs:33` (runtime-форма `Set` — нормализация в `SetField`); лист отладки —
`DebugActorSheet._prepareContext` `debug-actor-sheet.mjs:16, 45`; смена набора — обычное
`update` на пути `OnlyWarActor._preUpdate` `actor.mjs:42–44` (валидация `model-checks.mjs:109–110`).

### п. 20 — Порядок `Item.sort`: два доспеха с `layer: 0` (дополнение C-081 п. 20)

**Вкладка:** новая; требует п. 10 (и п. 1 — «Лазган М36»).
**Ручной шаг (до блока):** токены «Солдат» и «Ксенос» на активной сцене; токен цели блок ждёт
сам (подсказка в уведомлениях).

```js
var pc = game.actors.getName("Солдат");
var npc = game.actors.getName("Ксенос");
console.assert(!!pc && !!npc, "актёры из п. 10 найдены");
for (var it20 of pc.items.filter(i => i.type === "armour" && i.name.startsWith("Проверка"))) await it20.delete();
var h20 = (await pc.createEmbeddedDocuments("Item", [{ name: "Проверка шкуры", type: "armour", system: { ap: 1, locations: ["rightArm", "leftArm", "body"], type: "primitive", layer: 0, quantity: 1, weight: 2, availability: "common", craftsmanship: "common", rules: [] } }]))[0];
var f20 = (await pc.createEmbeddedDocuments("Item", [{ name: "Проверка флак", type: "armour", system: { ap: 3, locations: ["body"], type: "flak", layer: 0, quantity: 1, weight: 8, availability: "common", craftsmanship: "common", rules: [] } }]))[0];
// Item.sort противоположен порядку id: id-первый получает sort 200, id-второй — 100
var idFirst20 = h20.id < f20.id ? h20 : f20;
var idSecond20 = h20.id < f20.id ? f20 : h20;
await idFirst20.update({ sort: 200 });
await idSecond20.update({ sort: 100 });
console.assert(idSecond20.sort === 100 && idFirst20.sort === 200 && idSecond20.id > idFirst20.id, "sort 100/200 задан обратно порядку id");
var pieces20 = pc.armourPieces();
var idxInner20 = pieces20.findIndex(p => p.zones.includes("rightArm"));   // шкуры
var idxOuter20 = pieces20.findIndex(p => p.ap === 3 && p.zones.length === 1); // флак
console.assert(idxInner20 === 0 && idxOuter20 === 1, "внутренний — по Item.sort (100), а не по id");
console.assert(pc.system.armourAP.body === 3 && pc.system.armourAP.rightArm === 1, "armourAP: body 3, rightArm 1");
var sv20 = pc.sliceView().armour;
console.assert(sv20.length === 2 && sv20[0].zones.includes("rightArm"), "sliceView().armour повторяет порядок armourPieces");
var ranged = game.items.getName("Лазган М36");
await ranged.update({ "system.range": 300, "system.clip": { value: 60, max: 60 } });
var { startAttack } = await import("/systems/only-war/system/module/automation/attack-flow.mjs");
var t020 = Date.now();
while (![...game.user.targets].some(t => t.actor?.name === "Ксенос")) {
  if (Date.now() - t020 > 120000) throw new Error("нет выделенного токена «Ксенос»");
  ui.notifications.info("Выделите токен «Ксенос» — атака начнётся автоматически");
  await new Promise(r => setTimeout(r, 500));
}
var before20 = new Set(game.messages.contents.map(m => m.id));
await startAttack(pc, ranged);
var atk20 = game.messages.contents.filter(m => !before20.has(m.id) && m.flags?.["only-war"]?.type === "attack");
console.assert(atk20.length === 1, "атака по зоне: сообщение создано");
```

**Ожидания и источник:** сортировка доспехов — хранимый `system.layer`, затем **документный**
`Item.sort`, затем `id` — `OnlyWarActor.armourPieces` `system/module/documents/actor.mjs:95–97`
(`sort` строка 96, Q-271 R2/C-081); перенумерация слоёв `0, 1, …` — `actor.mjs:104`;
`armourAP` — `actor.mjs:59–64` + `zoneArmour`/`zoneBreakdown` `armour.mjs:232, 209–213`;
`sliceView().armour` — `actor.mjs:153`; обновление `sort` — обычный документный `update`
(`OnlyWarActor._preUpdate` `actor.mjs:42–44` для актёра, аналогично предмету `item.mjs:118–133`);
атака — `startAttack` `attack-flow.mjs:37–52`, сообщение — `attack-flow.mjs:117–121`.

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
var names22 = ["Лазган М36", "Лазган М36-2ПД", "Флак-жилет", "Флак-жилет (стирание)", "Рация", "Граната", "Тестовый талант", "Тестовая черта", "Талант2"];
for (var i22 of game.items.filter(i => names22.includes(i.name) || i.name.startsWith("Проверка") || i.name.startsWith("Талант-ошибки"))) await i22.delete();
for (var m22 of game.messages.contents.filter(m => { var f = m.flags?.["only-war"]; return f?.type === "attack" && (ours22.has(f.attackerName) || ours22.has(f.defenderName)); })) await m22.delete();
console.assert(game.actors.filter(a => ours22.has(a.name)).length === 0, "актёры чек-листа удалены");
console.assert(game.items.filter(i => names22.includes(i.name) || i.name.startsWith("Проверка") || i.name.startsWith("Талант-ошибки")).length === 0, "предметы чек-листа удалены");
console.assert(!canvas.tokens.placeables.some(t => ours22.has(t.actor?.name ?? "")), "токены чек-листа удалены");
```

**Ожидания и источник:** встроенные предметы («Талант-300/600», «Проверка …», шлем, оружие атак)
удаляются вместе с актёрами (удаление документа удаляет embedded-коллекцию — `Actor.delete`);
сообщения атаки опознаются по флагу `only-war.type === "attack"` и именам участников —
`attack-flow.mjs:108–121`. Остаточный вывод пустых списков подтверждает полноту очистки.

---

## Проверки

- `npm ci --silent` — не требовался (`node_modules` на месте после C-086).
- `npm run -s check` — **1657/1657** тестов, eslint без ошибок; i18n 337 ключей (OK); таблицы 31 (OK);
  карточек 56 (verified 2, implemented 54); финальный статус `OK`. Три предупреждения «нет keywords»
  (`OW-DATA-ACTOR.md`, `OW-DATA-ITEM.md`, `OW-UI-ATTACK-SLICE.md`) — предсуществующие.
- Код и тесты не менялись: изменён только файл этого отчёта.

## Вопросы к карточке

Нет. Обе карточки (`OW-DATA-ITEM`, `OW-DATA-ACTOR`) и решения не менялись.

## Не реализовано

Нет. Ручные шаги интерфейса (создание актёров формой, клики в листе, диалоги атак) —
обязательная часть D-145 (агенты Foundry не запускают): каждый такой шаг сопровождается блоком
консоли, проверяющим результат выражением.

## Ответ аналитика

Импортировано коммитом `67069228`. Повторное ревью — Q-278, снимок `67069228`. Пользователь получит чек-лист после того, как Q-278 его подтвердит.
- Дополнение после Q-278: чек-лист не принят (5 замечаний + неверный путь импорта, D-155). Итоговый чек-лист будет в отчёте C-091.
