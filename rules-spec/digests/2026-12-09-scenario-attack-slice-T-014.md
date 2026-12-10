# T-014 · сценарии первого среза Foundry (атака → избегание → урон → крит)

- **Карточка:** `rules-spec/ui/OW-UI-ATTACK-SLICE.md`, **снимок `9e70135b`** (D-144, кейсы 1–41+39а, п. 2.1–2.8; решения D-013…D-144 — правила).
- **Статус:** расчёт (прогоны — ниже, после теста).
- **Тест:** `tests/scenarios/attack-slice.test.mjs` (создаётся вторым коммитом вместе с итогом отчёта).
- **Задача:** ≥ 5 сценариев первого среза целиком через экспорты `system/module/automation/attack-slice.mjs`:
  `attackActions` → `checkAttack` → `resolveAttack` → (`switchSide`) → `evasionChoices` → `resolveEvasion` →
  `resolveDamage` → `critText` → `canUndo`. Входы `ActorView`/`WeaponView`/`AttackInput` собираются вручную
  без Foundry; выход каждого шага передаётся в следующий по п. 2 карточки. **Ожидания — вручную по карточкам
  модулей правил, не по коду.** Кости заданные на границах (01/100, грань 10, ровно порог); `furyScope 'all'`
  и шаг с `'pcAndNamed'` безымянного NPC. Прочие сценарии/карточки не менять, код не трогать.

## Профили книги (заметки хранилища)

| Профиль | Источник (заметка хранилища) | Ключевые числа → сборка |
|---|---|---|
| **Гвардеец** (атакующий; NPC, `isPC false`, `named false`) | `Only War — Книга правил/11 Противники и NPC/NPC/Имперский гвардеец.md` | ББ 35, ДБ 35, С 35 (БС 3), В 35 (БВ 3), Лов 35 (БЛ 3), раны 10; «Уклонение (Лов)» есть, «Парирования» нет → `ActorView`: `ch {ws35, bs35, s35, t35, ag35}`, `bonus {ws3, s3, t3, ag3}` (БС = ⌊35/10⌋, OW-CORE-CHAR-BONUS), `unnatural` 0, `fatigue` 0, `size` 4, `wounds {10, 0, 0}`, `skills {dodge: 1, parry: 0}` (умение из книги — ранг 1, +0; не перечислено — 0, −20, OW-SKILL-RANKS), `armour` — флак книги, `meleeWeapons` — нож книги |
| **Ополченец-предатель** (защитник СЦ-1/1б/2/4/5) | `…/11 Противники и NPC/Хаос/Ополченец-предатель.md` | Те же Ч (ББ/ДБ/С/В/Лов 35, БС/БВ/БЛ 3), раны 10; «Уклонение (Лов)» есть, «Парирования» нет; гвардейская флак-броня «4 на всё»; боевой нож 1к5+3 Р ББ 0; лазган (не используется) |
| **Гвардеец с панцирным нагрудником** (защитник СЦ-3) | гвардеец (см. выше) + `…/06 Арсенал/28 Доспехи.md` (таблица доспехов) | «Панцирный нагрудник» — Торс, **ОБ 6**, 7 кг, Редкий → `armour [{ap: 6, zones: ['body'], type: 'carapace', layer: 0}]` **вместо флака** (голова/руки/ноги без брони) |
| **Лазган М36** | `…/06 Арсенал/08 Лазерное оружие.md` (строка «Лазган М36») | Основное, 100 м, 1/3/−, **1к10+3 Э**, ББ 0, Маг 60 → `WeaponView {class:'basic', range:100, rof:{single:true, semi:3, full:0}, damage:{n:1, s:10, flat:3, type:'energy'}, pen:0, clip:{value:60, max:60}, jammed:false}`. Книжное «Надёжное» в срез не входит (п. 0 «Не входит») — осечка по общим порогам |
| **Тяжёлый стаббер** | `…/06 Арсенал/09 Стаб-оружие.md` (строка «Тяжелый стаббер») | Тяжёлое, 100 м, **−/−/8**, **1к10+4 У**, ББ 3, Маг 75 → `{class:'heavy', range:100, rof:{single:false, semi:0, full:8}, damage:{n:1, s:10, flat:4, type:'impact'}, pen:3, clip:{value:75, max:75}, jammed:false}` |
| **Цепной меч** | `…/06 Арсенал/19 Цепное оружие.md` (Таблица 6-12) | Ближнего боя, **1к10+2 Р**, **ББ 2** → `{class:'melee', range:0, rof:{single:false, semi:0, full:0}, damage:{n:1, s:10, flat:2, type:'rending'}, pen:2, clip:{value:0, max:0}, jammed:false}` |
| **Флак-броня** | `…/06 Арсенал/28 Доспехи.md` («Гвардейский флак-доспех» — Все, 4) у обоих NPC книги «4 на всё» | `armour [{ap: 4, zones: ['head','body','rightArm','leftArm','rightLeg','leftLeg'], type:'flak', layer:0}]` |
| **Боевой нож** (парирование защитника) | строка оружия ополченца (1к5+3 Р, ББ 0) | `meleeWeapons [{id:'combat-knife', traits:{}}]` — особенностей нет (Sбаланс./Оборонит. не указаны) |

