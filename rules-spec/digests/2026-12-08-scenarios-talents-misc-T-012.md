# T-012 · сценарии отдельных боевых талантов («Огневой натиск», «Несгораемый», «Неубиваемый», «Вкус пепла»)

- **Карточка:** `rules-spec/08-combat/OW-COMBAT-TALENTS-MISC.md` (снимок `fc0876ba`; решения D-140 «а»–«д», D-141 «д», «е»).
- **Статус:** ГОТОВ (расчёт, тесты, проверки — ниже).
- **Тест:** `tests/scenarios/talents-misc-d140.test.mjs`, профили — `tests/scenarios/_fixtures.mjs` (из хранилища книги).
- **Код:** `system/module/data/talents-misc.mjs` (C-049) + стыки: `actions`, `movement`, `burst-hits`, `quality-area`, `quality-onhit`, `fire`, `fate`, `fatigue`, `critical-effects`, `char-damage`, `characteristics`, `jams` (осечка очереди).

## Профили (из хранилища книги)

- **Огрин (Элита)** — `NPC/Огрин.md`: ДБ 25, Лов 33 (БЛ 3), СВ 25, Тов 25, размер 5 → `B = movementBase(3, 5) = 4` (натиск 12 м); «Потрошитель» 1/-/-6 (`06 Арсенал/09 Стаб-оружие.md` с. 105), тяжелый стаббер -/-/8, Тяжелое (там же с. 106).
- **Имперский гвардеец (Рядовой)** — `NPC/Имперский гвардеец.md`: Лов 35 (БЛ 3 → B 3, натиск 9 м), Вын 35 (БВ 3), СВ 25.
- **Псайкер-отступник** — `Хаос/Псайкер-отступник.md`: Лов 37, СВ 48; «Несгораемый» → `immune: ['fire']` (п. 2.1).
- **Огнемёт** — `06 Арсенал/13 Зажигательное оружие.md` с. 46: 20 м, 1к10+4 Э, PEN 2, Распыляющее, Огненное.

## Расчёт по сценариям

### 1. «Огневой натиск» целиком (D-140 «а», D-141 «е»; кейсы 1–7, 27, 28)
- **Грант хода:** `ripperChargeGrant()` = `{kind:'extraAction', id:'ripperCharge', type:'full', subtypes:['move'], source:'ripperCharge'}` (п. 1.1).
- **Дистанция:** `movementRates(4).charge = 12` → `ripperChargeMove({metres:8,B:4,towardEnemy:true})` → `ok`; `metres:13` → `TOO_FAR`; `metres:12` → `ok`; `metres:2` → `ok` (минимума 4 м нет, D-140 «а»); `towardEnemy:false` → `NOT_TOWARD_ENEMY` (проверяется раньше дистанции); гвардеец `B = movementBase(3,4) = 3`, натиск 9 → `metres:10` → `TOO_FAR`.
- **Очередь** (п. 1.3): `ripperChargeShot({endsInEnemyMeleeReach:false})` → грант `{kind:'extraAction', id:'fullAuto', type:'free', subtypes:['attack','ranged'], source:'ripperChargeShot', testMod:0}`; `true` → `{grant:null, reason:'IN_MELEE_REACH'}`; ход из одного `ripperCharge` → `validateTurn` ok (полное действие потрачено).
- **Ходы** (ACTIONS): `[ripperCharge, fullAuto(по гранту)]` → `validateTurn` **ok**; `[ripperCharge, standardAttack]` → `FULL_PLUS_HALF`; `[ripperCharge, fullAuto(грант), standardAttack(свободный по иному гранту)]` → `ATTACK_LIMIT` (п. 4 считает обе атаки).
- **Модификатор очереди** (ACTIONS п. 4.1): `attackTestModifiers({id:'fullAuto',mode:'ranged',grantTestMod:0})` → `[{source:'action', value:0}]` → цель **25** (не 15); «до прочих модификаторов».
- **Тяжёлое без установки** (кейс 7): `canUseAction('fullAuto', {weapon: HEAVY_STUBBER})` → `{ok:false, code:'REQUIREMENT', reason:'heavyUnbraced'}`; с грантом `heavyBurstUnbraced` → `ok`, модификаторы → `[{action,0}]` (−30 не применяется).
- **Прицел** (кейс 6): `aimAfter({aim:20}, {kind:'action', id:'ripperCharge', attack:false})` → `{aim:null, aimApplied:0}` — перемещение без подтипа `attack` сбрасывает прицел; затем очередь на цель 25 без +20.
- **Пересечённая местность** (D-141 «е», кейс 27): `movementRates(4,{difficultTerrain:true}).charge = 6` → `metres:6` → `ok`; `metres:7` → `TOO_FAR`; `agilityTest:{success:false}` → `{ok:true, metres:6, fell:true}` — по допущению 2 `ripperChargeShot` не вызывается (очереди нет); успех → очередь как обычно.
- **Кейс 28:** `canReact({grants:[shotG], ownTurn:true}, {kind:'evasion'})` → `OWN_TURN` (обычное избегание в свой ход недопустимо, без гранта `ownTurn`); чужой выстрел в это время грант не снимает (`ripperChargeShot` → грант, `validateTurn` ok); вместо очереди `aim` → `aimAfter({kind:'aim',value:10})` → `{aim:10}`, грант снят вызывающей стороной → `[ripperCharge, fullAuto]` без гранта → `FULL_PLUS_HALF` (без гранта очередь — не свободная).
- **Попадания очереди** (BURST-HITS): `burstHits({mode:'full', rof:6, target:25})`: бросок 10 → СУ 2 → **2 попадания**; бросок 45 → провал → 0.

