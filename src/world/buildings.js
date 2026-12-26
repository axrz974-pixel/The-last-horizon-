// Timber-framed building factory. Local space: door faces +z, origin at floor centre.
import { PAL } from './props.js';

/** Gabled roof with individual shingle courses. Ridge runs along local x. */
export function gableRoof(g, w, d, y, rise, color, overhang = 0.45) {
  const hw = w / 2 + overhang, hd = d / 2 + overhang, courses = 6;
  const drop = (overhang * rise) / (d / 2);
  for (const side of [1, -1]) {
    for (let i = 0; i < courses; i++) {
      const t0 = i / courses, t1 = (i + 1) / courses;
      const z0 = side * hd * (1 - t0), z1 = side * hd * (1 - t1);
      const y0 = y - drop + (rise + drop) * t0, y1 = y - drop + (rise + drop) * t1;
      const lift = 0.07;
      const pieces = 5;
      for (let k = 0; k < pieces; k++) {
        const x0 = -hw + (2 * hw * k) / pieces, x1 = -hw + (2 * hw * (k + 1)) / pieces;
        const pts = [[x0, y0 + lift, z0], [x1, y0 + lift, z0], [x1, y1, z1], [x0, y1, z1]];
        g.quad(...(side > 0 ? pts : [pts[1], pts[0], pts[3], pts[2]]), color);
        g.quad([x0, y0, z0], [x1, y0, z0], [x1, y0 + lift, z0], [x0, y0 + lift, z0], PAL.woodDark);
      }
    }
    for (const x of [-hw, hw]) g.beam([x, y - drop, side * hd], [x, y + rise + 0.02, 0], 0.16, PAL.woodDark);
  }
  g.box(0, y + rise + 0.06, 0, hw * 2 + 0.12, 0.16, 0.2, PAL.woodDark);
}

function windowPanel(g, x, y, z, w = 0.75, h = 0.85) {
  g.box(x, y, z, w, h, 0.07, PAL.window, { emissive: 1 });
  const f = 0.09;
  g.box(x, y + h / 2, z, w + f * 2, f, 0.14, PAL.woodDark);
  g.box(x, y - h / 2 - 0.02, z + 0.03, w + 0.3, f, 0.22, PAL.wood);
  for (const sx of [-w / 2, 0, w / 2]) g.box(x + sx, y, z + 0.02, sx ? f : 0.05, h, 0.12, PAL.woodDark);
  g.box(x, y, z + 0.02, w, 0.05, 0.11, PAL.woodDark);
  for (const s of [-1, 1]) g.box(x + s * (w / 2 + 0.27), y, z + 0.02, 0.34, h + 0.05, 0.07, PAL.wood);
}

/** Decorative timber framing over one wall face lying on the z = zf plane. */
function framing(g, w, y0, y1, zf, skip = []) {
  const bays = Math.max(2, Math.round(w / 1.7));
  g.box(0, y0 + 0.07, zf, w + 0.1, 0.15, 0.1, PAL.woodDark);
  g.box(0, y1 - 0.07, zf, w + 0.1, 0.15, 0.1, PAL.woodDark);
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + (i * w) / bays;
    if (skip.some(([a, b]) => x > a && x < b)) continue;
    g.box(x, (y0 + y1) / 2, zf, 0.14, y1 - y0, 0.09, PAL.woodDark);
  }
  for (const s of [-1, 1]) g.beam([s * (w / 2 - 0.08), y0 + 0.1, zf], [s * (w / 2 - w / bays + 0.05), y1 - 0.1, zf], 0.11, PAL.woodDark);
}

function gableEnd(g, d, y, rise, x, wallColor) {
  g.tri([x, y, d / 2], [x, y, -d / 2], [x, y + rise, 0], wallColor);
  const o = x > 0 ? 0.04 : -0.04;
  g.box(x + o, y + rise / 2, 0, 0.1, rise, 0.13, PAL.woodDark);
  g.box(x + o, y + 0.05, 0, 0.1, 0.14, d, PAL.woodDark);
  for (const s of [-1, 1]) g.beam([x + o, y, s * d * 0.28], [x + o, y + rise * 0.55, 0], 0.1, PAL.woodDark);
}

