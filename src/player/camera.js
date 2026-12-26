// Over-the-shoulder follow camera with smoothing, collision avoidance and dialogue framing.
import { clamp, damp, lerp } from '../core/math.js';

export class ThirdPersonCamera {
  constructor(collision) {
    this.collision = collision;
    this.yaw = 0; this.pitch = 0.2; this.distance = 4.2; this.current = 4.2; this.shoulder = 1; this.side = 0.55;
    this.fovBase = 60; this.fov = (60 * Math.PI) / 180;
    this.pivot = null; this.eye = [0, 3, 0]; this.target = [0, 2, 0]; this.focusBlend = 0; this.talk = null;
  }

  rotate(dx, dy) {
    this.yaw -= dx;
    this.pitch = clamp(this.pitch + dy, -0.55, 1.15);
  }
  zoom(delta) { this.distance = clamp(this.distance + delta, 2.0, 7.5); }

  /** Cast from a to b and return the furthest unobstructed point. */
  clip(a, b, pad = 0.18) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d) || 1;
    const dir = d.map((v) => v / len);
    const t = this.collision.raycast(a, dir, len, pad);
    return { point: a.map((v, i) => v + dir[i] * t), t, len, dir };
  }

  update(dt, player, indoors) {
    const height = this.sailing ? 3.6 : this.mounted ? 2.5 : player.swimming ? 1.9 : player.crouching ? 1.15 : player.rolling ? 1.2 : 1.58;
    const want = [player.pos[0], player.pos[1] + height, player.pos[2]];
    if (!this.pivot || Math.hypot(want[0] - this.pivot[0], want[2] - this.pivot[2]) > 6) this.pivot = [...want];
    for (let i = 0; i < 3; i++) this.pivot[i] = damp(this.pivot[i], want[i], i === 1 ? 10 : 22, dt);
    this.side = damp(this.side, this.shoulder * (indoors ? 0.38 : 0.55), 8, dt);
    const cy = Math.cos(this.pitch), f = [Math.sin(this.yaw) * cy, -Math.sin(this.pitch), Math.cos(this.yaw) * cy];
    const r = [-Math.cos(this.yaw), 0, Math.sin(this.yaw)];
    const shoulder = this.clip(this.pivot, [this.pivot[0] + r[0] * this.side, this.pivot[1], this.pivot[2] + r[2] * this.side], 0.2).point;
    this.aim = damp(this.aim || 0, this.aiming ? 1 : 0, 8, dt);
    const maxD = lerp(indoors ? Math.min(this.distance, 3.0) : this.distance + (this.mounted ? 1.5 : 0) + (this.sailing ? 4.5 : 0) + (player.speed > 5 ? 0.35 : 0) + (this.fighting ? 0.5 : 0), 2.1, this.aim);
    const back = this.clip(shoulder, shoulder.map((v, i) => v - f[i] * maxD));
    // Pull in immediately when blocked, ease back out afterwards.
    this.current = back.t < this.current ? back.t : damp(this.current, back.t, 5, dt);
    let eye = shoulder.map((v, i) => v - f[i] * this.current);
    let target = shoulder.map((v, i) => v + f[i] * 4);
    const squeeze = clamp((2.2 - this.current) / 1.4, 0, 1);
    if (squeeze > 0) eye = this.clip(eye, [eye[0], eye[1] + squeeze * 0.42, eye[2]], 0.15).point;

    this.focusBlend = damp(this.focusBlend, this.talk ? 1 : 0, 5, dt);
    if (this.talk) this.lastTalk = this.talkShot(player, this.talk);
    if (this.focusBlend > 0.01 && this.lastTalk) {
      eye = eye.map((v, i) => lerp(v, this.lastTalk.eye[i], this.focusBlend));
      target = target.map((v, i) => lerp(v, this.lastTalk.target[i], this.focusBlend));
    }
    this.eye = eye; this.target = target;
    const fov = ((this.fovBase + (player.speed > 5.5 ? 5 : 0) - this.focusBlend * 16 - (this.aim || 0) * 12) * Math.PI) / 180;
    this.fov = damp(this.fov, fov, 6, dt);
    this.headDistance = Math.hypot(eye[0] - want[0], eye[1] - want[1], eye[2] - want[2]);
  }

  /** A shot over Kael's shoulder toward the speaker, choosing whichever side is clearer. */
  talkShot(player, npc) {
    const head = [npc.pos[0], npc.pos[1] + (npc.activity === 'sit' ? 1.15 : npc.def.look === 'tam' ? 1.05 : 1.5), npc.pos[2]];
    const dx = npc.pos[0] - player.pos[0], dz = npc.pos[2] - player.pos[2], d = Math.hypot(dx, dz) || 1;
    const ux = dx / d, uz = dz / d;
    let best = null;
    for (const s of [1, -1]) {
      const cand = [head[0] - ux * 2.3 - uz * s * 0.95, head[1] + 0.2, head[2] - uz * 2.3 + ux * s * 0.95];
      const c = this.clip(head, cand);
      if (!best || c.t > best.t + 0.15) best = c;
    }
    return { eye: best.point, target: [head[0], head[1] - 0.2, head[2]] };
  }
}
