# C-093 — правки по ревью Q-282: лист отладки и чек-лист фазы 1

**Задача:** фаза 1 — правки по ревью Q-282 (`rules-spec/digests/2026-12-14-code-rereview-phase1-C-091.md`
с «Ответом аналитика»), карточка `OW-DATA-ITEM` (кейс 40).
**Решения:** D-013…D-156; код D-155 (C-091) не менялся по сути — меняется ТОЧКА нормализации.
**Снимок на момент взятия:** HEAD ветки аналитика `8936002` (ответ по C-092/Q-282, очередь C-093/Q-284).
**Итог:** `npm ci && npm run -s check` — **1682/1682**, rc=0; `slice-templates.test.mjs` — **12/12**;
самотест «нормализация после `super`» — падает, как требовало ревью (§ 1).

Изменённые файлы: `system/module/applications/sheets/debug-item-sheet.mjs`,
`tests/foundry/slice-templates.test.mjs`, карточка `rules-spec/foundry/OW-DATA-ITEM.md`
(только строка «Журнал»), этот отчёт. Чек-лист C-091 не редактировался — итоговый файл
соберёт аналитик (C-091 + заменённые блоки ниже).

---

## 1. П. 1.1 — нормализация перенесена в `_processFormData`

**Было (C-091):** `DebugItemSheet._prepareSubmitData` (`debug-item-sheet.mjs:115–131`)
сначала вызывал `super._prepareSubmitData(...)` и только потом нормализовал `aptitudes`.
Ревью Q-282 1.1: декларация v14 (`@league-of-foundry-developers/foundry-vtt-types@14.369.0-beta.20261027165341`,
`src/foundry/client/applications/api/document-sheet.d.mts:239–254`) прямо говорит, что данные
«cleaned and validated before being returned», а публичная копия исходника (v13, commit
`c975e22e`) показывает `document.validate({changes, clean, fallback})` внутри
`_prepareSubmitData` **после** `_processFormData` и до возврата. Следовательно, правка после
`super` опоздала бы к валидации: сырое `["ws", ""]` отвергается и `choices`, и инвариантом
длины 0/2.

**Стало (`debug-item-sheet.mjs:105–135`):** переопределён `_processFormData(event, form, formData)`
(`:118`):

1. `const data = super._processFormData(event, form, formData) ?? {}` — базовый хук возвращает
   развёрнутый объект (контракт декларации: «An expanded object of processed form data»);
2. чтение сырой пары из `formData.object` (`fo`) — те же ключи `system.aptitudes.0/.1`, что и раньше;
3. если ни одного из ключей нет — вернуть данные как есть (не лист таланта / поля не отправлены);
4. `prepareAptitudes(v0, v1)` (`:23`, без изменений): одна выбранная → `undefined`, ни одной → `[]`,
   две → массив;
5. в РЕЗУЛЬТАТЕ super: `delete data["system.aptitudes.0/.1"]` (плоские остатки, если были),
   `delete data.system.aptitudes` (любая форма представления — объект с ключами `0`/`1` или
   массив), при `apt !== undefined` — `data.system.aptitudes = apt` (при отсутствии `data.system`
   создаётся).

`_prepareSubmitData`-переопределение удалено — лист наследует базовый, который вызывает
`_processFormData` и затем валидирует. Хук синхронный, исключений не бросает (D-155, тип ApplicationV2).

**Мок в тесте (`tests/foundry/slice-templates.test.mjs:63–107`)** моделирует порядок v14:

- `expandFlat` (`:63`) — разворот плоских ключей формы во вложенный объект;
- базовый `ItemSheetV2._processFormData` (`:85`) → `expandFlat(formData.object)`;
- базовый `ItemSheetV2._prepareSubmitData` (`:89–93`): `this._processFormData(...)` →
  `this.document.validate({ changes: data, clean: true, fallback: false })` → возврат результата;
- `mockDocument()` (`:99–107`): `validate` бросает, когда `system.aptitudes` имеет длину 1
  (или объект с одной парой) либо содержит пустую строку — как сырое значение «одна выбранная».

**Регрессии (тест «OW-DATA-ITEM кейс 40: нормализация в _processFormData до validate
(D-155, Q-282 1.1)», `slice-templates.test.mjs:234`):**

| Сценарий формы | `_prepareSubmitData` | Результат |
|---|---|---|
| одна склонность (`"ws"`, `""`) + `system.tier: "1"` | не бросает | `system.aptitudes` в результате **нет**, `system.tier === "1"` есть |
| две (`"ws"`, `"bs"`) | не бросает | `system.aptitudes` = `["ws", "bs"]` |
| две пустые (`""`, `""`) | не бросает | `system.aptitudes` = `[]` |
| без полей aptitudes (`system.tier: "2"`) | не бросает | данные не тронуты: `tier` на месте, `aptitudes` не появился |

