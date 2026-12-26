// Combat rules: the player's weapons and defence, hit detection, arrows, and the enemy group.
import { ITEMS } from '../data/items.js';
import { WEAPONS, WEAPON_ORDER, ARCHETYPES, SPAWNS } from '../data/weapons.js';
import { LOOKS } from '../data/appearances.js';
import { buildCharacter } from '../characters/rig.js';
import { Animator } from '../characters/animator.js';
import { Enemy, attackLength } from '../ai/enemy.js';
import { Node } from '../engine/scene.js';
import { Gear, weaponMeshes } from './models.js';
import { clamp, damp, dampAngle, wrapAngle, dist2d } from '../core/math.js';

const PERFECT_WINDOW = 0.25;

export class CombatSystem {
  /** hooks: sound(name, loudness), toast(title, sub), loot(enemy), killed(enemy), playerDied(), hurt() */
  constructor(renderer, root, collision, playerRig, hooks) {
    this.root = root; this.collision = collision; this.hooks = hooks; this.random = Math.random;
    this.meshes = weaponMeshes(renderer);
    this.playerGear = new Gear(this.meshes, playerRig);
    this.enemies = SPAWNS.map((s, i) => {
      const rig = buildCharacter(renderer, LOOKS[ARCHETYPES[s.type].look]);
      root.add(rig.root);
      return new Enemy(s, rig, new Animator(rig, 2.1 + i), new Gear(this.meshes, rig), collision);
    });
    this.arrows = []; this.effects = [];
    this.reset();
  }

  reset() {
    this.health = 100; this.dead = false; this.armor = null; this.weapon = null; this.shield = false; this.hadShield = false; this.drawn = false;
    this.attack = null; this.combo = 0; this.comboT = 0; this.buffer = null; this.bufferT = 0;
    this.blocking = false; this.blockAge = 0; this.hurtT = 0; this.staggerT = 0; this.bow = 0; this.bowHeld = false;
    this.lock = null; this.sinceHurt = 99; this.explainedBlock = false; this.time = 0; this.swingStarted = false; this.noArrowsT = 0;
    for (const a of this.arrows) this.root.remove(a.node);
    this.arrows = []; this.effects = [];
    for (const e of this.enemies) e.reset();
    this.refreshGear();
  }

  refreshGear() { this.playerGear.set(this.weapon, this.shield && (!this.weapon || WEAPONS[this.weapon].shield), this.drawn); }
  get usingShield() { return this.shield && this.drawn && (!this.weapon || WEAPONS[this.weapon].shield); }
  get inCombat() { return this.enemies.some((e) => e.engaged && e.alive); }
  get threatened() { return this.enemies.some((e) => e.alive && (e.engaged || e.state === 'alert' || e.state === 'search')); }

  /** Wake or put away a story group (spawn.group). Waking restores full health at the post; the fallen stay fallen. */
  setGroup(group, ids) {
    for (const e of this.enemies.filter((x) => x.spawn.group === group)) {
      if (e.state === 'dead') continue;
      const on = ids.includes(e.id);
      if (on && e.dormant) { e.reset(); e.dormant = false; }
      else if (!on && !e.dormant) { e.dormant = true; e.state = 'patrol'; e.attack = null; e.rig.root.visible = false; }
    }
    if (this.lock && !this.lock.alive) this.lock = null;
  }

  /** Send a woken story group back to its posts, calm and at full health (the soldiers lose Kael's trail). */
  resetGroup(group) {
    for (const e of this.enemies.filter((x) => x.spawn.group === group && !x.dormant && x.state !== 'dead')) { e.reset(); e.dormant = false; }
    this.lock = null;
  }

