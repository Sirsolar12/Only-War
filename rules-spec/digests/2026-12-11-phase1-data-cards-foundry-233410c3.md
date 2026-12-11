# Q-262 — ревью интеграционных карточек с Foundry v14

**Снимок:** `233410c36f3978b49c93e76581eec31991301633`
**Объём:** только реализуемость схем и стыки с Foundry v14 и уже существующими модулями. Проверки игровых правил из Q-261 здесь не повторяются. Декларации сверены по `foundry-vtt-types` v14.371 (`1f032871`); целевая версия проекта — v14.369. Реальный Foundry runtime не запускался.

| Карточка | Вердикт |
|---|---|
| `rules-spec/foundry/OW-DATA-ACTOR.md` | **замечания** |
| `rules-spec/foundry/OW-DATA-ITEM.md` | **замечания** |

## Блокирующие замечания

### B1. `TypedObjectField.validateKey` может молча удалить неизвестный ключ — обе карточки

`OW-DATA-ACTOR.md:120` и `OW-DATA-ITEM.md:111` обещают ошибку на неизвестном ключе через `validateKey`; тест предмета №10 (`OW-DATA-ITEM.md:198`) тоже ожидает отказ. Но в декларациях Foundry v14.371 `TypedObjectField.Options.validateKey` явно документирует: возврат **ровно `false` удаляет ключ**, а не отклоняет документ (`foundry-vtt-types@1f032871`, `src/foundry/common/data/fields.d.mts:2851–2857`). Обычный предикат вида `key => allowlist.has(key)` поэтому не выполняет обещанный контракт.

Пример: `qualities: { notAQuality: null }` с таким предикатом может очиститься до пустой карты вместо ошибки; то же относится к `skills: { notASkill: { rank: 1 } }`. В валидаторе ключа нужно явно бросать `RangeError` (или использовать assertion-вариант), а тестировать отказ на фактическом пути создания/обновления. Иначе кейсы карточек «неизвестный ключ — ошибка» и «без молчаливой обрезки» не обеспечены.

### B2. `validateJoint` не обеспечивает инварианты на проверке частичных изменений — обе карточки

Карточки возлагают межполевые правила на `validateJoint`: раны, судьба и корневые ранги специализаций у актёра (`OW-DATA-ACTOR.md:123–124, 137`); ровно две склонности таланта, `erased ⊆ locations` и проверка каждого `system.rules` у предмета (`OW-DATA-ITEM.md:132, 149, 166`). Однако v14 описывает `DataModel.validate({changes})` как dry-run через `updateSource`; параметры `fields`/`joint` игнорируются при передаче `changes` (`foundry-vtt-types@1f032871`, `src/foundry/common/abstract/data.d.mts:319–346, 670–689`). Проверка только `validateJoint` полного состояния не гарантирует заявленный отказ на частичном update.

Примеры частичных изменений, которые нужно закрыть на пути update, а не только при создании полного документа: у актора с `wounds.damage = 8` обновить только `wounds.max` до `5`; у таланта с двумя склонностями обновить только `aptitudes` до `["ws"]`; у брони удалить из `locations` зону, оставшуюся в `erased`. Для точной длины массива подходит также полевая проверка `ArrayField({ min: 2, max: 2 })`; для зависимостей между полями нужно валидировать итоговое объединённое состояние в поддерживаемой границе записи. Тесты должны проходить через тот же create/update путь, который будет использовать Foundry, и проверять, что некорректный дифф не сохраняется.

### B3. Адаптер `qualities → traits` не совпадает с формами входа существующих потребителей; адаптер не подключён к `attack-flow` — предметы

`OW-DATA-ITEM.md:114, 126` задаёт единый результат `traits: { id: X ?? true }` и утверждает, что движок читает особенности из `weapon.traits`. На снимке это не общий контракт:

- `evasion.mjs:100–108` и `two-weapon.mjs:151` действительно читают вложенный `traits`;
- `quality-use.mjs:38–44` читает **плоский** `weapon.twinLinked`;
- `jams.mjs:152–160` читает плоские `weapon.reliable`/`unreliable` и `weapon.quality`;
- `quality-area.mjs:491–495` читает плоские булевы `weapon.spray`/`blast`;
- `penetration.mjs:42–50` принимает отдельное поле `p.traits`.

Воспроизведённые Node-пробы из снимка:

```text
twinLinkedModifiers({weapon:{traits:{twinLinked:true}},barrelsFiring:2})
→ {testModifiers:[]}   // плоский weapon.twinLinked=true даёт +20

effectiveJamTraits({traits:{reliable:true},quality:"common"})
→ reliable:false       // плоский reliable=true даёт reliable:true

calledShotCheck({calledShot:true,weapon:{traits:{blast:3}}})
→ {ok:true}
calledShotCheck({calledShot:true,weapon:{blast:3}})
→ {ok:true}
calledShotCheck({calledShot:true,weapon:{blast:true}})
→ RangeError
```

