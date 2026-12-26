// On-screen touch controls. Produces the same intent fields that keyboard and gamepad input do.
// Left side: floating movement stick. Rest of the view: drag to look, two fingers to zoom.
const $ = (id) => document.getElementById(id);
const STICK_RADIUS = 56;

export class TouchControls {
  constructor(canvas) {
    this.root = $('touch'); this.zone = $('stick-zone'); this.base = $('stick'); this.knob = $('knob');
    this.enabled = false; this.visible = false;
    this.move = [0, 0]; this.look = [0, 0]; this.zoom = 0; this.sprint = false; this.taps = new Set();
    this.stickId = null; this.origin = [0, 0]; this.lookers = new Map(); this.pinch = null; this.holds = { attack: new Set(), block: new Set() };
    this.bindStick(); this.bindLook(canvas); this.bindButtons();
  }

  setEnabled(on) { this.enabled = on; document.body.classList.toggle('touch', on); if (!on) this.show(false); }

  /** Controls are only on screen during free play. */
  show(on) {
    on = on && this.enabled;
    if (on === this.visible) return;
    this.visible = on; this.root.hidden = !on;
    if (!on) this.release();
  }

  release() {
    this.stickId = null; this.lookers.clear(); this.pinch = null; this.move = [0, 0]; this.look = [0, 0]; this.zoom = 0; this.taps.clear();
    for (const k in this.holds) this.holds[k].clear();
    for (const b of this.root.querySelectorAll('.held')) b.classList.remove('held');
    this.setSprint(false); this.base.classList.remove('active'); this.base.style.left = this.base.style.top = ''; this.knob.style.transform = '';
  }

  setSprint(on) { this.sprint = on; $('t-sprint').classList.toggle('on', on); $('t-sprint').setAttribute('aria-pressed', on); }

  bindStick() {
    const z = this.zone;
    z.addEventListener('pointerdown', (e) => {
      if (this.stickId !== null) return;
      e.preventDefault();
      this.stickId = e.pointerId; z.setPointerCapture(e.pointerId);
      this.origin = [e.clientX, e.clientY];
      const r = z.getBoundingClientRect();
      this.base.style.left = `${e.clientX - r.left}px`; this.base.style.top = `${e.clientY - r.top}px`;
      this.base.classList.add('active');
    });
    z.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickId) return;
      let dx = e.clientX - this.origin[0], dy = e.clientY - this.origin[1];
      const d = Math.hypot(dx, dy), k = d > STICK_RADIUS ? STICK_RADIUS / d : 1;
      dx *= k; dy *= k;
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      // Dead zone, then analogue: a gentle push walks, a full push runs.
      const mag = Math.min(1, d / STICK_RADIUS), out = mag < 0.14 ? 0 : (mag - 0.14) / 0.86;
      this.move = d > 0 ? [(dx / (d * k)) * out, (-dy / (d * k)) * out] : [0, 0];
    });
    const end = (e) => {
      if (e.pointerId !== this.stickId) return;
      this.stickId = null; this.move = [0, 0]; this.setSprint(false);
      this.base.classList.remove('active'); this.base.style.left = this.base.style.top = ''; this.knob.style.transform = '';
    };
    z.addEventListener('pointerup', end); z.addEventListener('pointercancel', end);
  }

  bindLook(canvas) {
    const spread = () => { const [a, b] = [...this.lookers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !this.visible) return;
      canvas.setPointerCapture(e.pointerId);
      this.lookers.set(e.pointerId, [e.clientX, e.clientY]);
      this.pinch = this.lookers.size === 2 ? spread() : null;
    });
    canvas.addEventListener('pointermove', (e) => {
      const last = this.lookers.get(e.pointerId);
      if (!last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      this.lookers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.lookers.size === 1) { this.look[0] += dx; this.look[1] += dy; }
      else if (this.lookers.size === 2) { const s = spread(); if (this.pinch !== null) this.zoom += (this.pinch - s) * 0.018; this.pinch = s; }
    });
    const end = (e) => { this.lookers.delete(e.pointerId); this.pinch = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  }

  bindButtons() {
    for (const b of this.root.querySelectorAll('[data-touch]')) {
      // pointerdown, not click: click is delayed and is not sent for a second finger.
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const a = b.dataset.touch;
        if (a === 'sprint') this.setSprint(!this.sprint);
        else if (a !== 'block') this.taps.add(a);
        if (this.holds[a]) { b.setPointerCapture(e.pointerId); this.holds[a].add(e.pointerId); b.classList.add('held'); }
      });
      const lift = (e) => { const h = this.holds[b.dataset.touch]; if (h?.delete(e.pointerId) && !h.size) b.classList.remove('held'); };
      b.addEventListener('pointerup', lift); b.addEventListener('pointercancel', lift);
    }
    $('prompt').addEventListener('pointerdown', (e) => { if (this.visible) { e.preventDefault(); this.taps.add('interact'); } });
  }

  /** Merge this frame's touch intent into an input snapshot. */
  apply(s) {
    if (!this.enabled) return s;
    if (this.move[0] || this.move[1]) s.move = [...this.move];
    s.look[0] += this.look[0] * 0.0062; s.look[1] += this.look[1] * 0.0048;
    s.zoom += this.zoom;
    s.sprint ||= this.sprint;
    s.block ||= this.holds.block.size > 0;
    s.attackHeld ||= this.holds.attack.size > 0;
    for (const a of this.taps) s[a] = true;
    this.look = [0, 0]; this.zoom = 0; this.taps.clear();
    return s;
  }
}
