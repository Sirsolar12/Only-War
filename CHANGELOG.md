# Changelog — Only War (Foundry VTT v14)

Все значимые изменения игровой системы **Only War** (*Warhammer 40,000 Roleplay*) для **Foundry Virtual Tabletop v14** документированы в настоящем файле.

## [1.0.1] — 2026-11-30
- **Полное 100% покрытие всех 225/225 талантов (`TALENT_REGISTRY` + реальные ветки исполнения, `0` fallback-заглушек):**
  - В `CreatureActorData.prepareDerivedData()` подключены пассивные расчёты характеристик листа (`sound-constitution`, `armour-monger`, `h-the-flesh-is-weak`, `combat-sense`, `h-vigilant-sentry`, `h-tireless`, `preternatural-speed`, `sprint`, `b-mental-rage`, `sh-desperate-strength`).
  - В `OnlyWarActor.getSkillTarget()`, `rollSkillTest()`, `performFirstAid()` и `spendFate()` подключены модификаторы всех прикладных, технических, социальных и медицинских талантов (`infused-knowledge`, `hotshot-pilot`, `polyglot`, `master-chirurgeon`, `master-enginseer`, `sh-field-enginseer`, `catfall`, `h-grav-chute-trooper`, `h-push-the-limit`, `h-daredevil`, `h-skilled-rider`, `b-psy-healing`, `h-field-dressing`, `h-hard-as-nails`, `hardy` и др.).
  - В `rolls.mjs` и `chat.mjs` подключены оставшиеся оружейные, защитные, псионические и триггерные таланты (`weapons-master` `-10`, `deadeye-sniper`, `sure-strike`, `storm-of-iron`, `h-chain-weapon-expertise`, `h-solid-projectile-mastery`, `h-holy-promethium`, `h-righteous-blow`, `h-deadshot-professional`, `b-fire-proof`, `deflect-shot`, `iron-faith`, `sh-penitent-zeal`, `b-psy-focus-discipline`, `warp-conduit`, `unshakeable-faith` и все **41** активных триггеров в `triggerTalentAction`).
  - Добавлен строгий автотест `tests/all-225-talents.test.mjs`.

## [1.0.0] — 2026-11-30 (Gold Release)
- **Фирменный пакет Grimdark SVG-иконок (`assets/icons/*.svg`):** 24 авторские векторные пиктограммы Имперской Гвардии и Муниторума назначены всем **1 438** документам компендиумов и дефолтным классам `OnlyWarActor` / `OnlyWarItem`.
- **Пресеты `Active Effects V2` в компендиумах:** обогащение приказов, талантов и бионики встроенными эффектами `system.changes`.
- **Интеграция с панелью макросов (`hotbarDrop`):** перетаскивание оружия, умений, психосил, приказов и расходников на слоты `1–0` автоматически создаёт умный макрос вызова.
- **Живой поиск на бланках (`[data-ow-sheet-search]`):** мгновенная фильтрация умений, талантов, приказов, психосил и инвентаря прямо на листах `ApplicationV2`.
- **Интерактивный Атлас Фронта Спинвард (`module/helpers/spinward-atlas.mjs` + `rules-reference`):** готовые планетарные пресеты *Культа*, *Авитохола*, *Энкиду*, *Кальфа*, *Северова Домината*, *Вааагх! Гримтуфа* и *Детей Шипов*.
- **Релизная документация:** `CHANGELOG.md`, `LICENSE.txt`, обновлённое руководство игрока и мастера в `rules-reference` и релизный бандл `dist/system.zip`.

