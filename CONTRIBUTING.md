# Working on The Last Horizon

Lead developer: Claude (this repo's first author). Product owner and final play-tester: the repo owner.

## Rules (from the project's master prompt)
- No fake features or placeholder buttons. If it is not built, say so in `docs/STATUS.md`.
- Test every major system and never claim an untested thing works. Report honestly: implemented, files, how to run, controls, tested, known issues, next.
- Keep the game playable at every commit. Preserve working code.
- No copyrighted assets. Never commit API keys (the ElevenLabs key is read from `ELEVENLABS_API_KEY` only).

## Workflow
1. Branch from `main`: `role/short-topic` (e.g. `story/ch15-harrow`).
2. Build: `ESBUILD_PATH=/opt/npm-tools/node_modules/esbuild node tools/build.mjs` (or `npm i esbuild` and point `ESBUILD_PATH` at it) -> `dist/the-last-horizon.html`.
3. Run only the tests for your area (`python3 tests/<name>.py`, Playwright + Chromium). Run ONE suite at a time: parallel browsers run out of memory. The lead runs the full set before merging.
4. Open a pull request listing what changed, what you tested, and what you did NOT test. Update `docs/STATUS.md`.

## Data-driven story
Quests: `src/data/quests.js` and `campaign*.js`. Scenes: `src/data/story.js`. Dialogue: `src/data/dialogues.js` (node-level hook is `end`, choices use `do`). NPCs: `src/data/npcs.js`. Examine points: `src/data/locations.js`.
