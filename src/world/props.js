// Reusable prop factories. Each draws into a GeoBuilder at the current transform.
export const PAL = {
  wood: 0x7a5535, woodDark: 0x50382a, woodLight: 0x9d754a, plank: 0x8b6743, stone: 0x8d8880, stoneDark: 0x6c6863, iron: 0x3b3d42,
  thatch: 0xb49a55, shingle: 0x5c4a45, tileRed: 0x9a4a34, slate: 0x4d5866, plaster: 0xd8c9a8, plasterWarm: 0xcfae85, plasterBlue: 0xaab6ae,
  cloth: 0xb9433a, clothBlue: 0x3f6580, clothCream: 0xddcfa6, rope: 0xb59a67, leaf: 0x4f7a35, fire: 0xff9a35, ember: 0xffd277, window: 0xffc46b,
};

export function barrel(g, s = 1) {
  g.cyl(0, 0, 0, 0.3 * s, 0.38 * s, 0.42 * s, 10, PAL.wood);
  g.cyl(0, 0.42 * s, 0, 0.38 * s, 0.3 * s, 0.42 * s, 10, PAL.wood);
  for (const y of [0.12, 0.68]) g.cyl(0, y * s, 0, 0.355 * s, 0.355 * s, 0.06 * s, 10, PAL.iron, { caps: false });
}

export function crate(g, s = 0.8) {
  g.box(0, s / 2, 0, s, s, s, PAL.woodLight);
  const e = s / 2 + 0.01, t = 0.07;
  for (const x of [-e, e]) for (const z of [-e, e]) g.box(x, s / 2, z, t, s + 0.02, t, PAL.woodDark);
  for (const y of [0.04, s - 0.03]) {
    for (const z of [-e, e]) g.box(0, y, z, s, t, t, PAL.woodDark);
    for (const x of [-e, e]) g.box(x, y, 0, t, t, s, PAL.woodDark);
  }
  g.beam([-e, 0.08, e + 0.01], [e, s - 0.08, e + 0.01], 0.05, PAL.woodDark);
}

export function sack(g) {
  g.blob(0, 0.26, 0, 0.27, 0.3, 0.24, 0xb09a72, { noise: 0.08 });
  g.cyl(0, 0.5, 0, 0.09, 0.12, 0.14, 7, 0xa28b62);
  g.cyl(0, 0.52, 0, 0.1, 0.1, 0.035, 7, PAL.woodDark, { caps: false });
}

export function ropeCoil(g) {
  for (let k = 0; k < 3; k++) {
    const r = 0.3 - k * 0.025, y = 0.045 + k * 0.075;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.2832, b = ((i + 1) / 14) * 6.2832;
      g.beam([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(b) * r, y, Math.cos(b) * r], 0.075, PAL.rope);
    }
  }
}

export function apple(g) {
  g.blob(0, 0.09, 0, 0.09, 0.085, 0.09, 0xb8352a, { smooth: true });
  g.beam([0, 0.16, 0], [0.025, 0.23, 0], 0.018, PAL.woodDark);
  g.blob(0.055, 0.21, 0, 0.045, 0.012, 0.025, PAL.leaf);
}

export function herbBundle(g) {
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, r = 0.02 + (i % 4) * 0.035;
    g.beam([Math.sin(a) * 0.03, 0, Math.cos(a) * 0.03], [Math.sin(a) * r * 2, 0.3, Math.cos(a) * r * 2], 0.02, 0x5d8a43);
    g.blob(Math.sin(a) * r * 2, 0.31, Math.cos(a) * r * 2, 0.045, 0.035, 0.045, i % 3 ? 0x8db356 : 0xd9d1f0);
  }
}

export function fence(g, length) {
  const n = Math.max(1, Math.round(length / 1.4));
  for (let i = 0; i <= n; i++) g.box(-length / 2 + (i * length) / n, 0.5, 0, 0.14, 1.0, 0.14, PAL.woodDark);
  for (const y of [0.45, 0.82]) g.box(0, y, 0, length, 0.09, 0.07, PAL.wood);
}

export function marketStall(g, clothColor, goods) {
  for (const x of [-1.3, 1.3]) { g.box(x, 1.15, -0.75, 0.12, 2.3, 0.12, PAL.woodDark); g.box(x, 1.0, 0.75, 0.12, 2.0, 0.12, PAL.woodDark); }
  g.box(0, 0.86, 0.35, 2.7, 0.1, 0.95, PAL.plank);
  g.box(0, 0.43, 0.76, 2.6, 0.8, 0.07, PAL.wood);
  const stripes = 7;
  for (let i = 0; i < stripes; i++) {
    const x0 = -1.5 + (i * 3) / stripes, x1 = x0 + 3 / stripes, c = i % 2 ? PAL.clothCream : clothColor;
    g.quad([x0, 2.05, 1.1], [x1, 2.05, 1.1], [x1, 2.42, -0.85], [x0, 2.42, -0.85], c);
    g.tri([x0, 2.05, 1.1], [(x0 + x1) / 2, 1.82, 1.12], [x1, 2.05, 1.1], c);
  }
  for (let i = 0; i < 26; i++) {
    const x = -1.15 + (i % 9) * 0.28, z = 0.05 + Math.floor(i / 9) * 0.28;
    const kind = goods[Math.floor(x + 2) % goods.length];
    if (kind === 'fish') g.blob(x, 0.96, z, 0.06, 0.04, 0.17, 0x8fa3ad);
    else if (kind === 'bread') g.blob(x, 0.99, z, 0.11, 0.07, 0.13, 0xc08a48);
    else if (kind === 'cloth') g.box(x, 0.98, z, 0.22, 0.12, 0.26, [0.5 + (i % 3) * 0.12, 0.28, 0.24 + (i % 2) * 0.2]);
    else g.blob(x, 0.98, z, 0.1, 0.09, 0.1, kind === 'greens' ? 0x6f9a3f : 0xb24431);
  }
}

