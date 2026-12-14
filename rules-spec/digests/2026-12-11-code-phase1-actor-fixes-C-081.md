# Отчёт кода — фаза 1, правки актёра по ревью Q-271 (C-081)

Задача C-081 (`.agents/CODE_QUEUE.md` § C-081): правки по независимому ревью Q-271
(`rules-spec/digests/2026-12-11-code-review-C-074.md`) с учётом «Ответа аналитика» — R1 (лист
персонажа против рантайм-формы `SetField`), R2 (порядок брони по документному `Item.sort`),
эмуляция оператора `==` (`ForcedReplacement`) в моке `mergeObject` и тест замены вложенного
значения, дополнения к единому чек-листу C-079. Механика не менялась; существующие ожидания не
правились, кроме разрешённой фикстуры кейса 25 (форма `sort`). Строки-метки нет (формат
дайджестов). Статус карточки не менялся.

Попутно (отдельный коммит, до правок C-081): `npm run -s check` после C-076 фактически был
красным по `rules:check` — две жалобы «export без JSDoc» (`actions.mjs` `effectiveSurprised`,
`manoeuvres.mjs` `knockDownDamage`): вставленные в C-076 хелперы (`assertStateGrants`,
`assertReactionState`, `assertKnockDownDamageForm`) разорвали JSDoc-связку с экспортом, а проверка
выхода `check` была замаскирована grep-фильтром. Хелперы перенесены после экспортируемых функций
(порядок объявлений не влияет на поведение — function declarations); `rules:check` — OK, полный
прогон с контролем кода выхода — зелёный.

## R1 — лист персонажа и рантайм-форма `SetField`

`system/module/applications/sheets/debug-actor-sheet.mjs` (`_prepareContext`): членство склонностей
больше не `(sys.aptitudes ?? []).includes(id)` (у `Set` нет `includes` — открытие листа `character`
падало TypeError на штатной рантайм-форме `SetField`, Q-271 R1). Нормализация iterable перед
построением `aptitudeChoices`:

```js
const aptitudes = sys.aptitudes instanceof Set ? sys.aptitudes : new Set(sys.aptitudes ?? []);
…
checked: aptitudes.has(id),
```

Массив (форма `<multi-checkbox name="system.aptitudes">` при сохранении) и `Set` (рантайм
`SetField`) обе формы проходят: допустимость набора при сохранении проверяет `_preUpdate`
(`assertActorSystem`, кейс 31).

Регрессии: `tests/foundry/slice-templates.test.mjs` — контекст листа с `aptitudes: new
Set(["general", "ws"])`: отмечены ровно эти склонности (и в контексте, и в отрендеренном шаблоне:
`<option value="general" selected>` / `<option value="ws" selected>`, `ag` не отмечен);
`tests/foundry/data-actor.test.mjs` — набор формы (массив `["general", "ws"]`) принимается
`_preUpdate`, и обе формы (массив и `Set`) проходят `assertActorSystem` — ранней формой листа
была модель «склонности как массив», теперь обе допустимые формы закреплены.

## R2 — порядок брони по документному `Item.sort`

`system/module/documents/actor.mjs` (`armourPieces()`): второй ключ сортировки — `a.sort`/`b.sort`
(документное поле Item, v14.371 `item.d.mts`), а не `a.system.sort` (у обычных предметов не задан —
после одинакового `system.layer` фактически сортировалось по `id`). Порядок «хранимый
`system.layer` → `Item.sort` → `id`» — по карточке п. 5.7 (кейс 25).

Фикстура кейса 25 (`tests/foundry/data-actor.test.mjs`) — единственное разрешённое изменение
ожиданий: `sort` — на уровне Item, порядок id обратен порядку sort (`a-flak`, `Item.sort 200` /
`z-hides`, `Item.sort 100` — по `id` флак раньше, по `sort` шкуры внутренние). Тест закрепляет:
порядок типов в `armourPieces()` — `["primitive", "flak"]`, перенумерация слоёв `[0, 1]`,
`armourAP` (body 3, руки 1) и слои `sliceView().armour` `[0, 1]`. Прежняя фикстура
(`sort` внутри `system`) контракт карточки не закрепляла — код по ней сортировал по несуществующему
полю и падал на документной форме (воспроизведение Q-271 R2).

