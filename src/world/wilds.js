// Phase 8: the northern country. Stone bridge, lake dock, the village of Harrowfield, a mill, a hunters' lodge,
// the Hollow Chapel ruin, Wolf Barrow, Windy Cairn and the Marches Stone. Coordinates are shared with data/locations.js.
import { GeoBuilder } from '../engine/geometry.js';
import { Node } from '../engine/scene.js';
import { terrainHeight, NORTH, BRIDGE_Y } from './terrain.js';
import * as P from './props.js';
import { gableRoof } from './buildings.js';
import { rowboat } from './harbour.js';
import { PADDOCK } from '../data/horses.js';

const { PAL } = P;
export const VY = NORTH.village.y;

export function chestProp(g) {
  g.box(0, 0.28, 0, 0.95, 0.5, 0.6, PAL.wood);
  g.box(0, 0.62, 0, 0.95, 0.16, 0.6, PAL.woodLight);
  for (const x of [-0.3, 0.3]) g.box(x, 0.42, 0, 0.08, 0.76, 0.64, PAL.iron);
  g.box(0, 0.5, 0.31, 0.12, 0.16, 0.04, 0xb8923e);
}

function appleTree(g) {
  g.cyl(0, -0.3, 0, 0.2, 0.12, 1.9, 6, 0x5f432d);
  for (const [x, y, z, r] of [[0, 2.6, 0, 1.15], [0.8, 2.2, 0.3, 0.8], [-0.8, 2.3, -0.2, 0.85], [0.1, 2.3, -0.8, 0.75]]) g.blob(x, y, z, r, r * 0.8, r, [0x5f8a34, 0x70953a][(x > 0) | 0], { noise: 0.2, seg: 8, rings: 5, sway: 0.04 });
  for (const [x, y, z] of [[0.7, 2.0, 0.9], [-0.9, 1.9, 0.4], [0.2, 2.6, -1.0], [-0.3, 2.1, 1.0]]) g.blob(x, y, z, 0.09, 0.09, 0.09, 0xc23b2c, { seg: 5, rings: 3 });
}

const topOf = (x, z, r) => { let m = -1e9; for (let i = 0; i < 9; i++) m = Math.max(m, terrainHeight(x + ((i % 3) - 1) * r, z + (((i / 3) | 0) - 1) * r)); return m; };

