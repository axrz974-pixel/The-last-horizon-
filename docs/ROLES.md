# Roles and first tasks

Lead developer: **Claude (Lead)**. Reviews every pull request, runs the full test set, merges to `main`, keeps `docs/STATUS.md` true and cuts releases.
Owner / final play-tester: the repo owner (phone only; no one else can test on a real phone).

Read `CONTRIBUTING.md` first. Everyone follows the master-prompt rules: no fake features, no placeholder buttons, test before claiming, no copyrighted assets, never commit keys, keep the game playable, report honestly.

## How every task is delivered
1. Branch `role/topic` (never push to `main`).
2. Put new content in NEW files where you can, so merges stay small. Touch shared files (`src/main.js`, `src/data/npcs.js`, `src/data/quests.js`, `src/data/locations.js`) in the smallest possible edits.
3. Add a test file for your work (`tests/<name>.py`, modelled on `tests/story2.py` / `tests/dinghy.py`). Run only your tests plus `tests/playtest.py`, ONE suite at a time (parallel browsers run out of memory).
4. Update `docs/STATUS.md` with an honest entry: implemented, files, controls, tested, NOT tested, known issues.
5. Open a pull request titled `[role] what`. The lead reviews and merges.

Build: `ESBUILD_PATH=<path to esbuild> node tools/build.mjs` -> `dist/the-last-horizon.html`.

## Role 1: Story and quests
Owns: new `src/data/campaign3.js`, dialogues, scenes, endings.
**First task:** write three new main chapters between current Chapter 11 and Chapter 12 (renumber later chapters' titles), plus three side missions. Every step must be a real, completable objective (talk, examine, travel, fight, deliver) using the existing mechanisms; mirror `src/data/campaign2.js` (quests, notes, examine points, dialogue patches, `patchDialogues3`). New places must be on reachable land (probe with `__game.debug.terrainHeight`).
**Then:** make the four endings change the world (NPC lines, shop stock, a changed harbour scene) instead of only the closing card.
Test: `tests/story3.py` (every step advances, save/load mid-chain, places reachable, no page errors).

## Role 2: Islands and ports
Owns: `src/data/sea.js`, `src/data/terrain.js`, `src/world/`, new `src/data/islands.js`.
**First task:** add one new island with a port, a pier, 4 buildings and 4 NPCs, reachable by the Gull (see how the Hollow Tooth was added: PORTS, `arrivalCheck`, map havens in `src/ui/ui.js`). Terrain only spans x >= -130, so place it inside the bounds. It needs a reason to visit: hand one quest hook to Role 1 in the PR description (do not write the story yourself).
Test: `tests/island.py` (sail there, berth, walk the island, NPCs on firm ground, map haven shown, perf numbers before/after).

## Role 3: Combat and enemies
Owns: `src/data/weapons.js`, combat system, new `src/data/enemies2.js`.
**First task:** three new enemy archetypes with different tactics (e.g. ranged, shield-breaker, fast flanker), one boss with two phases, and a new weapon and armour tier with real stat effects. Place them as dormant spawn groups that the story can switch on (see `coveOn` in `campaign2.js`); do not edit story files.
Test: extend `tests/combat.py` or add `tests/enemies2.py` (damage, phases, drops, no soft-lock, save/load with enemies alive/dead).

## Role 4: Ship and sea
Owns: `src/systems/sailing.js`, `src/systems/dinghy.js`.
**First task:** ship upgrades sold by Marten the ship dealer (three upgrades with real effect on speed, turning or hull, saved and loaded), plus an oar animation, wake and splash for the dinghy, and a small sail for the dinghy. Keep the Gull's current behaviour intact (`tests/sail.py`, `tests/deck.py`, `tests/resume.py`, `tests/dinghy.py` must pass).
**Then:** one enemy ship that can be fought at sea.

## Role 5: Audio
Owns: `src/systems/audio.js`, new `src/audio/`.
**First task:** an original, procedurally generated (Web Audio, no external files, no copyrighted music) soundtrack with four moods (harbour day, harbour night, sea, combat) that crossfade as the situation changes, and ambient loops (surf, wind, forest, tavern). Respect the existing music and sound volume settings; nothing may play before the first tap; keep CPU low.
Test: `tests/audio.py` (mood changes follow game state, volumes respected, no errors, no audio before user gesture).
**Also:** prepare the list of lines still without voice clips (`/tmp`-style export via `tools/`), for the lead to generate when ElevenLabs credits exist.

## Role 6: Quality and phone
Owns: performance, touch controls, accessibility, bug fixing.
**First task:** (a) a settings toggle for a small on-screen debug overlay (fps, draw calls, triangles, quality level) so the owner can read real phone numbers; (b) automatic quality scaling for weak phones (resolution scale, view distance, shadows) with a manual override; (c) confirm touch controls work on the deck and in the dinghy (emulated touch tests) and fix what does not; (d) accessibility: subtitle/text size, colour-blind-safe markers, a "reduce motion" option.
Test: `tests/mobile.py` (existing, slow) plus new `tests/perf.py`.

## Lead (Claude)
Reviews and merges; runs the full test set before each merge; keeps `docs/STATUS.md`; builds each release and updates the owner's playable link; generates voice clips when credits allow.

## Starter message for a new Claude session
> You are a developer on "The Last Horizon", a browser-playable 3D action RPG (custom WebGL2 engine). The repo is axrz974-pixel/The-last-horizon- . Attach it with push access and clone it. Read `CONTRIBUTING.md`, `docs/ROLES.md` and `docs/STATUS.md`. Your role is **Role N: NAME**. Do the "First task" for that role exactly as written, on your own branch, then open a pull request. Never claim anything untested works; list what you did NOT test.
