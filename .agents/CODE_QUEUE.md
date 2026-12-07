
## C-040 · открыта
- Тип: исправления по правкам карточек
- Карточка: `rules-spec/08-combat/OW-COMBAT-ORDERS.md` (и ещё: `CONTACT`, `AMMO`, `CONDITIONS`, `CIRCUMSTANCES`, `FATIGUE`, `FIRE`)
- Снимок: `fd83df5f`
- Ждёт: Q-201
- Модуль: `system/module/data/orders.mjs`, `contact.mjs`, `ammo.mjs`, `conditions.mjs`, `fatigue.mjs`, `fire.mjs`, `circumstances.mjs`; тесты — соответствующие `tests/rules/*.test.mjs` (при необходимости фикстуры `tests/scenarios/*`)
- Отчёт: `rules-spec/digests/2026-12-07-code-servitors-d130-C-040.md`

### Задание
**Код по правкам карточек** (ревью Q-198 B1–B3, Q-199, Q-200, D-130, D-131; `git diff 5cef161d~2 fd83df5f -- rules-spec/08-combat/`). Поведение, не названное ниже, не менять. К каждому пункту — тест по кейсу карточки.
- **orders.mjs, сервиторы:** `servitorKind` ∈ {`combat`, `pugnis`, `clypeus`, `gunner`, `labour`, `multitask`, `mining`} или не задан; `praetorian` (bool, по умолчанию `false`) — только при `combat`/`pugnis`/`clypeus`/`gunner`, иначе `RangeError` (7b, 7f); состояния: огрин и сервитор с `praetorian` — 4 стадии, сервитор без корпуса — `{healthy, wounded, dead}` (7b); `kind ≠ common` сервитору — только при `order.servitors === true` (директива, применимая по своим требованиям, или прямое указание — решает владелец), проверка `temporary` остаётся раньше (7c, 7c2, 7c3); `fire` для `clypeus` → `ORDER_NOT_ALLOWED` (7); `labour` — любой приказ с атакующим исполнением («Огонь!», «В бой!», `exec` с подтипом `attack` по каталогу ACTIONS) → `ORDER_NOT_ALLOWED` (7f); `fireAdds` +10 — `gunner` с `praetorian`, `frayAdds` +10 — боевые с `praetorian` (5a — фикстуре `praetorian: true`, 7a).
- **orders.mjs п. 1.5/1.8:** один приказ специальности за ход всего (28a); `order.group = { instance, max }`: журнал — только принятые, с `group`; первая принятая запись фиксирует `order.id` и `max`, повтор `instance` с другим `order.id`/`max` → `RangeError`; ≤ `max` исполнителей, без повторов, другой приказ специальности в ходу → `ORDER_LIMIT`; отказ места не занимает (7d, 7e, 7g); `RangeError` на невалидный `group`.
- **orders.mjs п. 7 + contact.mjs п. 3:** `comrade.runDespiteWounds` (`'scene'` или отсутствует; иное — `RangeError`) → `canRun` true при `wounded`/`heavilyWounded`; `followMove` при `run` — то же (копия в `contact.mjs`, синхронно; 23b, 8b).
- **ammo.mjs п. 4/4а:** `reload` принимает сигнал `{ kind: 'sharedCompleted', item }` (ветвь «г»: любой тип, в том числе `extended`; другой `item` — `NO_SIGNAL`; требования к магазину те же; 30e). Чистая функция общей перезарядки (имя — на выбор, напр. `loaderReload`) по п. 4а и D-131 «а»: начало только вкладом персонажа, `n = 0`/`null` → `RangeError` (30d); вклады по порядку, контакт товарища в момент вклада (`NOT_IN_CONTACT`/`COMRADE_DEAD`, вклад не принят), вклад > `left` → `RangeError`; завершающий вклад товарища без вклада персонажа в этом ходу → `PC_CONTRIBUTION_REQUIRED` (30f); отклонённая попытка не меняет `left` и не даёт сигнала; гранты `typeOverride` `source: 'loader'` — один на исполнителя и ход (повтор и `SAME_HALF` — ACTIONS, без изменений, 30g); `left = 0` → `sharedCompleted` и удаление счётчика; сброс — другое не-свободное действие персонажа при `left > 0` или конец хода без вклада персонажа (30–30c). Вклады `loader` не вызывают ветвь «а» `reload` (30h; тест — на уровне сценария/JSDoc). Форму входа/выхода (по вкладу или по ходу) выбрать и описать в JSDoc.
- **conditions.mjs:** `blindnessTest` — `ctx.blindFighting` и `ctx.meleeAttack` (bool) → −15 вместо −30 (2g, 2h). **circumstances.mjs:** `self.blind` (bool) — штраф темноты не применяется (35d, D-131 «б»).
- **fatigue.mjs:** `fatigueModifier(level, { tireless } = {})` → 0 при `tireless` (10–11); **fire.mjs:** `ctx.tireless` в тест СВ горящего (21i).
- JSDoc; записи «Код» карточек.
- **Решения:** D-013…D-131 — правила.

Отчёт пиши строго в указанный файл.
