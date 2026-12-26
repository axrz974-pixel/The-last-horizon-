// A jointed, procedurally modelled horse. Faces +z, like the characters. Parts are merged into one skinned mesh.
import { GeoBuilder } from '../engine/geometry.js';
import { Node } from '../engine/scene.js';
import { clamp, damp, lerp, smooth, hex } from '../core/math.js';

const S = { smooth: true };
export const SEAT_HEIGHT = 1.62; // saddle top above the ground, where the rider's hips go

export function buildHorse(renderer, { coat = 0x7a4a2b, mane = 0x2a1a12, socks = null, tack = false, blaze = false, dapple = false } = {}) {
  const node = (fn) => { const n = new Node(); if (fn) { const g = new GeoBuilder(); g.jitter = 0.01; fn(g); n.geo = g.build(); } return n; };
  const light = hex(coat).map((v) => Math.min(1, v * 1.18 + 0.03)), dark = hex(coat).map((v) => v * 0.62);
  const legCol = socks ?? hex(coat).map((v) => v * 0.5);
  const HOOF = 0x1d1713, LEATHER = 0x5a3a22, STRAP = 0x4a3423;
  const root = new Node();

  // ---- body: barrel, deep chest, rounded croup, withers; a lighter belly and flanks ----
  const body = root.add(node((g) => {
    g.blob(0, 0, 0, 0.31, 0.37, 0.62, coat, { ...S, seg: 10, rings: 6 });
    g.blob(0, 0.02, 0.5, 0.29, 0.4, 0.3, coat, { ...S, seg: 10, rings: 6 });
    g.blob(0, 0.06, -0.5, 0.31, 0.38, 0.36, coat, { ...S, seg: 10, rings: 6 });
    g.blob(0, 0.3, 0.36, 0.1, 0.09, 0.2, coat, { ...S, seg: 7, rings: 4 });
    g.blob(0, -0.21, 0.0, 0.25, 0.14, 0.52, light, { ...S, seg: 8, rings: 4 });
    for (const sx of [-1, 1]) { g.blob(sx * 0.2, -0.02, 0.46, 0.14, 0.26, 0.18, coat, { ...S, seg: 7, rings: 5 }); g.blob(sx * 0.22, 0.0, -0.48, 0.14, 0.28, 0.2, coat, { ...S, seg: 7, rings: 5 }); }
    if (dapple) for (let i = 0; i < 16; i++) { const sx = i % 2 ? 1 : -1, z = -0.6 + (i / 16) * 1.3, y = 0.1 + ((i * 7) % 5) * 0.045; g.blob(sx * 0.3, y, z, 0.03, 0.04, 0.05, light, { seg: 5, rings: 3 }); }
    if (tack) {
      g.box(0, 0.355, -0.02, 0.6, 0.03, 0.64, 0x8a2f2a); // saddle blanket
      g.blob(0, 0.43, -0.06, 0.21, 0.065, 0.3, LEATHER, { ...S, seg: 9, rings: 5 }); // seat
      g.blob(0, 0.5, 0.2, 0.05, 0.07, 0.04, LEATHER, S); g.blob(0, 0.5, -0.32, 0.09, 0.07, 0.05, LEATHER, S); // pommel, cantle
      g.cyl(0, -0.3, 0.2, 0.29, 0.29, 0.05, 12, STRAP, { caps: false }); // girth
      for (const sx of [-1, 1]) { g.beam([sx * 0.24, 0.4, -0.06], [sx * 0.36, -0.02, -0.04], 0.016, STRAP); g.box(sx * 0.37, -0.04, -0.04, 0.11, 0.02, 0.1, 0x80868d); }
      g.cyl(0, 0.1, -0.88, 0.26, 0.2, 0.05, 8, STRAP, { caps: false }); // crupper strap
    }
  }));
  body.position = [0, 1.13, 0];

  // ---- neck: thick at the shoulder, tapering to the poll, with a mane along the crest ----
  const neck = body.add(node((g) => {
    g.blob(0, 0.06, -0.02, 0.2, 0.2, 0.24, coat, { ...S, seg: 8, rings: 5 });
    g.cyl(0, 0, 0, 0.175, 0.1, 0.88, 8, coat, S);
    for (let i = 0; i < 7; i++) { const k = i / 6, r = 0.175 - 0.075 * k * 0.95; g.blob(0, 0.06 + i * 0.125, -r - 0.015, 0.042, 0.1, 0.06 - k * 0.015, mane, { seg: 6, rings: 4, noise: 0.18 }); }
  }));
  neck.position = [0, 0.22, 0.62]; neck.rotation = [0.85, 0, 0];

  // ---- head: long face, tapered muzzle, jaw, ears, eyes. Local +y runs along the face; the forehead side is -z. ----
  const head = neck.add(node((g) => {
    g.blob(0, 0.1, 0.0, 0.11, 0.17, 0.12, coat, { ...S, seg: 9, rings: 6 });
    g.cyl(0, 0.12, -0.005, 0.088, 0.062, 0.4, 8, coat, S);
    g.blob(0, 0.15, 0.065, 0.085, 0.13, 0.07, coat, { ...S, seg: 7, rings: 5 }); // jaw
    g.blob(0, 0.54, 0.0, 0.07, 0.075, 0.07, dark, { ...S, seg: 8, rings: 5 }); // muzzle
    for (const sx of [-1, 1]) {
      g.blob(sx * 0.1, 0.2, -0.015, 0.02, 0.03, 0.032, 0x120e0b, S); // eyes
      g.blob(sx * 0.037, 0.585, 0.0, 0.014, 0.018, 0.016, 0x0c0907, S); // nostrils
      g.beam([sx * 0.065, 0.26, -0.07], [sx * 0.085, 0.14, -0.2], 0.034, coat, S); // ears point up in the world frame at rest
      g.beam([sx * 0.065, 0.26, -0.07], [sx * 0.085, 0.145, -0.205], 0.012, dark, S);
    }
    g.blob(0, 0.32, -0.095, 0.03, 0.11, 0.03, mane, { seg: 6, rings: 4, noise: 0.12 }); // forelock
    g.blob(0, 0.09, -0.12, 0.05, 0.15, 0.045, mane, { seg: 6, rings: 4, noise: 0.12 }); // top of the mane at the poll
    if (blaze) g.blob(0, 0.34, -0.07, 0.022, 0.16, 0.02, 0xe9e4d8, S);
    if (tack) {
      g.cyl(0, 0.44, 0, 0.082, 0.082, 0.03, 10, STRAP, { caps: false }); // noseband
      g.cyl(0, 0.22, 0, 0.118, 0.118, 0.026, 10, STRAP, { caps: false }); // headstall
      g.cyl(0, 0.27, 0.0, 0.12, 0.12, 0.02, 10, STRAP, { caps: false });
      g.beam([0.085, 0.4, 0.02], [0.1, 0.22, 0.12], 0.01, STRAP); g.beam([-0.085, 0.4, 0.02], [-0.1, 0.22, 0.12], 0.01, STRAP);
      for (const sx of [-1, 1]) g.blob(sx * 0.09, 0.4, 0.03, 0.014, 0.014, 0.014, 0x80868d, S); // bit rings
    }
  }));
  head.position = [0, 0.88, 0]; head.rotation = [1.25, 0, 0];

  // ---- tail ----
  const tail = body.add(node((g) => {
    g.blob(0, 0, 0, 0.07, 0.08, 0.07, mane, S);
    for (let i = 0; i < 7; i++) g.blob(0, -0.07 - i * 0.14, -0.012 * i, 0.075 - i * 0.006, 0.12, 0.07 - i * 0.006, mane, { seg: 6, rings: 4, noise: 0.14 });
  }));
  tail.position = [0, 0.3, -0.86]; tail.rotation = [0.3, 0, 0];

  // ---- legs: forearm/gaskin, cannon with knee/hock, then fetlock, pastern and hoof ----
  const legs = [];
  for (const [z, front] of [[0.5, true], [-0.5, false]]) for (const side of [-1, 1]) {
    const upper = body.add(node((g) => {
      if (front) { g.blob(0, -0.1, 0, 0.115, 0.22, 0.13, coat, { ...S, seg: 7, rings: 5 }); g.cyl(0, -0.44, 0, 0.058, 0.1, 0.44, 8, coat, S); }
      else { g.blob(0, -0.12, 0.0, 0.14, 0.26, 0.17, coat, { ...S, seg: 7, rings: 5 }); g.cyl(0, -0.44, 0, 0.056, 0.115, 0.44, 8, coat, S); }
    }));
    upper.position = [side * (front ? 0.2 : 0.21), -0.1, z];
    const lower = upper.add(node((g) => {
      g.blob(0, 0, 0, 0.062, 0.065, 0.07, legCol, S);
      g.cyl(0, -0.4, 0, 0.04, 0.05, 0.4, 8, legCol, S);
    }));
    lower.position = [0, -0.44, 0];
    const hoof = lower.add(node((g) => {
      g.blob(0, 0, 0, 0.052, 0.05, 0.056, legCol, S);
      g.cyl(0, -0.1, 0.008, 0.04, 0.045, 0.1, 8, legCol, S);
      g.cyl(0, -0.175, 0.014, 0.07, 0.056, 0.075, 8, HOOF, S);
    }));
    hoof.position = [0, -0.4, 0];
    legs.push({ thigh: upper, shin: lower, hoof, front, side });
  }

  const parts = [body, neck, head, tail, ...legs.flatMap((l) => [l.thigh, l.shin, l.hoof])];
  root.skin = { mesh: renderer.skinMesh(parts.map((n) => n.geo)), parts };
  for (const n of parts) n.geo = null;
  return { root, body, neck, head, tail, legs };
}

