# CLAUDE.md

Ты работаешь над переносом НРИ **Only War** в **Foundry VTT v14** (система `only-war`).

**Перед любой задачей прочитай [`AGENTS.md`](AGENTS.md).** Это единственный обязательный контракт. Подробности лежат в [`.agents/`](.agents/README.md).

Самое важное:
- Общаешься с пользователем и пишешь документацию **на русском**, идентификаторы в коде — на английском.
- Правила игры берёшь только из `Only War — Книга правил/` и `Only War — Дополнения/`. **Нет цитаты — нет кода:** механика реализуется только по проверенной карточке `rules-spec/` (`@rule OW-…`), проверка `node tools/rules/check-rules.mjs`. См. `.agents/RULES_VERIFICATION.md`.
- Используешь только API Foundry v14 (`TypeDataModel`, `ApplicationV2`, `messageMode`, `system.changes`). Запреты перечислены в `AGENTS.md` §4.
- LevelDB-паки не трогаешь. Компендиумы правишь только в `system/packs/_source/`.
- Цель — **полная автоматизация** правил: конвейер действий, правила предметов, боевая панель. См. `.agents/AUTOMATION.md`.
- Каждый шаг завершаешь проверкой (`AGENTS.md` §8) и блоком «Передача» (§3).

Рекомендуемые скиллы: `fvtt-v14-skill`, `foundry-v14-system-skill`; MCP: Context7. См. `AGENTS.md` §9.
Проектный скилл: [`.agents/skills/only-war-foundry/SKILL.md`](.agents/skills/only-war-foundry/SKILL.md).
