// Horses: ownership, mounting, riding, calling, wild behaviour. Everything the player does on horseback happens here;
// the on-foot controller is simply not run while mounted.
import { clamp, damp, dampAngle, dist2d, wrapAngle } from '../core/math.js';
import { BOUNDS } from '../world/terrain.js';
import { buildHorse, HorseAnimator } from '../world/horse.js';
import { HORSES, GAIT } from '../data/horses.js';

const RADIUS = 0.7, HEIGHT = 1.7, STEP = 0.5, WATER = -0.55;
export const RIDER_Y = 1.02; // rider's root above the horse's ground position (hips rest on the saddle)

export class Riding {
  constructor(game) {
    this.game = game; this.mounted = null; this.horses = [];
    for (const def of HORSES) {
      const rig = buildHorse(game.renderer, def);
      game.world.root.add(rig.root);
      const h = { def, id: def.id, name: def.name, rig, anim: new HorseAnimator(rig, this.horses.length + 1), pos: [def.home[0], 0, def.home[1]], yaw: def.yaw, speed: 0, stam: 100, owned: false, mode: 'idle', modeT: 0, goal: null, wander: 3, tired: false };
      h.pos[1] = game.world.collision.groundAt(h.pos[0], h.pos[2]);
      h.anim.onStep = (sp) => this.step(h, sp);
      this.horses.push(h);
    }
    this.reset();
  }

  reset() {
    this.mounted = null;
    for (const h of this.horses) {
      h.owned = false; h.pos = [h.def.home[0], this.game.world.collision.groundAt(h.def.home[0], h.def.home[1]), h.def.home[1]]; h.yaw = h.def.yaw;
      h.speed = 0; h.stam = 100; h.mode = 'idle'; h.goal = null; h.tired = false; h.rig.root.visible = true;
    }
    this.sync();
  }

  get(id) { return this.horses.find((h) => h.id === id); }
  owns(id) { return !!this.get(id)?.owned; }
  get ownedList() { return this.horses.filter((h) => h.owned); }

  /** A wild horse becomes the player's, or a sale completes. */
  acquire(id) { const h = this.get(id); if (!h || h.owned) return false; h.owned = true; h.mode = 'idle'; this.game.quests.set('horse_' + id); return true; }

  /** The owned horse nearest the player. */
  nearestOwned(maxDist = Infinity) {
    const p = this.game.player.pos; let best = null, bd = maxDist;
    for (const h of this.ownedList) { const d = dist2d(h.pos[0], h.pos[2], p[0], p[2]); if (d < bd) { bd = d; best = h; } }
    return best;
  }

  canMount() {
    const g = this.game, p = g.player;
    if (this.mounted) return 'You are already riding.';
    if (g.indoors) return 'There is no room to mount indoors.';
    if (p.swimming || !p.grounded) return 'Stand on solid ground first.';
    if (g.combat.inCombat) return 'Not while enemies are fighting you.';
    if (g.fishing) return 'Reel in first.';
    return null;
  }

  mount(h) {
    const why = this.canMount();
    if (why) { this.game.ui.toast(h.name, why); return false; }
    const g = this.game, p = g.player;
    if (g.combat.drawn) { g.combat.drawn = false; g.combat.refreshGear(); }
    this.mounted = h; h.mode = 'ridden'; h.speed = 0; h.goal = null;
    p.vel = [0, 0]; p.vy = 0; p.crouching = false; p.rolling = false; p.state = 'ride';
    g.audio.neigh?.(0.5);
    return true;
  }

