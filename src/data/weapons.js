// Combat tuning. Times are in seconds. An attack runs windup -> active (can hit) -> recover.
const A = (o) => ({ windup: 0.2, active: 0.12, recover: 0.3, dmg: 10, reach: 2.0, arc: 1.7, stamina: 10, style: 'slash', heavy: false, unblockable: false, lunge: 1.2, ...o });

export const WEAPONS = {
  sword: { name: 'Sword', shield: true, combo: [
    A({ windup: 0.2, recover: 0.28, dmg: 18, reach: 2.05, stamina: 11, style: 'slash' }),
    A({ windup: 0.18, recover: 0.28, dmg: 19, reach: 2.05, stamina: 11, style: 'backslash' }),
    A({ windup: 0.28, recover: 0.42, dmg: 26, reach: 2.15, stamina: 14, style: 'thrust', arc: 1.0 })],
    heavy: A({ windup: 0.48, active: 0.14, recover: 0.42, dmg: 36, reach: 2.15, arc: 1.5, stamina: 24, style: 'overhead', heavy: true }) },
  axe: { name: 'Axe', shield: true, combo: [
    A({ windup: 0.3, recover: 0.36, dmg: 25, reach: 1.9, stamina: 15, style: 'slash' }),
    A({ windup: 0.3, recover: 0.44, dmg: 28, reach: 1.9, stamina: 16, style: 'backslash' })],
    heavy: A({ windup: 0.62, active: 0.14, recover: 0.5, dmg: 50, reach: 1.95, arc: 1.4, stamina: 30, style: 'overhead', heavy: true }) },
  spear: { name: 'Spear', shield: false, combo: [
    A({ windup: 0.24, recover: 0.32, dmg: 17, reach: 2.9, arc: 0.7, stamina: 11, style: 'thrust' }),
    A({ windup: 0.2, recover: 0.4, dmg: 20, reach: 2.9, arc: 0.7, stamina: 12, style: 'thrust' })],
    heavy: A({ windup: 0.55, active: 0.16, recover: 0.5, dmg: 34, reach: 3.2, arc: 0.8, stamina: 25, style: 'thrust', heavy: true, lunge: 4 }) },
  bow: { name: 'Bow', shield: false, ranged: true, drawTime: 0.9, minDraw: 0.35, minDmg: 12, maxDmg: 34, stamina: 9 },
};
export const WEAPON_ORDER = ['sword', 'axe', 'spear', 'bow'];

const E = (o) => A({ windup: 0.65, active: 0.14, recover: 0.7, lunge: 1.6, ...o });

/** Enemy archetypes. `attacks` are picked by weight; `chain` is how many can follow one another. */
export const ARCHETYPES = {
  soldier: { name: 'Deserter', look: 'soldier', hp: 62, speed: 3.3, weapon: 'sword', range: 1.75, cooldown: [1.3, 2.4], chain: 2,
    attacks: [{ w: 3, a: E({ dmg: 11, style: 'slash', windup: 0.62 }) }, { w: 1, a: E({ dmg: 14, style: 'backslash', windup: 0.55 }) }], loot: { silver: 6 } },
  shield: { name: 'Shield-bearer', look: 'shieldman', hp: 70, speed: 2.8, weapon: 'sword', shield: true, blocks: 'shield', range: 1.65, cooldown: [1.8, 3.0], chain: 1,
    attacks: [{ w: 3, a: E({ dmg: 12, style: 'thrust', arc: 1.1, windup: 0.62 }) }, { w: 1, a: E({ dmg: 15, style: 'slash', windup: 0.78 }) }], loot: { silver: 8 } },
  spear: { name: 'Spear fighter', look: 'spearman', hp: 58, speed: 3.2, weapon: 'spear', range: 2.55, minRange: 1.7, cooldown: [1.4, 2.5], chain: 1,
    attacks: [{ w: 3, a: E({ dmg: 13, style: 'thrust', reach: 2.9, arc: 0.7, windup: 0.66 }) }, { w: 1, a: E({ dmg: 22, style: 'thrust', reach: 3.2, arc: 0.7, windup: 0.9, recover: 0.95, unblockable: true, lunge: 5 }) }], loot: { silver: 5, item: 'spear' } },
  archer: { name: 'Archer', look: 'archer', hp: 42, speed: 3.4, weapon: 'bow', ranged: true, range: 11, minRange: 6, cooldown: [1.5, 2.6], chain: 1, arrowDamage: 13, drawTime: 1.15,
    attacks: [{ w: 1, a: E({ dmg: 6, style: 'shove', reach: 1.5, windup: 0.45, recover: 0.7 }) }], loot: { silver: 4, item: 'bow', extra: ['arrows', 14] } },
  guard: { name: 'Armoured guard', look: 'ironguard', hp: 125, speed: 2.35, weapon: 'axe', range: 1.75, cooldown: [1.7, 2.8], chain: 1, lightArmour: 0.5, poise: 1,
    attacks: [{ w: 2, a: E({ dmg: 19, style: 'slash', windup: 0.75, recover: 0.85 }) }, { w: 1, a: E({ dmg: 30, style: 'overhead', windup: 0.95, recover: 1.1, unblockable: true }) }], loot: { silver: 12, item: 'axe' } },
  elite: { name: 'Captain Varric', look: 'captain', hp: 150, speed: 3.7, weapon: 'sword', blocks: 'parry', parryChance: 0.4, dodges: 0.35, range: 1.85, cooldown: [0.9, 1.8], chain: 3, poise: 0.5,
    attacks: [{ w: 3, a: E({ dmg: 13, style: 'slash', windup: 0.52, recover: 0.5 }) }, { w: 2, a: E({ dmg: 13, style: 'backslash', windup: 0.46, recover: 0.5 }) }, { w: 1.2, a: E({ dmg: 26, style: 'overhead', windup: 0.82, recover: 0.95, unblockable: true }) }], loot: { silver: 25, item: 'arrows', count: 6 } },
};

