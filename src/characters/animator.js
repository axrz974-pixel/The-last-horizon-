// Procedural animation with pose blending. Gait phase advances with distance travelled, so feet don't skate.
import { damp, clamp, lerp, smooth } from '../core/math.js';

const JOINTS = ['hipY', 'hipRx', 'torsoRx', 'torsoRy', 'torsoRz', 'headRx', 'headRy', 'bodyRx',
  'aRx', 'aRz', 'aRe', 'aLx', 'aLz', 'aLe', 'lRx', 'lRk', 'lLx', 'lLk', 'lRz', 'lLz', 'tilt', 'drop'];
const zero = () => Object.fromEntries(JOINTS.map((k) => [k, 0]));
const BASE_HIP = 0.955;

export class Animator {
  constructor(rig, seed = 0) {
    this.rig = rig; this.pose = zero(); this.phase = seed; this.t = seed * 3.7; this.blinkAt = 1 + seed % 3;
    this.state = 'idle'; this.stateTime = 0; this.lastStrike = false; this.mood = 'neutral'; this.talking = false;
    this.lookYaw = 0; this.landTimer = 0; this.onStep = null; this.onStrike = null;
  }

  /** s: { state, speed, vy, rollT, swim } */
  update(dt, s) {
    this.t += dt;
    if (s.state !== this.state) { if (this.state === 'fall' || this.state === 'jump') this.landTimer = 0.22; this.state = s.state; this.stateTime = 0; }
    this.stateTime += dt;
    this.landTimer = Math.max(0, this.landTimer - dt);
    const p = zero(), speed = s.speed || 0, t = this.t;
    p.hipY = BASE_HIP;
    let rate = 12;

    const breathe = Math.sin(t * 1.8) * 0.012;
    p.torsoRx = breathe; p.aRz = -0.085; p.aLz = 0.085; p.aRe = -0.12; p.aLe = -0.12;
    p.aRx = breathe * 1.5; p.aLx = breathe * 1.5; p.lRz = -0.025; p.lLz = 0.025;
    p.torsoRy = Math.sin(t * 0.37) * 0.035; p.headRy = Math.sin(t * 0.23) * 0.16 * Math.max(0, Math.sin(t * 0.11));

    const moving = speed > 0.15 && (s.state === 'move' || s.state === 'crouch');
    if (moving) {
      const run = smooth(2.2, 4.4, speed), sprint = smooth(4.8, 6.6, speed);
      const stride = lerp(lerp(1.45, 2.35, run), 3.0, sprint);
      const before = this.phase;
      this.phase += ((s.backward ? -1 : 1) * speed * dt * Math.PI * 2) / stride;
      if (this.onStep && Math.floor(before / Math.PI) !== Math.floor(this.phase / Math.PI)) this.onStep(speed);
      const ph = this.phase, amp = lerp(lerp(0.42, 0.72, run), 0.9, sprint) * clamp(speed / 1.2, 0.3, 1);
      const sR = Math.sin(ph), cR = Math.cos(ph);
      p.lRx = -sR * amp - 0.12 * run; p.lLx = sR * amp - 0.12 * run;
      // The knee folds while the leg swings forward (thigh angle decreasing).
      p.lRk = 0.06 + Math.max(0, cR) ** 1.3 * lerp(0.95, 1.75, run);
      p.lLk = 0.06 + Math.max(0, -cR) ** 1.3 * lerp(0.95, 1.75, run);
      p.hipY = BASE_HIP - 0.035 - 0.03 * run + Math.abs(cR) * lerp(0.04, 0.075, run);
      p.torsoRx = lerp(0.04, 0.2, run) + 0.16 * sprint;
      p.torsoRy = sR * 0.1;
      const arm = lerp(0.38, 0.8, run) + 0.25 * sprint;
      p.aRx = sR * arm; p.aLx = -sR * arm;
      p.aRe = -lerp(0.22, 1.25, run) - Math.max(0, -sR) * 0.35;
      p.aLe = -lerp(0.22, 1.25, run) - Math.max(0, sR) * 0.35;
      p.headRx = -p.torsoRx * 0.6; p.headRy = 0;
      rate = 18;
    }
    if (s.state === 'crouch') {
      p.hipY -= 0.32; p.torsoRx += 0.45; p.headRx -= 0.4;
      p.lRx -= 0.85; p.lLx -= 0.85; p.lRk += 1.45; p.lLk += 1.45; p.aRx -= 0.25; p.aLx -= 0.25; p.aRe -= 0.35; p.aLe -= 0.35;
    }
    if (s.state === 'jump' || s.state === 'fall') {
      const up = clamp((s.vy + 3) / 8, 0, 1);
      p.lRx = lerp(-0.35, -0.9, up); p.lRk = lerp(0.45, 1.4, up); p.lLx = lerp(0.1, 0.15, up); p.lLk = lerp(0.35, 0.8, up);
      p.aRx = lerp(-0.3, -1.1, up); p.aLx = lerp(-0.2, 0.5, up); p.aRz = -0.55 + up * 0.25; p.aLz = 0.55 - up * 0.25; p.aRe = -0.55; p.aLe = -0.55;
      p.torsoRx = 0.1;
    }
    if (this.landTimer > 0) {
      const k = Math.sin((this.landTimer / 0.22) * Math.PI) * (moving ? 0.4 : 1);
      p.hipY -= 0.17 * k; p.lRx -= 0.45 * k; p.lLx -= 0.45 * k; p.lRk += 0.85 * k; p.lLk += 0.85 * k; p.torsoRx += 0.22 * k;
    }
    if (s.state === 'dodge') {
      const r = clamp(s.rollT, 0, 1), tuck = Math.sin(r * Math.PI);
      p.bodyRx = smooth(0.02, 0.92, r) * Math.PI * 2;
      p.hipY = BASE_HIP - 0.5 * tuck; p.torsoRx = 0.9 * tuck; p.headRx = 0.5 * tuck;
      p.lRx = p.lLx = -1.7 * tuck; p.lRk = p.lLk = 2.1 * tuck; p.aRx = p.aLx = -1.2 * tuck; p.aRe = p.aLe = -1.3 * tuck;
      rate = 30;
    }
    if (s.state === 'swim') {
      const moving2 = speed > 0.3, ph = t * (moving2 ? 5.2 : 2.6);
      const flat = moving2 ? 1.15 : 0.18;
      p.bodyRx = flat; p.headRx = -flat * 0.75; p.hipY = BASE_HIP;
      p.aRx = -1.7 + Math.sin(ph) * (moving2 ? 1.1 : 0.3); p.aLx = -1.7 + Math.sin(ph + (moving2 ? Math.PI : 0)) * (moving2 ? 1.1 : 0.3);
      p.aRz = -0.5; p.aLz = 0.5; p.aRe = -0.4 - Math.max(0, Math.cos(ph)) * 0.8; p.aLe = -0.4 - Math.max(0, -Math.cos(ph)) * 0.8;
      p.lRx = Math.sin(ph * 1.5) * 0.35; p.lLx = -p.lRx; p.lRk = 0.35; p.lLk = 0.35;
    }
    if (s.state === 'interact') {
      const k = Math.sin(clamp(this.stateTime / 0.55, 0, 1) * Math.PI);
      p.torsoRx = 0.55 * k; p.hipY -= 0.14 * k; p.aRx = -1.25 * k; p.aRe = -0.35; p.lRx = -0.3 * k; p.lLx = -0.3 * k; p.lRk = 0.6 * k; p.lLk = 0.6 * k;
    }
    if (s.state === 'sleep') { p.bodyRx = -Math.PI / 2; }
    if (s.state === 'sit') {
      p.hipY = 0.6; p.lRx = -1.5; p.lLx = -1.5; p.lRk = 1.5; p.lLk = 1.5; p.torsoRx = 0.05 + breathe;
      p.aRx = -0.75; p.aLx = -0.65; p.aRe = -0.9; p.aLe = -1.0;
      if (Math.sin(t * 0.55) > 0.8) { p.aRx = -1.15; p.aRe = -1.75; p.headRx = -0.12; }
    }
    if (s.state === 'ride') { // astride: hips on the saddle, thighs forward and out, hands low on the reins
      const lean = smooth(3, 10, speed);
      p.hipY = 0.6; p.lRx = -1.05; p.lLx = -1.05; p.lRk = 0.95; p.lLk = 0.95; p.lRz = -0.42; p.lLz = 0.42;
      p.torsoRx = 0.06 + lean * 0.3 + breathe; p.headRx = -lean * 0.2; p.aRx = -0.85; p.aLx = -0.85; p.aRe = -0.75; p.aLe = -0.75; p.aRz = -0.12; p.aLz = 0.12;
      p.hipY += Math.abs(Math.sin(t * 5.5)) * 0.015 * smooth(1, 5, speed);
    }
    if (s.state === 'rest') {
      // Sitting on the ground (no seat under him): hips near the floor, legs out in front, leaning back on his hands.
      p.hipY = 0.2; p.lRx = -1.45; p.lLx = -1.45; p.lRk = 0.18; p.lLk = 0.18; p.torsoRx = -0.12 + breathe;
      p.aRx = 0.35; p.aLx = 0.35; p.aRe = -0.1; p.aLe = -0.1; p.aRz = -0.2; p.aLz = 0.2; p.headRx = 0.08;
    }
    if (s.state === 'hammer') {
      const c = (t * 0.75) % 1;
      const lift = c < 0.72 ? smooth(0, 0.72, c) : 1 - smooth(0.72, 0.82, c);
      p.aRx = -0.75 - lift * 1.5; p.aRe = -0.55 - lift * 0.7; p.aLx = -0.8; p.aLe = -0.65; p.torsoRx = 0.28 - lift * 0.2; p.headRx = 0.15;
      p.torsoRy = -lift * 0.2; rate = 28;
      const strike = c >= 0.8;
      if (strike && !this.lastStrike && this.onStrike) this.onStrike();
      this.lastStrike = strike;
    }
    if (s.state === 'work') { // hands busy at a counter, rack or garden bed
      p.torsoRx = 0.22 + Math.sin(t * 0.9) * 0.08; p.aRx = -0.85 + Math.sin(t * 3.1) * 0.2; p.aLx = -0.8 + Math.sin(t * 2.6 + 2) * 0.2;
      p.aRe = -0.75 + Math.sin(t * 3.1 + 1) * 0.2; p.aLe = -0.75; p.headRx = 0.22;
    }
    if (s.state === 'fish') { // both hands on the rod, a slow sway while waiting
      p.aRx = -1.0 + Math.sin(t * 1.3) * 0.03; p.aRz = -0.12; p.aRe = -0.55; p.aLx = -0.85; p.aLz = 0.18; p.aLe = -1.0; p.torsoRx = 0.04; p.headRx = 0.1;
    }
    if (s.state === 'helm') { p.aRx = -0.75; p.aLx = -0.7; p.aRe = -0.5; p.aLe = -0.55; p.aRz = -0.06; p.aLz = 0.06; p.torsoRx = 0.03; p.headRx = -0.04; }
    if (s.state === 'guard') { p.aLx = 0.18; p.aRx = 0.18; p.aRz = -0.14; p.aLz = 0.14; p.torsoRx = -0.03; }
    if (s.state === 'arms') { p.aRx = -0.55; p.aLx = -0.5; p.aRe = -1.55; p.aLe = -1.65; p.aRz = 0.28; p.aLz = -0.28; }
    if (this.talking && !moving) {
      p.aRx = -0.45 + Math.sin(t * 3.3) * 0.2 * Math.max(0, Math.sin(t * 0.9)); p.aRe = -0.9 + Math.sin(t * 4.1) * 0.25;
      p.headRx += Math.sin(t * 2.7) * 0.045;
    }
    if (!moving && s.state !== 'swim' && s.state !== 'dodge') p.headRy += this.lookYaw;
    if (s.combat && s.state !== 'dodge' && s.state !== 'swim') rate = this.fightPose(p, s.combat, moving, rate);

    const q = this.pose;
    for (const k of JOINTS) {
      // A joint that is ever not a number hides every body part attached to it, and blending would keep it that way.
      const target = Number.isFinite(p[k]) ? p[k] : 0;
      q[k] = k === 'bodyRx' || !Number.isFinite(q[k]) ? target : damp(q[k], target, rate, dt);
    }
    if (this.state !== 'dodge') q.bodyRx = damp(this.prevBody || 0, p.bodyRx, 10, dt);
    this.prevBody = this.state === 'dodge' && s.rollT > 0.95 ? 0 : q.bodyRx;
    this.apply(dt, s);
  }

