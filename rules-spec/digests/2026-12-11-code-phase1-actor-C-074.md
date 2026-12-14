# Отчёт кода — фаза 1, модели актёров и производные значения (C-074)

Задача C-074 (`.agents/CODE_QUEUE.md` § C-074): реализовать карточку `OW-DATA-ACTOR` целиком —
схемы `character` и `npc`, производные в `prepareDerivedData` функциями движка, `armourPieces()`
(перенумерация слоёв, псевдодоспех NPC на слое −1), `sliceView()` на новой схеме,
`assertActorSystem` в `validateJoint` и в `OnlyWarActor._preUpdate`, `validateKey` бросает.
Все тест-кейсы карточки (1–31, применимые) — тестами с номером кейса в имени. Обвязка — как в
п. 7. Срез не ломается: правки только из разрешённого списка. Миграций нет (D-147).
Статус карточки не менялся.

## Реализация

**Общие поля** (`system/module/data/fields.mjs`, п. 1): добавлены `specialityField()`
(`{label: StringField(required, blank: false), rank: intField(0, {min:0, max:4}), modifier}`),
`skillField()` (`{rank, modifier, specialities: TypedObjectField(specialityField())}` —
`characteristic`/`specialist` **не хранятся**, п. 0), `fateField()` (`{max, value, temporary:
[{source: required blank:false, expires: choices ["scene","session"], burnable: BooleanField
(initial: false)}]}` с пределом `FATE_MAX_LIMIT` из `fate.mjs`, D-027). `zoneIntsField()` —
с C-073. `intField`/`characteristicField`/`woundsField` — из среза без изменений.

**`base-actor.mjs`** (п. 2): хранимые поля среза без изменений (`biography`, `notes`,
`characteristics`, `wounds`, `fatigue`, `size: intField(4, {min:1, max:10})` — целое 1–10,
D-147) и `skills: TypedObjectField(skillField(), {required, initial, validateKey})`:
- начальное — запись `{rank: 0, modifier: 0, specialities: {}}` для каждого id из `SKILLS`;
- `validateKey` **бросает** `RangeError` (в v14 `false` молча удаляет ключ — так нельзя, Q-262 B1).
- `static validateJoint(data)` — цепочка `super.validateJoint?.()` (в моках `TypeDataModel` без
  него — пропуск) — как в `BaseItemData` (C-073).

**Производные пп. 5.1–5.5** (`BaseActorData.prepareDerivedData`) — каждое значение вызовом функции
движка, без собственной арифметики; расчёт терпит частичный документ (без `skills`/`size`/`wounds`/
`fatigue` — блок пропускается: это требование тестов среза, у которых модель собирается вручную —
см. «Срез»):
1. характеристики — как в срезе: `characteristicTotal` + `unnaturalBonus(max(0, total), unnatural)` [Ц1];
2. умения [Ц5] — для каждого присутствующего id: `target = skillTestTarget(total
   характеристики, rank, modifier ? [modifier] : []).target`, `canTest = canTestSkill(SKILLS[id],
   rank)`; специализированное — корень `target: null, canTest: false`, каждая специализация тем же
   расчётом по своему рангу; штраф усталости и ситуативные модификаторы в `target` не входят;
3. усталость [Ц7][Ц8] — `fatigueThreshold = t.bonus`, `fatiguePenalty = fatigueModifier(fatigue)`;
4. раны — `wounds.criticallyWounded = isCriticallyWounded(wounds)` (D-022, [Ц6]);
5. скорость — `movement = movementRates(movementBase(ag.bonus, size))` **без** `chargeRunTest`,
   только `{half, full, charge, run}` (OW-CORE-MOVEMENT, [Ц9]).

