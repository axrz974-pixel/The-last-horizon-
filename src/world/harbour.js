// Stone quay, wooden piers, the merchant cog "Sea Wren", rowing boats and the lighthouse.
import { GeoBuilder } from '../engine/geometry.js';
import { PAL, barrel, crate, ropeCoil, sack, lantern } from './props.js';
import { QUAY, TOWN_Y, terrainHeight } from './terrain.js';

export const DECK_Y = 1.15;

export function buildQuay(g, collision) {
  const len = QUAY.x1 - QUAY.x0, mid = (QUAY.x0 + QUAY.x1) / 2;
  for (let row = 0; row < 5; row++) {
    for (let x = QUAY.x0 + (row % 2) * 0.55; x < QUAY.x1 - 0.2; x += 1.2) {
      g.box(x + 0.55, 0.9 - row * 0.62, QUAY.z + 0.18, 1.14, 0.57, 0.55, row > 1 ? 0x575b52 : PAL.stone);
    }
  }
  for (let x = QUAY.x0; x < QUAY.x1; x += 1.5) g.box(x + 0.75, TOWN_Y - 0.02, QUAY.z - 0.1, 1.44, 0.2, 0.95, PAL.stoneDark);
  collision.box(mid, QUAY.z - 0.1, len, 0.95, -4, TOWN_Y + 0.08, 0, { noCamera: true });
  // Mooring posts
  for (let x = QUAY.x0 + 3; x < QUAY.x1; x += 6.5) {
    if (Math.abs(x + 9) < 2.5 || Math.abs(x - 10) < 3) continue;
    g.cyl(x, TOWN_Y, QUAY.z - 0.25, 0.17, 0.14, 0.6, 8, PAL.woodDark);
    collision.circle(x, QUAY.z - 0.25, 0.18, TOWN_Y - 1, TOWN_Y + 0.6, { noCamera: true });
  }
}

export function pier(g, collision, cx, z0, z1, width, lights) {
  for (let z = z0, i = 0; z < z1; z += 0.42, i++) g.box(cx + ((i * 7) % 5 - 2) * 0.012, DECK_Y - 0.06, z + 0.2, width, 0.12, 0.38, i % 3 ? PAL.plank : PAL.wood);
  collision.box(cx, (z0 + z1) / 2, width, z1 - z0, DECK_Y - 0.3, DECK_Y, 0, { noCamera: true });
  for (let z = z0 + 1.5; z <= z1; z += 3.4) {
    for (const s of [-1, 1]) {
      const x = cx + s * (width / 2 - 0.05);
      g.cyl(x, -3.4, z, 0.2, 0.17, DECK_Y + 3.75, 7, PAL.woodDark);
      g.cyl(x, DECK_Y + 0.08, z, 0.19, 0.19, 0.09, 7, PAL.rope, { caps: false });
      collision.circle(x, z, 0.19, -3, DECK_Y + 0.4, { noCamera: true });
    }
    g.box(cx, DECK_Y - 0.22, z, width, 0.18, 0.18, PAL.woodDark);
    g.beam([cx - width / 2, -0.5, z], [cx + width / 2, DECK_Y - 0.3, z], 0.12, PAL.woodDark);
  }
  g.at(cx + width / 2 - 0.25, DECK_Y, z1 - 0.4, Math.PI, () => { g.box(0, 1.0, 0, 0.12, 2.0, 0.12, PAL.woodDark); lantern(g, -0.25, 1.75, 0); g.box(-0.13, 2.0, 0, 0.38, 0.08, 0.08, PAL.woodDark); });
  lights.push({ pos: [cx + width / 2, DECK_Y + 1.8, z1 - 0.4], color: [1.5, 0.82, 0.34], radius: 9, night: true, flicker: 0.08 });
}

