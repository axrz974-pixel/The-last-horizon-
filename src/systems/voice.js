// Voiced dialogue. Every spoken line is looked up by a hash of "speaker|text".
//  1. If a pre-rendered clip for that line is bundled (window.__VO, built from the vo/ folder by tools/build.mjs), it plays.
//  2. Otherwise the browser's own speech synthesis reads the line with a per-character voice, pitch and pace.
//  3. If neither is available the line stays text-only. Nothing is faked: `source` reports which one is in use.
export const lineKey = (speaker, text) => {
  let h = 0x811c9dc5; const s = speaker + '|' + text;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
};

/** gender 'm' | 'f'; pitch and rate are speech-synthesis multipliers. Unlisted speakers are picked from their name. */
export const PROFILES = {
  Kael: { g: 'm', pitch: 1.0, rate: 1.0 }, Daren: { g: 'm', pitch: 0.9, rate: 0.96 }, Bjorn: { g: 'm', pitch: 0.75, rate: 0.92 },
  Astrid: { g: 'f', pitch: 0.95, rate: 1.0 }, Mira: { g: 'f', pitch: 1.1, rate: 0.96 }, Ingrid: { g: 'f', pitch: 1.0, rate: 0.98 },
  Tilda: { g: 'f', pitch: 1.2, rate: 1.04 }, Wenna: { g: 'f', pitch: 1.05, rate: 1.0 }, Ysolde: { g: 'f', pitch: 0.85, rate: 0.94 },
  Sunniva: { g: 'f', pitch: 1.15, rate: 1.02 }, Hedda: { g: 'f', pitch: 0.8, rate: 0.9 },
  Marn: { g: 'm', pitch: 0.7, rate: 0.94 }, 'Corporal Wace': { g: 'm', pitch: 0.85, rate: 1.06 }, 'Captain Marr': { g: 'm', pitch: 0.7, rate: 0.9 },
  'Ser Corvin': { g: 'm', pitch: 0.95, rate: 1.04 }, Oskar: { g: 'm', pitch: 0.8, rate: 0.95 }, Garrick: { g: 'm', pitch: 0.78, rate: 0.98 },
  'Old Hob': { g: 'm', pitch: 0.55, rate: 0.82 }, 'Old Pell': { g: 'm', pitch: 0.6, rate: 0.84 }, Tam: { g: 'm', pitch: 1.5, rate: 1.1 },
  'A voice outside': { g: 'm', pitch: 0.9, rate: 1.0 }, 'Lord Edward': { g: 'm', pitch: 0.8, rate: 0.9 }, 'King Aldric': { g: 'm', pitch: 0.65, rate: 0.86 },
};
// Mood nudges the delivery a little.
const MOOD = { warm: [1.02, 0.97], stern: [0.94, 0.95], worried: [1.06, 1.06], sly: [0.96, 0.95], neutral: [1, 1] };
const FEMALE = /female|woman|zira|samantha|susan|hazel|karen|moira|tessa|fiona|victoria|allison|ava\b|serena|libby|sonia|aria|jenny|catherine|kate\b|amelie|google uk english female/i;
const MALE = /\bmale\b|daniel|david|mark\b|alex\b|fred|george|james|oliver|ryan|guy\b|thomas|arthur|google uk english male/i;

export class Voice {
  constructor(game) {
    this.game = game; this.audio = null; this.speaking = false; this.said = []; this.last = null;
    this.voices = []; this.chosen = new Map();
    this.el = null; this.unlocked = false; this.error = null; this.result = 'nothing played yet';
    this.refreshVoices();
    this.installUnlock();
    try { window.speechSynthesis?.addEventListener?.('voiceschanged', () => this.refreshVoices()); } catch { /* no speech support */ }
  }

