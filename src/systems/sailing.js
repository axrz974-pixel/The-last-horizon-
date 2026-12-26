// Sailing: the Sea Wren as a ship you steer. Wind direction and strength, sail trim, rudder, grounding on shallows, collision
// with piers, berthing at two ports, a ship's locker, and a two-person crew who stand on deck and talk.
import { clamp, damp, dampAngle, wrapAngle, dist2d } from '../core/math.js';
import { GeoBuilder } from '../engine/geometry.js';
import { Node } from '../engine/scene.js';
import { terrainHeight } from '../world/terrain.js';
import { buildCharacter } from '../characters/rig.js';
import { Animator } from '../characters/animator.js';
import { LOOKS } from '../data/appearances.js';
import { ITEMS } from '../data/items.js';
import { PORTS, CREW, windFrom } from '../data/sea.js';

export const DECK = { hw: 2.2, z0: -6.8, z1: 7.0 };   // walkable part of the deck, ship-local
const deckY = (lz) => (lz < -3.4 ? 0.67 : 0.05);         // the stern castle is higher than the waist
export const HELM = [0, 0.72, -4.7];           // where Kael stands, on the stern castle (ship-local)
const DEEP = -0.9;                              // terrain above this height grounds the ship
const LIMIT = { x0: -125, x1: 210, z0: 8, z1: 430 };
const KN = 1.94;                                // metres per second -> knots
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** Compass bearing in radians (0 = north, clockwise) of a world yaw. North is -z. */
export const bearing = (yaw) => ((Math.PI - yaw) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
export const dirName = (yaw) => DIRS[Math.round(bearing(yaw) / (Math.PI / 4)) % 8];

/** How well a sail drives the ship, 0..1, from the angle between the bow and the direction the wind comes from. */
export function sailEfficiency(rel) {
  const a = Math.abs(wrapAngle(rel));
  if (a < 0.7) return 0;                                   // in irons: head to wind
  const up = clamp((a - 0.7) / 0.9, 0, 1);                 // closing up to a beam reach
  const down = a > 2.2 ? 1 - 0.2 * ((a - 2.2) / (Math.PI - 2.2)) : 1; // running dead downwind is a little slower
  return up * down;
}

export class Sailing {
  constructor(game) {
    this.game = game;
    const w = game.world;
    this.ship = w.ship; this.collider = w.shipCollider; this.collider.y1 = 0.45;
    this.deck = false; this.anchored = null; this.dvy = 0; this.hinted = false;
    this.skallCollider = w.collision.box(PORTS.skall.moor.x, PORTS.skall.moor.z, 5.4, 15, -4, 0.45, 0, { noStand: true, disabled: true });
    this.coveCollider = w.collision.box(PORTS.cove.moor.x, PORTS.cove.moor.z, 5.4, 15, -4, 0.45, 0, { noStand: true, disabled: true });
    this.toothCollider = w.collision.box(PORTS.tooth.moor.x, PORTS.tooth.moor.z, 5.4, 15, -4, 0.45, 0, { noStand: true, disabled: true });
    this.floater = w.floaters.find((f) => f.node === this.ship);
    this.buildSail(game.renderer);
    this.buildCrew(game.renderer);
    this.reset();
  }

  buildSail(renderer) {
    const g = new GeoBuilder(), W = 3.2, H = 4.0, nx = 10, ny = 6, pts = [];
    for (let j = 0; j <= ny; j++) { pts.push([]); for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny;
      pts[j].push([(u - 0.5) * 2 * W, -v * H, Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + v * 0.8)) * 0.9]);
    } }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = (i + j) % 4 < 2 ? 0xe4dcc4 : 0xd8cfb2;
      g.quad(pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i], c);
      g.quad(pts[j + 1][i], pts[j + 1][i + 1], pts[j][i + 1], pts[j][i], c);
    }
    g.box(0, -H * 0.55, 0.02, 0.06, H * 0.9, 0.04, 0x8f3f32); // a red stripe down the middle
    this.sail = this.ship.add(new Node(renderer.mesh(g.build())));
    this.sail.position = [0, 7.15, 0.85]; this.sail.visible = false; this.sail.scale = [1, 0.05, 1];
  }

  buildCrew(renderer) {
    this.crew = CREW.map((def, i) => {
      const rig = buildCharacter(renderer, LOOKS[def.look]);
      rig.root.position = [...def.local]; rig.root.rotation[1] = def.yaw;
      this.ship.add(rig.root);
      return { def, rig, anim: new Animator(rig, 3.1 + i), line: i };
    });
  }

  reset() {
    this.active = false; this.dock = 'greyhaven'; this.speed = 0; this.sailSet = 0; this.rudder = 0;
    this.yaw = PORTS.greyhaven.moor.yaw; this.pos = [PORTS.greyhaven.moor.x, PORTS.greyhaven.moor.z];
    this.deck = false; this.anchored = null; this.dvy = 0; this.resumeHelm = false;
    this.berth = null; this.locker = new Map(); this.groundT = 0; this.limitT = 0; this.say = 0; this.distance = 0; this.wasFast = false;
    this.place();
  }

  // ---------- environment ----------
  get windDir() { return windFrom(this.game.time + this.game.env.day * 1440); }
  get windSpeed() {
    const t = this.game.time, w = { Overcast: 1.35, 'Sea fog': 0.65 }[this.game.env.weather] ?? 1;
    return (3.5 + 0.7 * Math.sin(t / 97) + 0.4 * Math.sin(t / 31 + 2)) * w;
  }
  get swell() { return { Overcast: 0.16, 'Sea fog': 0.07 }[this.game.env.weather] ?? 0.06; }
  get rel() { return wrapAngle(this.windDir - this.yaw); }
  get efficiency() { return sailEfficiency(this.rel); }
  get targetSpeed() { return this.windSpeed * this.sailSet * this.efficiency * 1.45; }
  get knots() { return this.speed * KN; }
  windWord() {
    const s = this.windSpeed;
    return s < 2.4 ? 'a light air' : s < 3.6 ? 'a steady breeze' : s < 4.6 ? 'a fresh breeze' : 'a hard blow';
  }
  pointOfSail() {
    const a = Math.abs(this.rel);
    return a < 0.7 ? 'head to wind: the sail will not draw' : a < 1.25 ? 'close-hauled' : a < 2.2 ? 'on a reach' : 'running before the wind';
  }
  advice() {
    const a = Math.abs(this.rel);
    return a < 0.7 ? 'We are pointing into it; fall off to one side.' : a < 1.25 ? 'Close to the wind, she will crawl. Bear away if you want speed.' : a < 2.2 ? 'A good angle; she will fly.' : 'Wind behind us; steady and sure.';
  }

  // ---------- placement ----------
  /** Put the ship at its berth (or leave it where it is while sailing). */
  place() {
    const s = this.ship;
    if (!this.active && !this.berth && this.anchored) {
      const a = this.anchored; this.pos = [a.x, a.z]; this.yaw = a.yaw;
      s.position = [a.x, 0.55, a.z]; s.rotation = [0, a.yaw, 0];
    } else if (!this.active && !this.berth) {
      const p = PORTS[this.dock] || PORTS.greyhaven;
      this.pos = [p.moor.x, p.moor.z]; this.yaw = p.moor.yaw;
      s.position = [p.moor.x, 0.55, p.moor.z]; s.rotation = [0, p.moor.yaw, 0];
    }
    this.collider.disabled = !(this.dock === 'greyhaven' && !this.active && !this.berth);
    this.skallCollider.disabled = !(this.dock === 'skall' && !this.active && !this.berth);
    this.toothCollider.disabled = !(this.dock === 'tooth' && !this.active && !this.berth);
    this.coveCollider.disabled = !(this.dock === 'cove' && !this.active && !this.berth);
    const moored = !this.active && !this.berth;
    if (this.floater) this.floater.node = moored ? this.ship : { position: [0, 0, 0], rotation: [0, 0, 0] }; // a floater bobs only a moored ship
    this.sail.visible = this.active || !!this.berth;
  }

  /** The story returns the ship to Greyhaven (and strands nobody: scenes move Kael themselves). */
  home() { this.anchored = null; this.deck = false; if (this.active) this.leave(); this.dock = 'greyhaven'; this.berth = null; this.place(); }

  available() {
    const g = this.game;
    return this.ship.visible && !g.director?.active;
  }

  // ---------- boarding and leaving ----------
  board() {
    const g = this.game, p = g.player;
    if (this.active || !(this.dock || this.anchored) || !this.available()) return false;
    if (g.riding.mounted) { g.ui.toast('Sea Wren', 'Dismount first (Y).'); return false; }
    if (this.anchored) { this.pos = [this.anchored.x, this.anchored.z]; this.yaw = this.anchored.yaw; this.anchored = null; }
    this.deck = false;
    this.active = true; this.dock = null; this.speed = 0; this.sailSet = 0; this.rudder = 0;
    this.place();
    g.camera.yaw = this.yaw; g.camera.pivot = null; g.camera.sailing = true;
    p.vel = [0, 0]; p.vy = 0; p.grounded = true; p.swimming = false;
    this.followPlayer(); g.ui.toast('At the helm', 'W/S raise or lower the sail · A/D steer · E to moor or hail the crew · Space to step away from the helm.', 8000);
    g.audio.neigh && g.audio.burst(500, 0.12, 0.08);
    return true;
  }

  /** Step off wherever the ship is without berthing (used for scenes and death). */
  leave() {
    if (!this.active) return;
    let best = null, bd = Infinity;
    for (const [id, p] of Object.entries(PORTS)) { const d = dist2d(this.pos[0], this.pos[1], p.moor.x, p.moor.z); if (d < bd) { bd = d; best = id; } }
    this.finishBerth(best);
  }

  moorTarget() {
    for (const [id, p] of Object.entries(PORTS)) if (dist2d(this.pos[0], this.pos[1], p.moor.x, p.moor.z) < p.reach) return id;
    return null;
  }

  startBerth(id) {
    const p = PORTS[id];
    if (!p || this.berth) return false;
    if (this.speed > 3.2) { this.game.ui.toast('Too fast', 'Lower the sail (S) and let her slow before you moor.'); return false; }
    this.berth = { id, t: 0, from: [this.pos[0], this.pos[1]], yaw: this.yaw };
    this.game.ui.toast(p.name, 'Marn and Tilda take in the sail and warp her alongside.', 4000);
    return true;
  }

  finishBerth(id) {
    const g = this.game, p = PORTS[id];
    this.active = false; this.berth = null; this.dock = id; this.speed = 0; this.sailSet = 0;
    this.place();
    g.camera.sailing = false;
    g.teleport(p.land.x, p.land.z, p.moor.yaw + (id === 'greyhaven' ? -1.4 : 1.4));
    if (id === 'skall') g.quests.set('sailed_skall');
    g.quests.set('sailed_' + id);
  }

  // ---------- per frame ----------
  followPlayer() {
    const p = this.game.player, c = Math.cos(this.yaw), s = Math.sin(this.yaw), y = this.ship.position[1] + HELM[1] - 0.05;
    p.pos = [this.pos[0] + HELM[0] * c + HELM[2] * s, y, this.pos[1] - HELM[0] * s + HELM[2] * c];
    p.yaw = this.yaw; p.speed = 0; p.state = 'helm'; p.vel = [0, 0]; p.grounded = true; p.swimming = false;
  }

  update(dt, input) {
    const g = this.game;
    // The crew always breathe, moored or not.
    for (const c of this.crew) c.anim.update(dt, { state: 'idle', speed: 0, vy: 0 });
    this.arrivalCheck(dt);
    if (this.berth) return this.updateBerth(dt);
    if (!this.active) return this.game.dinghy?.active ? undefined : this.deckCheck(dt, input);

    const mx = input.move[0], my = input.move[1];
    this.sailSet = clamp(this.sailSet + my * dt * 0.45, 0, 1);
    this.rudder = damp(this.rudder, -mx, 3.2, dt);
    const target = this.targetSpeed;
    this.speed = damp(this.speed, target, target > this.speed ? 0.45 : 0.3, dt);
    this.yaw = wrapAngle(this.yaw + this.rudder * (0.1 + Math.min(this.speed, 4) * 0.13) * dt);

    const f = [Math.sin(this.yaw), Math.cos(this.yaw)];
    let nx = this.pos[0] + f[0] * this.speed * dt, nz = this.pos[1] + f[1] * this.speed * dt;

    // Edge of the chart
    const cx = clamp(nx, LIMIT.x0, LIMIT.x1), cz = clamp(nz, LIMIT.z0, LIMIT.z1);
    if (cx !== nx || cz !== nz) {
      nx = cx; nz = cz; this.speed *= 0.5;
      if (this.limitT <= 0) { g.ui.toast('Marn', 'Past here the water is uncharted and the Wren is not built for it. Bring her about.', 5000); this.limitT = 8; }
    }
    this.limitT -= dt;

    // Grounding: sample the bow, stern and amidships
    const hit = this.blocked(nx, nz);
    if (hit) {
      if (this.groundT <= 0) {
        g.ui.toast(hit === 'ground' ? 'Aground' : 'Hull strikes timber', hit === 'ground' ? 'The Wren scrapes the shallows. Back off and steer toward darker water.' : 'You scrape along the pier. Steer away.', 4500);
        g.audio.burst(180, 0.4, 0.2); this.groundT = 3;
      }
      this.speed = Math.min(this.speed, 0) - 0; this.speed *= 0.2; this.sailSet = Math.min(this.sailSet, 0.25);
    } else { this.pos[0] = nx; this.pos[1] = nz; this.distance += this.speed * dt; }
    this.groundT -= dt;
    this.pushOutOfPiers();

    this.pose(dt);
    this.followPlayer();
  }

  /** Reaching an island by any route (berthing, swimming, jumping from the deck) counts as having sailed there. */
  arrivalCheck(dt) {
    this._arr = (this._arr || 0) - dt; if (this._arr > 0) return; this._arr = 0.5;
    const g = this.game, p = g.player, q = g.quests;
    for (const id of ['skall', 'cove', 'tooth']) {
      if (q.has('sailed_' + id)) continue;
      const l = PORTS[id].land;
      if (Math.hypot(p.pos[0] - l.x, p.pos[2] - l.z) < 22) q.set('sailed_' + id);
    }
  }

  // ---------- walking on the deck ----------
  toLocal(wx, wz) { const dx = wx - this.pos[0], dz = wz - this.pos[1], c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [dx * c - dz * s, dx * s + dz * c]; }
  toWorld(lx, lz) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [this.pos[0] + lx * c + lz * s, this.pos[1] - lx * s + lz * c]; }
  deckFloor(lz) { return this.ship.position[1] + deckY(lz); }

  /** Leave the helm and stand on the deck; the ship stays where it is. */
  stepAway() {
    const g = this.game, p = g.player;
    if (!this.active) return false;
    this.anchored = { x: this.pos[0], z: this.pos[1], yaw: this.yaw };
    this.active = false; this.speed = 0; this.sailSet = 0; this.rudder = 0; this.dock = null; this.berth = null;
    g.camera.sailing = false; this.place();
    this.enterDeck(HELM[0], HELM[2]);
    g.ui.toast('On deck', 'WASD to walk, Space to jump, over the rail to dive in. E at the stern to take the helm again.', 7000);
    return true;
  }

  enterDeck(lx, lz) {
    const p = this.game.player, w = this.toWorld(lx, lz);
    this.deck = true; this.dvy = 0;
    p.pos = [w[0], this.deckFloor(lz), w[1]]; p.vel = [0, 0]; p.vy = 0; p.grounded = true; p.swimming = false; p.crouching = false; p.rolling = false;
  }

  deckCheck(dt, input) {
    const g = this.game, p = g.player;
    if (!this.ship.visible || g.director?.active || g.riding.mounted || g.mode === 'scene' || g.combat.dead) { this.deck = false; return; }
    if (this.offT > 0 && !this.deck) this.offT -= 0;
    if (this.deck) return this.deckUpdate(dt, input);
    if (g.mode !== 'play' || g.fading) return;
    const [lx, lz] = this.toLocal(p.pos[0], p.pos[2]);
    this.offT = Math.max(0, (this.offT || 0) - dt);
    const c = Math.cos(this.yaw), sn = Math.sin(this.yaw), lvx = p.vel[0] * c - p.vel[1] * sn;
    const inward = Math.abs(lx) < DECK.hw - 0.15 || lvx * lx < 0;     // a jump that falls just short of the rail still counts, if it is heading in
    const inside = Math.abs(lx) < DECK.hw + 0.9 && lz > DECK.z0 + 0.2 && lz < DECK.z1 - 0.2 && inward && this.offT <= 0;
    const floor = this.deckFloor(lz);
    if (inside && !p.swimming && !p.grounded && p.vy <= 0.5 && p.pos[1] >= floor - 0.25 && p.pos[1] <= floor + 3.5) {
      this.enterDeck(Math.max(-DECK.hw + 0.3, Math.min(DECK.hw - 0.3, lx)), lz);
      if (!this.hinted) { this.hinted = true; g.ui.toast('On deck', 'Space to jump. Run to the rail and jump to dive in. E at the stern takes the helm.', 7000); }
      return;
    }
    // Climb aboard from the water: jump while swimming beside the hull.
    if (p.swimming && input.jump) {
      const cx = Math.max(-DECK.hw, Math.min(DECK.hw, lx)), cz = Math.max(DECK.z0, Math.min(DECK.z1, lz));
      if (Math.hypot(lx - cx, lz - cz) < 2.4) {
        const ex = Math.max(-DECK.hw + 0.4, Math.min(DECK.hw - 0.4, lx)), ez = Math.max(DECK.z0 + 0.6, Math.min(DECK.z1 - 0.6, lz));
        this.enterDeck(ex, ez); g.ui.toast('Aboard', 'You haul yourself over the rail.', 3000);
      }
    }
  }

  deckUpdate(dt, input) {
    const g = this.game, p = g.player, cam = g.camera.yaw;
    const [mx, mz] = input.move, mag = Math.min(1, Math.hypot(mx, mz));
    const fx = Math.sin(cam), fz = Math.cos(cam);
    let wx = fx * mz - fz * mx, wz = fz * mz + fx * mx;
    const wl = Math.hypot(wx, wz); if (wl > 0.001) { wx /= wl; wz /= wl; }
    const maxSpeed = (input.sprint && mag > 0.5 ? 6.0 : 4.2) * mag;
    const grounded = p.grounded, accel = grounded ? 9 : 2.2;
    p.vel[0] = damp(p.vel[0], wx * maxSpeed, accel, dt); p.vel[1] = damp(p.vel[1], wz * maxSpeed, accel, dt);
    if (mag > 0.05) p.yaw = dampAngle(p.yaw, Math.atan2(wx, wz), 13, dt);
    if (input.jump && grounded) { this.dvy = 6.0; p.grounded = false; p.events?.push('jump'); }
    const nx = p.pos[0] + p.vel[0] * dt, nz = p.pos[2] + p.vel[1] * dt;
    let [lx, lz] = this.toLocal(nx, nz);
    const out = Math.abs(lx) > DECK.hw || lz < DECK.z0 || lz > DECK.z1;
    if (out && !p.grounded) {
      // Airborne over the rail: you are off the ship.
      this.deck = false; this.offT = 1.2; p.pos[0] = nx; p.pos[2] = nz; p.vy = this.dvy; p.grounded = false; this.dvy = 0;
      return;
    }
    if (out) { lx = Math.max(-DECK.hw, Math.min(DECK.hw, lx)); lz = Math.max(DECK.z0, Math.min(DECK.z1, lz)); p.vel[0] *= 0.3; p.vel[1] *= 0.3; }
    const w = this.toWorld(lx, lz); p.pos[0] = w[0]; p.pos[2] = w[1];
    const floor = this.deckFloor(lz);
    if (p.grounded) { p.pos[1] = p.pos[1] < floor ? floor : damp(p.pos[1], floor, 30, dt); this.dvy = 0; }
    else {
      this.dvy -= 18 * dt; p.pos[1] += this.dvy * dt;
      if (p.pos[1] <= floor && this.dvy <= 0) { p.pos[1] = floor; if (this.dvy < -4) p.events?.push('land'); this.dvy = 0; p.grounded = true; }
    }
    p.vy = this.dvy; p.swimming = false;
    p.speed = Math.hypot(p.vel[0], p.vel[1]);
    p.state = !p.grounded ? (this.dvy > 0 ? 'jump' : 'fall') : p.speed > 0.2 ? 'move' : 'idle';
  }

  /** 'ground' if any sample point is in shallows, 'pier' if a structure is in the way, otherwise null. */
  blocked(x, z) {
    const f = [Math.sin(this.yaw), Math.cos(this.yaw)], r = [Math.cos(this.yaw), -Math.sin(this.yaw)];
    for (const [a, b] of [[6.4, 0], [0, 0], [-6.4, 0], [0, 2], [0, -2], [3, 1.8], [3, -1.8], [-3, 1.8], [-3, -1.8]]) {
      if (terrainHeight(x + f[0] * a + r[0] * b, z + f[1] * a + r[1] * b) > DEEP) return 'ground';
    }
    return null;
  }

  pushOutOfPiers() {
    const col = this.game.world.collision, f = [Math.sin(this.yaw), Math.cos(this.yaw)];
    for (const a of [-5, 0, 5]) {
      const p = [this.pos[0] + f[0] * a, 0.3, this.pos[1] + f[1] * a], x0 = p[0], z0 = p[2];
      col.resolve(p, 2.0, 1.0, 0.1);
      if (p[0] !== x0 || p[2] !== z0) {
        this.pos[0] += p[0] - x0; this.pos[1] += p[2] - z0; this.speed *= 0.6;
        if (this.groundT <= 0) { this.game.ui.toast('Hull strikes timber', 'You scrape along the pier. Steer away.', 4000); this.game.audio.burst(180, 0.4, 0.2); this.groundT = 3; }
      }
    }
  }

  updateBerth(dt) {
    const b = this.berth, p = PORTS[b.id];
    b.t += dt; const k = clamp(b.t / 2.6, 0, 1), e = k * k * (3 - 2 * k);
    this.pos = [b.from[0] + (p.moor.x - b.from[0]) * e, b.from[1] + (p.moor.z - b.from[1]) * e];
    this.yaw = b.yaw + wrapAngle(p.moor.yaw - b.yaw) * e; this.speed *= 0.9; this.sailSet = Math.max(0, this.sailSet - dt * 0.5);
    this.pose(dt); this.followPlayer();
    if (k >= 1) this.finishBerth(b.id);
  }

  /** Move the ship's node: position, heading, swell and the heel of the wind. */
  pose(dt) {
    const s = this.ship, t = this.game.time, sw = this.swell * (0.4 + Math.min(this.speed, 5) * 0.12);
    s.position = [this.pos[0], 0.55 + Math.sin(t * 1.1) * sw * 0.7 + Math.sin(t * 1.9 + 1) * sw * 0.25, this.pos[1]];
    const lateral = Math.sin(this.rel) * this.sailSet * this.efficiency;
    s.rotation[1] = this.yaw;
    s.rotation[0] = Math.sin(t * 0.9 + 0.4) * sw * 0.35 + this.speed * 0.006;
    s.rotation[2] = Math.sin(t * 0.7) * sw * 0.3 + lateral * 0.12;
    // Sail: height follows the trim, belly follows the wind
    const sail = this.sail, cosr = Math.cos(this.rel), up = this.sailSet;
    sail.visible = up > 0.03 || this.active;
    sail.scale[1] = Math.max(0.05, up);
    const belly = (cosr < 0 ? 1 : -0.35) * (0.25 + 0.75 * this.efficiency);
    sail.scale[2] = damp(sail.scale[2], belly || 0.1, 2.5, dt);
  }

  /** Per-frame HUD data. */
  hud() {
    const b = Math.round((bearing(this.yaw) * 180) / Math.PI) % 360, wb = Math.round((bearing(this.windDir) * 180) / Math.PI) % 360;
    return {
      knots: this.knots.toFixed(1), sail: Math.round(this.sailSet * 100), heading: `${String(b).padStart(3, '0')}° ${dirName(this.yaw)}`,
      wind: `${dirName(this.windDir)} ${this.windSpeed.toFixed(1)}`, windWb: wb, rel: this.rel, point: this.pointOfSail(), eff: this.efficiency,
    };
  }

  // ---------- crew ----------
  /** Next line from a crew member, with the current wind filled in. */
  crewLine(i) {
    const c = this.crew[i % this.crew.length], lines = c.def.lines;
    const text = lines[c.line % lines.length].replace('{wind}', this.windWord() + ' from the ' + dirName(this.windDir)).replace('{advice}', this.advice());
    c.line++;
    return [c.def.name, text];
  }
  crewPeek(i) {
    const c = this.crew[i], lines = c.def.lines;
    return lines[c.line % lines.length].replace('{wind}', this.windWord() + ' from the ' + dirName(this.windDir)).replace('{advice}', this.advice());
  }
  crewAdvance(i) { this.crew[i].line++; }
  hail() {
    const [n, t] = this.crewLine(this.say++);
    this.game.ui.toast(n, t, 7500);
  }

  // ---------- locker ----------
  lockerCount(id) { return this.locker.get(id) || 0; }
  store(id, all = false) {
    const inv = this.game.inventory, n = all ? inv.count(id) : Math.min(1, inv.count(id));
    if (!n || !ITEMS[id] || ITEMS[id].unique) return false;
    inv.remove(id, n); this.locker.set(id, this.lockerCount(id) + n); return true;
  }
  take(id, all = false) {
    const inv = this.game.inventory, have = this.lockerCount(id);
    if (!have) return false;
    let n = all ? have : 1, moved = 0;
    while (moved < n && inv.add(id, 1)) moved++;
    if (!moved) { this.game.ui.toast('Satchel too heavy', 'Store or drop something first.'); return false; }
    const left = have - moved; if (left) this.locker.set(id, left); else this.locker.delete(id);
    return true;
  }

  serialize() {
    const out = { dock: this.dock || this.moorTarget() || 'greyhaven', locker: [...this.locker], distance: Math.round(this.distance) };
    // Out at sea (at the helm, on deck, or lying at anchor) the ship's own position is saved, not just the nearest port.
    if (this.active) out.at = { x: this.pos[0], z: this.pos[1], yaw: this.yaw }, out.helm = true;
    else if (this.anchored) out.at = { ...this.anchored }, out.deck = !!this.deck;
    return out;
  }
  restore(d) {
    this.reset();
    this.deck = false; this.anchored = null;
    if (!d) return;
    this.dock = PORTS[d.dock] ? d.dock : 'greyhaven';
    this.locker = new Map((d.locker || []).filter(([id]) => ITEMS[id])); this.distance = d.distance || 0;
    if (d.at) { this.anchored = { x: d.at.x, z: d.at.z, yaw: d.at.yaw }; this.dock = null; this.deck = !!d.deck; this.resumeHelm = !!d.helm; }
    this.place();
  }
}