/** Clinker-built hull from cross sections. Bow faces +z. */
function hull(g, L, B, depth, colors) {
  const N = 14, rows = 5;
  const section = (i) => {
    const t = i / N, u = t * 2 - 1;
    const half = (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4)), 0.75) + 0.04;
    const sheer = Math.pow(Math.abs(u), 2.6) * depth * 0.75;
    const keel = Math.pow(Math.abs(u), 3) * depth * 0.75;
    return Array.from({ length: rows + 1 }, (_, j) => {
      const v = j / rows;
      return [half * Math.sin(v * 1.5708) ** 0.7, -depth + keel + (depth + sheer - keel) * v ** 1.5, (u * L) / 2];
    });
  };
  for (let i = 0; i < N; i++) {
    const a = section(i), b = section(i + 1);
    for (let j = 0; j < rows; j++) {
      const c = colors[j % colors.length];
      g.quad(a[j], b[j], b[j + 1], a[j + 1], c);
      const m = (p) => [-p[0], p[1], p[2]];
      g.quad(m(b[j]), m(a[j]), m(a[j + 1]), m(b[j + 1]), c);
    }
    for (const s of [1, -1]) g.beam([s * a[rows][0], a[rows][1], a[rows][2]], [s * b[rows][0], b[rows][1], b[rows][2]], 0.16, PAL.woodDark);
  }
  g.beam(section(N)[0], [0, section(N)[rows][1] + 0.7, L / 2 + 0.3], 0.22, PAL.woodDark);
  g.beam(section(0)[0], [0, section(0)[rows][1] + 0.5, -L / 2 - 0.25], 0.22, PAL.woodDark);
  return section;
}

export function merchantShip() {
  const g = new GeoBuilder();
  const section = hull(g, 15, 5.2, 1.7, [0x4a3125, 0x5e3f29, 0x6f4b30, 0x7d5636, 0x8f3f32]);
  // Deck, reaching the full width of the hull top so no gap shows the water. Sections 0 and N are the pointed ends.
  for (let i = 0; i < 14; i++) {
    const a = section(i), b = section(i + 1), wa = a[5][0], wb = b[5][0];
    g.quad([-wa, 0.05, a[0][2]], [wa, 0.05, a[0][2]], [wb, 0.05, b[0][2]], [-wb, 0.05, b[0][2]], i % 2 ? PAL.plank : PAL.woodLight);
  }
  // Solid bulwark (side wall) with an inner face and a flat top, so the sides are not see-through from any side.
  for (let i = 0; i < 14; i++) {
    const a = section(i)[5], b = section(i + 1)[5], H = 0.7, T = 0.14;
    for (const s of [1, -1]) {
      const A = [s * a[0], a[1], a[2]], B = [s * b[0], b[1], b[2]];
      const Ai = [s * (a[0] - T), a[1], a[2]], Bi = [s * (b[0] - T), b[1], b[2]];
      const up = (p, h = H) => [p[0], p[1] + h, p[2]];
      const o = [A, B, up(B), up(A)], n = [Bi, Ai, up(Ai), up(Bi)];
      g.quad(...(s > 0 ? o : o.slice().reverse()), 0x6a4630);
      g.quad(...(s > 0 ? n : n.slice().reverse()), 0x5a3b28);
      g.quad(up(A), up(B), up(Bi), up(Ai), PAL.woodLight);
    }
  }
  // Inner hull lining below deck level is hidden by the deck; seal the pointed ends with a bow and stern post
  g.box(0, 0.35, 7.7, 0.3, 1.1, 0.3, PAL.woodDark);
  g.box(0, 0.35, -7.7, 0.3, 1.0, 0.3, PAL.woodDark);
  // Mast, yard and furled sail, since she is moored
  g.cyl(0, 0, 0.5, 0.22, 0.12, 9.2, 8, PAL.wood);
  g.beam([-3.4, 7.2, 0.62], [3.4, 7.2, 0.62], 0.18, PAL.woodDark);
  for (let i = 0; i < 12; i++) g.blob(-2.9 + i * 0.53, 6.93, 0.64, 0.34, 0.27, 0.28, i % 4 < 2 ? PAL.clothCream : PAL.cloth, { noise: 0.14, seg: 7, rings: 5 });
  for (let i = 0; i < 6; i++) g.box(-2.7 + i * 1.08, 6.98, 0.65, 0.05, 0.55, 0.62, PAL.rope);
  for (const [x, z] of [[2.4, -1.5], [-2.4, -1.5], [2.3, 2.2], [-2.3, 2.2], [0, 7.4], [0, -7.3]]) g.beam([x, 0.8, z], [0, 8.8, 0.5], 0.03, 0x403528);
  g.quad([0, 9.25, 0.5], [0, 8.7, 0.5], [0, 8.82, -0.9], [0, 9.1, -0.9], PAL.clothBlue, { sway: [0, 0, 0.18, 0.18] });
  // Stern castle and cargo
  g.box(0, 0.65, -4.7, 3.1, 0.14, 2.4, PAL.plank);
  for (const x of [-1.45, 1.45]) for (const z of [-5.8, -3.6]) g.box(x, 0.65, z, 0.14, 1.3, 0.14, PAL.woodDark);
  g.box(0, 1.3, -3.6, 3.0, 0.1, 0.1, PAL.wood);
  g.at(1.1, 0.05, 2.6, 0.3, () => crate(g, 0.75));
  g.at(1.25, 0.05, 1.7, 0, () => barrel(g));
  g.at(-1.2, 0.05, -1.8, 0, () => barrel(g));
  g.at(-1.1, 0.05, 2.9, 0, () => sack(g));
  g.at(0.4, 0.05, 4.3, 0, () => ropeCoil(g));
  return g.build();
}

