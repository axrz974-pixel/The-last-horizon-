// Enemy AI: patrol -> alert -> combat -> search -> return, plus stagger and death.
import { ARCHETYPES } from '../data/weapons.js';
import { damp, dampAngle, wrapAngle, clamp } from '../core/math.js';

const rand = (a, b) => a + Math.random() * (b - a);
// How far from his post an enemy will chase. He only gives up once Kael is clear of him and has stopped hitting him;
// after that he ignores Kael until he is home again, unless Kael walks right up to him.
const LEASH = 28, GIVE_UP_DIST = 9, REJOIN_DIST = 7, GIVE_UP_AFTER = 4;

export const attackLength = (a) => a.windup + a.active + a.recover;

export class Enemy {
  constructor(spawn, rig, anim, gear, collision) {
    this.spawn = spawn; this.id = spawn.id; this.type = spawn.type; this.def = ARCHETYPES[spawn.type]; this.name = this.def.name;
    this.rig = rig; this.anim = anim; this.gear = gear; this.collision = collision;
    this.radius = 0.36;
    this.reset();
  }

  reset() {
    const [x, z] = this.spawn.route[0];
    this.pos = [x, this.collision.groundAt(x, z), z]; this.home = [x, z]; this.yaw = this.spawn.face ?? 0;
    this.dormant = !!this.spawn.dormant; this.hp = this.def.hp; this.state = 'patrol'; this.routeIndex = 0; this.pause = rand(1, 3); this.notice = 0; this.lastSeen = null; this.unseen = 0;
    this.attack = null; this.chain = 0; this.cooldown = rand(0.6, 1.6); this.staggerT = 0; this.hitT = 0; this.guardT = 0; this.draw = 0; this.searchT = 0;
    this.strafe = Math.random() < 0.5 ? 1 : -1; this.strafeT = 0; this.hop = 0; this.speed = 0; this.backward = false; this.deadT = 0; this.stuck = 0; this.detour = 0; this.side = this.strafe; this.sinceDetour = 9; this.reach = 0.9; this.blockedAt = 0; this.fleeing = false; this.cornered = 0; this.sinceHit = 99; this.gaveUp = false;
    this.gear.set(this.def.weapon, !!this.def.shield, true);
  }

  get alive() { return this.state !== 'dead' && !this.dormant; }
  get engaged() { return this.state === 'combat' || this.state === 'stagger'; }

  canSee(ctx) {
    const p = ctx.player.pos, dx = p[0] - this.pos[0], dz = p[2] - this.pos[2], d = Math.hypot(dx, dz);
    const range = 17 * (ctx.night ? 0.65 : 1) * (ctx.player.crouching ? 0.5 : 1) * (this.engaged ? 1.5 : 1);
    if (d > range) return false;
    const angle = Math.abs(wrapAngle(Math.atan2(dx, dz) - this.yaw));
    if (!this.engaged && angle > 1.1 && d > (ctx.player.crouching ? 1.1 : 2.4)) return false;
    return ctx.clearLine([this.pos[0], this.pos[1] + 1.6, this.pos[2]], [p[0], p[1] + (ctx.player.crouching ? 0.8 : 1.3), p[2]]);
  }

  /** Running close by is heard even from behind. */
  canHear(ctx) {
    const p = ctx.player.pos, d = Math.hypot(p[0] - this.pos[0], p[2] - this.pos[2]);
    return !ctx.player.crouching && ((ctx.player.speed > 5 && d < 9) || (ctx.player.speed > 2.5 && d < 3.5));
  }

  engage(ctx, from) {
    if (!this.alive || this.engaged) return;
    this.state = 'combat'; this.notice = 1; this.unseen = 0; this.lastSeen = [from[0], from[2]]; this.cooldown = Math.max(this.cooldown, rand(0.4, 1.2));
  }

  stagger(time) {
    if (!this.alive) return;
    this.state = 'stagger'; this.staggerT = time; this.attack = null; this.draw = 0; this.chain = 0;
  }