export function buildNorth(c) {
  const { renderer, root, cell, place, collision, lights, emitters, footprints, floaters, addHouse, enterable, local, baseY } = c;
  const lamp = (x, z) => {
    place(P.lanternPost, x, z, 0, [0.12, 2.6], VY);
    lights.push({ pos: [x + 0.48, VY + 2.2, z], color: [1.35, 0.76, 0.32], radius: 10, night: true, flicker: 0.08 });
  };

  // ---------- Stone bridge over the river ----------
  const B = NORTH.bridge, bg = cell(B.x, B.z);
  bg.at(B.x, 0, B.z, 0, (g) => {
    for (let i = 0; i < 26; i++) g.box(0, BRIDGE_Y - 0.09, -6.5 + i * 0.5, 4.4, 0.16, 0.46, i % 2 ? PAL.plank : PAL.wood);
    for (const s of [-1, 1]) {
      g.box(s * 2.15, BRIDGE_Y + 0.45, 0, 0.42, 0.9, 13.4, PAL.stone);
      g.box(s * 2.15, BRIDGE_Y + 0.93, 0, 0.56, 0.12, 13.6, PAL.stoneDark);
      g.box(s * 1.9, BRIDGE_Y - 1.6, 0, 0.5, 3.2, 12.4, PAL.stoneDark);
    }
    for (const z of [-4.6, 0, 4.6]) { g.box(0, BRIDGE_Y - 0.4, z, 4.3, 0.34, 0.5, PAL.woodDark); g.cyl(0, -2.4, z, 0.55, 0.45, BRIDGE_Y + 2.0, 7, PAL.stoneDark); }
    for (const z of [-6.9, 6.9]) for (const s of [-1, 1]) g.box(s * 2.15, BRIDGE_Y + 1.2, z, 0.6, 1.5, 0.6, PAL.stone);
  });
  collision.box(B.x, B.z, 4.4, 14, BRIDGE_Y - 0.5, BRIDGE_Y, 0);
  for (const s of [-1, 1]) collision.box(B.x + s * 2.15, B.z, 0.5, 13.6, BRIDGE_Y - 0.3, BRIDGE_Y + 1.2, 0, { noCamera: true });
  footprints.push([B.x, B.z, 9]);
  place((g) => { g.box(0, 0.8, 0, 0.5, 1.6, 0.25, 0x8d9184); for (let i = 0; i < 3; i++) g.box(-0.15 + i * 0.15, 0.9 + i * 0.15, 0.14, 0.05, 0.3, 0.02, 0x4d5148); }, B.x - 3.4, B.z + 8.4, 0.2, [0.5, 0.25, 1.6]);

  // ---------- Lake dock and drowned skiff ----------
  const dock = cell(50, -156);
  dock.at(50.4, 0, -157.5, 0, (g) => {
    for (let i = 0; i < 20; i++) g.box(0, 0.98, -5 + i * 0.5, 2.0, 0.12, 0.46, i % 3 ? PAL.plank : PAL.wood);
    for (const z of [-5, 0, 5]) for (const x of [-1, 1]) g.cyl(x, -2.6, z, 0.17, 0.14, 3.7, 7, PAL.woodDark);
  });
  collision.box(50.4, -157.5, 2.0, 10, 0.6, 1.04, 0, { noCamera: true });
  footprints.push([50.4, -157, 7]);
  const skiff = root.add(new Node(renderer.mesh(rowboat(0x6a5a44))));
  skiff.position = [37.8, 0.35, -173.2]; skiff.rotation = [0, 0.7, 0.12];
  collision.box(37.8, -173.2, 1.4, 3.5, -2, 0.45, 0.7, { noStand: true, noCamera: true });
  floaters.push({ node: skiff, y: 0.35, amp: 0.03, phase: 2.1 });

  // ---------- Harrowfield ----------
  const V = NORTH.village;
  addHouse(-16, -205, Math.PI / 2, { y: VY, w: 5.6, d: 4.8, wall: PAL.plasterWarm, roof: PAL.thatch });
  addHouse(8, -206, -Math.PI / 2, { y: VY, w: 5.4, d: 4.6, wall: PAL.plaster, roof: PAL.thatch });
  addHouse(9, -229, -Math.PI / 2, { y: VY, w: 6, d: 5, wall: PAL.plasterBlue, roof: PAL.shingle, floors: 2 });
  addHouse(-16, -241, Math.PI / 2, { y: VY, w: 5.4, d: 4.6, wall: PAL.plaster, roof: PAL.shingle });
  addHouse(8, -243, -Math.PI / 2 + 0.1, { y: VY, w: 5.6, d: 4.8, wall: PAL.plasterWarm, roof: PAL.thatch });
  addHouse(22, -213, 0.15, { y: VY, w: 9, d: 5.8, wall: PAL.woodDark, roof: PAL.thatch, chimney: false }); // barn

  enterable('inn', 'The Harrow Arms', -15, -224, Math.PI / 2, { y: VY, w: 9, d: 7, wall: PAL.plasterWarm, roof: PAL.thatch }, (a) => {
    a.put((g) => {
      g.box(0, 1.75, 0, 2.0, 3.4, 0.5, PAL.stone);
      g.box(0, 0.55, 0.28, 1.2, 1.0, 0.1, 0x241a16);
      g.cyl(-0.15, 0.18, 0.4, 0.15, 0, 0.5, 5, PAL.fire, { emissive: 2 });
      g.cyl(0.14, 0.18, 0.43, 0.18, 0, 0.66, 5, PAL.fire, { emissive: 2 });
    }, 0, -3.3);
    a.solid(0, -3.25, 2.0, 0.8, 2);
    emitters.push({ type: 'embers', pos: a.world(0, -2.9, 0.6) });
    a.light(0, 1.1, -2.6, [2.0, 0.95, 0.34], 9, 0.18);
    a.put((g) => { g.box(0, 0.55, 0, 3.2, 1.1, 0.7, PAL.wood); g.box(0, 1.14, 0, 3.4, 0.09, 0.9, PAL.woodDark); for (const x of [-1, 0, 1]) P.mug(g, x, 1.19, 0); }, -2.6, -1.6);
    a.solid(-2.6, -1.6, 3.4, 0.9, 1.2);
    for (let i = 0; i < 3; i++) a.put((g) => P.barrel(g, 1.0), 2.6 + i * 0.9, -3.0);
    a.solid(3.5, -3.0, 2.8, 0.8, 1.0);
    for (const [tx, tz] of [[2.0, 1.0], [2.6, -1.6]]) {
      a.put((g) => { P.table(g); g.at(0, 0, -0.75, 0, () => P.bench(g)); g.at(0, 0, 0.75, 0, () => P.bench(g)); P.mug(g, -0.4, 0.85, 0.1); }, tx, tz);
      a.solid(tx, tz, 1.8, 0.9, 0.85);
    }
    a.put((g) => { g.box(0, 0.02, 0, 3.0, 0.03, 2.0, 0x6f3d34); }, 0.6, 0.8);
    a.put((g) => { P.lantern(g, 0, 0, 0); g.beam([0, 0.25, 0], [0, 0.7, 0], 0.03, PAL.iron); }, 0.5, 0.2, 2.5);
    a.light(0.5, 2.5, 0.2, [1.25, 0.76, 0.38], 8);
  });
  place((g) => { g.box(0, 1.55, 0, 0.14, 3.1, 0.14, PAL.woodDark); g.box(0.55, 2.9, 0, 1.1, 0.1, 0.1, PAL.woodDark); g.box(0.62, 2.43, 0, 0.9, 0.65, 0.09, PAL.wood); P.lantern(g, 0.62, 2.43, 0.12); }, -10, -220.2, 0, [0.12, 3], VY);
  lights.push({ pos: [-9.4, VY + 3.7, -220], color: [1.5, 0.85, 0.35], radius: 9, night: true, flicker: 0.07 });

  // Mill: round stone tower with fixed sails, a landmark on the east side.
  const mx = 20, mz = -234;
  cell(mx, mz).at(mx, VY, mz, 0, (g) => {
    g.cyl(0, -0.6, 0, 2.5, 1.7, 7.4, 12, PAL.stone, { caps: false });
    g.cyl(0, 6.6, 0, 1.9, 0.2, 2.2, 12, PAL.thatch);
    g.box(0, 0.9, 2.3, 1.0, 1.8, 0.2, PAL.woodDark);
    g.at(0, 5.5, 2.0, 0, () => {
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.5;
        g.beam([0, 0, 0.2], [Math.sin(a) * 4.8, Math.cos(a) * 4.8, 0.2], 0.16, PAL.woodDark);
        const ax = Math.sin(a), ay = Math.cos(a), nx = ay, ny = -ax;
        g.quad([ax * 1.2, ay * 1.2, 0.26], [ax * 4.7, ay * 4.7, 0.26], [ax * 4.7 + nx * 1.3, ay * 4.7 + ny * 1.3, 0.26], [ax * 1.2 + nx * 1.3, ay * 1.2 + ny * 1.3, 0.26], 0xd8cdae);
      }
      g.blob(0, 0, 0.1, 0.35, 0.35, 0.35, PAL.iron);
    });
  });
  collision.circle(mx, mz, 2.4, VY - 1, VY + 9, { noStand: true });
  footprints.push([mx, mz, 6]);
  place((g) => { for (let i = 0; i < 6; i++) g.at(0, 0.15 + i * 0.28, 0, i, () => g.box(0, 0, 0, 0.9, 0.28, 0.5, PAL.stoneDark)); }, mx + 5, mz + 3, 0, [1.0, 0.6], VY);

  // Well, stall, lamps, signs
  place((g) => {
    g.cyl(0, 0, 0, 1.0, 1.0, 0.75, 12, PAL.stone, { caps: false }); g.cyl(0, 0.02, 0, 0.8, 0.8, 0.5, 12, 0x1e3a40);
    for (const x of [-0.9, 0.9]) g.box(x, 1.4, 0, 0.14, 1.6, 0.14, PAL.woodDark);
    gableRoof(g, 2.0, 1.2, 2.2, 0.55, PAL.shingle, 0.2);
  }, 0.4, -226, 0, [1.1, 1.0], VY);
  place((g) => P.marketStall(g, 0x6f7f45, ['cloth', 'greens']), 2.2, -214, 0, [2.8, 1.7, 1.0], VY);
  for (const [x, z] of [[-1.5, -205], [-6, -236], [-6.5, -214]]) lamp(x, z);
  place((g) => { g.box(0, 1.0, 0, 0.16, 2.0, 0.16, PAL.woodDark); g.at(0, 1.75, 0, 0.1, () => g.box(0.45, 0, 0.06, 1.1, 0.28, 0.07, PAL.woodLight)); g.at(0, 1.38, 0, -0.15, () => g.box(-0.4, 0, 0.06, 1.0, 0.28, 0.07, PAL.wood)); }, -1.4, -196, 0, [0.14, 2], VY);
  for (const [x, z, len, yaw] of [[-3.5, -253, 9, 0], [12, -250, 8, 0], [-20, -250, 7, 1.57], [26, -224, 8, 1.57]]) place((g) => P.fence(g, len), x, z, yaw, [len, 0.2, 1.0], VY);
  for (const [x, z] of [[-11, -250], [17, -248], [-22, -243]]) place((g) => { for (let r = 0; r < 4; r++) { g.box(0, 0.05, -1.2 + r * 0.8, 3.4, 0.14, 0.45, 0x5c4630); for (let i = 0; i < 9; i++) g.blob(-1.5 + i * 0.37, 0.2, -1.2 + r * 0.8, 0.12, 0.14, 0.12, r % 2 ? 0xc9b25a : 0x8aa84a, { noise: 0.2, seg: 6, rings: 4, sway: 0.01 }); } }, x, z, 0, null, VY);
  for (const [x, z, len, yaw] of PADDOCK.fences) place((g) => P.fence(g, len), x, z, yaw, [len, 0.2, 1.0], VY);
  place((g) => { g.box(0, 0.3, 0, 0.7, 0.14, 2.4, PAL.woodDark); g.box(0, 0.62, 0, 0.5, 0.08, 2.2, 0x8a7a3a); }, PADDOCK.x - 3.3, PADDOCK.z + 1.5, 0.2, [0.9, 2.4, 0.5], VY);
  // Orchard
  for (const [x, z] of [[-24, -226], [-26, -231], [-23, -236], [-29, -228], [-28, -234], [-30, -223]]) place(appleTree, x, z, x, [0.3, 3.2]);
  for (const [x, z] of [[-6, -212], [-1, -240]]) place((g) => P.barrel(g), x, z, x, [0.36, 0.82], VY);
  place((g) => P.crate(g), 5.6, -247, 0.3, [0.82, 0.82, 0.82], VY);
  place((g) => { // hay cart
    g.box(0, 0.72, 0, 1.1, 0.1, 1.7, PAL.plank);
    for (const x of [-0.55, 0.55]) g.box(x, 0.92, 0, 0.07, 0.34, 1.7, PAL.wood);
    g.blob(0, 1.0, 0, 0.5, 0.35, 0.8, 0xc9b25a, { noise: 0.2 });
  }, 14, -214, 0.5, [1.3, 1.8, 1.0], VY);
  footprints.push([V.x, V.z, 26]);

  // ---------- Hunters' lodge ----------
  addHouse(55, -266, -Math.PI / 2, { y: topOf(55, -266, 3.2) + 0.15, w: 5.6, d: 4.6, wall: PAL.woodDark, roof: PAL.shingle });
  place((g) => {
    for (let i = 0; i < 8; i++) g.blob(Math.sin(i * 0.8) * 0.5, 0.1, Math.cos(i * 0.8) * 0.5, 0.16, 0.12, 0.16, PAL.stoneDark, { noise: 0.2, seg: 6, rings: 4 });
    for (let i = 0; i < 4; i++) g.beam([Math.sin(i * 1.6) * 0.4, 0.06, Math.cos(i * 1.6) * 0.4], [0, 0.24, 0], 0.1, PAL.woodDark);
    g.cyl(-0.1, 0.12, 0, 0.15, 0, 0.5, 5, PAL.fire, { emissive: 2 }); g.cyl(0.1, 0.12, 0.08, 0.12, 0, 0.4, 5, PAL.ember, { emissive: 2 });
  }, 47, -262, 0, [0.6, 0.5]);
  lights.push({ pos: [47, baseY(47, -262) + 0.9, -262], color: [2.1, 0.95, 0.3], radius: 11, flicker: 0.2, night: false });
  emitters.push({ type: 'embers', pos: [47, baseY(47, -262) + 0.4, -262] }, { type: 'smoke', pos: [47, baseY(47, -262) + 1.0, -262] });
  place((g) => { // drying rack with pelts
    for (const x of [-1, 1]) g.box(x, 0.9, 0, 0.1, 1.8, 0.1, PAL.woodDark);
    g.box(0, 1.7, 0, 2.2, 0.08, 0.08, PAL.woodDark);
    for (let i = 0; i < 3; i++) g.blob(-0.6 + i * 0.6, 1.2, 0, 0.22, 0.5, 0.05, [0x7a5a3a, 0x8d6e48, 0x6a4c30][i]);
  }, 50, -258.5, 0.3, [2.2, 0.3, 1.8]);
  place(chestProp, 51.6, -262.6, 2.4, [1.0, 0.6, 0.8]);
  place(P.woodpile, 58, -260, 0.2, [1.7, 0.95, 0.9]);
  footprints.push([50, -262, 8]);

  // ---------- Hollow Chapel and its dead hamlet ----------
  const ruin = (cx, cz, w, d, yaw, hts, y0 = null) => {
    const base = y0 ?? topOf(cx, cz, Math.max(w, d) / 2) - 0.15;
    let i = 0;
    for (const [lx, lz, len, ang, h] of [[0, d / 2, w, 0], [0, -d / 2, w, 0], [-w / 2, 0, d, Math.PI / 2], [w / 2, 0, d, Math.PI / 2]].map((s, k) => [...s, hts[k % hts.length]])) {
      if (!h) continue;
      const [wx, wz] = local(cx, cz, yaw, lx, lz), a = yaw + ang;
      cell(wx, wz).at(wx, base, wz, a, (g) => {
        for (let k = 0, x = -len / 2 + 0.4; x < len / 2; x += 0.8, k++) {
          const hh = h * (0.55 + 0.45 * Math.abs(Math.sin(k * 1.9 + i)));
          g.box(x, -1.6, 0, 0.8, 3.2, 0.62, PAL.stoneDark);
          for (let r = 0; r * 0.42 < hh; r++) g.box(x + (r % 2) * 0.2, 0.21 + r * 0.42, 0, 0.78, 0.42, 0.6, (r + k) % 3 ? PAL.stone : 0x778068);
        }
      });
      collision.box(wx, wz, len, 0.7, base - 1, base + h * 0.85, a);
      i++;
    }
    footprints.push([cx, cz, Math.max(w, d) / 2 + 1.5]);
  };
  const CX = -58, CZ = -228;
  ruin(CX, CZ, 7, 12, 0, [3.6, 1.6, 2.8, 3.2]);
  ruin(CX - 14, CZ + 6, 5, 4.5, 0.3, [1.8, 2.4, 0.8, 1.4]);
  ruin(CX + 13, CZ + 9, 5.5, 4.6, -0.2, [2.2, 1.0, 2.6, 0]);
  place((g) => { g.box(0, 0.5, 0, 1.6, 1.0, 0.7, PAL.stone); g.box(0, 1.15, 0, 1.2, 0.35, 0.5, PAL.stoneDark); }, CX, CZ - 4.2, 0, [1.7, 0.8, 1.1]);
  for (let i = 0; i < 9; i++) place((g) => { g.box(0, 0.45, 0, 0.5, 0.9, 0.16, i % 2 ? PAL.stone : 0x778068); g.box(0, 0.95, 0, 0.36, 0.12, 0.14, PAL.stone); }, CX + 8 + (i % 3) * 2, CZ - 9 - Math.floor(i / 3) * 2, 0.2 * (i % 3), [0.5, 0.2, 0.9]);
  place(chestProp, CX, CZ - 6.4, 0, [1.0, 0.6, 0.8]);

  // ---------- Wolf Barrow ----------
  const wx = -80, wz = -150, wy = terrainHeight(wx, wz);
  cell(wx, wz).at(wx, wy, wz, 0, (g) => {
    g.blob(0, 0.2, 0, 7.5, 3.6, 7.0, 0x5f7a3c, { noise: 0.14, seg: 12, rings: 7 });
    g.box(5.4, 1.1, -1.1, 0.8, 2.2, 0.9, PAL.stone); g.box(5.4, 1.1, 1.1, 0.8, 2.2, 0.9, PAL.stone); g.box(5.4, 2.35, 0, 1.0, 0.45, 3.2, PAL.stoneDark);
    g.box(5.9, 0.9, 0, 1.4, 1.8, 1.8, 0x15181a);
  });
  collision.circle(wx, wz, 6.6, wy - 1, wy + 3.2, { noStand: true });
  collision.box(wx + 5.4, wz - 1.1, 0.9, 0.9, wy - 1, wy + 2.5, 0); collision.box(wx + 5.4, wz + 1.1, 0.9, 0.9, wy - 1, wy + 2.5, 0);
  footprints.push([wx, wz, 9]);
  for (let i = 0; i < 6; i++) place((g) => g.box(0, 1.1, 0, 0.5, 2.2 - (i % 3) * 0.3, 0.5, PAL.stone), wx + 11 + (i % 3) * 3, wz - 8 + Math.floor(i / 3) * 14 + i, i, [0.5, 1.8]);
  place(chestProp, wx + 7.4, wz, -Math.PI / 2, [0.8, 1.0, 0.8]);

  // ---------- Windy Cairn ----------
  const H = NORTH.hill, hy = terrainHeight(H.x, H.z);
  cell(H.x, H.z).at(H.x, hy, H.z, 0, (g) => {
    for (let i = 0; i < 22; i++) { const a = i * 2.4, rr = (i % 5) * 0.28, lv = Math.floor(i / 6); g.blob(Math.sin(a) * rr, 0.2 + lv * 0.42, Math.cos(a) * rr, 0.62 - lv * 0.1, 0.34, 0.55 - lv * 0.08, [PAL.stone, 0x778068, PAL.stoneDark][i % 3], { noise: 0.25, seg: 6, rings: 4 }); }
    g.blob(0, -0.5, 0, 2.6, 1.1, 2.6, 0x6d7a45, { noise: 0.12, seg: 9, rings: 4 });
    g.box(0, 2.0, 0, 0.1, 3.6, 0.1, PAL.woodDark);
    g.quad([0.05, 3.7, 0], [1.2, 3.55, 0], [1.2, 3.0, 0], [0.05, 3.1, 0], 0x7d2f2a);
  });
  collision.circle(H.x, H.z, 1.3, hy - 1, hy + 2, { noCamera: true });

  // ---------- Marches Stone: the road's northern end ----------
  const mzp = -318, my = terrainHeight(-1, mzp);
  cell(-1, mzp).at(-1, my, mzp, 0, (g) => {
    g.box(0, 1.6, 0, 1.3, 3.2, 0.7, 0x858a80); g.box(0.2, 3.35, 0, 0.9, 0.35, 0.6, PAL.stoneDark);
    for (let i = 0; i < 5; i++) g.box(-0.4 + i * 0.2, 2.4 - (i % 2) * 0.3, 0.37, 0.05, 0.4, 0.02, 0x4d5148);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.blob(s * (3 + k * 1.2), 0.4, 0.5 * k, 0.9, 0.5, 0.7, PAL.stone, { noise: 0.25, seg: 6, rings: 4 });
  });
  collision.box(-1, mzp, 1.4, 0.8, my - 1, my + 3.3, 0);
  footprints.push([-1, mzp, 6]);
}