### 2. «Несгораемый» под огнём (D-140 «б»; кейсы 8–13)
- **Допуск** (п. 2.2): `fireAdmission({target:{immune:['fire']}, attack:{flame:true}})` → `{admitted:false, reason:'FIRE_IMMUNE'}` (огнемёт, инферно-болт — кейсы 8, 9а); обычный болт (`attack:{}`) → `admitted:true` (9б); `psychicFire:true` → `FIRE_IMMUNE` (10а); гвардеец без иммунитета → `admitted:true` (10б).
- **Конус огнемёта** (кейс 11, QUALITY-AREA): `sprayHits({length:10, targets:[psy {distance:5, roll:95, ag:37}, guard {distance:6, roll:90, ag:35}]})` — оба провалили средний тест Ловкости → `hits:[psy, guard]`; **до** урона каждый получатель проходит `fireAdmission`: псайкер → `FIRE_IMMUNE` (выпадает из обработки — ни HIT-LOCATION, ни ARMOUR, ни урона, ни возгорания), гвардеец → допущен → `resolveSprayDamage({hits:[guard], baseDice:[8], flat:4, weapon: FLAMER})` → raw **12** (8 + 4); `flameIgnite({hit:true, flame:true, t:25, roll:40})` → цель 25, бросок 40 — провал → `applied:true`, `burning:{sources:['weapon'], flame:true, …}` (тест возгорания как обычно).
- **Крит от неогненного попадания** (кейс 12): `filterCritEffects([{kind:'ignite', source:'crit'}, {kind:'testPenalty', value:-10, source:'crit'}], {fireproof:true})` → `[testPenalty]` — строка действует, `ignite` отфильтрован.
- **Контракт** (кейс 13): `attack.flame:'yes'` / `target.immune:'fire'` → `RangeError`.

