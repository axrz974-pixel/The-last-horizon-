// Jointed, procedurally modelled characters. Model faces +z; the character's right is -x.
import { GeoBuilder } from '../engine/geometry.js';
import { Node } from '../engine/scene.js';
import { hex, mix3 } from '../core/math.js';

const S = { smooth: true };
const dark = (c, k = 0.72) => hex(c).map((v) => v * k);

export function buildCharacter(renderer, look) {
  // Body parts keep their geometry here; at the end they are merged into one mesh that is drawn in a single call.
  const node = (fn) => { const n = new Node(); if (fn) { const g = new GeoBuilder(); g.jitter = 0.015; fn(g); n.geo = g.build(); } return n; };
  const female = !!look.female, bulk = look.bulk || 1;
  const sw = (female ? 0.205 : 0.235) * bulk;

  const root = new Node();
  const body = root.add(new Node());
  const hips = body.add(node((g) => {
    g.cyl(0, -0.1, 0, 0.165 * bulk, 0.15 * bulk, 0.2, 12, look.trousers, { ...S, squashZ: 0.72 });
  }));
  hips.position = [0, 0.94, 0];

  const torso = hips.add(node((g) => {
    g.cyl(0, 0.02, 0, 0.15 * bulk, 0.175 * bulk, 0.25, 12, look.tunic, { ...S, squashZ: 0.7 });
    g.cyl(0, 0.27, 0, 0.175 * bulk, sw * 0.98, 0.2, 12, look.tunic, { ...S, squashZ: 0.66 });
    g.blob(0, 0.47, 0, sw * 0.98, 0.11, sw * 0.62, look.tunic, { ...S, seg: 12 });
    // Skirt of the tunic, belt and buckle
    const hem = look.dress ? -0.56 : -0.22;
    g.cyl(0, hem, 0, (look.dress ? 0.31 : 0.215) * bulk, 0.152 * bulk, 0.02 - hem, 14, look.tunic, { ...S, squashZ: 0.76, caps: false });
    g.cyl(0, hem, 0, (look.dress ? 0.314 : 0.219) * bulk, (look.dress ? 0.3 : 0.21) * bulk, 0.055, 14, look.trim, { ...S, squashZ: 0.76, caps: false });
    g.cyl(0, 0.0, 0, 0.163 * bulk, 0.163 * bulk, 0.075, 12, look.belt || 0x4a3423, { ...S, squashZ: 0.74, caps: false });
    g.box(0, 0.038, 0.125 * bulk, 0.07, 0.06, 0.02, 0xc0a45a);
    g.beam([-0.05, 0.52, sw * 0.52], [0, 0.4, sw * 0.65], 0.022, look.trim);
    g.beam([0.05, 0.52, sw * 0.52], [0, 0.4, sw * 0.65], 0.022, look.trim);
    if (look.pouch) { g.blob(0.17 * bulk, -0.07, 0.06, 0.065, 0.08, 0.05, 0x6a4a2e, S); g.box(0.17 * bulk, -0.03, 0.095, 0.1, 0.04, 0.03, 0x4a3423); }
    if (look.sash) g.beam([-sw * 0.8, 0.46, sw * 0.57], [0.13 * bulk, 0.04, 0.135 * bulk], 0.05, look.sash);
    if (look.apron) { g.box(0, -0.2, 0.168 * bulk, 0.27 * bulk, 0.5, 0.025, look.apron); g.box(0, 0.19, 0.128 * bulk, 0.2 * bulk, 0.3, 0.025, look.apron); }
    if (look.vest) for (const s of [-1, 1]) g.box(s * 0.095 * bulk, 0.26, sw * 0.58, 0.085, 0.44, 0.04, look.vest);
    if (look.mail) for (let i = 0; i < 6; i++) g.cyl(0, 0.07 + i * 0.065, 0, 0.17 * bulk + i * 0.011, 0.176 * bulk + i * 0.011, 0.04, 12, i % 2 ? 0x8b929a : 0x777e87, { squashZ: 0.72, caps: false });
    if (look.tabard) { g.box(0, 0.12, sw * 0.66, 0.2, 0.68, 0.02, look.tabard); g.box(0, 0.3, sw * 0.66 + 0.015, 0.07, 0.07, 0.01, 0xd9c27a); }
    if (look.shawl) { g.cyl(0, 0.36, 0, sw * 1.2, 0.09, 0.22, 12, look.shawl, { ...S, squashZ: 0.72, caps: false }); g.tri([-0.14, 0.38, sw * 0.76], [0.14, 0.38, sw * 0.76], [0, 0.18, sw * 0.74], look.shawl); }
  }));
  torso.position = [0, 0.04, 0];

  let cloak = null;
  if (look.cloak) {
    cloak = torso.add(node((g) => {
      const rows = [[0, sw * 0.9, 0], [-0.3, sw * 1.1, -0.06], [-0.62, sw * 1.2, -0.1], [-0.92, sw * 1.32, -0.12]];
      for (let i = 0; i + 1 < rows.length; i++) {
        const [y0, w0, z0] = rows[i], [y1, w1, z1] = rows[i + 1];
        for (let k = 0; k < 6; k++) {
          const u = (t) => (t / 6) * 2 - 1;
          const p = (y, w, z, t) => [u(t) * w, y, z + u(t) * u(t) * 0.09 - (t % 2) * 0.018];
          g.quad(p(y0, w0, z0, k), p(y1, w1, z1, k), p(y1, w1, z1, k + 1), p(y0, w0, z0, k + 1), look.cloak);
        }
      }
      for (const s of [-1, 1]) g.blob(s * sw * 0.72, 0, 0.1, 0.085, 0.06, 0.15, look.cloak, S);
      g.blob(sw * 0.45, -0.01, 0.255, 0.032, 0.032, 0.015, 0xc9a94f, S);
    }));
    cloak.position = [0, 0.51, -sw * 0.74];
  }

  const neck = torso.add(node((g) => g.cyl(0, 0, 0, 0.058, 0.054, 0.12, 9, look.skin, S)));
  neck.position = [0, 0.52, 0];
  const head = neck.add(node((g) => {
    g.blob(0, 0.13, 0, 0.112, 0.138, 0.118, look.skin, { ...S, seg: 14, rings: 10 });
    g.blob(0, 0.065, 0.035, 0.082, 0.062, 0.082, look.skin, { ...S, seg: 10 });
    g.cyl(0, 0.108, 0.108, 0.024, 0.012, 0.062, 7, mix3(hex(look.skin), [0.75, 0.4, 0.32], 0.16), S);
    for (const s of [-1, 1]) g.blob(s * 0.111, 0.128, -0.005, 0.018, 0.033, 0.022, look.skin, S);
    const H = look.hair, hair = (x, y, z, rx, ry, rz) => g.blob(x, y, z, rx, ry, rz, H, { seg: 10, rings: 7, noise: 0.07 });
    if (look.hairStyle !== 'bald') {
      hair(0, 0.222, -0.012, 0.126, 0.074, 0.132);
      hair(0, 0.162, -0.052, 0.122, 0.108, 0.092);
      for (const s of [-1, 1]) hair(s * 0.1, 0.17, -0.02, 0.03, 0.07, 0.07);
      hair(0.035, 0.238, 0.07, 0.082, 0.032, 0.055);
    }
    if (look.hairStyle === 'long') { hair(0, 0.06, -0.085, 0.115, 0.14, 0.055); for (const s of [-1, 1]) hair(s * 0.108, 0.07, -0.025, 0.034, 0.11, 0.05); }
    if (look.hairStyle === 'tied') { hair(0, 0.15, -0.155, 0.05, 0.05, 0.05); hair(0, 0.06, -0.165, 0.036, 0.095, 0.036); g.cyl(0, 0.125, -0.158, 0.03, 0.03, 0.025, 7, look.trim); }
    if (look.hairStyle === 'braid') for (let i = 0; i < 7; i++) hair(0.02 + i * 0.006, 0.1 - i * 0.058, -0.125 - i * 0.004 + i * i * 0.0008, 0.045 - i * 0.003, 0.04, 0.038);
    if (look.beard) {
      const b = (x, y, z, rx, ry, rz) => g.blob(x, y, z, rx, ry, rz, look.beard, { seg: 9, rings: 6, noise: 0.09 });
      b(0, 0.036, 0.06, 0.082, look.longBeard ? 0.092 : 0.05, 0.062);
      for (const s of [-1, 1]) { b(s * 0.082, 0.075, 0.035, 0.032, 0.05, 0.05); b(s * 0.028, 0.083, 0.112, 0.034, 0.013, 0.016); }
    } else if (look.stubble) g.blob(0, 0.05, 0.044, 0.077, 0.042, 0.078, mix3(hex(look.skin), hex(look.hair), 0.35), { ...S, seg: 10 });
    if (look.helm) { g.cyl(0, 0.19, 0, 0.138, 0.13, 0.04, 14, 0x6f757d, S); g.cyl(0, 0.23, 0, 0.132, 0.015, 0.16, 14, 0x969da6, S); g.box(0, 0.15, 0.128, 0.026, 0.12, 0.016, 0x868d96); }
    if (look.hood) { g.blob(0, 0.185, -0.032, 0.143, 0.14, 0.138, look.hood, { seg: 11, rings: 8 }); }
    if (look.kerchief) { g.blob(0, 0.215, -0.018, 0.134, 0.088, 0.136, look.kerchief, { seg: 11, rings: 7 }); g.cyl(0, 0.03, -0.13, 0.02, 0.07, 0.16, 6, look.kerchief); }
    if (look.cap) { g.blob(0, 0.245, -0.01, 0.13, 0.07, 0.133, look.cap, { ...S, seg: 12 }); g.cyl(0, 0.215, 0, 0.137, 0.137, 0.032, 14, dark(look.cap), { caps: false }); }
  }));
  head.position = [0, 0.085, 0];

  // Face parts are separate so they can blink and show expression.
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const eye = head.add(node((g) => { g.blob(0, 0, 0, 0.022, 0.0135, 0.008, 0xf2ede2, S); g.blob(0, 0, 0.006, 0.0095, 0.0105, 0.005, look.eyes || 0x3a2c1e, S); g.blob(0.003, 0.004, 0.0105, 0.0025, 0.0025, 0.0015, 0xffffff, S); }));
    eye.position = [s * 0.04, 0.142, 0.1085];
    eyes.push(eye);
    const brow = head.add(node((g) => g.box(0, 0, 0, 0.05, 0.011, 0.014, dark(look.hair, 0.65))));
    brow.position = [s * 0.042, 0.17, 0.114];
    brows.push(brow);
  }
  const mouth = head.add(node((g) => g.blob(0, 0, 0, 0.032, 0.0075, 0.007, female ? 0xa8564e : 0x8a4c43, S)));
  mouth.position = [0, 0.064, 0.113];

  const arms = [], legs = [];
  for (const s of [-1, 1]) { // -1 = right, +1 = left
    const upper = torso.add(node((g) => {
      g.blob(0, 0, 0, 0.082 * bulk, 0.078, 0.078 * bulk, look.sleeve || look.tunic, S);
      g.cyl(0, -0.28, 0, 0.052 * bulk, 0.072 * bulk, 0.28, 10, look.sleeve || look.tunic, S);
      if (look.pauldron) g.blob(s * 0.018, 0.025, 0, 0.11, 0.075, 0.1, 0x808790, S);
    }));
    upper.position = [s * (sw + 0.035), 0.44, 0];
    const lower = upper.add(node((g) => {
      g.blob(0, 0, 0, 0.052 * bulk, 0.052, 0.052, look.sleeve || look.tunic, S);
      g.cyl(0, -0.24, 0, 0.038 * bulk, 0.052 * bulk, 0.24, 10, look.bareArms ? look.skin : look.sleeve || look.tunic, S);
      g.cyl(0, -0.235, 0, 0.044 * bulk, 0.048 * bulk, 0.085, 10, 0x5a3d28, { ...S, caps: false });
      g.blob(0, -0.29, 0.005, 0.036, 0.058, 0.03, look.skin, S);
      g.blob(-s * 0.028, -0.275, 0.022, 0.014, 0.032, 0.015, look.skin, S);
    }));
    lower.position = [0, -0.28, 0];
    arms.push({ upper, lower, side: s });

    const thigh = hips.add(node((g) => g.cyl(0, -0.45, 0, 0.066 * bulk, 0.095 * bulk, 0.47, 10, look.trousers, S)));
    thigh.position = [s * 0.092 * bulk, -0.02, 0];
    const shin = thigh.add(node((g) => {
      g.blob(0, 0, 0, 0.067 * bulk, 0.067, 0.067, look.trousers, S);
      g.cyl(0, -0.25, 0, 0.058, 0.066 * bulk, 0.25, 10, look.trousers, S);
      g.cyl(0, -0.45, 0, 0.056, 0.07, 0.25, 10, look.boots, S);
      g.cyl(0, -0.215, 0, 0.076, 0.076, 0.045, 10, dark(look.boots, 1.3), { caps: false });
      g.blob(0, -0.445, 0.045, 0.065, 0.048, 0.125, look.boots, S);
      g.box(0, -0.482, 0.045, 0.12, 0.025, 0.22, 0x241a14);
    }));
    shin.position = [0, -0.45, 0];
    legs.push({ thigh, shin, side: s });
  }

  const hammer = arms[0].lower.add(node((g) => { g.beam([0, -0.29, 0], [0, -0.29, 0.34], 0.035, 0x7a5535); g.box(0, -0.29, 0.36, 0.09, 0.19, 0.09, 0x3d4046); }));
  hammer.visible = false;
  hammer.mesh = renderer.mesh(hammer.geo); hammer.geo = null;

  const parts = [hips, torso, cloak, neck, head, ...eyes, ...brows, mouth, ...arms.flatMap((a) => [a.upper, a.lower]), ...legs.flatMap((l) => [l.thigh, l.shin])].filter(Boolean);
  root.skin = { mesh: renderer.skinMesh(parts.map((n) => n.geo)), parts };
  for (const n of parts) n.geo = null;

  const scale = look.height || 1;
  root.scale = [scale, scale, scale];
  return { root, body, hips, torso, neck, head, eyes, brows, mouth, arms, legs, cloak, hammer };
}