**`character.mjs`** (п. 3): `experience {total, spent}` [Ц4], `aptitudes: SetField(StringField
{choices: CONFIG.OW.aptitudes})` начальное `["general"]` [Ц3], `fate: fateField()` (D-027/D-028,
[Ц11]), `insanity`/`corruption` — только хранение (фаза 10). Производные п. 5.6:
`fate.available = availableFate(fate)`; `experience.available = total − spent` (может быть
отрицательным — лист показывает как есть); `advanceCost = characteristicAdvanceCost(
countMatchingAptitudes(CHARACTERISTIC_APTITUDES[k], apt), advance)` — `null` после четвёртого
уровня (Таблицы 3-14/3-15); `nextCost = skillRankCost(countMatchingAptitudes(SKILLS[id].aptitudes,
apt), rank)` у обычного умения и у каждой специализации, у корня специализированного — `null`
(Таблицы 3-16/3-17); `apt = aptitudes ∪ {"general"}` — универсальная склонность учитывается всегда.

**`npc.mjs`** (п. 4): `named` (`BooleanField`, как в срезе, D-035) + `armour: zoneIntsField()`
(ОБ статблока числами, D-147). Производных 5.6 у `npc` нет (тест).

**Инварианты** (`assertActorSystem` в `system/module/data/model-checks.mjs`, п. 6, `@rule
OW-DATA-ACTOR`): `wounds.damage ≤ wounds.max` (D-022); `size` — целое 1–10 (страхует схему на пути
обновления, кейс 24); `skills`: ключи из `SKILLS`, ранг на корне специализированного — нарушение
[Ц5] (кейс 8); `character`: `fate.value ≤ fate.max`, `fate.max ≤ FATE_MAX_LIMIT` (D-027), каждое
`fate.temporary[i].burnable === false` (иначе `assertFate` движка бросит при расчёте), элементы
`aptitudes` — из `CONFIG.OW.aptitudes` (кейс 31). Вызов: `validateJoint` `CharacterData`/`NpcData`
(создание) и `OnlyWarActor._preUpdate` (обновление): итог = `foundry.utils.mergeObject(
this._source.system, changes.system ?? {}, {inplace: false, applyOperators: true})` — операторы
v14 обрабатываются (`performDeletions` не используется, Q-265); итог — будущее состояние без
удалённых ключей (кейс 30); ошибка пробрасывается — обновление не сохраняется. Проверки
`size`/`fate.max`/`aptitudes`/ключей `skills` дублируют схему сознательно: в v14 `validateJoint`
не гарантирован для частичного обновления (Q-262 B2 — обоснование карточки).

**`OnlyWarActor`** (`system/module/documents/actor.mjs`):
- `armourPieces()` (п. 5.7, Q-261 B1) — единственный источник `pieces`: надетые предметы `armour`
  (`equipped === true`, непустые `locations`), сортировка по хранимому `system.layer`, затем
  `sort`, затем `id`, слои = 0, 1, 2, … (хранимый `layer` — только ключ порядка, уникальность не
  требуется; два предмета с `layer: 0` на общей зоне — законный вход `zoneArmour`); форма доспеха
  — `OW-DATA-ITEM` п. 3 (`ap`, `zones`, `type`, `layer`, `quality`, `corrosion`, `erased`);
  у `npc` — псевдодоспех статблока (D-147) `{ap, zones, type: "other", layer: -1}`, где **и** `ap`,
  **и** `zones` строятся из одного набора зон с `n > 0` (Q-261 B2), все нули — псевдодоспеха нет,
  он всегда самый внутренний; коррозия статблока не хранится (⚙️ A16);
- `prepareDerivedData()` (п. 5.8): `super.prepareDerivedData?.()` (5.1–5.6 моделью), затем
  `system.armourAP.<зона> = zoneArmour({zone, pieces: armourPieces()}).zoneAP0` для всех шести
  зон — наибольший ОБ выбирает сама `zoneArmour` ([Ц10]). Один `try/catch` (п. 6): ошибка данных
  — `console.error` и `null` в производных этого актёра (`armourAP`, `movement`,
  `fatigueThreshold`, `fatiguePenalty`, `wounds.criticallyWounded`); исключения движка не
  глотаются, один испорченный актёр не ломает мир;