Формы входа — п. 2.1 карточки: `ActorView` без полей вне п. 2.1 (`isComrade`/`reaction`/`canReact` —
не проверяются модулем среза; отсутствуют — falsy); `AttackInput` всегда с `aim: 0`, `braced: false`,
`engagedOther: false`, `otherModifier: 0` (иначе `undefined !== 0` в п. 2.4 дал бы слагаемое `other`),
`distance` — только у дальнего боя.

## Расчёт сценариев (вручную по карточкам)

Основания: [Ц1]–[Ц7] карточки среза; карточки модулей OW-CORE-DEGREES / -AUTO-SUCCESS-FAILURE /
-DIFFICULTY, OW-COMBAT-ACTIONS, -CIRCUMSTANCES, -BURST-HITS, -JAMS, -AMMO, -HIT-LOCATION, -EVASION,
-DAMAGE, -PENETRATION, -ARMOUR, -RIGHTEOUS-FURY, -CRITICAL, -FATIGUE; метод сверки — тест-кейсы 1–41
карточки среза (ожидания мои, профили — книжные).

### СЦ-1 · дальняя одиночная → гнев, броня зоны, БВ, раны, `critText`

Вход: Гвардеец × лазган, `standardAttack`, дистанция 50, `roll 14`, `furyScope 'all'`; защитник —
Ополченец с флаком «на всё», `wounds {10, 4, 0}` (остаток ран ровно под урон — граница «ровно порог»).

1. `attackActions(лазган)` → `['standardAttack', 'semiAuto']` (ROF 1/3/−, п. 2.2).
2. `checkAttack` → `{ok: true, range: {band: 'normal', …}}`: дистанция 50 из 100 — обычная полоса
   (CIRCUMSTANCES п. 1: «50 из 100 — обычная», модификатора нет), вовлечённости нет, ближнего боя нет.
3. `resolveAttack`:
   - модификаторы `[{source: 'action', value: +10}]` (ACTIONS п. 4: стандартная атака +10; условия —
     пусто, усталость 0, прочий 0 — п. 2.4, кейс 1);
   - `testTarget(35, [10])` → `{raw: 10, total: 10, capped: false, target: 45}` [Ц1];
   - тест: `resolveRolledTest(14, 45)` → успех, `dos = 1 + ⌊(45 − 14)/10⌋ = 4` (OW-CORE-DEGREES,
     «Ловушки памяти»: 4, не 5), `dof 0`; сверхъестественность 0;
   - `hits = 1` (одиночный: 1 попадание, кейс 1); осечки нет (14 < 96, JAMS);
   - зона: перестановка цифр 14 → 41 → Торс (Таблица 8-3, 15–70) → `hitList [{h1, body}]`;
   - `ammoSpent 1`, `clipAfter 59` (AMMO D-101 «г» — списание при любом исходе);
   - выход: `{ok: true, mode 'ranged', action 'standardAttack', aim 0, target 45, capped false,
     roll 14, success true, dos 4, dof 0, jammed false, weaponJammed false, hits 1, hitList [{h1, body}],
     ammoSpent 1, clipAfter 59}`.
4. `evasionChoices` (п. 2.5): `dodge {allowed: true}`, `parry {allowed: false, reason: 'RANGED'}`
   [Ц6], кейс 15. Дальний бой — только уклонение.
