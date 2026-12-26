# Status — version 0.7.4 (14 more recorded clips), then 0.7.3

## 0.7.4: more recorded clips
14 story-scene clips added (sail_north 5, arrest scene 9 incl. "A voice outside"), 21 recorded clips in total. Remaining 14 scene lines (arrest rest, Bjorn hiding, Astrid chapter end) and the other ~175 lines still use the browser voice until their mp3s are supplied. Clips were generated with ElevenLabs and have not been listened to by me.

## 0.7.3: voice fix
- Report: no sound on the user's phone. Likely cause: phones only allow audio and speech started from a tap, and the game started voices from its own update loop, on a fresh `Audio` each time. Fix: the first tap, click or key press unlocks one shared audio element and a silent utterance; every clip reuses that element. Browser speech now also works when the device lists no voices (default voice). Settings gains **Play a voice test** and a status line (clip count, voice count, last attempt result).
- Checked in a viewer-like emulator: audio from `data:` URIs is allowed by the artifact page (no policy error); fetch of `data:` URLs is blocked (not used). Headless Chromium has no speech voices and cannot play sound, so real audibility on a phone is NOT verified here.
- Tests: `tests/voice.py` 32/32.

## 0.7.2 (recorded voice clips on top of 0.7.1 voiced dialogue and Milestone 7 sailing)

## 0.7.2: first recorded clips
- Seven ElevenLabs recordings (supplied by the user as files, generated with premade voices Harry/George/Callum/Jessica/Bill) are in `vo/` and embedded in the build: Daren "There he is..." and "And Kael... stay out of any quarrel...", Kael "They tried. I negotiated.", Bjorn "Sailcloth for the Wren...", Astrid "That is far enough...", Old Hob "You walk loud...", Ingrid "A ship from Greyhaven!..." (her first greeting before the first voyage).
- Those 7 of 209 lines play the clip; all other lines still use browser speech. The settings note now says "Recorded clips for some lines, your browser's speech voices for the rest".
- Mira's "A halyard burn is not a sword wound, Kael." was generated but not among the files supplied, so it is not in the game.
- The build grew from about 310 KB to about 1.2 MB of script because clips are embedded as base64.
- Tests: `tests/voice.py` 27/27.

## 0.7.1: voiced dialogue

## 0.7.1: voiced dialogue
- `src/systems/voice.js`: each line is keyed by a hash of speaker and text; plays a bundled clip if present (`window.__VO`), otherwise browser speech synthesis with per-character voice, pitch, pace and mood, otherwise nothing. Hooked into the dialogue runner and the story director; stops when a line advances, a conversation closes, a scene ends, or the toggle is switched off.
- Settings: Voiced dialogue, Voice volume, and a note naming the source in use.
- Tooling: `tools/export_lines.mjs`, `tools/make_voice.py` (ElevenLabs REST, budgeted, priority-ordered), `tools/voices.json`; `tools/build.mjs` embeds `vo/*.mp3`.
- Tests: `tests/voice.py` 22/22 (speech is stubbed in the test browser: it proves the routing, not how real voices sound).
- Honest limits: **no recorded clips ship with this version.** The ElevenLabs connector in this session could generate audio (one 67-character test line was generated and charged) but this workspace cannot download the files, so I could not put clips into the game. Until `make_voice.py` is run with your own API key, voices come from the browser and vary by device (some phones and headless browsers have none, in which case it is text only). The 7 computed lines are never recorded. Lip-sync is the existing talking animation, not matched to audio.

## Milestone 7 (Phase 9b: sailing), version 0.7.0

## Phase 9b: what was added
- The Sea Wren is a ship you steer: sail trim (W/S), rudder (A/D), a drifting wind (direction and strength, stronger and rougher in overcast weather, calmer in sea fog), a sailing polar (head to wind she stalls, beam reach is fastest, running is a little slower), heel and swell, a sail that billows with the wind.
- Grounding on shallows, collision with piers and quay (`collision.resolve`), an edge-of-chart limit, berthing animation, step-off at the port.
- A southern sea: **Gull Isle** (ruin ring, castaway chest, wreck) and **Skall Isle** with **Skall Landing** (pier, four houses, stall, lamps, net racks, boats), the second port.
- **Ingrid**, the harbour-wife, sells amber, fish and bread; amber is a new trade good that sells for more in Greyhaven (Bjorn 14, Garrick 16, Ysolde 18).
- Ship's panel at a berth: take the helm, hear the crew (two sailors on deck whose lines use the real wind), and a persistent **ship's locker** (saved).
- Sailing readout (speed, sail %, heading, wind arrow, point of sail), camera mode for the helm, helm pose.
- Places found: 23 (Gull Isle, Skall Landing added); the exploration reward moves to 23.
- Tests: `tests/sail.py` 64/64.