Дополнительно тест доказывает, что мок кусается: прямой вызов `document.validate` с сырым
`{ system: { aptitudes: { 0: "ws", 1: "" } } }` бросает `aptitudes отвергнуты validate` —
базовый хук без нормализации до него не пройти.

**Отдельный самотест (по заданию):** временно вернул нормализацию после
`super._prepareSubmitData` (тело C-091 как `_prepareSubmitData`-переопределение, а
`_processFormData` переименован, чтобы работал только базовый мок) и прогнал
`node --test tests/foundry/slice-templates.test.mjs`:

```
not ok 5 - OW-DATA-ITEM кейс 40: нормализация в _processFormData до validate (D-155, Q-282 1.1)
  error: 'aptitudes отвергнуты validate: {"0":"ws","1":""}'
# tests 12  # pass 11  # fail 1
```

То есть вариант «правка после super» роняет регрессию ровно на валидации, которой он и
опаздывает. Временная правка откатена, повторный прогон — 12/12.

---

## 2. Заменённые блоки чек-листа (п. 1.2 и п. 4)

Ниже — полный текст каждого заменённого блока с заголовком пункта (весь чек-лист не копируется).
Файл C-091 не редактируется — итоговый чек-лист для пользователя собирает аналитик.

### п. 22 — Очистка: удаление всего созданного чек-листом

**Вкладка:** новая; выполняется в конце проверки.

```js
var ours22 = new Set(["Солдат", "Ксенос", "Интерфейс-персонаж", "Интерфейс-NPC", "Талант-Носитель", "Талант-NPC"]);
for (var tk22 of canvas.tokens.placeables.filter(t => ours22.has(t.actor?.name ?? ""))) await tk22.document.delete();
for (var a22 of game.actors.filter(a => ours22.has(a.name))) await a22.delete();
var names22 = ["Лазган М36", "Лазган М36-2ПД", "Флак-жилет", "Флак-жилет (стирание)", "Рация", "Граната", "Тестовый талант", "Тестовая черта", "Талант2", "Талант-пустой"];
for (var i22 of game.items.filter(i => names22.includes(i.name) || i.name.startsWith("Проверка") || i.name.startsWith("Талант-ошибки") || i.name.startsWith("UI-"))) await i22.delete();
var attacks22 = game.messages.contents.filter(m => { var f = m.flags?.["only-war"]; return f?.type === "attack" && (ours22.has(f.attackerName) || ours22.has(f.defenderName)); });
var attackIds22 = new Set(attacks22.map(m => m.id));
for (var dm22 of game.messages.contents.filter(m => { var f = m.flags?.["only-war"]; return f?.type === "damage" && attackIds22.has(f.attackMessageId); })) await dm22.delete();
for (var m22 of attacks22) await m22.delete();
console.assert(game.actors.filter(a => ours22.has(a.name)).length === 0, "актёры чек-листа удалены");
console.assert(game.items.filter(i => names22.includes(i.name) || i.name.startsWith("Проверка") || i.name.startsWith("Талант-ошибки") || i.name.startsWith("UI-")).length === 0, "предметы чек-листа удалены");
console.assert(!canvas.tokens.placeables.some(t => ours22.has(t.actor?.name ?? "")), "токены чек-листа удалены");
console.assert(!game.messages.contents.some(m => { var f = m.flags?.["only-war"]; return (f?.type === "attack" && (ours22.has(f.attackerName) || ours22.has(f.defenderName))) || (f?.type === "damage" && attackIds22.has(f.attackMessageId)); }), "сообщения атак и связанного урона чек-листа удалены");
```

**Ожидания и источник:** встроенные предметы («Талант-300/600», «Проверка …», шлем, оружие атак)
удаляются вместе с актёрами (удаление документа удаляет embedded-коллекцию — `Actor.delete`);
сообщения атаки опознаются по флагу `only-war.type === "attack"` и именам участников —
`attack-flow.mjs:108–121`. Сообщения урона успешных проверок пп. 14 и 20 создаются
`handleDefence` с флагом `only-war.type === "damage"` и `attackMessageId`
(`socket.mjs:167–194`, флаг — строка 191; «Без защиты» оставляет все попадания —
`socket.mjs:149–165`), поэтому блок сначала собирает ID атак (`attackIds22`), удаляет
сообщения `damage`, чей `attackMessageId` входит в этот набор, и только затем сами атаки.
Заключительный `console.assert` проверяет, что не осталось ни сообщений атак, ни связанных
с ними сообщений урона. Предметы `UI-*` из п. 1а удаляются по префиксу `startsWith("UI-")`.
Остаточный вывод пустых списков подтверждает полноту очистки.

