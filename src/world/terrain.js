// Greyhaven terrain: flat town shelf, stone quay, western beach, northern hills and headlands.
import { clamp, lerp, smooth, noise2, hex, mix3, cross, normalize } from '../core/math.js';
import { GeoBuilder } from '../engine/geometry.js';
import { ISLES, SKALL, COVE, TOOTH } from '../data/sea.js';

export const TOWN_Y = 1.2;
export const QUAY = { x0: -22, x1: 30, z: 16 };
export const BOUNDS = { x0: -130, x1: 215, z0: -330, z1: 440 };

// Phase 8 northern country. Coordinates are shared with the builders in wilds.js and with the data files.
export const BRIDGE_Y = 4.0;
export const NORTH = {
  village: { x: -4, z: -222, y: 2.2, r: 34 },
  lake: { x: 58, z: -172, r: 21 },
  river: [[40, -166], [18, -156], [4, -152], [-14, -150], [-40, -156], [-66, -168], [-92, -170]],
  hill: { x: -92, z: -262, r: 30 },
  bridge: { x: 3.6, z: -152.4 },
  road: [[6, -104], [9, -124], [5, -143], [3.6, -152.4], [1, -168], [-4, -190], [-4, -205], [-3, -236], [2, -262], [0, -296], [-2, -322]],
};

function segDist(line, x, z) {
  let best = 1e9;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
  }
  return best;
}

export function roadDistance(x, z) {
  const roads = [
    [[0, 14], [0, -14], [2, -34], [-5, -55], [-2, -78], [6, -104]], // north road into the forest
    NORTH.road, [[-4, -205], [-30, -212], [-52, -226]], [[-3, -236], [28, -244], [46, -262]], [[5, -143], [26, -146], [50, -152]],
    [[-30, 2], [-12, 1], [0, 0], [14, 1], [32, 3]], // high street
    [[-18, 11], [0, 11], [28, 11]], // quay road
    [[-30, 2], [-36, 10], [-40, 17]], // path to the beach
    [[0, -14], [-14, -17], [-24, -16]],
    [[2, -34], [16, -38], [30, -44]],
    [[-1, -43], [10, -50], [18, -56], [25, -61]], // trail to the deserters' camp
  ];
  let best = 1e9;
  for (const line of roads) for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
  }
  return best;
}

