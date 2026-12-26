# The Last Horizon — Milestone 8: Companions and Daren's Cove settlement (Phase 9c), version 0.8.0

An original third-person RPG slice that runs in the browser. Plain JavaScript + WebGL2, no runtime dependencies, no network.

## Play
- Easiest: open `dist/the-last-horizon.html` in a current desktop browser.
- Development: `node tools/serve.mjs`, then open http://localhost:8080 (loads the modules in `src/` directly).

## Build and test
- `node tools/build.mjs` regenerates `index.html`, and `dist/` if esbuild is installed (`npm i -D esbuild`, or set `ESBUILD_PATH`).
- `python3 tests/sail.py` runs 64 checks on sailing (wind, sail, rudder, shallows, berthing, locker, crew, Skall Landing, saving).
- `python3 tests/ride.py` runs 60 checks on horses (buying, taming, riding, gaits, collision, saving) and reputation.
- `python3 tests/playtest.py` runs 53 checks on the built file (needs Python Playwright with Chromium).
- `python3 tests/combat.py` runs 75 combat, saving, movement and performance-rule checks, including a bot that fights the whole camp.
- `python3 tests/loop.py` runs 46 checks of shops, trading, armour, fishing, jobs, missions and saving of them.
- `python3 tests/story.py` plays chapters 2 to 5 through (scenes, soldiers, saving, items) with 47 checks.
- `python3 tests/world.py` walks the new northern road to Harrowfield and checks the bridge, lake, shops, chests, exploration rewards, map, world edge and saving (37 checks).
- `python3 tests/mobile.py [folder]` runs 91 touch checks on emulated phone sizes.
- Each suite takes several minutes without a GPU.
- `python3 tests/shot.py <folder>` captures a title screenshot.

## Controls
WASD move · mouse (click to capture, or drag) / arrow keys look · wheel zoom · Shift sprint · Z walk · Space jump · C crouch ·
Q dodge · E interact / continue · V shoulder · J journal · I satchel · M map · T wait an hour · G cycle weather · Esc/P pause.

**Combat:** left click or X attack (bow: hold to draw, release to loose) · R or middle click heavy · right click or B block ·
F lock on · 1–4 sword, axe, spear, bow · 5 shield · H draw / put away. In dialogue, 1–4 choose a reply.
A standard-mapping gamepad has code support (untested on hardware).

**Touch:** left thumb moves (gentle push walks, full push runs) · drag elsewhere to look · pinch to zoom · tap the prompt to interact ·
Sprint (toggle), Jump, Crouch, Dodge buttons; once armed also Attack, Heavy, Block (hold), Lock, Weapon · Menu, Journal, Bag, Map across the top. Wait, shoulder swap and weather are in Menu.
Touch mode is automatic; override it in Settings. Settings also has **Show frame rate** (frames per second, picture sharpness, draw count)
and **Keep play smooth**, which is on by default: it softens the picture when frames are slow and sharpens it again when there is room.

## Trading, fishing and jobs
Talk to a merchant and pick the trade reply to open the shop. Different merchants pay different prices, so goods can be carried to the best buyer.
Buy a fishing rod from Old Pell, stand on a pier and press E (tap the prompt) to cast; press E again when the prompt says Bite. Cod live at the deep pier ends.
Bjorn offers a timed delivery job; the journal shows the time left.

## How to fight
Corporal Wace (harbour quay) gives you a sword, a shield and the quest. Oskar's forge sells other weapons and has a straw man.
- **White glint** over an enemy: block, or dodge. Blocking just before the blow lands staggers the attacker.
- **Red glint:** it cannot be blocked. Dodge.
- A heavy blow breaks a shield-bearer's guard and ignores the armoured guard's protection.
- An enemy who has not noticed you takes double damage. Crouch to approach unheard.

## Saving
Autosaves after quest progress and sleep, every 90 seconds, and when the page is hidden. Three manual slots are in the pause menu.
Saving is blocked while enemies are hunting you, mid-jump, swimming or in conversation.
Saves live in this browser only: clearing site data removes them, and another browser or device will not see them.
Whether a locally opened HTML file keeps storage depends on the browser; the game says so if it cannot.

## Layout
    src/core         maths, input, smooth-play resolution control
    src/engine       WebGL2 renderer, shaders, mesh builder, scene graph
    src/world        terrain, collision, buildings, harbour, vegetation, day/night, particles and gulls
    src/characters   jointed character models, procedural animation
    src/player       movement controller, camera
    src/ai           waypoint navigation, NPC routines, enemy behaviour
    src/interaction  what E does right now
    src/dialogue     dialogue runner
    src/quests       quest runner
    src/inventory    stacks, weight, currency
    src/combat       weapons, damage rules, arrows, weapon models
    src/save         save slots
    src/audio        synthesised sound and music
    src/ui           HUD, menus, map, touch controls, styles
    src/data         NPCs, routines, dialogue, quests, items, places (add content here)
    src/main.js      connects the systems and runs the loop

New quests are data in `src/data/quests.js`: steps, objective flags, rewards, and NPCs to hold in place.
Dialogue sets those flags. Quests are started by `main.js` (Chapter 1) or by dialogue (`quest.start`, as Corporal Wace does).

## New controls (0.6.0)
- **Y**: mount or dismount your horse; whistle for it when it is far away. Touch: the Horse button (appears once you own a horse). Shift while riding gallops.

