# Roles

One owner per area, to keep merge conflicts small. Shared files (`src/main.js`, `src/data/npcs.js`, `src/data/quests.js`) get small, frequent PRs.

| # | Role | Owns |
|---|------|------|
| 0 | Lead (Claude) | review, merging, full test run, releases, `docs/STATUS.md`, quality/bug-fixing |
| 1 | Story & quests | `src/data/campaign*.js`, dialogues, scenes, endings |
| 2 | Islands & ports | terrain, buildings, NPC placement, `src/data/sea.js`, `src/world/` |
| 3 | Combat & enemies | `src/data/weapons.js`, combat system, bosses, skills, armour |
| 4 | Ship & sea | `src/systems/sailing.js`, `dinghy.js`, ship combat, upgrades |
| 5 | Audio | music, ambience, effects (original or properly licensed only), voice clips |
| 6 | Quality & phone | performance, touch controls, accessibility, bug reports |

Each role reports in its PR: implemented, files, how to run, tested, not tested, known issues.
