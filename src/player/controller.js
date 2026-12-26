// Third-person character controller: camera-relative movement, acceleration, gravity, jumping,
// slopes, crouch, dodge roll, swimming and capsule collision.
import { clamp, damp, dampAngle, wrapAngle } from '../core/math.js';
import { BOUNDS } from '../world/terrain.js';

export const SPEED = { walk: 1.7, run: 4.2, sprint: 6.8, crouch: 1.5, swim: 2.1 };
const RADIUS = 0.32, HEIGHT = 1.75, CROUCH_HEIGHT = 1.15, STEP = 0.45, GRAVITY = 18, JUMP_V = 6.0, SWIM_Y = -1.18;

export class PlayerController {
  constructor(collision) {
    this.collision = collision;
    this.pos = [-18.4, 1.35, 5.0]; this.vel = [0, 0]; this.vy = 0; this.yaw = Math.PI / 2;
    this.grounded = true; this.coyote = 0; this.jumpBuffer = 0; this.crouching = false; this.walkMode = false;
    this.swimming = false; this.state = 'idle'; this.speed = 0; this.rollT = 0; this.rolling = false; this.rollDir = [0, 1];
    this.stamina = 100; this.exhausted = false; this.wellFed = 0; this.regenDelay = 0; this.interactTimer = 0;
    this.events = [];
  }

  spend(n) { this.stamina = Math.max(0, this.stamina - n); this.regenDelay = 0.7; if (this.stamina <= 0) this.exhausted = true; }

