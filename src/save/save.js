// Save slots in browser storage, with an in-memory copy so play still works if storage is blocked.
const PREFIX = 'tlh-save-';
export const SLOTS = ['auto', '1', '2', '3'];
export const SAVE_VERSION = 1;

export function validate(d) {
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  return !!d && d.version === SAVE_VERSION && num(d.savedAt) && Array.isArray(d.player?.pos) && d.player.pos.length === 3 && d.player.pos.every(num)
    && num(d.player.yaw) && num(d.player.stamina) && num(d.inventory?.silver) && Array.isArray(d.inventory.stacks)
    && Array.isArray(d.quests?.flags) && Array.isArray(d.quests.active) && Array.isArray(d.quests.done) && Array.isArray(d.discovered)
    && Array.isArray(d.pickups) && num(d.env?.hour) && num(d.env.day) && Array.isArray(d.doors) && num(d.combat?.health) && Array.isArray(d.combat.dead);
}

export class SaveStore {
  constructor(storage) {
    this.memory = new Map();
    try {
      this.storage = storage ?? window.localStorage;
      this.storage.setItem(PREFIX + 'probe', '1'); this.storage.removeItem(PREFIX + 'probe');
      this.persistent = true;
    } catch { this.storage = null; this.persistent = false; }
  }

  /** Takes a copy kept elsewhere (the artifact database) if it is newer than what this browser has. */
  adopt(slot, text) {
    try {
      const d = JSON.parse(text); if (!validate(d)) return false;
      const mine = this.read(slot);
      if (mine && !mine.damaged && mine.savedAt >= d.savedAt) return false;
      this.memory.set(slot, text);
      try { this.storage?.setItem(PREFIX + slot, text); } catch { /* memory copy still works */ }
      return true;
    } catch { return false; }
  }

  /** Returns true only if the save will survive a reload. */
  write(slot, data) {
    const text = JSON.stringify(data);
    this.memory.set(slot, text);
    try { this.onWrite?.(slot, text); } catch { /* mirror is optional */ }
    if (!this.storage) return false;
    try { this.storage.setItem(PREFIX + slot, text); this.persistent = true; return true; } catch { this.persistent = false; return false; }
  }

  /** null = empty slot, { damaged: true } = unreadable data. */
  read(slot) {
    let text = this.memory.get(slot) ?? null;
    if (text === null && this.storage) { try { text = this.storage.getItem(PREFIX + slot); } catch { text = null; } }
    if (text === null) return null;
    try { const d = JSON.parse(text); return validate(d) ? d : { damaged: true }; } catch { return { damaged: true }; }
  }

  remove(slot) { try { this.onRemove?.(slot); } catch { /* optional */ } this.memory.delete(slot); try { this.storage?.removeItem(PREFIX + slot); } catch { /* nothing to do */ } }

  newest() {
    let best = null;
    for (const s of SLOTS) { const d = this.read(s); if (d && !d.damaged && (!best || d.savedAt > best.data.savedAt)) best = { slot: s, data: d }; }
    return best;
  }
}