/** Gaits by speed: stand, walk, trot (diagonal pairs), gallop (fronts and backs in pairs). */
export class HorseAnimator {
  constructor(rig, seed = 0) { this.rig = rig; this.phase = seed * 2.1; this.t = seed * 5; this.graze = 0; this.onStep = null; this.lastHalf = 0; }

  update(dt, speed, { grazing = false, rearing = 0 } = {}) {
    const r = this.rig; this.t += dt;
    const gallop = smooth(7.5, 10, speed), trot = smooth(3.2, 5.5, speed) * (1 - gallop), moving = clamp(speed / 1.2, 0, 1);
    const stride = lerp(lerp(2.0, 3.8, trot), 5.6, gallop);
    if (speed > 0.15) {
      this.phase += (speed * dt * Math.PI * 2) / stride;
      const half = Math.floor(this.phase / Math.PI);
      if (half !== this.lastHalf) { this.lastHalf = half; if (this.onStep) this.onStep(speed); }
    }
    const amp = lerp(lerp(0.4, 0.55, trot), 0.85, gallop) * moving, ph = this.phase;
    for (const l of r.legs) {
      let off = (l.front ? 0 : Math.PI) + (l.side > 0 ? Math.PI : 0);
      off = lerp(off, (l.front ? 0 : Math.PI * 0.85) + (l.side > 0 ? 0.55 : 0), gallop);
      const a = ph + off, swing = Math.sin(a) * amp, lift = Math.max(0, -Math.cos(a)) * amp * moving;
      const restUp = l.front ? 0 : -0.25, restLow = l.front ? 0 : 0.5; // hind legs keep their hock bend
      l.thigh.rotation[0] = restUp + swing * (l.front ? 1 : 0.9);
      l.shin.rotation[0] = restLow + lift * (l.front ? 2.0 : 1.5);
      l.hoof.rotation[0] = (l.front ? 0 : -0.25) - lift * 0.9 + swing * 0.25;
    }
    const bob = Math.abs(Math.sin(ph)) * 0.03 * (trot + gallop) + Math.sin(ph * 2) * 0.01 * moving * (1 - gallop);
    r.body.position[1] = 1.13 + bob + Math.sin(this.t * 0.8) * 0.004;
    r.body.rotation[0] = Math.sin(ph * 2 + 0.6) * (0.012 + 0.04 * gallop) * moving - rearing * 0.5;
    this.graze = damp(this.graze, grazing && speed < 0.1 ? 1 : 0, 2.2, dt);
    const nod = Math.sin(ph * 2) * 0.06 * moving * (0.4 + trot + gallop);
    r.neck.rotation[0] = lerp(0.85 - 0.12 * gallop + nod, 2.3, this.graze);
    r.head.rotation[0] = lerp(1.25 + 0.12 * gallop, 1.0, this.graze) + Math.sin(this.t * 0.6) * 0.03;
    r.neck.rotation[2] = Math.sin(this.t * 0.4) * 0.03;
    r.tail.rotation[0] = 0.3 + 0.55 * gallop + 0.12 * trot;
    r.tail.rotation[2] = Math.sin(this.t * 1.7) * (0.12 + 0.1 * moving);
  }
}