// The soldiers who come for Kael's family. They are dormant until the story calls for them (see data/story.js).
ARCHETYPES.wsoldier = { ...ARCHETYPES.soldier, name: 'Westmere soldier', look: 'westmere', loot: { silver: 7 } };
ARCHETYPES.wshield = { ...ARCHETYPES.shield, name: 'Westmere shield-bearer', look: 'westmereShield', loot: { silver: 9 } };
ARCHETYPES.wspear = { ...ARCHETYPES.spear, name: 'Westmere spearman', look: 'westmereSpear', loot: { silver: 6 } };

ARCHETYPES.vraider = { ...ARCHETYPES.soldier, name: 'Vaskar raider', look: 'vaskar', loot: { silver: 8 } };
ARCHETYPES.marrboss = { ...ARCHETYPES.elite, name: 'Captain Marr', look: 'marr', hp: 230, loot: { silver: 40 } };

export const CAMP = { x: 26, z: -62 };
export const SPAWNS = [
  { id: 'camp_soldier', type: 'soldier', route: [[18, -56.5], [21.5, -61]] },
  { id: 'camp_shield', type: 'shield', route: [[24.5, -57], [29, -58.5]] },
  { id: 'camp_spear', type: 'spear', route: [[22, -66], [28, -67]] },
  { id: 'camp_archer', type: 'archer', route: [[31.5, -63]], face: -1.2 },
  { id: 'camp_guard', type: 'guard', route: [[28.5, -62.5]], face: -1.0 },
  { id: 'camp_elite', type: 'elite', route: [[30.5, -68], [32, -66]] },
  // Phase 8: outlaws at Wolf Barrow and the Hollow Chapel
  { id: 'barrow_a', type: 'soldier', group: 'wild', route: [[-69, -146], [-69, -154]] },
  { id: 'barrow_b', type: 'shield', group: 'wild', route: [[-67, -150]] , face: 1.57 },
  { id: 'barrow_c', type: 'archer', group: 'wild', route: [[-63, -153]], face: 1.4 },
  { id: 'chapel_a', type: 'soldier', group: 'wild', route: [[-58, -224], [-54, -229]] },
  { id: 'chapel_b', type: 'spear', group: 'wild', route: [[-63, -231], [-62, -226]] },
  { id: 'wm_quay', type: 'wsoldier', group: 'wm', dormant: true, route: [[6, 10], [2, 6]] },
  { id: 'wm_shield', type: 'wshield', group: 'wm', dormant: true, route: [[-3, 13.5], [-6, 9]] },
  { id: 'wm_square', type: 'wspear', group: 'wm', dormant: true, route: [[3.5, 2], [-2, -1]] },
  { id: 'wm_home', type: 'wsoldier', group: 'wm', dormant: true, route: [[-12.5, 1.8], [-13, 7.5]] },
  { id: 'tooth_a', type: 'wsoldier', group: 'tooth', dormant: true, route: [[-57, 380], [-63, 380]] },
  { id: 'tooth_b', type: 'wshield', group: 'tooth', dormant: true, route: [[-53, 377]], face: 3.14 },
  { id: 'tooth_c', type: 'wspear', group: 'tooth', dormant: true, route: [[-66, 379], [-65, 376]] },
  { id: 'toothv_a', type: 'vraider', group: 'tooth_v', dormant: true, route: [[-57, 380], [-63, 380]] },
  { id: 'toothv_b', type: 'vraider', group: 'tooth_v', dormant: true, route: [[-53, 377]], face: 3.14 },
  { id: 'toothv_c', type: 'vraider', group: 'tooth_v', dormant: true, route: [[-66, 379], [-65, 376]] },
  { id: 'tooth_marr', type: 'marrboss', group: 'tooth_boss', dormant: true, route: [[-60, 371], [-56, 374]] },
  { id: 'tooth_e1', type: 'wsoldier', group: 'tooth_boss', dormant: true, route: [[-64, 372]] },
  { id: 'tooth_e2', type: 'wspear', group: 'tooth_boss', dormant: true, route: [[-55, 371]] },
  { id: 'wm_beach', type: 'wspear', group: 'wm', dormant: true, route: [[-34, 10], [-42, 15]] },
];
import { CAMPAIGN2_SPAWNS } from './campaign2.js';
SPAWNS.push(...CAMPAIGN2_SPAWNS);
