// Story scenes, the places that start them, and which of the world's story props are present.
// A scene is a list of beats played in order:
//   { card: 'text', t: seconds }                      black card
//   { shot: { eye, look, drift?, fov? }, place?, move?, lines?: [[speaker, text, mood?]], t? }   camera cut with optional dialogue
//   { fn: (g) => {} }                                 changes the game state (also run when a scene is skipped)
// `place` puts people in position: id -> [x, z, yaw, state?]. Ids are NPC ids, 'player', or the extra actors
// marr, s1-s4 (soldiers) and c1-c2 (crew). `move` slides the ship: { ship: [[x0, z0], [x1, z1], seconds] }.

import { CAMP_SCENES, CAMP_TRIGGERS } from './campaign.js';
const K = 'Kael';

export const TRIGGERS = [
  { scene: 'arrest', at: [0, 12.4], r: 12, when: (q) => q.stepIs('missing', 1) },
  { scene: 'bjorn_hide', at: [-11.3, 3.1], r: 4.4, when: (q) => q.stepIs('missing', 2) },
];

/** Westmere soldiers present, by story stage. */
export function soldiersOn(q) {
  if (q.stepIs('missing', 2)) return ['wm_quay', 'wm_shield', 'wm_square'];
  if (q.active.has('no_safe_harbor') || q.active.has('merchants_deal')) return ['wm_quay', 'wm_shield', 'wm_square', 'wm_home', 'wm_beach'];
  return [];
}

/** The Sea Wren is away from the day the soldiers take her. */
export const shipAway = (q) => q.has('saw_arrest') && !q.has('astrid_joined');