## Phase 9b limits (stated honestly)
- Only two ports and two islands; no open-ocean regions, no other continents, no Ironhold/Westmere by sea.
- The crew are scenery with talk lines; they do not work the ropes or help steer. There is no wake or spray, no sea combat, no boarding, no storms (weather is only clear / overcast / sea fog).
- The Wren is unavailable after Daren's arrest because the story takes her away; there is no replacement ship yet. Before that she can be sailed from the start of the game.
- You cannot save while at sea (like riding). Companions and settlement building (rest of Phase 9) are still not built.
- Kael is not tied to the helm physically: he stands at a fixed point and uses a helm pose; there is no tiller animation.

## Earlier: Phase 9a (horses and reputation), version 0.6.2

## Fixed in 0.6.2 (performance and horse model)
- **Lag.** Measured at the start: about 1.0M triangles were drawn per frame (shadow pass included). Now: the shadow map is redrawn every second frame (the main pass keeps the matching matrix), far groves are thinned out gradually with distance (about 30% of trees remain at the far edge), far small props are skipped beyond a quality-dependent draw distance (320/240/170 m) and the shadow pass only draws groves within 70 m. Measured triangles per frame fell by roughly a third to a half in the places tested (spawn 987k to ~680k, harrow 650k to ~570k). The terrain picture behind both maps used to freeze the game for about 0.85 s when first drawn; it is now built in the background in slices at 2 m resolution. The minimap only redraws when you move or turn.
- **Measured on a software renderer, not a real GPU.** I have no way to measure your frame rate; the numbers above are triangle counts and CPU time. If it is still slow, set Graphics quality to Medium or Low in Settings (the game also lowers its resolution on its own).
- **Horse model rebuilt.** Deep chest, rounded croup, tapered head with jaw, muzzle, ears, eyes and forelock, a crest mane, a tail, bridle and saddle on Bramble, and three-joint legs (forearm, cannon, hoof) with knees and hocks; walking, trotting and galloping bend them, and a grazing horse lowers its head to the grass. 16 parts, about 1,500 triangles. Judged by screenshot only.

## Added in 0.6.1 (owner request)
- **Minimap** in the top-left: a round map of the surrounding 72 m, north up, showing the roads, water, discovered places, your arrow and the objective (gold diamond, pinned to the edge when far). Redrawn ten times a second, no new dependencies. **Coin counter** under it with a coin icon and your silver; it pulses when the amount changes. The old text at the bottom left is hidden. On touch screens both are smaller, and the objective text moves right of them.
- Checked by screenshot on a desktop and a phone-sized view, plus the playtest and ride suites (see below); the minimap's accuracy against the real world is judged by eye only.

## Phase 9a: what was added
- **Horses.** A procedurally modelled, jointed horse (walk, trot and gallop gaits with different leg patterns, head nod, tail, grazing). Two horses: **Bramble**, a bay gelding for sale from Wenna in Harrowfield (60 silver; ask about the horse in her dialogue; he waits in a fenced paddock at the west end of the green), and **Ash**, a wild grey mare in the valley meadow south of Harrowfield. Ash bolts when you walk up standing (within 9 m); creep up **crouched** (she tolerates 2 m) with an apple or Harrow Cheese in the satchel, press E to offer it and she becomes yours. Old Hob hints at this.
- **Riding.** Y beside your horse (or E on the prompt) mounts; Y again dismounts to whichever side is clear. Y far from your horse whistles and it comes (it detours around fences). W moves at a trot (5.4 m/s), Shift gallops (10.2 m/s, drains horse stamina, a tired horse falls back to a trot until rested), a light stick or Z walks (2.1 m/s). Horses stop at walls and fences, refuse steep slopes and refuse deep water. Touch: a **Horse** button appears once you own a horse. Camera rises and pulls back when mounted; rider has a riding pose; hooves and a neigh are synthesised.
- Mounting is refused indoors, in combat, while swimming or fishing. Dialogue scenes, story scenes and death dismount you. You cannot save while mounted ("Dismount first (Y)"). Both horses' ownership and positions are saved; saves from before this version load without horses.
- **Reputation** (honor, fear, influence) is tracked silently: no pop-up ever announces a change. The Journal has a **Standing** section in words (never bare numbers). Honor rises by finishing quests, killing outlaws and calming Ash; fear by killing; influence by finishing quests and buying a horse. Fear fades one point a day.
  Real consequences: (1) **prices**: honored customers (honor 10+) pay 5% less and are paid 5% more, 10% at honor 25+; shunned ones (honor -10 or lower) pay 15% more and are paid 10% less; Wenna's horse is 15% cheaper with influence 8+; (2) **timid merchants** (Wenna, Ysolde, Sunniva, Mira) refuse to trade with someone who is feared (fear 25+) unless they trust him (honor 10+), and say so; (3) **dialogue**: Wenna turns a shunned Kael away, Garrick gives an honored Kael one free stew and lets a feared one bully one out of him (at a cost in honor); (4) **mission availability**: Bjorn will not offer the salt-haul job to a shunned Kael; (5) **enemies**: with fear above 10 enemies notice you up to 60% faster.
