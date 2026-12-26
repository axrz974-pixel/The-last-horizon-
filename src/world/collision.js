// Static collision world: yaw-rotated boxes and vertical cylinders, bucketed in a spatial hash,
// plus a terrain height function. Walkable platforms are simply boxes whose top can be stood on.
import { clamp } from '../core/math.js';

const CELL = 8;

export class CollisionWorld {
  constructor(heightFn) { this.height = heightFn; this.cells = new Map(); this.all = []; }

  /** Box: centre (x,z), size w x d, vertical range y0..y1, yaw. */
  box(x, z, w, d, y0, y1, yaw = 0, flags = {}) {
    return this.insert({ type: 'box', x, z, hw: w / 2, hd: d / 2, y0, y1, c: Math.cos(yaw), s: Math.sin(yaw), r: Math.hypot(w, d) / 2, ...flags });
  }
  circle(x, z, radius, y0, y1, flags = {}) { return this.insert({ type: 'circle', x, z, r: radius, y0, y1, ...flags }); }

  insert(col) {
    this.all.push(col);
    for (let i = Math.floor((col.x - col.r) / CELL); i <= Math.floor((col.x + col.r) / CELL); i++)
      for (let j = Math.floor((col.z - col.r) / CELL); j <= Math.floor((col.z + col.r) / CELL); j++) {
        const k = i + ',' + j;
        if (!this.cells.has(k)) this.cells.set(k, []);
        this.cells.get(k).push(col);
      }
    return col;
  }

  near(x, z, radius = 1) {
    const out = new Set();
    for (let i = Math.floor((x - radius) / CELL); i <= Math.floor((x + radius) / CELL); i++)
      for (let j = Math.floor((z - radius) / CELL); j <= Math.floor((z + radius) / CELL); j++)
        for (const c of this.cells.get(i + ',' + j) || []) if (!c.disabled) out.add(c);
    return out;
  }

  local(c, x, z) { const dx = x - c.x, dz = z - c.z; return [dx * c.c - dz * c.s, dx * c.s + dz * c.c]; }

  contains(c, x, z, pad = 0) {
    if (c.type === 'circle') return Math.hypot(x - c.x, z - c.z) < c.r + pad;
    const [lx, lz] = this.local(c, x, z);
    return Math.abs(lx) < c.hw + pad && Math.abs(lz) < c.hd + pad;
  }

  /** Highest walkable surface at (x,z) that is no higher than maxY. */
  groundAt(x, z, maxY = Infinity) {
    let g = this.height(x, z);
    for (const c of this.near(x, z, 0.5)) if (!c.noStand && c.y1 <= maxY && c.y1 > g && this.contains(c, x, z, 0.12)) g = c.y1;
    return g;
  }

  /** Lowest ceiling above y at (x,z). */
  ceilingAt(x, z, y) {
    let top = Infinity;
    for (const c of this.near(x, z, 0.5)) if (c.y0 >= y && c.y0 < top && this.contains(c, x, z, 0.2)) top = c.y0;
    return top;
  }

  /** Push a vertical capsule out of walls. Mutates pos. */
  resolve(pos, radius, height, step) {
    for (let iter = 0; iter < 3; iter++) {
      let pushed = false;
      for (const c of this.near(pos[0], pos[2], radius + 1)) {
        if (c.cameraOnly || c.y1 <= pos[1] + step || c.y0 >= pos[1] + height) continue;
        if (c.type === 'circle') {
          const dx = pos[0] - c.x, dz = pos[2] - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
          if (d < min) { const k = (min - d) / (d || 1); pos[0] += dx * k || min; pos[2] += dz * k; pushed = true; }
          continue;
        }
        const [lx, lz] = this.local(c, pos[0], pos[2]);
        const cx = clamp(lx, -c.hw, c.hw), cz = clamp(lz, -c.hd, c.hd);
        let nx = lx - cx, nz = lz - cz;
        const d = Math.hypot(nx, nz);
        if (d >= radius) continue;
        let push;
        if (d > 1e-5) { nx /= d; nz /= d; push = radius - d; }
        else if (c.hw - Math.abs(lx) < c.hd - Math.abs(lz)) { nx = Math.sign(lx) || 1; nz = 0; push = c.hw - Math.abs(lx) + radius; }
        else { nx = 0; nz = Math.sign(lz) || 1; push = c.hd - Math.abs(lz) + radius; }
        pos[0] += (nx * c.c + nz * c.s) * push;
        pos[2] += (-nx * c.s + nz * c.c) * push;
        pushed = true;
      }
      if (!pushed) break;
    }
  }

  /** Distance along a ray before hitting geometry or terrain (used by the camera). */
  raycast(o, d, maxDist, pad = 0.2) {
    let best = maxDist;
    const mid = maxDist / 2;
    for (const c of this.near(o[0] + d[0] * mid, o[2] + d[2] * mid, mid + 1)) {
      if (c.noCamera) continue;
      let lo, ld, hw, hd;
      if (c.type === 'circle') {
        lo = [o[0] - c.x, o[2] - c.z]; ld = [d[0], d[2]]; hw = hd = c.r;
      } else {
        lo = this.local(c, o[0], o[2]); ld = [d[0] * c.c - d[2] * c.s, d[0] * c.s + d[2] * c.c]; hw = c.hw; hd = c.hd;
      }
      let t0 = 0, t1 = best, hit = true;
      for (const [p, v, a, b] of [[lo[0], ld[0], -hw - pad, hw + pad], [o[1], d[1], c.y0 - pad, c.y1 + pad], [lo[1], ld[1], -hd - pad, hd + pad]]) {
        if (Math.abs(v) < 1e-8) { if (p < a || p > b) { hit = false; break; } continue; }
        let u = (a - p) / v, w = (b - p) / v;
        if (u > w) [u, w] = [w, u];
        t0 = Math.max(t0, u); t1 = Math.min(t1, w);
        if (t0 > t1) { hit = false; break; }
      }
      if (hit && t0 > 0.01 && t0 < best) best = t0;
    }
    for (let t = 0.3; t < best; t += 0.25) {
      if (o[1] + d[1] * t < Math.max(this.height(o[0] + d[0] * t, o[2] + d[2] * t), 0) + 0.25) { best = Math.max(0, t - 0.25); break; }
    }
    return best;
  }
}
