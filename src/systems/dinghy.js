// The dinghy: a small rowing boat bought from Marten the ship dealer. It is a second, separate vessel (the Gull is untouched).
// You row with W/S and turn with A/D (touch: left stick). It cannot enter shallows or pass through piers or ships.
import { clamp, damp, wrapAngle, dist2d } from '../core/math.js';
import { GeoBuilder } from '../engine/geometry.js';
import { Node } from '../engine/scene.js';

export const DINGHY_PRICE = 90;
export const DINGHY_BERTH = { x: -11.8, z: 21.5, yaw: 0 };   // along the west side of the west pier, in Greyhaven harbour
const SEA = 0, SHALLOW = -0.7, LEN = 1.75, SPEED = 3.3, BACK = 1.3;

export class Dinghy {
  constructor(game) {
    this.game = game;
    const g = new GeoBuilder(), wood = 0x7b5535, dark = 0x4a3220, pale = 0xc2a074, trim = 0x8f3f32;
    g.box(0, 0.12, 0, 1.0, 0.1, 2.5, dark);
    for (const s of [-1, 1]) {
      g.at(s * 0.56, 0.38, -0.1, 0, (q) => q.box(0, 0, 0, 0.1, 0.5, 2.4, wood), 0, s * -0.16);
      g.at(s * 0.3, 0.38, 1.55, s * 0.62, (q) => q.box(0, 0, 0, 0.1, 0.5, 1.0, wood));
    }
    g.box(0, 0.42, -1.3, 1.2, 0.55, 0.1, wood);
    g.box(0, 0.3, 0.45, 1.05, 0.07, 0.3, pale); g.box(0, 0.3, -0.55, 1.05, 0.07, 0.3, pale);
    g.box(0, 0.62, -1.3, 1.25, 0.05, 0.14, trim);
    for (const s of [-1, 1]) g.at(s * 0.58, 0.6, 0.0, 0, (q) => q.box(0, 0, 0, 1.55, 0.05, 0.05, pale), 0, s * 0.35);
    this.node = game.world.root.add(new Node(game.renderer.mesh(g.build())));
    this.reset();
  }

  reset() {
    this.owned = false; this.active = false; this.speed = 0; this.yaw = DINGHY_BERTH.yaw; this.pos = [DINGHY_BERTH.x, DINGHY_BERTH.z];
    this.roll = 0; this.bob = 0; this.resumeRow = false; this.sync(0);
  }

  acquire() {
    if (this.owned) return false;
    this.owned = true; this.moorAtBerth(); this.game.quests.set('dinghy_owned'); return true;
  }

  moorAtBerth() { this.pos = [DINGHY_BERTH.x, DINGHY_BERTH.z]; this.yaw = DINGHY_BERTH.yaw; this.speed = 0; this.sync(0); }

  /** True when a boat of this size can float at (x,z): deep enough, and clear of piers, hulls and posts. */
  clear(x, z) {
    const w = this.game.world;
    if (x < -125 || x > 210 || z < 8 || z > 430) return false;
    if (w.terrainHeight ? w.terrainHeight(x, z) > SHALLOW : w.collision.height(x, z) > SHALLOW) return false;
    for (const c of w.collision.near(x, z, 2)) {
      if (c.noWater) continue;
      if (c.y0 < SEA + 0.15 && c.y1 > SEA - 0.1 && w.collision.contains(c, x, z, 0.55)) return false;
    }
    return true;
  }

  canBoard() {
    const g = this.game, p = g.player;
    if (!this.owned || this.active) return false;
    return !g.indoors && !p.swimming && p.grounded && !g.combat.inCombat && !g.fishing && !g.riding.mounted && !g.sailing.active && !g.sailing.deck && !g.sailing.berth;
  }

  board() {
    const g = this.game;
    if (!this.canBoard()) return false;
    this.active = true; this.speed = 0;
    g.camera.pivot = null;
    this.placePlayer();
    g.ui.toast('Dinghy', g.touch.enabled ? 'Left stick: row and turn. Tap the prompt to step out.' : 'W/S row, A/D turn. E to step out near a shore or pier.', 7000);
    return true;
  }