- `sliceView()` (п. 5.9): `skills.dodge/parry` через `getSkillRank(system.skills, …)`; `armour` =
  `armourPieces()` (форма п. 5.7 — новые поля и перенумерация слоёв; у `npc` — псевдодоспех);
  остальные поля вида — без изменений; `_preCreate` (прототип токена, ⚙️ A15) — как в срезе;
- `_preUpdate` — см. выше (п. 6).

**Лист отладки актёра** (`debug-actor-sheet.mjs`, `debug-sheet.hbs`) — минимально: у `character`
— опыт (total/spent), судьба (max/value), безумие, развращённость, склонности (элемент ядра
`<multi-checkbox name="system.aptitudes">` — SetField, PITFALLS §5); у `npc` — ОБ статблока по
шести зонам; двойная атрибуция `@rule OW-DATA-ACTOR` + `@rule OW-UI-ATTACK-SLICE`.
`temporary` судьбы и правила `system.rules` на листе не редактируются (применение — фаза 2).

## Обвязка тестов

`tests/helpers/ow-foundry.mjs` — та же, что в C-073 (сверена с `foundry-vtt-types` 14_371;
что эмулируется и что не эмулируется — в отчёте C-073, раздел «Обвязка»). Дополнение C-074:
мок `mergeObject` поддерживает оператор удаления ключа v14 (`-=ключ` на любом уровне вложенности)
— для кейса 30; `initialFor` рекурсивно собирает `skills` из `options.initial` и `Set` для
`SetField`.

## Тесты (+49; полный `npm run -s check` — 1428/1428)

- `tests/foundry/data-actor.test.mjs` (новый, 41 тест): схема (ключи, пределы, начальные значения),
  `validateKey`; все применимые кейсы карточки с номером в имени: 1–7, 8–11, 13-связка, 12, 14–17,
  20–26, 28, 27, 29–31; форма `sliceView` (п. 5.9); `prepareDerivedData` при испорченных данных
  (console.error + null, без броска); отсутствие производных 5.6 у `npc`.
- `tests/data/model-checks.test.mjs` (+8, append): `assertActorSystem` — корректные входы,
  Q-263 (null/массив/неизвестный тип — `comrade`/`vehicle` — фазы 8/12, D-147), кейсы 11, 18, 19,
  24, 31, инварианты `skills`/`burnable`.

## Срез — правки только из разрешённого списка (Q-262 B4)

- `slice-models.test.mjs`: точные списки ключей схем актёра — на новые (п. 7, разрешено);
  ожидаемая форма доспеха в `sliceView` — на форму п. 5.7 (`corrosion: {}`, `erased: []` —
  качество в ожидании не ставится: фикстуры брони среза не имеют `craftsmanship`, ключ
  `quality` в `armourPieces()` добавляется только при наличии значения — фикстуры брони не
  правились).
- `system-init.test.mjs`: список ключей `character` — на новый (та же категория «точные списки
  ключей схем актёра», прецедент C-073 со списком `weapon`).
- Ожидания среза (attack-flow, диалоги, карточки, `weaponView`) не менялись; фикстуры `skills`
  среза (`{dodge: {rank}, parry: {rank}}`) остались как были — `getSkillRank` читает их без
  изменений.

## Мутации (каждая — локально, восстановлено; тест обязан упасть)

| # | Мутация | Модуль | Результат |
|---|---|---|---|
| M1 | убрать проверку `wounds.damage ≤ max` | model-checks | поймана: 61/65 (кейсы 11, 27) |
| M2 | не проверять `burnable` у `fate.temporary` | model-checks | поймана: 63/65 (D-027) |
| M3 | специализированный корень получает `target` вместо `null` | base-actor | поймана: 64/65 (кейс 7) |
| M4 | `apt` без `∪ {general}` | character | поймана: 64/65 (кейс 15) |
| M5 | `armourPieces` без перенумерации слоёв | documents/actor | поймана: 64/65 (кейс 25) |
| M6 | псевдодоспех со всеми шестью ключами `ap` | documents/actor | поймана: 64/65 (кейс 26) |
| M7 | `_preUpdate` без `assertActorSystem` | documents/actor | поймана: 60/65 (кейсы 27–31) |
| M8 | `prepareDerivedData` без `try/catch` | documents/actor | поймана: 64/65 (испорченный актёр бросает) |