  /** Apply a hit from the player. Returns what happened, for sound and effects. */
  receive(dmg, o, ctx) {
    if (!this.alive) return 'none';
    const def = this.def, p = ctx.player.pos;
    this.sinceHit = 0;
    const facing = Math.abs(wrapAngle(Math.atan2(p[0] - this.pos[0], p[2] - this.pos[2]) - this.yaw)) < 1.2;
    const unaware = this.state === 'patrol' || this.state === 'return' || this.state === 'alert';
    if (!unaware && def.blocks && facing && this.state === 'combat' && !this.attack) {
      if (def.blocks === 'shield') {
        if (o.heavy && !o.arrow) { this.hp -= dmg * 0.5; this.stagger(1.2); if (this.hp <= 0) return this.die(); return 'guardbreak'; }
        this.guardT = 0.4; return 'blocked';
      }
      if (!o.heavy && !o.arrow && ctx.random() < def.parryChance) { this.guardT = 0.45; this.cooldown = Math.min(this.cooldown, 0.25); return 'blocked'; }
    }
    let amount = dmg;
    if (unaware) amount *= 2;
    if (this.state === 'stagger') amount *= 1.25;
    if (!o.heavy && def.lightArmour) amount *= def.lightArmour;
    this.hp -= amount;
    if (this.hp <= 0) return this.die();
    this.engage(ctx, p);
    const resists = !o.heavy && def.poise && ctx.random() < def.poise;
    if (!resists && this.state !== 'stagger') { this.hitT = 0.28; this.attack = null; this.draw = 0; this.cooldown = Math.max(this.cooldown, 0.35); }
    return unaware ? 'surprise' : 'hit';
  }

  die() { this.hp = 0; this.state = 'dead'; this.attack = null; this.draw = 0; this.deadT = 0; return 'killed'; }

  startAttack(def) { this.attack = { def, t: 0, hit: false, announced: false }; }

  pickAttack(list) {
    let total = list.reduce((n, a) => n + a.w, 0), r = Math.random() * total;
    for (const a of list) if ((r -= a.w) <= 0) return a.a;
    return list[0].a;
  }

  /** Walk toward (x,z). `face` keeps the body turned somewhere else (strafing, backing off). */
  move(dt, x, z, speed, face = null) {
    const dx = x - this.pos[0], dz = z - this.pos[2], d = Math.hypot(dx, dz);
    if (d < 0.2) return true;
    let mx = dx / d, mz = dz / d;
    // When blocked, commit to going one way round for a while. Deciding afresh every frame made enemies tremble.
    if (this.stuck > 0.3 && this.detour <= 0) {
      // Blocked again soon without having got any closer: that way round failed, so try the other and go further.
      if (this.sinceDetour < 3 && d > this.blockedAt - 0.5) { this.side *= -1; this.reach = Math.min(3.5, this.reach + 0.7); }
      else this.reach = 0.9;
      this.blockedAt = d; this.detour = this.reach; this.stuck = 0;
    }
    if (this.detour > 0) { [mx, mz] = [mx * 0.25 - mz * this.side, mz * 0.25 + mx * this.side]; const l = Math.hypot(mx, mz); mx /= l; mz /= l; }
    const bx = this.pos[0], bz = this.pos[2], step = Math.min(speed * dt, d);
    this.pos[0] += mx * step; this.pos[2] += mz * step;
    this.collision.resolve(this.pos, 0.3, 1.7, 0.5);
    const done = Math.hypot(this.pos[0] - bx, this.pos[2] - bz);
    this.stuck = done < step * 0.35 ? this.stuck + dt : Math.max(0, this.stuck - dt * 0.5);
    const want = face ?? Math.atan2(mx, mz);
    this.yaw = dampAngle(this.yaw, want, 8, dt);
    this.moveSpeed = done / Math.max(dt, 1e-4);
    this.backward = Math.cos(Math.atan2(mx, mz) - want) < -0.4;
    return false;
  }

