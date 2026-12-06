

## T-005 · открыта
- Тип: сценарии
- Карточка: `rules-spec/08-combat/OW-COMBAT-INITIATIVE.md` (сценарии полного раунда; модули ниже)
- Снимок: `20a14330`
- Ждёт: C-036, C-037
- Файл тестов: `tests/scenarios/round.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-scenarios-round-T-005.md`

### Задание
Сценарии **раунда боя целиком** — новые модули в связке со старыми.
1. **Засада:** внезапность и раунд внезапности (INITIATIVE `surpriseRoundActors`, ACTIONS `effectiveSurprised`, +30 по захваченным п. 4.6, CIRCUMSTANCES `surpriseBonusApplied`), затем инициатива всех и порядок с ничьей (INITIATIVE `rollInitiative`, `initiativeOrder`).
2. **Приказ «Огонь!»:** сержант отдаёт приказ товарищу (ORDERS `giveOrder`, CONTACT), выстрел с бонусом `fireOrder` (лучший, D-123 «а»; трассеры AMMO-SPECIAL), кость приказа в урон (`ceil(raw/2)`), укрытие и броня (ARMOUR).
3. **Эффекты при попадании:** «Огненное» после урона с критом (ONHIT п. 1 — усталость крита до теста, `ignite` → FIRE), «Оглушающее» или «Опутывающее» по цели в стрелковой ячейке (отмена ямой по зоне, ONHIT п. 0).
4. **Конец раунда:** снятие эффектов «до конца раунда» (INITIATIVE `endOfRound`), новый участник посреди раунда (`addParticipant`).
- Модули: `initiative`, `actions`, `circumstances`, `orders`, `contact`, `ammo-special`, `quality-onhit`, `armour`, `damage`, `wounds`, `critical`, `fire`, `fatigue`, `conditions`.
- **Решения:** D-013…D-127 — правила.

Отчёт пиши строго в указанный файл.
