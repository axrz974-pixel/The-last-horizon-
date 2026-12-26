// Procedural mesh builder. Vertex layout: position(3) normal(3) color(3) emissive(1) sway(1).
import { mat4, compose, multiply, hex, cross, normalize, rng } from '../core/math.js';

export const STRIDE = 11;
const jitterRand = rng(99);

export class GeoBuilder {
  constructor() { this.data = []; this.stack = [mat4()]; this.jitter = 0.045; }

  /** Run fn with a local transform pushed. */
  at(x, y, z, ry = 0, fn, rx = 0, rz = 0) {
    const m = compose(mat4(), x, y, z, rx, ry, rz);
    this.stack.push(multiply(mat4(), this.stack[this.stack.length - 1], m));
    fn(this);
    this.stack.pop();
    return this;
  }

  point(p) {
    const m = this.stack[this.stack.length - 1];
    return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  }

  dir(n) {
    const m = this.stack[this.stack.length - 1];
    return normalize([m[0] * n[0] + m[4] * n[1] + m[8] * n[2], m[1] * n[0] + m[5] * n[1] + m[9] * n[2], m[2] * n[0] + m[6] * n[1] + m[10] * n[2]]);
  }

  /** Raw triangle in world space with per-vertex colours/normals/sway. */
  raw(ps, ns, cs, emissive = 0, sway = [0, 0, 0]) {
    for (let i = 0; i < 3; i++) this.data.push(ps[i][0], ps[i][1], ps[i][2], ns[i][0], ns[i][1], ns[i][2], cs[i][0], cs[i][1], cs[i][2], emissive, sway[i]);
  }

  shade(color) {
    const c = Array.isArray(color) ? color : hex(color);
    const k = 1 + (jitterRand() - 0.5) * 2 * this.jitter; // slight per-face variation for a hand-painted feel
    return [c[0] * k, c[1] * k, c[2] * k];
  }

  tri(a, b, c, color, o = {}) {
    const A = this.point(a), B = this.point(b), C = this.point(c);
    const n = normalize(cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]));
    const col = o.flatColor ? o.flatColor : this.shade(color);
    this.raw([A, B, C], [n, n, n], [col, col, col], o.emissive || 0, o.sway || [0, 0, 0]);
  }

  quad(a, b, c, d, color, o = {}) {
    const col = this.shade(color);
    const s = o.sway || [0, 0, 0, 0];
    this.tri(a, b, c, color, { ...o, flatColor: col, sway: [s[0], s[1], s[2]] });
    this.tri(a, c, d, color, { ...o, flatColor: col, sway: [s[0], s[2], s[3]] });
  }

  /** Box centred on (x,y,z). */
  box(x, y, z, w, h, d, color, o = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - d / 2, z1 = z + d / 2;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color, o);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color, o);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color, o);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color, o);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color, o);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color, o);
    return this;
  }

  /** Straight beam between two points. */
  beam(a, b, t, color, o = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    const yaw = Math.atan2(dx, dz), pitch = -Math.asin(dy / (len || 1));
    return this.at(a[0], a[1], a[2], yaw, () => this.box(0, 0, len / 2, t, t, len, color, o), pitch);
  }

  /** Tapered cylinder from y0 to y1. rt = 0 makes a cone. */
  cyl(x, y0, z, rb, rt, h, seg, color, o = {}) {
    const y1 = y0 + h, sz = o.squashZ || 1;
    const col = this.shade(color);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
      const p = (ang, r, yy) => [x + Math.sin(ang) * r, yy, z + Math.cos(ang) * r * sz];
      const quadPts = [p(a, rb, y0), p(b, rb, y0), p(b, rt, y1), p(a, rt, y1)];
      if (o.smooth) {
        const slope = (rb - rt) / h;
        const nA = this.dir([Math.sin(a), slope, Math.cos(a) / sz]), nB = this.dir([Math.sin(b), slope, Math.cos(b) / sz]);
        const W = quadPts.map((q) => this.point(q));
        const sw = o.sway ? [o.sway[0], o.sway[1]] : [0, 0];
        this.raw([W[0], W[1], W[2]], [nA, nB, nB], [col, col, col], o.emissive || 0, [sw[0], sw[0], sw[1]]);
        if (rt > 0.001) this.raw([W[0], W[2], W[3]], [nA, nB, nA], [col, col, col], o.emissive || 0, [sw[0], sw[1], sw[1]]);
      } else {
        const sw = o.sway ? [o.sway[0], o.sway[0], o.sway[1], o.sway[1]] : undefined;
        if (rt > 0.001) this.quad(...quadPts, color, { ...o, sway: sw });
        else this.tri(quadPts[0], quadPts[1], quadPts[2], color, { ...o, sway: sw && [sw[0], sw[1], sw[2]] });
      }
      if (o.caps !== false) {
        if (rt > 0.001) this.tri([x, y1, z], quadPts[3], quadPts[2], color, { emissive: o.emissive, sway: o.sway && [o.sway[1], o.sway[1], o.sway[1]] });
        if (rb > 0.001) this.tri([x, y0, z], quadPts[1], quadPts[0], color, { emissive: o.emissive });
      }
    }
    return this;
  }

  /** Low-poly ellipsoid. */
  blob(x, y, z, rx, ry, rz, color, o = {}) {
    const seg = o.seg || 8, rings = o.rings || 6, col = this.shade(color), noise = o.noise || 0;
    const pts = [];
    for (let j = 0; j <= rings; j++) {
      const v = (j / rings) * Math.PI, row = [];
      for (let i = 0; i < seg; i++) {
        const u = (i / seg) * Math.PI * 2;
        const k = j === 0 || j === rings ? 1 : 1 + (jitterRand() - 0.5) * 2 * noise;
        const unit = [Math.sin(v) * Math.sin(u), -Math.cos(v), Math.sin(v) * Math.cos(u)];
        row.push({ p: [x + unit[0] * rx * k, y + unit[1] * ry * k, z + unit[2] * rz * k], n: [unit[0] / rx, unit[1] / ry, unit[2] / rz] });
      }
      pts.push(row);
    }
    const emit = (a, b, c) => {
      if (o.smooth) this.raw([a, b, c].map((q) => this.point(q.p)), [a, b, c].map((q) => this.dir(q.n)), [col, col, col], o.emissive || 0, o.sway ? [o.sway, o.sway, o.sway] : [0, 0, 0]);
      else this.tri(a.p, b.p, c.p, color, { emissive: o.emissive, sway: o.sway ? [o.sway, o.sway, o.sway] : undefined });
    };
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < seg; i++) {
        const a = pts[j][i], b = pts[j][(i + 1) % seg], c = pts[j + 1][(i + 1) % seg], d = pts[j + 1][i];
        if (j > 0) emit(a, b, c);
        if (j < rings - 1) emit(a, c, d);
      }
    }
    return this;
  }

  build() { return new Float32Array(this.data); }
  get empty() { return this.data.length === 0; }
}