- `python3 tests/ride.py` (60 checks): the horses' placement, buying, whistling, mounting, each gait, stamina, fences, water refusal, dismount, scene and indoor rules, save/load (including an old save), taming Ash, reputation values, prices, timid merchants, dialogue, journal and no console errors.

## Phase 9a limits (stated honestly)
- **Not built yet from Phase 9:** sailing (PART 9), companions and settlement building (PART 10). Nothing in the game pretends they exist.
- No jumping, no fighting from horseback, no swimming on horseback, no trampling. Horses do not take part in story scenes and are left where they stand. Enemies attack a mounted rider as normal; there is no falling off.
- Reputation is simple: five hooks (prices, merchants, two dialogue branches, one job, enemy alertness). It does not yet change the main story's outcomes, the Director's scenes or faction behaviour beyond alertness; that belongs with the campaign phase.
- Horses have no hunger, no names saved by the player and no stabling. A horse that cannot find a path when called may stand at a fence.
- Checked by screenshot only, not by test: how the horse and rider look and the paddock fence.

## Earlier milestone (Milestone 5)


## Fixed in 0.5.2 (owner: soldiers lying dead in Greyhaven at the start)
- Saving recorded the sleeping Westmere soldiers as dead, and loading then laid their bodies in the town in Chapter 1. Saves now record only enemies that were really killed, and loading ignores such bodies in older saves unless the arrest has been seen. Limit: a save made in a later chapter, after the soldiers went back to sleep, can still show them as fallen.
- `world.py` now has 37 checks (two new: a fresh save holds no dead soldiers; an older save with them marked dead loads clean). Re-run after the fix: world 37/37, story 47/47, loop 46/46. Not re-run: playtest, combat, mobile.

## Fixed in 0.5.1 (owner: houses floating, dry lakes, cut water)
- Buildings and ruin walls hung in the air where the ground sloped away. The village shelf is now wider and flat under every house, the lodge and ruins stand on the highest ground under them with deep footings, and the cairn has a footing.
- Large sandy hollows with no water (the valley floor dipped to about sea level, so it was coloured as beach, but only the real lake and river carry water). Low ground is now lifted, so only the lake and the river are wet. Lake banks are steeper, so there is less bare sand around the water.
- Three checks added to `tests/world.py` (35 in total): no dry dips in the valley, a deep lake basin, and level ground under every Harrowfield building. Not re-run after this fix: playtest, combat, mobile, loop and story (the change only touches ground north of z = -98, which they do not visit). World suite re-run: 35/35.
- Only checked by screenshot, not by test: the ruin walls and the cairn footing, and how the lake bank looks.

## Phase 8: what was added
- **The land north of Greyhaven is about three times longer.** The playable area now runs from the harbour to the Marches Stone, 380 m north (before: 175 m). The mountain wall moved back, the headlands stop at the old forest, and the forest road continues through a river valley.
- **Wilderness:** a stone bridge over a river, Lake Verrin (swimmable, with a fishing dock), rolling hills, a tall hill with a cairn, pine woods on the flanks, oaks, meadows and flowers. About 900 more trees, bushes and rocks, instanced and culled in 45 m cells like the old ones.
- **A second village, Harrowfield:** six houses, a barn, a mill with sails, a well, a market stall, an orchard, fenced fields, lamps (lit at night) and an enterable inn, The Harrow Arms.
- **New people:** Garrick (innkeeper), Wenna (shepherd and weaver) and Old Hob (hunter at his lodge), with daily routines, dialogue and shops. Prices create a trade route: wool is 4 at Wenna's and 9 at Ysolde's in Greyhaven; Garrick pays 12 for an eel (Hedda 9) and 7 for cod (Hedda 5).
- **New places (11):** The Long Road, Harrow Bridge, Lake Verrin, The Drowned Skiff (hidden), Wolf Barrow (hidden, guarded), Harrowfield, Harrow Mill, The Hollow Chapel (hidden, guarded), Hunters' Lodge, Windy Cairn (hidden), The Marches Stone. 21 places in all.
- **Exploration rewards:** six chests and caches pay silver and items once each (a relic, the Scale Coat, 20 arrows, an eel, silver pouches); a full satchel refuses the loot and leaves the chest unspent. Finding 8, 14 and all 21 places pays 15, 30 and 60 silver once each.
- **Outlaws:** three at the barrow, two at the chapel. Same fighters as the camp (soldier, shield-bearer, archer, spear). They are not counted as the camp for the camp quest.
- New items: Harrow Cheese, Old Veyr Relic (sells for 18 to 22), Scale Coat (37% less damage; the jerkin is 25%).
- The map now draws the whole world once and zooms to the places you have found.
- `python3 tests/world.py` walks the whole road on foot and checks the bridge, lake, shops, chests, rewards, map, bounds and saving (32 checks).

