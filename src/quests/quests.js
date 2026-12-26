// Generic quest runner driven by data/quests.js and a shared set of story flags.
import { QUESTS } from '../data/quests.js';

export class QuestLog {
  constructor(onEvent) { this.defs = QUESTS; this.flags = new Set(); this.active = new Map(); this.done = []; this.tracked = null; this.onEvent = onEvent; this.started = new Map(); this.finished = {}; this.counts = {}; this.clock = () => 0; }
  /** Hours since the world began; repeatable jobs use it for time limits and cooldowns. */
  ready(id) { const q = QUESTS[id]; return !this.active.has(id) && !(!q.repeatable && this.done.includes(id)) && (!q.cooldown || this.clock() - (this.finished[id] ?? -1e9) >= q.cooldown); }
  start(id) {
    if (!this.ready(id)) return;
    if (QUESTS[id].repeatable) for (const st of QUESTS[id].steps) for (const o of st.objectives) this.flags.delete(o.flag);
    this.active.set(id, 0); this.started.set(id, this.clock()); this.tracked = id; this.onEvent('start', QUESTS[id]);
    this.evaluate(null); // some objectives may already have been met
  }
  set(flag) { if (this.flags.has(flag)) return; this.flags.add(flag); this.evaluate(flag); }
  has(flag) { return this.flags.has(flag); }
  stepIs(id, i) { return this.active.get(id) === i; }
  evaluate(flag) {
    for (const [id, index] of this.active) {
      const q = QUESTS[id];
      let i = index;
      while (i < q.steps.length && q.steps[i].objectives.every((o) => this.flags.has(o.flag))) i++;
      if (i >= q.steps.length) {
        this.active.delete(id); this.started.delete(id); this.finished[id] = this.clock(); this.counts[id] = (this.counts[id] || 0) + 1;
        if (!q.repeatable) this.done.push(id);
        this.onEvent('complete', q, null, id);
      }
      else if (i !== index) { this.active.set(id, i); this.onEvent('advance', q, q.steps[i]); }
      else if (q.steps[i].objectives.some((o) => o.flag === flag)) this.onEvent('objective', q, q.steps[i]);
    }
  }
  /** Fail jobs whose time ran out. Called a few times a second. */
  tick() {
    for (const [id] of this.active) {
      const q = QUESTS[id];
      if (q.deadline && this.clock() - this.started.get(id) > q.deadline) {
        this.active.delete(id); this.started.delete(id); this.finished[id] = this.clock();
        for (const st of q.steps) for (const o of st.objectives) this.flags.delete(o.flag);
        this.onEvent('fail', q, null, id);
      }
    }
  }
  /** Hours left on a timed job, or null. */
  hoursLeft(id) { const q = QUESTS[id]; return q?.deadline && this.active.has(id) ? Math.max(0, q.deadline - (this.clock() - this.started.get(id))) : null; }

  /** Progress worth saving. */
  serialize() { return { flags: [...this.flags], active: [...this.active], done: [...this.done], tracked: this.tracked, started: [...this.started], finished: this.finished, counts: this.counts }; }
  restore(d) { this.flags = new Set(d.flags); this.active = new Map(d.active.filter(([id, i]) => QUESTS[id]?.steps[i])); this.done = d.done.filter((id) => QUESTS[id]); this.tracked = d.tracked;
    this.started = new Map((d.started || []).filter(([id]) => QUESTS[id])); this.finished = d.finished || {}; this.counts = d.counts || {};
    for (const id of this.active.keys()) if (!this.started.has(id)) this.started.set(id, this.clock());
  }

  /** NPC posts required by the active steps. */
  holds() {
    const out = {};
    for (const [id, i] of this.active) Object.assign(out, QUESTS[id].steps[i].holds || {});
    // Astrid waits at the Old Light once she has the pass.
    if (this.flags.has('sailing_ready')) out.astrid = 'lightDoor';
    // Daren is a prisoner from the night of the arrest on: he keeps no daytime post in Greyhaven.
    if (this.flags.has('marr_arrived') && !this.flags.has('daren_freed')) out.daren = 'darenTooth';
    else if (this.flags.has('saw_arrest') && !this.flags.has('daren_freed')) out.daren = 'away';
    return out;
  }
  current() {
    const order = [...this.active].sort(([a]) => (a === this.tracked ? -1 : 1));
    for (const [id, i] of order) {
      const q = QUESTS[id];
      return { id, quest: q, objectives: q.steps[i].objectives.map((o) => ({ ...o, done: this.flags.has(o.flag) })) };
    }
    return null;
  }
}