5. Защита «без защиты» (п. 3.2, шаг 4.4) → `resolveDamage({hitIds: ['h1'],
   rolls: {h1: {dice: [10], critD10: 5}}, furyScope: 'all'})`:
   - кости: `q.dice [10]`, грани `[{face: 10, furyEligible: true}]`, `tb = ⌊35/10⌋ = 3` (БВ 3, QUALITY-DAMAGE);
   - замена: `replacedDieValue = dos 4 < 10` → `replaceIndex null` (D-032, кейс 16: замены нет);
   - `raw = 10 + 3 = 13` (дальняя — без БС);
   - ББ: `hitPenetration({profile: {table: 0}, …})` → `penArmour 0`; броня зоны флака `ap 4`
     → `dealt = 13 − 3 − max(0, 4 − 0) = 6` (DAMAGE/ARMOUR: ОБ снижается бронебойностью, кейс 2:
     «11 − 3 − 4 = 4»);
   - гнев: грань 10 («грань 10» — порог RIGHTEOUS-FURY), `furyScope 'all'` → `fury true`,
     `dealt > 0` → `write 6`, `critRoll = ⌈5/2⌉ = 3` (D-014: к5 = ⌈к10/2⌉, граница округления 4→2, 5→3),
     `furyEffect = critTable({energy, body, 3}) = {table-8-8, row 3}`;
   - запись: `splitDamage({10,4,0}, 6)` → `normal 6` (остаток ровно 6 — «ровно порог» ран),
     `overflow 0` → `critAdded 0`, `critEffect null`; `woundsAfter {10, 10, 0}`;
   - запись попадания: `{h1, body, dice [10], replaceIndex null, raw 13, pen 0, tb 3, dealt 6,
     fury true, write 6, normal 6, critAdded 0, critEffect null, furyEffect {table-8-8, 3},
     woundsAfter {10,10,0}}`; `woundsBefore {10,4,0}`.
6. `critText({tableId: 'table-8-8', row: 3})` (п. 2.7) →
   `title: 'Таблица 8-8 «Эффекты энергетического критического урона в торс»'`,
   `text: 'Попадание поджаривает мясо на груди и брюхе персонажа, нанося два уровня усталости и 1к5 единиц урона Выносливости.'`
   — строка «3» Таблицы 8-8 книги (`08 Бой/14 Урон характеристикам.md`).

### СЦ-1б · `furyScope 'pcAndNamed'` с безымянным NPC

Те же вход и кости, `furyScope: 'pcAndNamed'`: атакующий — NPC без `named` (D-035, [Ц4], кейс 28) →
гнева нет: `fury false`, `write = dealt = 6` (без +1 и без таблицы), `critRoll null`,
`furyEffect null`; запись та же: `normal 6`, `critAdded 0`, `woundsAfter {10,10,0}`.

### СЦ-2 · полуавтомат: зоны Таблицы 8-2, уклонение ступенями, урон по оставшимся

Вход: Гвардеец × лазган, `semiAuto`, дистанция 50, `roll 14`, защитник — Ополченец (флак),
`wounds {10, 0, 0}`.

1. `attackActions` → `semiAuto` в списке ✓; `checkAttack` → `ok` (обычная полоса).
2. `resolveAttack`:
   - модификаторы `[{action, 0}]` (короткая очередь +0, CIRCUMSTANCES/BURST-HITS, кейс 6) →
     `testTarget(35, [0])` → `target 35`;
   - `burstHits({mode: 'semi', rof: 3, roll: 14, target: 35})`: осечки нет (14 < 94 — порог очереди),
     `dos = 1 + ⌊21/10⌋ = 3`, попаданий `1 + ⌊(3 − 1)/2⌋ = 2` (не больше РО 3) — кейс 6 (метод);
   - зоны: первое — перестановка 14 → 41 → Торс; второе — колонка 1 строки «Торс» Таблицы 8-2 →
     снова Торс (D-016) → `hitList [{h1, body}, {h2, body}]` (сторона не нужна — конечности нет);
   - `ammoSpent 3` (РО короткой), `clipAfter 57`; `dof null` (у очередей ступеней провала нет).
3. `evasionChoices` — `dodge allowed`, `parry RANGED` (как СЦ-1).
4. `resolveEvasion({choice: {skill: 'dodge'}, roll: 35})`:
   - цель `35 = ag 35 + ранг «Уклонения» 1 (+0)` (EVASION п. 2; усталость 0 → внешних модификаторов нет);
   - бросок **ровно в цель** 35 → успех, `dos = 1` (граница «ровно порог» теста);
   - `applyEvasion`: попаданий 2 → снимается `min(2, dos) = 1` — по умолчанию **последнее** в
     `hitList` (D-065: без `removeIds` — последние n) → `negatedIds ['h2']`, `remainingIds ['h1']` [Ц7];
   - выход: `{ok: true, skill 'dodge', target 35, modifiers [{source 'rank', value 0}], roll 35,
     success true, dos 1, dof 0, negatedIds ['h2'], remainingIds ['h1']}`.
