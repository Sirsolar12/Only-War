# Архитектура системы `only-war`

## 1. Расположение и подключение

- Код системы лежит в `system/` в корне репозитория. Хранилища, PDF и `tools/` в Foundry **не попадают**.
- Для разработки: `ln -s "$(pwd)/system" "<FoundryData>/Data/systems/only-war"`. Имя папки обязано совпадать с `id` в `system.json`.
- Релиз: zip содержимого `system/` без `packs/_source`, но со скомпилированными `packs/<name>/`. Собирается скриптом или в GitHub Actions.

## 2. Дерево файлов (целевое)

```
system/
├── system.json
├── only-war.mjs                      # точка входа (esmodules)
├── module/
│   ├── config.mjs                    # export const OW = {...}; только константы, без логики
│   │                                 # (умения и особенности оружия — словари здесь; описания — в журналах-компендиумах)
│   ├── settings.mjs                  # registerSettings(): хоумрулы, версия миграций
│   ├── data/
│   │   ├── _module.mjs               # реэкспорт всех моделей
│   │   ├── fields.mjs                # фабрики полей: characteristicField(), resourceField(), ...
│   │   ├── actor/
│   │   │   ├── base-actor.mjs        # общее: характеристики, раны, броня, движение
│   │   │   ├── character.mjs         # + опыт, склонности, судьба, безумие, порча, полк, специальность
│   │   │   ├── npc.mjs               # + tier (troops/elite/master), упрощённые умения
│   │   │   ├── comrade.mjs           # состояние healthy/wounded/dead, владелец, контакт
│   │   │   ├── vehicle.mjs           # броня лоб/борт/корма, целостность, экипаж, скорость
│   │   │   └── squad.mjs             # (опц.) отделение: ссылки на персонажей/товарищей
│   │   └── item/
│   │       ├── base-item.mjs         # description, source (книга/страница/путь заметки)
│   │       ├── physical.mjs          # mixin: weight, availability, craftsmanship, quantity, equipped
│   │       ├── weapon.mjs, armour.mjs, force-field.mjs, gear.mjs, ammo.mjs,
│   │       ├── weapon-upgrade.mjs, cybernetic.mjs, drug.mjs?
│   │       ├── talent.mjs, trait.mjs, psychic-power.mjs, order.mjs,
│   │       ├── regiment.mjs, specialty.mjs,
│   │       └── mental-trauma.mjs, malignancy.mjs, mutation.mjs
│   ├── documents/
│   │   ├── actor.mjs                 # OnlyWarActor: rollCharacteristic, rollSkill, applyDamage, getRollData
│   │   ├── item.mjs                  # OnlyWarItem: use(), rollAttack(), rollDamage()
│   │   ├── active-effect.mjs         # (если нужна логика сверх core)
│   │   ├── chat-message.mjs          # кнопки на карточках (урон, уклонение, применить урон)
│   │   └── combat.mjs                # (опц.) инициатива 1к10+БЛ, подсказки
│   ├── dice/
│   │   ├── d100-test.mjs             # OnlyWarTest: target, roll, success, dos/dof, isDouble
│   │   ├── degrees.mjs               # чистые функции ступеней
│   │   ├── hit-location.mjs          # reverseDigits(), locationFromRoll()
│   │   ├── damage-roll.mjs           # DamageRoll extends Roll: righteous fury, замена кости на DoS
│   │   └── tables.mjs                # константы таблиц (сложность, зоны, стоимость опыта)
│   ├── automation/
│   │   ├── pipeline.mjs              # конвейер действия: prepare→validate→collect→dialog→roll→evaluate→consequences→card→followUps
│   │   ├── context.mjs               # сериализуемый контекст действия (флаги сообщения)
│   │   ├── modifiers.mjs             # сбор модификаторов из всех источников
│   │   ├── predicate.mjs             # декларативные условия для system.rules
│   │   ├── rules/                    # типы правил предметов: modifier, situational, damage, grantQuality, reroll, …
│   │   ├── actions/                  # боевые и прочие действия (Таблица 8-1): standard-attack.mjs, semi-auto.mjs, aim.mjs, …
│   │   ├── qualities/                # 39 особенностей оружия: tearing.mjs, proven.mjs, blast.mjs, …
│   │   ├── handlers/                 # именованные обработчики талантов/особенностей/психосил
│   │   ├── combat/                   # реакции, трекер (начало/конец хода), тики состояний
│   │   ├── targeting.mjs             # дистанции, вовлечённость, численное превосходство, высота (по токенам)
│   │   ├── damage.mjs                # применение урона, криты, товарищи, техника
│   │   ├── undo.mjs                  # снимки «до/после», отмена
│   │   └── socket.mjs                # запросы к активному ГМу
│   ├── applications/
│   │   ├── sheets/
│   │   │   ├── base-actor-sheet.mjs  # HandlebarsApplicationMixin(ActorSheetV2) + общие actions
│   │   │   ├── character-sheet.mjs, npc-sheet.mjs, comrade-sheet.mjs, vehicle-sheet.mjs
│   │   │   └── item-sheet.mjs        # один класс, PARTS зависят от типа
│   │   ├── dialogs/
│   │   │   ├── test-dialog.mjs       # выбор сложности (Таблица 1-3), модификаторов, messageMode
│   │   │   ├── attack-dialog.mjs     # режим огня, дистанция, прицеливание, укрытие
│   │   │   └── advancement-dialog.mjs# покупка улучшений за ОО с учётом склонностей
│   │   ├── chat/                     # рендер-функции карточек и обработчики кнопок
│   │   ├── hud/combat-hud.mjs        # боевая панель для контролируемого токена
│   │   └── wizard/character-wizard.mjs # мастер создания персонажа
│   ├── helpers/
│   │   ├── handlebars.mjs            # registerHandlebarsHelpers()
│   │   └── utils.mjs
│   └── migrations/
│       ├── migrate.mjs               # runMigrations(): сравнивает настройку systemMigrationVersion
│       └── 0.2.0.mjs ...
├── templates/{actor,item,chat,dialog,partials}/*.hbs
├── styles/only-war.css
├── lang/{ru,en}.json
├── assets/{icons,ui}/ + CREDITS.md
└── packs/_source/<pack>/*.yml
```