Последняя проба также пересекается с примером `blast: 3` в тесте карточки №11: просто перенести X в числовой `traits.blast` недостаточно для текущего потребителя. Кроме того, физическое `craftsmanship` нужно проецировать в `weapon.quality` для `effectiveJamTraits`, но такая связь в адаптере не указана.

Наконец, названный в карточке «метод модели» не имеет имени и не описано, кто его вызывает. Сейчас `OnlyWarItem.weaponView()` (`system/module/documents/item.mjs:13–25`) не возвращает ни `reload`, ни особенности, ни качество; `attack-flow.mjs:64–79` использует только `weaponView()`. Нужен явный контракт: либо отдельный именованный адаптер и конкретные потребители/проекции для каждого формата, либо согласованное изменение `weaponView()` и его потребителей. Иначе новые поля предмета не попадут в существующий поток атаки.

### B4. Обещание сохранить тесты среза противоречит новым формам данных и точным проверкам — обе карточки

`OW-DATA-ITEM.md:135` требует добавлять `quality`, `corrosion` и `erased` в броню, передаваемую через `sliceView`; `OW-DATA-ACTOR.md:165` при этом говорит, что остальные формы не меняются и тесты среза останутся зелёными. Сейчас `OnlyWarActor.sliceView()` возвращает доспех ровно с `{ ap, zones, type, layer }` (`system/module/documents/actor.mjs:49–52`), а `tests/foundry/slice-models.test.mjs:113–116` делает точный `deepEqual` этих объектов. При требуемом расширении результата ожидание уже не совпадёт. Отдельный, стабильный `sliceView` плюс отдельный armor-piece adapter избежали бы изменения среза; иначе нужно разрешить обновить сам контракт и соответствующие assertions.

Есть и точные проверки схем: `tests/foundry/slice-models.test.mjs:41–45` сравнивает полный список ключей Actor с `CHAR_KEYS`, а `:53–57` — полные списки ключей Weapon/Armour. Новые поля фазы 1 неизбежно нарушат их; это не исправить одной заменой фикстур, как разрешает `OW-DATA-ITEM.md:184`. Карточкам нужно явно разрешить обновлять ожидаемые ключи/формы и тесты контракта, сохранив прежние assertions для тех частей среза, чьи формы действительно остаются прежними.

### B5. Предложенная тестовая обвязка не умеет строить и валидировать новые модели — обе карточки

`OW-DATA-ACTOR.md:181` и `OW-DATA-ITEM.md:181` ссылаются на обвязку `tests/foundry/slice-models.test.mjs`. Сейчас там (`:11–27`) объявлены только `SchemaField`, `NumberField`, `StringField`, `BooleanField`, `ArrayField`, `HTMLField`; `TypedObjectField` и `SetField` отсутствуют, а мок `TypeDataModel` — пустой класс без поведения `validate`/`validateJoint`. Вызов `new foundry.data.fields.TypedObjectField(...)` или `new ...SetField(...)` в новой схеме завершится ошибкой конструктора; добавление пустых классов тоже не проверит удаление ключей, отбрасывание элементов и семантику частичного обновления из B1–B2.

Для тестов схем нужно расширить моки, а для валидационных обещаний — воспроизвести нужные v14 пути достаточно точно либо проверять их на настоящем Foundry. Прямой вызов статического `validateJoint` в unit-тесте не докажет, что его вызовет частичный update.

## Вне объёма (не блокирует)

