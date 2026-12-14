# Отчёт: JSDoc-фаззер B-064 по D-152 — инструмент, перепись, пилот jams (C-086)

**Задача:** C-086 (B-064) — фаззер, который ведёт допустимый вход из JSDoc по D-152: помощник
`tests/helpers/jsdoc-shape.mjs`, режим `module` у `fuzzContract`, перепись
`tools/review/jsdoc-census.mjs` и пилот на `system/module/data/jams.mjs` с переводом
`tests/contracts/jams.contract.test.mjs`. Дата: 2026-12-13. Ветка `arena/4f81e741-only-war`.

**Вердикт:** готово. `npm run -s check` — OK; `npm test` — **1657/1657** (было 1623; +34
самотестов нового фаззера и переписи). Правок игрового кода в пилоте не потребовалось:
0 нарушений D-152 на 1376 мутациях jams (см. «Список правок кода»).

---

## 1. Что сделано по шагам карточки

1. **`tests/helpers/jsdoc-shape.mjs` (новый) + `tests/helpers/jsdoc-shape.test.mjs` (новый).**
   По пути модуля и имени экспорта читает исходник, находит JSDoc-блок над `export function`,
   сверяет `@param` с параметрами функции (имя, порядок, умолчание в коде → `[name]`) и строит
   дерево типа по грамматике D-152: примитивы, литералы, записи с `?`, `Array<T>`/`T[]`,
   `Record<string, T>`, `Set<T>`, `(…) => T`, объединения, тегированные объединения,
   `@typedef` модуля и `import('./m.mjs').Name`. `conforms(type, value)` — структурная
   проверка по задокументированным полям; `findMismatch` даёт путь для сообщений.
   Запрещённые типы (`object`, `Object`, `*`, `any`, `{}`, проза в фигурных скобках) и
   неразбираемые типы/неизвестные ссылки/отсутствие JSDoc — `JsdocShapeError` с файлом,
   функцией и параметром (`JSDoc <файл>:<fn>, параметр <p>: …`).
   Самотесты (15): каждая конструкция грамматики, каждый запрещённый тип, неразбираемые типы,
   контекст ошибки, `@typedef`/`import()` на реальных примерах (`validate.mjs:TestResult`),
   обходы `optionalPaths`/`typeAtPath`, правило 6 — тегированный union.
2. **Режим `module` в `tests/helpers/contract-fuzz.mjs`.** `fuzzContract(fn, { name, module, calls })`,
   `module` — путь к модулю относительно корня. `module` + любой из `optional`/`nullable`/`union`
   (глобально или в элементе `calls`) — ошибка «режимы не смешиваются». Старый режим без
   `module` не тронут (25 существующих контрактов проходят как раньше).
   Ожидания строго по D-152: (1) каждая структурная ветка вызова описана в JSDoc;
   (2) каждое необязательное поле/параметр JSDoc встречается хотя бы в одном вызове;
   (3) корректный пример соответствует JSDoc и проходит без броска, вход не меняется;
   (4) мутация вне JSDoc → только `RangeError` (иной исход, включая `TypeError` — нарушение);
   (5) мутация в пределах JSDoc → успех или `RangeError`, иное — нарушение.
   Самотесты правил (в `contract-fuzz.test.mjs`, всего 30): мутант (а) — функция принимает
   `id`-число без `RangeError`; (b) — `TypeError`; (c) — недокументированная ветка вызова;
   (d) — необязательное поле JSDoc без вызовов; (e) — успех на соответствующей мутации
   допустим (мутант «требовать RangeError всегда» роняет `assert.doesNotThrow`);
   смешение режимов — отдельные тесты. Каждый мутант провалил бы свой самотест, если бы
   фаззер его не ловил.
3. **`tools/review/jsdoc-census.mjs` (новый, только отчёт).** Для каждого
   `system/module/data/*.mjs` × экспорта с контрактом в `tests/contracts/` — импортирует
   контрактные файлы через `node:module.registerHooks` (`node:test` — прогон колбэка без TAP,
   `fuzzContract` — запись спецификации вместо прогона), сопоставляет спецификации с
   экспортом по ссылке `fn`, аудирует `auditJsdocSpec` и печатает таблицу «разбирается ли
   JSDoc (и если нет — почему) + сколько мутаций нарушили бы D-152 при текущем коде».
   Полная таблица — в разделе 4 ниже. Остаток модулей аналитик делит по ней.
4. **Пилот `jams.mjs`** — точный JSDoc у всех 8 экспортов с контрактом, контракт переведён
   на `module` (раздел 3), нарушений — 0.

## 2. Пилот jams: таблица «поле → JSDoc → пункт карточки»

Условные требования (грамматика D-152 их не выражает) объявлены `?` в JSDoc, а требование
кода — `RangeError` на вызове без поля; это соответствует D-152 («функция вправе быть строже
на отдельной ветке»: соответствующая мутация допускает успех **или** `RangeError`).