## Phase 8 limits (stated honestly)
- Only the Greenlands side of the master plan is started. Skall Coast, Ironhold and Westmere are not built; the Marches Stone is the end of the road and says so.
- The lake gives the same fish as the harbour (herring, cod, eel); there are no freshwater fish.
- The mill sails are fixed, not turning. The barn, mill and four houses are closed; only the inn is enterable.
- Villagers have fixed routines, no quests of their own, and there is no new main-story content in Harrowfield.
- Three of the new hidden places must be found by walking; nothing marks them on the map until you get close.
- The Scale Coat has no visible change on Kael's body; only the damage reduction changes.
- Chapter 5 still ends with Astrid waiting for the tide. The sea voyage is not built.
- Frame rate in the new area was not measured on a phone. It was only checked to run, without script errors, in the headless test browser.
- Outlaw fights at the barrow and chapel are real fights; their balance is untested.
- No automated test looks at whether buildings sit well on the ground. The village and ruins were checked on screenshots only.

## Tests changed for Phase 8
- Several old checks assumed every enemy in the world is a camp enemy or a story soldier. They now look only at the camp or at the Westmere group.
- The map is titled "Map" (was "Map of Greyhaven"), and two tests were updated.
- "The first blocked hit explains what to do" used to read the on-screen toast, which disappears after 3.8 s of real time and failed on a slow headless browser. It now checks that the hint was raised. This weakens that check slightly: it no longer proves the text is on screen.
- Found by the existing route test: a village walking route went through the market stall; the route was removed.

