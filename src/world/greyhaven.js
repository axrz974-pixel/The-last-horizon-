// Assembles the Greyhaven slice: places structures, registers colliders, lights, emitters and interiors.
import { GeoBuilder } from '../engine/geometry.js';
import { Node } from '../engine/scene.js';
import { CollisionWorld } from './collision.js';
import { terrainHeight, buildTerrain, buildWater, roadDistance, TOWN_Y, QUAY } from './terrain.js';
import * as P from './props.js';
import { house, openHouse, gableRoof } from './buildings.js';
import { buildVegetation } from './vegetation.js';
import { buildSea } from './sea.js';
import { buildNorth } from './wilds.js';
import { buildQuay, pier, merchantShip, rowboat, lighthouse, DECK_Y } from './harbour.js';

const { PAL } = P;

export function buildGreyhaven(renderer) {
  const collision = new CollisionWorld(terrainHeight);
  const root = new Node();
  const lights = [], emitters = [], interiors = [], doors = [], footprints = [], floaters = [];
  // Static geometry is merged per 32 m cell so frustum culling still works.
  const cells = new Map();
  const cell = (x, z) => {
    const k = Math.floor(x / 32) + ',' + Math.floor(z / 32);
    if (!cells.has(k)) cells.set(k, new GeoBuilder());
    return cells.get(k);
  };

  const local = (x, z, yaw, lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
  const baseY = (x, z) => collision.height(x, z);

  /** Place a prop, optionally with a box collider [w, d, h] or circle [r, h]. */
  const place = (fn, x, z, yaw = 0, solid = null, y = null) => {
    const py = y ?? baseY(x, z);
    cell(x, z).at(x, py, z, yaw, (g) => fn(g));
    if (solid) {
      if (solid.length === 2) collision.circle(x, z, solid[0], py - 0.5, py + solid[1], { noCamera: solid[1] < 1.4 });
      else collision.box(x, z, solid[0], solid[1], py - 0.5, py + solid[2], yaw, { noCamera: solid[2] < 1.4 });
      footprints.push([x, z, Math.max(solid[0], solid.length === 3 ? solid[1] : 0) / 2 + 0.2]);
    }
  };

  // ---------- Houses (closed) ----------
  const addHouse = (x, z, yaw, opts) => {
    const y = (opts.y ?? TOWN_Y) - 0.15;
    let info;
    cell(x, z).at(x, y, z, yaw, (g) => { info = house(g, opts); });
    const jut = ((opts.floors || 1) - 1) * 0.22;
    collision.box(x, z, opts.w + 0.25, opts.d + 0.25, y - 2, y + info.top - 1.2, yaw, { noStand: true });
    if (jut) collision.box(x, z, opts.w + jut * 2, opts.d + jut * 2, y + 3.2, y + 6, yaw, { noStand: true, cameraOnly: true });
    footprints.push([x, z, Math.max(opts.w, opts.d) / 2 + 1.4]);
    if (info.chimney) { const [cx, cz] = local(x, z, yaw, info.chimney[0], info.chimney[2]); emitters.push({ type: 'smoke', pos: [cx, y + info.chimney[1], cz] }); }
  };
  addHouse(-8.5, -7.5, 0, { w: 6.4, d: 5.2, wall: PAL.plaster, roof: PAL.tileRed, floors: 2 });
  addHouse(9, -8, -0.08, { w: 5.6, d: 5, wall: PAL.plasterWarm, roof: PAL.thatch });
  addHouse(18, -11.2, 0.08, { w: 6.2, d: 4.8, wall: PAL.plasterBlue, roof: PAL.shingle, floors: 2 });
  addHouse(32.8, -5, -Math.PI / 2, { w: 5.4, d: 4.6, wall: PAL.plaster, roof: PAL.thatch });
  addHouse(-18, -9.5, 0.14, { w: 5.2, d: 4.6, wall: PAL.plasterWarm, roof: PAL.thatch, chimney: false });
  addHouse(-8, -23, Math.PI / 2, { w: 5.8, d: 4.8, wall: PAL.plaster, roof: PAL.shingle });
  addHouse(9.5, -22, -Math.PI / 2, { w: 6, d: 5, wall: PAL.plasterBlue, roof: PAL.tileRed });
  addHouse(11, -31.5, -Math.PI / 2 - 0.15, { w: 4.6, d: 4.2, wall: PAL.plasterWarm, roof: PAL.thatch });
  addHouse(-27, -5, Math.PI / 2, { w: 5.2, d: 4.4, wall: PAL.plaster, roof: PAL.shingle });

  // ---------- Enterable buildings ----------
  const enterable = (id, name, x, z, yaw, opts, furnish) => {
    const y = opts.y ?? TOWN_Y;
    const walls = new GeoBuilder(), roofG = new GeoBuilder();
    const addBox = (lx, lz, w, d, y0, y1, flags) => { const [wx, wz] = local(x, z, yaw, lx, lz); return collision.box(wx, wz, w, d, y + y0, y + y1, yaw, flags); };
    let info;
    walls.at(x, y, z, yaw, (g) => roofG.at(x, y, z, yaw, (rg) => { info = openHouse(g, rg, opts, addBox); }));
    const api = {
      g: walls, floor: info.floor,
      put(fn, lx, lz, ly = 0, r = 0) { walls.at(x, y, z, yaw, () => walls.at(lx, info.floor + ly, lz, r, () => fn(walls))); },
      solid(lx, lz, w, d, h) { addBox(lx, lz, w, d, 0, info.floor + h, { noCamera: h < 1.4 }); },
      light(lx, ly, lz, color, radius, flicker = 0.1) { const [wx, wz] = local(x, z, yaw, lx, lz); lights.push({ pos: [wx, y + ly, wz], color, radius, flicker, interior: id }); },
      world(lx, lz, ly = 0) { const [wx, wz] = local(x, z, yaw, lx, lz); return [wx, y + info.floor + ly, wz]; },
    };
    furnish(api);
    const wallNode = root.add(new Node(renderer.mesh(walls.build())));
    const roofNode = root.add(new Node(renderer.mesh(roofG.build())));
    // Hinged door
    const dg = new GeoBuilder();
    for (let i = 0; i < 6; i++) dg.box(0.14 + i * 0.28, info.doorH / 2, 0, 0.26, info.doorH - 0.04, 0.09, i % 2 ? PAL.wood : PAL.woodDark);
    for (const h of [0.5, 2.0]) dg.box(0.84, h, 0.06, 1.66, 0.12, 0.04, PAL.iron);
    dg.blob(1.42, 1.15, 0.1, 0.06, 0.06, 0.06, PAL.iron);
    const [hx, hz] = local(x, z, yaw, -info.doorW / 2, opts.d / 2 - 0.15);
    const leaf = root.add(new Node(renderer.mesh(dg.build())));
    leaf.position = [hx, y + info.floor - 0.06, hz];
    leaf.rotation = [0, yaw, 0];
    const blocker = addBox(0, opts.d / 2 - 0.15, info.doorW, 0.2, 0, info.doorH, { noStand: true });
    const [dx, dz] = local(x, z, yaw, 0, opts.d / 2 - 0.15);
    doors.push({ id, name, open: false, angle: 0, yaw, leaf, blocker, pos: [dx, y + info.floor, dz] });
    interiors.push({ id, name, x, z, yaw, hw: opts.w / 2 - 0.15, hd: opts.d / 2 - 0.15, y0: y - 0.5, y1: y + 3.6, roofNode, wallNode });
    footprints.push([x, z, Math.max(opts.w, opts.d) / 2 + 1.5]);
    return api;
  };

  // The Salt Lantern tavern
  enterable('tavern', 'The Salt Lantern', 22, -0.5 - 2.8, 0, { w: 11, d: 8.4, wall: PAL.plasterWarm, roof: PAL.shingle }, (a) => {
    // Hearth on the back wall
    a.put((g) => {
      g.box(0, 1.75, 0, 2.2, 3.4, 0.5, PAL.stone);
      g.box(0, 0.55, 0.28, 1.3, 1.0, 0.1, 0x241a16);
      g.box(0, 1.2, 0.35, 1.8, 0.18, 0.35, PAL.woodDark);
      for (let i = 0; i < 4; i++) g.beam([-0.45 + i * 0.1, 0.12, 0.38], [0.15 + i * 0.12, 0.2, 0.52], 0.1, PAL.woodDark);
      g.cyl(-0.18, 0.18, 0.42, 0.16, 0, 0.55, 5, PAL.fire, { emissive: 2 });
      g.cyl(0.14, 0.18, 0.45, 0.2, 0, 0.72, 5, PAL.fire, { emissive: 2 });
      g.cyl(0.02, 0.2, 0.5, 0.1, 0, 0.4, 5, PAL.ember, { emissive: 2 });
      for (const x of [-0.6, 0.1, 0.65]) P.mug(g, x, 1.29, 0.38);
    }, -1.4, -3.7);
    a.solid(-1.4, -3.65, 2.2, 0.8, 2);
    emitters.push({ type: 'embers', pos: a.world(-1.4, -3.2, 0.6) });
    a.light(-1.4, 1.1, -2.9, [2.0, 0.95, 0.34], 9, 0.18);
    // Bar counter and kegs
    a.put((g) => {
      g.box(0, 0.55, 0, 0.7, 1.1, 3.6, PAL.wood);
      g.box(0, 1.14, 0, 0.92, 0.09, 3.75, PAL.woodDark);
      for (let i = 0; i < 6; i++) g.box(-0.37, 0.55, -1.5 + i * 0.6, 0.06, 1.0, 0.08, PAL.woodDark);
      for (const z of [-1.2, -0.2, 1.3]) P.mug(g, 0.05, 1.19, z);
    }, 3.3, -1.5);
    a.solid(3.3, -1.5, 0.9, 3.75, 1.2);
    for (let i = 0; i < 3; i++) a.put((g) => { g.box(0, 0.2, 0, 0.75, 0.4, 0.75, PAL.woodDark); g.at(0, 0.4, 0, 0, () => P.barrel(g, 1.05)); }, 4.75, -2.9 + i * 1.15);
    a.solid(4.8, -1.75, 0.8, 3.3, 1.3);
    a.put((g) => { for (const y of [1.9, 2.45]) { g.box(0, y, 0, 0.3, 0.07, 2.8, PAL.woodDark); for (let i = 0; i < 9; i++) g.cyl(0, y + 0.03, -1.25 + i * 0.31, 0.09, 0.05, 0.3, 7, [0x5b7a52, 0x7d4a38, 0xb59d72][i % 3]); } }, 5.05, 1.5);
    // Tables
    for (const [tx, tz] of [[-3.2, 1.1], [-3.4, -1.9], [1.0, -0.6]]) {
      a.put((g) => { P.table(g); g.at(0, 0, -0.75, 0, () => P.bench(g)); g.at(0, 0, 0.75, 0, () => P.bench(g)); P.mug(g, -0.4, 0.85, 0.1); P.mug(g, 0.5, 0.85, -0.2); g.blob(0.05, 0.89, 0.05, 0.16, 0.07, 0.11, 0xc08a48); g.cyl(-0.05, 0.85, -0.22, 0.04, 0.035, 0.18, 6, 0xe8dcb8); g.cyl(-0.05, 1.03, -0.22, 0.025, 0, 0.08, 5, PAL.ember, { emissive: 2 }); }, tx, tz);
      a.solid(tx, tz, 1.8, 0.9, 0.85);
    }
    a.put((g) => { g.box(0, 0.02, 0, 3.4, 0.03, 2.2, 0x7d3b32); g.box(0, 0.035, 0, 2.9, 0.03, 1.7, 0x9c6a42); }, -1.3, -1.4);
    a.put((g) => { P.lantern(g, 0, 0, 0); g.beam([0, 0.25, 0], [0, 0.7, 0], 0.03, PAL.iron); }, 0.6, 0.2, 2.5);
    a.put((g) => { P.lantern(g, 0, 0, 0); g.beam([0, 0.25, 0], [0, 0.7, 0], 0.03, PAL.iron); }, -3.3, -0.4, 2.5);
    a.light(0.6, 2.5, 0.2, [1.25, 0.76, 0.38], 8);
    a.light(-3.3, 2.5, -0.4, [1.25, 0.76, 0.38], 8);
    a.light(4.1, 2.4, -0.6, [0.9, 0.55, 0.28], 6);
  });
  place((g) => { g.box(0, 1.55, 0, 0.14, 3.1, 0.14, PAL.woodDark); g.box(0.55, 2.9, 0, 1.1, 0.1, 0.1, PAL.woodDark); g.box(0.62, 2.43, 0, 0.9, 0.65, 0.09, PAL.wood); P.lantern(g, 0.62, 2.43, 0.12); }, 17.4, 3.7, 0, [0.12, 3]);
  lights.push({ pos: [18, 3.7, 4], color: [1.5, 0.85, 0.35], radius: 9, night: true, flicker: 0.07 });

  // Kael and Daren's house
  enterable('home', "Kael and Daren's house", -19, 5.2, Math.PI / 2, { w: 7.2, d: 6, wall: PAL.plaster, roof: PAL.thatch }, (a) => {
    a.put((g) => P.bed(g, PAL.clothBlue), -2.5, -1.4);
    a.solid(-2.5, -1.4, 1.15, 2.2, 0.62);
    a.put((g) => P.bed(g, 0x7a4636), 2.5, -1.4);
    a.solid(2.5, -1.4, 1.15, 2.2, 0.62);
    a.put((g) => { P.table(g, 1.3, 0.8); P.mug(g, -0.3, 0.85, 0.1); P.mug(g, 0.3, 0.85, -0.1); g.box(0.02, 0.855, 0.05, 0.5, 0.012, 0.38, 0xd9c99c); g.beam([-0.15, 0.865, -0.05], [0.2, 0.865, 0.15], 0.008, 0x3b4c5c); }, 0.2, -2.1);
    a.solid(0.2, -2.1, 1.3, 0.8, 0.85);
    a.put((g) => { g.box(0, 0.3, 0, 1.0, 0.55, 0.55, PAL.wood); for (const x of [-0.35, 0.35]) g.box(x, 0.3, 0, 0.08, 0.58, 0.58, PAL.iron); }, -2.4, 1.9);
    a.solid(-2.4, 1.9, 1.05, 0.6, 0.62);
    a.put((g) => { g.box(0, 0.015, 0, 2.2, 0.03, 1.5, 0x6d5f45); }, 0, 0.3);
    a.put((g) => { for (const y of [1.55, 2.1]) { g.box(0, y, 0, 1.8, 0.07, 0.28, PAL.woodDark); for (let i = 0; i < 5; i++) g.cyl(-0.7 + i * 0.35, y + 0.03, 0, 0.09, 0.07, 0.2, 7, [0x8a7458, 0x5f7466, 0x9b5a40][i % 3]); } }, -1.4, -2.55);
    a.put((g) => { P.lantern(g, 0, 0, 0); g.beam([0, 0.25, 0], [0, 0.8, 0], 0.03, PAL.iron); }, 0, -0.3, 2.35);
    a.light(0, 2.3, -0.3, [1.15, 0.74, 0.4], 7);
  });

  // ---------- Blacksmith: open-sided forge ----------
  const bx = -17.5, bz = -2.2;
  cell(bx, bz).at(bx, TOWN_Y, bz - 0.9, 0, (g) => {
    for (const x of [-2.6, 2.6]) for (const z of [-1.7, 1.5]) g.box(x, 1.4, z, 0.22, 2.8, 0.22, PAL.woodDark);
    gableRoof(g, 5.4, 3.4, 2.8, 1.1, PAL.shingle, 0.35);
    g.box(0, 1.1, -1.75, 5.2, 2.2, 0.18, PAL.wood);
    for (let i = 0; i < 6; i++) { const x = -2 + i * 0.35; g.beam([x, 1.9, -1.62], [x, 1.2, -1.62], 0.05, PAL.woodDark); g.box(x, 1.17, -1.62, i % 2 ? 0.24 : 0.1, 0.14, 0.07, PAL.iron); }
    g.box(1.5, 0.5, -0.9, 1.5, 1.0, 1.1, PAL.stone);
    g.box(1.5, 1.02, -0.9, 1.1, 0.08, 0.75, PAL.fire, { emissive: 2 });
    for (let i = 0; i < 12; i++) g.blob(1.1 + (i % 4) * 0.26, 1.08, -1.1 + Math.floor(i / 4) * 0.2, 0.11, 0.07, 0.1, i % 3 ? 0x2b2220 : PAL.ember, { emissive: i % 3 ? 0 : 2 });
    g.box(1.5, 2.1, -1.15, 1.2, 1.2, 0.6, PAL.stoneDark);
    g.box(1.5, 3.5, -1.15, 0.55, 2.0, 0.55, PAL.stoneDark);
  });
  for (const x of [-2.6, 2.6]) for (const z of [-1.7, 1.5]) collision.circle(bx + x, bz - 0.9 + z, 0.16, 0, 4);
  collision.box(bx, bz - 0.9 - 1.75, 5.3, 0.25, 0, TOWN_Y + 2.3, 0, { noStand: true });
  collision.box(bx + 1.5, bz - 1.8, 1.55, 1.15, 0, TOWN_Y + 1.15, 0, { noCamera: true, noStand: true });
  footprints.push([bx, bz - 0.8, 4]);
  lights.push({ pos: [bx + 1.5, TOWN_Y + 1.5, bz - 1.5], color: [2.0, 0.8, 0.25], radius: 7, flicker: 0.2 });
  emitters.push({ type: 'embers', pos: [bx + 1.5, TOWN_Y + 1.15, bz - 1.8] }, { type: 'smoke', pos: [bx + 1.5, TOWN_Y + 4.6, bz - 2.05] });
  place(P.anvil, bx - 0.1, bz - 0.5, 0, [0.4, 0.85]);
  place((g) => P.barrel(g), bx - 2.0, bz - 1.9, 0, [0.4, 0.85]);
  place(P.woodpile, bx - 3.8, bz - 1.6, Math.PI / 2, [1.7, 0.95, 0.9]);

  // ---------- Market square ----------
  place((g) => P.marketStall(g, PAL.cloth, ['apple', 'greens', 'bread']), -8.5, 5.2, 0, [2.8, 1.7, 1.0]);
  place((g) => P.marketStall(g, PAL.clothBlue, ['cloth']), 7.2, 5.0, 0, [2.8, 1.7, 1.0]);
  place((g) => P.marketStall(g, 0x6f7f45, ['fish']), 13.2, 6.2, -0.25, [2.8, 1.7, 1.0]);
  place((g) => {
    g.cyl(0, 0, 0, 1.15, 1.1, 0.75, 12, PAL.stone, { caps: false });
    g.cyl(0, 0.75, 0, 1.18, 1.18, 0.14, 12, PAL.stoneDark, { caps: false });
    g.cyl(0, 0.02, 0, 0.92, 0.92, 0.5, 12, 0x1e3a40);
    for (const x of [-1.0, 1.0]) g.box(x, 1.45, 0, 0.16, 1.7, 0.16, PAL.woodDark);
    gableRoof(g, 2.2, 1.3, 2.3, 0.6, PAL.shingle, 0.2);
    g.beam([-1, 1.85, 0], [1, 1.85, 0], 0.12, PAL.wood);
    g.beam([0.1, 1.85, 0], [0.1, 1.25, 0], 0.025, PAL.rope);
    g.cyl(0.1, 0.98, 0, 0.16, 0.2, 0.28, 8, PAL.wood);
  }, -5.5, -1.9, 0, [1.2, 1.0]);

  // Barrels, crates and clutter
  const clutter = [
    ['barrel', -11, 4.8], ['barrel', -11.2, 5.7], ['crate', -6.3, 5.9], ['sack', -10.4, 6.5], ['crate', 9.6, 4.6], ['sack', 4.9, 5.7], ['barrel', 15.4, 5.4],
    ['crate', -14, 13.9], ['crate', -13.1, 14.3], ['barrel', -14.3, 12.9], ['barrel', 2.8, 14.1], ['barrel', 3.7, 14.5], ['crate', 16.5, 14], ['crate', 17.4, 13.4], ['crate', 16.9, 13.8, 0.8],
    ['sack', 18.2, 14.4], ['sack', 18.6, 13.7], ['barrel', 24, 14.2], ['barrel', 27.7, 1.3], ['barrel', 28.4, 1.9], ['crate', -23.4, 9.8], ['barrel', 5.1, -7], ['sack', -4.6, -6],
  ];
  for (const [kind, x, z, lift] of clutter) {
    const fn = kind === 'barrel' ? (g) => P.barrel(g) : kind === 'crate' ? (g) => P.crate(g) : P.sack;
    const h = kind === 'sack' ? 0.5 : 0.82;
    place(fn, x, z, (x * 7 + z) % 1.2, lift ? null : kind === 'crate' ? [0.82, 0.82, h] : [0.36, h], lift ? TOWN_Y + lift : null);
  }
  for (const [x, z] of [[-3.2, 9.2], [3.6, -3.4], [-12.5, -0.9], [14.8, -2.2], [-3.2, -13], [3.8, -28], [28, 9.2]]) {
    place(P.lanternPost, x, z, 0, [0.12, 2.6]);
    lights.push({ pos: [x + 0.48, baseY(x, z) + 2.2, z], color: [1.35, 0.76, 0.32], radius: 10, night: true, flicker: 0.08 });
  }
  place(P.netRack, 25.5, 12.4, 0.35, [3.1, 0.35, 1.9]);
  place(P.netRack, -36, 8.5, -0.5, [3.1, 0.35, 1.9]);
  place((g) => { g.at(0, 0.4, 0, 0, () => { for (let i = 0; i < 2; i++) g.box(0, i * 0.5, 0, 2.2, 0.09, 0.08, PAL.woodDark); }); for (const x of [-1, 1]) g.box(x, 0.6, 0, 0.12, 1.2, 0.12, PAL.woodDark); for (let i = 0; i < 8; i++) { g.blob(-0.8 + i * 0.23, 0.68, 0, 0.05, 0.19, 0.03, 0x9fa9a4); g.tri([-0.86 + i * 0.23, 0.44, 0], [-0.74 + i * 0.23, 0.44, 0], [-0.8 + i * 0.23, 0.54, 0], 0x8a938f); } }, 21, 13.1, 0, [2.2, 0.25, 1.2]);
  place((g) => { // hand cart
    g.box(0, 0.72, 0, 1.1, 0.1, 1.7, PAL.plank);
    for (const x of [-0.55, 0.55]) { g.box(x, 0.92, 0, 0.07, 0.34, 1.7, PAL.wood); g.at(x * 1.18, 0.45, 0.15, 0, () => { g.at(0, 0, 0, 0, () => g.cyl(0, -0.05, 0, 0.45, 0.45, 0.1, 12, PAL.woodDark), 0, Math.PI / 2); }); g.beam([x * 0.8, 0.72, -0.8], [x * 0.8, 0.45, -1.7], 0.08, PAL.woodDark); }
    g.at(0.1, 0.77, 0.3, 0.3, () => P.sack(g)); g.at(-0.2, 0.77, -0.25, 0, () => P.sack(g));
  }, 4.4, -11.6, 0.5, [1.3, 1.8, 1.0]);

  // Fences and garden plots
  const fenceRun = (x, z, len, yaw) => place((g) => P.fence(g, len), x, z, yaw, [len, 0.2, 1.0]);
  fenceRun(-13.8, -11.8, 6, 0); fenceRun(14, -14.5, 7, 0); fenceRun(-13, -27.5, 8, 0.1); fenceRun(15.5, -26, 7, Math.PI / 2); fenceRun(37, -9, 9, Math.PI / 2);
  for (const [x, z] of [[-14, -15], [15, -18]]) place((g) => { for (let r = 0; r < 4; r++) { g.box(0, 0.05, -1.2 + r * 0.8, 3.4, 0.14, 0.45, 0x5c4630); for (let i = 0; i < 9; i++) g.blob(-1.5 + i * 0.37, 0.18, -1.2 + r * 0.8, 0.13, 0.12, 0.13, r % 2 ? 0x6f9a3f : 0x8aa84a, { noise: 0.2, seg: 6, rings: 4, sway: 0.01 }); } }, x, z);

  // Signpost where the north road leaves town
  place((g) => { g.box(0, 1.0, 0, 0.16, 2.0, 0.16, PAL.woodDark); g.at(0, 1.75, 0, 0.1, () => g.box(0.45, 0, 0.06, 1.1, 0.28, 0.07, PAL.woodLight)); g.at(0, 1.38, 0, -0.15, () => g.box(-0.4, 0, 0.06, 1.0, 0.28, 0.07, PAL.wood)); }, 2.9, -16, 0, [0.14, 2]);

  // Old watch-stone ruin up the forest road: a place worth walking to.
  const rx = -13, rz = -73, ry = terrainHeight(rx, rz);
  cell(rx, rz).at(rx, ry, rz, 0, (g) => {
    const hts = [3.6, 2.2, 0.9, 0, 0, 1.4, 2.9, 4.1, 3.2, 1.8, 2.5, 3.0];
    hts.forEach((h, i) => {
      if (!h) return;
      const a = (i / hts.length) * 6.283;
      for (let k = 0; k * 0.46 < h; k++) g.at(Math.sin(a) * 3.2, k * 0.46, Math.cos(a) * 3.2, a, () => g.box(k % 2 ? 0.12 : -0.12, 0.2, 0, 1.55, 0.44, 0.65, k % 3 ? PAL.stone : 0x778068));
      collision.box(rx + Math.sin(a) * 3.2, rz + Math.cos(a) * 3.2, 1.65, 0.7, ry - 2, ry + h, a);
    });
    for (let i = 0; i < 16; i++) g.at(Math.sin(i * 2.3) * (1 + (i % 5)), 0.1, Math.cos(i * 1.7) * (1 + (i % 4)), i, () => g.box(0, 0, 0, 0.6, 0.35, 0.45, PAL.stoneDark));
    g.box(0, 0.5, 0, 0.7, 1.1, 0.4, 0x8d9184);
    for (let i = 0; i < 4; i++) g.box(-0.18 + i * 0.12, 0.65 + (i % 2) * 0.12, 0.21, 0.05, 0.3, 0.02, 0x4d5148);
  });
  collision.box(rx, rz, 0.75, 0.45, ry - 1, ry + 1.05, 0);
  footprints.push([rx, rz, 5.5]);

  // ---------- Deserters' camp ----------
  const tent = (g, color) => {
    for (const s of [-1, 1]) g.quad([s * 1.35, 0, -1.2], [s * 1.35, 0, 1.2], [0, 1.65, 1.2], [0, 1.65, -1.2], color);
    g.tri([-1.35, 0, -1.2], [1.35, 0, -1.2], [0, 1.65, -1.2], color);
    g.tri([-1.35, 0, 1.2], [-0.45, 0, 1.2], [0, 1.65, 1.2], color); g.tri([0.45, 0, 1.2], [1.35, 0, 1.2], [0, 1.65, 1.2], color);
    for (const z of [-1.24, 1.24]) { g.beam([-1.4, 0, z], [0.12, 1.85, z], 0.08, PAL.woodDark); g.beam([1.4, 0, z], [-0.12, 1.85, z], 0.08, PAL.woodDark); }
  };
  place((g) => tent(g, 0x8a7a55), 33.5, -59, -1.9, [2.6, 2.4, 1.5]);
  place((g) => tent(g, 0x6d5a48), 27, -71.5, 0.25, [2.6, 2.4, 1.5]);
  place((g) => {
    for (let i = 0; i < 9; i++) g.blob(Math.sin(i * 0.7) * 0.55, 0.1, Math.cos(i * 0.7) * 0.55, 0.17, 0.13, 0.17, PAL.stoneDark, { noise: 0.2, seg: 6, rings: 4 });
    for (let i = 0; i < 4; i++) g.beam([Math.sin(i * 1.6) * 0.42, 0.06, Math.cos(i * 1.6) * 0.42], [0, 0.24, 0], 0.11, PAL.woodDark);
    g.cyl(-0.1, 0.12, 0, 0.16, 0, 0.55, 5, PAL.fire, { emissive: 2 }); g.cyl(0.12, 0.12, 0.08, 0.13, 0, 0.42, 5, PAL.ember, { emissive: 2 });
  }, 25.2, -63.2, 0, [0.65, 0.5]);
  lights.push({ pos: [25.2, terrainHeight(25.2, -63.2) + 0.9, -63.2], color: [2.1, 0.95, 0.3], radius: 12, flicker: 0.2, night: false });
  emitters.push({ type: 'embers', pos: [25.2, terrainHeight(25.2, -63.2) + 0.4, -63.2] }, { type: 'smoke', pos: [25.2, terrainHeight(25.2, -63.2) + 1.0, -63.2] });
  place((g) => P.crate(g), 32.6, -70.4, 0.4, [0.82, 0.82, 0.82]);
  place((g) => P.barrel(g), 31.5, -71, 0, [0.36, 0.82]);
  place(P.sack, 33.3, -69.4, 1, [0.28, 0.5]);
  place(P.woodpile, 21, -70.5, 0.6, [1.7, 0.95, 0.9]);
  footprints.push([26, -62, 11], [27, -71, 3], [33.5, -59, 3]);

  // Straw practice figure beside the forge
  place((g) => {
    g.box(0, 0.6, 0, 0.14, 1.2, 0.14, PAL.woodDark); g.box(0, 1.3, 0, 0.95, 0.1, 0.1, PAL.woodDark);
    g.blob(0, 1.12, 0, 0.27, 0.38, 0.22, 0xc4a85c, { noise: 0.14 }); g.blob(0, 1.65, 0, 0.16, 0.18, 0.16, 0xcdb268, { noise: 0.12 });
    for (const y of [0.95, 1.28]) g.cyl(0, y, 0, 0.265, 0.265, 0.05, 10, PAL.rope, { caps: false });
  }, -13.2, -5.4, 0.3, [0.28, 1.8]);

  // ---------- Harbour ----------
  buildQuay(cell(0, QUAY.z), collision);
  const harbourG = new GeoBuilder();
  pier(harbourG, collision, -9, QUAY.z + 0.2, 37, 3.4, lights);
  pier(harbourG, collision, 10, QUAY.z + 0.2, 31, 4.2, lights);
  // T-head on the west pier
  for (let x = -14, i = 0; x < -4; x += 0.45, i++) harbourG.box(x + 0.2, DECK_Y - 0.065, 38.4, 0.42, 0.12, 2.9, i % 3 ? PAL.plank : PAL.wood);
  collision.box(-9, 38.4, 10, 2.9, DECK_Y - 0.3, DECK_Y - 0.005, 0, { noCamera: true });
  for (const x of [-13.8, -11, -7, -4.2]) harbourG.cyl(x, -3.4, 39.7, 0.2, 0.17, DECK_Y + 3.75, 7, PAL.woodDark);
  for (const [fn, x, z, solid] of [[(g) => P.barrel(g), -10.2, 25, [0.36, 0.82]], [(g) => P.crate(g, 0.7), 11.5, 22, [0.72, 0.72, 0.7]], [(g) => P.crate(g, 0.7), 11.4, 22.9, [0.72, 0.72, 0.7]], [P.sack, 8.6, 29.6, [0.28, 0.5]], [P.ropeCoil, -7.9, 33, null], [(g) => P.barrel(g), 8.5, 19.5, [0.36, 0.82]]]) {
    harbourG.at(x, DECK_Y, z, x, () => fn(harbourG));
    if (solid) solid.length === 2 ? collision.circle(x, z, solid[0], 0, DECK_Y + solid[1], { noCamera: true }) : collision.box(x, z, solid[0], solid[1], 0, DECK_Y + solid[2], x, { noCamera: true });
  }
  root.add(new Node(renderer.mesh(harbourG.build())));

  const ship = root.add(new Node(renderer.mesh(merchantShip())));
  ship.position = [15.3, 0.55, 29]; ship.rotation = [0, 0.02, 0];
  const shipCollider = collision.box(15.3, 29, 5.4, 15, -4, 0.45, 0.02, { noStand: true });
  floaters.push({ node: ship, y: 0.55, amp: 0.07, phase: 0 });
  const boats = [[0x3f6580, -13.4, 22, 0.15], [0x8f5a38, -4.5, 27, -0.2], [0x5c7048, 3.5, 21.5, 1.3], [0x9a4436, -3.8, 38.5, 1.8]];
  boats.forEach(([c, x, z, yaw], i) => {
    const b = root.add(new Node(renderer.mesh(rowboat(c))));
    b.position = [x, 0.4, z]; b.rotation = [0, yaw, 0];
    collision.box(x, z, 1.4, 3.5, -2, 0.45, yaw, { noStand: true, noCamera: true });
    floaters.push({ node: b, y: 0.4, amp: 0.07, phase: i * 1.7 + 1 });
  });
  place((g) => g.at(0, 0.5, 0, 0, () => { const data = rowboat(0x7a5a3a); for (let i = 0; i < data.length; i += 33) { const p = [0, 11, 22].map((k) => g.point([data[i + k], data[i + k + 1], data[i + k + 2]])); g.raw(p, [0, 11, 22].map((k) => g.dir([data[i + k + 3], data[i + k + 4], data[i + k + 5]])), [0, 11, 22].map((k) => [data[i + k + 6], data[i + k + 7], data[i + k + 8]])); } }, 0, 0.18), -43, 13.5, 0.9, [1.5, 3.4, 0.7]);

  lighthouse(cell(-58, 30), collision, -57, 27, lights);
  // Sea stacks and an islet on the horizon
  const sea = new GeoBuilder();
  for (const [x, z, s] of [[48, 62, 4], [53, 66, 2.2], [-62, 78, 3.2], [-20, 120, 7], [-10, 126, 4.5]]) {
    sea.blob(x, -0.5, z, s, s * 1.1, s * 0.85, 0x6f6a63, { noise: 0.3, seg: 9, rings: 7 });
    sea.blob(x, s * 0.5, z, s * 0.55, s * 0.28, s * 0.5, 0x50703a, { noise: 0.2 });
    collision.circle(x, z, s * 0.9, -4, s);
  }
  root.add(new Node(renderer.mesh(sea.build())));

  buildNorth({ renderer, root, cell, place, collision, lights, emitters, footprints, floaters, addHouse, enterable, local, baseY });
  buildSea({ renderer, root, cell, place, collision, lights, emitters, footprints, floaters, addHouse });

  // ---------- Terrain, vegetation, water ----------
  for (const data of buildTerrain()) { const n = root.add(new Node(renderer.mesh(data))); n.castShadow = true; }
  const blocked = (x, z, pad) => (x > -26 && x < 34 && z > -13 && z < 17) || (roadDistance(x, z) < pad + 0.9) || footprints.some(([fx, fz, r]) => Math.hypot(x - fx, z - fz) < r + pad);
  for (const veg of buildVegetation(collision, blocked)) {
    const n = root.add(new Node(renderer.mesh(veg.data, veg.instances)));
    if (veg.small) n.castShadow = false;
  }
  for (const g of cells.values()) if (!g.empty) root.add(new Node(renderer.mesh(g.build())));
  renderer.waterMesh(buildWater());
  return { root, collision, lights, emitters, interiors, doors, floaters, ship, shipCollider };
}

export function interiorAt(interiors, pos) {
  for (const it of interiors) {
    const dx = pos[0] - it.x, dz = pos[2] - it.z, c = Math.cos(it.yaw), s = Math.sin(it.yaw);
    if (Math.abs(dx * c - dz * s) < it.hw && Math.abs(dx * s + dz * c) < it.hd && pos[1] > it.y0 && pos[1] < it.y1) return it;
  }
  return null;
}
