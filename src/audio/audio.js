// All sound is synthesised with WebAudio: no audio files, works offline.
import { clamp } from '../core/math.js';

export class AudioSystem {
  constructor() { this.ctx = null; this.volume = 0.7; this.musicVolume = 0.5; this.timers = { gull: 3, bird: 2, cricket: 1, crackle: 0, note: 2 }; this.step = 0; }

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(ctx.destination);
    this.music = ctx.createGain(); this.music.gain.value = this.musicVolume; this.music.connect(this.master);
    const len = ctx.sampleRate * 3;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.wind = this.loop('bandpass', 320, 0.6);
    this.sea = this.loop('lowpass', 520, 0.5);
    this.murmur = this.loop('bandpass', 430, 2.5);
  }

  loop(type, freq, q) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    src.connect(f).connect(g).connect(this.master); src.start(0, Math.random() * 2);
    return { f, g };
  }

  setVolumes(v, m) { this.volume = v; this.musicVolume = m; if (this.ctx) { this.master.gain.value = v; this.music.gain.value = m; } }

  tone(freq, dur, gain, type = 'sine', slideTo = null, dest = null, delay = 0) {
    const c = this.ctx;
    if (!c || gain <= 0.0005) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  burst(freq, dur, gain, type = 'lowpass') {
    const c = this.ctx;
    if (!c || gain <= 0.0005) return;
    const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
  }

  footstep(surface, loud = 1) {
    const j = 0.85 + Math.random() * 0.3;
    if (surface === 'wood') { this.tone(110 * j, 0.09, 0.12 * loud, 'triangle', 70); this.burst(900 * j, 0.05, 0.09 * loud); }
    else if (surface === 'stone') this.burst(1900 * j, 0.055, 0.12 * loud);
    else if (surface === 'sand') this.burst(700 * j, 0.14, 0.11 * loud);
    else if (surface === 'water') this.burst(1500 * j, 0.28, 0.14 * loud, 'bandpass');
    else this.burst(520 * j, 0.1, 0.15 * loud);
  }
  anvil(loud) { for (const [f, g] of [[1240, 0.12], [1870, 0.07], [2960, 0.035]]) this.tone(f * (0.98 + Math.random() * 0.04), 0.55, g * loud, 'sine'); this.burst(3000, 0.03, 0.12 * loud, 'highpass'); }
  door() { this.tone(190, 0.35, 0.045, 'sawtooth', 120); this.burst(300, 0.12, 0.2); }
  pickup() { this.tone(660, 0.12, 0.1, 'triangle'); this.tone(990, 0.18, 0.08, 'triangle', null, null, 0.07); }
  ui() { this.tone(520, 0.07, 0.06, 'triangle'); }
  coin() { this.tone(1760, 0.2, 0.07); this.tone(2350, 0.25, 0.05, 'sine', null, null, 0.06); }
  fanfare() { [293.7, 370, 440, 587.3].forEach((f, i) => this.tone(f, 1.1, 0.09, 'triangle', null, this.music, i * 0.16)); }
  hoof(loud = 1, fast = false) { const j = 0.9 + Math.random() * 0.2; this.tone(150 * j, 0.07, 0.1 * loud, 'triangle', 90); this.burst(fast ? 1100 : 800, 0.05, 0.1 * loud); }
  neigh(loud = 1) { const t = [[520, 1.0], [760, 0.9], [440, 0.7]]; t.forEach(([f, k], i) => this.tone(f, 0.28, 0.07 * loud * k, 'sawtooth', f * 1.45, null, i * 0.2)); this.burst(2500, 0.5, 0.02 * loud, 'bandpass'); }
  whistle() { this.tone(1500, 0.22, 0.07, 'sine', 2300); this.tone(2300, 0.3, 0.06, 'sine', 1900, null, 0.24); }
  splash() { this.burst(1200, 0.6, 0.3, 'bandpass'); }

  combat(name, loud = 1) {
    if (loud <= 0.01) return;
    if (name === 'swing') this.burst(1400, 0.16, 0.12 * loud, 'bandpass');
    else if (name === 'heavyswing') this.burst(800, 0.26, 0.2 * loud, 'bandpass');
    else if (name === 'hit') { this.tone(150, 0.14, 0.22 * loud, 'triangle', 60); this.burst(700, 0.09, 0.25 * loud); }
    else if (name === 'clang') { for (const f of [820, 1330, 2210]) this.tone(f, 0.25, 0.07 * loud, 'square', f * 0.97); this.burst(3200, 0.05, 0.14 * loud, 'highpass'); }
    else if (name === 'perfect') { for (const f of [1170, 1760, 2640]) this.tone(f, 0.7, 0.09 * loud); }
    else if (name === 'ready') this.tone(900, 0.12, 0.05 * loud, 'sine', 1300);
    else if (name === 'warn') { this.tone(220, 0.4, 0.12 * loud, 'sawtooth', 330); this.tone(1480, 0.18, 0.05 * loud); }
    else if (name === 'twang') { this.tone(190, 0.18, 0.12 * loud, 'triangle', 90); this.burst(2600, 0.2, 0.07 * loud, 'bandpass'); }
    else if (name === 'creak') this.tone(130, 0.5, 0.025 * loud, 'sawtooth', 180);
    else if (name === 'draw') this.burst(3600, 0.18, 0.05 * loud, 'highpass');
    else if (name === 'shout') this.tone(260, 0.32, 0.09 * loud, 'sawtooth', 170);
    else if (name === 'fall') this.tone(110, 0.4, 0.2 * loud, 'triangle', 45);
  }

  /** world: { sea, forest, town, fire, hour, fog, mood } — values 0..1 */
  update(dt, w) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, now, 0.4);
    const gust = 0.5 + 0.5 * Math.sin(now * 0.21) * Math.sin(now * 0.077);
    const muffle = w.indoors ? 0.25 : 1;
    set(this.wind.g.gain, (0.025 + gust * 0.04 + w.fog * 0.02) * muffle);
    set(this.wind.f.frequency, 260 + gust * 220);
    set(this.sea.g.gain, w.sea * (0.07 + 0.05 * Math.sin(now * 0.75) + 0.02 * Math.sin(now * 1.9)) * muffle);
    set(this.murmur.g.gain, w.murmur * (0.07 + 0.035 * Math.sin(now * 5.3) * Math.sin(now * 2.1)));
    const day = w.hour > 6 && w.hour < 19.5;
    const t = this.timers;
    for (const k in t) t[k] -= dt;
    if (t.gull <= 0) {
      t.gull = 3 + Math.random() * 8;
      if (day && w.sea > 0.2) for (let i = 0; i < 2 + Math.random() * 2; i++) this.tone(1250 + Math.random() * 200, 0.22, 0.035 * w.sea * muffle, 'sawtooth', 820, null, i * 0.27);
    }
    if (t.bird <= 0) {
      t.bird = 1 + Math.random() * 3.5;
      if (day && w.forest > 0.2) { const base = 2200 + Math.random() * 1600; for (let i = 0; i < 4; i++) this.tone(base * (1 + (i % 2) * 0.18), 0.07, 0.025 * w.forest, 'sine', base * 1.1, null, i * 0.09); }
    }
    if (t.cricket <= 0) { t.cricket = 0.55 + Math.random() * 0.5; if (!day && !w.indoors) for (let i = 0; i < 3; i++) this.tone(4300, 0.035, 0.014, 'sine', null, null, i * 0.055); }
    if (t.crackle <= 0) { t.crackle = 0.04 + Math.random() * 0.22; if (w.fire > 0.05) this.burst(1500 + Math.random() * 2500, 0.025, 0.09 * w.fire * Math.random(), 'bandpass'); }
    // While fighting, a low drum pulse replaces the melody.
    if (w.combat) {
      if (t.note <= 0) { this.beat = ((this.beat || 0) + 1) % 8; t.note = 0.26; if ([0, 3, 4, 6].includes(this.beat)) { this.tone(this.beat ? 82 : 98, 0.22, this.beat ? 0.12 : 0.2, 'triangle', 50, this.music); } if (this.beat === 0) this.tone(73.4, 1.9, 0.05, 'sawtooth', null, this.music); }
      return;
    }
    // Sparse generative melody (D dorian); lower and slower after dark.
    if (t.note <= 0) {
      const scale = [146.8, 164.8, 174.6, 196, 220, 246.9, 261.6, 293.7, 329.6, 349.2, 440];
      this.step = clamp(this.step + Math.floor(Math.random() * 5) - 2, 0, scale.length - 1);
      const f = scale[this.step] * (day ? 1 : 0.5);
      t.note = (Math.random() < 0.18 ? 3.5 : 0.62) * (day ? 1 : 1.5) * (w.indoors ? 0.75 : 1);
      this.tone(f * 2, 1.6, 0.05, 'triangle', null, this.music);
      this.tone(f * 4, 0.5, 0.008, 'sine', null, this.music);
      if (Math.random() < 0.22) this.tone([73.4, 98, 110][Math.floor(Math.random() * 3)], 4.5, 0.07, 'sine', null, this.music);
    }
  }
}
