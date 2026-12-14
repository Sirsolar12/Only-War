# C-036 — код: реализация карточки `OW-COMBAT-QUALITY-ONHIT` (пп. 0–9, verified)

## Вердикт
готово. Модуль `system/module/data/quality-onhit.mjs` (новый) + `tests/rules/quality-onhit.test.mjs` (новый, 44/44) — все тест-кейсы карточки 1–31 (включая 28j–28o). Стыки — только живыми импортами (`dice/auto`, `dice/modifiers`, `critical`, `crit-rows`, `fire`, `fatigue`, `armour`, `quality-damage`, `jams`, `critical-effects`, `actions`); формулы соседей не дублируются. Карточка — `status: implemented`, `code:`/`tests:` заполнены.

## Структура модуля
- **п. 0** — `hitFlag(p)`: прямое попадание с броском урона — `hit = landed ∧ ¬cancelled ∧ ¬stoppedByCover` по выходу `resolveArmourHit` (флаги всегда boolean — C-032); безуронное (болас/площадное без `raw`) — укрытие не проверяется (нет `raw`), отмена ямой — по зоне и виду (D-053, ревью Q-177): `landed ∧ ¬(inFieldPit ∧ body/legs ∧ ¬blast ∧ ¬spray)`.
- **п. 1** — `applyOnHit(ctx)`: запись урона (`resolveHitDamage` CRITICAL п. 0) и крит. эффект строки (`critRowEffects`) **до** тестов — `fatigue` корректирует `t` (кейс 28m: цель теста 25); «Токсичное» записывает доп. урон до пп. 4–7; смерть (эффект `death` строки) останавливает остальные тесты; особенности по порядку пп. 2–8.
- **п. 2** — `applyCrippled` (одно состояние D-096 «в»: больший X → x+zone новые, равный → zone последнего, меньший — без изменений; длительность `firstOf([endOfCombat, untilHealed])`), `crippleTrigger` (half 1 / full 2 / free и реакция 0; срабатывание в начале действия, после которого превышено одно частичное; кейсы 2–5 — включая SAME_HALF/FULL_PLUS_HALF через `validateTurn` ACTIONS), `applyWoundsDamage` (kind `'other'` — уклонения и гнева нет).
- **п. 3** — `toxicHit`: `hit ∧ dealt ≥ 1 ∧ ¬toxin` → тест Вын −10·X (предел ±60 внутри `testTarget`); провал → `applyWoundsDamage` к10 типом оружия в зону попадания; `toxicOverride` (замена урона/эффекты); кейсы 8–11, 27.
- **п. 4** — `orderDie` (D-107 «б»: `landed`, source `'weapon'`, `flame`, `target.burning ≠ null`, `target.flameOrder` → `{raw}`; кейсы 28–31), `flameIgnite` (тест «Средний (+0)» через `fire.ignite`: горящая — слияние D-107 «а»; `autoIgnite` — без теста; кейсы 12–13), `vehicleFireTest` (кейс 26). Кость приказа в уроне — п. 5а `OW-COMBAT-QUALITY-DAMAGE` (`resolveHit({orderDie})`): значения к5 `ceil(raw/2)`, пул `orderBonus`, «Примитивное»/«Проверенное»/«Разрывное» к ней не применяются, замена ступенями (`replacementTarget`), «Смерть служит праведникам» (`sourceSet pool orderBonus, index 0`), грань в `faces[]` для гнева; натуральные грани — в `sprayDice` JAMS п. 2.2 (кейсы 28, 28a–28h).
- **п. 5** — `hallucinogenicHit` + `hallucProtection` (D-115: респиратор +30/+10 good **с перебросом**; костюм или негазовый +20 без; не складываются); провал → к10 Таблицы 6-7 («0» = 10, D-098 «а») → `hallucination {row, rounds(1+dof)}`; повторное — продление **оставшегося** срока на 1+dof, строка прежняя (D-098 «б», кейс 16a/16b); строки 1–2 — `stun {duration: {linked}}` только при `stun ∉ immune` (кейс 16c; стимм — `isSuppressed` CRITICAL п. 6); строка 2 — `dropItem`; строки 3/4/6/0 — `compulsion {row, required}` (Q-104); строка 7 — helpless; 8 — «Неистовство»; 9 — Страх (3); кейсы 14–16c.
- **п. 6** — `concussiveHit`: тест Вын −10·X («Оглушающее (0)» — без штрафа, кейс 18); `stun ∈ immune` — теста нет; **независимо** от теста `dealt > sb` → prone; кейсы 17, 17a (цель теста 25 — Вын 35 − 10), 27a (`clamp(−80 + 20) = −60`, цель −25, dof 7).
- **п. 7** — `shockingHit`: `hit ∧ dealt ≥ 1 ∧ ¬stun` → средний тест; кейсы 19–21.
- **п. 8** — `snareHit` (тест Лов −10·X без урона; уже обездвижена — новый тест, провал → `x = max` D-100 «е», успех — без изменений; кейсы 22, 22a, 28o), `snareEscape` (Сил/Лов −10·X, полное действие, одна за ход; кейс 23), `snareTurnAction` (только попытки освободиться; кейс 24), 28n (болас в яме — не hit).
- **п. 9** — `holyTb` (`sanctified` → БВ без прибавки «Демонического», передача до шага 4; кейсы 25, 25a: Вын 42 → БВ 4, raw 11 → 7 урона); флаг для фильтров — `attack.sanctified` (`filterCritEffects`).

## Не менялось
`armour.mjs`, `damage.mjs`, `critical.mjs`, `crit-rows*`, `fire.mjs`, `quality-damage.mjs`, `jams.mjs`, `actions.mjs`, `critical-effects.mjs` — потребление только импортами. Решения D-013…D-126 — правила, не код.

## Проверка
`node --test tests/rules/quality-onhit.test.mjs` — 44/44. `npm run -s check`: lint-v14 OK; тесты **834/834**; i18n OK (131); карточек 49 (draft 1, verified 1, implemented 47); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-06. Снимок карточки `30c8c8e1`.