export function rowboat(color) {
  const g = new GeoBuilder();
  hull(g, 3.6, 1.45, 0.45, [0x4a3326, color, color, 0xcbbd96]);
  for (const z of [-0.8, 0.3]) g.box(0, -0.02, z, 1.15, 0.07, 0.28, PAL.woodLight);
  g.box(0, -0.3, 0, 0.8, 0.05, 2.4, PAL.wood);
  g.beam([-0.4, 0.05, -1.0], [0.35, 0.1, 1.1], 0.05, PAL.woodLight);
  g.blob(0.37, 0.1, 1.2, 0.1, 0.02, 0.26, PAL.woodLight);
  return g.build();
}

export function lighthouse(g, collision, x, z, lights) {
  // The headland is steep: the ground under the tower varies by several metres. A stone plinth reaches down to the lowest
  // ground and up to the highest, and the tower stands on its flat top, so no side hangs in the air.
  const ring = [[0, 0]];
  for (let i = 0; i < 12; i++) ring.push([Math.sin(i * 0.5236) * 3.1, Math.cos(i * 0.5236) * 3.1]);
  const hs = ring.map(([dx, dz]) => terrainHeight(x + dx, z + dz)), lo = Math.min(...hs), hi = Math.max(...hs), y = hi + 0.5;
  g.at(x, lo - 0.8, z, 0, () => { g.cyl(0, 0, 0, 3.3, 2.7, hi - lo + 1.3, 14, PAL.stoneDark); });
  g.at(x, y - 0.5, z, 0, () => {
    g.cyl(0, 0, 0, 2.3, 1.55, 7.5, 12, 0xc9bfa8);
    g.cyl(0, 3.2, 0, 1.98, 1.9, 0.9, 12, 0x9a4a38, { caps: false });
    g.cyl(0, 7.5, 0, 2.0, 2.0, 0.35, 12, PAL.stoneDark);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; g.box(Math.sin(a) * 1.2, 8.4, Math.cos(a) * 1.2, 0.14, 1.2, 0.14, PAL.iron); }
    g.cyl(0, 8.0, 0, 0.7, 0.55, 1.1, 8, PAL.ember, { emissive: 2 });
    g.cyl(0, 9.0, 0, 1.75, 0.1, 1.5, 12, PAL.slate);
  });
  collision.circle(x, z, 3.0, lo - 2, y + 11);
  lights.push({ pos: [x, y + 8, z], color: [2.2, 1.4, 0.6], radius: 20, night: true, flicker: 0.05 });
}