5. `resolveDamage({hitIds: ['h1'], rolls: {h1: {dice: [8], critD10: 1}}, furyScope: 'all'})`
   (ход 4.4 п. 3.2 — только оставшиеся):
   - замена: `v = 3 < 8` → нет; `raw = 8 + 3 = 11`; флак торса `ap 4`, ББ 0 →
     `dealt = 11 − 3 − 4 = 4` (кейс 2);
   - гнева нет (грань 8 < 10) → `write 4`, `furyEffect null`;
   - `wounds {10,0,0} → {10,4,0}` (`normal 4`, `critAdded 0`);
   - в `hits` ровно одно попадание `h1` — урон по `h2` не считается (оставшиеся, [Ц2]).

### СЦ-3 · полный автомат: `switchSide` до защиты, зоны после переключения → в урон

Вход: Гвардеец × тяжёлый стаббер, `fullAuto`, `braced: true`, дистанция 50, `roll 01` (**граница 01 —
автоуспех**), `rng () => 0.6`; защитник — «Гвардеец с панцирным нагрудником» (броня только торс),
`wounds {10, 0, 0}`.

1. `attackActions(стаббер)` → `['fullAuto']` (РО −/−/8, п. 2.2); `checkAttack` → `ok`:
   `canUseAction('fullAuto', {heavy: true, braced: true})` — требование установленного оружия
   выполнено (кейс 24: без `braced` был бы `REQUIREMENT` ещё до осечки, кейс 33), полоса обычная,
   боезапас 75 ≥ 8.
2. `resolveAttack`:
   - модификаторы `[{action, −10}]` (длинная очередь −10; `heavyUnbraced` не применяется — оружие
     установлено) → `testTarget(35, [−10])` → `target 25`;
   - `burstHits({mode: 'full', rof: 8, roll: 1, target: 25})`: автоуспех 01 (D-014) → `dos = 1 +
     ⌊24/10⌋ = 3`, попаданий `3` (по одному на ступень, не больше РО 8); осечки нет (1 < 94);
   - зоны: перестановка 01 → 10 → Голова (Таблица 8-3, 01–10); второе — колонка 1 строки «Голова»
     → Голова; третье — колонка 2 → **Рука**, сторона по `rng 0.6 ≥ 0.5` → `rightArm` (D-016,
     Таблица 8-2) → `hitList [{h1, head}, {h2, head}, {h3, rightArm}]`;
   - `ammoSpent 8`, `clipAfter 67`; `dof null`.
3. `switchSide(result, 'h3')` (п. 2.4а, до защиты): попадание n = 3 ≥ 2, зона рука — допустимо;
   `sideOverride[3] = 'left'` (противоположная текущей) → зоны `[head, head, leftArm]`, `hitId` те же,
   исходный `result` не мутировал (`h3` исходно `rightArm`). Для `h1` (первое) и `h2` (голова —
   не рука/нога) — `RangeError` (кейс 40).
4. `resolveEvasion({choice: {skill: 'dodge'}, roll: 100})` (**граница 100 — провал**):
   цель 35, `resolveRolledTest(100, 35)` → провал `dof 1` (100 — провал при любой цели, D-014),
   снято `[]`, `remainingIds ['h1','h2','h3']`.
5. `resolveDamage({hitIds: ['h1','h2','h3'], rolls: {…по 4, critD10 по 1}, furyScope: 'all'})`:
   - замена: `v = 3 < 4` у всех костей → нет;
   - `raw = 4 + 4 = 8` у каждого (дальняя, без БС), ББ 3 → `penArmour 3`;
   - `h1` Голова: панцирного нагрудника нет на голове → `zoneAP 0` → `dealt = 8 − 3 − 0 = 5`;
     гнева нет → `wounds {10,0,0} → {10,5,0}`;
   - `h2` Голова: `dealt 5` → `normal 5` → `{10,10,0}` (заполняет ровно);
   - `h3` **leftArm после переключения**: `zoneAP 0` → `dealt 5` → `normal 0`, `overflow 5` →
     `critAdded 5`, `critEffect {table-8-15, row 5}` (ударный, рука — OW-COMBAT-CRITICAL);
     `woundsAfter {10,10,5}`;
   - в `hits[2]` зона `leftArm` и `dealt 5 > 0` — **зона после переключения ушла в урон**;
     `furyEffect null` у всех (граней 10 нет).