### 3. «Неубиваемый» в бою (D-140 «в», «г», D-141 «д»; кейсы 14–18, 20, 21, 29–33, 36, 38, 39)
- **Кейс 14:** `neverDie({category:'wounds', inCombat:true, active:[], incapacitated:false, actionCheck:{ok:true}, fate:{max:2,value:2}})` → ok: `value` 2 → **1**, `deducted:true`, грант `{kind:'neverDie', category:'wounds', until:'endOfCombat'}`; экземпляры `testPenalty −20` и `limbBroken (arm)` хранятся: `isSuppressed(…, {neverDie:{wounds:true}})` → **true** (не действуют), без ctx → **false** (хранятся и сроки идут — подавление, не фильтр).
- **Кейс 15:** Лов `{base:40}` `combatStart` 40 → `applyCharDamage(ag,3)` → `current` **37**, `effectiveChar(…,{neverDieWounds:true, combatStart:40})` → **40**; `bleeding`, `prone` → `isSuppressed` **false** (действуют).
- **Кейс 16:** `amputation hand` → **false** (действует); `unconscious 10 мин` → **true** (подавлен); после боя (без ctx) → **false** — оставшийся срок действует.
- **Кейс 17:** повтор `wounds` → `ALREADY_ACTIVE` (очко не тратится); `stun` → ok, `value` 1 → **0**.
- **Кейс 18:** экземпляр `stun` («Оглушающее», 2 раунда, наложен раунд 1): `isSuppressed(…,{neverDie:{stun:true}})` → **true** (персонаж действует); `isEffectActive(…,{round:2, …})` → **true** — сроки идут.
- **Кейс 20:** `value:0` → `NO_FATE`; `inCombat:false` → `NOT_IN_COMBAT`; `category:'fate'` → `RangeError`; без `actionCheck` → `RangeError`.
- **Кейс 21:** `death`, `woundsDamage` → `isSuppressed` **false** — смерть не предотвращается [Ц4].
- **Кейс 29:** `validateTurn` с `actionCaps [{source:'guardian', cap:'all'}]` → `CAPPED` → `neverDie` → `{ok:false, code:'CAPPED'}`, очков **2**; `canActOutOfTurn` (тот же долг) → `CAPPED` → `CAPPED`, очков **2** (вне хода).
- **Кейс 30:** хуки D-030: `thresholds:[9,10]`, к10 **9** → `deducted:false`, `rolled:true`, очков **2**; к10 **4** → `deducted:true`, очков **1**; повтор `wounds` → `ALREADY_ACTIVE` без броска.
- **Кейс 31 (D-141 «д»):** Лов `{base:33, permLoss:5}` → `combatStart` **28**; в бою `applyCharDamage(ag,4)` → `current` **24**, `effectiveChar(neverDieWounds)` → **28** (не 24), после боя → **24**.
- **Кейс 32:** Лов `{base:40}`, потеря 5 → `current` 35, `charHalve` → `Math.ceil(35/2)` = **18**, `effectiveChar` → **40**.
- **Кейс 33:** Вын `{base:30, damage:30}` → `current` **0** → смерть по фактическому значению (Таблица 8-6); для тестов `effectiveChar` → 30.
- **Кейс 36:** `incapacitated:true` → `INCAPACITATED` без траты/броска (очков **2**) — и для `fatigue` (без сознания от усталости), и для неподавленного `stun`; ранее выданный грант `stun` подавляет оглушение → `incapacitated:false` → `wounds` ok, очков **1**.
- **Кейс 38:** к10 **9** при `thresholds:[9,10]` → очков **2** (не списано); к10 **8** при `thresholds:[9]` (повар кончился) → очков **1**.
- **Кейс 39:** кататония Товарищества 0 — не запрет → `incapacitated:false` → ok, очков **1**; Лов 0 (паралич) → `incapacitated:true` → `INCAPACITATED`, очков **2**.

### 4. Конец боя (D-140 «г», допущение 6; кейсы 19, 34, 37)
- **Кейс 19:** `fatigueModifier(5,{neverDie:true})` → **0**; `applyFatigue(3,5,0,{neverDie:true})` → `{fatigue:5, unconscious:false}` (сознание сохраняет); бой окончен при усталости 4 → `applyFatigue(3,4,0)` → `{fatigue:4, unconscious:true, minutes: max(1,10−3) = **7**, wakeFatigue:3}`.
- **Кейс 34:** `applyFatigue(3,4,0,{tasteOfAsh:true})` → `minutes: 2 × 7 = **14**`, `wakeFatigue:3`.
- **Кейс 37:** Вын `current` 25 → `characteristicBonus(25) = **2**` (БВ по фактической Выносливости после снятия грантов); `applyFatigue(2,3,0)` → `{fatigue:3, unconscious:true, minutes: max(1,10−2) = **8**, wakeFatigue:2}`.
- **Эффекты снова действуют:** `isSuppressed(penalty/limb, {})` → false; «сроки шли в бою» — `isEffectActive` по часам/раундам (`minutes:5` при `duration:{minutes:10}`, `appliedAt.minutes:0` → true).

### 5. «Вкус пепла» и горение (D-140 «д»; кейсы 22–26, 35)
- **Кейс 22:** `fatigueModifier(1,{tasteOfAsh:true})` → **−20**; `fatigueModifier(0,{tasteOfAsh:true})` → **0**.
- **Кейс 23:** `unconsciousMinutes(3,{tasteOfAsh:true})` → 2 × max(1,7) = **14**; пробуждение с усталостью 3 (порог не меняется, кейс 26).
- **Кейс 24:** `unconsciousMinutes(10,{tasteOfAsh:true})` → 2 × max(1,0) = **2** (D-019).
- **Кейс 25:** `fatigueModifier(2,{tasteOfAsh:true, tireless:true})` → **0**; `fatigueModifier(5,{tasteOfAsh:true, neverDie:true})` → **0** и в сознании (`applyFatigue(3,5,0,{neverDie:true})` → `unconscious:false`).
- **Кейс 26:** `fatigueModifier(3,{tasteOfAsh:true})` → −20; `applyFatigue(3,3,0,{tasteOfAsh:true})` → `{fatigue:3, unconscious:false}` — порог `fatigue > T` не меняется.
- **Кейс 35 (горение):** `burningTurn` с `burning {sources:['promethium'], flame:true, mods:{extraDamage:[], wpMod:0, extinguishBase:-20}}`, `d10:7`, `tb:3`, `wp:25`:
  - **(а)** `tasteOfAsh:true`, бросок СВ **10** → цель `25 + fatigueModifier(1,{tasteOfAsh:true}) = 25 − 20 = **5**` → провал → паника `{action:{id:'run',…,directionD10:3}, reactionsBanned:[{source:'firePanic', until:'state'}], turnLost:false}`; усталость `applyFatigue(3,0,1,{tasteOfAsh:true})` → `{fatigue:1, unconscious:false}`; урон горения `raw 7 − burnAP 0 − БВ 3 = 4`.
  - **(б)** `neverDie:true`, бросок **20** → `fatigueModifier(1,{neverDie:true}) = 0` → цель **25** → успех, паники нет; усталость `{fatigue:1, unconscious:false}`.

