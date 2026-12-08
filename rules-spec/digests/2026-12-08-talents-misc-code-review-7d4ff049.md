# Ревью кода — C-049 (OW-COMBAT-TALENTS-MISC, пп. 0–4 + стыки ACTIONS/FATIGUE/FIRE/CRITICAL)

**Снимок:** `7d4ff049` (C-048, C-049: code from arena/b2e1a170-only-war@d3a2e29).
**Исполнитель:** C-049 — отчёт `rules-spec/digests/2026-12-08-code-talents-misc-C-049.md`.
**Объект:** `system/module/data/talents-misc.mjs` (новый, 177 строк) + правки `actions.mjs`, `fatigue.mjs`, `fire.mjs`, `critical-effects.mjs` + тесты `tests/rules/talents-misc.test.mjs` (новый), `actions.test.mjs`, `character.test.mjs`, `fire.test.mjs`, `critical-effects.test.mjs`.
**Дифф:** `git diff b41500aa 7d4ff049 -- talents-misc.mjs actions.mjs fatigue.mjs fire.mjs critical-effects.mjs …tests` (+469/−17).

## Вердикт: PASS

Реализация соответствует формализации OW-COMBAT-TALENTS-MISC пп. 0–4 (проверена вручную, все функции), делегированные правки четырёх карточек-стыков — только порученное, прежнее поведение не нарушено. Тесты — кейсы 1–39 и границы TALENTS-MISC, ACTIONS 98, FATIGUE 12–14, FIRE 21j–21m, CRITICAL 47–49 — ожидания из таблиц, стыки живыми импортами. `npm run -s check`: lint-v14 OK; тесты **1122/1122**; i18n OK (131); карточки 53 (implemented 53); tables OK (31). Блокирующих замечаний нет, `needs-ruling` не требуется.

## 1. `talents-misc.mjs` против «Формализации» пп. 0–4

**п. 1 «Огневой натиск»** — соответствует пп. 1.1–1.3:
- `ripperChargeGrant()` → `{ kind: 'extraAction', id: 'ripperCharge', type: 'full', subtypes: ['move'], source: 'ripperCharge' }` — ACTIONS п. 2.0 (`id` вне каталога, тип/подтипы из гранта). Подтипа `attack` у перемещения нет.
- `ripperChargeMove({ metres, B, towardEnemy, roughTerrain, agilityTest })`: `metres` не число ≥ 0 — `RangeError`; флаги не boolean — `RangeError` (включая `towardEnemy`); `towardEnemy ≠ true` → `{ ok:false, code:'NOT_TOWARD_ENEMY' }`; дистанция — `movementRates(B, { difficultTerrain }).charge` (натиск 3B; `B ≤ 0` — особая строка 2 м, как в OW-CORE-MOVEMENT): `metres > charge` → `{ ok:false, code:'TOO_FAR' }`. **Минимума 4 м и разбега нет** (кейс 2: 12 → ok, 13 → TOO_FAR; гвардеец БЛ 3 — натиск 9). Пересечённая местность (D-141 «е»): ×½ и средний (+0) тест Ловкости; `roughTerrain: true` без `agilityTest` или с неверным `agilityTest` — `RangeError`; провал → `{ ok:true, metres, fell:true }` (падает там, где упал, свободной очереди нет). Порядок проверок в коде: RangeError-валидация → NOT_TOWARD_ENEMY → TOO_FAR → fell — формализация не фиксирует строгий порядок между `NOT_TOWARD_ENEMY`/`TOO_FAR`, код корректен (первая метка).
- `ripperChargeShot({ endsInEnemyMeleeReach })`: `true` → `{ grant:null, reason:'IN_MELEE_REACH' }` (какого-либо врага в досягаемости); иначе грант `{ kind:'extraAction', id:'fullAuto', type:'free', subtypes:['attack','ranged'], source:'ripperChargeShot', testMod:0 }`. `endsInEnemyMeleeReach` не boolean — `RangeError`.

**п. 2 «Несгораемый»** — `fireAdmission({ target, attack })`: `fire ∈ target.immune` ∧ (`flame` ∨ `psychicFire`) → `{ admitted:false, reason:'FIRE_IMMUNE' }`, иначе `{ admitted:true, reason:null }`. Порядок п. 2.3 как `harmAdmission` CREATURE-TRAITS п. 7 (получатель → допуск, недопущенное дальше не обрабатывается) — принадлежит вызывающей стороне, модуль соответствует. `attack.flame`/`psychicFire` заданы и не boolean, `target.immune` не массив — `RangeError`.