  update(dt, ctx) {
    this.moveSpeed = 0; this.backward = false;
    if (this.state === 'dead') { this.deadT += dt; this.speed = 0; return; }
    const def = this.def, p = ctx.player.pos;
    const dx = p[0] - this.pos[0], dz = p[2] - this.pos[2], dist = Math.hypot(dx, dz), toPlayer = Math.atan2(dx, dz);
    const sees = !ctx.playerDead && this.canSee(ctx);
    this.sinceHit += dt;
    const leash = Math.hypot(this.pos[0] - this.home[0], this.pos[2] - this.home[1]);
    if (this.gaveUp && leash < 6) this.gaveUp = false;
    const interested = !this.gaveUp || dist < REJOIN_DIST; // having given up, he lets Kael be unless Kael comes close
    // Wounds close slowly, and only once he has been left alone.
    if (!this.engaged && this.sinceHit > 8 && dist > 12) this.hp = Math.min(def.hp, this.hp + def.hp * 0.08 * dt);
    this.cooldown -= dt; this.cornered -= dt; if (this.detour > 0) { this.detour -= dt; this.sinceDetour = 0; } else this.sinceDetour += dt; this.hitT = Math.max(0, this.hitT - dt); this.guardT = Math.max(0, this.guardT - dt);

    if (this.state === 'patrol' || this.state === 'return') {
      if (interested && (sees || (!ctx.playerDead && this.canHear(ctx)))) { this.state = 'alert'; this.lastSeen = [p[0], p[2]]; }
      const route = this.spawn.route, goal = this.state === 'return' ? this.home : route[this.routeIndex % route.length];
      if (this.state !== 'alert') {
        if (this.pause > 0) { this.pause -= dt; if (this.spawn.face !== undefined) this.yaw = dampAngle(this.yaw, this.spawn.face + Math.sin(ctx.time * 0.4) * 0.7, 3, dt); }
        else if (this.move(dt, goal[0], goal[1], 1.25)) { this.pause = rand(2, 5); this.routeIndex++; if (this.state === 'return') { this.state = 'patrol'; this.routeIndex = 0; } }
        this.notice = Math.max(0, this.notice - dt * 0.5);
      }
    } else if (this.state === 'alert') {
      // Suspicion builds while the player stays in view: break line of sight to slip away.
      if (!interested) { this.state = 'return'; this.notice = 0; this.pause = 0; }
      else if (sees || this.canHear(ctx)) { this.lastSeen = [p[0], p[2]]; this.notice += dt * (ctx.noticeMul || 1) * clamp(9 / (dist + 2), 0.6, 2.4) * (ctx.player.crouching ? 0.55 : 1); }
      else this.notice -= dt * 0.35;
      this.yaw = dampAngle(this.yaw, Math.atan2(this.lastSeen[0] - this.pos[0], this.lastSeen[1] - this.pos[2]), 5, dt);
      if (this.notice >= 1) { this.engage(ctx, p); ctx.shout(this); }
      else if (this.notice <= 0) { this.notice = 0; this.state = 'search'; this.searchT = 4; }
    } else if (this.state === 'search') {
      if (sees && interested) { this.engage(ctx, p); ctx.shout(this); }
      else {
        const there = this.move(dt, this.lastSeen[0], this.lastSeen[1], 2.0);
        if (there || this.stuck > 1.2) { this.searchT -= dt; this.yaw += Math.sin(this.searchT * 2.2) * dt * 2.2; }
        else this.searchT -= dt * 0.25;
        if (this.searchT <= 0) { this.state = 'return'; this.pause = 0; this.notice = 0; }
      }
    } else if (this.state === 'stagger') {
      this.staggerT -= dt;
      if (this.staggerT <= 0) { this.state = 'combat'; this.cooldown = rand(0.3, 0.9); }
    } else if (this.state === 'combat') {
      if (sees) { this.unseen = 0; this.lastSeen = [p[0], p[2]]; } else this.unseen += dt;
      if (ctx.playerDead || (leash > LEASH && dist > GIVE_UP_DIST && this.sinceHit > GIVE_UP_AFTER)) { this.gaveUp = !ctx.playerDead; this.state = 'return'; this.attack = null; this.draw = 0; this.notice = 0; this.pause = 0; }
      else if (this.unseen > 3.5 && !this.attack) { this.state = 'search'; this.searchT = 6; this.draw = 0; }
      else this.fight(dt, ctx, dist, toPlayer, sees);
    }

    // Spread out rather than standing inside one another or the player.
    for (const o of ctx.enemies) {
      if (o === this || !o.alive) continue;
      const ox = this.pos[0] - o.pos[0], oz = this.pos[2] - o.pos[2], od = Math.hypot(ox, oz);
      if (od < 0.9 && od > 0.001) { this.pos[0] += (ox / od) * (0.9 - od) * 0.4; this.pos[2] += (oz / od) * (0.9 - od) * 0.4; }
    }
    if (dist < 0.75 && dist > 0.001) { this.pos[0] -= (dx / dist) * (0.75 - dist); this.pos[2] -= (dz / dist) * (0.75 - dist); }
    this.collision.resolve(this.pos, 0.3, 1.7, 0.5);
    this.pos[1] = damp(this.pos[1], this.collision.groundAt(this.pos[0], this.pos[2], this.pos[1] + 0.7), 18, dt);
    this.speed = damp(this.speed, this.moveSpeed, 10, dt);
  }

