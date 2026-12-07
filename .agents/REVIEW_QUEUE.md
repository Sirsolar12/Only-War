## Q-202 · открыта
- Тип: ревью кода
- Карточка: `rules-spec/08-combat/OW-COMBAT-ORDERS.md` (и ещё: `CONTACT`, `AMMO`, `CONDITIONS`, `CIRCUMSTANCES`, `FATIGUE`, `FIRE`)
- Снимок: `89b9b214`
- Исполнитель: `arena/b2e1a170-only-war@b4dea0f (C-040)`
- Отчёт: `rules-spec/digests/2026-12-07-servitors-d130-code-review-89b9b214.md`

### Задание
**Ревью кода (объём — C-040: сервиторы, D-130, D-131)** — по разделу «Ревью кода» этого файла. Задание исполнителя — история `.agents/CODE_QUEUE.md` (C-040), отчёт `rules-spec/digests/2026-12-07-code-servitors-d130-C-040.md`; дифф — `git show 89b9b214 -- system/ tests/`.
1. `orders.mjs` сервиторы: `SERVITOR_KINDS`/`PRAETORIAN_KINDS`/`COMBAT_SERVITOR_KINDS`, `praetorian` (`RangeError`), набор состояний по корпусу, `order.servitors` после проверки `temporary`, `isAttackingExecution` для рабочего (каталог ACTIONS — подтип `attack`), прибавки `fireAdds`/`frayAdds` только с корпусом; кейсы 7, 7a–7c3, 7f, фикстура 5a.
2. `orders.mjs` п. 1.5/1.8: один приказ специальности за ход, `order.group` — неизменяемость (`RangeError` 7g), `max`, повторы, отказ не занимает места, порядок проверки группы относительно отказов контакта/бюджета; кейсы 28a, 7d, 7e, 7g.
3. `orders.mjs` п. 7 / `contact.mjs` `followMove`: `runDespiteWounds` — синхронность копии; при гранте в `followMove` не требуется `comrade.state` — допустимо ли относительно D-129 «б»; кейсы 23b, 8b.
4. `ammo.mjs` `loaderReload`/`loaderReset` (п. 4а, D-131 «а», Q-200 B1–B3, Q-201 O1–O3): начало вкладом персонажа, `pcTurn`, `PC_CONTRIBUTION_REQUIRED` для завершающего вклада товарища, незавершающий вклад товарища без вклада персонажа и сброс в конце хода, отклонённая попытка без изменений, грант `typeOverride`, `sharedCompleted` в `reload` (ветвь «г», `NO_SIGNAL` до `NOT_COMPLETED`); кейсы 30–30h, 30g через `validateTurn` — без подгонки.
5. `conditions.mjs` `blindnessTest`, `circumstances.mjs` `self.blind`, `fatigue.mjs`/`fire.mjs` `tireless`: валидация новых булевых входов (`ctx.blindFighting`, `ctx.meleeAttack`, `ctx.tireless` не проверяются на boolean — расхождение с картой входов?); кейсы 2g, 2h, 35d, 10–11, 21i.
- **Решения:** D-013…D-131 — правила.

Отчёт пиши строго в указанный файл.

