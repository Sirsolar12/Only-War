# Глоссарий: RU ↔ EN ↔ id в коде

Источник русских терминов — перевод книги в `Only War — Книга правил/`. Интерфейс использует колонку **RU**, код — колонку **id**. Ключи локализации строятся от id: `OW.Characteristic.ws.label`, `OW.Characteristic.ws.abbr` и т. д.

> Если термина здесь нет, добавь его **до** использования в коде. Не переводи термины «по-своему»: игроки знают их по книге.

## Характеристики (`OW.characteristics`)

| RU | Сокр. RU (статблоки) | EN | id |
|---|---|---|---|
| Ближний бой | ББ | Weapon Skill (WS) | `ws` |
| Дальний бой | ДБ | Ballistic Skill (BS) | `bs` |
| Сила | Сил (С) | Strength (S) | `s` |
| Выносливость | Вын (В) | Toughness (T) | `t` |
| Ловкость | Лов (Лв) | Agility (Ag) | `ag` |
| Интеллект | Инт | Intelligence (Int) | `int` |
| Восприятие | Вос | Perception (Per) | `per` |
| Сила Воли | СВ | Willpower (WP) | `wp` |
| Товарищество | Тов | Fellowship (Fel) | `fel` |

- **Бонус характеристики** (Characteristic Bonus) — `bonus`, число полных десятков. В тексте пишется как «буква + Б»: **БС** (бонус Силы), **БВ** (бонус Выносливости), **БСВ** (бонус Силы Воли), **БЛ** (бонус Ловкости).
- **Сверхъестественная характеристика (+N)** (Unnatural Characteristic) — `unnatural`, прибавляется к бонусу. В статблоке записывается как `52 (7)`: значение 52, итоговый бонус 7.
- ⚠️ **«ББ» — омоним.** В статблоках это Ближний бой, в профиле оружия — **Бронебойность** (Penetration, `penetration`). При разборе таблиц оружия «ББ» означает пробивание.

## Умения (`OW.skills`)

Звёздочка `*` означает специализированное умение (Specialist skill) с подвидами, например «Обыденное знание (Имперская Гвардия)». Характеристика и склонности взяты из Таблицы 3-17.

| RU | EN | id | Хар. | Склонности |
|---|---|---|---|---|
| Акробатика | Acrobatics | `acrobatics` | Лов | Ловкость, Универсальная |
| Атлетика | Athletics | `athletics` | Сил | Сила, Универсальная |
| Бдительность | Awareness | `awareness` | Вос | Восприятие, Полевые навыки |
| Безопасность | Security | `security` | Инт | Интеллект, Техника |
| Выживание | Survival | `survival` | Вос | Восприятие, Полевые навыки |
| Допрос | Interrogation | `interrogation` | СВ | Сила Воли, Общение |
| Запретное знание* | Forbidden Lore | `forbiddenLore` | Инт | Интеллект, Знания |
| Запугивание | Intimidate | `intimidate` | Сил | Сила, Общение |
| Командование | Command | `command` | Тов | Товарищество, Лидерство |
| Ловкость рук | Sleight of Hand | `sleightOfHand` | Лов | Ловкость, Знания |
| Логика | Logic | `logic` | Инт | Интеллект, Знания |
| Медика | Medicae | `medicae` | Инт | Интеллект, Полевые навыки |
| Навигация* | Navigate | `navigate` | Инт | Интеллект, Полевые навыки |
| Обаяние | Charm | `charm` | Тов | Товарищество, Общение |
| Обман | Deceive | `deceive` | Тов | Товарищество, Общение |
| Обыденное знание* | Common Lore | `commonLore` | Инт | Интеллект, Знания |
| Парирование | Parry | `parry` | ББ | Ближний бой, Защита |
| Проницательность | Scrutiny | `scrutiny` | Вос | Восприятие, Универсальная |
| Психическое чутьё | Psyniscience | `psyniscience` | Вос | Восприятие, Псайкерство |
| Ремесло* | Trade | `trade` | Инт | Интеллект, Универсальная |
| Сбор информации | Inquiry | `inquiry` | Тов | Товарищество, Общение |
| Скрытность | Stealth | `stealth` | Лов | Ловкость, Полевые навыки |
| Технология | Tech-Use | `techUse` | Инт | Интеллект, Техника |
| Торговля | Commerce | `commerce` | Инт | Интеллект, Знания |
| Уклонение | Dodge | `dodge` | Лов | Ловкость, Защита |
| Управление* | Operate | `operate` | Лов (см. примечание) | Ловкость, Полевые навыки |
| Учёное знание* | Scholastic Lore | `scholasticLore` | Инт | Интеллект, Знания |
| Язык* | Linguistics | `linguistics` | Инт | Интеллект, Универсальная |

