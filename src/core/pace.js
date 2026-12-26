// Smooth-play helper: lowers the drawing resolution when frames are slow and restores it when there is room.
export const MIN_SCALE = 0.6;

export class Pace {
  constructor() { this.scale = 1; this.reset(); }
  reset() { this.time = 0; this.frames = 0; this.fastFor = 0; }
  /** Feed one frame's duration in seconds. Returns true when the scale changed. */
  frame(raw) {
    if (raw > 0.5) { this.reset(); return false; } // the page was hidden or stalled; that says nothing about speed
    this.time += raw; this.frames++;
    if (this.time < 1.5) return false;
    const fps = this.frames / this.time, before = this.scale;
    this.time = 0; this.frames = 0;
    if (fps < 27) { this.scale = Math.max(MIN_SCALE, this.scale - (fps < 20 ? 0.2 : 0.1)); this.fastFor = 0; }
    // Sharpen again only after several good readings, so the picture does not keep switching.
    else if (fps > 48) { if (++this.fastFor >= 4) { this.scale = Math.min(1, this.scale + 0.1); this.fastFor = 0; } }
    else this.fastFor = 0;
    this.scale = Math.round(this.scale * 100) / 100;
    return this.scale !== before;
  }
}