  /** Step off to whichever side is clear. Returns false if there is nowhere to stand. */
  dismount(force = false) {
    const h = this.mounted; if (!h) return false;
    const g = this.game, p = g.player, c = g.world.collision;
    for (const side of [1, -1, 2, -2]) {
      const a = h.yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2) * Math.sign(side), r = Math.abs(side) > 1 ? 2.4 : 1.5;
      const x = h.pos[0] + Math.sin(a) * r, z = h.pos[2] + Math.cos(a) * r, y = c.groundAt(x, z, h.pos[1] + 1);
      if (y < -0.4 || Math.abs(y - h.pos[1]) > 1.1) continue;
      const probe = [x, y, z]; c.resolve(probe, 0.32, 1.75, 0.4);
      if (Math.hypot(probe[0] - x, probe[2] - z) > 0.15) continue;
      p.pos = [x, y, z]; this.finishDismount(h); return true;
    }
    if (!force) { g.ui.toast(h.name, 'There is no clear ground to step down on here.'); return false; }
    p.pos = [h.pos[0], h.pos[1], h.pos[2]]; this.finishDismount(h); return true;
  }

  finishDismount(h) {
    const p = this.game.player;
    this.mounted = null; h.mode = 'idle'; h.speed = 0; p.grounded = true; p.vel = [0, 0]; p.vy = 0; p.state = 'idle'; p.swimming = false;
    p.yaw = h.yaw; this.game.camera.pivot = null;
  }

  /** Whistle: your horse comes to you if it is within earshot. */
  call() {
    const h = this.nearestOwned(); const g = this.game;
    if (!h) { g.ui.toast('You have no horse', 'Bramble is for sale in Harrowfield; Ash can be calmed with an apple.'); return false; }
    g.audio.whistle?.();
    const d = dist2d(h.pos[0], h.pos[2], g.player.pos[0], g.player.pos[2]);
    if (d > 120) { g.ui.toast(h.name, 'Too far away to hear you.'); return false; }
    if (d < 3) { g.ui.toast(h.name, 'Right beside you.'); return true; }
    h.mode = 'come'; h.goal = null;
    g.ui.toast('You whistle', `${h.name} is coming.`);
    return true;
  }

  /** The key/button: mount if close, otherwise whistle, and step down if already riding. */
  toggle() {
    if (this.mounted) return this.dismount();
    const h = this.nearestOwned(3.2);
    if (h) return this.mount(h);
    return this.call();
  }

  // ---------- simulation ----------
  update(dt, input, camYaw) {
    const g = this.game, p = g.player, c = g.world.collision;
    for (const h of this.horses) {
      if (h === this.mounted) this.ride(h, dt, input, camYaw);
      else this.free(h, dt, p);
      h.pos[1] = h === this.mounted ? h.pos[1] : damp(h.pos[1], c.groundAt(h.pos[0], h.pos[2], h.pos[1] + 0.6), 14, dt);
      h.anim.update(dt, h.speed, { grazing: h !== this.mounted && h.mode !== 'come' && h.speed < 0.1 && (h.graze ?? 0) > 0 });
    }
    if (this.mounted) {
      const h = this.mounted;
      p.pos = [h.pos[0], h.pos[1], h.pos[2]]; p.yaw = h.yaw; p.speed = h.speed; p.state = 'ride'; p.grounded = true; p.swimming = false;
      p.vel = [Math.sin(h.yaw) * h.speed, Math.cos(h.yaw) * h.speed]; p.stamina = Math.max(p.stamina, 0);
    }
    this.sync();
  }

  ride(h, dt, input, camYaw) {
    const c = this.game.world.collision, [mx, mz] = input.move || [0, 0], mag = Math.min(1, Math.hypot(mx, mz));
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    let wx = fx * mz - fz * mx, wz = fz * mz + fx * mx; const wl = Math.hypot(wx, wz);
    if (wl > 0.001) { wx /= wl; wz /= wl; }
    h.stam = clamp(h.stam + (h.speed > GAIT.trot + 1 ? -16 : 9) * dt, 0, 100);
    if (h.stam <= 0) h.tired = true; else if (h.stam > 30) h.tired = false;
    const gallop = input.sprint && mag > 0.6 && !h.tired, walk = mag < 0.55 || this.game.player.walkMode;
    const top = mag < 0.05 ? 0 : gallop ? GAIT.gallop : walk ? GAIT.walk : GAIT.trot;
    h.speed = damp(h.speed, top, top > h.speed ? 1.5 : 3.2, dt);
    if (mag > 0.05) {
      const rate = h.speed > 7 ? 1.7 : h.speed > 3.5 ? 3.0 : 4.5;
      h.yaw = dampAngle(h.yaw, Math.atan2(wx, wz), rate, dt);
    }
    this.advance(h, dt, h.speed);
  }

  /** Move the horse along its heading with collision, slopes and water refusal. Returns true if it moved freely. */
  advance(h, dt, speed) {
    const c = this.game.world.collision, start = [h.pos[0], h.pos[2]];
    const steps = Math.max(1, Math.ceil((speed * dt) / 0.2));
    for (let i = 0; i < steps; i++) {
      const px = h.pos[0], pz = h.pos[2];
      h.pos[0] += (Math.sin(h.yaw) * speed * dt) / steps; h.pos[2] += (Math.cos(h.yaw) * speed * dt) / steps;
      const probe = [h.pos[0], h.pos[1], h.pos[2]];
      c.resolve(probe, RADIUS, HEIGHT, STEP);
      h.pos[0] = probe[0]; h.pos[2] = probe[2];
      const y = c.groundAt(h.pos[0], h.pos[2], h.pos[1] + STEP + 0.2), h0 = c.height(px, pz), run = Math.hypot(h.pos[0] - px, h.pos[2] - pz);
      const tooSteep = run > 1e-4 && y - h.pos[1] > 0.55 && y - h0 > run * 0.9;
      if (y < WATER || tooSteep || h.pos[0] < BOUNDS.x0 || h.pos[0] > BOUNDS.x1 || h.pos[2] < BOUNDS.z0 || h.pos[2] > BOUNDS.z1) { h.pos[0] = px; h.pos[2] = pz; h.speed *= 0.4; speed *= 0.4; }
    }
    h.moved = speed > 0.2 ? Math.hypot(h.pos[0] - start[0], h.pos[2] - start[1]) / (speed * dt) : 1;
    const y = c.groundAt(h.pos[0], h.pos[2], h.pos[1] + STEP + 0.2);
    h.pos[1] = y > h.pos[1] ? damp(h.pos[1], y, 22, dt) : Math.max(y, h.pos[1] - 7 * dt);
  }

  /** Unridden behaviour: graze near home, come when called, bolt if wild and approached. */
  free(h, dt, p) {
    const d = dist2d(h.pos[0], h.pos[2], p.pos[0], p.pos[2]);
    h.modeT += dt;
    let want = 0, face = null;
    const toward = (x, z) => Math.atan2(x - h.pos[0], z - h.pos[2]);
    if (h.mode === 'come') {
      if (d < 2.6) { h.mode = 'idle'; h.modeT = 0; } else { face = toward(p.pos[0], p.pos[2]); want = d > 14 ? GAIT.trot + 1 : d > 6 ? GAIT.trot : GAIT.walk; if (d > 40) want = GAIT.gallop - 1; }
    } else if (!h.owned && h.def.wild) {
      const scare = p.crouching ? 2.0 : 9;
      if (d < scare && !this.game.player.swimming) { // bolt away from the player, keeping inside a wide pasture
        face = toward(p.pos[0], p.pos[2]) + Math.PI; want = d < 4 ? GAIT.gallop - 1 : GAIT.trot;
        const hx = h.def.home[0] - h.pos[0], hz = h.def.home[1] - h.pos[2];
        if (Math.hypot(hx, hz) > 26) face = toward(h.def.home[0], h.def.home[1]);
        h.mode = 'bolt'; h.modeT = 0;
      } else if (h.mode === 'bolt' && h.modeT < 3) { face = h.yaw; want = GAIT.walk; }
      else this.graze(h, dt, (f, w) => { face = f; want = w; });
    } else if (h.owned && h.mode !== 'come') {
      this.graze(h, dt, (f, w) => { face = f; want = w; }, 9);
    } else {
      this.graze(h, dt, (f, w) => { face = f; want = w; });
    }
    // Blocked by a fence or wall: swing wide to one side for a moment, then try the direct line again.
    if (face !== null && want > 0.5) {
      h.stuckT = (h.moved ?? 1) < 0.5 ? (h.stuckT || 0) + dt : Math.max(0, (h.stuckT || 0) - dt);
      if (h.stuckT > 0.45 && !(h.detourT > 0)) { h.detourT = 1.8; h.detour = (h.detour > 0 ? -1 : 1) * 1.3; h.stuckT = 0; }
    }
    if (h.detourT > 0 && face !== null) { h.detourT -= dt; face += h.detour; }
    if (face !== null) h.yaw = dampAngle(h.yaw, face, want > 4 ? 3 : 2, dt);
    const aligned = face === null || Math.abs(wrapAngle(face - h.yaw)) < 0.5;
    h.speed = damp(h.speed, aligned ? want : 0, 2.2, dt);
    if (h.speed > 0.05) this.advance(h, dt, h.speed);
  }

  graze(h, dt, set, leash = h.def.leash) {
    // Idle in place for a while, then amble to a new spot inside the leash radius.
    const home = h.owned && h.mode !== 'idle' ? null : h.def.home;
    const origin = h.owned ? [h.pos[0], h.pos[2]] : home ? [home[0], home[1]] : [h.pos[0], h.pos[2]];
    if (!h.goal || h.modeT > 14) { h.goal = null; }
    if (h.goal) {
      const dx = h.goal[0] - h.pos[0], dz = h.goal[1] - h.pos[2];
      if (Math.hypot(dx, dz) < 0.8 || h.modeT > 12) { h.goal = null; h.modeT = 0; h.graze = 1; h.pause = 4 + Math.random() * 8; }
      else { set(Math.atan2(dx, dz), GAIT.walk * 0.8); h.graze = 0; return; }
    }
    h.pause = (h.pause ?? 3) - dt; h.graze = 1;
    if (h.pause <= 0 && !h.owned) { const a = Math.random() * 6.283, r = Math.random() * leash; h.goal = [origin[0] + Math.sin(a) * r, origin[1] + Math.cos(a) * r]; h.modeT = 0; }
    else if (h.pause <= 0) h.pause = 6;
  }

  step(h, speed) {
    const g = this.game, d = dist2d(h.pos[0], h.pos[2], g.player.pos[0], g.player.pos[2]);
    if (d > 45) return;
    g.audio.hoof?.(clamp(1 - d / 45, 0, 1) * (speed > 7 ? 1 : 0.7), speed > 7);
  }

  sync() {
    for (const h of this.horses) {
      const r = h.rig.root; r.position = [h.pos[0], h.pos[1], h.pos[2]]; r.rotation[1] = h.yaw;
    }
  }

  // ---------- save / load ----------
  serialize() { return { horses: this.horses.map((h) => ({ id: h.id, owned: h.owned, pos: [...h.pos], yaw: h.yaw })) }; }
  restore(d) {
    this.reset();
    for (const s of d?.horses || []) {
      const h = this.get(s.id); if (!h || !Array.isArray(s.pos) || s.pos.length !== 3 || !s.pos.every(Number.isFinite)) continue;
      h.owned = !!s.owned; h.pos = [...s.pos]; h.yaw = Number.isFinite(s.yaw) ? s.yaw : h.yaw;
      h.pos[1] = this.game.world.collision.groundAt(h.pos[0], h.pos[2]);
    }
    this.sync();
  }
}