## Стыки модулей

1. **ACTIONS п. 2.0/4.1/4.2/5:** поле гранта `testMod` и вход `grantTestMod` (кейс 98), сброс прицела на не-атаке (`aimAfter` kind `action`), `canUseAction` (п. 5) с грантом `heavyBurstUnbraced`, `canReact` → `OWN_TURN`, `canActOutOfTurn` (кейс 29), `validateTurn` считает грантовые действия как свободные/полные.
2. **MOVEMENT:** `movementBase(ag, size)` → `B`; `movementRates(B, {difficultTerrain})` → `charge` и ×½ (D-141 «е»), `B ≤ 0` → 2 м.
3. **BURST-HITS:** длинная очередь — `hits = min(rof, СУ)`; осечка 94+ не влияет на выбранные броски (10, 45).
4. **QUALITY-AREA:** `sprayHits` (средний тест Ловкости каждого задетого) → список получателей; `resolveSprayDamage` — после допуска (п. 2.3), `weapon.id` обязателен (JAMS).
5. **QUALITY-ONHIT:** `flameIgnite` — тест возгорания + `FIRE.ignite`; `immune` владельца — уже в `fireAdmission`.
6. **FIRE:** `ignite` (п. 0 — иммунитет), `burningTurn` (п. 2.2–2.3 принимает `tasteOfAsh`/`neverDie` и передаёт в `applyFatigue` и `fatigueModifier`).
7. **FATE:** `spendFate(fate, {thresholds, d10})` — «трата без расхода» D-030 (`deducted:false` при к10 ≥ порога).
8. **FATIGUE:** `fatigueModifier` (порядок tireless → neverDie → tasteOfAsh), `unconsciousMinutes` (×2), `applyFatigue(T, current, gained, {…})`.
9. **CRITICAL-EFFECTS:** `isSuppressed(instance, {neverDie:{wounds,stun}})` (п. 6), `effectiveChar(c, {neverDieWounds, combatStart, halved})` (п. 8), `filterCritEffects({fireproof})` (п. 6), `effectiveInstances`/`isEffectActive` (сроки идут).
10. **CHAR-DAMAGE:** `applyCharDamage`/`applyCharLoss`/`currentCharValue({halved})` — `ceil` вверх.
11. **CHARACTERISTICS:** `characteristicBonus` — БВ от фактической Выносливости на конце боя.

## Тест-кейсы и покрытие

| Кейсы карточки | Сценарий |
|---|---|
| 1–7, 27, 28 | SCN-T-012-1 «Огневой натиск» |
| 8–13 | SCN-T-012-2 «Несгораемый» |
| 14–18, 20, 21, 29–33, 36, 38, 39 | SCN-T-012-3 «Неубиваемый» |
| 19, 34, 37 | SCN-T-012-4 «Конец боя» |
| 22–26, 35 | SCN-T-012-5 «Вкус пепла» и горение |

Пять сценариев покрывают все 39 тест-кейсов карточки.

## Итоги сценариев