Примечание: заголовок заметки «Управление» в хранилище указывает Интеллект, а Таблица 3-17 даёт склонность Ловкость. Характеристика по умолчанию — **Ловкость** (в оригинале Operate (Ag)), но в листе её можно выбрать (`characteristic` хранится у каждого умения). Решение записано в `DECISIONS.md`.

**Ранги умений** (`rank`, Таблица 4-1):

| rank | RU | EN | Модификатор |
|---|---|---|---|
| 0 | Не обучен | Untrained | −20 |
| 1 | Обученный | Known | +0 |
| 2 | Тренированный | Trained | +10 |
| 3 | Опытный | Experienced | +20 |
| 4 | Ветеран | Veteran | +30 |

## Склонности (`OW.aptitudes`)

| RU | EN | id |
|---|---|---|
| Универсальная (Общая) | General | `general` |
| Ближний бой | Weapon Skill | `ws` |
| Дальний бой | Ballistic Skill | `bs` |
| Сила | Strength | `s` |
| Выносливость | Toughness | `t` |
| Ловкость | Agility | `ag` |
| Интеллект | Intelligence | `int` |
| Восприятие | Perception | `per` |
| Сила Воли | Willpower | `wp` |
| Товарищество | Fellowship | `fel` |
| Защита | Defence | `defence` |
| Знания | Knowledge | `knowledge` |
| Искусность | Finesse | `finesse` |
| Лидерство | Leadership | `leadership` |
| Нападение | Offence | `offence` |
| Общение | Social | `social` |
| Полевые навыки | Fieldcraft | `fieldcraft` |
| Псайкерство | Psyker | `psyker` |
| Техника | Tech | `tech` |

## Персонаж и ресурсы

| RU | EN | id |
|---|---|---|
| Раны (количество ран) | Wounds | `wounds.max` / `wounds.value` |
| Критический урон | Critical Damage | `wounds.critical` |
| Усталость | Fatigue | `fatigue.value` (порог = БВ; при усталости > БВ персонаж теряет сознание — «08 Бой/13 Усталость») |
| Очки судьбы | Fate Points | `fate.max` / `fate.value` |
| Очки опыта (ОО) | Experience Points (XP) | `experience.total` / `experience.spent` |
| Безумие (очки безумия) | Insanity Points | `insanity` |
| Порча (очки порчи) | Corruption Points | `corruption` |
| Психические травмы | Mental Traumas | Item `trait`/`condition` |
| Осквернения | Malignancies | Item `malignancy` |
| Мутации | Mutations | Item `mutation` |
| Инициатива | Initiative | формула `1d10 + @characteristics.ag.bonus` |
| Скорость (половинное/полное/рывок/бег) | Movement (Half/Full/Charge/Run) | `movement.half/full/charge/run` |
| Пси-рейтинг (ПР) | Psy Rating (PR) | `psy.rating` |
| Полк | Regiment | Item `regiment` |
| Родной мир / происхождение | Homeworld / Origin | часть `regiment` |
| Специальность | Speciality | Item `specialty` |
| Гвардеец / Приписанный специалист | Guardsman / Support Specialist | `specialty.system.kind` |
| Таланты | Talents | Item `talent` |
| Особенности | Traits | Item `trait` |
| Склонности | Aptitudes | `aptitudes: SetField` |
| Уровень (талантов) | Tier | `talent.system.tier` |
| Предпосылки / требования | Prerequisites | `prerequisites` |

## Товарищи и отделение

| RU | EN | id |
|---|---|---|
| Товарищ | Comrade | Actor `comrade` |
| Отделение | Squad | Actor `squad` (опционально) |
| Контакт (товарищ в контакте) | Cohesion / in contact | `comrade.system.inContact` |
| Приказ (обычный/специальный) | Order (Standard / Specialist) | Item `order` |
| Состояние товарища: здоров / ранен / мёртв | Unharmed / Wounded / Dead | `comrade.system.state: "healthy" \| "wounded" \| "dead"` |

## Бой

