// Instanced vegetation and rocks.
import { GeoBuilder } from '../engine/geometry.js';
import { mat4, compose, rng } from '../core/math.js';
import { terrainHeight, roadDistance } from './terrain.js';
import { ISLES } from '../data/sea.js';

function pine() {
  const g = new GeoBuilder();
  g.cyl(0, -0.3, 0, 0.24, 0.12, 2.2, 6, 0x5a3f2c);
  for (let i = 0; i < 5; i++) g.cyl(0, 1.2 + i * 0.85, 0, 1.75 - i * 0.29, 0, 1.55, 9, i % 2 ? 0x2f5738 : 0x37623b, { sway: [0.015 + i * 0.012, 0.03 + i * 0.018] });
  return g.build();
}
function oak() {
  const g = new GeoBuilder();
  g.cyl(0, -0.3, 0, 0.32, 0.17, 2.3, 7, 0x664830);
  for (const [a, b] of [[[0, 1.5, 0], [0.9, 2.7, 0.2]], [[0, 1.7, 0], [-0.8, 2.9, -0.3]], [[0, 1.8, 0], [0.1, 3.1, -0.8]]]) g.beam(a, b, 0.15, 0x664830);
  const blobs = [[0, 3.55, 0, 1.45], [1.1, 2.95, 0.3, 1.0], [-1.05, 3.1, -0.35, 1.05], [0.15, 3.0, -1.1, 0.95], [-0.25, 3.0, 1.0, 0.9], [0.2, 4.35, 0.1, 0.9]];
  blobs.forEach(([x, y, z, r], i) => g.blob(x, y, z, r, r * 0.78, r, [0x567c2f, 0x658a33, 0x76933a][i % 3], { noise: 0.2, seg: 9, rings: 6, sway: 0.045 }));
  return g.build();
}
function bush() {
  const g = new GeoBuilder();
  for (const [x, y, z, r] of [[0, 0.35, 0, 0.55], [0.4, 0.25, 0.15, 0.38], [-0.38, 0.25, -0.1, 0.4]]) g.blob(x, y, z, r, r * 0.8, r, 0x4f7a32, { noise: 0.22, seg: 7, rings: 5, sway: 0.015 });
  return g.build();
}
function rock() {
  const g = new GeoBuilder();
  g.blob(0, 0.25, 0, 0.8, 0.6, 0.7, 0x807a72, { noise: 0.28, seg: 7, rings: 5 });
  return g.build();
}
function grassTuft(flower) {
  const g = new GeoBuilder();
  const r = rng(flower ? 5 : 3);
  for (let i = 0; i < 9; i++) {
    const x = (r() - 0.5) * 0.55, z = (r() - 0.5) * 0.55, h = 0.22 + r() * 0.3, a = r() * 6.28;
    const dx = Math.cos(a) * 0.035, dz = Math.sin(a) * 0.035;
    g.tri([x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + dz * 2, h, z - dx * 2], i % 2 ? 0x799a3d : 0x91a84a, { sway: [0, 0, 0.09] });
    if (flower && i < 4) g.blob(x + dz * 2, h, z - dx * 2, 0.045, 0.03, 0.045, [0xe8d65a, 0xd9d4ef, 0xd46a5a, 0xefe9d8][i], { seg: 5, rings: 3, sway: 0.09 });
  }
  return g.build();
}