*(Что изменилось против C-091: в цикле удаления сообщений — не один фильтр `attack`, а
три шага «ID атак → сообщения урона по `attackMessageId` → атаки»; добавлен четвёртый
`console.assert` на отсутствие обоих типов; текст ожиданий дополнен источником сообщений
урона и порядком. Остальные строки блока — дословно из C-091.)*

### п. 1а — Создание через интерфейс: шесть типов `UI-*` и два select склонности (Q-278 №1, D-155)

*(Заменяется только «Ручной шаг 3»; шаги 1–2 и их блоки — без изменений.)*

**Ручной шаг 3 (та же вкладка, что шаг 2 — лист «UI-талант» открыт):** на том же листе уберите одну
склонность (второй select — «—») и **подтвердите форму сменой уровня** (tier 1 → 2): смена уровня —
наблюдаемый признак успешной отправки (сохранится и tier, и прежний набор склонностей). Прежний
набор склонностей блок получает заново по имени документа — на переменной `apt1a`, объявленной в
блоке шага 2, не полагается (запуск в новой вкладке не даёт `ReferenceError`).

```js
var apt1a = [...game.items.getName("UI-талант").system.aptitudes]; // набор до правки — из документа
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
`prepareAptitudes` возвращает `undefined` (`debug-item-sheet.mjs:23–28`, ветка «ровно одна») и
ключ `system.aptitudes` не формируется в `_processFormData` (`debug-item-sheet.mjs:118–135` —
нормализация до `document.validate` базового `_prepareSubmitData`, Q-282 1.1; порядок
«`_processFormData` → `validate` → возврат» моделирует мок `DocumentSheetV2` в
`slice-templates.test.mjs:85–107`); отправка без ошибок — хук синхронный и не бросает
(тип ApplicationV2); сохранение `tier` — обычный `update` на пути `OnlyWarItem._preUpdate`
`item.mjs:118–133`; оффлайн-покрытие обеих веток — кейс 40
(`slice-templates.test.mjs:234`, регрессии — таблица § 1).

*(Что изменилось против C-091: заголовок шага — явное «та же вкладка, что шаг 2»; `apt1a`
получается заново по имени документа; ссылки `_prepareSubmitData` → `_processFormData` с
новыми номерами строк и моком validate. Тело цикла ожидания и оба `console.assert` —
дословно из C-091, кроме сообщения об ошибке, дополненного подсказкой повтора.)*

---

## 3. Журнал карточки

В `rules-spec/foundry/OW-DATA-ITEM.md`, раздел «Журнал», добавлена строка:

> - 2026-12-15 — **Код** (C-093): по ревью Q-282 — 1.1: нормализация склонностей перенесена из
>   `_prepareSubmitData` в `_processFormData` (`debug-item-sheet.mjs`): базовый хук v14 вызывает его
>   до `document.validate`, поэтому одна выбранная склонность не может быть отвергнута до правки;
>   мок `DocumentSheetV2` в `slice-templates.test.mjs` моделирует порядок «`_processFormData` →
>   `validate` → возврат» (validate бросает на aptitudes длины 1 или с `""`), регрессии: одна —
>   ключа нет и tier сохранён, две — массив, две пустые — `[]`; самотест с временным возвратом
>   нормализации после `super` падает («aptitudes отвергнуты validate»). 1.2 и п. 4: заменённые
>   блоки чек-листа (п. 22 — сообщения урона по `attackMessageId` до удаления атак и финальная
>   проверка обоих типов; п. 1а шаг 3 — «та же вкладка» и `apt1a` по имени документа) приведены
>   в отчёте C-093; итоговый чек-лист собирает аналитик (C-091 + блоки C-093). Проверка —
>   `npm ci && npm run -s check` 1682/1682.

---

## 4. Итоги проверки

- `npm ci` — rc=0.
- `npm run -s check` — **1682/1682, fail 0**, rc=0.
- `node --test tests/foundry/slice-templates.test.mjs` — **12/12** (включая регрессии § 1).
- Самотест «нормализация после `super._prepareSubmitData`» — тест падает с
  `aptitudes отвергнуты validate: {"0":"ws","1":""}`; откат — снова 12/12 (§ 1).
- `prepareAptitudes` и её чистые тесты не менялись; шаблон `debug-sheet.hbs`, схема
  `TalentData`, `assertItemSystem` не менялись — механика D-155 сохранена (D-146).

## Ответ аналитика

Импортировано коммитом `640c113a`. Проверка зелёная, 1682 теста. Узкое ревью — Q-284, снимок `640c113a`. Итоговый чек-лист для пользователя (C-091 с заменёнными блоками пп. 1а и 22) соберёт аналитик после Q-284.