  /** input: { move:[right, forward], sprint, jump, dodge, crouchToggle, walkToggle } */
  update(dt, input, camYaw, ctrl = {}) {
    const c = this.collision;
    this.wellFed = Math.max(0, this.wellFed - dt);
    this.interactTimer = Math.max(0, this.interactTimer - dt);
    if (input.walkToggle) this.walkMode = !this.walkMode;
    if (input.crouchToggle && !this.swimming) {
      if (!this.crouching) this.crouching = true;
      else if (c.ceilingAt(this.pos[0], this.pos[2], this.pos[1] + 0.9) - this.pos[1] >= HEIGHT) this.crouching = false;
    }

    let [mx, mz] = input.move;
    const mag = Math.min(1, Math.hypot(mx, mz));
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    let wx = fx * mz - fz * mx, wz = fz * mz + fx * mx;
    const wl = Math.hypot(wx, wz);
    if (wl > 0.001) { wx /= wl; wz /= wl; }

    const sprinting = input.sprint && mag > 0.5 && !this.exhausted && !this.swimming;
    if (sprinting && this.crouching) this.crouching = false;
    let maxSpeed = this.swimming ? SPEED.swim : this.crouching ? SPEED.crouch : sprinting ? SPEED.sprint : this.walkMode ? SPEED.walk : SPEED.run;
    if (this.interactTimer > 0) maxSpeed = 0;
    maxSpeed *= mag;
    if (ctrl.maxSpeed !== undefined) maxSpeed = Math.min(maxSpeed, ctrl.maxSpeed);

    // Dodge roll
    if (input.dodge && !ctrl.noDodge && !this.rolling && this.grounded && !this.swimming && this.stamina >= 12) {
      this.rolling = true; this.rollT = 0; this.crouching = false;
      this.rollDir = wl > 0.001 ? [wx, wz] : [Math.sin(this.yaw), Math.cos(this.yaw)];
      this.yaw = Math.atan2(this.rollDir[0], this.rollDir[1]);
      this.spend(20);
      this.events.push('dodge');
    }

    if (this.rolling) {
      this.rollT += dt / 0.62;
      const v = 7.0 * (1 - this.rollT * this.rollT * 0.65);
      this.vel = [this.rollDir[0] * v, this.rollDir[1] * v];
      if (this.rollT >= 1) this.rolling = false;
    } else {
      const accel = this.swimming ? 4 : !this.grounded ? 2.2 : mag > 0.05 ? 9 : 12;
      this.vel[0] = damp(this.vel[0], wx * maxSpeed, accel, dt);
      this.vel[1] = damp(this.vel[1], wz * maxSpeed, accel, dt);
      if (ctrl.push) { this.vel[0] = Math.sin(this.yaw) * ctrl.push; this.vel[1] = Math.cos(this.yaw) * ctrl.push; }
      if (ctrl.faceYaw !== undefined && ctrl.faceYaw !== null) this.yaw = dampAngle(this.yaw, ctrl.faceYaw, 18, dt);
      else if (mag > 0.05 && this.interactTimer <= 0) this.yaw = dampAngle(this.yaw, Math.atan2(wx, wz), this.swimming ? 4 : 13, dt);
    }

    // Stamina
    const moving = Math.hypot(this.vel[0], this.vel[1]) > 0.5;
    if (sprinting && moving && this.grounded) this.spend(12 * dt);
    this.regenDelay -= dt;
    if (this.regenDelay <= 0 && !(this.swimming && moving)) this.stamina = Math.min(100, this.stamina + (this.wellFed > 0 ? 34 : 18) * dt);
    if (this.exhausted && this.stamina > 25) this.exhausted = false;

    // Jump with coyote time and input buffering
    this.jumpBuffer = input.jump && !ctrl.noJump ? 0.12 : this.jumpBuffer - dt;
    this.coyote = this.grounded ? 0.12 : this.coyote - dt;
    if (this.jumpBuffer > 0 && this.coyote > 0 && !this.rolling && !this.swimming && this.stamina > 5) {
      this.vy = JUMP_V; this.grounded = false; this.coyote = 0; this.jumpBuffer = 0; this.crouching = false;
      this.spend(8);
      this.events.push('jump');
    }

    // Horizontal motion in small substeps so fast moves can't tunnel through thin walls.
    const height = this.crouching || this.rolling ? CROUCH_HEIGHT : HEIGHT;
    const before = [this.pos[0], this.pos[2]];
    const steps = Math.max(1, Math.ceil((Math.hypot(this.vel[0], this.vel[1]) * dt) / 0.12));
    for (let i = 0; i < steps; i++) {
      const px = this.pos[0], pz = this.pos[2], h0 = c.height(px, pz);
      this.pos[0] += (this.vel[0] * dt) / steps;
      this.pos[2] += (this.vel[1] * dt) / steps;
      c.resolve(this.pos, RADIUS, height, this.grounded ? STEP : 0.2);
      // Terrain steeper than ~50 degrees cannot be walked up.
      const h1 = c.height(this.pos[0], this.pos[2]), run = Math.hypot(this.pos[0] - px, this.pos[2] - pz);
      if (h1 > this.pos[1] + 0.02 && h1 - h0 > run * 1.2 + 0.004) { this.pos[0] = px; this.pos[2] = pz; }
    }
    this.pos[0] = clamp(this.pos[0], BOUNDS.x0, BOUNDS.x1);
    this.pos[2] = clamp(this.pos[2], BOUNDS.z0, BOUNDS.z1);

    // Vertical
    const ground = c.groundAt(this.pos[0], this.pos[2], this.pos[1] + (this.grounded ? STEP : 0.25));
    const wasSwimming = this.swimming;
    if (this.swimming) {
      if (ground > SWIM_Y + 0.12) { this.swimming = false; this.grounded = true; this.pos[1] = ground; }
      else { this.pos[1] = damp(this.pos[1], SWIM_Y + Math.sin(performance.now() / 420) * 0.04, 6, dt); this.vy = 0; this.grounded = false; }
    } else if (this.grounded && this.pos[1] - ground < STEP && this.vy <= 0) {
      this.pos[1] = ground > this.pos[1] ? damp(this.pos[1], ground, 25, dt) : ground; // stick to slopes and steps
      this.vy = 0;
    } else {
      this.grounded = false;
      this.vy -= GRAVITY * dt;
      this.pos[1] += this.vy * dt;
      if (this.vy > 0) {
        const ceil = c.ceilingAt(this.pos[0], this.pos[2], this.pos[1] + height - 0.3);
        if (this.pos[1] + height > ceil) { this.pos[1] = ceil - height; this.vy = 0; }
      }
      if (this.pos[1] <= ground && this.vy <= 0) { if (this.vy < -4) this.events.push('land'); this.pos[1] = ground; this.vy = 0; this.grounded = true; }
    }
    if (!this.swimming && this.pos[1] < SWIM_Y + 0.1 && c.groundAt(this.pos[0], this.pos[2], this.pos[1] + 0.2) < SWIM_Y) {
      this.swimming = true; this.crouching = false; this.rolling = false; this.vy = 0; this.grounded = false;
      if (!wasSwimming) this.events.push('splash');
    }

    this.speed = Math.hypot(this.pos[0] - before[0], this.pos[2] - before[1]) / Math.max(dt, 1e-4);
    this.state = this.swimming ? 'swim' : this.rolling ? 'dodge' : !this.grounded ? (this.vy > 0 ? 'jump' : 'fall') : this.interactTimer > 0 ? 'interact'
      : this.crouching ? 'crouch' : this.speed > 0.2 ? 'move' : 'idle';
  }

  faceToward(x, z) { this.yaw += wrapAngle(Math.atan2(x - this.pos[0], z - this.pos[2]) - this.yaw); }
}