  /** Keep equipment consistent with what is actually in the satchel. */
  syncInventory(inv) {
    let changed = false;
    if (this.weapon && !inv.count(this.weapon)) { this.weapon = null; changed = true; }
    if (this.shield && !inv.count('shield')) { this.shield = false; changed = true; }
    if (this.armor && !inv.count(this.armor)) this.armor = null;
    // A shield goes on the arm when first received; after that the player's choice is kept.
    const owns = inv.count('shield') > 0;
    if (owns && !this.hadShield) { this.shield = true; changed = true; }
    this.hadShield = owns;
    if (!this.weapon) { const first = WEAPON_ORDER.find((w) => inv.count(w)); if (first) { this.weapon = first; changed = true; } if (!first && this.drawn) { this.drawn = false; changed = true; } }
    if (changed) { this.attack = null; this.bow = 0; this.refreshGear(); }
  }

  equip(id, inv) {
    if (this.attack) return false;
    if (id === 'shield') { if (!inv.count('shield')) return false; this.shield = !this.shield; }
    else { if (!inv.count(id)) return false; this.weapon = id; this.drawn = true; }
    this.bow = 0; this.refreshGear(); this.hooks.sound('draw');
    return true;
  }

  /** Wear or take off body armour. */
  wear(id, inv) { if (!ITEMS[id]?.armor || !inv.count(id)) return false; this.armor = this.armor === id ? null : id; this.hooks.sound('draw'); return true; }

  holster() { if (!this.weapon || this.attack) return; this.drawn = !this.drawn; this.bow = 0; this.lock = this.drawn ? this.lock : null; this.refreshGear(); this.hooks.sound('draw'); }

  cycle(inv) {
    const owned = WEAPON_ORDER.filter((w) => inv.count(w));
    if (!owned.length) return;
    if (!this.drawn) { this.holster(); return; }
    const i = owned.indexOf(this.weapon);
    if (i === owned.length - 1) this.holster(); else this.equip(owned[i + 1], inv);
  }

