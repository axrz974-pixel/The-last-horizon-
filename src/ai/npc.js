// NPC agents: daily routine -> destination -> waypoint path -> activity. Distant NPCs tick at a lower rate.
import { buildCharacter } from '../characters/rig.js';
import { Animator } from '../characters/animator.js';
import { LOOKS } from '../data/appearances.js';
import { NPCS } from '../data/npcs.js';
import { NODES, nearestNode, findPath } from './navigation.js';
import { dampAngle, wrapAngle, clamp, damp } from '../core/math.js';

const PLAY = ['play1', 'play2', 'play3', 'play4'];

export class NpcManager {
  constructor(renderer, root, collision, doors) {
    this.collision = collision; this.doors = doors;
    this.list = NPCS.map((def, i) => {
      const rig = buildCharacter(renderer, LOOKS[def.look]);
      root.add(rig.root);
      const anim = new Animator(rig, i * 1.31);
      anim.mood = def.mood;
      rig.hammer.visible = def.id === 'oskar';
      return { def, id: def.id, name: def.name, rig, anim, pos: [0, 0, 0], yaw: 0, path: [], goal: null, activity: 'idle', face: null, hidden: false, speed: 0, patrolIndex: 0, wait: 0, lod: 0, talking: false, blockedTime: 0 };
    });
    this.skip = new Set(); // npcs driven by something else (a companion)
    this.byId = Object.fromEntries(this.list.map((n) => [n.id, n]));
  }

  scheduleFor(def, hour) {
    let row = def.schedule[def.schedule.length - 1];
    for (const r of def.schedule) if (hour >= r[0]) row = r;
    return row;
  }

  desired(npc, env, holds) {
    if (holds[npc.id] === 'away') return { node: 'doorA', activity: 'inside' };
    if (holds[npc.id]) {
      const node = holds[npc.id];
      const post = npc.def.schedule?.find((r) => r[1] === node);
      return { node, activity: post && post[2] !== 'inside' ? post[2] : 'idle', face: post ? post[3] : undefined };
    }
    if (npc.def.patrols) {
      const route = npc.def.patrols[env.hour >= 20 || env.hour < 6 ? 'night' : 'day'];
      return { node: route[npc.patrolIndex % route.length], activity: 'guard', patrol: true };
    }
    const row = this.scheduleFor(npc.def, env.hour);
    if (row[1] === 'play') return { node: PLAY[npc.patrolIndex % PLAY.length], activity: 'idle', patrol: true };
    return { node: row[1], activity: row[2], face: row[3] };
  }

  /** Instantly place everyone where the clock says they should be (new game, after sleeping). */
  settle(env, holds) {
    for (const n of this.list) {
      const w = this.desired(n, env, holds), p = NODES[w.node];
      n.goal = w.node; n.node = w.node; n.path = []; n.activity = w.activity; n.face = w.face ?? null; n.wait = 1; n.speed = 0;
      n.pos = [p[0], 0, p[1]]; n.pos[1] = this.collision.groundAt(p[0], p[1], 3);
      n.yaw = w.face ?? 0; n.hidden = w.activity === 'inside'; n.rig.root.visible = !n.hidden;
    }
  }

  update(dt, env, holds, player, camPos) {
    for (const n of this.list) {
      if (this.skip.has(n.id)) continue;
      const dist = Math.hypot(n.pos[0] - camPos[0], n.pos[2] - camPos[2]);
      n.lod += dt;
      if (dist > 55 && n.lod < 0.1) continue; // far away: 10 Hz is plenty
      const step = Math.min(n.lod, 0.12);
      n.lod = 0;
      this.tick(n, step, env, holds, player, dist);
    }
  }