  /** Phones only let a page play audio or speech after a tap, and only on an element the tap itself started.
   *  So the first tap, click or key press starts one shared audio element (silently) and a silent utterance. */
  installUnlock() {
    const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
    const go = () => {
      if (this.unlocked) return; this.unlocked = true;
      for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.removeEventListener(ev, go, true);
      try { this.el = this.el || new Audio(); this.el.src = SILENT; const p = this.el.play(); p?.then?.(() => this.el.pause()).catch?.(() => {}); } catch { /* no audio element */ }
      try { if (this.hasSynth) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } } catch { /* no speech */ }
    };
    for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(ev, go, true);
  }

  /** One line for Settings: what this device can do and what the last attempt did. */
  status() {
    return `${this.hasClips ? Object.keys(window.__VO).length + ' recorded clips' : 'no recorded clips'}, ${this.voices.length} browser voices${this.hasSynth ? '' : ' (speech not supported)'}. Last attempt: ${this.result}.`;
  }

  /** Called from the Settings button, inside the tap, so it is allowed to make sound. */
  test() {
    this.stop();
    const keys = this.hasClips ? Object.keys(window.__VO) : [];
    if (keys.length) { const r = this.playClip(window.__VO[keys[0]]); if (r) return 'clip'; }
    return this.speak('Daren', 'Greyhaven wakes at dawn. Mind the gulls.', 'neutral') || 'none';
  }

  get enabled() { return this.game.settings.voice !== false; }
  get volume() { return this.game.settings.voiceVol ?? 0.9; }
  refreshVoices() {
    try { this.voices = (window.speechSynthesis?.getVoices?.() || []).filter((v) => /^en/i.test(v.lang)); } catch { this.voices = []; }
    this.chosen.clear();
  }
  get hasClips() { return !!(window.__VO && Object.keys(window.__VO).length); }
  get hasSynth() { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); }
  /** What spoken lines use: 'clips' (recorded only), 'clips+browser' (recorded where a clip exists, browser speech elsewhere), 'browser', or 'none'. */
  get source() { const synth = this.hasSynth; return this.hasClips ? (synth ? 'clips+browser' : 'clips') : synth ? 'browser' : 'none'; }

  profile(name) {
    if (PROFILES[name]) return PROFILES[name];
    let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return { g: h % 2 ? 'm' : 'f', pitch: 0.8 + (h % 5) * 0.1, rate: 1 };
  }

  pickVoice(name, g) {
    if (this.chosen.has(name)) return this.chosen.get(name);
    const f = this.voices.filter((v) => FEMALE.test(v.name)), m = this.voices.filter((v) => !FEMALE.test(v.name) && (MALE.test(v.name) || true));
    const pool = (g === 'f' ? f : m); const use = pool.length ? pool : this.voices;
    let h = 0; for (const c of name) h = (h * 17 + c.charCodeAt(0)) >>> 0;
    const v = use.length ? use[h % use.length] : null;
    this.chosen.set(name, v); return v;
  }

  /** Speak one line. Cancels whatever was being spoken. Returns how it is being voiced. */
  say(speaker, text, mood = 'neutral') {
    this.stop();
    if (!this.enabled || !text) return 'off';
    const key = lineKey(speaker, text);
    this.last = { speaker, text, key };
    this.said.push(this.last); if (this.said.length > 50) this.said.shift();
    const clip = window.__VO?.[key];
    if (clip && this.playClip(clip)) return 'clip';
    return this.speak(speaker, text, mood) || 'none';
  }

  /** Play a recorded clip on the shared, tap-unlocked element. Returns false if it could not be started. */
  playClip(src) {
    try {
      const a = this.el = this.el || new Audio();
      a.onended = () => { this.speaking = false; };
      a.onerror = () => { this.speaking = false; this.result = 'clip failed: audio error ' + (a.error?.code ?? '?'); };
      a.src = src; a.currentTime = 0; a.volume = Math.min(1, this.volume);
      this.audio = a; this.speaking = true;
      const p = a.play();
      p?.then?.(() => { this.result = 'clip playing'; }).catch?.((e) => { this.speaking = false; this.result = `clip blocked: ${e?.name || 'error'}${this.unlocked ? '' : ' (tap the screen once first)'}`; });
      return true;
    } catch (e) { this.speaking = false; this.result = 'clip failed: ' + (e?.message || 'error'); return false; }
  }

  /** Speak with the browser. Works even when the browser lists no voices (the default voice is used). */
  speak(speaker, text, mood) {
    if (!this.hasSynth) { this.result = 'speech is not supported in this browser'; return null; }
    try {
      const pr = this.profile(speaker), [mp, mr] = MOOD[mood] || MOOD.neutral;
      const u = new SpeechSynthesisUtterance(text);
      const v = this.voices.length ? this.pickVoice(speaker, pr.g) : null; if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
      u.pitch = Math.max(0.1, Math.min(2, pr.pitch * mp)); u.rate = Math.max(0.5, Math.min(1.6, pr.rate * mr * 1.02)); u.volume = Math.min(1, this.volume);
      u.onstart = () => { this.result = 'speech started'; };
      u.onend = () => { this.speaking = false; };
      u.onerror = (e) => { this.speaking = false; if (e?.error !== 'canceled' && e?.error !== 'interrupted') this.result = 'speech failed: ' + (e?.error || 'error'); };
      this.speaking = true; window.speechSynthesis.speak(u); this.result = 'speech requested';
      return 'browser';
    } catch (e) { this.speaking = false; this.result = 'speech failed: ' + (e?.message || 'error'); return null; }
  }

  stop() {
    this.speaking = false;
    try { window.speechSynthesis?.cancel?.(); } catch { /* ignore */ }
    if (this.audio) { try { this.audio.pause(); } catch { /* ignore */ } this.audio = null; }
  }
}