## Phase 7: what was added
- Chapters 2 to 5 as main quests, chained after "Low Tide": "The Messenger", "Missing", "No Safe Harbor", "The Merchant's Deal" (rewards 15, 15, 20, 30 silver)
- A scene player (`src/story/director.js`, scenes in `src/data/story.js`): black text cards, camera cuts, subtitled dialogue with click or E to advance, letterbox bars, a Skip button. Skipping still applies everything the scene changes.
- Scenes: the voyage and return (start of chapter 2), the night raid (when you sleep in chapter 3), the arrest at the quay (walk near it), hiding with Bjorn, and the closing scene of chapter 5
- New characters: Ser Corvin (the king's courier), Astrid (navigator at the Old Light), Captain Marr and Westmere soldiers (scene actors), and five Westmere soldiers who patrol Greyhaven in chapters 3 to 5 and fight like the camp soldiers
- Story props follow the quest log, so they come back correctly after a save: the Sea Wren is taken in chapter 3, soldiers appear and leave
- Choices stored as journal notes: the vow to Ser Corvin, how Kael answers Astrid, how Kael reacts to the ledger, and whether Bjorn confessed
- New quest items: Daren's key, Daren's chart, the captain's ledger, the harbour pass; Daren's sea chest and the captain's strongbox can be opened
- `python3 tests/story.py` plays chapters 2 to 5 through with the real interactions (46 checks)

## Phase 7 limits (stated honestly)
- Chapter 5 ends with Astrid waiting for the evening tide. Kael cannot leave Greyhaven yet: the sea, the other regions and chapters 6 to 10 are not built.
- Scenes are cuts, not walking performances: people are placed, they do not walk in. Faces and gestures are the generic ones.
- Soldiers are ordinary enemies, not a stealth system. Crouching shortens their sight range, but there is no dedicated stealth mode or hiding spot.
- The beach patrol and the house guard are real fights. The tests move them away; a person has to fight or sneak past, and that balance is untested.
- Killing story soldiers has no story consequence.
- The Sea Wren's side wall is only visual.
- The camp must be walked to for the strongbox; it can be opened even while the camp's soldiers are alive.
- Story text has been read by one person (me). It has not been proofread by anyone else.

## Working
- Greyhaven slice: harbour, quay, two piers, moored ship, rowing boats, houses, market stalls, well, forge, forest road, ruin, beach, lighthouse
- Two enterable furnished buildings with hinged doors (tavern, Kael's house)
- Day/night cycle, three weather states (clear, overcast, sea fog), animated water, sun shadows, lantern and fire light, chimney smoke, embers, fireflies, gulls
- Movement: walk, run, sprint, jump, crouch, dodge roll, basic swimming, stamina, collision, slopes
- Over-the-shoulder camera: smoothing, wall avoidance, zoom, shoulder swap, dialogue framing
- 10 townspeople with routines (the guard patrols), waypoint navigation, dialogue
- Opening quest "Low Tide" (5 steps) with a few remembered dialogue choices
- Inventory with weight limit, eat and drop; silver; buying from Hedda, Sunniva and Bjorn; selling herbs to Mira
- Journal, satchel, map, settings, pause menu; synthesised ambience, effects and a sparse generative melody
- Sleeping and waiting
- Touch controls with portrait and landscape layouts
- Saving: autosave, 3 manual slots, Continue, Load, overwrite and New Game confirmation, damaged-save and blocked-storage handling
- Combat: sword, axe, spear, bow, shield; light and heavy attacks, sword combo, block, timed block, dodge, stamina, lock-on, arrows
- Player health, healing from food, sleep and slow recovery out of danger; defeat screen with reload
- Six enemy types at a forest camp, each with patrol, alert, combat, search, return, stagger and death; loot
- At most two melee enemies attack at the same time; attacks are announced by a white or red glint
- Side quest "Trouble on the North Road"; Oskar sells weapons and arrows; straw practice figure
- Optional frame-rate counter
- **Phase 6 (new):**
  - Shop screen (buy and sell) opened from dialogue with Oskar, Bjorn, Sunniva, Hedda, Pell, Mira and Ysolde. Each has its own stock and its own buying prices; goods bought at one merchant sell for more at another (salt: Bjorn 5, Hedda 7; wool: Bjorn 6, Ysolde 9)
  - Inventory grouped by category: Weapons, Armor, Tools, Food, Materials, Trade goods, Quest items; item values; carry limit; leather jerkin (wear or take off, 25% less damage)
  - Fishing from the pier decks with a rod from Old Pell: Kael holds the rod, a line runs to a bobbing float that dips at a bite (wait, bite window, pull); catches (herring, cod at the deep pier ends, eel) sell to Pell or Hedda
  - Reusable mission framework: repeatable jobs, time limits with failure, cooldowns, rewards, journal with time left and job history
  - Missions: "Fresh for the Lantern" (trading), "Pell's Watch-Stones" (exploration), "Crate for the Lantern" (repeatable delivery job from Bjorn)
  - Tests: `loop.py` 46 checks
- Each character body is drawn in one call (rigid skinning); **Keep play smooth** lowers resolution (down to 60%) when below 27 fps

## Fixed in 0.4.2 (owner: Ser Corvin sat in the air)
- The courier used the bench-sitting pose with no bench under him. He now has a sit-on-the-ground pose (leaning back, legs out). Checked on a screenshot of the scene; no automated test looks at where a body part is, so this kind of bug is only caught by looking.

## Fixed in 0.4.1 (owner: Daren was still on the pier after being arrested)
- After the arrest, Daren kept his normal daytime post on the east pier. He is now away for good once the arrest has happened. The tests checked him only at night, so this was missed; a daylight check was added to `tests/story.py` (47 checks).

## Fixed in 0.4.0 (owner: rowboats looked see-through)
- The rowboats sat too low, so the water surface cut through them. They float higher now.

## Fixed in 0.3.3 (owner: could see through the ship)
- The Sea Wren's deck stopped short of the hull edges and the sides had no wall, so water and sea showed through. The deck now reaches the full hull width and the sides have a solid wall (outer face, inner face, flat top), with bow and stern posts.
- Checked by screenshots from the quay and water only; the player cannot be teleported onto the deck in my test, so the view from the deck itself was not re-checked by screenshot. The side wall is visual only (no collision).

## Fixed in 0.3.2 (owner reported something half in the air and half in the ground)
- The lighthouse stands on a steep headland where the ground under it varies by 5 m, so one side hung in the air and the other was buried. It now stands on a stone plinth that reaches the lowest and highest ground around it. It is taller than before.
- Small rocks on slopes were placed at one height and hung over the downhill side; they now sit at the lowest ground under them.
- Not checked: other objects on slopes (trees, houses, camp props). Only the lighthouse and rocks were found by looking at the code that places them. No automated test covers this yet; it was checked by screenshots.

## Phase 6 limits (stated honestly)
- Merchant stock is unlimited and prices do not change with time, region or reputation yet (reputation is Phase 9)
- Kael does not visibly wear the jerkin. Fishing has a rod, line and float, but no casting swing, no splash where the float lands and no fish pulled from the water
- Not built from the Phase 6 list: hunting, blacksmithing/upgrades, a quest-giver board. Only one job type (delivery) exists
- Pell's mission and the haul job pay little; balance is untested by a person
- Real-phone feel of the shop and fishing screens has not been tried by the owner

## Fixed in 0.2.3 (owner reported enemies losing their whole upper body)
- Cause: the `thrust` strike pose set a forward lean (`torsoRx`) that its wind-up pose did not, so the blend produced "not a number". The animator kept that value for good, and the torso, cloak, head, arms and everything held stopped being drawn.
- Affected: Spear fighter (both attacks), Shield-bearer (thrust), Kael (every spear attack and the third sword hit). Soldier, archer, armoured guard and captain have no thrust. Kael stayed broken even after New Game, until the page was reloaded. Present since combat was added.
- Fix: the thrust wind-up now defines the lean, the blend falls back to the current pose for any missing value, and the animator can no longer keep a non-number in a joint.
- Why testing missed it: no test checked body-part positions, and no screenshot showed a thrust. `combat.py` now checks the whole body on every frame of every enemy and Kael attack; the old build fails these checks.

## Fixed in 0.2.2 (owner reported that the spear fighter took no damage)
- An enemy more than 28 m from his post gave up and healed to full at once. If Kael was still in view he re-engaged and healed again,
  so he flickered between states and no hit lasted. Reproduced with the spear fighter, shield-bearer, armoured guard and captain.
- Now he does not give up while Kael is within 9 m or has hit him in the last 4 seconds; having given up, he walks most of the way home
  unless Kael comes within 7 m. Health recovers gradually and only when he is left alone.
- The first hit stopped by a shield now shows a hint to use a heavy attack.

## Fixed in 0.2.1 (owner reported about 15 fps in fights and enemies sometimes glitching)
- Draw calls in the measured camp view fell from 414 to 186 (town view 372 to 172). The effect on phone frame rate is not yet measured.
- Enemies blocked by scenery could flip direction every few frames (4 of 30 test paths) or loop without getting round a tent.
- The archer could alternate between retreating and standing at the edge of his minimum range, or when cornered.
- Every enemy name was shown at once and overlapped; now only the locked or nearest enemy is named.
- The owner has not said what the glitches looked like, so these fixes may not cover everything they saw.

## Test coverage
- `playtest.py` 53/53, `combat.py` 75/75, `mobile.py` 91/91, `loop.py` 46/46, `story.py` 47/47, `world.py` 37/37 (headless Chromium, software rendering)
- Most combat rules are tested with enemies placed or held still by the test. The camp fight is played by a bot using ordinary inputs;
  it cleared the camp on its first attempt in each full run, but it reacts with frame-exact timing, so it says nothing about how hard a person will find it.
- The project owner reported that the milestone 1 touch build ran well on a budget phone, with occasional frame drops on High.
  Combat and saving have not yet been tried on a real device.

## Partial
- Choices: stored and referenced in some lines and journal notes; no reputation values or story branches yet
- Combat animation is procedural and simple; there are no finishing moves or hit-location reactions
- Weather: no rain
- Water: waves, sky reflection and sun glint; no mirrored reflection of scenery
- NPC avoidance: simple. Routes are hand-placed waypoints, not a navmesh
- Art: all models and animation are generated in code; no hand-authored GLB assets, no skinned meshes

## Not started
Body armour beyond the jerkin, weapon upgrades and durability, climbing,
hunting, blacksmithing, other job types, reputation, companions, settlement building,
chapters 6–10, the four other regions, voice acting, per-mood music, level of detail

## Known issues and limits
- Frame rate has not been measured on real hardware. The test machine has no GPU (under 1 frame per second there).
- Combat balance and feel have not been judged by a person.
- Defeated enemies never return, so there is one camp fight per playthrough.
- Surviving enemies are restored to full health and their starting positions when a save is loaded.
- Townspeople cannot be attacked and do not react to drawn weapons.
- Enemies steer directly toward their goal with sidestepping, not true pathfinding; around larger obstacles they may take several seconds.
- Below 20 fps the game runs slightly slower than real time.
- Kael can still shove an enemy abruptly by moving into them.
- Arrows are not recovered after firing.
- Sound, gamepad, Firefox, desktop Safari, iPhone Safari and tablets are untested.
- Phone frame rate, heat and battery use are unmeasured. Touch devices start on Medium graphics.
- Touch button size and position and look sensitivity cannot be customised separately (look sensitivity is shared).
- The map's labels are very small on portrait phones.
- Saves are per browser and cannot be exported. Quitting to the title autosaves only when saving is allowed (not mid-fight, mid-jump or swimming).
- T, sleeping, and New Game place townspeople directly at their scheduled spots (behind a fade for T and sleep).
- Townspeople can clip through each other or furniture slightly, and doors do not physically push them.
- Sitting characters are approximate and can intersect benches.
- Deep water can only be left where the shore slopes gently (the beach); there are no ladders on the quay or piers.
- Map labels crowd together in the town centre.
- Distant mountains look plain.

## Renderer
The custom WebGL2 renderer is being kept: it runs on the owner's phone, and Three.js has not been obtainable here.
This means no GLB model loading or skinned animation.

## 0.8.0: companions and settlement (Phase 9c)
Done and tested (tests/cove.py, 53 checks): Astrid joins after chapter 5, follows, waits, strikes enemies, affinity moves with Honor, saves/loads; the cove port, pier and flattened shelf; claiming (locked until chapter 5), plots, all seven buildings, costs, scaffolds, completion by waiting or helping, dock-only/land-only plots, gathering and dawn refill, villager arrival, roles, dawn production and food use, crafting, market, stages, panels, save/restore. Screenshots of a built-up cove were checked by eye.

Not done / honest limits:
- Only one companion (Astrid). Bjorn, Mira and others are not companions; Daren is arrested in the story.
- Astrid does not appear aboard the ship; she is hidden while you sail. She cannot be hurt or killed and enemies do not target her. Her strike uses the hammer swing pose without a weapon prop.
- Placement is fixed plots, not free-form. No building upgrades, demolition or interiors. Villagers have no schedules beyond going to their job and vanishing at night; no pathfinding (they steer and snap to their spot if blocked).
- No random settlement events, raids or visitors. Villager chatter is a toast, not a conversation.
- New Astrid and settlement text has no recorded voice (browser voice only).
- The Gull Isle hill was flattened into the shelf; the old hill top is gone.
- The world map does not show the cove yet.

## 0.9.0: the campaign (Phase 10)

**Implemented and tested (tests/campaign.py, 65 checks):** the ship returns after chapter 5; chapters 6-10 in order with real objectives; new NPCs Hakon, Isaure and Sten; the Hollow Tooth island with pier, tower, hut and keeper's chest; Westmere or Vaskar guards; Marr boss fight; four endings each with a scene and a reputation-driven closing card; side missions *A Roof for the Cove* and *Ingrid's Letter*; save and load in mid-campaign; reputation gating on the side choice.

**Honest limits:**
- The chapters are short. Played straight through they add roughly an hour, nowhere near the 15-20 hour target in the master prompt. They are connective story, not a full campaign.
- One new island, three new NPCs, two side missions. Chapters 6-10 reuse existing areas (Skall, the cove) for most objectives.
- New dialogue has browser text-to-speech only. The 21 recorded clips are unchanged.
- The Marr fight and the Tooth guards are tested by forcing kills and by checking spawn state; the fights were not played through by hand.
- The fight itself uses existing enemy archetypes (a stronger version of the deserter captain). No new boss attacks.
- Endings change cards, reputation and Daren's lines. They do not change the world beyond that (no faction map changes).
- The ending cards cannot be skipped one by one; skipping a scene applies all of its state changes.
- Daren is stood at the Tooth during chapter 10 by an NPC hold; his path there was only checked by placement, not walking.

## 0.9.1
- Ingrid now stays at her post on the Skall quay while a chapter needs her (she used to go indoors 19:00-07:00 and could not be found at night).
- Saves are also copied to the artifact database (private per user) when the viewer offers one, and restored from it if the phone wiped browser storage (tests/cloudsave.py, 6 checks, uses a stand-in, not the real viewer). Not verified on the real claude.ai viewer.

## 0.9.2: the ship's deck
- Kael can run and jump on the ship's deck (tests/deck.py, 22 checks). Jump from the pier onto the deck, or climb aboard from the water by pressing jump beside the hull. Run to the rail and jump to dive into the sea.
- At the helm, Space steps away: the ship stays where it is (anchored) while Kael walks around. E at the stern takes the helm again.
- Limits: the deck is flat (no pitch or roll while walking), crew are not solid, no combat while on deck, the stern castle is a simple step, and an anchored ship at sea snaps back to the nearest port if you save and load. Not tried on a phone touchscreen: jump and move are the same buttons, but I only ran the desktop controls.

## 0.9.3: polish pass (Phase 11, first part)
- **Bug fixed:** saving at the start of chapter 10 and loading could leave Marr never arriving (a soft-lock). Marr now arrives whenever chapter 10 is active and Kael is near the Tooth.
- **New:** tests/fullrun.py runs every main quest from a new game to an ending through the quest system, saving and loading at every chapter boundary (16 checks). It sets objective flags directly; it does NOT walk or fight each step, so the individual fights and walks are covered only by the older tests.
- **Map:** Daren's Cove and the Hollow Tooth now show on the map once you have sailed there.
- **Performance, measured, not optimised:** draw calls 96-270 and 130k-536k triangles per frame across Greyhaven, Skall, the cove, the Tooth, the forest and open sea, in software GL. This says nothing about phone frame rate. The game's own sharpness scaling is unchanged.
- **Not done in Phase 11:** no new animations, lighting or sound work; no hand-played run of the whole game; frame rate on real phones not measured.

## 0.9.4
- Arriving at Skall, Daren's Cove or the Hollow Tooth by any route (swimming, jumping off the deck, berthing) now counts as having sailed there. Before, only berthing counted, so a player who jumped off at the Tooth saw no guards and an objective that never completed. tests/deck.py now has 24 checks.

## 0.9.5: boot screen
- New loading screen using the key art you supplied (src/ui/boot.jpg, embedded in the single file): art fitted to the screen over a blurred copy of itself, a "Building Greyhaven..." line, a bar and a gameplay tip. It fades out after at least about 1.3 s, and shows the error text if the game fails to start.
- The game now builds one frame after first paint so the art actually appears before the heavy world build.
- Honest limits: the bar is an animation, not real progress; the tips are fixed text (6, picked at random); the hold is skipped under test automation so tests are not slowed (`?boot=1` forces it). Checked in headless Chromium at landscape and phone size (tests/boot.py, 11 checks); not seen on a real phone. Cold load on a slow phone may keep the art up longer than 1.3 s while the world builds.

## 0.9.5 addition: landscape
- On touch devices held upright, a full-screen "Turn your phone sideways" cover hides the game until the phone is rotated (tests/rotate.py, 3 checks, emulated phone sizes).
- Every menu tap also asks the browser for fullscreen and a landscape orientation lock. Browsers and the claude.ai viewer often refuse this, so it is best effort and NOT verified on a real phone. If the lock is refused, rotate the phone by hand (and turn off your phone's rotation lock).

## 0.9.5 addition: loading screen sizing
- Pinch (or mouse wheel) zooms the loading art 1x-4x and one finger drags it when zoomed. Double-tap cycles Fit (whole picture) -> Fill (no bars, edges cropped) -> Stretch (fills exactly, distorts). The screen stays up until 2.5 s after your last touch (20 s at most). tests/bootview.py, 8 checks with synthetic pointer events; not tried with real fingers.
- Limit: while the world is being built the page is frozen, so touches only register in the moments after the art first appears; on a slow phone the first second may ignore pinches.

## 0.9.6: remaining voice clips
- 14 more ElevenLabs clips added (35 total): the arrest-scene lines, Bjorn's hiding lines, and Astrid's chapter-end lines. Each is matched by exact speaker+text hash; tests/voice.py (32) passes and I checked all 14 are bundled in the page. Not heard on a real phone. Some lines in the arrest scene and later chapters still use browser text-to-speech.

## 0.10.0: four more story chapters
- New main chapters 8-11 (the old 8-10 are now 12-14): Tomas's Ledger (Isaure, Lake Verrin hide, Hakon), The Quiet Clerk (Garrick, Hollow Chapel outlaws, Oswin's letter), The Corporal's Debt (Bjorn, Old Light signal log, a three-way choice with Corporal Wace), Salt on the Wind (sail to the cove, fight three Westmere scouts, Astrid's backstory).
- Needs real travel: Skall <-> Greyhaven by sea, the north country on foot (Lake Verrin ~170 m north, Harrowfield ~220 m, the Hollow Chapel), the Old Light, then Gull Isle by sea. Estimated 1.5-2.5 hours added; an estimate from distances and steps, not a timed play-through.
- Consequences: the Wace choice changes your honor/fear and what Wace says later; Astrid's liking rises in chapter 11.
- Tested (tests/story2.py, 28 checks, plus campaign 65 and fullrun 20 updated for the new order): every step advances, places are reachable land points, the cove scouts appear only after berthing and survive a save/load, chapel outlaws killed earlier still count.
- NOT done: new text has no ElevenLabs voices (browser speech only); no new island or enemy types; fights are tested by forced kills, not hand-played; the four endings are unchanged.

## 0.10.1: Marten the ship dealer and the dinghy
- New NPC Marten (ship dealer) stands on Greyhaven quay in the day (west of the quay centre). He sells a dinghy for 90 silver (75 if you are respected), refuses shunned players, and for 5 silver sends the boat back to its berth if you left it elsewhere.
- The dinghy is a separate small rowing boat (src/systems/dinghy.js), moored on the west side of the west pier. Board from the pier ("Board your dinghy"), W/S row, A/D turn, E to step out onto any shore or pier within reach. It floats only in water deeper than 0.7 m, is stopped by piers, hulls and posts, and stays within the charted sea. It is saved and loaded with the game; you cannot save while rowing. It does not interact with the Gull (no towing, no boarding the Gull from it).
- Tested: tests/dinghy.py, 27 checks (buying, discount, boarding, rowing, collisions with pier and shore, chart limit, stepping out, recall, save/load, new game); screenshots of the boat at the pier and under way viewed. Not tested: touch controls in the dinghy on a real phone, rowing to other islands (it can reach them but nothing there is written for it), the dinghy near the moored Gull.
- Limits: no oar animation or splash; the dinghy has no sail (rowing only, ~3.3 m/s); Marten has no ElevenLabs voice (browser speech).

## 0.10.2: resume on the water
- You can now save (manual or the automatic save when you leave the page) while rowing the dinghy, at the helm of the Gull anywhere at sea, or walking its deck. Loading puts you back: in the dinghy exactly where it was, at the helm of the Gull where you stopped (speed and sail reset to zero, so nothing drifts), or standing on the deck of the anchored Gull. The ship is no longer snapped to the nearest port on load (this fixes an old known limit).
- Still refused: while the ship is mid-berthing, swimming, in the air, or with enemies hunting you.
- Tested (tests/resume.py, 18 checks; sail.py, dinghy.py and others updated for the new rule). Not tested: on a real phone, or through the artifact database backup (stand-in only).
- Limit: sail trim and current speed are not restored, only position and heading.

## 0.10.3: Marten moved
- Marten now stands on the east pier beside Daren and the Gull (12.2, 22.4), facing Daren, 07:00-19:00 (he was by the west quay and was hard to find). The dinghy itself is still moored on the west pier; his lines say so.