| экспорт | поле/параметр | JSDoc | пункт карточки / источник |
|---|---|---|---|
| effectiveJamTraits | `weapon.reliable?`, `weapon.unreliable?`, `weapon.melee?` | `boolean` | п. 1; `weapon.melee` — Q-147 кейс 73 |
| effectiveJamTraits | `weapon.quality?` | `'poor'\|'common'\|'good'\|'best'` | п. 1 (качество, с. 162–163) |
| effectiveJamTraits | `grants?` (8 полей, все `?`) | `Grants` | п. 0; `holyOilShotsLeft` — п. 2.3 |
| effectiveJamTraits | `traitChanges?` (`op`, `trait?`, `source?`) | `Array<TraitChange>` | п. 0, шаг 4 (FAQ с. 397) |
| jamConsequences | `weapon` (все поля `Weapon` — `assertWeapon`) | `Weapon` | п. 0 |
| jamConsequences | `kind` | `'single'\|'burst'\|'spray'\|'external'` | п. 2.4 |
| jamConsequences | `rng?` | `() => number` | D-149/C-080 (форма до броска к10) |
| resolveJam | `ctx.roll?` | `number` (обязателен для single/burst/melee) | п. 2 (пороги 96/94/91/100) |
| resolveJam | `ctx.testSuccess?` | `boolean` (обязателен для single/burst) | п. 2 [Ц6][Ц15] |
| resolveJam | `ctx.sprayDice?` | `Array<number>` (обязателен для spray) | п. 2 («живая» 9, D-070) |
| resolveJam | `ctx.shooterId?` | `string` (обязателен при `weapon.explosive`) | п. 2.5 (центр взрыва) |
| resolveJam | `ctx.grants?`, `ctx.traitChanges?` | `Grants`, `Array<TraitChange>` | п. 0 |
| resolveJam | `ctx.ammoSpent?` | `number` | п. 2.3 (масло — по патронам, D-059) |
| resolveJam | `ctx.rng?` | `() => number` | D-149/C-080 |
| resolveJam | `ctx.settings?` (`poweredMeleeFailure?`) | `{poweredMeleeFailure?: boolean}` | п. 5 (отказ питания) |
| detonationRaw | `detonation.ammo.damage` | `DamageProfile` (обязателен; `null` → `RangeError`) | п. 2.5, п. 2.7 (C-071) |
| detonationRaw | `detonation.halve` | `boolean` (обязателен) | п. 2.7 (D-149/C-080) |
| overheatEffect | `hands` | `'one'\|'two'` | п. 3 |
| overheatEffect | `holdingArm?` | `'rightArm'\|'leftArm'` (обязателен при `hands: 'one'`) | п. 3 |
| overheatEffect | `dropWeapon`, `wraps` | `boolean` (обязательны, без умолчаний) | п. 3, D-150 R6 |
| overheatEffect | `weapon.damage` | `DamageProfile` (**обязателен** у этого экспорта) | п. 2.6/3 (урон профиля) |
| overheatEffect | `target?` (`tb?`, `pieces?`, `wearer?`, `cover?`) | запись с полями маршрута брони | маршрут `OW-COMBAT-ARMOUR` (п. 3: укрытие игнорируется) |
| overheatEffect | `cover.main?`/`cover.gunShield?`/`cover.heroPosition?` | `CoverPiece\|null` / `boolean` | форма `checkCover` (OW-COMBAT-ARMOUR, Q-266 R3) |
| canAttackWith | `weapon.cannotAttackUntilRound?` | `number` | п. 2.6/3 (`OVERHEATED`) |
| clearJam | `method` | `'standard'\|'ritual'\|'symbol'\|'order'\|'oil'` | п. 4 |
| clearJam | `weapon.jammed?`, `weapon.seized?`, `weapon.stub?` | `boolean` | п. 0, п. 4 [Ц23] |
| clearJam | `weapon.jam?` | `JamObj\|null` (обязателен при `jammed: true` — код) | п. 4 (ошибка данных) |
| clearJam | `weapon.loaded?` | `number` | п. 4 (боезапас) |
| clearJam | `ctx.testSuccess?` | `boolean` (обязателен для standard/ritual/symbol) | п. 4 [Ц1][Ц16][Ц21] |
| clearJam | `ctx.sameSquad?` | `boolean` (обязателен для order) | п. 4, кейс 74, Q-152 |
| clearJam | `ctx.canTouch?`, `ctx.atJamMoment?` | `boolean` | п. 4 [Ц16][Ц21] |
| clearJam | `ctx.comradeDistance?`, `ctx.comradeHears?` | `number`, `boolean` | п. 4, кейс 74a (Q-152) |
| clearJam | `ctx.turnState?` (3 флага `?`) | запись `boolean`-полей | п. 4 (ALREADY_TRIED/ONCE_PER_ROUND/первая за сессию) |
| applyJam | `opts` (`[opts]` — умолчание `= {}` в коде) | запись | п. 6 |
| applyJam | `opts.source` | `string` (обязателен, непустой) | п. 6 (владелец внешней осечки) |
| applyJam | `opts.ammoLossOnClear?` | `'all'\|'none'` | п. 4/6 (`jam.ammoLossOnClear`) |
| applyJam | `opts.protection.neverJam?`, `opts.protection.holyOilShotsLeft` | `boolean?`, `number` | п. 6, D-061 [Ц8][Ц22] |
| applyJam | `opts.rng?` | `() => number` | D-149/C-080 |

`@typedef` в `jams.mjs` (8): `DamageProfile`, `AmmoProfile`, `JamObj`, `Grants`,
`TraitChange`, `Weapon`, `CoverPiece`, `Cover`.

### Список правок кода

**Нет.** Фаззер не нашёл ни одного нарушения D-152: 8 контрактов × режим `module` =
**1376 мутаций, 0 нарушений** (по экспорту: effectiveJamTraits 114, jamConsequences 148,
resolveJam 259, detonationRaw 56, overheatEffect 353, canAttackWith 17, clearJam 214,
applyJam 215). Каждая мутация вне JSDoc и так получает `RangeError` от существующих
проверок (`assertWeapon`/`assertGrants`/`optionalBool`/`intGte`/`requireBool`/валидация
`checkCover` маршрута брони и т. д.); JSDoc написан по поверхности валидации кода и не
расширялся. Прежний контракт вел 20 записей `optional`/`nullable`-исключений — в режиме
`module` их нет: допустимость строится только по JSDoc.

## 3. Перевод контракта jams на режим `module`

- 8 `fuzzContract(...)` → `{ name, module: "system/module/data/jams.mjs", calls }`;
  списки `optional`/`nullable`/`union` и `ex()`-основания сняты; вызовы `{ args, optional }`
  приведены к массивам аргументов.
- Покрытие необязательных полей (D-152) добавлено «кухонной мойкой» — по одному вызову на
  экспорт: `KITCHEN_WEAPON` (все поля `Weapon`, `explosive` + `ammoProfile` вместе —
  `assertWeapon` требует профиль при взрывном), `FULL_GRANTS` (все 8 полей), вызов с
  `target` целиком (`tb`/`pieces: []`/`wearer: {}`/`cover` с `main`+`gunShield`+`heroPosition`
  и их полями), `holdingArm` при `hands: 'one'`, `melee?`, `source` у `traitChanges`,
  `seized`/`stub`/`canTouch`/`atJamMoment`/`turnState` у `clearJam`, `settings`,
  `shooterId`, `ammoSpent` у `resolveJam`.
- Поведенческие вызовы прежних тестов сохранены (пороги, seized, NOT_JAMMED, защита и т. д.).

