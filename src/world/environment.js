// Day/night cycle and weather. Produces the lighting uniforms each frame.
import { hex, mix3, lerp, smooth, normalize, damp, clamp } from '../core/math.js';

// hour, sun colour*intensity, sky ambient, ground ambient, zenith, horizon, fog, fogSun, cloud, glow, stars
const K = (h, sun, si, amb, gnd, zen, hor, fog, fsun, cloud, glow, stars) => ({ h, sun: hex(sun).map((v) => v * si), amb: hex(amb), gnd: hex(gnd), zen: hex(zen), hor: hex(hor), fog: hex(fog), fsun: hex(fsun), cloud: hex(cloud), glow, stars });
const NIGHT = [0x8fa8e0, 0.34, 0x34446e, 0x1a1d2a, 0x070d22, 0x1b2a4a, 0x19243d, 0x31405e, 0x26314c, 1, 1];
const KEYS = [
  K(0, ...NIGHT), K(4.6, ...NIGHT),
  K(6.2, 0xff9a63, 0.9, 0x70749c, 0x4a3a38, 0x3d5686, 0xf0a07a, 0xb59294, 0xffbd80, 0xe9a594, 0.5, 0.1),
  K(8.5, 0xffe6bd, 1.08, 0x6d86ac, 0x55473a, 0x3f78b8, 0xb9d3df, 0xa9c3d0, 0xf4deb8, 0xf1ece2, 0, 0),
  K(13, 0xfff0d6, 1.05, 0x6f8ab2, 0x584a39, 0x336cb4, 0xaed0e6, 0xa4c2d6, 0xe8e4d4, 0xf6f5f0, 0, 0),
  K(16.4, 0xffd08a, 1.24, 0x6e7da4, 0x6c5039, 0x3d68a4, 0xe9cda4, 0xbfb2a4, 0xffce86, 0xf6ddbc, 0, 0),
  K(18.1, 0xff8d45, 1.3, 0x75709c, 0x5d3c34, 0x35497e, 0xf58a46, 0xa8686c, 0xff8c32, 0xf08a66, 0.55, 0),
  K(19.4, 0xd96a68, 0.55, 0x55598a, 0x352a38, 0x1d2a56, 0xb8627a, 0x6a5576, 0xd8706a, 0x8d5878, 1, 0.35),
  K(20.8, ...NIGHT), K(24, ...NIGHT),
];

export class Environment {
  constructor() {
    this.hour = 17.3; this.day = 1; this.timeScale = 1 / 60; // game hours per real second (24 min day)
    this.fogAmount = 0.12; this.fogTarget = 0.12; this.weatherTimer = 200; this.weather = 'Clear';
    this.uniforms = {};
    this.update(0);
  }

  setWeather(name) { this.weather = name; this.fogTarget = name === 'Sea fog' ? 1 : name === 'Overcast' ? 0.38 : 0.12; this.weatherTimer = 240; }
  cycleWeather() { const list = ['Clear', 'Overcast', 'Sea fog']; this.setWeather(list[(list.indexOf(this.weather) + 1) % list.length]); }
  advance(hours) { this.hour += hours; while (this.hour >= 24) { this.hour -= 24; this.day++; } }

  update(dt) {
    this.advance(dt * this.timeScale);
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const morning = this.hour > 4 && this.hour < 9;
      const roll = Math.random();
      this.setWeather(morning && roll < 0.5 ? 'Sea fog' : roll < 0.7 ? 'Clear' : 'Overcast');
    }
    this.fogAmount = damp(this.fogAmount, this.fogTarget, 0.25, dt);

    let i = 0;
    while (i < KEYS.length - 2 && this.hour >= KEYS[i + 1].h) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = smooth(a.h, b.h, this.hour);
    const c = (k) => mix3(a[k], b[k], t);
    // Sun arcs east -> over the southern sea -> west. After dusk the same light acts as the moon.
    const day = this.hour > 5.6 && this.hour < 19.9;
    const p = day ? (this.hour - 5.6) / 14.3 : (((this.hour - 19.9 + 24) % 24) / 9.7);
    const ang = clamp(p, 0, 1) * Math.PI;
    const sunDir = normalize([Math.cos(ang) * 0.92, Math.max(Math.sin(ang) * 0.85, 0.13), Math.sin(ang) * 0.35 + 0.45]);
    // Fade the key light through the sun/moon handover so shadows don't pop.
    const handover = Math.min(Math.abs(this.hour - 5.6), Math.abs(this.hour - 19.9));
    const f = this.fogAmount, grey = c('fog');
    const dim = (0.25 + 0.75 * smooth(0, 0.6, handover)) * (1 - f * 0.55);
    Object.assign(this.uniforms, {
      sunDir, sunColor: c('sun').map((v) => v * dim), skyAmbient: mix3(c('amb'), grey, f * 0.35), groundAmbient: c('gnd'),
      zenith: mix3(c('zen'), grey, f * 0.7), horizon: mix3(c('hor'), grey, f * 0.7), fogColor: grey, fogSunColor: mix3(c('fsun'), grey, f * 0.5),
      cloudColor: c('cloud'), glow: lerp(a.glow, b.glow, t), stars: lerp(a.stars, b.stars, t) * (1 - f),
      fogDensity: lerp(0.0027, 0.024, f * f) + f * 0.001, cloudCover: 0.44 + f * 0.4, wind: 0.8 + f * 0.3, swell: 1,
    });
  }

  get clock() {
    const h = Math.floor(this.hour), m = Math.floor((this.hour % 1) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  get period() { const h = this.hour; return h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 21 ? 'Evening' : 'Night'; }
}
