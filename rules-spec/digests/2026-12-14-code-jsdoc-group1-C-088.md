# Код: JSDoc-режим контрактов группы 1 (B-064, D-152, D-153) — C-088

- **Задача:** C-088 (claim `543672e`), ветка `arena/4f81e741-only-war`.
- **Снимок аналитика:** `f2f37d2` (HEAD ветки аналитика на момент claim; новых коммитов после fetch не было).
- **Карточки:** `OW-COMBAT-CRITICAL`, `OW-COMBAT-CONDITIONS`, `OW-COMBAT-JAMS` (полный объём) и `OW-COMBAT-ARMOUR` (только формы — `@typedef` для `target`).
- **Модули:** `validate.mjs`, `char-damage.mjs`, `conditions.mjs`; доделка пилота `jams.mjs` (D-153 п. 1, п. 4); `armour.mjs` — только typedef; `wounds.mjs` — только `@typedef Wounds` (владелец формы для `import()`).
- **Процесс:** D-148…D-157. Механика не менялась (D-146); каждое нарушение D-152 исправлено в коде как `RangeError`; `tests/rules/*` не правились, только дополнялись ранее.

## 0. Шаг 0 — nullProto (D-157 п. 3, доделка C-094)

- `tests/helpers/contract-fuzz.mjs`: мутация «объект без прототипа» = **пустой** `Object.create(null)` на любой позиции (7 yield-мест, только режим `module`), самотест `fail(\`${v}\`)` на number ловится; `tests/helpers/contract-fuzz.test.mjs` — **71/71** (70 прежних + 1 новый).
- Перепись `tools/review/jsdoc-census.mjs` (строки — см. § 5).

## 1. Таблица «экспорт → поле → JSDoc → основание»

Ниже — **каждое** необязательное поле (`?`), каждое `|null` и каждая ветка объединения у экспортов четырёх модулей (по фактическому разбору `tests/helpers/jsdoc-shape.mjs`, `parseModuleParams`). Основание: пункт карточки (где JSDoc/карточка его фиксирует) / D-NNN / тест. Тип `unknown` — только `validate.mjs` (D-153 п. 2, карточка `OW-DATA-VALIDATE*` не существует — база: D-153 п. 2 + `tests/rules/validate.test.mjs`).


## validate.mjs
### assertTestResult — без ? — основание: D-152/D-153; контракт модуля
### optionalArray — основание: D-153 п. 2 (`unknown` — только validate.mjs); D-152 п. 4 (покрытие `[v]`/`[fallback]`); `tests/rules/validate.test.mjs`; `validate.contract.test.mjs`
| ? | `[v]` | unknown | | D-153 п. 2 (`unknown` — только validate.mjs); D-152 п. 4 (покрытие `[v]`/`[fallback]`); `tests/rules/validate.test.mjs`; `validate.contract.test.mjs` |
| ? | `[fallback]` | Array<unknown> | | D-153 п. 2 (`unknown` — только validate.mjs); D-152 п. 4 (покрытие `[v]`/`[fallback]`); `tests/rules/validate.test.mjs`; `validate.contract.test.mjs` |
### optionalBool — основание: D-153 п. 2; D-152 п. 4; `tests/rules/validate.test.mjs`; `validate.contract.test.mjs`
| ? | `[v]` | unknown | | D-153 п. 2; D-152 п. 4; `tests/rules/validate.test.mjs`; `validate.contract.test.mjs` |
| ? | `[fallback]` | boolean | | D-153 п. 2; D-152 п. 4; `tests/rules/validate.test.mjs`; `validate.contract.test.mjs` |
### optionalObject — основание: D-153 п. 2; D-152 п. 4; `tests/rules/validate.test.mjs`; `validate.contract.test.mjs`
| ? | `[v]` | unknown | | D-153 п. 2; D-152 п. 4; `tests/rules/validate.test.mjs`; `validate.contract.test.mjs` |
| ? | `[fallback]` | Record<?,unknown> | | D-153 п. 2; D-152 п. 4; `tests/rules/validate.test.mjs`; `validate.contract.test.mjs` |
### requireArray — без ? — основание: D-152/D-153; контракт модуля
### requireBool — без ? — основание: D-152/D-153; контракт модуля
### requireInt — основание: D-153 п. 2; D-152 п. 4 (`[min]`); `tests/rules/validate.test.mjs`; `validate.contract.test.mjs`
| ? | `[min]` | number | | D-153 п. 2; D-152 п. 4 (`[min]`); `tests/rules/validate.test.mjs`; `validate.contract.test.mjs` |
### requireObject — без ? — основание: D-152/D-153; контракт модуля
### requireRecord — без ? — основание: D-152/D-153; контракт модуля

## char-damage.mjs
### applyCharDamage — основание: OW-COMBAT-CRITICAL п. 6/8 (locks: `until` — только `woundsHealed|event`); D-152 п. 4 (`[options]`/`lock?`); `tests/rules/char-damage.test.mjs`; `char-damage.contract.test.mjs`
| ? | `c.locks` | Array<{...}> | | OW-COMBAT-CRITICAL п. 6/8 (locks: `until` — только `woundsHealed|event`); D-152 п. 4 (`[options]`/`lock?`); `tests/rules/char-damage.test.mjs`; `char-damage.contract.test.mjs` |
| union | `c.locks[].until` | "woundsHealed" | "event" |
| ? | `[options]` | {...} | | OW-COMBAT-CRITICAL п. 6/8 (locks: `until` — только `woundsHealed|event`); D-152 п. 4 (`[options]`/`lock?`); `tests/rules/char-damage.test.mjs`; `char-damage.contract.test.mjs` |
| ? | `options.lock` | {...}|{...} |
| union | `options.lock` | {...} | {...} |
### applyCharLoss — основание: OW-COMBAT-CRITICAL (charLoss); D-152 п. 4 (`c.locks?`); `tests/rules/char-damage.test.mjs`; `char-damage.contract.test.mjs`
| ? | `c.locks` | Array<{...}> | | OW-COMBAT-CRITICAL (charLoss); D-152 п. 4 (`c.locks?`); `tests/rules/char-damage.test.mjs`; `char-damage.contract.test.mjs` |
| union | `c.locks[].until` | "woundsHealed" | "event" |
### applyPermanentCharSet — основание: OW-COMBAT-CRITICAL п. 8 (charSet: `condition?`, `op` ∈ {>,>=,<,<=}, `mods.halved?`, `mods.setValue` — `number|null`); D-153 п. 1 (условная форма mods при condition=null — валидация на входе); `char-damage.contract.test.mjs`
| ? | `c.locks` | Array<{...}> | | OW-COMBAT-CRITICAL п. 8 (charSet: `condition?`, `op` ∈ {>,>=,<,<=}, `mods.halved?`, `mods.setValue` — `number|null`); D-153 п. 1 (условная форма mods при condition=null — валидация на входе); `char-damage.contract.test.mjs` |
| union | `c.locks[].until` | "woundsHealed" | "event" |
| ? | `[condition]` | {...}|null |
| union | `condition«#0».op` | ">" | ">=" | "<" | "<=" |
| ? | `[mods]` | {...} | | OW-COMBAT-CRITICAL п. 8 (charSet: `condition?`, `op` ∈ {>,>=,<,<=}, `mods.halved?`, `mods.setValue` — `number|null`); D-153 п. 1 (условная форма mods при condition=null — валидация на входе); `char-damage.contract.test.mjs` |
| ? | `mods.halved` | boolean | | OW-COMBAT-CRITICAL п. 8 (charSet: `condition?`, `op` ∈ {>,>=,<,<=}, `mods.halved?`, `mods.setValue` — `number|null`); D-153 п. 1 (условная форма mods при condition=null — валидация на входе); `char-damage.contract.test.mjs` |
| ? | `mods.setValue` | number|null |
| union | `mods.setValue` | number | null |
### assertCharState — основание: OW-COMBAT-CRITICAL (CharState); D-152 п. 4; `tests/rules/char-damage.test.mjs`; `char-damage.contract.test.mjs`
| ? | `c.locks` | Array<{...}> | | OW-COMBAT-CRITICAL (CharState); D-152 п. 4; `tests/rules/char-damage.test.mjs`; `char-damage.contract.test.mjs` |
| union | `c.locks[].until` | "woundsHealed" | "event" |
### currentCharBonus — основание: OW-COMBAT-CRITICAL (бонусы charSet); D-152 п. 4 (`[mods]`, `halved?`, `setValue` — `number|null`); `char-damage.contract.test.mjs`
| ? | `c.locks` | Array<{...}> | | OW-COMBAT-CRITICAL (бонусы charSet); D-152 п. 4 (`[mods]`, `halved?`, `setValue` — `number|null`); `char-damage.contract.test.mjs` |
| union | `c.locks[].until` | "woundsHealed" | "event" |
| ? | `[mods]` | {...} | | OW-COMBAT-CRITICAL (бонусы charSet); D-152 п. 4 (`[mods]`, `halved?`, `setValue` — `number|null`); `char-damage.contract.test.mjs` |
| ? | `mods.halved` | boolean | | OW-COMBAT-CRITICAL (бонусы charSet); D-152 п. 4 (`[mods]`, `halved?`, `setValue` — `number|null`); `char-damage.contract.test.mjs` |
| ? | `mods.setValue` | number|null |
| union | `mods.setValue` | number | null |
### currentCharValue — основание: OW-COMBAT-CRITICAL (значение charSet); D-152 п. 4; `char-damage.contract.test.mjs`
| ? | `c.locks` | Array<{...}> | | OW-COMBAT-CRITICAL (значение charSet); D-152 п. 4; `char-damage.contract.test.mjs` |
| union | `c.locks[].until` | "woundsHealed" | "event" |
| ? | `[mods]` | {...} | | OW-COMBAT-CRITICAL (значение charSet); D-152 п. 4; `char-damage.contract.test.mjs` |
| ? | `mods.halved` | boolean | | OW-COMBAT-CRITICAL (значение charSet); D-152 п. 4; `char-damage.contract.test.mjs` |
| ? | `mods.setValue` | number|null |
| union | `mods.setValue` | number | null |
### recoverCharDamage — основание: OW-COMBAT-CRITICAL (восстановление); D-152 п. 4; `char-damage.contract.test.mjs`
| ? | `c.locks` | Array<{...}> | | OW-COMBAT-CRITICAL (восстановление); D-152 п. 4; `char-damage.contract.test.mjs` |
| union | `c.locks[].until` | "woundsHealed" | "event" |
### releaseWoundsHealed — основание: OW-COMBAT-CRITICAL (снятие по ранам); D-152 п. 4; `char-damage.contract.test.mjs`
| ? | `c.locks` | Array<{...}> | | OW-COMBAT-CRITICAL (снятие по ранам); D-152 п. 4; `char-damage.contract.test.mjs` |
| union | `c.locks[].until` | "woundsHealed" | "event" |
### unlockCharDamage — основание: OW-COMBAT-CRITICAL (locks); D-152 п. 4; `char-damage.contract.test.mjs`
| ? | `c.locks` | Array<{...}> | | OW-COMBAT-CRITICAL (locks); D-152 п. 4; `char-damage.contract.test.mjs` |
| union | `c.locks[].until` | "woundsHealed" | "event" |
### zeroCharEffect — без ? — основание: D-152/D-153; контракт модуля

