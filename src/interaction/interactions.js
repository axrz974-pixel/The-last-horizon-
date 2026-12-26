// One place that decides what "E" would do right now.
import { wrapAngle } from '../core/math.js';

export class Interactions {
  constructor() { this.providers = []; this.current = null; }
  /** provider() returns [{ id, pos:[x,y,z], range, label, verb, run() }] */
  register(provider) { this.providers.push(provider); }
  update(player) {
    let best = null, bestScore = Infinity;
    for (const provider of this.providers) for (const it of provider()) {
      const dx = it.pos[0] - player.pos[0], dz = it.pos[2] - player.pos[2], d = Math.hypot(dx, dz);
      if (d > it.range || Math.abs(it.pos[1] - player.pos[1]) > 1.6) continue;
      const turn = Math.abs(wrapAngle(Math.atan2(dx, dz) - player.yaw));
      const score = d / it.range + turn * 0.28;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    this.current = best;
    return best;
  }
}