## 4. Полная таблица переписи (tools/review/jsdoc-census.mjs)

## Перепись JSDoc (D-152, C-086)

| модуль | экспорт | контракт | JSDoc разбирается | нарушений D-152 |
|---|---|---|---|---|
| actions.mjs | actionHits | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:actionHits: незакрытая «{» у типа @param | — |
| actions.mjs | aimAfter | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:aimAfter, параметр ev: запрещённый тип «object» (D-152) | — |
| actions.mjs | attackTestModifiers | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:attackTestModifiers, параметр ctx: запрещённый тип «object» (D-152) | — |
| actions.mjs | canActOutOfTurn | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:canActOutOfTurn: параметр «p» имеет умолчание в коде — объявите [p] | — |
| actions.mjs | canReact | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:canReact, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | canUseAction | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:canUseAction: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| actions.mjs | catalogSubtypes | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:catalogSubtypes, параметр a: запрещённый тип «object» (D-152) | — |
| actions.mjs | effectiveSurprised | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:effectiveSurprised, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | reactionOwnTurnStart | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:reactionOwnTurnStart, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | reactionRoundStart | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:reactionRoundStart, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | spendReaction | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:spendReaction, параметр state: запрещённый тип «object» (D-152) | — |
| actions.mjs | useDelayedAction | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:useDelayedAction: незакрытая «{» у типа @param | — |
| actions.mjs | validateTurn | actions.contract.test.mjs | нет: JSDoc system/module/data/actions.mjs:validateTurn, параметр turn: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | ammoById | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:ammoById: в JSDoc нет ни одного @param | — |
| ammo-special.mjs | applyAmmo | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:applyAmmo, параметр profile: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | applyAmmoProfile | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:applyAmmoProfile, параметр profile: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | blindRounds | ammo-special.contract.test.mjs | да | 0 |
| ammo-special.mjs | bloodletterHit | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:bloodletterHit, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | bloodletterRaw | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:bloodletterRaw, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | canLoad | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:canLoad, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | fireMods | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:fireMods, параметр profile: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | loadSpecialAmmo | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:loadSpecialAmmo, параметр mag: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | magIsTracer | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:magIsTracer, параметр mag: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | tracerDos | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:tracerDos, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | tracerFlame | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:tracerFlame, параметр p: запрещённый тип «object» (D-152) | — |
| ammo-special.mjs | vsMachineRaw | ammo-special.contract.test.mjs | нет: JSDoc system/module/data/ammo-special.mjs:vsMachineRaw, параметр p: запрещённый тип «object» (D-152) | — |
| ammo.mjs | ammoCost | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:ammoCost: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | fireChargedTraitChanges | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:fireChargedTraitChanges: в JSDoc нет ни одного @param | — |
| ammo.mjs | integratedDisconnect | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:integratedDisconnect: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | loaderReload | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:loaderReload: некорректное имя параметра «p.counter» | — |
| ammo.mjs | loaderReset | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:loaderReset: некорректное имя параметра «p.turn» | — |
| ammo.mjs | maximalShot | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:maximalShot: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | powerProfile | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:powerProfile: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | rechargeStatus | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:rechargeStatus: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | reloadHalf | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:reloadHalf: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| ammo.mjs | thrownAmmo | ammo.contract.test.mjs | нет: JSDoc system/module/data/ammo.mjs:thrownAmmo: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| armour.mjs | armourPenalties | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:armourPenalties, параметр pieces: запрещённый тип «object» (D-152) | — |
| armour.mjs | burnAP | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:burnAP: параметр «wearer» имеет умолчание в коде — объявите [wearer] | — |
| armour.mjs | coverAt | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:coverAt: параметр «p» имеет умолчание в коде — объявите [p] | — |
| armour.mjs | isErased | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:isErased, параметр piece: запрещённый тип «object» (D-152) | — |
| armour.mjs | permAP | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:permAP, параметр piece: запрещённый тип «object» (D-152) | — |
| armour.mjs | resolveArmourHit | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:resolveArmourHit: некорректное имя параметра «p.zone» | — |
| armour.mjs | sabatorumZone | armour.contract.test.mjs | да | 0 |
| armour.mjs | syncErased | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:syncErased, параметр piece: запрещённый тип «object» (D-152) | — |
| armour.mjs | warpFilter | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:warpFilter: параметр «p» имеет умолчание в коде — объявите [p] | — |
| armour.mjs | zoneArmour | armour.contract.test.mjs | нет: JSDoc system/module/data/armour.mjs:zoneArmour: параметр «p» имеет умолчание в коде — объявите [p] | — |
| char-damage.mjs | applyCharDamage | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:applyCharDamage: @param ["c","a"] не совпадает с параметрами функции ["c","a","options"] | — |
| char-damage.mjs | applyCharLoss | char-damage.contract.test.mjs | да | 10 |
| char-damage.mjs | applyPermanentCharSet | char-damage.contract.test.mjs | да | 1 |
| char-damage.mjs | assertCharState | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:assertCharState, параметр c: запрещённый тип «object» (D-152) | — |
| char-damage.mjs | currentCharBonus | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:currentCharBonus, параметр mods: запрещённый тип «object» (D-152) | — |
| char-damage.mjs | currentCharValue | char-damage.contract.test.mjs | да | 0 |
| char-damage.mjs | recoverCharDamage | char-damage.contract.test.mjs | да | 5 |
| char-damage.mjs | releaseWoundsHealed | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:releaseWoundsHealed, параметр c: запрещённый тип «object» (D-152) | — |
| char-damage.mjs | unlockCharDamage | char-damage.contract.test.mjs | нет: JSDoc system/module/data/char-damage.mjs:unlockCharDamage, параметр c: запрещённый тип «object» (D-152) | — |
| char-damage.mjs | zeroCharEffect | char-damage.contract.test.mjs | да | 0 |
| circumstances.mjs | attackPermission | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:attackPermission: некорректное имя параметра «p.attackBans» | — |
| circumstances.mjs | circumstanceModifiers | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:circumstanceModifiers: параметр «input» имеет умолчание в коде — объявите [input] | — |
| circumstances.mjs | engaged | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:engaged, параметр a: запрещённый тип «object» (D-152) | — |
| circumstances.mjs | isEngaged | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:isEngaged, параметр x: запрещённый тип «object» (D-152) | — |
| circumstances.mjs | meleeParticipants | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:meleeParticipants, параметр target: запрещённый тип «object» (D-152) | — |
| circumstances.mjs | rangeBand | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:rangeBand: параметр «p» имеет умолчание в коде — объявите [p] | — |
| circumstances.mjs | resolveOpposedVsHelpless | circumstances.contract.test.mjs | нет: JSDoc system/module/data/circumstances.mjs:resolveOpposedVsHelpless: параметр «p» имеет умолчание в коде — объявите [p] | — |
| conditions.mjs | amputationEffects | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:amputationEffects: незакрытая «{» у типа @param | — |
| conditions.mjs | amputationSide | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:amputationSide, параметр effect: запрещённый тип «object» (D-152) | — |
| conditions.mjs | applyBleeding | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:applyBleeding, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | bleedingDeathRoll | conditions.contract.test.mjs | да | 1 |
| conditions.mjs | bleedingHelp | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:bleedingHelp: незакрытая «{» у типа @param | — |
| conditions.mjs | bleedingOfEffect | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:bleedingOfEffect, параметр effect: запрещённый тип «object» (D-152) | — |
| conditions.mjs | blindnessTest | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:blindnessTest: незакрытая «{» у типа @param | — |
| conditions.mjs | breathDeathTimer | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:breathDeathTimer: незакрытая «{» у типа @param | — |
| conditions.mjs | breathHoldTick | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:breathHoldTick, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | breathOxygen | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:breathOxygen, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | deafnessTest | conditions.contract.test.mjs | да | 1 |
| conditions.mjs | fallDamage | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:fallDamage: незакрытая «{» у типа @param | — |
| conditions.mjs | limbLossProcedure | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:limbLossProcedure: незакрытая «{» у типа @param | — |
| conditions.mjs | limbLossResolve | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:limbLossResolve, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | lossOfConsciousness | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:lossOfConsciousness, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | mergeAmputations | conditions.contract.test.mjs | да | 0 |
| conditions.mjs | startBreathHold | conditions.contract.test.mjs | да | 0 |
| conditions.mjs | startVacuum | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:startVacuum: незакрытая «{» у типа @param | — |
| conditions.mjs | stopAllBleeding | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:stopAllBleeding, параметр instances: запрещённый тип «object» (D-152) | — |
| conditions.mjs | stumpCare | conditions.contract.test.mjs | да | 0 |
| conditions.mjs | switchBreathMode | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:switchBreathMode, параметр ctx: запрещённый тип «object» (D-152) | — |
| conditions.mjs | uselessLimbPenalties | conditions.contract.test.mjs | да | 1 |
| conditions.mjs | vacuumRound | conditions.contract.test.mjs | нет: JSDoc system/module/data/conditions.mjs:vacuumRound: незакрытая «{» у типа @param | — |
| creature-traits.mjs | autostabilized | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:autostabilized: параметр «o» имеет умолчание в коде — объявите [o] | — |
| creature-traits.mjs | harmAdmission | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:harmAdmission: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| creature-traits.mjs | isIncorporeal | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:isIncorporeal, параметр c: запрещённый тип «object» (D-152) | — |
| creature-traits.mjs | multiArmAttacks | creature-traits.contract.test.mjs | да | 0 |
| creature-traits.mjs | multiArmGrant | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:multiArmGrant, параметр creature: запрещённый тип «object» (D-152) | — |
| creature-traits.mjs | multiArmModifiers | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:multiArmModifiers: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| creature-traits.mjs | phaseShiftGrant | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:phaseShiftGrant, параметр creature: запрещённый тип «object» (D-152) | — |
| creature-traits.mjs | seriesTargetCheck | creature-traits.contract.test.mjs | да | 0 |
| creature-traits.mjs | traitSkillModifiers | creature-traits.contract.test.mjs | нет: JSDoc system/module/data/creature-traits.mjs:traitSkillModifiers: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| doubles-comrade.mjs | applyComradeHit | doubles-comrade.contract.test.mjs | нет: JSDoc system/module/data/doubles-comrade.mjs:applyComradeHit: @param ["state","opts"] не совпадает с параметрами функции ["state","o"] | — |
| doubles-comrade.mjs | blastComrades | doubles-comrade.contract.test.mjs | нет: JSDoc system/module/data/doubles-comrade.mjs:blastComrades: параметр «opts» имеет умолчание в коде — объявите [opts] | — |
| doubles-comrade.mjs | isDouble | doubles-comrade.contract.test.mjs | да | 0 |
| doubles-comrade.mjs | resolveDouble | doubles-comrade.contract.test.mjs | нет: JSDoc system/module/data/doubles-comrade.mjs:resolveDouble: некорректное имя параметра «ctx.comrades» | — |
| evasion.mjs | applyEvasion | evasion.contract.test.mjs | нет: JSDoc system/module/data/evasion.mjs:applyEvasion, параметр attack: запрещённый тип «object» (D-152) | — |
| evasion.mjs | evasionOptions | evasion.contract.test.mjs | нет: JSDoc system/module/data/evasion.mjs:evasionOptions, параметр attack: запрещённый тип «object» (D-152) | — |
| evasion.mjs | evasionTarget | evasion.contract.test.mjs | нет: JSDoc system/module/data/evasion.mjs:evasionTarget, параметр attack: запрещённый тип «object» (D-152) | — |
| evasion.mjs | evasionTest | evasion.contract.test.mjs | да | 0 |
| fire.mjs | burningTurn | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:burningTurn: незакрытая «{» у типа @param | — |
| fire.mjs | exposureCheck | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:exposureCheck: незакрытая «{» у типа @param | — |
| fire.mjs | exposureDamage | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:exposureDamage: незакрытая «{» у типа @param | — |
| fire.mjs | extinguish | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:extinguish, параметр ctx: запрещённый тип «object» (D-152) | — |
| fire.mjs | extinguishOther | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:extinguishOther, параметр ctx: запрещённый тип «object» (D-152) | — |
| fire.mjs | ignite | fire.contract.test.mjs | нет: JSDoc system/module/data/fire.mjs:ignite, параметр ctx: запрещённый тип «object» (D-152) | — |
| flight.mjs | altitudeAttack | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:altitudeAttack: незакрытая «{» у типа @param | — |
| flight.mjs | altitudeChange | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:altitudeChange: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| flight.mjs | fallDamage | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:fallDamage: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| flight.mjs | flightLost | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:flightLost: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| flight.mjs | flightRules | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:flightRules: в JSDoc нет ни одного @param | — |
| flight.mjs | flightUpkeep | flight.contract.test.mjs | нет: JSDoc system/module/data/flight.mjs:flightUpkeep: @param ["p"] не совпадает с параметрами функции ["o"] | — |
| initiative.mjs | addParticipant | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:addParticipant: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | adjustInitiative | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:adjustInitiative: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | endOfRound | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:endOfRound: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | gmReinitiative | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:gmReinitiative: некорректное имя параметра «p.surprised» | — |
| initiative.mjs | initiativeOrder | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:initiativeOrder: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | riderAndMount | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:riderAndMount: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | rollInitiative | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:rollInitiative: некорректное имя параметра «p.roll2» | — |
| initiative.mjs | roomBreach | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:roomBreach: параметр «p» имеет умолчание в коде — объявите [p] | — |
| initiative.mjs | surpriseRoundActors | initiative.contract.test.mjs | нет: JSDoc system/module/data/initiative.mjs:surpriseRoundActors: параметр «p» имеет умолчание в коде — объявите [p] | — |
| jams.mjs | applyJam | jams.contract.test.mjs | да | 0 |
| jams.mjs | canAttackWith | jams.contract.test.mjs | да | 0 |
| jams.mjs | clearJam | jams.contract.test.mjs | да | 0 |
| jams.mjs | detonationRaw | jams.contract.test.mjs | да | 0 |
| jams.mjs | effectiveJamTraits | jams.contract.test.mjs | да | 0 |
| jams.mjs | jamConsequences | jams.contract.test.mjs | да | 0 |
| jams.mjs | overheatEffect | jams.contract.test.mjs | да | 0 |
| jams.mjs | resolveJam | jams.contract.test.mjs | да | 0 |
| manoeuvres.mjs | consumeFeintMark | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:consumeFeintMark, параметр mark: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | feint | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:feint, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | knockDown | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:knockDown, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | knockDownDamage | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:knockDownDamage, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | knockDownTargets | manoeuvres.contract.test.mjs | да | 0 |
| manoeuvres.mjs | knockDownVia | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:knockDownVia, параметр turnActions: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | manoeuvre | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:manoeuvre, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | opposedResult | manoeuvres.contract.test.mjs | да | 0 |
| manoeuvres.mjs | stunAttack | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:stunAttack, параметр ctx: запрещённый тип «object» (D-152) | — |
| manoeuvres.mjs | takedown | manoeuvres.contract.test.mjs | нет: JSDoc system/module/data/manoeuvres.mjs:takedown, параметр ctx: запрещённый тип «object» (D-152) | — |
| orders.mjs | applicableOrders | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:applicableOrders: некорректное имя параметра «p.testKind» | — |
| orders.mjs | canRun | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:canRun, параметр comrade: запрещённый тип «object» (D-152) | — |
| orders.mjs | comradeFear | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:comradeFear: некорректное имя параметра «p.fearImmune» | — |
| orders.mjs | comradeResolveRound | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:comradeResolveRound: параметр «p» имеет умолчание в коде — объявите [p] | — |
| orders.mjs | comradeTask | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:comradeTask: некорректное имя параметра «p.helpers» | — |
| orders.mjs | endCoverByMove | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:endCoverByMove, параметр comrade: запрещённый тип «object» (D-152) | — |
| orders.mjs | fireOrderCount | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:fireOrderCount, параметр grants: запрещённый тип «object» (D-152) | — |
| orders.mjs | giveOrder | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:giveOrder: незакрытая «{» у типа @param | — |
| orders.mjs | hasFourStages | orders.contract.test.mjs | да | 0 |
| orders.mjs | healWound | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:healWound: некорректное имя параметра «p.healDays» | — |
| orders.mjs | ratlingHiding | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:ratlingHiding: @param ["p","p","p","p","p"] не совпадает с параметрами функции ["p"] | — |
| orders.mjs | repositionOutOfTurn | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:repositionOutOfTurn: параметр «p» имеет умолчание в коде — объявите [p] | — |
| orders.mjs | takeCoverNow | orders.contract.test.mjs | нет: JSDoc system/module/data/orders.mjs:takeCoverNow, параметр comrade: запрещённый тип «object» (D-152) | — |
| quality-area.mjs | areaDamageBase | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:areaDamageBase: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | areaEvasion | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:areaEvasion: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | areaHitDamage | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:areaHitDamage: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | blastDetonation | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:blastDetonation: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | blastRating | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:blastRating: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | blastTargets | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:blastTargets: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | calledShotCheck | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:calledShotCheck: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | demolitionCharge | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:demolitionCharge: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | haywireEffects | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:haywireEffects: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | haywireField | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:haywireField: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | haywireLevelAt | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:haywireLevelAt: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | haywireRollLevel | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:haywireRollLevel: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | ogrynBlast | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:ogrynBlast: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | resolveSprayDamage | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:resolveSprayDamage: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | scatterMissPoint | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:scatterMissPoint: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | scatterModifier | quality-area.contract.test.mjs | да | 0 |
| quality-area.mjs | smokeBlocks | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:smokeBlocks: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | smokeCloud | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:smokeCloud: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | smokeExpiry | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:smokeExpiry: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | sprayHits | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:sprayHits: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-area.mjs | sprayOrigin | quality-area.contract.test.mjs | нет: JSDoc system/module/data/quality-area.mjs:sprayOrigin: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-damage.mjs | accurateBonusCount | quality-damage.contract.test.mjs | нет: JSDoc system/module/data/quality-damage.mjs:accurateBonusCount: незакрытая «{» у типа @param | — |
| quality-damage.mjs | accurateTestModifiers | quality-damage.contract.test.mjs | да | 4 |
| quality-damage.mjs | clampRating | quality-damage.contract.test.mjs | да | 0 |
| quality-damage.mjs | reduceQualities | quality-damage.contract.test.mjs | да | 0 |
| quality-damage.mjs | replacementTarget | quality-damage.contract.test.mjs | нет: JSDoc system/module/data/quality-damage.mjs:replacementTarget, параметр hit: запрещённый тип «object» (D-152) | — |
| quality-damage.mjs | resolveHit | quality-damage.contract.test.mjs | нет: JSDoc system/module/data/quality-damage.mjs:resolveHit, параметр ctx: запрещённый тип «object» (D-152) | — |
| quality-use.mjs | canWield | quality-use.contract.test.mjs | нет: JSDoc system/module/data/quality-use.mjs:canWield, параметр actor: запрещённый тип «object» (D-152) | — |
| quality-use.mjs | twinLinkedHits | quality-use.contract.test.mjs | нет: JSDoc system/module/data/quality-use.mjs:twinLinkedHits: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-use.mjs | twinLinkedModifiers | quality-use.contract.test.mjs | нет: JSDoc system/module/data/quality-use.mjs:twinLinkedModifiers: параметр «p» имеет умолчание в коде — объявите [p] | — |
| quality-use.mjs | twinLinkedReload | quality-use.contract.test.mjs | нет: JSDoc system/module/data/quality-use.mjs:twinLinkedReload: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | attackOrderCheck | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:attackOrderCheck, параметр pcTurn: запрещённый тип «object» (D-152) | — |
| special-comrades.mjs | clypeusWS | special-comrades.contract.test.mjs | да | 10 |
| special-comrades.mjs | comradeHit | special-comrades.contract.test.mjs | да | 1 |
| special-comrades.mjs | directiveCheck | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:directiveCheck, параметр pcTurn: запрещённый тип «object» (D-152) | — |
| special-comrades.mjs | gladiusUltra | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:gladiusUltra: незакрытая «{» у типа @param | — |
| special-comrades.mjs | hasFourStages | orders.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:hasFourStages: в файле нет экспорта с таким именем | — |
| special-comrades.mjs | healMedicae | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:healMedicae: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | healTick | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:healTick: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | interdiction | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:interdiction: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | interdictionExpire | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:interdictionExpire, параметр comrade: запрещённый тип «object» (D-152) | — |
| special-comrades.mjs | interdictionTrigger | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:interdictionTrigger: параметр «p» имеет умолчание в коде — объявите [p] | — |
| special-comrades.mjs | newBattle | special-comrades.contract.test.mjs | нет: JSDoc system/module/data/special-comrades.mjs:newBattle: в JSDoc нет ни одного @param | — |
| special-comrades.mjs | woundTerm | special-comrades.contract.test.mjs | да | 0 |
| suppression.mjs | declareAreaAction | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:declareAreaAction: параметр «ctx» имеет умолчание в коде — объявите [ctx] | — |
| suppression.mjs | overwatchOrder | suppression.contract.test.mjs | да | 0 |
| suppression.mjs | overwatchTrigger | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:overwatchTrigger: @param ["ctx"] не совпадает с параметрами функции ["o"] | — |
| suppression.mjs | pinnedDbModifiers | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinnedDbModifiers: в JSDoc нет ни одного @param | — |
| suppression.mjs | pinnedMove | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinnedMove: @param ["ctx"] не совпадает с параметрами функции ["o"] | — |
| suppression.mjs | pinnedState | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinnedState: @param ["ctx"] не совпадает с параметрами функции ["o"] | — |
| suppression.mjs | pinningRecovery | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinningRecovery, параметр ctx: запрещённый тип «object» (D-152) | — |
| suppression.mjs | pinningTest | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:pinningTest, параметр ctx: запрещённый тип «object» (D-152) | — |
| suppression.mjs | suppressionBurstMode | suppression.contract.test.mjs | нет: JSDoc system/module/data/suppression.mjs:suppressionBurstMode, параметр shots: запрещённый тип «object» (D-152) | — |
| talents-misc.mjs | fireAdmission | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:fireAdmission: параметр «o» имеет умолчание в коде — объявите [o] | — |
| talents-misc.mjs | neverDie | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:neverDie: незакрытая «{» у типа @param | — |
| talents-misc.mjs | quickDrawGrants | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:quickDrawGrants: параметр «o» имеет умолчание в коде — объявите [o] | — |
| talents-misc.mjs | ripperChargeGrant | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:ripperChargeGrant: в JSDoc нет ни одного @param | — |
| talents-misc.mjs | ripperChargeMove | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:ripperChargeMove: незакрытая «{» у типа @param | — |
| talents-misc.mjs | ripperChargeShot | talents-misc.contract.test.mjs | нет: JSDoc system/module/data/talents-misc.mjs:ripperChargeShot: параметр «o» имеет умолчание в коде — объявите [o] | — |
| two-weapon.mjs | hipShootingShots | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:hipShootingShots, параметр wielder: запрещённый тип «object» (D-152) | — |
| two-weapon.mjs | pairSuppressingFire | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:pairSuppressingFire, параметр wielder: запрещённый тип «object» (D-152) | — |
| two-weapon.mjs | pairSuppression | two-weapon.contract.test.mjs | да | 0 |
| two-weapon.mjs | pairTargetCheck | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:pairTargetCheck: незакрытая «{» у типа @param | — |
| two-weapon.mjs | twoWeaponGrant | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:twoWeaponGrant, параметр wielder: запрещённый тип «object» (D-152) | — |
| two-weapon.mjs | twoWeaponModifiers | two-weapon.contract.test.mjs | нет: JSDoc system/module/data/two-weapon.mjs:twoWeaponModifiers: незакрытая «{» у типа @param | — |
| unarmed-grapple.mjs | attackModifierAgainstGrappled | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:attackModifierAgainstGrappled: @param ["grapple","attackerId","opts"] не совпадает с параметрами функции ["grapple","attackerId","o"] | — |
| unarmed-grapple.mjs | controllerAction | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:controllerAction: незакрытая «{» у типа @param | — |
| unarmed-grapple.mjs | grappleAttempt | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:grappleAttempt: незакрытая «{» у типа @param | — |
| unarmed-grapple.mjs | grappleState | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:grappleState: незакрытая «{» у типа @param | — |
| unarmed-grapple.mjs | resolveVsComrade | unarmed-grapple.contract.test.mjs | да | 6 |
| unarmed-grapple.mjs | unarmedAttack | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:unarmedAttack: незакрытая «{» у типа @param | — |
| unarmed-grapple.mjs | unarmedFatigue | unarmed-grapple.contract.test.mjs | да | 0 |
| unarmed-grapple.mjs | unarmedHitEffects | unarmed-grapple.contract.test.mjs | да | 0 |
| unarmed-grapple.mjs | unarmedProfile | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:unarmedProfile: незакрытая «{» у типа @param | — |
| unarmed-grapple.mjs | validateGrappleTurn | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:validateGrappleTurn, параметр turn: запрещённый тип «object» (D-152) | — |
| unarmed-grapple.mjs | victimAction | unarmed-grapple.contract.test.mjs | нет: JSDoc system/module/data/unarmed-grapple.mjs:victimAction: незакрытая «{» у типа @param | — |
| validate.mjs | assertTestResult | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:assertTestResult, параметр r: запрещённый тип «*» (D-152) | — |
| validate.mjs | optionalArray | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:optionalArray, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | optionalBool | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:optionalBool, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | optionalObject | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:optionalObject, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireArray | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireArray, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireBool | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireBool, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireInt | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireInt, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireObject | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireObject, параметр v: запрещённый тип «*» (D-152) | — |
| validate.mjs | requireRecord | validate.contract.test.mjs | нет: JSDoc system/module/data/validate.mjs:requireRecord, параметр v: запрещённый тип «*» (D-152) | — |

### Нарушения по экспортам

- **system/module/data/char-damage.mjs:applyCharLoss** — 10:
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks.0' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks.0.amount' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks.0.source' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 0, путь '0.locks.0.until' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks.0' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks.0.amount' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks.0.source' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
  - [fuzz] applyCharLoss: вызов 1, путь '0.locks.0.until' не описан в JSDoc system/module/data/char-damage.mjs:applyCharLoss — недокументированная ветка (D-152)
- **system/module/data/char-damage.mjs:applyPermanentCharSet** — 1:
  - [fuzz] applyPermanentCharSet: необязательное поле/параметр '3.setValue' из JSDoc system/module/data/char-damage.mjs:applyPermanentCharSet не встречается ни в одном вызове (D-152)
- **system/module/data/char-damage.mjs:recoverCharDamage** — 5:
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks.0' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks.0.amount' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks.0.source' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
  - [fuzz] recoverCharDamage: вызов 0, путь '0.locks.0.until' не описан в JSDoc system/module/data/char-damage.mjs:recoverCharDamage — недокументированная ветка (D-152)
- **system/module/data/conditions.mjs:bleedingDeathRoll** — 1:
  - [fuzz] bleedingDeathRoll: необязательное поле/параметр '0.skipBleedRoll' из JSDoc system/module/data/conditions.mjs:bleedingDeathRoll не встречается ни в одном вызове (D-152)
- **system/module/data/conditions.mjs:deafnessTest** — 1:
  - [fuzz] deafnessTest: вызов 0, путь '0.tag', мутация «строка → число 7» — вне JSDoc system/module/data/conditions.mjs:deafnessTest, ожидался RangeError, получено: успех
- **system/module/data/conditions.mjs:uselessLimbPenalties** — 1:
  - [fuzz] uselessLimbPenalties: необязательное поле/параметр '0.dominantHand' из JSDoc system/module/data/conditions.mjs:uselessLimbPenalties не встречается ни в одном вызове (D-152)
- **system/module/data/quality-damage.mjs:accurateTestModifiers** — 4:
  - [fuzz] accurateTestModifiers: необязательное поле/параметр '0.mode' из JSDoc system/module/data/quality-damage.mjs:accurateTestModifiers не встречается ни в одном вызове (D-152)
  - [fuzz] accurateTestModifiers: вызов 0, путь '0.aimApplied', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateTestModifiers, ожидался RangeError, получено: успех
  - [fuzz] accurateTestModifiers: вызов 1, путь '0.aimApplied', мутация «delete» — вне JSDoc system/module/data/quality-damage.mjs:accurateTestModifiers, ожидался RangeError, получено: успех
  - [fuzz] accurateTestModifiers: корректный вызов 2 не соответствует JSDoc: параметр «ctx»: 0: нет обязательного поля «aimApplied» (тип {accurate?: boolean, ranged: boolean, aimApplied: boolean, mode?: string})
- **system/module/data/special-comrades.mjs:clypeusWS** — 10:
  - [fuzz] clypeusWS: вызов 0, путь '0.id' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 0, путь '0.type' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 0, путь '0.servitorKind' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 0, путь '0.temporary' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 0, путь '0.state' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.id' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.type' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.servitorKind' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.temporary' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
  - [fuzz] clypeusWS: вызов 1, путь '0.state' не описан в JSDoc system/module/data/special-comrades.mjs:clypeusWS — недокументированная ветка (D-152)
- **system/module/data/special-comrades.mjs:comradeHit** — 1:
  - [fuzz] comradeHit: вызов 0: optional запрещён в режиме module (D-152) — режимы не смешиваются
- **system/module/data/unarmed-grapple.mjs:resolveVsComrade** — 6:
  - [fuzz] resolveVsComrade: вызов 0, путь '0.roll', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 0, путь '0.roll', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 1, путь '0.dos', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 1, путь '0.dos', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 1, путь '0.roll', мутация «delete» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех
  - [fuzz] resolveVsComrade: вызов 1, путь '0.roll', мутация «null» — вне JSDoc system/module/data/unarmed-grapple.mjs:resolveVsComrade, ожидался RangeError, получено: успех

### Вне system/module/data/ (не в таблице): 9
- ammo.contract.test.mjs: resolveAmmoDraw
- ammo.contract.test.mjs: reload
- ammo.contract.test.mjs: applyClearJam
- ammo.contract.test.mjs: rechargeInFire
- ammo.contract.test.mjs: rechargeFromSource
- ammo.contract.test.mjs: integratedConnect(laser)
- ammo.contract.test.mjs: integratedConnect(flame/plasma/melta)
- ammo.contract.test.mjs: integratedJamLoss
- quality-area.contract.test.mjs: areaDamageBase

### Ошибки импорта модулей data/
- system/module/data/_module.mjs: foundry is not defined
- system/module/data/fields.mjs: foundry is not defined
- system/module/data/model-checks.mjs: foundry is not defined
- system/module/data/rules.mjs: foundry is not defined


**Сводка переписи:** 240 строк (module × экспорт с контрактом): JSDoc разбирается — **40**,
не разбирается — **200** (причины: запрещённый тип `object` — 83, умолчание в коде без
`[name]` — 54, незакрытая «{» у многострочного типа — 27, `@param` не совпадает с
параметрами — 18, некорректное имя (`p.counter`) — 11, нет `@param` — 6, прочее — 1).
Из 40 разбираемых — **10 экспортов с 40 нарушениями D-152 при текущем коде**
(список и детали выше в разделе «Нарушения по экспортам»): char-damage (applyCharLoss 10,
recoverCharDamage 5, applyPermanentCharSet 1), conditions (bleedingDeathRoll 1,
deafnessTest 1, uselessLimbPenalties 1), quality-damage (accurateTestModifiers 4),
special-comrades (clypeusWS 10, comradeHit 1), unarmed-grapple (resolveVsComrade 6).
Для аналитика: эти 10 — кандидаты на следующие пилоты; 200 неразбираемых — по причинам выше.
Не в таблице: 4 модуля `data/` не импортируются вне Foundry (`foundry is not defined`:
`_module.mjs`, `fields.mjs`, `model-checks.mjs`, `rules.mjs` — их экспортов нет и в
контрактах-кандидатах), 9 спецификаций вне `system/module/data/` (opposed.mjs,
quality-area и др. — вне шага 3 карточки).

## 5. Допущения (D-152 → реализация)

1. **Структурная проверка по задокументированным полям:** поля, не названные в JSDoc,
   значениями не проверяются — гарантия даётся документированностью путей вызова (шаг 1
   режима `module`) и покрытием (шаг 2).
2. **Базовый пример обязан соответствовать JSDoc** (иначе — нарушение с путём и параметром):
   корректность примера — допущение фикстур, проверяемое фаззером.
3. **Тегированный union:** дискриминатор — первое поле, одинаковое у всех объектных веток с
   попарно непересекающимися строковыми литералами; значение сверяется только с веткой,
   указанной тегом (правило 6, самотест).
4. **Условно-обязательные поля** (`roll`, `testSuccess`, `shooterId`, `sprayDice`,
   `holdingArm`, `sameSquad`, `weapon.jam`) — `?` в JSDoc; требование кода на своей ветке —
   `RangeError` (D-152: успех или `RangeError` на соответствующей мутации).
5. **Покрытие** перечисляет объявленные поля/параметры: элемент массива — путь `«0»` (как у
   мутаций); открытые ключи `Record` и элементы `Set` не перечисляются (их набор не
   определён типом) — типовая проверка таких значений идёт через `conforms`/навигацию пути.
6. **Фикстуры выбирают контекст валидации:** поле присутствует в вызове там, где код его
   проверяет (`testSuccess` — single/burst, `sprayDice` — spray, `shooterId` — explosive,
   `holdingArm` — hands: 'one') — иначе мутация не имела бы контекста проверки. Это
   свойство вызовов, а не JSDoc; JSDoc при этом честно объявляет поле необязательным.
7. **`fallbackProfile`** — форма, а не чтение: `requireObject` (Q-263 п. 3), interior jams
   не читает → тип `Record<string, string|number|boolean|null>` с плоской фикстурой.
8. **`target.pieces`/`target.wearer`** — jams только передаёт в `resolveArmourHit`;
   форма элемента/ключей — маршрут `OW-COMBAT-ARMOUR` (пустые `[]`/`{}` в фикстурах).
9. **Перепись** работает через `registerHooks`: колбэки `node:test` выполняются (результат
   проглатывается), `fuzzContract` записывает спецификации; сопоставление экспорта — по
   ссылке `fn`, поэтому чужие модули в строку не попадают.
10. **Старый режим фаззера не изменён:** ожидания/исключения/самотесты D-148/D-150/D-151
    проходят как раньше (25 контрактов).

## 6. Проверки

- `npm ci` — не требовался (node_modules на месте).
- `npm run -s check` — **OK** (eslint, docs, tables; предупреждения `!` про keywords у
  `OW-DATA-ACTOR.md`/`OW-DATA-ITEM.md` — существовали до задачи, к файлам C-086 не относятся).
- `npm test` — **1657/1657** (включая 8 контрактов jams в режиме `module`, 30 самотестов
  `contract-fuzz`, 15 самотестов `jsdoc-shape`; 25 старых контрактов — без изменений).
- Инструмент переписи прогнан отдельно: `node tools/review/jsdoc-census.mjs` (таблица выше).

## 7. Файлы задачи

- новые: `tests/helpers/jsdoc-shape.mjs`, `tests/helpers/jsdoc-shape.test.mjs`,
  `tools/review/jsdoc-census.mjs`, этот отчёт;
- изменённые: `tests/helpers/contract-fuzz.mjs` (режим `module`, `auditJsdocSpec`),
  `tests/helpers/contract-fuzz.test.mjs` (+самотесты правил), `system/module/data/jams.mjs`
  (8 `@param` + 8 `@typedef`), `tests/contracts/jams.contract.test.mjs` (режим `module`).

## Ответ аналитика

Импортировано коммитом `aabda78f`. Проверка зелёная, 1657 тестов. Инструмент и пилот приняты до ревью Q-277. Перепись использована для нарезки перевода на группы (C-088 и дальше).
1. **Допущение 4 (условно-обязательные поля как `?`) отменено D-153 п. 1.** Поля `roll`/`testSuccess`/`sprayDice` по `kind`, `testSuccess`/`sameSquad` по `method` и `holdingArm` по `hands` описываются размеченным объединением. Это переделка `jams.mjs` в C-088. `shooterId` (условие `weapon.explosive` вне записи) и `weapon.jam` остаются `?` с комментарием.
2. **«JSDoc написан по поверхности валидации кода»** — так больше нельзя (D-153 п. 3). Пилот это не нарушил, потому что таблица ссылается на пункты карточки. Но порядок работы в следующих группах — от карточки к коду.
3. **Допущение 8** (`target.pieces`/`target.wearer` как `[]`/`{}`) — по D-153 п. 4 тип из `armour.mjs` через `import()`. Сделать в C-088.
4. **Допущение 3** (дискриминатор — первое поле записи) — эвристика, проверит Q-277. Предпочтительно явное правило: общее поле со строковыми литералами, различными во всех ветках.