### СЦ-4 · ближний бой: провал парирования, урон в критический (ровно 10 → «10+»)

Вход: Гвардеец × цепной меч, `standardAttack`, `engagedWithTarget: true`, `roll 14`; защитник —
Ополченец (флак «на всё»), `wounds {10, 10, 0}` (уже на пределе обычных ран — весь урон идёт в крит).

1. `attackActions(цепной меч)` → `['standardAttack']` (melee, п. 2.2); `checkAttack` → `{ok: true,
   range: null}`: melee, вовлечённость с целью есть (CIRCUMSTANCES п. 2), дальности/боеприпасов нет.
2. `resolveAttack`:
   - модификаторы `[{action, +10}]` → `testTarget(35, [10])` → `target 45`;
   - `resolveRolledTest(14, 45)` → успех, `dos 4`; `hits = 1` (ближний: `wsBonus` не участвует в
     числе попаданий при `hitMultiplier 1`); осечек у melee нет;
   - зона: 14 → 41 → Торс → `hitList [{h1, body}]`; `ammoSpent/clipAfter = null` (п. 2.4).
3. `evasionChoices` — `dodge allowed`; `parry {allowed: true, weapons: ['combat-knife']}` (вовлечён,
   melee, нож не «Несбалансированный/Оборонительный» — EVASION п. 1).
4. `resolveEvasion({choice: {skill: 'parry', weaponId: 'combat-knife'}, roll: 60})`:
   - цель `35 + ранг «Парирования» 0 (−20) = 15` (книга умения не перечисляет — ранг 0, OW-SKILL-RANKS;
     особенностей у ножа нет);
   - бросок 60 → **провал** `dof = 1 + ⌊45/10⌋ = 5`; снято `[]`, `remainingIds ['h1']` [Ц2].
5. `resolveDamage({hitIds: ['h1'], rolls: {h1: {dice: [10], critD10: 10}}, furyScope: 'all'})`:
   - кость **10** (грань 10), замена: `4 < 10` → нет;
   - `raw = 10 + 2 + БС 3 = 15` (melee: бонус Силы атакующего `addSb`, D-035, кейс 13);
   - ББ цепного меча 2, флак торса 4 → `dealt = 15 − 3 − max(0, 4 − 2) = 10`;
   - гнев: грань 10, `'all'` → `fury true`, `write 10`, `critRoll = ⌈10/2⌉ = 5` (максимум к5),
     `furyEffect {table-8-20, 5}` (резаный, торс);
   - запись: `wounds {10,10,0}`, `n = 10` → обычного места нет → `normal 0`, `overflow 10` →
     `critAdded 10` — **накопленный крит ровно 10 → порог** → `critEffect {table-8-20, row 10}`
     (CRITICAL: `row = min(total, 10)`, последняя строка метится `10+`, кейс 34);
     `woundsAfter {10, 10, 10}`.
6. `critText`:
   - по `critEffect` `{table-8-20, 10}` → метка `10+` →
     `title: 'Таблица 8-20 «Эффекты резаного критического урона в торс»'`,
     `text: 'Происходит описанное выше, но кроме того все вокруг заливает кровища. До конца боя любой, кто будет пытаться передвигаться в пределах четырех метров от трупа, должен будет пройти средний (+0) тест Ловкости или быть сбитым с ног.'`;
   - по `furyEffect` `{table-8-20, 5}` → строка «5»:
     `text: 'Из глубоких ран персонажа хлещет столько крови, что становится трудно даже ходить вокруг. Все персонажи, пытающиеся прошагать по этим красным лужам, должны пройти средний (+0) тест Ловкости или быть сбитыми с ног. Сам пострадавший получает 1к10 единиц урона Выносливости и всё ещё страдает от кровотечения.'`
     (строки Таблицы 8-20 книги, `08 Бой/14 Урон характеристикам.md`).

### СЦ-5 · граница: бросок 100 (осечка) и провал → попаданий 0; `canUndo`

Вход: Гвардеец × лазган, `standardAttack`, дистанция 50.

1. **5а — `roll 100` (граница 100):** `checkAttack` → `ok` (оружие не заклинило на входе);
   `resolveAttack` → `resolveRolledTest(100, 45)` — провал при любой цели (D-014), `dof 1`;
   `hits = 0` (промах); осечка одиночного: `100 ≥ 96` → `forcedMiss` + `jammed` (JAMS: порог 96–00;
   «Надёжное» книги в срез не входит) → `jammed true`, `weaponJammed true`; `hitList []`,
   `ammoSpent 1`, `clipAfter 59` (списание при любом исходе, D-101 «г»).
   `hitList` пуст → по потоку п. 3.2 защита и урон не вызываются (перехода `awaitingDefence` нет).