Не нужно создавать всё сразу: каждый файл появляется в своей фазе (см. `ROADMAP.md`).

## 3. Слои и зависимости

```
config.mjs  ←  data/*  ←  documents/*  ←  automation/*  ←  applications/*
                 ↑            ↑               ↑
               dice/* (чистые функции, зависят только от config)
```

| Слой | Отвечает за | Запрещено |
|---|---|---|
| `config` | Константы правил и словари ключей локализации | Импортировать что-либо кроме других констант |
| `data` | Схема, валидация, `prepareBaseData`/`prepareDerivedData`, `migrateData` | Обращаться к `game`, UI, создавать документы |
| `dice` | Броски, ступени, зоны, формулы урона | Писать в БД. Допускается только `Roll` и чистая математика |
| `documents` | Действия над документами: тест, атака, урон, покупка улучшений | Генерировать разметку (кроме вызова шаблона карточки) |
| `automation` | Конвейер действий, модификаторы, правила предметов, особенности оружия, состояния, трекер, урон, отмена | Генерировать HTML вне шаблонов карточек; выполнять код из данных |
| `applications` | Листы, диалоги, карточки чата, боевая панель, мастер создания, обработка кликов | Считать механику. Им можно только вызывать документы и конвейер |
| `helpers` | Хелперы Handlebars, утилиты форматирования | Хранить состояние |

## 4. Точка входа `only-war.mjs` (каркас)

```js
import { OW } from "./module/config.mjs";
import * as models from "./module/data/_module.mjs";
import { OnlyWarActor, OnlyWarItem, OnlyWarChatMessage } from "./module/documents/_module.mjs";
import * as sheets from "./module/applications/sheets/_module.mjs";
import { registerSettings } from "./module/settings.mjs";
import { registerHandlebarsHelpers } from "./module/helpers/handlebars.mjs";
import { runMigrations } from "./module/migrations/migrate.mjs";

Hooks.once("init", async () => {
  CONFIG.OW = OW;
  globalThis.onlyWar = { config: OW, models };          // API для макросов

  CONFIG.Actor.documentClass = OnlyWarActor;
  CONFIG.Item.documentClass = OnlyWarItem;
  CONFIG.ChatMessage.documentClass = OnlyWarChatMessage;

  Object.assign(CONFIG.Actor.dataModels, {
    character: models.CharacterData,
    npc: models.NpcData,
    comrade: models.ComradeData,
    vehicle: models.VehicleData
  });
  Object.assign(CONFIG.Item.dataModels, {
    weapon: models.WeaponData, armour: models.ArmourData, gear: models.GearData,
    talent: models.TalentData, trait: models.TraitData,
    psychicPower: models.PsychicPowerData, order: models.OrderData
    // ... остальные типы из system.json → documentTypes.Item
  });

  CONFIG.Combat.initiative = { formula: "1d10 + @characteristics.ag.bonus", decimals: 0 };

  const { DocumentSheetConfig } = foundry.applications.apps;
  DocumentSheetConfig.registerSheet(Actor, "only-war", sheets.CharacterSheet, {
    types: ["character"], makeDefault: true, label: "OW.Sheet.Character"
  });
  // ... npc, comrade, vehicle, item

  registerSettings();
  registerHandlebarsHelpers();
  await foundry.applications.handlebars.loadTemplates([
    "systems/only-war/templates/partials/characteristic.hbs"
  ]);
});

Hooks.once("ready", async () => {
  if (game.user.isActiveGM) await runMigrations();
});
```

## 5. Карточки чата и взаимодействие

- Тест создаёт `ChatMessage` с данными в `flags["only-war"]`: `{ type: "test"|"attack"|"damage", actorUuid, itemUuid, target, roll, dos, dof, hitLocation, isDouble }`.
- Кнопки на карточке («Бросить урон», «Уклониться/Парировать», «Применить урон к цели») обрабатываются в `renderChatMessageHTML` через `data-action`. Документ меняет его владелец или ГМ. Если у пользователя нет прав, запрос уходит через сокет `system.only-war` активному ГМу.
- Применение урона описано в `RULES_REFERENCE.md`: урон − (ОБ зоны − ББ, не ниже 0) − БВ (с учётом сверхъестественной Выносливости), минимум 0. Праведный гнев обрабатывается отдельно.

## 6. Настройки мира

Настройки автоматизации перечислены в `AUTOMATION.md` §10. Дополнительно:

| Ключ | Тип | По умолчанию | Смысл |
|---|---|---|---|
| `righteousFuryScope` | `all` / `pcAndNamed` | `all` | Кому доступен праведный гнев (опция из «08 Бой/07 Атака») |
| `systemMigrationVersion` | string (скрытая) | `""` | Версия последней миграции |

## 7. Стили

- Все селекторы начинаются с `.only-war` и лежат в слое `@layer system`.
- Не переопределяй глобальные классы Foundry вне своего корня.
- Тёмная и светлая темы задаются через CSS-переменные Foundry (`--color-text-primary` и т. п.). Свои переменные: `--ow-*`.
- Стилистика: «милитари-грязь Имперской Гвардии», но читаемость важнее декора.
