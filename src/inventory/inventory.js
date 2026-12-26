// Stacked inventory with a carry-weight limit, plus currency.
import { ITEMS, CAPACITY } from '../data/items.js';

export class Inventory {
  constructor(silver = 8) { this.stacks = new Map(); this.silver = silver; }
  count(id) { return this.stacks.get(id) || 0; }
  get weight() { let w = 0; for (const [id, n] of this.stacks) w += ITEMS[id].weight * n; return Math.round(w * 10) / 10; }
  canCarry(id, n = 1) { return ITEMS[id].type === 'Quest items' || this.weight + ITEMS[id].weight * n <= CAPACITY; }
  add(id, n = 1) { if (!this.canCarry(id, n)) return false; this.stacks.set(id, this.count(id) + n); return true; }
  remove(id, n = 1) {
    if (this.count(id) < n) return false;
    const left = this.count(id) - n;
    if (left) this.stacks.set(id, left); else this.stacks.delete(id);
    return true;
  }
}