## [0.11.0] — 2026-11-30
- **5 нативных Тактических HUD:** `CombatCockpitHud` (Пехота / Псайкана / Кокпит Танка и Самолёта), цветная линейка `OnlyWarTokenRuler` (ЧД / ПД / Натиск / Бег / Скорости техники), `SquadHudApp`, расширения `Token HUD` / `Combat Tracker HUD` и PIXI-ауры Сплочённости (10 м) и Командования/Вокса.
- **Пульт Мастера, Режиссёр Поля Боя и Ширма ГМа (`F10`):** `GmCommandConsoleApp` (сводка отделения, тайные броски, карточки `Request Roll`, артналёты по сносу `Scatter`) и `GmScreenApp`.
- **Авторская Мастерская ГМа (GM Content Studio):** импортёр текстовых статблоков d100 (`StatblockImporterApp`), конструктор Врагов/Орд/Немезид/Асов (`AdversaryWorkshopApp`), кузница оружия и Реликвий (`ArmouryRelicForgeApp`), визуальный редактор `ActiveEffect V2` (`EffectBuilderApp`) и умный браузер всех 1 438 документов с генерацией `RollTable` (`CompendiumBrowserApp`).
- **Картографический Штаб «Tactica Imperialis» (`TacticaCartographyApp`):** 3 масштаба карт (секторные фронты с контролем %, оперативный расчёт маршей/налётов и `Hololith Mode`, Инженерная кисть с `Scene Regions` и процедурный генератор поля боя по 7 биомам).

## [0.10.0] — 2026-11-30
- **Каптерка Муниторума, Полевой Лагерь и Лазарет (`MunitorumCampApp`):** Таблицы 6-4/6-5/6-6, бартер, курьёзы снабжения, медали, пополнение павших Товарищей, окопные азартные игры, марши, караулы, полевая кухня рэтлингов, хирургия, имплантация бионики, крафт спецпатронов и социальный трекер переговоров/допроса.
- **Штаб Операций (`OperationArchitectApp`) и Вокс-терминал Верховного Командования (`HighCommandVoxApp`):** генератор Боевого Приказа, репутация у 5 офицеров Штаба, вокс-депеши с радиопомехами, запрос арт-/авиаподдержки и автоподсчёт наград послебоевого рапорта.

## [0.9.0] — 2026-11-30
- **Бронетехника, Десант, Авиация и Орды (`vehicle-combat.mjs`):** геометрия брони `Лоб/Борт/Корма`, секторы огня, скорости, таран, наезд (Табл. 8-23), шагоходы, затопление катеров, десант БТР, кавалерия, догфайты, построения и Массовые сражения.
- **Двойной контур Разрушаемых Укрытий и Внешняя Среда (`cover-environment.mjs`, `region-behaviors.mjs`):** геометрический луч и стачивание ОБ укрытий, свет/тьма/дым/погода, гравитация, опасные атмосферы, Зона Морталис и `RegionBehaviorType` (мины с паузой движения v14, пламя, газ, укрытия).

## [0.8.0] — 2026-11-30
- **100% Автоматизация 225 Талантов (`TalentAutomationEngine`), 83 Черт (`TraitAutomationEngine`), 166 Приказов (`OrderAutomationEngine`), 384 предметов Арсенала (`InventoryAutomationEngine`) и 59 Психосил (`PsykanaAutomationEngine`).**

## [0.7.0] — 2026-11-30
- **Боевая автоматизация пехоты:** встречные/продолжительные тесты, помощь, автозамер дистанции и Размера, все 17+ триггерных качеств оружия, снос, реакции Уклонения/Парирования против очередей, две руки, захват, дуэли, авто-криты, 5 трат Судьбы, тики боя и пороги Страха/Безумия/Порчи.

## [0.1.0 – 0.6.0] — 2026-11-29
- Архитектура Foundry VTT v14 (`TypeDataModel`, `ApplicationV2`, `Scene Regions`, 100% паритет `ru`/`en`), компендиумы Базовой книги правил и всех трёх дополнений (*Молот Императора*, *Щит Человечества*, *Братья по оружию* / *Аэронавтика Империалис* — 12 паков, 1 438 документов) и мастера создания Полка, Персонажа и Опыта.
