// Companions: Astrid joins at the end of chapter 5. She follows on foot, fights beside you, has an affinity that your choices move,
// and her mood (not just a number) answers to your Honor. She does not follow aboard ship; she waits and steps ashore with you.
import { dampAngle, damp, dist2d, wrapAngle } from '../core/math.js';

export const COMPANIONS = {
  astrid: { name: 'Astrid', npc: 'astrid', start: 20, dmg: 8, speed: 1.9, likes: 'honor' },
};

export class Companions {
  constructor(game) { this.game = game; this.reset(); }
  reset() { this.state = {}; for (const id of Object.keys(COMPANIONS)) this.state[id] = { joined: false, wait: false, affinity: COMPANIONS[id].start, talked: [], cool: 0, lastDay: null }; this.game.npcs?.skip.clear(); }
  get list() { return Object.keys(COMPANIONS).filter((id) => this.state[id].joined); }
  has(id) { return !!this.state[id]?.joined; }
  affinity(id) { return Math.round(this.state[id].affinity); }
  /** A plain word for how she feels, so the journal never shows a bare number. */
  mood(id) { const a = this.state[id].affinity; return a >= 80 ? 'devoted' : a >= 60 ? 'trusting' : a >= 40 ? 'friendly' : a >= 20 ? 'wary' : a >= 8 ? 'cool' : 'ready to leave'; }
  like(id, n) { const s = this.state[id]; if (!s) return; s.affinity = Math.max(0, Math.min(100, s.affinity + n)); }
  damage(id) { return COMPANIONS[id].dmg + this.state[id].affinity * 0.08; }

  join(id) {
    const g = this.game, s = this.state[id], n = g.npcs.byId[COMPANIONS[id].npc];
    if (s.joined || !n) return;
    s.joined = true; s.wait = false; s.lastDay = g.env.day;
    g.npcs.skip.add(n.id); n.hidden = false; n.rig.root.visible = true; n.talking = false; n.path = [];
    this.near(n, g.player);
    g.quests.set(id + '_joined');
    g.ui.toast(`${COMPANIONS[id].name} joins you`, 'She follows and fights beside you. Talk to her to ask her to wait or follow, and to learn what she thinks.', 9000);
  }
  leave(id) { const g = this.game, s = this.state[id]; s.joined = false; g.npcs.skip.delete(COMPANIONS[id].npc); g.npcs.settle(g.env, g.quests.holds()); }
  near(n, player) {
    const a = player.yaw + 2.4, x = player.pos[0] + Math.sin(a) * 2, z = player.pos[2] + Math.cos(a) * 2;
    n.pos = [x, this.game.world.collision.groundAt(x, z, player.pos[1] + 1.5), z]; n.stuck = 0;
  }