| # | Сценарий | Итог |
|---|---|---|
| 1 | SCN-T-012-1 «Огневой натиск»: грант хода → дистанция натиска (B 4 → 12 м, гвардеец 9 м, минимума нет) → свободная очередь `fullAuto` `testMod 0` → `validateTurn` ok / `FULL_PLUS_HALF` / `ATTACK_LIMIT` → цель 25 (не 15) → прицел сброшен → `REQUIREMENT`/`heavyBurstUnbraced` → `OWN_TURN` → пересечённая местность ×½, провал `fell` без очереди → попадания 2/0 | совпало |
| 2 | SCN-T-012-2 «Несгораемый»: `FIRE_IMMUNE` для огнемёта/инферно-болта/психосилы, допуск обычного болта → конус: псайкер отсечён до урона, гвардеец raw 12 и возгорание (цель 25, провал) → `filterCritEffects` без `ignite` → `RangeError` | совпало |
| 3 | SCN-T-012-3 «Неубиваемый»: очко 2 → 1, подавление штрафа/конечности (хранятся, без гранта действуют), `effectiveChar` 40/28/18/0-смертность, `ALREADY_ACTIVE`/`NO_FATE`/`NOT_IN_COMBAT`/`INCAPACITATED`/`CAPPED`, хуки D-030 (9 → без расхода, 4/8 → списано) | совпало |
| 4 | SCN-T-012-4 «Конец боя»: `neverDie` fatigue → 0 и сознание → по снятии грантов `applyFatigue`: 7 мин / 14 мин с «Вкусом пепла» / БВ 2 → 8 мин, пробуждение с 2; эффекты снова действуют, сроки шли | совпало |
| 5 | SCN-T-012-5 «Вкус пепла»: −20/0, 14/2 мин, «Неутомимый»/«Неубиваемый» — 0, порог не меняется → горение: цель 5 — провал и паника, с `neverDie` цель 25 — успех; усталость +1 | совпало |

5 из 5 совпало; расхождений нет.

## Исправления расчёта

Не было: все ожидания подтвердились с первого запуска теста, изменений после коммита расчёта нет.

## Расхождения

Не выявлено: все пять сценариев сошлись с карточками на снимке `fc0876ba` и решениями
D-140/D-141 (5/5 «совпало»). Код движка не изменялся; ожидания в тесте не подгонялись.

## Стыки без описания

1. **Связка получателя и атаки в `fireAdmission`:** QUALITY-AREA `sprayHits` отдаёт список
   задетых, но не знает флагов атаки; `flame`/`psychicFire` вызывающая сторона подставляет
   сама для каждого получателя до `resolveSprayDamage` (п. 2.3 задаёт порядок словами,
   формального контракта «кто передаёт `attack`» нет).
2. **`resolveSprayDamage` требует `weapon.id`** (и профиль урона — JAMS п. 0): карточка
   TALENTS-MISC п. 2.3 форму `weapon` не описывает — она в QUALITY-AREA/JAMS.
3. **Имена поля модификатора гранта различаются:** грант `ripperChargeShot` несёт `testMod`,
   а `attackTestModifiers` (ACTIONS п. 4.1) принимает `grantTestMod` — перенос поля на
   вызывающей стороне; карточки имена не связывают.
4. **Отказы `neverDie` не возвращают `fate`:** при `INCAPACITATED`/`CAPPED`/`ALREADY_ACTIVE`/
   `NO_FATE` в ответе нет поля — «очко не тронуто» проверяется отсутствием `fate`, а не
   равенству состояния (тест моделирует это отдельными входами).
5. **`incapacitated` целиком на вызывающей стороне** (п. 3.1.4): `neverDie` принимает готовый
   bool; для оглушения тест считает его через `isSuppressed`, для беспомощности Таблицы 8-6
   (кататония/паралич) передаёт по карточке — формализация расчёта только в карточке.
6. **Сброс прицела — стык события и гранта:** `aimAfter` (ACTIONS п. 4.2) сбрасывает прицел на
   перемещении, а «сгорание» гранта очереди (допущение 3) — решение вызывающей стороны; тест
   показывает последствие: без гранта очередь не свободна (`FULL_PLUS_HALF`).
7. **Флаги талантов входят в другие модули вручную:** `burningTurn` (FIRE п. 2.2–2.3) и
   `applyFatigue`/`fatigueModifier` (FATIGUE) принимают `tasteOfAsh`/`neverDie` при каждом
   вызове, `filterCritEffects` (CRITICAL п. 6) — `fireproof`; имена полей заданы этими
   карточками, в TALENTS-MISC только ссылки.

## Проверки

```text
npx node --test tests/scenarios/talents-misc-d140.test.mjs   → 5/5 (pass 5, fail 0)
npm run -s check                                              → OK (i18n: 131 ключей; Карточек: 53 (implemented: 53); Файлов кода/тестов: 156; таблиц: 31)
npm test                                                      → 1132/1132
```

Состав коммитов T-012: 1) этот отчёт (расчёт); 2) `tests/scenarios/talents-misc-d140.test.mjs`,
`tests/scenarios/_fixtures.mjs` + этот отчёт (итоги и разделы выше). Изменений движка нет;
свои файлы — только эти три.