  /** Layers weapon poses over the legs' locomotion. */
  fightPose(p, c, moving, rate) {
    const set = (o) => Object.assign(p, o);
    const READY = { aRx: -0.38, aRz: -0.22, aRe: -0.95, tilt: 0.15, aLx: -0.35, aLz: 0.2, aLe: -0.8 };
    if (c.kind === 'ready') {
      set(c.weapon === 'spear' ? { aRx: -0.15, aRz: -0.18, aRe: -1.2, tilt: 1.15, aLx: -0.75, aLz: -0.15, aLe: -0.75 } : c.weapon === 'bow' ? { aLx: -0.4, aLe: -0.45, aRx: -0.1, aRe: -0.35, tilt: 0 } : READY);
      if (!moving) { p.torsoRy = -0.18; p.lRx = 0.2; p.lLx = -0.28; p.lRk = 0.22; p.lLk = 0.3; p.hipY -= 0.05; }
      return rate;
    }
    if (c.kind === 'attack') {
      const d = c.def;
      // [wind-up pose, strike pose]
      const MOVES = {
        slash: [{ aRx: -1.55, aRz: -1.25, aRe: -0.7, torsoRy: -0.75, tilt: 0.9 }, { aRx: -1.2, aRz: 0.55, aRe: -0.15, torsoRy: 0.7, tilt: 1.35 }],
        backslash: [{ aRx: -1.35, aRz: 0.75, aRe: -0.9, torsoRy: 0.7, tilt: 0.9 }, { aRx: -1.35, aRz: -1.15, aRe: -0.15, torsoRy: -0.6, tilt: 1.35 }],
        overhead: [{ aRx: -2.95, aRz: -0.2, aRe: -0.85, torsoRx: -0.25, torsoRy: -0.2, tilt: 0.1 }, { aRx: -0.75, aRz: -0.1, aRe: -0.12, torsoRx: 0.55, torsoRy: 0.15, tilt: 1.15 }],
        thrust: [{ aRx: 0.55, aRz: -0.2, aRe: -1.9, torsoRy: -0.65, torsoRx: 0, tilt: 1.35 }, { aRx: -1.45, aRz: 0.05, aRe: -0.08, torsoRy: 0.4, torsoRx: 0.25, tilt: 1.53 }],
        shove: [{ aRx: -0.6, aRe: -1.9, aLx: -0.6, aLe: -1.9, torsoRx: -0.15 }, { aRx: -1.5, aRe: -0.1, aLx: -1.5, aLe: -0.1, torsoRx: 0.3 }],
      };
      const [wind, hit] = MOVES[d.style] || MOVES.slash;
      set({ aLx: -0.7, aLz: 0.2, aLe: -1.0 });
      if (c.t < d.windup) { const k = smooth(0, 0.7, c.t / d.windup); for (const key in wind) p[key] = lerp(READY[key] ?? p[key], wind[key], k); }
      else if (c.t < d.windup + d.active) { const k = smooth(0, 0.8, (c.t - d.windup) / d.active); for (const key in hit) p[key] = lerp(wind[key] ?? p[key], hit[key], k); }
      else { const k = smooth(0.25, 1, (c.t - d.windup - d.active) / d.recover); for (const key in hit) p[key] = lerp(hit[key], READY[key] ?? 0, k); }
      if (!moving) { p.lLx = -0.42; p.lLk = 0.4; p.lRx = 0.28; p.lRk = 0.2; p.hipY -= 0.09; }
      return 34;
    }
    if (c.kind === 'block') {
      if (c.shield) set({ aLx: -1.05, aLz: -0.28, aLe: -1.0, aRx: -0.3, aRz: -0.4, aRe: -0.9, tilt: 0.3, torsoRy: 0.22 });
      else set({ aRx: -1.15, aRz: 0.2, aRe: -1.05, tilt: -0.35, aLx: -1.1, aLz: -0.3, aLe: -1.2 });
      if (!moving) { p.lLx = -0.35; p.lLk = 0.4; p.lRx = 0.2; p.lRk = 0.3; p.hipY -= 0.1; p.torsoRx = 0.14; }
      return 30;
    }
    if (c.kind === 'draw') {
      const k = smooth(0, 1, c.amount);
      set({ aLx: -1.55, aLz: -0.08, aLe: -0.02, aRx: -1.5, aRz: lerp(0.45, -0.15, k), aRe: lerp(-0.35, -2.35, k), torsoRy: -0.3 * k, headRy: 0.22 * k, tilt: 0 });
      return 24;
    }
    if (c.kind === 'hit') { const k = c.t; p.torsoRx -= 0.35 * k; p.headRx -= 0.3 * k; p.torsoRz += 0.14 * k; return 30; }
    if (c.kind === 'stagger') { set({ torsoRx: -0.28, headRx: 0.35, torsoRz: Math.sin(this.t * 7) * 0.12, aRx: 0.2, aRz: -0.75, aRe: -0.5, aLx: 0.2, aLz: 0.75, aLe: -0.5, tilt: 0.6, lRk: 0.35, lLk: 0.35 }); p.hipY -= 0.1; return 16; }
    if (c.kind === 'dead') {
      set({ bodyRx: -Math.PI / 2, drop: 0.66, aRx: -0.2, aRz: -0.9, aRe: -0.3, aLx: -0.4, aLz: 0.8, aLe: -0.5, headRy: 0.6, headRx: 0, torsoRx: 0, torsoRy: 0.15, lRx: -0.25, lRk: 0.5, lLx: 0, lLk: 0.1, lRz: -0.18, lLz: 0.12, tilt: 1.2 });
      p.hipY = BASE_HIP;
      return 9;
    }
    return rate;
  }