  placePlayer() {
    const p = this.game.player;
    p.pos = [this.pos[0], SEA + 0.2 + this.bob, this.pos[1]]; p.vel = [0, 0]; p.vy = 0; p.grounded = true; p.swimming = false; p.yaw = this.yaw;
  }

  /** Step out onto the nearest solid ground within reach. `force` (scenes, death) just stops rowing. */
  leave(force = false) {
    if (!this.active) return true;
    const g = this.game, c = g.world.collision;
    let best = null, bd = 1e9;
    for (let r = 1.8; r <= 5.2; r += 0.6) for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, x = this.pos[0] + Math.sin(a) * r, z = this.pos[1] + Math.cos(a) * r;
      const y = c.groundAt(x, z);
      if (y < 0.3 || y > 2.4) continue;
      const probe = [x, y, z]; c.resolve(probe, 0.35, 1.7, 0.5);
      if (Math.hypot(probe[0] - x, probe[2] - z) > 0.05) continue;
      if (r < bd) { bd = r; best = [x, z, a]; }
    }
    if (best) { g.teleport(best[0], best[1], wrapAngle(best[2] + Math.PI)); this.active = false; this.speed = 0; return true; }
    if (force) { this.active = false; this.speed = 0; return true; }
    g.ui.toast('Dinghy', 'No shore or pier in reach. Row closer to land and try again.');
    return false;
  }

  /** The dealer sends a boy to bring it home. */
  recall() { if (!this.owned || this.active) return false; this.moorAtBerth(); return true; }

  update(dt, input) {
    this.bob = Math.sin(this.game.time * 1.7 + 1) * 0.035;
    if (this.active) {
      const g = this.game;
      if (g.mode !== 'play' || g.combat.dead) { this.leave(true); } else {
        const mx = input.move[0], my = input.move[1];
        const target = my > 0 ? my * SPEED : my * BACK;
        this.speed = damp(this.speed, target, target ? 1.1 : 0.8, dt);
        const turn = -mx * (0.45 + Math.min(Math.abs(this.speed), SPEED) / SPEED * 0.55) * 1.25;
        this.yaw = wrapAngle(this.yaw + turn * dt);
        this.roll = damp(this.roll, mx * 0.07, 3, dt);
        const f = [Math.sin(this.yaw), Math.cos(this.yaw)];
        let nx = this.pos[0] + f[0] * this.speed * dt, nz = this.pos[1] + f[1] * this.speed * dt;
        const bow = [nx + f[0] * LEN * 0.8, nz + f[1] * LEN * 0.8], stern = [nx - f[0] * LEN * 0.8, nz - f[1] * LEN * 0.8];
        if (this.clear(nx, nz) && this.clear(bow[0], bow[1]) && this.clear(stern[0], stern[1])) { this.pos = [nx, nz]; }
        else if (this.clear(nx, this.pos[1]) && this.clear(bow[0], this.pos[1] + f[1] * LEN * 0.8 * 0)) { this.pos[0] = nx; this.speed *= 0.6; }
        else if (this.clear(this.pos[0], nz)) { this.pos[1] = nz; this.speed *= 0.6; }
        else { if (Math.abs(this.speed) > 1.2) this.game.audio?.ui?.(); this.speed *= -0.25; }
        this.placePlayer();
      }
    }
    this.sync(dt);
  }

  sync() {
    const b = this.bob ?? 0;
    this.node.visible = this.owned;
    this.node.position = [this.pos[0], SEA - 0.05 + b, this.pos[1]];
    this.node.rotation[1] = this.yaw; this.node.rotation[2] = this.roll || 0;
  }

  serialize() { return { owned: this.owned, pos: [...this.pos], yaw: this.yaw, aboard: this.active }; }
  restore(d) {
    this.reset();
    if (!d) return;
    this.owned = !!d.owned; this.pos = [...d.pos]; this.yaw = d.yaw; this.active = false; this.resumeRow = this.owned && !!d.aboard; this.sync(0);
  }
}
