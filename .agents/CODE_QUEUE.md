
## C-040 · открыта
- Тип: исправления по правкам карточек
- Карточка: `rules-spec/08-combat/OW-COMBAT-ORDERS.md` (и ещё: `CONTACT`, `AMMO`, `CONDITIONS`, `FATIGUE`, `FIRE`)
- Снимок: `c2b0d6c0`
- Ждёт: Q-199
- Модуль: `system/module/data/orders.mjs`, `contact.mjs`, `ammo.mjs`, `conditions.mjs`, `fatigue.mjs`, `fire.mjs`; тесты — соответствующие `tests/rules/*.test.mjs` (при необходимости фикстуры `tests/scenarios/*`)
- Отчёт: `rules-spec/digests/2026-12-07-code-servitors-d130-C-040.md`

### Задание
**Код по правкам карточек** (ревью Q-198 B1–B3 и D-130; `git diff 5cef161d~2 c2b0d6c0 -- rules-spec/08-combat/`). Поведение, не названное ниже, не менять. К каждому пункту — тест по кейсу карточки.
- **orders.mjs, сервиторы:** `servitorKind` + `clypeus`; `praetorian` (bool, по умолчанию `false`) — только при `combat`/`pugnis`/`clypeus`/`gunner`, иначе `RangeError`; состояния: огрин и сервитор с `praetorian` — 4 стадии, сервитор без корпуса — `{healthy, wounded, dead}` (7b); `kind ≠ common` сервитору — только при `order.servitors === true`, проверка `temporary` остаётся раньше (7c); `fire` для `clypeus` → `ORDER_NOT_ALLOWED` (7); `fireAdds` +10 — `gunner` с `praetorian`, `frayAdds` +10 — боевые с `praetorian` (5a — фикстуре `praetorian: true`, 7a).
- **orders.mjs п. 1.5/1.8:** один приказ специальности за ход всего (28a); `order.group = { instance, max }` — один приказ для лимита, ≤ `max` исполнителей, без повторов, другой приказ специальности в ходу → `ORDER_LIMIT`; отказ (`NOT_IN_CONTACT`, `COMRADE_NO_ACTIONS`) места в группе не занимает (7d, 7e); `RangeError` на невалидный `group`.
- **orders.mjs п. 7 + contact.mjs п. 3:** `comrade.runDespiteWounds` (`'scene'` или отсутствует; иное — `RangeError`) → `canRun` true при `wounded`/`heavilyWounded`; `followMove` при `run` — то же (копия в `contact.mjs`, синхронно; 23b, 8b).
- **ammo.mjs п. 4а:** чистая функция вклада «Заряжающего» (имя — на выбор, напр. `loaderReload`): вход `{ item, left, contributions: [{ actor: 'pc'|'loader', type: 'half'|'full' }], loader: { comrade, inContact } }` (или по одному вкладу — по выбору исполнителя, с JSDoc); выход — новый `left`, гранты `typeOverride` `source: 'loader'`, `sharedCompleted`; товарищ не в контакте — `NOT_IN_CONTACT` без изменения `left`; вклад > `left` — `RangeError`; сброс счётчика при ходе без вкладов — вход/выход по карточке (30–30b).
- **conditions.mjs:** `blindnessTest` — `ctx.blindFighting` и `ctx.meleeAttack` (bool) → −15 вместо −30 (2g).
- **fatigue.mjs:** `fatigueModifier(level, { tireless } = {})` → 0 при `tireless` (10–11); **fire.mjs:** `ctx.tireless` в тест СВ горящего (21i).
- JSDoc; записи «Код» карточек.
- **Решения:** D-013…D-130 — правила.

Отчёт пиши строго в указанный файл.