**п. 3 «Неубиваемый»** — `neverDie({ category, inCombat, active, incapacitated, actionCheck, fate, pool?, index?, thresholds?, d10? })`: порядок проверок в коде совпадает с формализацией (первая сработавшая — итог, очко не тратится):
1. `RangeError`: `category` ∉ {wounds, fatigue, stun}; `inCombat`/`incapacitated` не boolean; `active` не массив;
2. `inCombat: false` → `NOT_IN_COMBAT`;
3. `active.includes(category)` → `ALREADY_ACTIVE` (без траты и броска);
4. `incapacitated: true` → `INCAPACITATED` (без траты/броска/гранта; подсчёт вызывающей стороной — как в формализации);
4a. `actionCheck.ok === false` → `{ ok:false, code }` — `errors[0].code` либо `code` (кейс 29); нет `actionCheck` → `RangeError`;
5. `spendFate` → `null` → `NO_FATE`; D-030 («Трата без расхода») → `deducted:false`, грант выдаётся.
Успех: `{ ok:true, grant:{ kind:'neverDie', category, until:'endOfCombat' }, fate, deducted, rolled }`.
Подавление — не фильтр (экземпляры хранятся, сроки идут); состав подавления — в `isSuppressed` CRITICAL п. 6 (см. ниже). Смерть не предотвращается.

**п. 4 «Вкус пепла»** — эффект через входы FATIGUE: `fatigueModifier` −20 (при `tireless` — 0), `unconsciousMinutes` ×2, `applyFatigue` — порог/рост/отдых без изменений (удваиваются эффекты, не уровни). Сочетания: `tireless` ×2 = 0; `neverDie` fatigue — 0 и без потери сознания до конца боя.

## 2. Правки стыковых модулей

- **`actions.mjs` (ACTIONS п. 2.0, 4.1)** — `validateGrants`: необязательное `testMod` (целое) только у гранта `extraAction` с подтипом `attack` (иначе `RangeError`); `attackTestModifiers`: вход `grantTestMod` — элемент `{ source:'action', value:grantTestMod }` **вместо** каталожного (−10 для длинной очереди). Прочие пункты п. 4 — как обычно. Прежние выходы без `grantTestMod` не изменились.
- **`fatigue.mjs` (FATIGUE, D-140 «в», «д»)** — `fatigueModifier(level, { tireless, tasteOfAsh, neverDie })` (−20 / 0 / ×2 / 0, флаги не boolean — `RangeError`); `unconsciousMinutes(T, { tasteOfAsh })` — `2 × max(1, 10 − T)`; `applyFatigue(T, current, gained, { tasteOfAsh, neverDie })` — `neverDie` — без потери сознания при `fatigue > T`. Прежние выходы без флагов — не изменились.
- **`fire.mjs` (FIRE п. 2.2–2.3)** — `burningTurn` принимает `ctx.tasteOfAsh`/`ctx.neverDie` (bool) и передаёт в `applyFatigue` и в `fatigueModifier` теста СВ. Прежние выходы без флагов — не изменились.
- **`critical-effects.mjs` (CRITICAL п. 6, п. 8, D-140 «в», «г», D-141 «д»)** — `isSuppressed(instance, ctx)` вход `neverDie: { wounds, stun }`: `stun` — любого источника; `wounds` — `source:'crit'` категорий `penalty`, `limb` (кроме `limbUseless` `untilSurgery`), `move` длительные (`half`/`fixed1m`/`noRunCharge`/`standUpFull`), `action` (`actionLimit`, `forcedAction`), `condition` (`unconscious`, `blind`/`deaf` с длительностью); **не** подавляются `death`, `limbLoss`, `bleeding`, мгновенные, `item`, `area`, `ignite`. Подавление — не фильтр. Новая `effectiveChar(c, { neverDieWounds, combatStart, halved?, setValue? })` = `max(current, combatStart)`; `combatStart` обязателен при активном гранте (RangeError); импорт `currentCharValue` из `char-damage.mjs` (направление critical-effects → char-damage, цикла нет).

## 3. Тесты