export function lanternPost(g) {
  g.box(0, 1.3, 0, 0.14, 2.6, 0.14, PAL.woodDark);
  g.box(0.25, 2.5, 0, 0.55, 0.09, 0.09, PAL.woodDark);
  lantern(g, 0.48, 2.22, 0);
}

export function lantern(g, x, y, z) {
  g.beam([x, y + 0.26, z], [x, y + 0.16, z], 0.025, PAL.iron);
  g.cyl(x, y + 0.11, z, 0.15, 0.02, 0.1, 6, PAL.iron);
  g.cyl(x, y - 0.12, z, 0.085, 0.1, 0.23, 6, PAL.window, { emissive: 1 });
  g.cyl(x, y - 0.16, z, 0.1, 0.1, 0.04, 6, PAL.iron);
}

export function table(g, w = 1.8, d = 0.9) {
  g.box(0, 0.8, 0, w, 0.09, d, PAL.plank);
  for (const x of [-w / 2 + 0.14, w / 2 - 0.14]) for (const z of [-d / 2 + 0.12, d / 2 - 0.12]) g.box(x, 0.38, z, 0.1, 0.76, 0.1, PAL.woodDark);
}

export function bench(g, w = 1.7) {
  g.box(0, 0.46, 0, w, 0.08, 0.32, PAL.wood);
  for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) g.box(x, 0.22, 0, 0.09, 0.44, 0.28, PAL.woodDark);
}

export function mug(g, x, y, z) {
  g.cyl(x, y, z, 0.055, 0.06, 0.15, 7, PAL.woodLight);
  g.cyl(x, y + 0.15, z, 0.052, 0.052, 0.02, 7, 0xefe3c2);
}

export function bed(g, blanket = PAL.clothBlue) {
  g.box(0, 0.28, 0, 1.1, 0.2, 2.1, PAL.woodDark);
  g.box(0, 0.44, 0.05, 1.0, 0.16, 1.95, 0xcdbf9d);
  g.box(0, 0.54, 0.34, 1.04, 0.07, 1.35, blanket);
  g.blob(0, 0.57, -0.72, 0.36, 0.1, 0.22, 0xe8dfc6);
  g.box(0, 0.62, -1.05, 1.16, 0.9, 0.1, PAL.wood);
}

export function anvil(g) {
  g.cyl(0, 0, 0, 0.28, 0.24, 0.55, 8, PAL.woodDark);
  g.box(0, 0.62, 0, 0.3, 0.14, 0.24, PAL.iron);
  g.box(0, 0.76, 0, 0.62, 0.14, 0.26, PAL.iron);
  g.at(0.31, 0.77, 0, 0, () => g.cyl(0, 0, 0, 0.1, 0, 0.3, 8, PAL.iron), 0, -Math.PI / 2);
}

export function woodpile(g) {
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - row; i++) {
    g.at(-0.65 + i * 0.26 + row * 0.13, 0.13 + row * 0.22, 0, 0, () => g.cyl(0, -0.45, 0, 0.125, 0.125, 0.9, 7, i % 2 ? PAL.wood : PAL.woodLight), Math.PI / 2);
  }
}

export function netRack(g) {
  for (const x of [-1.4, 1.4]) g.box(x, 0.95, 0, 0.12, 1.9, 0.12, PAL.woodDark);
  g.box(0, 1.85, 0, 3.0, 0.1, 0.1, PAL.woodDark);
  const sag = (x) => 0.55 - Math.cos((x / 1.35) * 1.5708) * 0.25;
  for (let x = -1.3; x <= 1.31; x += 0.2) g.beam([x, 1.84, 0], [x * 0.96, sag(x), 0.12], 0.018, 0x776a4c);
  for (let k = 1; k < 6; k++) for (let x = -1.3; x < 1.2; x += 0.2) {
    const yy = (xx) => 1.84 + (sag(xx) - 1.84) * (k / 6);
    g.beam([x, yy(x), 0.12 * (k / 6)], [x + 0.2, yy(x + 0.2), 0.12 * (k / 6)], 0.018, 0x776a4c);
  }
  for (let i = 0; i < 5; i++) g.blob(-1.1 + i * 0.55, sag(-1.1 + i * 0.55), 0.13, 0.08, 0.08, 0.08, 0xa9683a);
}