  tick(n, dt, env, holds, player, camDist) {
    const want = this.desired(n, env, holds);
    if (want.node !== n.goal) {
      n.goal = want.node;
      const start = n.path.length ? n.path[0] : n.node || nearestNode(n.pos[0], n.pos[2]);
      n.path = findPath(start, want.node) || [want.node];
      if (n.hidden) { n.hidden = false; n.rig.root.visible = true; }
    }
    let target = 0;
    const pdx = player.pos[0] - n.pos[0], pdz = player.pos[2] - n.pos[2], pd = Math.hypot(pdx, pdz);
    if (n.talking) {
      n.yaw = dampAngle(n.yaw, Math.atan2(pdx, pdz), 8, dt);
    } else if (n.path.length) {
      const next = NODES[n.path[0]];
      const dx = next[0] - n.pos[0], dz = next[1] - n.pos[2], d = Math.hypot(dx, dz);
      if (d < 0.22) {
        n.node = n.path.shift();
        if (!n.path.length) {
          n.activity = want.activity; n.face = want.face ?? null;
          if (want.activity === 'inside') { n.hidden = true; n.rig.root.visible = false; }
          if (want.patrol) n.wait = n.id === 'tam' ? 1.2 : 4;
        }
      } else {
        target = n.def.speed || 1.35;
        // Yield to the player instead of walking through them.
        const ahead = (pdx * dx + pdz * dz) / (d || 1);
        if (pd < 1.0 && ahead > 0.1) { target = 0; n.blockedTime += dt; } else n.blockedTime = Math.max(0, n.blockedTime - dt);
        n.yaw = dampAngle(n.yaw, Math.atan2(dx, dz), 9, dt);
        let mx = dx / d, mz = dz / d;
        if (n.blockedTime > 1.6) { target = 0.9; mx = (dx / d) * 0.4 - (dz / d) * 0.9; mz = (dz / d) * 0.4 + (dx / d) * 0.9; } // sidestep
        const move = Math.min(n.speed * dt, d);
        n.pos[0] += mx * move; n.pos[2] += mz * move;
        // Keep a little distance from other walkers.
        for (const o of this.list) {
          if (o === n || o.hidden) continue;
          const ox = n.pos[0] - o.pos[0], oz = n.pos[2] - o.pos[2], od = Math.hypot(ox, oz);
          if (od < 0.6 && od > 0.001) { n.pos[0] += (ox / od) * (0.6 - od) * 0.5; n.pos[2] += (oz / od) * (0.6 - od) * 0.5; }
        }
        this.collision.resolve(n.pos, 0.2, 1.7, 0.45);
      }
    } else {
      if (want.patrol) { n.wait -= dt; if (n.wait <= 0) n.patrolIndex++; }
      else { n.activity = want.activity; n.face = want.face ?? null; if (want.activity === 'inside' && !n.hidden) { n.hidden = true; n.rig.root.visible = false; } }
      if (n.face !== null) n.yaw = dampAngle(n.yaw, n.face, 5, dt);
    }
    n.speed = damp(n.speed, target, 8, dt);
    if (n.hidden) return;
    n.rig.root.visible = camDist < 60; // far figures are not worth their draw calls
    const g = this.collision.groundAt(n.pos[0], n.pos[2], n.pos[1] + 0.6);
    n.pos[1] = damp(n.pos[1], g, 18, dt);
    // Glance at a nearby player.
    const rel = wrapAngle(Math.atan2(pdx, pdz) - n.yaw);
    n.anim.lookYaw = pd < 4.5 && Math.abs(rel) < 1.4 ? clamp(rel, -0.9, 0.9) : 0;
    n.rig.root.position = [n.pos[0], n.pos[1], n.pos[2]];
    n.rig.root.rotation[1] = n.yaw;
    let state = 'idle';
    if (n.speed > 0.15) state = 'move';
    else if (!n.path.length && !n.talking) state = n.activity === 'inside' ? 'idle' : n.activity;
    n.rig.hammer.visible = n.id === 'oskar' && state === 'hammer';
    if (state === 'sit') n.rig.root.position[1] -= 0.04;
    if (camDist < 70) n.anim.update(dt, { state, speed: n.speed, vy: 0 });
    // Open doors for NPCs passing through.
    for (const door of this.doors) if (Math.hypot(n.pos[0] - door.pos[0], n.pos[2] - door.pos[2]) < 1.5) door.npcNear = 0.6;
  }
}