| RU | EN | id |
|---|---|---|
| Ступени успеха / провала | Degrees of Success / Failure | `dos` / `dof` |
| Зона попадания | Hit Location | `hitLocation`: `head`, `rightArm`, `leftArm`, `body`, `rightLeg`, `leftLeg` |
| Очки брони (ОБ) | Armour Points (AP) | `armour.<location>` |
| Бронебойность (ББ) | Penetration (Pen) | `penetration` |
| Урон: Энергетический (Э) / Взрывной (В) / Ударный (У) / Резаный (Р) | Energy (E) / Explosive (X) / Impact (I) / Rending (R) | `damageType`: `energy`, `explosive`, `impact`, `rending` |
| Праведный гнев | Righteous Fury | `righteousFury` |
| Режим огня (РО): одиночный / короткая очередь / длинная очередь | Rate of Fire: Single / Semi-auto / Full-auto | `rof.single` / `rof.semi` / `rof.full` |
| Магазин (Маг) | Clip | `clip.value` / `clip.max` |
| Перезарядка (Пер) | Reload (Rld) | `reload` (`free`, `half`, `full`, `2full`, …) |
| Дистанция (Дист) | Range | `range` |
| Класс оружия: ближнего боя / метательное / пистолет / основное / тяжёлое / станковое | Melee / Thrown / Pistol / Basic / Heavy / Vehicle (mounted) | `class`: `melee`, `thrown`, `pistol`, `basic`, `heavy`, `vehicle` |
| Особенности оружия | Weapon Qualities | `qualities` (список `{id, value}`) |
| Действия: полное / частичное / свободное / реакция | Full / Half / Free / Reaction | `actionType`: `full`, `half`, `free`, `reaction` |
| Дубль (одинаковые цифры на к100) | Doubles | `isDouble` |
| Подавление огнём | Suppressing Fire | `suppressingFire` |
| Боевые условия | Combat Circumstances | — |
| Укрытие | Cover | `cover` |
| Состояния (оглушён, сбит с ног, горит…) | Conditions / Status Effects | `CONFIG.statusEffects` с id `stunned`, `prone`, `onFire`, … |

## Снаряжение и логистика

| RU | EN | id |
|---|---|---|
| Уровень снабжения | Logistics Rating | `regiment.system.logistics` |
| Доступность | Availability | `availability`: `ubiquitous` (Повсеместный), `abundant` (Изобильный), `plentiful` (Распространённый), `common` (Обычный), `average` (Средний), `scarce` (Скудный), `rare` (Редкий), `veryRare` (Очень редкий), `extremelyRare` (Чрезвычайно редкий), `nearUnique` (Почти уникальный), `unique` (Уникальный) — Таблица 6-2 |
| Качество снаряжения: плохое / обычное / хорошее / лучшее | Craftsmanship: Poor / Common / Good / Best | `craftsmanship`: `poor`, `common`, `good`, `best` |
| Стандартный полковой набор | Standard Regimental Kit | `regiment.system.kit` |
| Улучшения оружия | Weapon Upgrades | Item `weaponUpgrade` |
| Боеприпасы | Ammunition | Item `ammo` |
| Защитное поле | Force Field | Item `forceField` |
| Кибернетика / аугментика | Cybernetics | Item `cybernetic` |
| Вес | Weight | `weight` (кг) |

## Психосилы

| RU | EN | id |
|---|---|---|
| Психосила | Psychic Power | Item `psychicPower` |
| Дисциплина: Биомантия, Пиромантия, Прорицание, Телекинез, Телепатия | Biomancy, Pyromancy, Divination, Telekinesis, Telepathy | `discipline`: `biomancy`, `pyromancy`, `divination`, `telekinesis`, `telepathy` |
| Психический разряд (психосила-атака) | Psychic Bolt / Barrage / Storm / Blast | `attackType`: `bolt`, `barrage`, `storm`, `blast` |
| Уровень мощи: ограниченный / обычный / усиленный | Fettered / Unfettered / Push | `powerLevel`: `fettered`, `unfettered`, `push` |
| Природа псайкера: связанный / несвязанный / демонический | Bound / Unbound / Daemonic | `psy.nature` |
| Тест сотворения психосилы | Focus Power Test | `focusPower` |
| Поддержание | Sustain | `sustain` |
| Варп-феномены / Варп-прорывы | Psychic Phenomena / Perils of the Warp | RollTable `phenomena` / `perils` |

## Техника

| RU | EN | id |
|---|---|---|
| Боевая техника | Vehicle | Actor `vehicle` |
| Тип техники (колёсная, гусеничная, шагоход…) | Vehicle Type | `vehicle.system.type` |
| Зоны брони: лоб / борт / корма | Front / Side / Rear | `armour.front/side/rear` |
| Структурная целостность | Structural Integrity | `integrity.value/max` |
| Маневренность | Manoeuvrability | `manoeuvrability` |
| Экипаж / пассажиры | Crew / Carrying capacity | `crew`, `passengers` |
| Особенности техники | Vehicle Traits | `vehicleTraits` |
| Ходовая часть / башня / корпус / орудие | Motive Systems / Turret / Hull / Weapon | зоны попадания техники |

## Мастер / NPC

| RU | EN | id |
|---|---|---|
| Рядовой (NPC) | Troops | `npc.system.tier: "troops"` |
| Элита | Elite | `"elite"` |
| Мастер (если встречается) | Master | `"master"` |
| Орда | Horde | `npc.system.horde` (если правило есть в дополнениях) |
| Рейтинг страха | Fear Rating | `fear` |
| Размер | Size | `size` (Таблица 5-6) |
