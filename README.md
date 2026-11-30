# Only War — Foundry VTT v14 System

Игровая система **Only War** (*Warhammer 40,000 Roleplay*) для **Foundry Virtual Tabletop v14** (`14.369+`), разрабатываемая на современном API без `template.json`, без Application V1 и без jQuery.

Охватывает **Базовую книгу правил Only War** (включая *Набор Мастера* и *Эррату 1.0*) и три дополнения из `Дополнения.pdf`: *«Молот Императора»*, *«Щит Человечества»* и *«Братья по оружию»* (вкл. *Псайкану Милитарум* и *Аэронавтику Империалис*).

---

## Установка в Foundry VTT v14

В окне **Game Systems → Install System** вставьте ссылку в поле **Manifest URL**:

```text
https://raw.githubusercontent.com/Sirsolar12/Only-War/main/system.json
```

При ручном клонировании в `Data/systems/` папка системы должна называться **`only-war`**.

---

## Статус этапов разработки

- [x] **Этап 1:** Агентный контур Foundry v14 (`.agents/skills/`), системный контракт [`AGENTS.md`](AGENTS.md), глоссарий [`docs/GLOSSARY.md`](docs/GLOSSARY.md) и спецификация [`docs/data-architecture.md`](docs/data-architecture.md).
- [x] **Этап 2:** Ядро системы (`system.json`, `only-war.mjs`, `module/config.mjs`), математическое ядро правил (`module/helpers/rules.mjs`), все **4 `Actor`** (`character`, `npc`, `vehicle`, `regiment`) и **14 `Item`** классов `TypeDataModel`, классы документов (`OnlyWarActor`, `OnlyWarItem`, `OnlyWarActiveEffect` V2, `OnlyWarCombatant`), локализация `ru`/`en` с полным паритетом ключей и модульные тесты.
- [ ] **Этап 3:** Механика бросков к100/урона/критов/варпа/снабжения, шаблоны `Scene Regions` и листы `ApplicationV2` (`ActorSheetV2` / `ItemSheetV2`).
- [ ] **Этап 4:** Компендиумы Базовой книги правил (`packs/_source/` → LevelDB) и пошаговые мастера создания Полка и Персонажа.
- [ ] **Этап 5:** Контент и механики *«Молота Императора»* и *«Щита Человечества»*.
- [ ] **Этап 6:** Контент и механики *«Братьев по оружию»* и воздушного боя *Аэронавтики Империалис*.

---

## Проверка и тесты

```bash
npm run lint   # fvtt-lint.mjs + check_system.py (Foundry VTT v14)
npm test       # модульные тесты правил, TypeDataModels, манифеста и паритета ru/en
```
