# Only-War
Foundry VTT AI Only War System

## Система для Foundry VTT v14 (в разработке)

Код системы лежит в [`system/`](system/system.json) (id `only-war`). Сейчас готов каркас (фаза 0 из [`ROADMAP.md`](.agents/ROADMAP.md)).

**Установить в Foundry v14 (сборка разработки, обновляется сама):** «Игровые системы» → «Установить систему» → «URL манифеста»: `https://github.com/Sirsolar12/Only-War/releases/download/dev/system.json`. Сборку после каждого изменения `system/` выкладывает [`dev-build.yml`](.github/workflows/dev-build.yml) в пре-релиз `dev`; обновление — кнопкой «Обновить» в списке систем.

**Подключить рабочую копию к Foundry v14** (папка должна называться `only-war`):

```bash
# Linux / macOS
ln -s "$(pwd)/system" "<FoundryData>/Data/systems/only-war"
# Windows (PowerShell от администратора)
New-Item -ItemType SymbolicLink -Path "<FoundryData>\Data\systems\only-war" -Target "$PWD\system"
```

**Проверки** (нужен Node.js ≥ 20):

```bash
npm install
npm run check        # всё сразу: lint + test + i18n:check + rules:check
npm run lint         # ESLint + запреты устаревшего API v14 (tools/lint-v14.mjs)
npm test             # юнит-тесты (node --test)
npm run i18n:check   # ключи ru/en совпадают, все используемые ключи существуют
npm run rules:check  # карточки правил ↔ книга ↔ код (rules-spec/)
```

Те же проверки запускает CI (`.github/workflows/ci.yml`) на каждый PR.

## Для ИИ-агентов и разработчиков

Перенос системы в Foundry VTT v14 ведётся по правилам из [`AGENTS.md`](AGENTS.md). Это обязательный контракт
для любых нейросетей: роли, запрещённое устаревшее API, порядок работ, проверка, язык. Подробности лежат в [`.agents/`](.agents/README.md):

- [`ROADMAP.md`](.agents/ROADMAP.md) — фазы работ (0–13);
- [`AUTOMATION.md`](.agents/AUTOMATION.md) — спецификация полной автоматизации;
- [`ARCHITECTURE.md`](.agents/ARCHITECTURE.md) — структура `system/`;
- [`DATA_MODEL.md`](.agents/DATA_MODEL.md) — типы и схемы;
- [`RULES_VERIFICATION.md`](.agents/RULES_VERIFICATION.md) — как проверяется соответствие кода книге («нет цитаты — нет кода»), карточки правил в [`rules-spec/`](rules-spec/_README.md);
- [`RULES_REFERENCE.md`](.agents/RULES_REFERENCE.md) — где в хранилищах каждая механика, выверенные таблицы;
- [`GLOSSARY.md`](.agents/GLOSSARY.md) — RU ↔ EN ↔ id;
- [`FOUNDRY_V14_PITFALLS.md`](.agents/FOUNDRY_V14_PITFALLS.md) — устаревшее API и ловушки v14;
- [`CONTENT_IMPORT.md`](.agents/CONTENT_IMPORT.md), [`PROMPTS.md`](.agents/PROMPTS.md), [`TESTING.md`](.agents/TESTING.md),
  [`HANDOFFS.md`](.agents/HANDOFFS.md), [`DECISIONS.md`](.agents/DECISIONS.md).

Указатели для конкретных инструментов: `CLAUDE.md`, `.github/copilot-instructions.md`, `.cursor/rules/only-war.mdc`.

## Книга правил в формате Obsidian

Папка [`Only War — Книга правил/`](Only%20War%20—%20Книга%20правил/) — основная книга правил
(`Only_War_Core_Rulebook_Rus (5) (1) (1).pdf`), разобранная на заметки Obsidian:

- корневая заметка `Only War — Книга правил.md` — оглавление всей книги;
- по папке на главу (`00 Предисловие` … `15 Примечания`), в каждой — заметка-оглавление главы
  и пронумерованные заметки разделов;
- таланты, особенности, особенности оружия и техники, психосилы, боевые действия, состояния,
  противники и NPC вынесены в отдельные заметки в подпапках;
- YAML-свойства: `title`, `aliases`, `chapter`, `type`, `source` (страницы книги), `tags`;
- врезки → callout `[!info]`, эпиграфы → `[!quote]`, примеры → `[!example]`;
- таблицы → Markdown-таблицы с block id (`^table-1-2`), общий `Указатель таблиц.md`;
- навигация: «хлебные крошки» вверху и ссылки «← назад | оглавление | вперёд →» внизу.

Можно открыть папку как отдельное хранилище (vault) или скопировать её в своё.

## Дополнения в формате Obsidian

Папка [`Only War — Дополнения/`](Only%20War%20—%20Дополнения/) — файл `Дополнения.pdf`, в котором
собраны три книги. Корневая заметка `Only War — Дополнения.md` ведёт на оглавления книг:

- `Молот Императора/` — новые полки, продвинутые специальности, таланты, приказы, арсенал, верховой бой;
- `Щит Человечества/` — вспомогательные части, новые полки и специальности, таланты, приказы, техника;
- `Братья по оружию/` — воины Империума, Псайкана Милитарум, жизнь гвардейца, Аэронавтика Империалис.

Структура такая же, как у основной книги: папки глав, заметки разделов, отдельные заметки для талантов,
приказов, психосил, укреплений, техники и самолётов, свои `Указатель таблиц — <книга>.md`.
Номер страницы в `source` считается от начала соответствующей книги.

Пересборка (каждая ~4 минуты):

```
pip install pymupdf
python3 tools/pdf_to_obsidian.py "Only_War_Core_Rulebook_Rus (5) (1) (1).pdf" "Only War — Книга правил"
python3 tools/pdf_to_obsidian.py "Дополнения.pdf" "Only War — Дополнения"
```