2. **5б — `roll 60` (попаданий 0 без осечки):** провал `dof = 1 + ⌊(60 − 45)/10⌋ = 2`, `hits 0`,
   осечки нет (`60 < 96`) → `jammed false`, `weaponJammed false`, `hitList []`,
   `ammoSpent 1`, `clipAfter 59`.
3. **`canUndo` (п. 2.8):** `{max 10, damage 0, crit 0}` vs то же → `true`; при отличии `damage` →
   `false`; при отличии `crit` → `false`; при отличии `max` → `false` (совпадение ровно по трём
   полям, кейс 29).

## Границы костей (заданные броски)

| Граница | Где | Что проверяет |
|---|---|---|
| `roll 01` | СЦ-3 (`fullAuto`) | автоуспех при цели 25: `dos 3` (D-014), зона по перестановке 01 → 10 → Голова |
| `roll 100` | СЦ-5а (одиночный) | провал при любой цели + осечка 96–00 → `hits 0`, `jammed true` |
| `roll 100` | СЦ-3 (уклонение) | провал избегания, `dof 1`, снято `[]` |
| `roll = цель` (35 = 35) | СЦ-2 (уклонение) | успех ровно на границе, `dos 1` |
| грань `10` (кость урона) | СЦ-1, СЦ-4 | порог праведного гнева (RIGHTEOUS-FURY: грань ≥ 10) |
| `critD10 5` / `critD10 10` | СЦ-1 / СЦ-4 | граница округления D-014: ⌈5/2⌉ = 3 (4 → 2); максимум ⌈10/2⌉ = 5 |
| «ровно порог» ран | СЦ-1: `wounds {10,4,0}` + `dealt 6` | обычный урон заполняет ровно, `critAdded 0` |
| «ровно порог» крита | СЦ-4: `critAdded 10` | `min(total, 10)` → строка с меткой `10+` |

## Стыки

- **Порядок шагов п. 2** — выход каждого шага передаётся дальше: `resolveAttack` → `switchSide`
  (только СЦ-3, до защиты) → `evasionChoices` → `resolveEvasion` → `resolveDamage` → `critText`
  → `canUndo`; `attackActions`/`checkAttack` — в каждом сценарии.
- **Evasion п. 0** — входы собираются `evasionAttack`/`evasionDefender` внутри `evasionChoices`/
  `resolveEvasion` (вызывающая сторона их не строит): `hitList` с `target: 'self'`,
  `engagedWith` по флагу вовлечённости.
- **Стык PENETRATION → ARMOUR** — поля `penCover`/`penArmour`/`penArmourNoViscous`
  (п. 2.6, «Ловушки памяти»): в срезе без укрытия/вязкой `penArmour = pen` оружия.
- **RIGHTEOUS-FURY → CRITICAL** — `fury.critRoll = max([⌈critD10/2⌉])`; эффект гнева
  (`furyEffect`) и эффект переполнения (`critEffect`) считаются независимо; крит. урона от гнева
  не добавляется [Ц4].
- **BURST-HITS ↔ HIT-LOCATION** — первое зона из перестановки броска атаки, вторичные — колонка
  `(n − 1) mod 6` строки Таблицы 8-2 по типу первой зоны; сторона конечности — 50/50 по `rng`
  (D-016), у `switchSide` — `sideOverride`.

## Тест-кейсы

| Сценарий | Основания (карточка среза / модули) |
|---|---|
| СЦ-1, СЦ-1б | кейсы 1, 2, 15, 17, 20, 28 (метод: числа пересчитаны под книжные профили и свои кости) |
| СЦ-2 | кейсы 6, 8–10, 11 (метод), EVASION [Ц2][Ц7], D-065 |
| СЦ-3 | кейсы 7, 24, 40 (метод), BURST-HITS/Таблица 8-2, D-016 |
| СЦ-4 | кейсы 12–14, 19, 31, 34 (метод), CRITICAL/Таблицы 8-20, RIGHTEOUS-FURY |
| СЦ-5 | кейсы 3–5, 21, 29 (метод), JAMS 96–00, D-101 «г», D-014 |

## Итог

(заполняется после прогонов)

## Исправления расчёта

(заполняется после прогонов)

## Расхождения

(заполняется после прогонов)

## Проверки

(заполняется после прогонов)