  apply(dt) {
    const q = this.pose, r = this.rig;
    // Rotate the whole body about hip height so rolls and swimming pivot naturally.
    const a = q.bodyRx, pivot = 0.8;
    r.body.rotation[0] = a;
    r.body.position[1] = pivot - Math.cos(a) * pivot - q.drop;
    r.body.position[2] = -Math.sin(a) * pivot;
    r.hips.position[1] = q.hipY;
    r.hips.rotation[0] = q.hipRx;
    r.torso.rotation = [q.torsoRx, q.torsoRy, q.torsoRz];
    r.neck.rotation = [q.headRx * 0.5, q.headRy * 0.5, 0];
    r.head.rotation = [q.headRx * 0.5, q.headRy * 0.5, 0];
    const [aR, aL] = r.arms, [lR, lL] = r.legs;
    aR.upper.rotation = [q.aRx, 0, q.aRz]; aL.upper.rotation = [q.aLx, 0, q.aLz];
    aR.lower.rotation[0] = q.aRe; aL.lower.rotation[0] = q.aLe;
    lR.thigh.rotation = [q.lRx, 0, q.lRz]; lL.thigh.rotation = [q.lLx, 0, q.lLz];
    lR.shin.rotation[0] = q.lRk; lL.shin.rotation[0] = q.lLk;
    if (r.cloak) r.cloak.rotation[0] = Math.max(0.03, q.torsoRx * 0.5 + Math.max(0, -q.lRx, -q.lLx) * 0.22) + Math.sin(this.t * 5) * 0.015;

    // Face
    if (this.t > this.blinkAt) this.blinkAt = this.t + 2 + Math.random() * 3.5;
    const blink = this.blinkAt - this.t < 0.11 || this.state === 'sleep' ? 0.12 : 1;
    const MOODS = { neutral: [0, 0, 1], warm: [0.004, -0.08, 1.2], worried: [0.007, -0.24, 0.85], stern: [-0.006, 0.26, 0.9], sly: [0.002, 0.12, 1.15], surprised: [0.014, -0.05, 0.7] };
    const [lift, tilt, wide] = MOODS[this.mood] || MOODS.neutral;
    r.eyes.forEach((e) => { e.scale[1] = blink; });
    r.brows.forEach((b, i) => { const s = i === 0 ? -1 : 1; b.position[1] = 0.17 + lift + (this.mood === 'sly' && i ? 0.008 : 0); b.rotation[2] = tilt * s; });
    r.mouth.scale[0] = wide;
    r.mouth.scale[1] = this.talking ? 0.7 + Math.abs(Math.sin(this.t * 13) * Math.sin(this.t * 7.3)) * 2.2 : this.mood === 'surprised' ? 1.8 : 1;
  }
}
