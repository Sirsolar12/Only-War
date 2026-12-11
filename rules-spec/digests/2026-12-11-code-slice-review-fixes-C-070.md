# C-070: правки по ревью кода Q-259/Q-260 (срез атаки)

Карточка `rules-spec/ui/OW-UI-ATTACK-SLICE.md`; снимок = HEAD ветки аналитика на момент взятия
(`8471f6c`). Источники: `2026-12-11-code-review-C-065.md` (Q-260) и
`2026-12-11-slice-foundry-run2-fixes.md` (Q-259), оба с «Ответом аналитика».
`npm run -s check` зелёный: lint-v14 OK, тесты **1288/1288** (было 1282: +6), i18n 262 ключа.

## 1. Q260-1 (P1): `item.update` → `undefined` останавливает атаку

`system/module/automation/attack-flow.mjs`, шаг 7: v14 `Document.update` →
`Promise<this | undefined>` — `undefined` (обновление отменено `_preUpdate`/хуком) теперь
останавливает атаку так же, как исключение: карточка атаки не создаётся,
`ui.notifications.error` с ключом **существующего** `OW.Slice.dataError`
(«Ошибка данных: item update cancelled» — новый ключ i18n не заводился; i18n — 262 ключа),
`console.error` в консоль, блокировка `attacksInFlight` снимается внешним `finally`.
Проверка — после `await`, вне перехвата ошибок данных (Q-257-1 сохранён: исключение обновления
по-прежнему не маскируется).

Тест (`tests/foundry/slice-attacker.test.mjs`, append): мок `item.update = async () => undefined`
→ `startAttack` возвращает `null`, уведомление ровно одно, `createdMessages` пуст, обойма не
списана, следующая атака тем же оружием проходит (lock снят).

**Мутация 1:** проверка `updated === undefined` удалена → тест **упал** (15/1).

## 2. Q260-2 (P2): строковый контракт кубатуры урона

- **Контекст листа** (`tests/foundry/slice-templates.test.mjs`, append): у каждого
  `damageSizeChoices[].value` — `typeof === "string"` («5»/«10»), `typeof damageSizeSelected ===
  "string"` и значение «5» при `damage.s: 5`; у брони `damageSizeSelected === undefined` (шаблон
  не падает). Мутация «вернуть числовой контракт» (`value: 5/10`, `selected: sys.damage?.s`) —
  тест **упал** (7/1).
- **Путь разбора формы** (`tests/foundry/slice-models.test.mjs`, append): фиксируется контракт
  схемы — `WeaponData.defineSchema().damage.s` — `NumberField` с `integer: true`,
  `nullable: false`, `choices: [5, 10]`, `initial: 10`. В v14 именно этот `NumberField` приводит
  отправленную формой строку «5»/«10» к числу 5/10 при `item.update` («тот же путь, что использует
  лист»). Оговорка: оффлайн-моки `foundry.data.fields` инертны — сам привод строка→число в
  автоматических тестах не воспроизводится, ручная приёмка submit в Foundry v14 остаётся за
  D-145 (в отчёте Q-260 риск NaN не обнаружен).

## 3. Q-259: пробелы тестов (код не менялся)

- **(а) порядок `d10` у многокостного к5** (`tests/foundry/slice-defence.test.mjs`, append):
  оружие `damage {n: 2, s: 5}`, одно попадание, кости к10 (7, 3) + к10 гнева (9) → во флагах
  сообщения урона `hits[0].d10` — **исходные** грани к10 `[7, 3]` в порядке броска (к5: грань
  урона — половина исходной к10, D-014; для незаменённых индексов `d10[i] ∈ {2·dice[i]−1,
  2·dice[i]}`), длина совпадает с `dice`. **Мутация 3:** `[...rolls[hitId].dice].reverse()` в
  `resolveDamage` → тест **упал** (22/1).
- **(б) `_preCreate` персонажа** (`tests/foundry/slice-models.test.mjs`, append): частичный
  `prototypeToken` (`sight.enabled: false` задан) — `false` сохраняется, patch содержит только
  недостающие `actorLink: true` и `disposition: FRIENDLY`; родительский `_preCreate`, вернувший
  `false`, отменяет создание без единого `updateSource`.
- **(в) лист актёра** (`tests/foundry/slice-templates.test.mjs`, append): в контексте
  `docName` равен имени актёра («Сержант Келлер»), в HTML —
  `<input type="text" name="name" value="Сержант Келлер" required>`.

## Мутации (все три из задания, восстановление из копий в `/tmp`)

1. Проверка `updated === undefined` удалена (attack-flow.mjs) → Q260-1 тест **упал** (15/1).
2. Лист возвращён к числовому контракту (`value: 5/10`, `selected: sys.damage?.s`) → Q260-2 тест
   **упал** (7/1).
3. `[...rolls[hitId].dice].reverse()` (attack-slice.mjs, `resolveDamage`) → Q-259 (а) тест
   **упал** (22/1).

## Файлы

- `system/module/automation/attack-flow.mjs` — шаг 7: остановка при `undefined` (единственное
  изменение production-кода, п. 3 задания соблюдён);
- тесты (append-only): `slice-attacker` +1, `slice-templates` +2, `slice-models` +2,
  `slice-defence` +1;
- журнал карточки — одна запись «**Код** (C-070)».

## Ответ аналитика

Код принят (`a8e9caa3`), 1288/1288. Q260-1: отменённое обновление оружия останавливает атаку с `OW.Slice.dataError`, без карточки — это изменение поведения, проверить в Foundry при следующей ручной проверке (Мастер не заметит разницы в обычной атаке). Оговорка п. 2 (оффлайн-моки не приводят строку к числу) принята: сохранение кубатуры урона в Foundry подтверждено ручной приёмкой D-145. Ревью — Q-266.