  update(dt, player, active) {
    const g = this.game;
    for (const id of this.list) {
      const s = this.state[id], n = g.npcs.byId[COMPANIONS[id].npc];
      if (g.env.day !== s.lastDay) { s.lastDay = g.env.day; this.dayTick(id); }
      s.cool = Math.max(0, s.cool - dt);
      const hidden = g.sailing.active || g.sailing.berth || g.riding.mounted && false || g.director?.active;
      if (g.sailing.active || g.sailing.berth) { n.rig.root.visible = false; s.aboard = true; continue; }
      if (g.director?.active) continue;
      if (s.aboard) { s.aboard = false; n.rig.root.visible = true; this.near(n, player); }
      n.hidden = false; n.rig.root.visible = true;
      const col = g.world.collision;
      let tx, tz, speed = 0, state = 'idle', face = null;
      const pd = dist2d(n.pos[0], n.pos[2], player.pos[0], player.pos[2]);
      // fighting: chase the nearest engaged enemy that is close to us, but never stray far from the player
      let foe = null, fd = 14;
      if (!s.wait && g.combat.inCombat) for (const e of g.combat.enemies) { if (!e.alive || !e.engaged) continue; const d = dist2d(e.pos[0], e.pos[2], n.pos[0], n.pos[2]); if (d < fd && dist2d(e.pos[0], e.pos[2], player.pos[0], player.pos[2]) < 16) { fd = d; foe = e; } }
      if (foe) {
        tx = foe.pos[0]; tz = foe.pos[2]; face = Math.atan2(tx - n.pos[0], tz - n.pos[2]);
        if (fd > 1.7) speed = 3.4;
        else if (s.cool <= 0) { s.cool = 1.5; s.swing = 0.45; g.combat.allyStrike(foe, this.damage(id)); }
      } else if (s.wait) { tx = n.pos[0]; tz = n.pos[2]; }
      else {
        const a = player.yaw + 2.4; tx = player.pos[0] + Math.sin(a) * 2.2; tz = player.pos[2] + Math.cos(a) * 2.2;
        const d = dist2d(n.pos[0], n.pos[2], tx, tz);
        speed = d > 8 ? 6.2 : d > 4 ? 4.2 : d > 1.3 ? (d > 2.8 ? 2.8 : 1.5) : 0;
      }
      const dx = tx - n.pos[0], dz = tz - n.pos[2], d = Math.hypot(dx, dz);
      if (speed > 0 && d > 0.15) {
        n.yaw = dampAngle(n.yaw, face ?? Math.atan2(dx, dz), 9, dt);
        const m = Math.min(speed * dt, d), px = n.pos[0], pz = n.pos[2];
        n.pos[0] += (dx / d) * m; n.pos[2] += (dz / d) * m;
        col.resolve(n.pos, 0.2, 1.7, 0.45);
        n.stuck = Math.hypot(n.pos[0] - px, n.pos[2] - pz) < m * 0.5 ? (n.stuck || 0) + dt : Math.max(0, (n.stuck || 0) - dt);
        state = 'move';
      } else { if (face !== null) n.yaw = dampAngle(n.yaw, face, 8, dt); n.stuck = 0; }
      n.speed = damp(n.speed, state === 'move' ? speed : 0, 8, dt);
      // lost, blocked or left far behind (doors, stairs, a fast horse): catch up by stepping in beside the player
      if (!s.wait && (pd > 26 || (n.stuck || 0) > 3)) this.near(n, player);
      n.pos[1] = damp(n.pos[1], col.groundAt(n.pos[0], n.pos[2], n.pos[1] + 0.7), 16, dt);
      n.rig.root.position = [n.pos[0], n.pos[1], n.pos[2]]; n.rig.root.rotation[1] = n.yaw;
      if (s.swing > 0) { s.swing -= dt; state = 'hammer'; }
      else if (n.speed > 0.15) state = 'move'; else state = foe ? 'guard' : 'idle';
      if (n.rig.hammer) n.rig.hammer.visible = false;
      n.anim.lookYaw = 0;
      n.anim.update(dt, { state, speed: n.speed, vy: 0 });
    }
  }
  /** Each dawn she weighs how you have been living. */
  dayTick(id) {
    const r = this.game.rep, s = this.state[id];
    if (r.honor >= 10) s.affinity = Math.min(100, s.affinity + 0.6);
    else if (r.honor <= -10) s.affinity = Math.max(0, s.affinity - 0.8);
    if (r.fear >= 30 && r.honor < 10) s.affinity = Math.max(0, s.affinity - 0.5);
    if (s.affinity < 4 && !s.warned) { s.warned = true; this.game.ui.toast(`${COMPANIONS[id].name} is losing patience`, 'She will not stay with someone she cannot trust. Be fair, or talk to her.', 9000); }
    if (s.affinity <= 0) { this.leave(id); this.game.ui.toast(`${COMPANIONS[id].name} leaves`, 'She takes her chart and goes back to the Old Light.', 9000); }
  }

  serialize() { return JSON.parse(JSON.stringify(this.state)); }
  restore(d) {
    this.reset();
    for (const id of Object.keys(COMPANIONS)) if (d?.[id]) Object.assign(this.state[id], d[id]);
    for (const id of this.list) { const n = this.game.npcs.byId[COMPANIONS[id].npc]; this.game.npcs.skip.add(n.id); n.hidden = false; n.rig.root.visible = true; this.near(n, this.game.player); }
  }
}