export const SCENES = {
  // Chapter 2 begins: the voyage north and the return.
  sail_north: { beats: [
    { card: 'DAWN. The Sea Wren leaves Greyhaven on the ebb, Daren at the tiller and Kael coiling line.', t: 4 },
    { fn: (g) => g.sceneShip(false) },
    { card: 'Three days north, past the Skall rocks, to a cove no chart names.', t: 3.4 },
    { card: 'A man was waiting on the shingle with a hole in his side and a leather case he would not let go of.', t: 4.4 },
    { fn: (g) => { g.env.day += 3; g.env.hour = 19.1; g.env.update(0); g.sceneShip(true); g.teleport(9.4, 13.6, 0.4); g.npcs.settle(g.env, g.quests.holds()); } },
    { card: 'DUSK, THE FOURTH DAY. Greyhaven.', t: 2.6 },
    { shot: { eye: [8.0, 2.2, 14.8], look: [10.2, 1.6, 17.6], drift: [0.03, 0, 0.05] },
      lines: [
        ['Daren', 'Gently! He is lighter than he looks and heavier than he should be.', 'stern'],
        [K, 'He is bleeding on my boots, Daren.', 'sly'],
        ['Daren', 'Then your boots have had worse. Run to the Salt Lantern and fetch Mira. Tell her a sword wound, three days old, and he is still talking.', 'worried'],
        [K, 'Is still talking good?', 'neutral'],
        ['Daren', 'Still talking is the only reason I have not panicked. Go.', 'worried'],
      ] },
    { fn: (g) => { g.teleport(8.6, 16.2, 3.1); g.npcs.settle(g.env, g.quests.holds()); } },
  ] },

  // Chapter 3: the night the soldiers come.
  wake_raid: { beats: [
    { card: 'You fall asleep with a stranger\'s face in your head and Daren\'s silence on top of it.', t: 3.4 },
    { fn: (g) => { g.quests.set('slept_ch3'); g.env.hour = 3.3; g.env.update(0); g.player.stamina = 100; g.combat.health = 100; g.teleport(-20.1, 6.4, 1.5); g.npcs.settle(g.env, g.quests.holds()); } },
    { shot: { eye: [-17.4, 2.7, 3.0], look: [-20.1, 2.2, 6.6] },
      lines: [
        [K, '(Boots. Many of them. A line of torchlight under the door, and a fist on the wood.)', 'worried'],
        ['A voice outside', "In the King's name! Open this door!", 'stern'],
        [K, "(Daren's bed is made. Daren is not in it. You are through the back shutter before the third knock.)", 'worried'],
      ] },
    { fn: (g) => g.teleport(-13.4, 6.8, 1.2) },
  ] },

  arrest: { beats: [
    { fn: (g) => { g.env.hour = Math.min(g.env.hour, 3.6); g.teleport(-4.6, 13.3, Math.PI / 2); } },
    { shot: { eye: [-3.5, 2.2, 12.4], look: [9.5, 1.7, 16.8], drift: [0.05, 0, 0] },
      place: { marr: [7.6, 13.6, 0.6], daren: [10.4, 17.6, 3.14, 'arms'], c1: [9.1, 19.2, 3.14, 'arms'], c2: [11.7, 19.4, 3.14, 'arms'],
        s1: [8.5, 16.7, 0, 'guard'], s2: [11.8, 16.5, 0, 'guard'], s3: [6.2, 12.2, 1.2, 'guard'], s4: [13.2, 13.6, 2.2, 'guard'], wace: [3.4, 13.4, 1.57, 'guard'], player: [-4.6, 13.3, Math.PI / 2] },
      lines: [
        ['Captain Marr', "Greyhaven's watch will stand aside. This warrant is sealed by the Chancellor of Westmere. It covers the ship Sea Wren, her master, her crew and her cargo.", 'stern'],
        ['Corporal Wace', 'On what charge, Captain?', 'worried'],
        ['Captain Marr', 'Smuggling. Sedition. And the killing of a king\'s courier on the Skall road.', 'stern'],
      ] },
    { shot: { eye: [5.2, 1.9, 14.8], look: [10.4, 1.9, 17.6] },
      lines: [
        ['Daren', 'Killed him? We carried him home breathing, Captain. If you had asked a little sooner, you could have thanked us.', 'stern'],
        ['Captain Marr', 'Then where is he?', 'stern'],
        ['Daren', 'He died on the second night. We put him over the side with a prayer. There was nothing else on him worth keeping.', 'neutral'],
        ['Captain Marr', 'A leather case. Sealed. Where?', 'stern'],
        ['Daren', 'Went down with him.', 'neutral'],
      ] },
    { shot: { eye: [10.9, 1.9, 15.9], look: [7.6, 1.9, 13.6] },
      lines: [
        ['Captain Marr', 'You lie well. Your brother, the younger one. Where does he sleep?', 'stern'],
        ['Daren', 'Drunk in the lower town, most nights. Leave him out of it.', 'worried'],
        ['Captain Marr', 'Corporal. Where does the brother sleep?', 'stern'],
        ['Corporal Wace', 'He sailed with the Wren, Captain. I watched him go aboard myself.', 'neutral'],
        ['Captain Marr', '...Search the houses by the harbour anyway. Quietly. Bind the prisoners and bring the ship round.', 'stern'],
      ] },
    { shot: { eye: [-2.7, 3.0, 14.9], look: [-4.7, 2.8, 13.3] },
      lines: [
        [K, '(Behind the barrels, you stop breathing. Daren looks straight at you across the quay, and shakes his head. Once.)', 'worried'],
        [K, '(Then he looks away, as if he has never seen you in his life.)', 'worried'],
      ] },
    { shot: { eye: [2.5, 3.2, 14.2], look: [14.6, 2.0, 25.5] },
      place: { daren: [11.2, 24.0, 3.14, 'arms'], c1: [10.4, 25.2, 3.14, 'arms'], c2: [11.9, 25.2, 3.14, 'arms'], s1: [10.8, 22.4, 0, 'guard'], s2: [12.0, 22.6, 0, 'guard'], marr: [7.6, 13.6, 0.4] },
      move: { ship: [[15.3, 29], [17, 86], 18] },
      lines: [
        [K, '(The Sea Wren slides out of the lamplight with your brother aboard. Wace does not look your way once.)', 'worried'],
        ['Captain Marr', 'Three of you stay. Find the brother. Quietly if you can, loudly if you must.', 'stern'],
      ] },
    { fn: (g) => { g.quests.set('saw_arrest'); g.teleport(-8.2, 13.2, 3.1); } },
  ] },

  bjorn_hide: { beats: [
    { card: 'A hand closes on your collar.', t: 2.2 },
    { fn: (g) => { g.teleport(-9.4, 4.6, 0.2); g.combat.resetGroup('wm'); g.env.update(0); } },
    { shot: { eye: [-10.4, 2.6, 6.6], look: [-11.2, 2.4, 3.1] },
      lines: [
        ['Bjorn', 'Not a sound. Down behind the cart. Count to three hundred and stop breathing.', 'stern'],
        [K, 'Bjorn, they took Daren. The whole crew.', 'worried'],
        ['Bjorn', 'I watched. I carried a spear for a crown for ten years, and I know what a warrant like that costs. Nobody sends forty men in the night for smuggling.', 'neutral'],
        [K, "He locked his chest. He asked Mira how long a sword wound can wait. He knew they were coming.", 'worried'],
        ['Bjorn', 'Then he left you something. Go to Mira in the morning and ask what. And keep your head down and your hands empty. A man with empty hands is only a fisherman.', 'neutral'],
      ] },
    { card: 'DAWN, THE SECOND DAY. Bjorn\'s hay cart carries you north under a tarpaulin, as far as Mira\'s garden.', t: 4 },
    { fn: (g) => { g.env.day += 1; g.env.hour = 6.4; g.env.update(0); g.quests.set('hidden_with_bjorn'); g.teleport(-9.6, -14.2, 4.7); g.npcs.settle(g.env, g.quests.holds()); } },
  ] },

  ch5_end: { beats: [
    { card: 'EVENING. The Old Light.', t: 2.4 },
    { fn: (g) => { g.env.hour = 18.4; g.env.update(0); g.teleport(-54.2, 20.4, -0.6); g.npcs.settle(g.env, g.quests.holds()); } },
    { shot: { eye: [-52.2, 3.2, 19.0], look: [-55.0, 2.9, 22.0] }, place: { astrid: [-55.6, 22.4, 2.3] },
      lines: [
        ['Astrid', 'The Gull is stocked and the tide turns at dusk tomorrow. Say your goodbyes, buy what you will need, and be here before the lamp is lit.', 'neutral'],
        [K, 'You make it sound like I might come back.', 'sly'],
        ['Astrid', 'I make it sound like you might want to. Your brother drew a cove on a chart and trusted you with it. That is not nothing.', 'warm'],
      ] },
    { card: 'END OF CHAPTER 5. Astrid sails with you now. "Across Veyr", the road beyond Greyhaven, comes with the world expansion and is not in this build. the cove on Gull Isle that Daren circled is yours to settle.', t: 6 },
    { fn: (g) => { g.npcs.settle(g.env, g.quests.holds()); g.companions.join('astrid'); g.applyStory(); } },
  ] },
};
Object.assign(SCENES, CAMP_SCENES);
TRIGGERS.push(...CAMP_TRIGGERS);