/**
 * Closed house (not enterable: no interaction prompt is offered for it).
 * opts: w, d, h, wall, roof, floors, chimney
 */
export function house(g, o) {
  const { w, d, wall, roof } = o, floors = o.floors || 1, h = 2.7;
  g.box(0, 0.2, 0, w + 0.25, 0.7, d + 0.25, PAL.stoneDark);
  for (let i = 0; i < w / 0.55; i++) g.box(-w / 2 + 0.3 + i * 0.55, 0.3 + (i % 2) * 0.1, d / 2 + 0.15, 0.4, 0.24, 0.08, PAL.stone);
  let y = 0.55;
  for (let f = 0; f < floors; f++) {
    const jut = f * 0.22, W = w + jut * 2, D = d + jut * 2;
    g.box(0, y + h / 2, 0, W, h, D, wall);
    framing(g, W, y, y + h, D / 2 + 0.03, f === 0 ? [[-0.8, 0.8]] : []);
    g.at(0, 0, 0, Math.PI, () => framing(g, W, y, y + h, D / 2 + 0.03));
    for (const r of [Math.PI / 2, -Math.PI / 2]) g.at(0, 0, 0, r, () => { framing(g, D, y, y + h, W / 2 + 0.03); windowPanel(g, 0, y + 1.5, W / 2 + 0.07); });
    const xs = W > 5.5 ? [-W / 3, W / 3] : [-W * 0.3, W * 0.3];
    for (const x of xs) windowPanel(g, x, y + 1.5, D / 2 + 0.07);
    if (f > 0) { windowPanel(g, 0, y + 1.5, D / 2 + 0.07); for (let x = -W / 2 + 0.3; x < W / 2; x += 0.9) g.box(x, y - 0.05, D / 2 - 0.08, 0.14, 0.16, 0.5, PAL.woodDark); }
    g.at(0, 0, 0, Math.PI, () => windowPanel(g, 0, y + 1.5, D / 2 + 0.07));
    y += h;
  }
  const jut = (floors - 1) * 0.22, W = w + jut * 2, D = d + jut * 2, rise = D * 0.38;
  gableEnd(g, D, y, rise, W / 2, wall);
  gableEnd(g, D, y, rise, -W / 2, wall);
  gableRoof(g, W, D, y, rise, roof);
  // Door
  g.box(0, 1.6, d / 2 + 0.06, 1.15, 2.15, 0.1, PAL.woodDark);
  for (let i = 0; i < 5; i++) g.box(-0.4 + i * 0.2, 1.57, d / 2 + 0.12, 0.17, 2.0, 0.05, PAL.wood);
  g.box(0, 2.75, d / 2 + 0.1, 1.45, 0.16, 0.2, PAL.woodDark);
  g.blob(0.3, 1.55, d / 2 + 0.17, 0.05, 0.05, 0.05, PAL.iron);
  g.box(0, 0.4, d / 2 + 0.45, 1.5, 0.3, 0.7, PAL.stone);
  if (o.chimney !== false) {
    g.box(W * 0.28, y + rise * 0.65, -D * 0.18, 0.7, rise * 1.35, 0.7, PAL.stone);
    g.box(W * 0.28, y + rise * 1.35, -D * 0.18, 0.86, 0.18, 0.86, PAL.stoneDark);
  }
  return { top: y + rise, chimney: o.chimney === false ? null : [W * 0.28, y + rise * 1.35 + 0.2, -D * 0.18] };
}

/**
 * Enterable single-storey building. Walls go into `g`, roof into `roofG` so it can be
 * hidden while the player is inside. Registers wall colliders through addBox(lx, lz, w, d, y0, y1, flags).
 */