- `tests/rules/talents-misc.test.mjs` — 39 кейсов + границы пп. 1.2/3.1; ожидания из таблиц. Стыки живыми импортами: `movementBase`, `validateTurn`/`attackTestModifiers`/`canUseAction`/`canReact`/`canActOutOfTurn` (ACTIONS), `testTarget`, `applyFatigue`/`fatigueModifier`/`unconsciousMinutes` (FATIGUE), `isSuppressed`/`isEffectActive`/`effectiveChar`/`filterCritEffects` (CRITICAL пп. 4–6), `zeroCharEffect`/`applyCharDamage`/`applyCharLoss`/`currentCharValue`/`currentCharBonus` (п. 8), `burningTurn`/`ignite` (FIRE).
- `actions.test.mjs` — кейс 98 (а)–(е); `character.test.mjs` — кейсы 12–14 FATIGUE + границы флагов; `fire.test.mjs` — 21j–21m; `critical-effects.test.mjs` — 47 (а)–(в), 48, 49 + границы `effectiveChar`.

## 4. Неявные допущения (в отчёте исполнителя нет разделов «Допущения» / «Вопросы к карточке»)

- **Порядок проверок в `ripperChargeMove`** — RangeError-валидация предшествует `NOT_TOWARD_ENEMY`/`TOO_FAR`; формализация п. 1.2 фиксирует только кодовые метки, не порядок между ними (первая сработавшая). Допустимо (стандартная конвенция, как в других модулях).
- **`actionCheck.code` защитная запись** — при `ok:false` без `errors[0].code` код вернутся как `undefined`; для `validateTurn`/`canActOutOfTurn`по контракту код всегда есть. Допустимо.
- **`spendFate` не мутирует состояние судьбы** — `neverDie` выдаёт новый `state` (смещённый объект); вызов со стороны вызывающей стороны — модулю не нужно хранить судьбу. Допустимо.
- **`effectiveChar` — опции `halved`/`setValue` и снимок `combatStart`** — вход вызывающей стороны; модуль не хранит бой. Допустимо (формализация п. 8 прямо предписывает снимок начала боя).
- **`isSuppressed` — проверка `instance.duration === 'untilSurgery'`** — сопоставление со строковой длительностью; в словарях CRITICAL `untilSurgery` — фиксированное значение. Допустимо.
- **`burningTurn` — при `neverDie` усталость не приводит к потере сознания, и тест СВ проводится** — это прямое следствие п. 3.4 + п. 2.2 (формализация), не допущение.

Ничего не требует правки карточки или `needs-ruling`.

## Замечания (не блокирующие)

- **O1:** `isSuppressed` дублирует состав «не подавляемых» категорий в комментарии (`death`, `limbLoss`, `bleeding`, мгновенные, `item`, `area`, `ignite`) — читаемо, но состав не вычисляется; при добавлении новой категории CRITICAL стоит перепроверить ветку. Консистентно с реализованной логикой.
- **O2:** `ripperChargeShot` не проверяет, что `endsInEnemyMeleeReach` совпадает с реальным положением (модуль не знает поля боя) — договорённость с вызывающей стороной, как и для других входов («подтверждает вызывающая сторона / Мастер»). Допустимо.
- **O3:** `neverDie` не проверяет `fate` структуру — `spendFate` делает это (OW-CHAR-FATE); соответствует конвенции «валидация у владельца данных».

## Проверки

- `npm ci` → `npm run -s check`: lint-v14 OK; тесты **1122/1122** (+46); i18n OK (131); карточки 53 (implemented 53); tables OK (31).
- Пробы ручного запуска (П1–П7): пп. 1–2 (гранты, перемещение: дистанция/TOO_FAR/NOT_TOWARD_ENEMY/B≤0/×½/fell/RangeError; очередь IN_MELEE_REACH/грант testMod 0); ACTIONS (grantTestMod → `{source:'action', value}`, validateGrants); пп. 2–3 (FIRE_IMMUNE, порядок); п. 3 (RangeError-порядок, NOT_IN_COMBAT, ALREADY_ACTIVE, INCAPACITATED, actionCheck-CAPPED, NO_FATE, D-030); п. 4 (−20/0/×2/беспамятство/neverDie); FIRE 21j–21m (цель 5/25, 14 мин, в сознании); CRITICAL (состав подавления, effectiveChar) — все зелёные.