  fight(dt, ctx, dist, toPlayer, sees) {
    const def = this.def, p = ctx.player.pos;
    if (this.hitT > 0) return;
    if (this.hop > 0) { // quick backstep
      this.hop -= dt;
      this.move(dt, this.pos[0] - Math.sin(toPlayer) * 2, this.pos[2] - Math.cos(toPlayer) * 2, 6.5, toPlayer);
      return;
    }
    if (this.attack) {
      const a = this.attack, d = a.def;
      a.t += dt;
      // Aim follows the player early in the windup, then commits so a sidestep works.
      if (a.t < d.windup * 0.65) this.yaw = dampAngle(this.yaw, toPlayer, 7, dt);
      if (!a.announced) { a.announced = true; ctx.telegraph(this, d.unblockable); }
      if (a.t > d.windup * 0.8 && a.t < d.windup + d.active && dist > d.reach * 0.65) this.move(dt, this.pos[0] + Math.sin(this.yaw), this.pos[2] + Math.cos(this.yaw), d.lunge, this.yaw);
      if (!a.hit && a.t >= d.windup && a.t <= d.windup + d.active && ctx.inArc(this, this.yaw, d.reach, d.arc, p, 0.32)) { a.hit = true; ctx.strikePlayer(this, d.dmg, { unblockable: d.unblockable }); }
      if (this.attack === a && a.t >= attackLength(d)) {
        this.attack = null; this.chain--;
        if (this.chain > 0 && dist < def.range + 0.9) this.startAttack(this.pickAttack(def.attacks));
        else this.cooldown = rand(...def.cooldown);
      }
      return;
    }

    // Quick opponents sometimes step out of reach as the player swings.
    if (def.dodges && ctx.playerSwingStarted && dist < 2.8 && ctx.random() < def.dodges) { this.hop = 0.24; return; }

    if (def.ranged) { this.shootBehaviour(dt, ctx, dist, toPlayer, sees); return; }

    const ready = this.cooldown <= 0 && sees;
    const hasTurn = ready && ctx.requestTurn(this);
    this.strafeT -= dt;
    if (this.strafeT <= 0) { this.strafeT = rand(1.2, 3); if (Math.random() < 0.55) this.strafe *= -1; }

    if (def.minRange && dist < def.minRange && !hasTurn) this.move(dt, this.pos[0] - Math.sin(toPlayer) * 2, this.pos[2] - Math.cos(toPlayer) * 2, def.speed * 0.7, toPlayer);
    else if (hasTurn) {
      if (dist <= def.range + 0.1) { this.chain = 1 + Math.floor(Math.random() * def.chain); this.yaw = toPlayer; this.startAttack(this.pickAttack(def.attacks)); }
      else this.move(dt, p[0], p[2], def.speed, dist < 4 ? toPlayer : null);
    } else if (dist > 4.2 || !sees) {
      const t = sees ? [p[0], p[2]] : this.lastSeen;
      this.move(dt, t[0], t[1], def.speed);
    } else {
      // Waiting for an opening: circle at a cautious distance.
      const ring = Math.max(def.range + 0.9, 3.0), a = Math.atan2(this.pos[0] - p[0], this.pos[2] - p[2]) + this.strafe * 0.45;
      this.move(dt, p[0] + Math.sin(a) * ring, p[2] + Math.cos(a) * ring, 1.35, toPlayer);
    }
    if (!this.moveSpeed) this.yaw = dampAngle(this.yaw, toPlayer, 6, dt);
  }