export function openHouse(g, roofG, o, addBox) {
  const { w, d, wall, roof } = o, H = 3.5, T = 0.3, doorW = 1.7, doorH = 2.55, floor = 0.12;
  g.box(0, -0.25, 0, w + 0.2, 0.7, d + 0.2, PAL.stoneDark);
  for (let i = 0, x = -w / 2 + 0.3; x < w / 2; x += 0.5, i++) g.box(x + 0.0, floor - 0.02, 0, 0.47, 0.06, d - 0.2, i % 2 ? PAL.plank : PAL.wood);
  addBox(0, 0, w + 0.2, d + 0.2, -1, floor, { noCamera: true });

  const wallSeg = (x, z, sw, sd, y0 = 0, y1 = H) => {
    g.box(x, (y0 + y1) / 2, z, sw, y1 - y0, sd, wall);
    addBox(x, z, sw, sd, y0, y1, { noStand: true });
  };
  wallSeg(0, -d / 2 + T / 2, w, T);
  wallSeg(-w / 2 + T / 2, 0, T, d - T * 2);
  wallSeg(w / 2 - T / 2, 0, T, d - T * 2);
  const side = (w - doorW) / 2;
  wallSeg(-(doorW + side) / 2, d / 2 - T / 2, side, T);
  wallSeg((doorW + side) / 2, d / 2 - T / 2, side, T);
  wallSeg(0, d / 2 - T / 2, doorW, T, doorH, H);

  framing(g, w, floor, H, d / 2 + 0.04, [[-1.1, 1.1]]);
  g.at(0, 0, 0, Math.PI, () => framing(g, w, floor, H, d / 2 + 0.04));
  for (const r of [Math.PI / 2, -Math.PI / 2]) g.at(0, 0, 0, r, () => {
    framing(g, d, floor, H, w / 2 + 0.04);
    for (const x of [-d / 4, d / 4]) { windowPanel(g, x, 1.9, w / 2 + 0.08); g.box(x, 1.9, w / 2 - T - 0.02, 0.75, 0.85, 0.05, 0x9fc3cf, { emissive: 0.35 }); g.box(x, 1.9, w / 2 - T - 0.05, 0.07, 0.9, 0.05, PAL.woodDark); g.box(x, 1.9, w / 2 - T - 0.05, 0.8, 0.07, 0.05, PAL.woodDark); }
  });
  for (const x of [-w / 2 + 1.5, w / 2 - 1.5]) windowPanel(g, x, 1.9, d / 2 + 0.08);
  for (const s of [-1, 1]) g.box(s * (doorW / 2 + 0.08), doorH / 2, d / 2 - T / 2, 0.18, doorH, T + 0.12, PAL.woodDark);
  g.box(0, doorH + 0.09, d / 2 - T / 2, doorW + 0.36, 0.2, T + 0.12, PAL.woodDark);
  g.box(0, -0.02, d / 2 + 0.55, doorW + 0.5, 0.22, 0.9, PAL.stone);
  addBox(0, d / 2 + 0.55, doorW + 0.5, 0.9, -1, 0.09, { noCamera: true });
  // Interior posts and beams
  for (const x of [-w / 2 + T + 0.1, w / 2 - T - 0.1]) for (const z of [-d / 2 + T + 0.1, d / 2 - T - 0.1]) g.box(x, H / 2, z, 0.2, H, 0.2, PAL.woodDark);

  const rise = d * 0.36;
  for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 2.2) roofG.box(x, H - 0.1, 0, 0.2, 0.2, d - 0.3, PAL.woodDark);
  gableEnd(roofG, d, H, rise, w / 2, wall);
  gableEnd(roofG, d, H, rise, -w / 2, wall);
  gableRoof(roofG, w, d, H, rise, roof);
  addBox(0, 0, w, d, H, H + 0.4, { noStand: true });
  return { H, floor, doorW, doorH };
}