## conditions.mjs
### amputationEffects — основание: OW-COMBAT-CONDITIONS (ампутация, `part` ∈ {hand,arm,eye,foot,leg}); D-152 п. 4 (`xpSpent?`, `bs?`, `halfMove?`, `bothLegs?`, `secondEye?`, `dominantHand?`); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs`
| union | `ctx.part` | "hand" | "arm" | "eye" | "foot" | "leg" |
| ? | `ctx.dominantHand` | boolean | | OW-COMBAT-CONDITIONS (ампутация, `part` ∈ {hand,arm,eye,foot,leg}); D-152 п. 4 (`xpSpent?`, `bs?`, `halfMove?`, `bothLegs?`, `secondEye?`, `dominantHand?`); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.xpSpent` | number | | OW-COMBAT-CONDITIONS (ампутация, `part` ∈ {hand,arm,eye,foot,leg}); D-152 п. 4 (`xpSpent?`, `bs?`, `halfMove?`, `bothLegs?`, `secondEye?`, `dominantHand?`); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.bs` | number | | OW-COMBAT-CONDITIONS (ампутация, `part` ∈ {hand,arm,eye,foot,leg}); D-152 п. 4 (`xpSpent?`, `bs?`, `halfMove?`, `bothLegs?`, `secondEye?`, `dominantHand?`); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.halfMove` | number | | OW-COMBAT-CONDITIONS (ампутация, `part` ∈ {hand,arm,eye,foot,leg}); D-152 п. 4 (`xpSpent?`, `bs?`, `halfMove?`, `bothLegs?`, `secondEye?`, `dominantHand?`); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.bothLegs` | boolean | | OW-COMBAT-CONDITIONS (ампутация, `part` ∈ {hand,arm,eye,foot,leg}); D-152 п. 4 (`xpSpent?`, `bs?`, `halfMove?`, `bothLegs?`, `secondEye?`, `dominantHand?`); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.secondEye` | boolean | | OW-COMBAT-CONDITIONS (ампутация, `part` ∈ {hand,arm,eye,foot,leg}); D-152 п. 4 (`xpSpent?`, `bs?`, `halfMove?`, `bothLegs?`, `secondEye?`, `dominantHand?`); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
### amputationSide — основание: OW-COMBAT-CONDITIONS п. 4 (сторона; `limb`/`zone` — `string|null`, `null` = отсутствие — Q-263 R2/C-077); D-152 п. 4 (`[zone]`); `conditions.contract.test.mjs`
| ? | `effect.limb` | string|null |
| union | `effect.limb` | string | null |
| ? | `effect.zone` | string|null |
| union | `effect.zone` | string | null |
| ? | `[zone]` | string|null |
### applyBleeding — основание: OW-COMBAT-CONDITIONS п. 1/п. 4.1 (недублирование по `origin.applicationId`; `instances?`, `immune?`, `source?`/`origin?` у BleedingEffect — validate-if-present); D-153 п. 4 (`Instance` — typedef условия); `conditions.contract.test.mjs`
| ? | `ctx.instances` | Array<{...}|{...}> |
| ? | `ctx.effect.source` | string | | OW-COMBAT-CONDITIONS п. 1/п. 4.1 (недублирование по `origin.applicationId`; `instances?`, `immune?`, `source?`/`origin?` у BleedingEffect — validate-if-present); D-153 п. 4 (`Instance` — typedef условия); `conditions.contract.test.mjs` |
| ? | `ctx.effect.origin` | {...} | | OW-COMBAT-CONDITIONS п. 1/п. 4.1 (недублирование по `origin.applicationId`; `instances?`, `immune?`, `source?`/`origin?` у BleedingEffect — validate-if-present); D-153 п. 4 (`Instance` — typedef условия); `conditions.contract.test.mjs` |
| ? | `ctx.immune` | Array<string> | | OW-COMBAT-CONDITIONS п. 1/п. 4.1 (недублирование по `origin.applicationId`; `instances?`, `immune?`, `source?`/`origin?` у BleedingEffect — validate-if-present); D-153 п. 4 (`Instance` — typedef условия); `conditions.contract.test.mjs` |
### bleedingDeathRoll — основание: OW-COMBAT-CONDITIONS (смерть от кровотечения; «Крепкий орешек» [Ц3]; `skipBleedRoll` — приказ хирургеона); D-153 п. 1 (обычное объединение: `rolls` обязателен, кроме `skipBleedRoll: true` — условие на boolean-литерале, D-154 п. 4); `conditions.contract.test.mjs`
| ? | `ctx«#0».dieHard` | boolean | | OW-COMBAT-CONDITIONS (смерть от кровотечения; «Крепкий орешек» [Ц3]; `skipBleedRoll` — приказ хирургеона); D-153 п. 1 (обычное объединение: `rolls` обязателен, кроме `skipBleedRoll: true` — условие на boolean-литерале, D-154 п. 4); `conditions.contract.test.mjs` |
| ? | `ctx«#0».skipBleedRoll` | boolean | | OW-COMBAT-CONDITIONS (смерть от кровотечения; «Крепкий орешек» [Ц3]; `skipBleedRoll` — приказ хирургеона); D-153 п. 1 (обычное объединение: `rolls` обязателен, кроме `skipBleedRoll: true` — условие на boolean-литерале, D-154 п. 4); `conditions.contract.test.mjs` |
| ? | `ctx«#1».rolls` | Array<number> | | OW-COMBAT-CONDITIONS (смерть от кровотечения; «Крепкий орешек» [Ц3]; `skipBleedRoll` — приказ хирургеона); D-153 п. 1 (обычное объединение: `rolls` обязателен, кроме `skipBleedRoll: true` — условие на boolean-литерале, D-154 п. 4); `conditions.contract.test.mjs` |
| ? | `ctx«#1».dieHard` | boolean | | OW-COMBAT-CONDITIONS (смерть от кровотечения; «Крепкий орешек» [Ц3]; `skipBleedRoll` — приказ хирургеона); D-153 п. 1 (обычное объединение: `rolls` обязателен, кроме `skipBleedRoll: true` — условие на boolean-литерале, D-154 п. 4); `conditions.contract.test.mjs` |
### bleedingHelp — основание: OW-COMBAT-CONDITIONS п. 1 (помощь: `rank?` 0–4, `modifiers?`, `self?`, `acted?`); D-152 п. 4; `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs`
| ? | `ctx.rank` | number | | OW-COMBAT-CONDITIONS п. 1 (помощь: `rank?` 0–4, `modifiers?`, `self?`, `acted?`); D-152 п. 4; `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.modifiers` | Array<number> | | OW-COMBAT-CONDITIONS п. 1 (помощь: `rank?` 0–4, `modifiers?`, `self?`, `acted?`); D-152 п. 4; `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.self` | boolean | | OW-COMBAT-CONDITIONS п. 1 (помощь: `rank?` 0–4, `modifiers?`, `self?`, `acted?`); D-152 п. 4; `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.acted` | boolean | | OW-COMBAT-CONDITIONS п. 1 (помощь: `rank?` 0–4, `modifiers?`, `self?`, `acted?`); D-152 п. 4; `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
### bleedingOfEffect — основание: OW-COMBAT-CONDITIONS п. 4.1 (`kind?`/`source?`/`origin?` — форма заданного); D-152 п. 4; `conditions.contract.test.mjs`
| ? | `effect.kind` | string | | OW-COMBAT-CONDITIONS п. 4.1 (`kind?`/`source?`/`origin?` — форма заданного); D-152 п. 4; `conditions.contract.test.mjs` |
| ? | `effect.source` | string | | OW-COMBAT-CONDITIONS п. 4.1 (`kind?`/`source?`/`origin?` — форма заданного); D-152 п. 4; `conditions.contract.test.mjs` |
| ? | `effect.origin` | {...} | | OW-COMBAT-CONDITIONS п. 4.1 (`kind?`/`source?`/`origin?` — форма заданного); D-152 п. 4; `conditions.contract.test.mjs` |
### blindnessTest — основание: OW-COMBAT-CONDITIONS (слепота: `kind` ∈ melee|ranged|null, `tag` ∈ sightBased|sightAided|null, `blindFighting?`, `meleeAttack?` — B-057/кейсы 2g/2i); D-152 (валидация литералов в коде — находка фаззера); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs`
| ? | `ctx.kind` | "melee"|"ranged"|null |
| union | `ctx.kind` | "melee" | "ranged" | null |
| ? | `ctx.tag` | "sightBased"|"sightAided"|null |
| union | `ctx.tag` | "sightBased" | "sightAided" | null |
| ? | `ctx.blindFighting` | boolean | | OW-COMBAT-CONDITIONS (слепота: `kind` ∈ melee|ranged|null, `tag` ∈ sightBased|sightAided|null, `blindFighting?`, `meleeAttack?` — B-057/кейсы 2g/2i); D-152 (валидация литералов в коде — находка фаззера); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.meleeAttack` | boolean | | OW-COMBAT-CONDITIONS (слепота: `kind` ∈ melee|ranged|null, `tag` ∈ sightBased|sightAided|null, `blindFighting?`, `meleeAttack?` — B-057/кейсы 2g/2i); D-152 (валидация литералов в коде — находка фаззера); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
### breathDeathTimer — основание: OW-COMBAT-CONDITIONS п. 6/8 (таймер: `breathHoldStart`/`unconsciousSince` — `number|null`, оба по JSDoc); D-152 п. 4; `conditions.contract.test.mjs`
| union | `ctx.mode` | "conserve" | "active" |
| ? | `ctx.breathHoldStart` | number|null |
| union | `ctx.breathHoldStart` | number | null |
| ? | `ctx.unconsciousSince` | number|null |
| union | `ctx.unconsciousSince` | number | null |
### breathHoldTick — основание: OW-COMBAT-CONDITIONS п. 6 ([Ц16], D-118 «е»; `state` — BreathHoldState, `modifiers?`, `fatigue?`, `state.start?`); D-149 (форма `roll` до веток — находка); `conditions.contract.test.mjs`
| union | `ctx.state.mode` | "conserve" | "active" |
| ? | `ctx.state.start` | number | | OW-COMBAT-CONDITIONS п. 6 ([Ц16], D-118 «е»; `state` — BreathHoldState, `modifiers?`, `fatigue?`, `state.start?`); D-149 (форма `roll` до веток — находка); `conditions.contract.test.mjs` |
| ? | `ctx.modifiers` | Array<number> | | OW-COMBAT-CONDITIONS п. 6 ([Ц16], D-118 «е»; `state` — BreathHoldState, `modifiers?`, `fatigue?`, `state.start?`); D-149 (форма `roll` до веток — находка); `conditions.contract.test.mjs` |
| ? | `ctx.fatigue` | number | | OW-COMBAT-CONDITIONS п. 6 ([Ц16], D-118 «е»; `state` — BreathHoldState, `modifiers?`, `fatigue?`, `state.start?`); D-149 (форма `roll` до веток — находка); `conditions.contract.test.mjs` |
### breathOxygen — основание: OW-COMBAT-CONDITIONS п. 6 (кислород: `state` — BreathHoldState); D-152 п. 4; `conditions.contract.test.mjs`
| union | `ctx.state.mode` | "conserve" | "active" |
| ? | `ctx.state.start` | number | | OW-COMBAT-CONDITIONS п. 6 (кислород: `state` — BreathHoldState); D-152 п. 4; `conditions.contract.test.mjs` |
### deafnessTest — основание: OW-COMBAT-CONDITIONS (глухота: `tag` ∈ hearingBased|null; `[ctx]` необязателен — закреплено `tests/rules/conditions.test.mjs` «без ctx — прежнее поведение ({})»); D-152 (валидация tag — находка); `conditions.contract.test.mjs`
| ? | `[ctx]` | {...} | | OW-COMBAT-CONDITIONS (глухота: `tag` ∈ hearingBased|null; `[ctx]` необязателен — закреплено `tests/rules/conditions.test.mjs` «без ctx — прежнее поведение ({})»); D-152 (валидация tag — находка); `conditions.contract.test.mjs` |
| ? | `ctx.tag` | "hearingBased"|null |
| union | `ctx.tag` | "hearingBased" | null |
### fallDamage — основание: OW-COMBAT-CONDITIONS (падение: `catfall?` «Амортизация» D-106 «з», `agB?`, `gmMod?`, `fallReduce?`, `fallCap?`, `fallImmune?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4 (wounds — владелец); D-146 (gmMod: null ≠ умолчание — находка); `conditions.contract.test.mjs`
| ? | `ctx.catfall` | boolean | | OW-COMBAT-CONDITIONS (падение: `catfall?` «Амортизация» D-106 «з», `agB?`, `gmMod?`, `fallReduce?`, `fallCap?`, `fallImmune?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4 (wounds — владелец); D-146 (gmMod: null ≠ умолчание — находка); `conditions.contract.test.mjs` |
| ? | `ctx.agB` | number | | OW-COMBAT-CONDITIONS (падение: `catfall?` «Амортизация» D-106 «з», `agB?`, `gmMod?`, `fallReduce?`, `fallCap?`, `fallImmune?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4 (wounds — владелец); D-146 (gmMod: null ≠ умолчание — находка); `conditions.contract.test.mjs` |
| ? | `ctx.gmMod` | number | | OW-COMBAT-CONDITIONS (падение: `catfall?` «Амортизация» D-106 «з», `agB?`, `gmMod?`, `fallReduce?`, `fallCap?`, `fallImmune?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4 (wounds — владелец); D-146 (gmMod: null ≠ умолчание — находка); `conditions.contract.test.mjs` |
| ? | `ctx.fallReduce` | Array<number> | | OW-COMBAT-CONDITIONS (падение: `catfall?` «Амортизация» D-106 «з», `agB?`, `gmMod?`, `fallReduce?`, `fallCap?`, `fallImmune?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4 (wounds — владелец); D-146 (gmMod: null ≠ умолчание — находка); `conditions.contract.test.mjs` |
| ? | `ctx.fallCap` | number | | OW-COMBAT-CONDITIONS (падение: `catfall?` «Амортизация» D-106 «з», `agB?`, `gmMod?`, `fallReduce?`, `fallCap?`, `fallImmune?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4 (wounds — владелец); D-146 (gmMod: null ≠ умолчание — находка); `conditions.contract.test.mjs` |
| ? | `ctx.fallImmune` | boolean | | OW-COMBAT-CONDITIONS (падение: `catfall?` «Амортизация» D-106 «з», `agB?`, `gmMod?`, `fallReduce?`, `fallCap?`, `fallImmune?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4 (wounds — владелец); D-146 (gmMod: null ≠ умолчание — находка); `conditions.contract.test.mjs` |
### limbLossProcedure — основание: OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs`
| ? | `ctx.effect.part` | string | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.effect.origin` | {...} | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.instances` | Array<{...}|{...}> |
| ? | `ctx.immune` | Array<string> | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.medic` | {...} | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.medic.rank` | number | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.medic.modifiers` | Array<number> | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.roll` | number | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.damageD10` | number | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.wounds` | {...} | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
| ? | `ctx.applicationId` | string | | OW-COMBAT-CONDITIONS п. 4 (операция: `effect` — LimbLossProcedureEffect, `instances?`, `immune?`, `medic?` (`rank?`, `modifiers?`), `roll?`, `damageD10?`, `wounds?`, `applicationId?`); D-149/D-152 (immune — форма до веток, находка); `tests/rules/conditions.test.mjs`; `conditions.contract.test.mjs` |
### limbLossResolve — основание: OW-COMBAT-CONDITIONS п. 3 (тест потери части, D-084 «б» [Ц6]: `effect` — LimbLossTestEffect (`part?`, `mod?`, `origin?`), `modifiers?`, `weeksD10?`); D-149 (part — форма до умолчания, находка); `conditions.contract.test.mjs`
| ? | `ctx.effect.part` | string | | OW-COMBAT-CONDITIONS п. 3 (тест потери части, D-084 «б» [Ц6]: `effect` — LimbLossTestEffect (`part?`, `mod?`, `origin?`), `modifiers?`, `weeksD10?`); D-149 (part — форма до умолчания, находка); `conditions.contract.test.mjs` |
| ? | `ctx.effect.mod` | number | | OW-COMBAT-CONDITIONS п. 3 (тест потери части, D-084 «б» [Ц6]: `effect` — LimbLossTestEffect (`part?`, `mod?`, `origin?`), `modifiers?`, `weeksD10?`); D-149 (part — форма до умолчания, находка); `conditions.contract.test.mjs` |
| ? | `ctx.effect.origin` | {...} | | OW-COMBAT-CONDITIONS п. 3 (тест потери части, D-084 «б» [Ц6]: `effect` — LimbLossTestEffect (`part?`, `mod?`, `origin?`), `modifiers?`, `weeksD10?`); D-149 (part — форма до умолчания, находка); `conditions.contract.test.mjs` |
| ? | `ctx.modifiers` | Array<number> | | OW-COMBAT-CONDITIONS п. 3 (тест потери части, D-084 «б» [Ц6]: `effect` — LimbLossTestEffect (`part?`, `mod?`, `origin?`), `modifiers?`, `weeksD10?`); D-149 (part — форма до умолчания, находка); `conditions.contract.test.mjs` |
| ? | `ctx.weeksD10` | number | | OW-COMBAT-CONDITIONS п. 3 (тест потери части, D-084 «б» [Ц6]: `effect` — LimbLossTestEffect (`part?`, `mod?`, `origin?`), `modifiers?`, `weeksD10?`); D-149 (part — форма до умолчания, находка); `conditions.contract.test.mjs` |
### lossOfConsciousness — основание: OW-COMBAT-CONDITIONS п. 8 ([Ц22]; `duration?` `{minutes}` ≥ 1; `[ctx]` необязателен — закреплено `tests/rules/conditions.test.mjs`); Q-269 R2/C-077 (null ≠ умолчание); `conditions.contract.test.mjs`
| ? | `[ctx]` | {...} | | OW-COMBAT-CONDITIONS п. 8 ([Ц22]; `duration?` `{minutes}` ≥ 1; `[ctx]` необязателен — закреплено `tests/rules/conditions.test.mjs`); Q-269 R2/C-077 (null ≠ умолчание); `conditions.contract.test.mjs` |
| ? | `ctx.duration` | {...} | | OW-COMBAT-CONDITIONS п. 8 ([Ц22]; `duration?` `{minutes}` ≥ 1; `[ctx]` необязателен — закреплено `tests/rules/conditions.test.mjs`); Q-269 R2/C-077 (null ≠ умолчание); `conditions.contract.test.mjs` |
### mergeAmputations — основание: OW-COMBAT-CONDITIONS п. 4 (слияние: `side?` только для limb-частей); D-152 (part — строка до ToPropertyKey, находка); `conditions.contract.test.mjs`
| ? | `existing[].side` | string | | OW-COMBAT-CONDITIONS п. 4 (слияние: `side?` только для limb-частей); D-152 (part — строка до ToPropertyKey, находка); `conditions.contract.test.mjs` |
| ? | `entry.side` | string | | OW-COMBAT-CONDITIONS п. 4 (слияние: `side?` только для limb-частей); D-152 (part — строка до ToPropertyKey, находка); `conditions.contract.test.mjs` |
### startBreathHold — основание: OW-COMBAT-CONDITIONS п. 6 (`mode` ∈ conserve|active, `immune?`, `start?`); D-152 п. 4; `conditions.contract.test.mjs`
| union | `ctx.mode` | "conserve" | "active" |
| ? | `ctx.immune` | Array<string> | | OW-COMBAT-CONDITIONS п. 6 (`mode` ∈ conserve|active, `immune?`, `start?`); D-152 п. 4; `conditions.contract.test.mjs` |
| ? | `ctx.start` | number | | OW-COMBAT-CONDITIONS п. 6 (`mode` ∈ conserve|active, `immune?`, `start?`); D-152 п. 4; `conditions.contract.test.mjs` |
### startVacuum — основание: OW-COMBAT-CONDITIONS п. 7 (`mode` ∈ sudden|gradual, `openSpace?`, `suitAir?`, `immune?`, `round?`); D-152 п. 4; `conditions.contract.test.mjs`
| union | `ctx.mode` | "sudden" | "gradual" |
| ? | `ctx.immune` | Array<string> | | OW-COMBAT-CONDITIONS п. 7 (`mode` ∈ sudden|gradual, `openSpace?`, `suitAir?`, `immune?`, `round?`); D-152 п. 4; `conditions.contract.test.mjs` |
| ? | `ctx.suitAir` | boolean | | OW-COMBAT-CONDITIONS п. 7 (`mode` ∈ sudden|gradual, `openSpace?`, `suitAir?`, `immune?`, `round?`); D-152 п. 4; `conditions.contract.test.mjs` |
| ? | `ctx.openSpace` | boolean | | OW-COMBAT-CONDITIONS п. 7 (`mode` ∈ sudden|gradual, `openSpace?`, `suitAir?`, `immune?`, `round?`); D-152 п. 4; `conditions.contract.test.mjs` |
| ? | `ctx.round` | number | | OW-COMBAT-CONDITIONS п. 7 (`mode` ∈ sudden|gradual, `openSpace?`, `suitAir?`, `immune?`, `round?`); D-152 п. 4; `conditions.contract.test.mjs` |
### stopAllBleeding — основание: OW-COMBAT-CONDITIONS п. 1.3 («одно состояние — одна перевязка»: элементы — `{kind?, source?, origin?}` — форма заданного); D-152 (валидация элементов — находка); `conditions.contract.test.mjs`
| ? | `instances[].kind` | string | | OW-COMBAT-CONDITIONS п. 1.3 («одно состояние — одна перевязка»: элементы — `{kind?, source?, origin?}` — форма заданного); D-152 (валидация элементов — находка); `conditions.contract.test.mjs` |
| ? | `instances[].source` | string | | OW-COMBAT-CONDITIONS п. 1.3 («одно состояние — одна перевязка»: элементы — `{kind?, source?, origin?}` — форма заданного); D-152 (валидация элементов — находка); `conditions.contract.test.mjs` |
| ? | `instances[].origin` | {...} | | OW-COMBAT-CONDITIONS п. 1.3 («одно состояние — одна перевязка»: элементы — `{kind?, source?, origin?}` — форма заданного); D-152 (валидация элементов — находка); `conditions.contract.test.mjs` |
### stumpCare — основание: OW-COMBAT-CONDITIONS (уход за культёй, D-114 «ж»: `medicCare?`, `delayD10?`, `daysD10?`, `d100?`); D-152 п. 4; `conditions.contract.test.mjs`
| ? | `ctx.medicCare` | boolean | | OW-COMBAT-CONDITIONS (уход за культёй, D-114 «ж»: `medicCare?`, `delayD10?`, `daysD10?`, `d100?`); D-152 п. 4; `conditions.contract.test.mjs` |
| ? | `ctx.d100` | number | | OW-COMBAT-CONDITIONS (уход за культёй, D-114 «ж»: `medicCare?`, `delayD10?`, `daysD10?`, `d100?`); D-152 п. 4; `conditions.contract.test.mjs` |
| ? | `ctx.daysD10` | number | | OW-COMBAT-CONDITIONS (уход за культёй, D-114 «ж»: `medicCare?`, `delayD10?`, `daysD10?`, `d100?`); D-152 п. 4; `conditions.contract.test.mjs` |
### switchBreathMode — основание: OW-COMBAT-CONDITIONS п. 6/D-118 «е» (смена режима: `state` — BreathHoldState); D-152 п. 4; `conditions.contract.test.mjs`
| union | `ctx.state.mode` | "conserve" | "active" |
| ? | `ctx.state.start` | number | | OW-COMBAT-CONDITIONS п. 6/D-118 «е» (смена режима: `state` — BreathHoldState); D-152 п. 4; `conditions.contract.test.mjs` |
| union | `ctx.mode` | "conserve" | "active" |
### uselessLimbPenalties — основание: OW-COMBAT-CONDITIONS (бесполезная конечность: `part` ∈ {hand,arm,foot,leg}, `halfMove?`, `dominantHand?`); D-152 п. 4; `conditions.contract.test.mjs`
| union | `ctx.part` | "hand" | "arm" | "foot" | "leg" |
| ? | `ctx.dominantHand` | boolean | | OW-COMBAT-CONDITIONS (бесполезная конечность: `part` ∈ {hand,arm,foot,leg}, `halfMove?`, `dominantHand?`); D-152 п. 4; `conditions.contract.test.mjs` |
| ? | `ctx.halfMove` | number | | OW-COMBAT-CONDITIONS (бесполезная конечность: `part` ∈ {hand,arm,foot,leg}, `halfMove?`, `dominantHand?`); D-152 п. 4; `conditions.contract.test.mjs` |
### vacuumRound — основание: OW-COMBAT-CONDITIONS п. 7 ([Ц17][Ц18]: `state` — VacuumState, `hasAir?`, `coldRoll?`, `coldD10?`, `modifiers?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4; D-152 (элементы modifiers — находка); `conditions.contract.test.mjs`
| union | `ctx.state.mode` | "sudden" | "gradual" |
| ? | `ctx.hasAir` | boolean | | OW-COMBAT-CONDITIONS п. 7 ([Ц17][Ц18]: `state` — VacuumState, `hasAir?`, `coldRoll?`, `coldD10?`, `modifiers?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4; D-152 (элементы modifiers — находка); `conditions.contract.test.mjs` |
| ? | `ctx.coldRoll` | number | | OW-COMBAT-CONDITIONS п. 7 ([Ц17][Ц18]: `state` — VacuumState, `hasAir?`, `coldRoll?`, `coldD10?`, `modifiers?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4; D-152 (элементы modifiers — находка); `conditions.contract.test.mjs` |
| ? | `ctx.coldD10` | number | | OW-COMBAT-CONDITIONS п. 7 ([Ц17][Ц18]: `state` — VacuumState, `hasAir?`, `coldRoll?`, `coldD10?`, `modifiers?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4; D-152 (элементы modifiers — находка); `conditions.contract.test.mjs` |
| ? | `ctx.modifiers` | Array<number> | | OW-COMBAT-CONDITIONS п. 7 ([Ц17][Ц18]: `state` — VacuumState, `hasAir?`, `coldRoll?`, `coldD10?`, `modifiers?`; `wounds` — `import('./wounds.mjs').Wounds`); D-153 п. 4; D-152 (элементы modifiers — находка); `conditions.contract.test.mjs` |

## jams.mjs
### applyJam — основание: OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs`
| ? | `weapon.damage` | {...}|null |
| union | `weapon.damage` | {...} | null |
| union | `weapon.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| ? | `weapon.reliable` | boolean | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| ? | `weapon.unreliable` | boolean | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| ? | `weapon.overheats` | boolean | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| ? | `weapon.sensitive` | boolean | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| ? | `weapon.acid` | boolean | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| ? | `weapon.stub` | boolean | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| ? | `weapon.plasma` | boolean | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| ? | `weapon.quality` | "poor"|"common"|"good"|"best" |
| union | `weapon.quality` | "poor" | "common" | "good" | "best" |
| ? | `weapon.integrated` | "connected"|"disconnected"|null |
| union | `weapon.integrated` | "connected" | "disconnected" | null |
| ? | `weapon.explosive` | "grenade"|"launcher"|null |
| union | `weapon.explosive` | "grenade" | "launcher" | null |
| ? | `weapon.powered` | "chain"|"power"|null |
| union | `weapon.powered` | "chain" | "power" | null |
| ? | `weapon.sprayJamFaces` | Array<8|9>|null |
| union | `weapon.sprayJamFaces` | Array<8|9> | null |
| ? | `weapon.ammoProfile` | {...} | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| union | `weapon.ammoProfile.damage` | {...} | null |
| union | `weapon.ammoProfile.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| union | `weapon.ammoProfile.blast` | number | null |
| ? | `weapon.fallbackProfile` | Record<?,string|number|boolean|null> |
| ? | `weapon.jam` | {...}|null |
| union | `weapon.jam` | {...} | null |
| union | `weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `[opts]` | {...} | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| ? | `opts.ammoLossOnClear` | "all"|"none" |
| union | `opts.ammoLossOnClear` | "all" | "none" |
| ? | `opts.protection.neverJam` | boolean | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
| ? | `opts.rng` | fn | | OW-COMBAT-JAMS п. 6 (`opts`: `source`, `ammoLossOnClear?`, `protection`, `rng?` — форма до веток, D-149); D-152 п. 4; `tests/rules/jams.test.mjs`; `jams.contract.test.mjs` |
### canAttackWith — основание: OW-COMBAT-JAMS (остывание `cannotAttackUntilRound?`); D-152 п. 4; `jams.contract.test.mjs`
| ? | `weapon.cannotAttackUntilRound` | number | | OW-COMBAT-JAMS (остывание `cannotAttackUntilRound?`); D-152 п. 4; `jams.contract.test.mjs` |
### clearJam — основание: OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs`
| ? | `ctx«#0».weapon.jammed` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.jam` | {...}|null |
| union | `ctx«#0».weapon.jam` | {...} | null |
| union | `ctx«#0».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#0».weapon.seized` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.loaded` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».turnState` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».turnState.standardTriedThisTurn` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».turnState.ritualUsedThisRound` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».turnState.symbolUsedThisSession` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».canTouch` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».atJamMoment` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.jammed` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.jam` | {...}|null |
| union | `ctx«#1».weapon.jam` | {...} | null |
| union | `ctx«#1».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#1».weapon.seized` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.loaded` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».turnState` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».turnState.standardTriedThisTurn` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».turnState.ritualUsedThisRound` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».turnState.symbolUsedThisSession` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».canTouch` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».atJamMoment` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.jammed` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.jam` | {...}|null |
| union | `ctx«#2».weapon.jam` | {...} | null |
| union | `ctx«#2».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#2».weapon.seized` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.loaded` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».turnState` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».turnState.standardTriedThisTurn` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».turnState.ritualUsedThisRound` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».turnState.symbolUsedThisSession` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».canTouch` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».atJamMoment` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.jammed` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.jam` | {...}|null |
| union | `ctx«#3».weapon.jam` | {...} | null |
| union | `ctx«#3».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#3».weapon.seized` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.loaded` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».turnState` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».turnState.standardTriedThisTurn` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».turnState.ritualUsedThisRound` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».turnState.symbolUsedThisSession` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».comradeDistance` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».comradeHears` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».weapon.jammed` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».weapon.jam` | {...}|null |
| union | `ctx«#4».weapon.jam` | {...} | null |
| union | `ctx«#4».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#4».weapon.seized` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».weapon.loaded` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».grants` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».turnState` | {...} | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».turnState.standardTriedThisTurn` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».turnState.ritualUsedThisRound` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
| ? | `ctx«#4».turnState.symbolUsedThisSession` | boolean | | OW-COMBAT-JAMS п. 4 (методы: `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order кейс 74, `jam` при `jammed: true` — кейс 74); D-153 п. 1 (размеченное объединение по `method`); D-152 п. 4 (`grants?`, `turnState?`, `canTouch?`, `atJamMoment?`, `comradeDistance?`, `comradeHears?`); `jams.contract.test.mjs` |
### detonationRaw — основание: OW-COMBAT-JAMS п. 2.5 (`halve` обязателен — D-149/C-080); D-152 п. 4; `jams.contract.test.mjs`
| union | `detonation.ammo.damage.type` | "impact" | "rending" | "explosive" | "energy" |
### effectiveJamTraits — основание: OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs`
| ? | `weapon.reliable` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `weapon.unreliable` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `weapon.melee` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `weapon.quality` | "poor"|"common"|"good"|"best" |
| union | `weapon.quality` | "poor" | "common" | "good" | "best" |
| ? | `[grants]` | {...} | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `[traitChanges]` | Array<{...}|{...}|{...}> |
| union | `traitChanges[]«#0».trait` | "reliable" | "unreliable" |
| ? | `traitChanges[]«#0».source` | string | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| union | `traitChanges[]«#1».trait` | "reliable" | "unreliable" |
| ? | `traitChanges[]«#1».source` | string | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
| ? | `traitChanges[]«#2».source` | string | | OW-COMBAT-JAMS п. 1 (шаги 0–5, D-064 [Ц36]; `[grants]`, `[traitChanges]` — TraitChange с `source?` Q-281 §3/D-154); D-153 п. 1 (TraitChange — размеченное объединение по `op`); `jams.contract.test.mjs` |
### jamConsequences — основание: OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs`
| ? | `weapon.damage` | {...}|null |
| union | `weapon.damage` | {...} | null |
| union | `weapon.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| ? | `weapon.reliable` | boolean | | OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs` |
| ? | `weapon.unreliable` | boolean | | OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs` |
| ? | `weapon.overheats` | boolean | | OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs` |
| ? | `weapon.sensitive` | boolean | | OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs` |
| ? | `weapon.acid` | boolean | | OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs` |
| ? | `weapon.stub` | boolean | | OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs` |
| ? | `weapon.plasma` | boolean | | OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs` |
| ? | `weapon.quality` | "poor"|"common"|"good"|"best" |
| union | `weapon.quality` | "poor" | "common" | "good" | "best" |
| ? | `weapon.integrated` | "connected"|"disconnected"|null |
| union | `weapon.integrated` | "connected" | "disconnected" | null |
| ? | `weapon.explosive` | "grenade"|"launcher"|null |
| union | `weapon.explosive` | "grenade" | "launcher" | null |
| ? | `weapon.powered` | "chain"|"power"|null |
| union | `weapon.powered` | "chain" | "power" | null |
| ? | `weapon.sprayJamFaces` | Array<8|9>|null |
| union | `weapon.sprayJamFaces` | Array<8|9> | null |
| ? | `weapon.ammoProfile` | {...} | | OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs` |
| union | `weapon.ammoProfile.damage` | {...} | null |
| union | `weapon.ammoProfile.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| union | `weapon.ammoProfile.blast` | number | null |
| ? | `weapon.fallbackProfile` | Record<?,string|number|boolean|null> |
| ? | `weapon.jam` | {...}|null |
| union | `weapon.jam` | {...} | null |
| union | `weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `[rng]` | fn | | OW-COMBAT-JAMS п. 1/2.4 (`[rng]` — форма до веток, D-149); D-152 п. 4; `jams.contract.test.mjs` |
### overheatEffect — основание: OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs`
| union | `ctx«#0».weapon.damage.type` | "impact" | "rending" | "explosive" | "energy" |
| ? | `ctx«#0».weapon.reliable` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.unreliable` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.overheats` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.sensitive` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.acid` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.plasma` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.quality` | "poor"|"common"|"good"|"best" |
| union | `ctx«#0».weapon.quality` | "poor" | "common" | "good" | "best" |
| ? | `ctx«#0».weapon.integrated` | "connected"|"disconnected"|null |
| union | `ctx«#0».weapon.integrated` | "connected" | "disconnected" | null |
| ? | `ctx«#0».weapon.explosive` | "grenade"|"launcher"|null |
| union | `ctx«#0».weapon.explosive` | "grenade" | "launcher" | null |
| ? | `ctx«#0».weapon.powered` | "chain"|"power"|null |
| union | `ctx«#0».weapon.powered` | "chain" | "power" | null |
| ? | `ctx«#0».weapon.sprayJamFaces` | Array<8|9>|null |
| union | `ctx«#0».weapon.sprayJamFaces` | Array<8|9> | null |
| ? | `ctx«#0».weapon.ammoProfile` | {...} | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| union | `ctx«#0».weapon.ammoProfile.damage` | {...} | null |
| union | `ctx«#0».weapon.ammoProfile.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| union | `ctx«#0».weapon.ammoProfile.blast` | number | null |
| ? | `ctx«#0».weapon.fallbackProfile` | Record<?,string|number|boolean|null> |
| ? | `ctx«#0».weapon.jam` | {...}|null |
| union | `ctx«#0».weapon.jam` | {...} | null |
| union | `ctx«#0».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| union | `ctx«#0».holdingArm` | "rightArm" | "leftArm" |
| ? | `ctx«#0».rng` | fn | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target` | {...} | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target.tb` | number | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target.pieces` | Array<{...}> | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target.wearer` | Record<?,number|boolean|string> |
| ? | `ctx«#0».target.cover` | {...}|null |
| union | `ctx«#0».target.cover` | {...} | null |
| ? | `ctx«#0».target.cover«#0».main` | {...}|null |
| union | `ctx«#0».target.cover«#0».main` | {...} | null |
| ? | `ctx«#0».target.cover«#0».main«#0».zones` | Array<string> | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target.cover«#0».main«#0».wear` | number | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target.cover«#0».main«#0».warded` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target.cover«#0».gunShield` | {...}|null |
| union | `ctx«#0».target.cover«#0».gunShield` | {...} | null |
| ? | `ctx«#0».target.cover«#0».gunShield«#0».zones` | Array<string> | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target.cover«#0».gunShield«#0».wear` | number | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target.cover«#0».gunShield«#0».warded` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#0».target.cover«#0».heroPosition` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| union | `ctx«#1».weapon.damage.type` | "impact" | "rending" | "explosive" | "energy" |
| ? | `ctx«#1».weapon.reliable` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.unreliable` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.overheats` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.sensitive` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.acid` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.plasma` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.quality` | "poor"|"common"|"good"|"best" |
| union | `ctx«#1».weapon.quality` | "poor" | "common" | "good" | "best" |
| ? | `ctx«#1».weapon.integrated` | "connected"|"disconnected"|null |
| union | `ctx«#1».weapon.integrated` | "connected" | "disconnected" | null |
| ? | `ctx«#1».weapon.explosive` | "grenade"|"launcher"|null |
| union | `ctx«#1».weapon.explosive` | "grenade" | "launcher" | null |
| ? | `ctx«#1».weapon.powered` | "chain"|"power"|null |
| union | `ctx«#1».weapon.powered` | "chain" | "power" | null |
| ? | `ctx«#1».weapon.sprayJamFaces` | Array<8|9>|null |
| union | `ctx«#1».weapon.sprayJamFaces` | Array<8|9> | null |
| ? | `ctx«#1».weapon.ammoProfile` | {...} | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| union | `ctx«#1».weapon.ammoProfile.damage` | {...} | null |
| union | `ctx«#1».weapon.ammoProfile.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| union | `ctx«#1».weapon.ammoProfile.blast` | number | null |
| ? | `ctx«#1».weapon.fallbackProfile` | Record<?,string|number|boolean|null> |
| ? | `ctx«#1».weapon.jam` | {...}|null |
| union | `ctx«#1».weapon.jam` | {...} | null |
| union | `ctx«#1».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#1».rng` | fn | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target` | {...} | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target.tb` | number | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target.pieces` | Array<{...}> | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target.wearer` | Record<?,number|boolean|string> |
| ? | `ctx«#1».target.cover` | {...}|null |
| union | `ctx«#1».target.cover` | {...} | null |
| ? | `ctx«#1».target.cover«#0».main` | {...}|null |
| union | `ctx«#1».target.cover«#0».main` | {...} | null |
| ? | `ctx«#1».target.cover«#0».main«#0».zones` | Array<string> | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target.cover«#0».main«#0».wear` | number | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target.cover«#0».main«#0».warded` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target.cover«#0».gunShield` | {...}|null |
| union | `ctx«#1».target.cover«#0».gunShield` | {...} | null |
| ? | `ctx«#1».target.cover«#0».gunShield«#0».zones` | Array<string> | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target.cover«#0».gunShield«#0».wear` | number | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target.cover«#0».gunShield«#0».warded` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
| ? | `ctx«#1».target.cover«#0».heroPosition` | boolean | | OW-COMBAT-JAMS п. 2.6 [Ц9]/п. 3 (`holdingArm` обязателен при `hands: 'one'`; `rng?`/`target?` — не нужны при `dropWeapon`, заданный rng проверяется, Q-272 R4); D-153 п. 1 (размеченное объединение по `hands`); D-153 п. 4 (`target` — `import('./armour.mjs').Target`); `jams.contract.test.mjs` |
### resolveJam — основание: OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs`
| ? | `ctx«#0».weapon.damage` | {...}|null |
| union | `ctx«#0».weapon.damage` | {...} | null |
| union | `ctx«#0».weapon.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| ? | `ctx«#0».weapon.reliable` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.unreliable` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.overheats` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.sensitive` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.acid` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.plasma` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».weapon.quality` | "poor"|"common"|"good"|"best" |
| union | `ctx«#0».weapon.quality` | "poor" | "common" | "good" | "best" |
| ? | `ctx«#0».weapon.integrated` | "connected"|"disconnected"|null |
| union | `ctx«#0».weapon.integrated` | "connected" | "disconnected" | null |
| ? | `ctx«#0».weapon.explosive` | "grenade"|"launcher"|null |
| union | `ctx«#0».weapon.explosive` | "grenade" | "launcher" | null |
| ? | `ctx«#0».weapon.powered` | "chain"|"power"|null |
| union | `ctx«#0».weapon.powered` | "chain" | "power" | null |
| ? | `ctx«#0».weapon.sprayJamFaces` | Array<8|9>|null |
| union | `ctx«#0».weapon.sprayJamFaces` | Array<8|9> | null |
| ? | `ctx«#0».weapon.ammoProfile` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| union | `ctx«#0».weapon.ammoProfile.damage` | {...} | null |
| union | `ctx«#0».weapon.ammoProfile.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| union | `ctx«#0».weapon.ammoProfile.blast` | number | null |
| ? | `ctx«#0».weapon.fallbackProfile` | Record<?,string|number|boolean|null> |
| ? | `ctx«#0».weapon.jam` | {...}|null |
| union | `ctx«#0».weapon.jam` | {...} | null |
| union | `ctx«#0».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#0».grants` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».traitChanges` | Array<{...}|{...}|{...}> |
| union | `ctx«#0».traitChanges[]«#0».trait` | "reliable" | "unreliable" |
| ? | `ctx«#0».traitChanges[]«#0».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| union | `ctx«#0».traitChanges[]«#1».trait` | "reliable" | "unreliable" |
| ? | `ctx«#0».traitChanges[]«#1».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».traitChanges[]«#2».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».shooterId` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».ammoSpent` | number | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».rng` | fn | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».settings` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#0».settings.poweredMeleeFailure` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.damage` | {...}|null |
| union | `ctx«#1».weapon.damage` | {...} | null |
| union | `ctx«#1».weapon.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| ? | `ctx«#1».weapon.reliable` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.unreliable` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.overheats` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.sensitive` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.acid` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.plasma` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».weapon.quality` | "poor"|"common"|"good"|"best" |
| union | `ctx«#1».weapon.quality` | "poor" | "common" | "good" | "best" |
| ? | `ctx«#1».weapon.integrated` | "connected"|"disconnected"|null |
| union | `ctx«#1».weapon.integrated` | "connected" | "disconnected" | null |
| ? | `ctx«#1».weapon.explosive` | "grenade"|"launcher"|null |
| union | `ctx«#1».weapon.explosive` | "grenade" | "launcher" | null |
| ? | `ctx«#1».weapon.powered` | "chain"|"power"|null |
| union | `ctx«#1».weapon.powered` | "chain" | "power" | null |
| ? | `ctx«#1».weapon.sprayJamFaces` | Array<8|9>|null |
| union | `ctx«#1».weapon.sprayJamFaces` | Array<8|9> | null |
| ? | `ctx«#1».weapon.ammoProfile` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| union | `ctx«#1».weapon.ammoProfile.damage` | {...} | null |
| union | `ctx«#1».weapon.ammoProfile.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| union | `ctx«#1».weapon.ammoProfile.blast` | number | null |
| ? | `ctx«#1».weapon.fallbackProfile` | Record<?,string|number|boolean|null> |
| ? | `ctx«#1».weapon.jam` | {...}|null |
| union | `ctx«#1».weapon.jam` | {...} | null |
| union | `ctx«#1».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#1».grants` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».traitChanges` | Array<{...}|{...}|{...}> |
| union | `ctx«#1».traitChanges[]«#0».trait` | "reliable" | "unreliable" |
| ? | `ctx«#1».traitChanges[]«#0».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| union | `ctx«#1».traitChanges[]«#1».trait` | "reliable" | "unreliable" |
| ? | `ctx«#1».traitChanges[]«#1».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».traitChanges[]«#2».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».shooterId` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».ammoSpent` | number | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».rng` | fn | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».settings` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#1».settings.poweredMeleeFailure` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.damage` | {...}|null |
| union | `ctx«#2».weapon.damage` | {...} | null |
| union | `ctx«#2».weapon.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| ? | `ctx«#2».weapon.reliable` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.unreliable` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.overheats` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.sensitive` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.acid` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.plasma` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».weapon.quality` | "poor"|"common"|"good"|"best" |
| union | `ctx«#2».weapon.quality` | "poor" | "common" | "good" | "best" |
| ? | `ctx«#2».weapon.integrated` | "connected"|"disconnected"|null |
| union | `ctx«#2».weapon.integrated` | "connected" | "disconnected" | null |
| ? | `ctx«#2».weapon.explosive` | "grenade"|"launcher"|null |
| union | `ctx«#2».weapon.explosive` | "grenade" | "launcher" | null |
| ? | `ctx«#2».weapon.powered` | "chain"|"power"|null |
| union | `ctx«#2».weapon.powered` | "chain" | "power" | null |
| ? | `ctx«#2».weapon.sprayJamFaces` | Array<8|9>|null |
| union | `ctx«#2».weapon.sprayJamFaces` | Array<8|9> | null |
| ? | `ctx«#2».weapon.ammoProfile` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| union | `ctx«#2».weapon.ammoProfile.damage` | {...} | null |
| union | `ctx«#2».weapon.ammoProfile.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| union | `ctx«#2».weapon.ammoProfile.blast` | number | null |
| ? | `ctx«#2».weapon.fallbackProfile` | Record<?,string|number|boolean|null> |
| ? | `ctx«#2».weapon.jam` | {...}|null |
| union | `ctx«#2».weapon.jam` | {...} | null |
| union | `ctx«#2».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#2».sprayDice` | Array<number> | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».traitChanges` | Array<{...}|{...}|{...}> |
| union | `ctx«#2».traitChanges[]«#0».trait` | "reliable" | "unreliable" |
| ? | `ctx«#2».traitChanges[]«#0».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| union | `ctx«#2».traitChanges[]«#1».trait` | "reliable" | "unreliable" |
| ? | `ctx«#2».traitChanges[]«#1».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».traitChanges[]«#2».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».shooterId` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».ammoSpent` | number | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».rng` | fn | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».settings` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#2».settings.poweredMeleeFailure` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.damage` | {...}|null |
| union | `ctx«#3».weapon.damage` | {...} | null |
| union | `ctx«#3».weapon.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| ? | `ctx«#3».weapon.reliable` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.unreliable` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.overheats` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.sensitive` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.acid` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.stub` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.plasma` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».weapon.quality` | "poor"|"common"|"good"|"best" |
| union | `ctx«#3».weapon.quality` | "poor" | "common" | "good" | "best" |
| ? | `ctx«#3».weapon.integrated` | "connected"|"disconnected"|null |
| union | `ctx«#3».weapon.integrated` | "connected" | "disconnected" | null |
| ? | `ctx«#3».weapon.explosive` | "grenade"|"launcher"|null |
| union | `ctx«#3».weapon.explosive` | "grenade" | "launcher" | null |
| ? | `ctx«#3».weapon.powered` | "chain"|"power"|null |
| union | `ctx«#3».weapon.powered` | "chain" | "power" | null |
| ? | `ctx«#3».weapon.sprayJamFaces` | Array<8|9>|null |
| union | `ctx«#3».weapon.sprayJamFaces` | Array<8|9> | null |
| ? | `ctx«#3».weapon.ammoProfile` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| union | `ctx«#3».weapon.ammoProfile.damage` | {...} | null |
| union | `ctx«#3».weapon.ammoProfile.damage«#0».type` | "impact" | "rending" | "explosive" | "energy" |
| union | `ctx«#3».weapon.ammoProfile.blast` | number | null |
| ? | `ctx«#3».weapon.fallbackProfile` | Record<?,string|number|boolean|null> |
| ? | `ctx«#3».weapon.jam` | {...}|null |
| union | `ctx«#3».weapon.jam` | {...} | null |
| union | `ctx«#3».weapon.jam«#0».ammoLossOnClear` | "all" | "none" |
| ? | `ctx«#3».grants` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.initiatedMaintenance` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.plasmaExpertise` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.stubExpertise` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.jamOnMiss` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.technicalKnock` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.symbolOfSanctity` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.makeItWork` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».grants.holyOilShotsLeft` | number | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».traitChanges` | Array<{...}|{...}|{...}> |
| union | `ctx«#3».traitChanges[]«#0».trait` | "reliable" | "unreliable" |
| ? | `ctx«#3».traitChanges[]«#0».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| union | `ctx«#3».traitChanges[]«#1».trait` | "reliable" | "unreliable" |
| ? | `ctx«#3».traitChanges[]«#1».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».traitChanges[]«#2».source` | string | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».rng` | fn | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».settings` | {...} | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |
| ? | `ctx«#3».settings.poweredMeleeFailure` | boolean | | OW-COMBAT-JAMS п. 2 (пороги 96/94/91, «Распыляющее» D-070): `roll` обязателен для single/burst/melee, `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала); D-153 п. 1 (размеченное объединение по `kind`); D-152 п. 4 (`grants?`, `traitChanges?`, `ammoSpent?`, `rng?`, `settings?`); `jams.contract.test.mjs` |

## 2. Размеченные и обычные объединения (D-153 п. 1, D-154 п. 4)

| Экспорт | Поле | Вид | Основание |
|---|---|---|---|
| `jams.effectiveJamTraits` | `TraitChange.op` | **размеченное** (op → `trait` обязателен у remove/add, `source?` везде) | D-153 п. 1; Q-281 §3 + `OW-COMBAT-JAMS.md:282` (формализация уже `source?`) |
| `jams.resolveJam` | `ctx.kind` | **размеченное** (single → `roll`+`testSuccess`, burst → `roll`+`testSuccess`, spray → `sprayDice?`, melee → `roll`) | D-153 п. 1; OW-COMBAT-JAMS п. 2 |
| `jams.clearJam` | `ctx.method` | **размеченное** (standard/ritual/symbol → `testSuccess`, order → `sameSquad`, oil — без теста) | D-153 п. 1; OW-COMBAT-JAMS п. 4 (кейс 74) |
| `jams.overheatEffect` | `ctx.hands` | **размеченное** (one → `holdingArm` обязателен) | D-153 п. 1; OW-COMBAT-JAMS п. 2.6 [Ц9] |
| `conditions.bleedingDeathRoll` | `ctx.rolls` | **обычное** (`{rolls, …} \| {rolls?, skipBleedRoll: true}`) | условие на boolean-литерале — D-154 п. 4 (не строковые литералы → обычный обход) |
| `conditions.applyBleeding` / `conditions.stopAllBleeding` | `Instance.kind` | **обычное** (`{kind:'bleeding', source, origin} \| {kind: string}`) | набор `kind` не закрыт (любой эффект строки) → D-154 п. 4; ветка bleeding — п. 4 CRITICAL |
| `char-damage.*` | `locks[].until`, `condition.op`, `mods.setValue` | литеральные / `number\|null` ветки | OW-COMBAT-CRITICAL; D-152 (null-ветки) |

## 3. Исправления кода (по находкам фаззера) — что мутировало и проходило

Правки только там, где мутация проходила мимо ожидания D-152. Механика (D-146) не менялась.

### `system/module/data/armour.mjs`
| Место | Мутация, которая проходила | Фикс |
|---|---|---|
| `int()`, `flag()`, `zoneOf()` (диагностика) | значение-объект без прототипа → `TypeError` вместо `RangeError` | сообщения через `show()` |

### `system/module/data/char-damage.mjs` (в рамках C-088)
| Место | Мутация | Фикс |
|---|---|---|
| 14 диагностических сообщений | null-proto → `TypeError` | `show()` |
| `currentCharBonus`: обращение `CONDITIONS[condition.op]` | null-proto как ключ → `ToPropertyKey TypeError` до сообщения | typeof-гард `condition.op` до обращения по ключу |
| `applyPermanentCharSet`/`currentCharBonus`/`currentCharValue`: форма `mods` | при `condition = null` вход `mods`/`setValue` не читался → мимо валидации, успех | `requireObject(mods)` + `optionalBool(halved)` + `int(setValue)` на входе |

### `system/module/data/wounds.mjs` (находка через `conditions.fallDamage`/`vacuumRound`)
| Место | Мутация | Фикс |
|---|---|---|
| `int()` helper, сообщение `damage > max` | `wounds.max := Object.create(null)` → `TypeError` (шаблон/сравнение) | `show()` в обоих сообщениях |

### `system/module/data/conditions.mjs`
| Место | Мутация, которая проходила | Фикс |
|---|---|---|
| 21 диагностическое сообщение (+`breathDeathTimer`) | null-proto → `TypeError` | `show()` |
| `blindnessTest` | `kind`/`tag` := number/null-proto — код сравнивал без проверки → успех вне JSDoc-литералов | валидация `melee\|ranged\|null` / `sightBased\|sightAided\|null` c `show()` |
| `deafnessTest` | `tag` := number/null-proto → успех | валидация `hearingBased\|null`; `ctx` остался `optionalObject` — `tests/rules/conditions.test.mjs` закрепляет «без ctx — прежнее поведение ({})» → JSDoc `[ctx]` |
| `stopAllBleeding` | элемент := number/null-proto → успех (элементы не читались) | форма элементов `{kind?, source?, origin?}` + проверка на входе |
| `bleedingDeathRoll` | `rolls := null` при `skipBleedRoll: true` → успех (форма читалась после раннего возврата) | форма `rolls` — **до** ветки skip (D-149/D-152 п. 2); JSDoc — обычное объединение (§ 2) |
| `limbLossResolve` | `effect.part := null` → успех (null ≠ умолчание, D-146) | проверка формы `part` до `defaultPart` |
| `limbLossProcedure` | `immune := null` в deferred-ветке → успех; `immune[0] := null` → успех | форма `immune` + элементов — до веток (D-149/D-152 п. 2) |
| `fallDamage` | `gmMod := null` → `null ?? 0` → успех (null ≠ умолчание, D-146) | проверка `!== undefined` до присваивания умолчания |
| `breathHoldTick` | `roll := null-proto` → `TypeError` внутри `resolveRolledTest` | `int100(ctx.roll)` до веток |
| `mergeAmputations` (`ampEntry`) | `part := null-proto` → `Object.hasOwn`/`ToPropertyKey TypeError` | typeof-гард `part` до `Object.hasOwn` |
| 18 экспортов с `ctx` | аргумент := `undefined` (D-156 п. 1: `undefArg`/`truncArg`) → `optionalObject(undefined)` → `{}` → успех | `requireObject(ctx)`; исключения — `deafnessTest`, `lossOfConsciousness` (закреплены rules-тестами → JSDoc `[ctx]`) |
| `bleedingHelp`, `limbLossResolve`, `breathHoldTick`, `vacuumRound` ×2, `limbLossProcedure` (`medic.modifiers`) | элемент `modifiers := null` → успех/`TypeError` в сумме; null-proto → `TypeError` | helper `numArray()` (числа, `show()`) на всех местах чтения |

### `system/module/data/jams.mjs` (доделка пилота)
| Место | Что | Фикс |
|---|---|---|
| `assertTraitChanges` сообщение | текст `{ op, trait?, source }` — против формализации `source?` | `{ op, trait?, source? }` (Q-281 §3, `OW-COMBAT-JAMS.md:282`) |
| `TraitChange`, `resolveJam`, `clearJam`, `overheatEffect` | условная обязательность по полям-литералам стояла как `?` | размеченные объединения (D-153 п. 1, § 2) |
| `overheatEffect.target` | форма цели инлайном | `import('./armour.mjs').Target` (D-153 п. 4) |
| локальные `CoverPiece`/`Cover` | дубль формы владельца | удалены; владелец — `armour.mjs` |

### `system/module/data/armour.mjs` (скоуп «только формы»)
| Место | Что | Фикс |
|---|---|---|
| — | форма цели/укрытия потребителя `jams.mjs` | `@typedef CoverPiece`, `@typedef Cover`, `@typedef Target` (D-153 п. 4: владелец форм — `OW-COMBAT-ARMOUR`) |

## 4. Контракты → режим `module`

| Файл | Результат | Особенности перевода |
|---|---|---|
| `validate.contract.test.mjs` | **6/6 PASS** | `{unknown}` (9/9 «да»); исключение: `assertTestResult.r: {TestResult}` — структурная форма через typedef |
| `char-damage.contract.test.mjs` | **5/5 PASS** | 14 → `show()`, guard `condition.op`, форма `mods` на входе; покрытие `locked`/`setValue` |
| `conditions.contract.test.mjs` | **5/5 PASS** | старые списки `optional`/`nullable`/`union`/`ex` удалены; +10 примеров для покрытия (`rank`, `modifiers`, `skipBleedRoll`, `kind`, `part`, `dominantHand`, `immune`, `secondEye`, `gmMod`/`fallCap`/`fallImmune`, `hasAir`, `medic.modifiers`, `source`/`origin` у stopAll); `module: "system/module/data/conditions.mjs"` в каждой записи |
| `jams.contract.test.mjs` | **8/8 PASS** | режим `module` был уже (C-086/C-080); после labeled unions и `import()` — перепрогон зелёный, 0 правок контракта |

Старые `optional`/`nullable`/`union`/`ex`/`un` во всех четырёх файлах удалены полностью.

## 5. Перепись `tools/review/jsdoc-census.mjs` — до и после

| Строка | «До» (C-094, снимок `7580794`) | После шага 0 (nullProto, D-157 п. 3) | Финал C-088 |
|---|---|---|---|
| Экспортов «да» | 51 | 51 | **77** |
| Экспортов «нет» | 189 | 189 | **163** |
| Нарушений суммарно | **306** | **748** (442 nullProto-находки, 370 TypeError) | **542** |
| Группа C-088 (validate/char-damage/conditions/jams/armour/wounds): «да» | 25 | 25 | **51** |
| Группа: «нет» | 35 | 35 | **9** (все — `armour.mjs`, идентичны «до») |
| Группа: нарушений | 206 | 206 | **0** |

`node tools/review/jsdoc-census.mjs` — **exit 0**. У всех экспортов `validate.mjs` (9), `char-damage.mjs` (10), `conditions.mjs` (23), `jams.mjs` (8) — **«да» и 0 нарушений** (50/50).

## 6. Фактические числа проверок

| Проверка | Результат |
|---|---|
| `npm ci && npm run -s check` | **EXIT=0**, `# tests 1691 / # pass 1691 / # fail 0` |
| самотесты `contract-fuzz` + `jsdoc-shape` | **71/71** |
| контракты группы (validate 6 + char-damage 5 + conditions 5 + jams 8) | **24/24 PASS** |
| `tests/rules/{jams,conditions,validate,char-damage,armour}.test.mjs` | **134/134 PASS** |
| `tools/review/jsdoc-census.mjs` | exit 0; группа — 50×«да»+0, armour — 1 «да»/9 «нет» (из «до») |

## 7. Не сделано

- **`armour.mjs`: 9 экспортов «нет»** (`armourPenalties`, `burnAP`, `coverAt`, `isErased`, `permAP`, `resolveArmourHit`, `syncErased`, `warpFilter`, `zoneArmour`) — список **идентичен** переписи «до» (шаг 0): запрещённый `object` в параметрах, `[p]`/`[wearer]` при умолчании в коде, имя `p.zone`. Вне скоупа C-088 («`armour.mjs` — только `@typedef` для `target`»); контракт `armour.contract.test.mjs` в задачу не входил. `sabatorumZone` — «да».
- **`wounds.mjs`** — нет своего контракта и строк census (typedef `Wounds` добавлен только как владелец формы для `import()` из `conditions.mjs`).
- **Карточка `OW-DATA-VALIDATE*` не существует** — JSDoc валидаторов по D-153 п. 2 + `tests/rules/validate.test.mjs` (как и было зафиксировано в C-086).
- Отдельный раздел с ответом аналитика не формировался — по условию задачи.
