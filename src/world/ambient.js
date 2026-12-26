// Particles (smoke, embers, fireflies) and wildlife (gulls).
import { Node } from '../engine/scene.js';
import { GeoBuilder } from '../engine/geometry.js';

export class Ambient {
  constructor(renderer, root, emitters) {
    this.emitters = emitters; this.particles = []; this.out = [];
    const body = new GeoBuilder();
    body.blob(0, 0, 0, 0.12, 0.11, 0.34, 0xf1eee6); body.blob(0, 0.06, 0.3, 0.08, 0.08, 0.1, 0xf5f2ea);
    body.cyl(0, 0.035, 0.42, 0.035, 0.035, 0.05, 5, 0xe0a030); body.tri([-0.1, 0, -0.3], [0.1, 0, -0.3], [0, 0, -0.55], 0xd9d6ce);
    const wing = new GeoBuilder();
    wing.quad([0, 0, 0.14], [0.55, 0.02, 0.06], [0.55, 0.02, -0.1], [0, 0, -0.14], 0xe4e2dc);
    wing.tri([0.55, 0.02, 0.06], [0.98, 0, -0.18], [0.55, 0.02, -0.1], 0x55585c);
    const bodyMesh = renderer.mesh(body.build()), wingMesh = renderer.mesh(wing.build());
    this.gulls = Array.from({ length: 11 }, (_, i) => {
      const n = root.add(new Node(bodyMesh));
      const l = n.add(new Node(wingMesh)), r = n.add(new Node(wingMesh));
      l.scale = [-1, 1, 1];
      n.castShadow = l.castShadow = r.castShadow = false;
      return { n, l, r, cx: -14 + ((i * 17) % 40), cz: 22 + ((i * 11) % 22), rad: 6 + (i % 5) * 3.2, h: 7 + (i % 4) * 2.6, speed: (0.2 + (i % 3) * 0.05) * (i % 2 ? 1 : -1), phase: i * 1.9 };
    });
    this.spawnClock = 0;
  }

  update(dt, time, focus, env) {
    for (const b of this.gulls) {
      const a = time * b.speed + b.phase, dir = Math.sign(b.speed);
      b.n.position = [b.cx + Math.sin(a) * b.rad, b.h + Math.sin(time * 0.6 + b.phase) * 1.2, b.cz + Math.cos(a) * b.rad];
      b.n.rotation = [0, a + (Math.PI / 2) * dir, -0.22 * dir];
      const glide = Math.sin(time * 0.35 + b.phase) > 0.2;
      const flap = glide ? 0.1 : Math.sin(time * 8 + b.phase) * 0.55;
      b.r.rotation[2] = flap; b.l.rotation[2] = -flap;
      b.n.visible = env.uniforms.stars < 0.5;
    }
    this.spawnClock += dt;
    while (this.spawnClock > 0.07) {
      this.spawnClock -= 0.07;
      for (const e of this.emitters) {
        if (Math.hypot(e.pos[0] - focus[0], e.pos[2] - focus[2]) > 55) continue;
        if (e.type === 'smoke' && Math.random() < 0.16) this.particles.push({ type: 'smoke', p: [...e.pos], v: [0.28 + Math.random() * 0.2, 0.65, 0.05], life: 0, max: 5.5 });
        if (e.type === 'embers' && Math.random() < 0.22) this.particles.push({ type: 'ember', p: [e.pos[0] + (Math.random() - 0.5) * 0.5, e.pos[1], e.pos[2] + (Math.random() - 0.5) * 0.3], v: [(Math.random() - 0.5) * 0.25, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 0.25], life: 0, max: 1.2 });
      }
    }
    const out = this.out;
    out.length = 0;
    const light = env.uniforms.skyAmbient.map((v, i) => Math.min(1, v * 0.8 + env.uniforms.sunColor[i] * 0.35));
    this.particles = this.particles.filter((q) => (q.life += dt) < q.max);
    for (const q of this.particles) {
      for (let k = 0; k < 3; k++) q.p[k] += q.v[k] * dt;
      const t = q.life / q.max;
      if (q.type === 'smoke') out.push([q.p[0], q.p[1], q.p[2], 0.35 + t * 1.5, light[0], light[1], light[2], 0.3 * (1 - t) * Math.min(1, t * 6)]);
      else out.push([q.p[0], q.p[1], q.p[2], 0.045, 1.0, 0.62, 0.2, 1 - t]);
    }
    if (env.uniforms.glow > 0.5) {
      for (let i = 0; i < 90; i++) {
        const x = -36 + ((i * 29.7) % 72) + Math.sin(time * 0.5 + i) * 1.2, z = -30 - ((i * 13.3) % 60) + Math.cos(time * 0.4 + i * 2) * 1.2;
        const pulse = Math.max(0, Math.sin(time * 1.4 + i * 3.1));
        out.push([x, this.height(x, z) + 0.7 + Math.sin(time + i) * 0.4, z, 0.09, 0.85, 1.0, 0.45, pulse * (env.uniforms.glow - 0.5) * 2]);
      }
    }
    return out;
  }
}