- **`NumberField`, `initial` и строгий ввод.** v14 `NumberField` по умолчанию необязателен и nullable (`fields.d.mts:1891–1918`), тогда как действующий `intField` явно задаёт `required: true`, `nullable: false`, `integer: true` (`system/module/data/fields.mjs:16–17`). У `qualities` nullable явно указан и нужен; в спецификации `weight` поле помечено как required и non-null, поэтому реализация должна выставить `required: true` (не полагаться на default). `initial` как функция `(initialData) => value` поддерживается (`fields.d.mts:683–737`), так что начальная карта `skills` реализуема.
+- **`SetField`/`ArrayField` и строгий ввод.** В v14 `SetField` описан как поле, чьи недопустимые элементы могут отбрасываться (`fields.d.mts:3302–3305`); настройка `dropInvalidElements` по умолчанию `false` (`fields.d.mts:876–877`, `DataModel` — `data.d.mts:700–704`), но её можно изменить. Карточное требование «без молчаливой обрезки» достижимо при строгом пути проверки; добавьте тесты с несуществующим aptitude/зоной и зафиксируйте, что write path не включает удаление элементов. Это условная ловушка, в отличие от поведения `validateKey` в B1.
- **`HTMLField` и новый тип `ammo`.** Имеющиеся поля Actor (`biography`, `notes`) и Item (`description`) объявлены в `system.json`; это соответствует правилу `.agents/FOUNDRY_V14_PITFALLS.md:48`. Карточка добавляет `ammo.description`, но `system.json` сейчас не содержит типа Item `ammo` (`system/system.json:55–81`). При регистрации новой модели нужно добавить тип и `htmlFields: ["description"]`; `tests/manifest.test.mjs:32–50` проверяет согласованность типов и HTMLField. Отсутствие этого шага в карточке — полезное уточнение реализации.
- **`catalogId: null`.** Это корректно означает обычные боеприпасы по кейсу №14, но `ammoById(null)` бросает `RangeError` (`system/module/data/ammo-special.mjs:95–99`). Адаптер должен обходить каталог для `null`, а не передавать это значение напрямую.
- **Старый мир.** D-147 (`.agents/DECISIONS.md:7–14`) прямо исключает совместимость тестовых миров и требует пересоздать мир; `migrate.mjs:7–13` лишь записывает текущую версию. Это соответствует принятому объёму, миграция не требуется. Однако из кода нельзя заключить, что при открытии любого старого мира обязательно появятся ошибки: основные пути среза (`skills.dodge/parry.rank`, поля оружия/брони) сохранены, а новые поля имеют начальные значения. Фактическое сообщение Foundry не проверялось на старом мире; документировать нужно отсутствие гарантии совместимости, а не обещать конкретную ошибку.
- **Стыки, которые совпадают.** Имена и формы расчётов актёра совпадают с существующими экспортами: `characteristicTotal`, `unnaturalBonus`, `skillTestTarget(...).target`, `canTestSkill(SKILLS[id], rank)`, `getSkillRank(skills, id, speciality)` (ключ именно `specialities`), `fatigueModifier`, `isCriticallyWounded`, `movementBase`/`movementRates`, `availableFate`, цены улучшений и `countMatchingAptitudes`. `SetField` у склонностей в рантайме даёт `Set`, принимаемый `countMatchingAptitudes` как iterable. `reloadHalf({ weapon })` принимает `weapon.reload` как `"-"`, `"half"`, `"full"` или число N и возвращает `{ halfActions, type, grant }`; преобразование `none → "-"`, `multiFull → count` совпадает при передаче именно в `weapon.reload`. `talentCost(n, tier)`, `AMMO_CATALOG` и `zoneArmour({ zone, pieces }).zoneAP0` существуют. Armor-piece нужно передать с `quality`, `corrosion`-записью и iterable `erased`; `zoneArmour` принимает `ap` числом или картой по зонам, причём ключи карты должны совпасть с `zones`. Замечания Q-261 о форме псевдодоспеха и слоях здесь не дублируются.

## Проверки

В снимке повторно выполнены:

- `npm ci --silent` — успешно;
- `npm run -s check` — успешно; оставшиеся предупреждения — отсутствующий `keywords` у двух карточек фазы 1 и карточки среза;
- `npm test` — **1263/1263**, 0 падений, пропусков и todo.

Отдельно выполнены Node-пробы trait-адаптера, приведённые в B3. Foundry UI и открытие реального старого мира не запускались. Код, тесты, карточки и решения не изменялись; этот файл — единственный результат Q-262.

## Ответ аналитика

Все пять блокирующих замечаний приняты, карточки исправлены (повторное ревью — Q-265):
- **B1** — `validateKey` бросает `RangeError` (оба поля `TypedObjectField`); кейсы ACTOR 29, ITEM 29; пункт ручной проверки в Foundry.
- **B2** — инварианты вынесены в чистые `assertActorSystem`/`assertItemSystem` (`system/module/data/model-checks.mjs`): вызываются в `validateJoint` (создание) и в `_preUpdate` на слиянии `_source.system` с `changes.system` (обновление); у склонностей таланта также `ArrayField({min: 2, max: 2})`. Кейсы ACTOR 27–28, ITEM 27–28.
- **B3** — именованный `OnlyWarItem#weaponProfile()` (`reload`, `quality`, `traits`); `weaponView()` и `attack-flow` в фазе 1 не меняются; проекции под разные формы потребителей — B-066 (карточка атаки фазы 4). Реестр `weaponQualities` учитывает плоские и вложенные чтения.
- **B4** — явный перечень допустимых изменений ожиданий в тестах среза (списки ключей схем и форма доспеха в `sliceView`); `armourPieces()` — единый источник доспехов.
- **B5** — расширение обвязки (`TypedObjectField` с вызовом `validateKey`, `SetField`, `ArrayField` min/max, помощник `validateSystem`) и ручной чек-лист Foundry (`OW-DATA-ACTOR` п. 8, `OW-DATA-ITEM` п. 8).
- Вне объёма — тоже в карточки: `weight` `required: true`; без `dropInvalidElements`; регистрация `gear`/`ammo`/`talent`/`trait` в `system.json` с `htmlFields`; обход `ammoById(null)`; совместимость старого мира не обещается.
