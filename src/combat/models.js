// Weapon meshes and how they sit in a character's hands or on their back.
import { GeoBuilder } from '../engine/geometry.js';
import { Node } from '../engine/scene.js';

const STEEL = 0xb9c0c8, DARK = 0x3d4046, WOOD = 0x7a5535, GRIP = 0x4a3020, BRASS = 0xc0a45a;

// Blades and shafts point along +z from the grip. The shield faces +z. The bow stands along y.
const DRAW = {
  sword(g) {
    g.box(0, 0, -0.02, 0.035, 0.035, 0.2, GRIP); g.box(0, 0, -0.13, 0.055, 0.055, 0.045, BRASS); g.box(0, 0, 0.095, 0.055, 0.22, 0.035, BRASS);
    g.box(0, 0, 0.44, 0.017, 0.082, 0.66, STEEL);
    g.tri([0, -0.041, 0.77], [0, 0.041, 0.77], [0, 0, 0.9], STEEL);
    g.box(0, 0, 0.4, 0.023, 0.018, 0.55, 0x8d959e);
  },
  axe(g) {
    g.box(0, 0, 0.24, 0.045, 0.045, 0.72, WOOD); g.box(0, 0, 0.55, 0.06, 0.09, 0.12, DARK);
    for (const x of [-0.016, 0.016]) { g.quad([x, -0.03, 0.5], [x, -0.24, 0.43], [x, -0.24, 0.68], [x, -0.03, 0.61], STEEL); }
    g.quad([-0.016, -0.24, 0.43], [0.016, -0.24, 0.43], [0.016, -0.24, 0.68], [-0.016, -0.24, 0.68], 0xd5dae0);
  },
  spear(g) {
    g.box(0, 0, 0.35, 0.035, 0.035, 1.9, WOOD); g.box(0, 0, 1.31, 0.05, 0.05, 0.09, DARK);
    g.at(0, 0, 1.35, 0, () => g.cyl(0, 0, 0, 0.055, 0, 0.3, 4, STEEL), Math.PI / 2);
  },
  shield(g) {
    g.at(0, 0, 0, 0, () => {
      g.cyl(0, -0.025, 0, 0.35, 0.35, 0.04, 16, 0x6f4a30);
      g.cyl(0, 0.015, 0, 0.27, 0.27, 0.012, 16, 0x8f3f32);
      g.cyl(0, 0.027, 0, 0.1, 0.035, 0.075, 10, 0x8b929a);
      for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; g.box(Math.sin(a) * 0.34, 0.006, Math.cos(a) * 0.34, 0.125, 0.052, 0.035, 0x767d86); }
      g.box(0, 0.031, 0, 0.05, 0.008, 0.52, 0xc9b682);
    }, Math.PI / 2);
  },
  bow(g) {
    const pts = [[0, -0.68, -0.14], [0, -0.52, -0.01], [0, -0.3, 0.06], [0, 0, 0.035], [0, 0.3, 0.06], [0, 0.52, -0.01], [0, 0.68, -0.14]];
    for (let i = 0; i + 1 < pts.length; i++) g.beam(pts[i], pts[i + 1], i === 0 || i === 5 ? 0.028 : 0.042, i === 2 || i === 3 ? GRIP : WOOD);
    g.beam(pts[0], pts[6], 0.008, 0xd8cdb0);
  },
  // Fishing: a long ash pole with a reel, a one-metre line (stretched in the game) and a red-and-white float.
  rod(g) {
    g.box(0, 0, -0.08, 0.04, 0.04, 0.3, GRIP);
    g.beam([0, 0, 0.06], [0, 0.02, 1.0], 0.03, WOOD); g.beam([0, 0.02, 1.0], [0, 0.07, 1.9], 0.018, WOOD); g.beam([0, 0.07, 1.9], [0, 0.13, 2.45], 0.01, 0xa07a4a);
    g.cyl(0.045, -0.03, 0.12, 0.035, 0.035, 0.03, 8, DARK);
  },
  line(g) { g.box(0, 0, 0.5, 0.012, 0.012, 1, 0xece6d2); },
  float(g) { g.cyl(0, -0.03, 0, 0.04, 0.045, 0.07, 8, 0xd84a3a); g.cyl(0, 0.04, 0, 0.045, 0.02, 0.06, 8, 0xf2efe6); },
  arrow(g) {
    g.box(0, 0, 0, 0.018, 0.018, 0.72, 0xb59a6a); g.at(0, 0, 0.36, 0, () => g.cyl(0, 0, 0, 0.03, 0, 0.09, 4, DARK), Math.PI / 2);
    for (const [w, h] of [[0.09, 0.006], [0.006, 0.09]]) g.box(0, 0, -0.3, w, h, 0.12, 0xe6e0d0);
  },
};

export function weaponMeshes(renderer) {
  const out = {};
  for (const [k, fn] of Object.entries(DRAW)) { const g = new GeoBuilder(); g.jitter = 0.02; fn(g); out[k] = renderer.mesh(g.build()); }
  return out;
}

/** Gear attached to a character rig. */
export class Gear {
  constructor(meshes, rig) {
    this.meshes = meshes; this.rig = rig;
    this.hand = rig.arms[0].lower.add(new Node()); this.hand.position = [0, -0.29, 0.01];
    this.shield = rig.arms[1].lower.add(new Node(meshes.shield));
    this.bow = rig.arms[1].lower.add(new Node(meshes.bow)); this.bow.position = [0, -0.29, 0.02];
    this.rod = rig.arms[0].lower.add(new Node(meshes.rod)); this.rod.position = [0, -0.29, 0.01]; this.rod.rotation = [-0.95, 0, 0]; this.rod.visible = false;
    this.back = rig.torso.add(new Node());
    this.backShield = rig.torso.add(new Node(meshes.shield)); this.backShield.position = [0, 0.27, -0.3]; this.backShield.rotation = [0, Math.PI, 0];
    this.set(null, false, false);
  }
  set(weapon, shield, drawn) {
    this.weapon = weapon; this.hasShield = shield; this.drawn = drawn;
    const melee = weapon && weapon !== 'bow';
    this.hand.mesh = melee && drawn ? this.meshes[weapon] : null;
    this.bow.visible = weapon === 'bow' && drawn;
    this.shield.visible = shield && drawn;
    this.backShield.visible = shield && !drawn;
    this.back.mesh = weapon && !drawn ? this.meshes[weapon] : null;
    // Slung diagonally across the back when put away.
    if (weapon === 'bow') { this.back.position = [0, 0.22, -0.22]; this.back.rotation = [0, 1.5708, 0.6]; }
    else if (weapon === 'spear') { this.back.position = [0.02, 0.2, -0.24]; this.back.rotation = [-1.35, 0, 0.35]; }
    else { this.back.position = [0.12, 0.38, -0.23]; this.back.rotation = [1.45, 0, 0.5]; }
  }
  /** Keep held gear oriented sensibly whatever the arm is doing. */
  pose(q, raised) {
    this.hand.rotation[0] = q.tilt;
    if (raised) { this.shield.position = [0, -0.2, 0.08]; this.shield.rotation = [-(q.aLx + q.aLe), 0, 0]; }
    else { this.shield.position = [0.09, -0.17, 0.02]; this.shield.rotation = [0, 1.5708, 0]; }
    this.bow.rotation = [-(q.aLx + q.aLe), 0, 0];
  }
}