## Мок `mergeObject`: оператор `==` (ForcedReplacement)

`tests/helpers/ow-foundry.mjs`: `mergeObject` при `applyOperators: true` поддерживает и вторую
deprecated-форму операторов v14 — `==`ключ заменяет значение ключа целиком, без слияния (по
декларациям v14.371 `src/foundry/common/utils/helpers.d.mts`: `ForcedDeletion`/`-=` «removed from
the object», `ForcedReplacement`/`==` «updated in the object»; пример
`mergeObject({k1: {i1: "v1"}}, {"k1": ForcedReplacement.create({i2: "v2"})}, {applyOperators: true})
→ {k1: {i2: "v2"}}`). Существующая ветка `-=` не изменялась; JSDoc мока дополнен.

Тест замены (`tests/foundry/data-actor.test.mjs`, после кейса 30): `_preUpdate` с
`{"system": {"skills": {"commonLore": {"==specialities": {imperialCult: …}}}}}` — итог, который
проверяет `assertActorSystem`, — замена: `specialities` равен `{imperialCult: …}`, прежняя
`imperialGuard` исчезла (контрольный вызов без оператора показывает, что обычное слияние её
сохранило бы); `_source` не изменён (форма кейса 27). Замена целиком проходит проверку модели —
`_preUpdate` не бросает.

## Дополнения к единому чек-листу C-079 (ручная проверка Foundry, пользователь, сборка dev)

Единый чек-лист — `rules-spec/digests/2026-12-11-code-phase1-fixes-C-079.md`, пункты 1–18.
Пользователь проходит его после C-081 с тремя дополнениями:

19. Открыть debug-лист `character` с инициализированным `aptitudes: Set` — ошибок нет, отмеченные
    склонности соответствуют данным; отметить/снять склонность — сохранение меняет набор (форма
    отдаёт массив — допустимый набор; кейс 31 фильтрует неверный элемент с ошибкой).
20. К пункту 14: два доспеха с одинаковым `system.layer: 0`, но `Item.sort` 100/200 и обратным
    порядком id в коллекции — `armourPieces()`/`sliceView().armour` дают слои 0/1 по `Item.sort`
    (шкуры внутренние при меньшем `sort`), затем `armourAP` и атака по зоне.
21. К пункту 16 (после проверки удаления `-=imperialGuard`): замена вложенного значения через
    `Actor.update` — `actor.update({"system.skills.commonLore": {"==specialities": {imperialCult:
    {label: "Имперский культ", rank: 1, modifier: 0}}}})` — `specialities` заменена целиком,
    `imperialGuard` исчезла, ошибок нет (у настоящего `mergeObject` поведение `==` подтверждается
    рантаймом; офлайн-мок теперь эмулирует обе deprecated-формы).

Через настоящий `Actor.update` (создание/сохранение/откат) обвязка документное API по-прежнему не
эмулирует — конечное сохранение и откат остаются за пунктами 1, 13, 16, 19–21 чек-листа.

## Итог

`npm run -s check` — 1520/1520 теста (+3 к 1517: регрессия Set-контекста листа, регрессия
формы сохранения склонностей, тест замены `==`), eslint чисто, `rules:check` — OK, `git diff
--check` без предупреждений (лишняя пустая строка в конце `fields.mjs` из Q-271 убрана).
Изменённые файлы: `debug-actor-sheet.mjs` (R1), `actor.mjs` (R2), `fields.mjs` (пустая строка),
`ow-foundry.mjs` (оператор `==`), `data-actor.test.mjs` (кейс 25 — фикстура, тест `==`, регрессии
формы `aptitudes`), `slice-templates.test.mjs` (Set-контекст листа); отдельный коммит — JSDoc
экспортов `actions.mjs`/`manoeuvres.mjs` (остаток C-076). Механика правил и существующие ожидания,
кроме разрешённой фикстуры кейса 25, не менялись.

## Ответ аналитика

Код принят (`e2fb820c`, из `arena/b2e1a170-only-war@ec395be`), `npm run -s check` — 1620/1620. Синхронизация с веткой аналитика в этот раз корректна. Повторное ревью фазы 1 — Q-273 на снимке `e2fb820c`. Единый чек-лист C-079 с дополнениями этого отчёта уйдёт пользователю после Q-273.
