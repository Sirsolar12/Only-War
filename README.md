# Only War

Система **Only War** (Warhammer 40,000 RPG, FFG) для [Foundry Virtual Tabletop](https://foundryvtt.com) **v14**.
Русский язык — основной, английский — вторым.

Сделано по современному API: TypeDataModels + ApplicationV2, без `template.json`, без Application V1 и без jQuery.
Архитектура данных и ссылки на таблицы правил — в [`docs/data-architecture.md`](docs/data-architecture.md);
правила для работающих с репозиторием ИИ-агентов — в [`AGENTS.md`](AGENTS.md).

## Статус (MVP: данные → лист → механики → контент)

- [x] Каркас системы (TypeDataModels, ApplicationV2-листы, ru/en-локализация)
- [x] Модели данных: 9 характеристик, склонности, раны/усталость/судьба/безумие/порча/опыт
- [x] Умения (28, табл. 3-17), таланты, особенности, оружие, доспехи, снаряжение
- [x] Броски: тест характеристики и тест умения (к100, ступени успеха) в чат
- [x] Контент гл. II–III: 8 родных миров, командиры, 8 типов полка, 14 доктрин, 12 специальностей, таблицы имён/характеров
- [x] Мастеры создания: пошаговый полк (12 очков, ≤3 доктрин) и персонаж (характеристики → специальность → раны/судьба → личность)
- [ ] Механики боя: атаки, зоны попадания, урон/критические таблицы (гл. VIII)
- [ ] Компендиумы (`packs/_source` → LevelDB через `@foundryvtt/foundryvtt-cli`)
- [ ] Счётчики эффектов/состояний, Active Effects

## Структура

| Путь | Назначение |
|---|---|
| `system.json` | Манифест: `documentTypes`, `esmodules`, `languages` (ru первый), инициатива, сетка в метрах |
| `module/only-war.mjs` | Точка входа: `init`-хук регистрирует CONFIG, классы документов, модели, листы |
| `module/config.mjs` | Константы правил: характеристики, склонности, 28 умений, ранги, сложности |
| `module/rolls.mjs` | Общий бросок к100 и ступени успеха |
| `module/data/` | TypeDataModels: схема, `prepareDerivedData`, `getRollData` |
| `module/documents/` | Тонкие `Actor`/`Item`: тесты характеристик и умений |
| `module/sheets/` | `HandlebarsApplicationMixin(ActorSheetV2 / ItemSheetV2)` |
| `module/content/` | Данные создания: родные миры, командиры, типы, доктрины, специальности, таблицы имён/характеров |
| `module/wizards/` | Пошаговые мастера (ApplicationV2): `RegimentWizard`, `CharacterWizard`, вход через Настройки игры → Мир |
| `templates/`, `styles/`, `lang/` | Handlebars-части (включая `templates/wizard/`), стили под `.only-war`, `ru.json`/`en.json` |
| `docs/` | Проектная документация (архитектура данных) |
| `.agents/` | Справочные скиллы по API Foundry v14 (read-only контекст) |
| `*.pdf` | Рулбуки-источники правил |

## Запуск

1. Положить папку в каталог данных Foundry как `Data/systems/only-war/` (симлинк подойдёт).
2. Перезагрузить Setup, создать мир с системой **Only War**, добавить Персонажа и предметы.
3. Живая перезагрузка `.css`/`.hbs`/`lang/*.json` — флаг `--hotReload`; `.mjs` — обновление страницы (F5).

## Проверка

```bash
node .agents/fvtt-v14-skill/skills/foundry-vtt-dev/scripts/fvtt-lint.mjs .
python3 .agents/foundry-v14-system-skill/scripts/check_system.py .
```

## Источники правил

- `Only_War_Core_Rulebook_Rus (5) (1) (1).pdf` — ядро правил (рус.)
- `Дополнения.pdf` — дополнения (рус.)

Игровые данные в коде всегда сверяются с этими PDF (таблицы 1-3, 1-4, 3-13…3-18, 4-1 и др.).