  toggleLock(player, camYaw) {
    if (this.lock) { this.lock = null; return; }
    let best = null, score = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = dist2d(e.pos[0], e.pos[2], player.pos[0], player.pos[2]), a = Math.abs(wrapAngle(Math.atan2(e.pos[0] - player.pos[0], e.pos[2] - player.pos[2]) - camYaw));
      if (d > 18 || a > 1.3 || !this.clearLine([player.pos[0], player.pos[1] + 1.5, player.pos[2]], [e.pos[0], e.pos[1] + 1.3, e.pos[2]])) continue;
      if (a * 6 + d * 0.4 < score) { score = a * 6 + d * 0.4; best = e; }
    }
    this.lock = best;
    if (!best) this.hooks.toast('No target in sight');
  }

  clearLine(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d) || 1;
    return this.collision.raycast(a, d.map((v) => v / len), len, 0) >= len - 0.3;
  }

  inArc(from, yaw, reach, arc, targetPos, targetRadius) {
    const dx = targetPos[0] - from.pos[0], dz = targetPos[2] - from.pos[2], d = Math.hypot(dx, dz);
    if (d > reach + targetRadius || Math.abs(targetPos[1] - from.pos[1]) > 1.4) return false;
    if (d > 0.5 && Math.abs(wrapAngle(Math.atan2(dx, dz) - yaw)) > arc / 2 + Math.atan2(targetRadius, d)) return false;
    return this.clearLine([from.pos[0], from.pos[1] + 1.2, from.pos[2]], [targetPos[0], targetPos[1] + 1.2, targetPos[2]]);
  }

  /** Best enemy to turn toward when swinging without a lock (helps touch and keyboard players). */
  softTarget(player, preferYaw, range = 3.8) {
    let best = null, score = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = dist2d(e.pos[0], e.pos[2], player.pos[0], player.pos[2]), a = Math.abs(wrapAngle(Math.atan2(e.pos[0] - player.pos[0], e.pos[2] - player.pos[2]) - preferYaw));
      if (d < range && a < 1.9 && d + a * 1.4 < score) { score = d + a * 1.4; best = e; }
    }
    return best;
  }

  startAttack(def, player, input, camYaw) {
    if (player.stamina < 3) return false;
    player.spend(def.stamina);
    const [mx, mz] = input.move;
    const prefer = Math.hypot(mx, mz) > 0.3 ? camYaw + Math.atan2(-mx, mz) : camYaw;
    const t = this.lock || this.softTarget(player, prefer);
    this.attack = { def, t: 0, hit: new Set(), yaw: t ? Math.atan2(t.pos[0] - player.pos[0], t.pos[2] - player.pos[2]) : prefer, whooshed: false };
    this.blocking = false; player.crouching = false; this.swingStarted = true;
    return true;
  }

  /** Reads input and decides what the player is doing. Runs before movement. */
  control(dt, input, player, camera, inv) {
    this.swingStarted = false;
    this.syncInventory(inv);
    const c = { maxSpeed: Infinity, faceYaw: null, noJump: false, noDodge: false, push: 0 };
    if (this.dead) { c.maxSpeed = 0; c.noJump = c.noDodge = true; return c; }
    for (let i = 0; i < 4; i++) if (input.keys.has('Digit' + (i + 1))) this.equip(WEAPON_ORDER[i], inv);
    if (input.keys.has('Digit5') && this.equip('shield', inv)) this.hooks.toast(this.shield ? 'Shield ready' : 'Shield put away');
    if (input.holster) this.holster();
    if (input.cycleWeapon) this.cycle(inv);
    if (input.lockOn) this.toggleLock(player, camera.yaw);

    const free = !player.swimming && !player.rolling && player.grounded && this.staggerT <= 0 && player.interactTimer <= 0;
    if (player.swimming && this.drawn) { this.drawn = false; this.refreshGear(); }
    if (player.rolling || player.swimming) { this.attack = null; this.bow = 0; this.bowHeld = false; }

    if (input.attack || input.heavy) {
      if (!this.weapon) this.hooks.toast('You have no weapon', 'Corporal Wace, the harbour watch, may have work for you.');
      else if (!this.drawn && !player.swimming) { this.drawn = true; this.refreshGear(); this.hooks.sound('draw'); }
      else if (!WEAPONS[this.weapon].ranged) { this.buffer = input.heavy ? 'heavy' : 'light'; this.bufferT = 0.35; }
      else if (free) {
        if (inv.count('arrows') > 0) this.bowHeld = true;
        else this.hooks.toast('Out of arrows', 'Oskar sells them at the forge.');
      }
    }
    this.bufferT -= dt; this.comboT -= dt; this.noArrowsT -= dt;
    if (this.bufferT <= 0) this.buffer = null;
    if (this.comboT <= 0 && !this.attack) this.combo = 0;

    const w = this.weapon && WEAPONS[this.weapon];
    if (w && !w.ranged && this.buffer && this.drawn && free) {
      const a = this.attack;
      // A follow-up can cancel the tail of the previous swing.
      if (!a || a.t > a.def.windup + a.def.active + a.def.recover * 0.45) {
        const def = this.buffer === 'heavy' ? w.heavy : w.combo[this.combo % w.combo.length];
        if (this.startAttack(def, player, input, camera.yaw)) { this.combo = def.heavy ? 0 : this.combo + 1; this.buffer = null; }
      }
    }

    // Bow: hold to draw, release to loose.
    if (w?.ranged && this.drawn && this.bowHeld && free) {
      if (this.bow === 0) { player.spend(w.stamina); this.hooks.sound('creak'); }
      this.bow = Math.min(1, this.bow + dt / w.drawTime);
      player.crouching = false;
      const released = !input.attackHeld;
      if (input.block) { this.bow = 0; this.bowHeld = false; }
      else if (released) {
        if (this.bow >= w.minDraw && inv.remove('arrows', 1)) this.playerShoot(player, camera, w);
        this.bow = 0; this.bowHeld = false;
      }
    } else if (!this.bowHeld || !w?.ranged) this.bow = 0;

    const wantBlock = input.block && this.drawn && free && !this.attack && this.bow === 0 && (this.usingShield || (w && !w.ranged));
    if (wantBlock && !this.blocking) this.blockAge = 0;
    this.blocking = !!wantBlock;
    if (this.blocking) this.blockAge += dt;

    if (this.lock && (!this.lock.alive || dist2d(this.lock.pos[0], this.lock.pos[2], player.pos[0], player.pos[2]) > 24)) {
      this.lock = this.lock.alive ? null : this.softTarget(player, camera.yaw, 12);
    }
    const lockYaw = this.lock ? Math.atan2(this.lock.pos[0] - player.pos[0], this.lock.pos[2] - player.pos[2]) : null;
    if (lockYaw !== null) {
      camera.yaw = dampAngle(camera.yaw, lockYaw, 5, dt);
      camera.pitch = damp(camera.pitch, 0.24, 2, dt);
      if (this.drawn && !input.sprint) c.faceYaw = lockYaw;
    }

    if (this.attack) {
      const a = this.attack, d = a.def;
      c.maxSpeed = 0.5; c.noJump = true; c.faceYaw = a.yaw;
      c.noDodge = a.t > d.windup * 0.7 && a.t < d.windup + d.active;
      if (a.t > d.windup * 0.55 && a.t < d.windup + d.active) {
        const near = this.softTarget(player, a.yaw, 1.25);
        if (!near) c.push = d.lunge;
      }
    }
    if (this.blocking) { c.maxSpeed = 1.7; c.noJump = true; c.faceYaw = lockYaw ?? camera.yaw; }
    if (this.bow > 0) { c.maxSpeed = 1.5; c.noJump = true; c.faceYaw = camera.yaw; }
    if (this.staggerT > 0) { c.maxSpeed = 0.3; c.noJump = c.noDodge = true; }
    else if (this.hurtT > 0) c.maxSpeed = Math.min(c.maxSpeed, 1.4);
    return c;
  }

  /** Advances swings, enemies and arrows. Runs after movement. */
  update(dt, player, ctxBase) {
    this.time += dt; this.sinceHurt += dt;
    this.hurtT = Math.max(0, this.hurtT - dt); this.staggerT = Math.max(0, this.staggerT - dt);
    const ctx = this.context(player, ctxBase);
    this.lastCtx = ctx;

    const a = this.attack;
    if (a) {
      a.t += dt;
      if (!a.whooshed && a.t >= a.def.windup * 0.85) { a.whooshed = true; this.hooks.sound(a.def.heavy ? 'heavyswing' : 'swing'); }
      if (a.t >= a.def.windup && a.t <= a.def.windup + a.def.active) {
        for (const e of this.enemies) {
          if (!e.alive || a.hit.has(e) || !this.inArc(player, player.yaw, a.def.reach, a.def.arc, e.pos, e.radius)) continue;
          a.hit.add(e);
          this.resolveHit(e, e.receive(a.def.dmg, { heavy: a.def.heavy }, ctx), ctx);
        }
      }
      if (a.t >= attackLength(a.def)) { this.attack = null; this.comboT = 0.55; }
    }

    for (const e of this.enemies) {
      if (e.dormant) { e.rig.root.visible = false; continue; }
      const d = dist2d(e.pos[0], e.pos[2], player.pos[0], player.pos[2]);
      if (d < 70 || e.engaged) e.update(dt, ctx);
      e.render(dt, ctx, d < 55);
    }
    this.updateArrows(dt, player, ctx);

    if (!this.dead && !this.threatened && this.sinceHurt > 7 && this.health < 100) this.health = Math.min(100, this.health + 2.5 * dt);
    for (const f of this.effects) { f.life += dt; for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * dt; f.v[1] -= f.g * dt; }
    this.effects = this.effects.filter((f) => f.life < f.max);
  }

  context(player, base) {
    return {
      ...base, player, enemies: this.enemies, playerDead: this.dead, time: this.time, playerSwingStarted: this.swingStarted, random: () => this.random(),
      clearLine: (a, b) => this.clearLine(a, b),
      inArc: (from, yaw, reach, arc, pos, radius) => this.inArc(from, yaw, reach, arc, pos, radius),
      // At most two melee fighters press the attack at once; the rest circle.
      requestTurn: (e) => this.enemies.filter((o) => o !== e && o.alive && !o.def.ranged && (o.attack || o.turnT > this.time)).length < 2 && ((e.turnT = this.time + 0.5), true),
      shout: (e) => { this.hooks.sound('shout', clamp(1 - dist2d(e.pos[0], e.pos[2], player.pos[0], player.pos[2]) / 30, 0, 1)); for (const o of this.enemies) if (o !== e && o.alive && dist2d(o.pos[0], o.pos[2], e.pos[0], e.pos[2]) < 11) o.engage(ctx(), player.pos); },
      telegraph: (e, unblockable) => this.hooks.sound(unblockable ? 'warn' : 'ready'),
      strikePlayer: (e, dmg, o) => this.damagePlayer(dmg, e, o, player),
      enemyShoot: (e, target, dmg) => this.shoot([e.pos[0] + Math.sin(e.yaw) * 0.5, e.pos[1] + 1.45, e.pos[2] + Math.cos(e.yaw) * 0.5], target, 25, dmg, 'enemy', e),
    };
    function ctx() { return { player }; }
  }

  /** A companion's blow. */
  allyStrike(e, dmg) { const ctx = this.lastCtx; if (!ctx || !e.alive) return; this.resolveHit(e, e.receive(dmg, { heavy: false }, ctx), ctx); }

  resolveHit(e, result, ctx) {
    const at = [e.pos[0], e.pos[1] + 1.2, e.pos[2]];
    if (result === 'blocked') {
      this.hooks.sound('clang'); this.burst(at, [1, 0.85, 0.4], 8);
      // Without a word, a raised shield looks like hits that do nothing.
      if (e.def.blocks === 'shield' && !this.explainedBlock) { this.explainedBlock = true; this.hooks.toast('Blocked by his shield', 'A heavy attack breaks his guard.'); }
      return;
    }
    if (result === 'none') return;
    this.hooks.sound(result === 'guardbreak' ? 'clang' : 'hit');
    this.burst(at, result === 'guardbreak' ? [1, 0.85, 0.4] : [0.75, 0.12, 0.08], 10);
    if (result !== 'killed') ctx.shout(e);
    else { this.hooks.sound('fall'); if (this.lock === e) this.lock = null; this.hooks.loot(e); this.hooks.killed(e); }
  }

  damagePlayer(amount, from, o, player) {
    if (this.dead) return 'none';
    if (this.armor) amount *= 1 - ITEMS[this.armor].armor;
    if (player.rolling && player.rollT > 0.03 && player.rollT < 0.72) return 'evaded';
    const facing = Math.abs(wrapAngle(Math.atan2(from.pos[0] - player.pos[0], from.pos[2] - player.pos[2]) - player.yaw)) < 1.5;
    const at = [player.pos[0] + Math.sin(player.yaw) * 0.5, player.pos[1] + 1.2, player.pos[2] + Math.cos(player.yaw) * 0.5];
    if (this.blocking && facing && !o.unblockable && (!o.arrow || this.usingShield)) {
      if (!o.arrow && this.blockAge <= PERFECT_WINDOW) {
        from.stagger?.(1.35); this.hooks.sound('perfect'); this.burst(at, [1, 0.95, 0.7], 16);
        return 'perfect';
      }
      const cost = amount * (this.usingShield ? 0.85 : 1.5);
      this.hooks.sound('clang'); this.burst(at, [1, 0.8, 0.35], 7);
      if (player.stamina >= cost) {
        player.spend(cost);
        if (!this.usingShield) this.hurt(amount * 0.22, player, 0.12);
        return 'blocked';
      }
      player.spend(player.stamina); this.staggerT = 0.9; this.blocking = false;
      this.hurt(amount * 0.5, player, 0.4);
      return 'broken';
    }
    this.hurt(amount, player, 0.35);
    this.attack = null; this.bow = 0; this.bowHeld = false; this.blocking = false;
    this.burst(at, [0.75, 0.12, 0.08], 9);
    this.hooks.sound('hit');
    return 'hit';
  }

  hurt(amount, player, stun) {
    this.health = Math.max(0, this.health - amount); this.sinceHurt = 0; this.hurtT = stun;
    this.hooks.hurt();
    if (this.health <= 0 && !this.dead) { this.dead = true; this.attack = null; this.blocking = false; this.lock = null; this.bow = 0; this.hooks.playerDied(); }
  }

  playerShoot(player, camera, w) {
    const from = [player.pos[0] + Math.sin(player.yaw) * 0.45, player.pos[1] + 1.45, player.pos[2] + Math.cos(player.yaw) * 0.45];
    const speed = 18 + this.bow * 20;
    // Aim where the middle of the screen points, with help toward a locked or nearly-centred enemy.
    const dir = [camera.target[0] - camera.eye[0], camera.target[1] - camera.eye[1], camera.target[2] - camera.eye[2]];
    const len = Math.hypot(...dir) || 1;
    for (let i = 0; i < 3; i++) dir[i] /= len;
    let aim = this.lock;
    if (!aim) {
      let best = 0.09;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const to = [e.pos[0] - camera.eye[0], e.pos[1] + 1.15 - camera.eye[1], e.pos[2] - camera.eye[2]], d = Math.hypot(...to);
        const angle = Math.acos(clamp((to[0] * dir[0] + to[1] * dir[1] + to[2] * dir[2]) / d, -1, 1));
        if (angle < best && this.clearLine(from, [e.pos[0], e.pos[1] + 1.15, e.pos[2]])) { best = angle; aim = e; }
      }
    }
    let target;
    if (aim) target = [aim.pos[0], aim.pos[1] + 1.15, aim.pos[2]];
    else {
      const reach = this.collision.raycast(camera.eye, dir, 45, 0);
      target = camera.eye.map((v, i) => v + dir[i] * reach);
    }
    this.shoot(from, target, speed, w.minDmg + (w.maxDmg - w.minDmg) * this.bow, 'player', null);
  }

  shoot(from, target, speed, dmg, owner, source) {
    const d = [target[0] - from[0], target[1] - from[1], target[2] - from[2]], len = Math.hypot(...d) || 1, t = len / speed;
    const vel = d.map((v) => (v / len) * speed);
    vel[1] += 4.5 * t; // lift to cancel gravity over the flight
    const node = this.root.add(new Node(this.meshes.arrow));
    node.castShadow = false;
    const arrow = { pos: [...from], vel, dmg, owner, source, node, life: 0, stuck: false, heavy: owner === 'player' && speed > 34 };
    this.orient(arrow);
    this.arrows.push(arrow);
    this.hooks.sound('twang', owner === 'player' ? 1 : 0.6);
  }

  orient(a) {
    const v = a.vel, s = Math.hypot(...v) || 1;
    a.node.position = [...a.pos];
    a.node.rotation = [-Math.asin(clamp(v[1] / s, -1, 1)), Math.atan2(v[0], v[2]), 0];
  }

  updateArrows(dt, player, ctx) {
    for (const a of this.arrows) {
      a.life += dt;
      if (a.stuck) continue;
      const steps = Math.max(1, Math.ceil((Math.hypot(...a.vel) * dt) / 0.3));
      for (let s = 0; s < steps && !a.stuck && !a.gone; s++) {
        const h = dt / steps;
        a.vel[1] -= 9 * h;
        const move = a.vel.map((v) => v * h), len = Math.hypot(...move), dir = move.map((v) => v / (len || 1));
        const free = this.collision.raycast(a.pos, dir, len, 0);
        const next = a.pos.map((v, i) => v + dir[i] * Math.min(len, free));
        const targets = a.owner === 'player' ? this.enemies.filter((e) => e.alive) : this.dead ? [] : [player];
        for (const t of targets) {
          const mid = [(a.pos[0] + next[0]) / 2, (a.pos[1] + next[1]) / 2, (a.pos[2] + next[2]) / 2];
          const top = t.pos[1] + (t === player && (player.crouching || player.rolling) ? 1.15 : 1.8);
          if (Math.hypot(mid[0] - t.pos[0], mid[2] - t.pos[2]) > 0.45 || mid[1] < t.pos[1] + 0.1 || mid[1] > top) continue;
          if (a.owner === 'player') this.resolveHit(t, t.receive(a.dmg, { arrow: true, heavy: a.heavy }, ctx), ctx);
          else if (this.damagePlayer(a.dmg, { pos: [a.pos[0] - a.vel[0], t.pos[1], a.pos[2] - a.vel[2]] }, { arrow: true }, player) === 'evaded') continue;
          a.gone = true;
          break;
        }
        a.pos = next;
        if (!a.gone && (free < len - 0.001 || a.pos[1] < Math.max(this.collision.height(a.pos[0], a.pos[2]), 0) + 0.02)) a.stuck = true;
      }
      if (!a.stuck) this.orient(a); else a.node.position = [...a.pos];
    }
    const keep = this.arrows.filter((a) => !a.gone && a.life < (a.stuck ? 14 : 6));
    while (keep.length > 14) keep.shift();
    for (const a of this.arrows) if (!keep.includes(a)) this.root.remove(a.node);
    this.arrows = keep;
  }

  burst(at, color, n) {
    for (let i = 0; i < n; i++) this.effects.push({ p: [...at], v: [(Math.random() - 0.5) * 3, Math.random() * 2.2, (Math.random() - 0.5) * 3], g: 7, life: 0, max: 0.25 + Math.random() * 0.25, color });
  }

  /** Particles: impact sparks, and a glint that warns of each incoming attack (white: block it; red: dodge). */
  particles() {
    const out = this.effects.map((f) => [f.p[0], f.p[1], f.p[2], 0.07, ...f.color, 1 - f.life / f.max]);
    for (const e of this.enemies) {
      const a = e.attack;
      const winding = a ? a.t < a.def.windup : e.draw > 0.35;
      if (!winding || !e.alive) continue;
      const red = a?.def.unblockable, pulse = 0.75 + Math.sin(this.time * 18) * 0.25;
      out.push([e.pos[0], e.pos[1] + 2.15, e.pos[2], (red ? 0.5 : 0.32) * pulse, 1, red ? 0.12 : 0.95, red ? 0.05 : 0.75, 0.95]);
    }
    return out;
  }

  /** What the player's animator should show on top of locomotion. */
  playerPose() {
    if (this.dead) return { kind: 'dead' };
    if (this.staggerT > 0) return { kind: 'stagger' };
    if (this.attack) return { kind: 'attack', style: this.attack.def.style, t: this.attack.t, def: this.attack.def };
    if (this.hurtT > 0.15) return { kind: 'hit', t: this.hurtT / 0.35 };
    if (this.bow > 0) return { kind: 'draw', amount: this.bow };
    if (this.blocking) return { kind: 'block', shield: this.usingShield };
    if (this.drawn) return { kind: 'ready', weapon: this.weapon };
    return null;
  }

  serialize() {
    return { health: this.health, armor: this.armor, weapon: this.weapon, shield: this.shield, hadShield: this.hadShield, drawn: this.drawn, dead: this.enemies.filter((e) => e.state === 'dead').map((e) => ({ id: e.id, pos: e.pos, yaw: e.yaw })) };
  }
  /** `keep(enemy)` can veto a saved corpse (older saves recorded sleeping story soldiers as dead). */
  restore(d, keep = () => true) {
    this.reset();
    this.health = clamp(d.health, 1, 100); this.armor = ITEMS[d.armor]?.armor ? d.armor : null; this.weapon = WEAPONS[d.weapon] ? d.weapon : null; this.shield = !!d.shield; this.hadShield = !!d.hadShield; this.drawn = !!d.drawn && !!this.weapon;
    for (const s of d.dead) { const e = this.enemies.find((x) => x.id === s.id); if (e && keep(e)) { e.dormant = false; e.die(); e.deadT = 10; e.pos = [...s.pos]; e.yaw = s.yaw; e.anim.pose.bodyRx = e.anim.prevBody = -Math.PI / 2; } }
    this.refreshGear();
  }
}