export function terrainHeight(x, z) {
  // How much this column is quay (hard edge) vs. natural shore.
  const quay = x > QUAY.x0 && x < QUAY.x1;
  let h;
  const beach = lerp(TOWN_Y, -3.2, smooth(9, 30, z + Math.sin(x * 0.11) * 2.2));
  if (quay) h = z <= QUAY.z ? TOWN_Y : -3.2;
  else h = beach;

  // Headlands wrap the bay on both sides.
  const head = smooth(46, 70, Math.abs(x + 4) + (noise2(x * 0.07, z * 0.07) - 0.5) * 9) * (1 - smooth(34, 52, z)) * (1 - smooth(-98, -128, z));
  if (head > 0) h = Math.max(h, lerp(h, 9 + noise2(x * 0.06, z * 0.06) * 9, head));

  // Rolling hills inland.
  if (z < -20) {
    const rise = smooth(-20, -105, z);
    const flatRoad = smooth(2, 11, roadDistance(x, z));
    const valley = 1 - 0.8 * smooth(-112, -165, z);
    h += rise * 7 * valley + (noise2(x * 0.055, z * 0.055) - 0.4) * 5.5 * smooth(-22, -50, z) * (0.25 + 0.75 * flatRoad) * (1 - 0.35 * smooth(-120, -170, z));
  }
  if (z < -110) {
    h += (noise2(x * 0.032 + 9, z * 0.032) - 0.42) * 16 * smooth(-150, -200, z) * smooth(7, 24, roadDistance(x, z)) * smooth(-300, -262, z);
    // No dry dips: low ground is lifted so only the real lake and river hold water.
    if (h < 2.4) h = 2.4 - (2.4 - h) * 0.12;
    h += (1.0 + (noise2(x * 0.045 + 31, z * 0.045) - 0.4) * 9) * smooth(-135, -175, z) * smooth(-312, -270, z) * smooth(5, 20, roadDistance(x, z) + 8 * (1 - smooth(-175, -200, z)));
    h = Math.max(h, 1.6);
    // Lake, river and the village shelf.
    const L = NORTH.lake, ld = Math.hypot(x - L.x, z - L.z) + (noise2(x * 0.09, z * 0.09) - 0.5) * 5;
    h = Math.min(h, lerp(-2.6, h, smooth(L.r * 0.6, L.r * 1.02, ld)));
    const B = NORTH.bridge;
    h = lerp(h, BRIDGE_Y, smooth(17, 8, Math.hypot(x - B.x, z - B.z)));
    const rd = segDist(NORTH.river, x, z) + (noise2(x * 0.2, z * 0.2) - 0.5) * 0.7;
    h = Math.min(h, lerp(-1.9, h, smooth(1.6, 5.2, rd)));
    const HL = NORTH.hill;
    h += 17 * smooth(HL.r, 3, Math.hypot(x - HL.x, z - HL.z) + (noise2(x * 0.1, z * 0.1) - 0.5) * 6);
    const V = NORTH.village, vd = Math.hypot(x - V.x, (z - V.z) * 0.9);
    h = lerp(h, V.y, smooth(V.r * 1.4, V.r * 0.92, vd));
  }
  // Islands in the southern sea.
  if (z > 100) for (const I of ISLES) {
    const d = Math.hypot(x - I.x, (z - I.z) * 0.85) + (noise2(x * 0.045 + I.x, z * 0.045) - 0.5) * I.r * 0.35;
    if (d < I.r * 1.45) h = Math.max(h, -3.2 + (I.peak + 3.2) * Math.pow(smooth(I.r * 1.3, I.r * 0.15, d), 1.45) + (noise2(x * 0.09, z * 0.09) - 0.5) * 1.6 * smooth(I.r * 0.9, I.r * 0.4, d));
  }
  if (z > 260 && z < 340) { const V = SKALL.village, vd = Math.hypot(x - V.x, (z - V.z) * 0.9); if (vd < V.r * 1.5) h = lerp(h, V.y, smooth(V.r * 1.4, V.r * 0.92, vd)); }
  if (z > 170 && z < 235) { const cd = Math.hypot(x - COVE.x, (z - COVE.z) * 0.9); if (cd < COVE.r * 1.5) h = lerp(h, COVE.y, smooth(COVE.r * 1.4, COVE.r * 0.92, cd)); }
  if (z > 340 && z < 420) { const td = Math.hypot(x - TOOTH.x, (z - 374) * 0.9); if (td < 15) h = lerp(h, 2.6, smooth(14, 9.2, td)); }
  // Mountain rim.
  const rx0 = lerp(84, 128, smooth(-100, -140, z));
  const rim = Math.max(smooth(rx0, rx0 + 52, Math.abs(x)), smooth(-318, -372, z)) * (1 - smooth(40, 75, z));
  if (rim > 0) h += rim * (18 + noise2(x * 0.028, z * 0.028) * 42 + noise2(x * 0.09, z * 0.09) * 9);
  return h;
}

const C = {
  grassA: hex(0x65833a), grassB: hex(0x8a9a47), grassDark: hex(0x47662f), dirt: hex(0x8d7150), cobble: hex(0x8f877a),
  sand: hex(0xcdb683), wet: hex(0x8f7d5c), rock: hex(0x77706a), rockWarm: hex(0x8b7b68), snow: hex(0xdfe3e8), seabed: hex(0x3c5348),
};

