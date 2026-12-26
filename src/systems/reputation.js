// Reputation: how the north regards Kael. Three values that change quietly through what he does and never announce
// themselves with pop-ups; the journal's Standing section and the way people treat him are where it shows.
//   honor     -100..100  honest dealing, helping people, dealing fairly with outlaws and the poor
//   fear        0..100   violence and threats. Fades by a point each day with no fresh bloodshed
//   influence   0..100   standing with the powerful: finished commissions, favours kept
import { clamp } from '../core/math.js';

export const TIMID = new Set(['wenna', 'ysolde', 'sunniva', 'mira']);

export class Reputation {
  constructor() { this.reset(); }
  reset() { this.honor = 0; this.fear = 0; this.influence = 0; this.day = 1; }

  add({ honor = 0, fear = 0, influence = 0 }) {
    this.honor = clamp(this.honor + honor, -100, 100);
    this.fear = clamp(this.fear + fear, 0, 100);
    this.influence = clamp(this.influence + influence, 0, 100);
  }

  /** Called every frame with the current day; fear cools off as time passes. */
  tickDay(day) { if (day > this.day) { this.fear = Math.max(0, this.fear - (day - this.day)); } this.day = day; }

  get shunned() { return this.honor <= -10; }
  get respected() { return this.honor >= 10; }
  get beloved() { return this.honor >= 25; }
  get dreaded() { return this.fear >= 25; }
  get connected() { return this.influence >= 8; }

  /** Merchants who are frightened of you will not trade unless they trust you. */
  refuses(shopId) { return TIMID.has(shopId) && this.dreaded && !this.respected; }
  discount() { return this.beloved ? 0.1 : this.respected ? 0.05 : 0; }
  /** Multiplier on what you pay. */
  buyMult() { return 1 - this.discount() + (this.shunned ? 0.15 : 0); }
  /** Multiplier on what you are paid. */
  sellMult() { return 1 + this.discount() - (this.shunned ? 0.1 : 0); }
  /** People who have heard of the blood on your hands notice you sooner. */
  get noticeMul() { return 1 + clamp((this.fear - 10) / 40, 0, 0.6); }

  title() {
    if (this.dreaded && this.honor < 10) return 'A man people step aside for';
    if (this.beloved) return 'A friend to the north road';
    if (this.respected) return 'Known as honest';
    if (this.shunned) return 'Not welcome at honest tables';
    if (this.connected) return 'Someone to be reckoned with';
    return 'A stranger on the road';
  }

  serialize() { return { honor: this.honor, fear: this.fear, influence: this.influence, day: this.day }; }
  restore(d) {
    this.reset();
    if (!d) return;
    const n = (v) => (Number.isFinite(v) ? v : 0);
    this.honor = clamp(n(d.honor), -100, 100); this.fear = clamp(n(d.fear), 0, 100); this.influence = clamp(n(d.influence), 0, 100); this.day = n(d.day) || 1;
  }
}