/** Returns [{data, instances}] and registers trunk/rock colliders. `blocked(x,z,pad)` keeps plants off structures. */
export function buildVegetation(collision, blocked) {
  const r = rng(1037);
  const groups = [];
  const scatter = (data, count, pick, radius = 0, scaleRange = [0.8, 1.35], tall = 4, sink = false) => {
    const buckets = new Map();
    let placed = 0;
    for (let tries = 0; tries < count * 14 && placed < count; tries++) {
      const [x, z] = pick();
      let y = terrainHeight(x, z);
      if (y < 0.65 || y > 30 || blocked(x, z, radius ? 1.6 : 0.4)) continue;
      const s = scaleRange[0] + r() * (scaleRange[1] - scaleRange[0]);
      // Rocks sit at the lowest ground under them, so on a slope the uphill side is buried instead of the downhill side hanging in the air.
      if (sink) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) y = Math.min(y, terrainHeight(x + dx * 0.75 * s, z + dz * 0.75 * s));
      const m = compose(mat4(), x, y - 0.04, z, 0, r() * 6.28, 0, s, s * (0.9 + r() * 0.25), s);
      const key = Math.floor(x / 45) + ',' + Math.floor(z / 45);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(m);
      if (radius) collision.circle(x, z, radius * s, y - 1, y + tall * s, { noStand: tall > 2, noCamera: radius < 0.3 });
      placed++;
    }
    for (const instances of buckets.values()) groups.push({ data, instances, small: !radius });
  };
  const between = (a, b) => a + r() * (b - a);
  const forest = () => { for (;;) { const x = between(-100, 100), z = between(-135, -28); if (roadDistance(x, z) > 3.6 && (z < -48 || r() < 0.25)) return [x, z]; } };
  const edges = () => { const s = r() < 0.5 ? -1 : 1; return [s * between(46, 110), between(-80, 36)]; };
  const meadow = () => { for (;;) { const x = between(-48, 48), z = between(-72, 14); if (roadDistance(x, z) > 2.2) return [x, z]; } };

  // Phase 8 northern country: pine woods on the flanks, scattered oaks and meadow in the valley.
  const wood = () => { for (;;) { const x = between(-125, 125), z = between(-310, -105); if (roadDistance(x, z) > 4 && (Math.abs(x) > 24 || r() < 0.4)) return [x, z]; } };
  const valley = () => { for (;;) { const x = between(-110, 110), z = between(-300, -110); if (roadDistance(x, z) > 2.4) return [x, z]; } };
  scatter(pine(), 360, wood, 0.28, [0.85, 1.55], 6);
  scatter(oak(), 120, valley, 0.34, [0.8, 1.3], 2.2);
  scatter(bush(), 180, valley, 0, [0.55, 1.2]);
  scatter(rock(), 60, valley, 0.55, [0.55, 1.6], 0.8, true);
  scatter(grassTuft(false), 1500, valley, 0, [0.7, 1.35]);
  scatter(grassTuft(true), 260, valley, 0, [0.7, 1.1]);
  scatter(pine(), 520, forest, 0.28, [0.85, 1.55], 6);
  scatter(oak(), 130, forest, 0.34, [0.8, 1.25], 2.2);
  scatter(pine(), 170, edges, 0.28, [0.75, 1.3], 6);
  scatter(oak(), 24, meadow, 0.34, [0.75, 1.1], 2.2);
  scatter(bush(), 230, () => (r() < 0.6 ? meadow() : forest()), 0, [0.55, 1.2]);
  scatter(rock(), 70, () => (r() < 0.5 ? meadow() : edges()), 0.55, [0.55, 1.5], 0.8, true);
  scatter(rock(), 90, () => [between(-60, -22), between(12, 28)], 0, [0.15, 0.55], 4, true);
  scatter(grassTuft(false), 2200, meadow, 0, [0.7, 1.35]);
  scatter(grassTuft(true), 300, meadow, 0, [0.7, 1.1]);
  // The southern isles: pines and scrub on the hills, grass and rocks along the shore.
  for (const I of ISLES) {
    const k = I.r / 78, on = () => { for (;;) { const a = r() * 6.283, d = Math.sqrt(r()) * I.r * 1.05; return [I.x + Math.sin(a) * d, I.z + Math.cos(a) * d / 0.85]; } };
    scatter(pine(), Math.round(150 * k * k), on, 0.28, [0.7, 1.3], 6);
    scatter(oak(), Math.round(40 * k * k), on, 0.34, [0.7, 1.1], 2.2);
    scatter(bush(), Math.round(130 * k * k), on, 0, [0.5, 1.1]);
    scatter(rock(), Math.round(45 * k * k), on, 0.55, [0.5, 1.4], 0.8, true);
    scatter(grassTuft(false), Math.round(700 * k * k), on, 0, [0.7, 1.3]);
  }
  return groups;
}
