## Q-205 · открыта
- Тип: ревью правок карточек
- Карточка: `rules-spec/08-combat/OW-COMBAT-ACTIONS.md` (и ещё: `QUALITY-ONHIT`, `CRITICAL`, `CRIT-IMPACT`, `SUPPRESSION`, `ORDERS`)
- Снимок: `6d714d33`
- Отчёт: `rules-spec/digests/2026-12-07-backlog-group1-d134-review-6d714d33.md`

### Задание
**Проверка исправлений по ревью Q-204** (отчёт `rules-spec/digests/2026-12-07-backlog-group1-d133-review-1135eea8.md`, B1–B5, O1) и решения **D-134** — `git diff 1135eea8 6d714d33 -- rules-spec/08-combat/`. Повторное ревью: только изменённые места.
1. **ACTIONS п. 12** (B1–B3, D-134 «г»): поля приёмов `grapple`/`takedown`/`replaceAttack`/`whirlwind` у обязательной атаки; перемещающие действия строк 4/6 (`standUp`, `manoeuvre`, `followMove`, `charge` — нет); вход `prone` (подъём — часть принуждения); «Невозможность» по реально выданным грантам; порядок `CAPPED` раньше `COMPULSION`; кейсы 72, 74, 80 (фикстуры), 83–86.
2. **`canActOutOfTurn` и потребители** (B4, D-134 «а», «б»): CRIT-IMPACT (строка 8-17/10+, стык, кейс 14d — долг сильнее D-129 «а»), SUPPRESSION п. 3 (кейс 28), ACTIONS п. 8 `delayedHalf` (кейс 87) — состояние не снимается.
3. **CRITICAL п. 0 / QUALITY-ONHIT п. 0** (B5, D-134 «в»): выход `received` (`n` после шагов 1 и 1а, до 1б) как вход порога пп. 2, 3, 7; кейсы CRITICAL 46, QUALITY-ONHIT 32–34.
4. **ORDERS** — фикстуры 30, 33 (O1).
- Допущения D-134 (последний пункт решения) оценить отдельно.
- **Вердикт — по каждой карточке отдельно.** Статусы не менять.
- **Решения:** D-013…D-134 — правила.

Отчёт пиши строго в указанный файл.