function groundColor(x, y, z, slope) {
  const n = noise2(x * 0.16, z * 0.16), n2 = noise2(x * 0.55, z * 0.55);
  let c = mix3(C.grassA, C.grassB, n);
  if (z < -52) c = mix3(c, C.grassDark, smooth(-52, -70, z));
  if (y < 1.0 && z > 5) c = mix3(C.sand, C.wet, smooth(0.35, -0.15, y));
  if (z < -110 && y < 0.7) c = mix3(C.sand, C.wet, smooth(0.3, -0.2, y));
  if (y < -0.7) c = mix3(C.wet, C.seabed, smooth(-0.7, -2.2, y));
  if (slope > 0.62 && y > -0.5) c = mix3(C.rock, C.rockWarm, n2);
  if (y > 34 + n * 9 && slope < 1.5) c = C.snow;
  const rd = roadDistance(x, z) + (n2 - 0.5) * 1.1;
  const inTown = x > -23 && x < 31 && z > -16 && z < 17;
  if (y > 0.5 && y < 12) {
    if (inTown && (rd < 2.4 || z > 8.5)) c = mix3(C.cobble, C.dirt, n2 * 0.55);
    else if (rd < 1.9) c = mix3(C.dirt, c, smooth(1.2, 1.9, rd));
    else if (inTown) c = mix3(c, C.dirt, smooth(0.45, 0.8, n) * 0.75);
  }
  return c;
}

/** Build terrain chunks (non-indexed, faceted) for culling. */
export function buildTerrain() {
  const chunks = [];
  const STEP = 2, SIZE = 40;
  for (let cx = -200; cx < 240; cx += SIZE) {
    for (let cz = -400; cz < 440; cz += SIZE) {
      if (cz >= 80 && !ISLES.some((I) => cx + SIZE > I.x - I.r * 1.5 && cx < I.x + I.r * 1.5 && cz + SIZE > I.z - I.r * 1.5 && cz < I.z + I.r * 1.5)) continue; // open sea has no ground to draw
      const g = new GeoBuilder();
      for (let x = cx; x < cx + SIZE; x += STEP) for (let z = cz; z < cz + SIZE; z += STEP) {
        // Align the quay edge exactly with a grid line (z = 16).
        const pt = (px, pz) => [px, terrainHeight(px, pz === QUAY.z && px > QUAY.x0 && px < QUAY.x1 ? pz - 0.001 : pz), pz];
        const a = pt(x, z), b = pt(x, z + STEP), c = pt(x + STEP, z + STEP), d = pt(x + STEP, z);
        for (const t of [[a, b, c], [a, c, d]]) {
          const [p, q, r] = t;
          const n = normalize(cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]));
          const slope = Math.sqrt(Math.max(0, 1 - n[1] * n[1])) / Math.max(n[1], 0.05);
          const mx = (p[0] + q[0] + r[0]) / 3, my = (p[1] + q[1] + r[1]) / 3, mz = (p[2] + q[2] + r[2]) / 3;
          const cols = t.map((v) => groundColor((v[0] * 2 + mx) / 3, my, (v[2] * 2 + mz) / 3, slope));
          g.raw(t, [n, n, n], cols);
        }
      }
      chunks.push(g.build());
    }
  }
  return chunks;
}

/** Water grid storing depth per vertex so the shader can draw shallows and foam. */
export function buildWater() {
  const out = [];
  const add = (x0, x1, z0, z1, step) => {
    for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
      const v = (px, pz) => [px, pz, Math.max(-1, -terrainHeight(px, pz))];
      const a = v(x, z), b = v(x, z + step), c = v(x + step, z + step), d = v(x + step, z);
      if (Math.max(a[2], b[2], c[2], d[2]) <= -0.3) continue;
      out.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  };
  add(-120, 120, 4, 80, 2);
  add(-120, 120, -200, -130, 2); // lake and river
  add(-480, -120, 0, 80, 40);
  add(120, 480, 0, 80, 40);
  add(-480, 480, 80, 480, 20);
  return new Float32Array(out);
}