  shootBehaviour(dt, ctx, dist, toPlayer, sees) {
    const def = this.def, p = ctx.player.pos;
    if (dist < 2.0 && this.cooldown <= 0) { this.draw = 0; this.chain = 1; this.yaw = toPlayer; this.startAttack(def.attacks[0].a); return; }
    // Start backing off when crowded and keep going until there is clear space, so he does not stop and start on the line.
    if (this.fleeing ? dist > def.minRange + 1.5 : dist < def.minRange && this.draw === 0 && this.cornered <= 0) this.fleeing = !this.fleeing;
    if (this.fleeing) {
      // Fall back toward open ground near home; if there is nowhere to go, stand and shoot for a while.
      const ax = this.pos[0] - Math.sin(toPlayer) * 3, az = this.pos[2] - Math.cos(toPlayer) * 3;
      if (this.stuck > 0.25 || this.detour > 0 || Math.hypot(ax - this.home[0], az - this.home[1]) >= 18) { this.fleeing = false; this.cornered = 2.5; this.stuck = 0; this.detour = 0; }
      else { this.move(dt, ax, az, def.speed * 0.85); return; }
    }
    if (!sees || dist > 19) { this.draw = 0; this.move(dt, this.lastSeen[0], this.lastSeen[1], def.speed * 0.7); return; }
    this.yaw = dampAngle(this.yaw, toPlayer, 7, dt);
    if (this.cooldown > 0) return;
    if (this.draw === 0) ctx.telegraph(this, false);
    this.draw += dt / def.drawTime;
    if (this.draw >= 1) {
      const lead = dist / 26, vx = ctx.player.vel[0] * lead * 0.5, vz = ctx.player.vel[1] * lead * 0.5;
      ctx.enemyShoot(this, [p[0] + vx + rand(-0.2, 0.2), p[1] + (ctx.player.crouching ? 0.7 : 1.15), p[2] + vz + rand(-0.2, 0.2)], def.arrowDamage);
      this.draw = 0; this.cooldown = rand(...def.cooldown);
    }
  }

  render(dt, ctx, visible) {
    this.rig.root.visible = visible;
    if (!visible) return;
    this.rig.root.position = [this.pos[0], this.pos[1], this.pos[2]];
    this.rig.root.rotation[1] = this.yaw;
    const moving = this.speed > 0.2;
    let combat = null;
    if (this.state === 'dead') combat = { kind: 'dead' };
    else if (this.state === 'stagger') combat = { kind: 'stagger' };
    else if (this.hitT > 0) combat = { kind: 'hit', t: this.hitT / 0.28 };
    else if (this.attack) combat = { kind: 'attack', style: this.attack.def.style, t: this.attack.t, def: this.attack.def };
    else if (this.draw > 0) combat = { kind: 'draw', amount: this.draw };
    else if (this.guardT > 0 || (this.state === 'combat' && this.def.shield)) combat = { kind: 'block', shield: !!this.def.shield };
    else if (this.engaged || this.state === 'alert') combat = { kind: 'ready', weapon: this.def.weapon };
    this.anim.update(dt, { state: moving ? 'move' : 'idle', speed: this.speed, vy: 0, backward: this.backward, combat });
    this.gear.pose(this.anim.pose, combat?.kind === 'block' || combat?.kind === 'attack');
  }
}
