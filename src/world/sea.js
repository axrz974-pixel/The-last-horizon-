// The southern sea: Skall Landing (pier, houses, stall) and the wreck on Gull Isle. The ship itself lives in systems/sailing.js.
import { Node } from '../engine/scene.js';
import { PAL, marketStall } from './props.js';
import * as P from './props.js';
import { pier, rowboat } from './harbour.js';
import { SKALL, ISLES, COVE, TOOTH } from '../data/sea.js';

export function buildSea(c) {
  const { renderer, root, cell, place, collision, lights, emitters, footprints, floaters, addHouse } = c;
  const V = SKALL.village, VY = V.y, pr = SKALL.pier;

  // ---------- Skall Landing ----------
  pier(cell(pr.x, 252), collision, pr.x, pr.z0, pr.z1, 3.4, lights);
  footprints.push([pr.x, 262, 10]);
  const lamp = (x, z) => { place(P.lanternPost, x, z, 0, [0.12, 2.6], VY); lights.push({ pos: [x + 0.48, VY + 2.2, z], color: [1.35, 0.76, 0.32], radius: 10, night: true, flicker: 0.08 }); };
  addHouse(V.x - 15, V.z + 4, 0.5, { y: VY, w: 6, d: 5, wall: PAL.woodDark, roof: PAL.shingle });
  addHouse(V.x + 15, V.z + 2, -0.5, { y: VY, w: 5.6, d: 4.8, wall: PAL.plasterWarm, roof: PAL.thatch });
  addHouse(V.x + 1, V.z + 13, 0, { y: VY, w: 8, d: 5.6, wall: PAL.woodDark, roof: PAL.thatch, floors: 2 });
  addHouse(V.x - 4, V.z - 14, Math.PI, { y: VY, w: 5, d: 4.4, wall: PAL.plaster, roof: PAL.shingle });
  place((g) => marketStall(g, 0x3c6e84, true), V.x + 1, V.z - 8, Math.PI, [2.8, 1.5, 1.0], VY);
  for (const [x, z] of [[V.x - 6, V.z - 9], [V.x + 9, V.z - 6], [V.x + 2, V.z + 6]]) lamp(x, z);
  for (const [x, z, yaw] of [[V.x - 12, V.z - 6, 0.3], [V.x + 12, V.z - 11, -0.4]]) place(P.netRack, x, z, yaw, [2.6, 0.6, 1.8], VY);
  for (const [x, z] of [[V.x - 8, V.z - 11], [V.x + 7, V.z - 12], [V.x + 5, V.z - 11.4]]) place((g) => P.barrel(g), x, z, 0, [0.36, 0.82], VY);
  for (const [x, z] of [[V.x + 6, V.z - 10], [V.x - 3, V.z - 9]]) place((g) => P.crate(g, 0.7), x, z, 0.4, [0.72, 0.72, 0.7], VY);
  // A beached boat and a few posts along the shore path
  const beached = root.add(new Node(renderer.mesh(rowboat(0x6b4f3a))));
  beached.position = [pr.x - 12, 1.15, 262]; beached.rotation = [0, 1.2, 0.18];
  collision.box(pr.x - 12, 262, 1.4, 3.5, 0.4, 1.9, 1.2, { noStand: true, noCamera: true });
  footprints.push([V.x, V.z, 24]);

  // ---------- Gull Isle: a ruined watch-post above a small cove ----------
  const G = ISLES[0], gx = G.x + 6, gz = G.z - 4;
  place((g) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.box(Math.sin(a) * 2.6, 0.5 + (i % 3) * 0.3, Math.cos(a) * 2.6, 1.0, 1.0 + (i % 3) * 0.6, 0.8, i % 2 ? PAL.stone : PAL.stoneDark); } }, gx, gz, 0.3, null, undefined);
  footprints.push([gx, gz, 6]);
  place((g) => { g.box(0, 0.35, 0, 0.9, 0.6, 0.6, PAL.woodDark); g.box(0, 0.7, 0, 0.96, 0.1, 0.66, PAL.wood); g.box(0, 0.45, 0.31, 0.12, 0.2, 0.04, 0x80868d); }, gx + 0.4, gz + 0.2, 0.4, [0.9, 0.6, 0.7]);
  // ---------- the cove: a plain landing pier below the shelf ----------
  const cp = COVE.pier;
  pier(cell(cp.x, 180), collision, cp.x, cp.z0, cp.z1, 3.0, lights);
  footprints.push([COVE.x, COVE.z, COVE.r + 2], [cp.x, 180, 9]);
  // ---------- the Hollow Tooth: a signal station at the foot of a sea-stack ----------
  const tp = TOOTH.pier, st = TOOTH.station, TY = 2.6;
  pier(cell(tp.x, 354), collision, tp.x, tp.z0, tp.z1, 3.0, lights);
  footprints.push([tp.x, 374, 13], [tp.x, 352, 9]);
  place((g) => { g.cyl(0, 0, 0, 2.3, 1.9, 7.2, 12, PAL.stone); g.cyl(0, 7.2, 0, 2.6, 2.6, 0.35, 12, PAL.stoneDark); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.box(Math.sin(a) * 2.35, 7.8, Math.cos(a) * 2.35, 0.5, 0.9, 0.5, PAL.stone); } g.box(0, 3.2, 2.0, 0.9, 1.7, 0.4, PAL.woodDark); }, st.x, st.z + 3, 0, [2.3, 7.8], TY);
  place((g) => { g.box(0, 1.2, 0, 5.2, 2.4, 4.2, PAL.woodDark); g.box(0, 2.7, 0, 5.8, 0.3, 4.8, PAL.slate); g.box(0, 2.4, 0, 5.6, 0.1, 4.6, PAL.shingle); g.box(0, 1.0, 2.15, 1.0, 1.9, 0.1, PAL.wood); }, tp.x - 8, 373, 0.4, [5.2, 2.6, 4.2], TY);
  place((g) => { g.cyl(0, 0, 0, 0.5, 0.35, 0.9, 8, PAL.stoneDark); g.blob(0, 1.05, 0, 0.35, 0.3, 0.35, PAL.fire, { emissive: 1 }); }, tp.x + 6, 372, 0, [0.5, 1.1], TY);
  lights.push({ pos: [tp.x + 6, TY + 1.4, 372], color: [1.6, 0.9, 0.35], radius: 14, night: true, flicker: 0.12 });
  place((g) => { g.box(0, 0.35, 0, 0.9, 0.6, 0.6, PAL.woodDark); g.box(0, 0.7, 0, 0.96, 0.1, 0.66, PAL.wood); g.box(0, 0.45, 0.31, 0.12, 0.2, 0.04, 0x80868d); }, tp.x - 8.5, 376.4, 0.4, [0.9, 0.6, 0.7], TY);
  // The wreck of a fishing boat in the shallows to the north-west
  const wreck = root.add(new Node(renderer.mesh(rowboat(0x4d4238))));
  wreck.position = [G.x - 22, 0.0, G.z - 34]; wreck.rotation = [0.05, 2.1, 0.5];
  floaters.push({ node: wreck, y: 0.0, amp: 0.02, phase: 3.3 });
}