Контрольный прогон после восстановления: 65/65, полный check 1428/1428.

## Чек-лист ручной проверки в Foundry (пользователь, сборка dev; D-145)

Агенты Foundry не запускают. По `OW-DATA-ACTOR` п. 8:

1. Новый мир (миграций нет — старые миры пересоздаются, D-147). Создать персонажа и NPC через
   интерфейс (лист отладки) и через консоль `Actor.create({name, type})` — без ошибок; у персонажа
   есть все умения `SKILLS` с рангом 0 (`Object.keys(actor.system.skills).length` = число умений).
2. В консоли `actor.update({"system.skills.notASkill": {rank: 1}})` — ошибка, ключ не появился
   (кейс 29).
3. `actor.update({"system.wounds.max": 5})` при `damage 8` — ошибка, значение не изменилось
   (кейс 27).
4. Надеть два доспеха на торс с одинаковым хранимым слоем (шкуры ОБ 1 «примитивная», флак ОБ 3
   «флак», оба `layer: 0`) — броня принята (слои перенумерует `armourPieces()`), `armourAP.body` = 3,
   атака по торсу работает (кейс 25).
5. NPC: статблок `system.armour.body = 3`, шлем `head 2` — `armourAP` торс 3, голова 2 (кейс 21).
6. Атака среза (стрелковая и ближняя) по персонажу и NPC работает как в сборке 0.1.3 — `sliceView`
   меняет только ранги умений и форму `armour`.
7. Персонажу добавить специализацию «Общие знания (Имперская Гвардия)» с рангом 1, затем удалить её
   (через интерфейс или консоль оператором удаления ключа v14 — `actor.update({"system.skills.commonLore.specialities.-=imperialGuard":
   null})`) — удаление сохраняется, ошибок нет, ключа нет (кейс 30).
8. В консоли `actor.update({"system.aptitudes": ["general", "notAnAptitude"]})` — ошибка,
   склонности прежние (неверный элемент не отброшен молча, кейс 31).

## Примечания

- Ограничение объёма ⚙️ A16: у псевдодоспеха статблока NPC нет `corrosion`/`erased` — «Коррозийное»
  в фазе 1 к нему не применяется; до фазы 4 нужно решить (Q-261), считается ли статблок носимым ОБ.
- Расчёт производных терпит частичный документ (без `skills`/`size`/`wounds`/`fatigue`/`fate`/
  `experience` — блок пропускается): требуется тестами среза (`slice-models` собирает модель
  вручную и вызывает `prepareDerivedData` на характеристике); на схемно-полных документах все
  производные считаются.
- Следующему исполнителю автоматизации (фаза 2): производные `target`/`nextCost`/`advanceCost` —
  базовые значения без модификаторов теста; ситуативные правила предметов (`system.rules`) в
  `target` не входят.

## Процесс

- Claim C-074 → коммит `dcf42ae` (push обычный, ветка на вершине C-073).
- Полный `npm run -s check` зелёный: eslint + lint-v14 OK, **1428/1428** pass (было 1379; +49),
  i18n **337** ключей (было 328), rules OK, tables OK (31).

## Ответ аналитика

Код принят (`7573294c`, из `arena/b2e1a170-only-war@9aed979`), `npm run -s check` зелёный — 1492/1492 вместе с C-075. Правки тестов среза — в разрешённом списке п. 7. Список ключей `character` в `system-init.test.mjs` — та же категория, принято.

Ревью — Q-271. По Q-270 R1 `validateKey` умений тоже переводится на собственный ключ (C-079, кейс ACTOR 32). Примечание об ⚙️ A16 (коррозия псевдодоспеха NPC) — открытый вопрос фазы 4, он записан в карточке.

Ручную проверку Foundry по чек-листам C-073 и C-074 пользователь проведёт одним прогоном после C-079.
