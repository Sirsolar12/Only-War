<p align="center">
  <img src=".github/assets/banner.svg" alt="Foundry V14 Skill: a Claude skill for building Foundry VTT game systems" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Foundry_VTT-14.369-ffb21e?style=flat-square&labelColor=12141a" alt="Verified against Foundry VTT 14.369">
  <img src="https://img.shields.io/badge/version-1.9.1-ff5f45?style=flat-square&labelColor=12141a" alt="Version 1.9.1">
  <img src="https://img.shields.io/badge/Claude-skill-ffb21e?style=flat-square&labelColor=12141a" alt="Claude skill">
  <img src="https://img.shields.io/badge/scripts-Python_3.9+-3d9bff?style=flat-square&labelColor=12141a" alt="Python 3.9+">
  <img src="https://img.shields.io/badge/license-MIT-14c8a8?style=flat-square&labelColor=12141a" alt="MIT license">
</p>

**Stop fighting Foundry's legacy APIs.** This [Claude](https://claude.com/claude-code) skill teaches Claude how to
create, extend, debug and migrate **game systems for Foundry Virtual Tabletop, Version 14**: data models, documents,
ApplicationV2 sheets, Active Effects V2, rolls and chat.

Most of what is written about Foundry online targets V10 to V13. Claude follows that advice and reaches for
`getData()`, `roll modes` or the old effect format. This skill gives it the V14 way of doing each thing, checked
line by line against the source code of a real build, plus scripts to scaffold, check and test a system.

> [!NOTE]
> **Target: Foundry VTT 14, build 369** (`14.369`, "V14 Stable 11", 2026-10-08). The target build will move with
> Foundry's releases; [`CHANGELOG.md`](CHANGELOG.md) records the build each version was verified against.

## Features

- **The V14 pitfalls, up front.** `SKILL.md` opens on a table of legacy habits and their V14 replacements, so Claude
  avoids them before writing a line.
- **Reference files read on demand.** Nine focused guides, from the manifest to 3D modules; Claude loads only the
  one the task needs.
- **A working template.** A minimal V14 system with two actor types, two item types, AppV2 sheets, rolls and
  English / French localisation, ready to copy.
- **Checks you can run.** A static checker for the manifest, data models and legacy API calls, and an in-game smoke
  test that creates, renders, rolls and cleans up.
- **It gets better with use.** Claude notes every gap it meets; verified, general lessons go back into the skill.

## How it works

```mermaid
flowchart LR
    U(["You: 'add a<br/>Werewolf sheet'"]) --> S["SKILL.md<br/>V14 rules"]
    S --> R["references/<br/>one guide"]
    S --> T["template and<br/>scripts"]
    R --> Y[("Your system")]
    T --> Y
    Y -.->|lessons| S
    classDef amber fill:#12141a,stroke:#ffb21e,color:#f3f4f6,stroke-width:2px
    classDef coral fill:#12141a,stroke:#ff5f45,color:#f3f4f6,stroke-width:2px
    classDef teal fill:#12141a,stroke:#14c8a8,color:#f3f4f6,stroke-width:2px
    class S amber
    class R,T coral
    class U,Y teal
```

Claude loads the skill as soon as you talk about Foundry development. It reads the rules, picks the reference it needs,
and builds on the template. What it learns on the way, once tested in Foundry, comes back into the skill.

## Quick start

1. Install the skill for Claude Code (Python 3.9+ is needed for the scripts):

   ```bash
   git clone https://github.com/Nave20/foundry-v14-system-skill ~/.claude/skills/foundry-v14-system
   ```

2. Ask Claude for a system, or scaffold one yourself and check it:

   ```bash
   python ~/.claude/skills/foundry-v14-system/scripts/new_system.py mysystem "My System" --author "Your Name"
   python ~/.claude/skills/foundry-v14-system/scripts/check_system.py <foundry-data>/Data/systems/mysystem
   ```

3. Restart Foundry (it only discovers new systems at startup), create a world with the system, then paste
   `scripts/smoke_test.js` into the browser console as GM.

<details>
<summary><b>What's inside</b></summary>

| Path | Content |
|---|---|
| `SKILL.md` | Entry point: V14 pitfalls (legacy vs V14 table), workflow, reference index, continuous-improvement rules |
| `references/manifest.md` | `system.json` for V14: `documentTypes`, packs, languages, compatibility |
| `references/data-models.md` | `TypeDataModel`, field types and options, data preparation order, migrations, field localization, `_del` / `_replace` |
| `references/documents.md` | Custom Document classes, CRUD, lifecycle, hooks, settings, sockets, user queries, creating many actors from notes |
| `references/sheets-appv2.md` | ApplicationV2 + Handlebars sheets: `PARTS`, `TABS`, actions, forms, drag & drop, dialogs, CSS |
| `references/active-effects.md` | Active Effects V2: `system.changes`, string change types, phases, durations, status effects |
| `references/rolls-chat.md` | Rolls, `messageMode` (replaces roll modes), chat cards, initiative |
| `references/v14-changes.md` | Every system-relevant change from 14.349 to 14.369, plus a migration checklist |
| `references/modules-3d-external.md` | Modules that depend on a local service, renaming a module, a three.js scene in an ApplicationV2 window |
| `references/api-lookup.md` | Where to look things up: installed core source, online API, a real V14 system |
| `assets/system-template/` | A minimal, working V14 system (2 actor types, 2 item types, AppV2 sheets, rolls, EN/FR) |
| `scripts/find_foundry.py` | Locates the Foundry install (core source and build) and user-data folder |
| `scripts/new_system.py` | Scaffolds a new system from the template |
| `scripts/check_system.py` | Static checks: manifest, files, data models vs `documentTypes`, legacy API usage |
| `scripts/smoke_test.js` | In-game test (run as GM): creates, renders, rolls, then cleans up |

### How the skill improves

`SKILL.md` asks Claude to note every gap it hits while using the skill: wrong or outdated information, missing
pitfalls, missing checks. Only verified, general knowledge goes back into the skill, after a test in Foundry and a
privacy check, and the maintainer approves every push. Issues and pull requests are welcome.

### Sources

- Foundry VTT API documentation: https://foundryvtt.com/api/
- Release notes 14.349 → 14.369: https://foundryvtt.com/releases/
- Knowledge Base: https://foundryvtt.com/article/system-development/ and https://foundryvtt.com/article/system-data-models/
- The official D&D 5e system (V14-compatible), used as a real-world reference: https://github.com/foundryvtt/dnd5e

</details>

## Built with it

- [WoD Homebrew](https://github.com/Nave20/foundry-wod-homebrew): a World of Darkness system with five playable
  creature types, rolls, combat and powers.
- [Control Room](https://github.com/Nave20/foundry-wod-control-room): a holographic 3D map of Paris, synced with a
  local server.

## License and disclaimer

[MIT](LICENSE) for the content of this repository. The repository contains **no Foundry VTT source code**, only
original explanations, examples and scripts. Foundry Virtual Tabletop is a trademark of Foundry Gaming LLC. This
project is not affiliated with or endorsed by Foundry Gaming LLC.

The README banner is generated by `node .github/readme-banner.mjs`.

<p align="center"><sub>Made by <a href="https://github.com/Nave20">Nave20</a>, Game Master and student at 42 Lyon.</sub></p>
