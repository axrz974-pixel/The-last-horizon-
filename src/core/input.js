// Keyboard, mouse (pointer lock with drag fallback) and standard-mapping gamepad.
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.down = new Set(); this.pressed = new Set(); this.mouse = [0, 0]; this.wheel = 0;
    this.dragging = false; this.padPrev = []; this.enabled = false; this.onPointerUnlock = null;
    this.buttons = new Set(); this.clicks = new Set(); this.press = null;
    window.addEventListener('keydown', (e) => {
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.enabled) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => { this.down.clear(); this.buttons.clear(); });
    // Browsers send imitation mouse events after a tap; those must not capture the pointer.
    this.lastTouch = -1e9;
    window.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') this.lastTouch = performance.now(); }, true);
    window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') this.lastTouch = performance.now(); }, true);
    canvas.addEventListener('mousedown', (e) => {
      if (performance.now() - this.lastTouch < 900) return;
      this.dragging = true; this.buttons.add(e.button);
      if (document.pointerLockElement === canvas) this.clicks.add(e.button);
      else {
        // Not captured yet: a quick still click is an attack, a drag turns the camera.
        this.press = { button: e.button, x: e.clientX, y: e.clientY, t: performance.now() };
        if (this.enabled) this.lock();
      }
    });
    window.addEventListener('mouseup', (e) => {
      this.dragging = false; this.buttons.delete(e.button);
      const p = this.press;
      if (p && p.button === e.button && !document.pointerLockElement && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6 && performance.now() - p.t < 350) this.clicks.add(e.button);
      this.press = null;
    });
    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvas || this.dragging) { this.mouse[0] += e.movementX; this.mouse[1] += e.movementY; }
    });
    canvas.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.locked && this.onPointerUnlock) this.onPointerUnlock();
      this.locked = !!document.pointerLockElement;
    });
  }
  lock() {
    if (this.touchMode) return;
    try { const r = this.canvas.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* drag-to-look still works */ }
  }
  unlock() { this.locked = false; if (document.pointerLockElement) document.exitPointerLock(); }

  /** Collect this frame's intent, then clear one-shot state. */
  poll(dt) {
    const k = (c) => this.down.has(c), p = (c) => this.pressed.has(c);
    const s = {
      move: [(k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0), (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0)],
      look: [this.mouse[0] * 0.0025 + ((k('ArrowRight') ? 1 : 0) - (k('ArrowLeft') ? 1 : 0)) * dt * 2.2, this.mouse[1] * 0.0022],
      sprint: k('ShiftLeft') || k('ShiftRight'), jump: p('Space'), dodge: p('KeyQ'), crouchToggle: p('KeyC'), walkToggle: p('KeyZ'),
      interact: p('KeyE'), shoulder: p('KeyV'), wait: p('KeyT'), weather: p('KeyG'), horse: p('KeyY'),
      attack: this.clicks.has(0) || p('KeyX'), attackHeld: this.buttons.has(0) || k('KeyX'), heavy: p('KeyR') || this.clicks.has(1), block: this.buttons.has(2) || k('KeyB'),
      lockOn: p('KeyF'), holster: p('KeyH'), cycleWeapon: false, journal: p('KeyJ'), satchel: p('KeyI') || p('Tab'), map: p('KeyM'),
      pause: p('Escape') || p('KeyP'), advance: p('Space') || p('Enter') || p('KeyE'), zoom: this.wheel * 0.45, keys: new Set(this.pressed), gamepad: false,
    };
    const pad = navigator.getGamepads?.().find?.((g) => g && g.mapping === 'standard');
    if (pad) {
      const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v);
      const btn = (i) => pad.buttons[i]?.pressed;
      const hit = (i) => btn(i) && !this.padPrev[i];
      const lx = dz(pad.axes[0]), ly = dz(pad.axes[1]);
      if (lx || ly) { s.move = [lx, -ly]; s.gamepad = true; }
      s.look[0] += dz(pad.axes[2]) * dt * 2.8; s.look[1] += dz(pad.axes[3]) * dt * 2.0;
      s.sprint ||= btn(10); s.jump ||= hit(0); s.dodge ||= hit(1); s.interact ||= hit(2); s.cycleWeapon ||= hit(3);
      s.attack ||= hit(5); s.attackHeld ||= btn(5); s.heavy ||= hit(7); s.block ||= btn(4); s.lockOn ||= hit(11);
      s.advance ||= hit(0) || hit(2); s.pause ||= hit(9); s.satchel ||= hit(8); s.horse ||= hit(6); s.map ||= hit(15); s.shoulder ||= hit(14);
      s.padUp = hit(12); s.padDown = hit(13); s.crouchToggle ||= hit(13); s.holster ||= hit(12);
      this.padPrev = pad.buttons.map((b) => b.pressed);
    }
    this.pressed.clear(); this.clicks.clear(); this.mouse = [0, 0]; this.wheel = 0;
    return s;
  }
}