## Sailing (0.7.0)
- Talk to the Sea Wren at the Greyhaven quay (E beside the ship) to open her panel: **Cast off and take the helm**, ask the crew (Marn, Tilda) for advice, and use the **ship's locker**.
- At the helm: **W / S** raise or lower the sail, **A / D** steer (touch: the left stick), **E** moors when you are within about 12 m of a port at low speed, otherwise hails the crew.
- The wind drifts in direction and strength, and overcast weather blows harder with a bigger swell. Head to wind the sail will not draw; a beam reach is fastest.
- Two ports: Greyhaven Quay and **Skall Landing** (Ingrid's stall; she sells amber, Bjorn and the Greyhaven merchants pay well for it). **Gull Isle** has a castaway's chest.
- You cannot save at sea; moor first. The Wren is unavailable once the story takes her away (after Daren's arrest).

## Voiced dialogue (0.7.1)
- Every dialogue line and story-scene line is spoken. Settings has **Voiced dialogue** (on/off), **Voice volume**, and a note saying which voice source is in use.
- Voice source, in order: a pre-rendered clip for that exact line if one is bundled; otherwise your **browser's built-in speech voices** (a male or female English voice chosen per character, with its own pitch and pace, nudged by mood); otherwise text only. Browser speech is not recorded acting, and what it sounds like depends on the voices your device has.
- To use real ElevenLabs recordings: `export ELEVENLABS_API_KEY=...`, then `python3 tools/make_voice.py --dry-run` to see the plan, `python3 tools/make_voice.py --max-chars 9000` to render, then `node tools/build.mjs`. Clips land in `vo/` and are embedded in the single HTML file. Character voices are set in `tools/voices.json`.
- The game has 209 fixed lines (about 17,000 characters) plus 7 lines computed at run time that cannot be pre-rendered. The free ElevenLabs plan allows 10,000 characters a month, so the script renders story scenes and the main characters first.
- Seven lines already have recorded ElevenLabs clips in `vo/` (Daren x2, Kael, Bjorn, Astrid, Old Hob, Ingrid); they are embedded in the build. Every other line uses browser speech until more are rendered.
- If you hear nothing: tap the screen once (phones allow sound only after a tap), check media volume and the silent switch, then open Settings and press **Play a voice test**; the line under it says what the device did (for example how many voices it has, or why a clip was blocked).
- `python3 tests/voice.py` runs 32 checks.

## Companions and Daren's Cove (0.8.0)
**Astrid** joins at the end of chapter 5 and follows you on foot. She fights beside you (a strike every 1.5 s, 8 damage plus up to 8 more with high affinity), waits or follows on request, and has an **affinity** (0 to 100) that moves with how you live: each dawn an Honor of 10 or more raises it, an Honor of -10 or less (or high Fear) lowers it. Talk to her for her backstory and to ask her to wait. If her affinity hits 0 she leaves. She does not travel aboard ship: she waits ashore and steps back beside you when you land.

**Daren's Cove** is the pier and shelf on the north shore of Gull Isle (a third port for the Sea Wren). Once chapter 5 is done, interact with the ledger post to claim it. Then:
- **Plots**: 7 land plots and 1 dock site. Choose a building for a plot (placement is plot choice; free-form placement is not in this build).
- **Buildings**: Cottage (housing), Farm (food), Warehouse (raises the stockpile limit; this is the storage building), Workshop (arrows, fishing rod), Blacksmith (axe, spear, shield from iron), Market (buy materials, sell spare food), Fishing Dock.
- **Costs**: silver plus timber, stone and iron from a shared stockpile. Gather timber and stone from nodes on the shelf (3 each, refilled at dawn), or buy bundles at the Market. Construction takes game hours; waiting, builders (+60% each) and your own help (1 hour per press, costs stamina) all advance it.
- **Villagers**: a villager arrives each dawn while there is free housing and at least 4 food. Give them jobs at the ledger: builder, farmer (one per farm), fisher (one per dock), woodcutter, quarryman. They eat 1 food a day; two days without food and one leaves (and your Honor drops).
- **Growth**: Camp, Hamlet, Village, Haven. Each stage adds lamps, a well and banner, then a watch post and bonfire ring, and grants Influence.

## The campaign, chapters 6-10 (0.9.0)

After chapter 5 the Gull is back at the Greyhaven quay (it used to stay gone after the arrest, which made the cove unreachable in a normal playthrough; fixed). Chapters run on from the merchant quest on their own:

- **6 Across Veyr**: sail to Skall Landing, ask Ingrid, meet Hakon (retired chartmaster), read the tide-stone on the north shore, tell Hakon.
- **7 Old Friends**: Hakon tells the Chart Office story, find Daren's cipher slip in the watch-post above the cove, take it to Hakon, meet Lady Isaure.
- **8 The Price of Truth**: hear Isaure (Free Ports League), Sten (Vaskar) and Marr's letter (held by Ingrid) in any order, then choose with Astrid who the Accord is for. Honor, Fear and Influence change what you can pick: a shunned Kael is not offered the League, and only a connected Kael is offered the Chancellor's deal. Sten pays more if you are dreaded.
- **9 The Northern Passage**: sail to the Hollow Tooth (a new island, south of Gull Isle), clear the signal station (Vaskar raiders instead of marines if you sided with Westmere), open the keeper's chest and read the Tide Accord.
- **10 The Last Horizon**: Marr arrives with escorts (boss fight, 230 HP), then Daren offers the ending: League, Vaskar, Westmere (your side), or burning the Accord (always available). Each ending has its own scene; the last card reads your reputation, the cove's stage and Astrid's mood. Daren returns to his Greyhaven routine and you keep playing.
- Side missions: *A Roof for the Cove* (ask Astrid once the cove is claimed) and *Ingrid's Letter* (ask Ingrid after chapter 6; deliver to Hedda in Greyhaven).

Test with `python3 tests/campaign.py` (65 checks).
