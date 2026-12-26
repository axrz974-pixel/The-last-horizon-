// Plays story scenes: black cards, camera cuts, positioned actors and subtitled dialogue.
// The player cannot move during a scene. A scene can be skipped; skipping still applies every state change in it.
import { SCENES, TRIGGERS } from '../data/story.js';
import { LOOKS } from '../data/appearances.js';
import { buildCharacter } from '../characters/rig.js';
import { Animator } from '../characters/animator.js';
import { dist2d, lerp } from '../core/math.js';

const $ = (id) => document.getElementById(id);
const ACTORS = { marr: 'marr', s1: 'westmere', s2: 'westmereShield', s3: 'westmereSpear', s4: 'westmere', c1: 'sailor1', c2: 'sailor2' };

export class Director {
  constructor(game) {
    this.g = game; this.pending = []; this.run = null; this.actors = null; this.shot = null;
    $('card').addEventListener('click', () => this.advance());
    $('skip').addEventListener('click', () => this.skip());
  }

  get active() { return !!this.run; }

  /** Drop any scene in progress (new game, loading a save). */
  reset() {
    this.pending = []; this.run = null; this.shot = null;
    $('card').classList.remove('on'); $('bars').classList.remove('on'); $('skip').hidden = true;
    for (const a of Object.values(this.actors || {})) a.rig.root.visible = false;
  }

  /** Queue a scene. It starts as soon as the game is free (not mid-conversation, fade or fight). */
  play(id) {
    if (!SCENES[id]) throw new Error(`Unknown scene ${id}`);
    if (!this.pending.includes(id) && this.run?.id !== id) this.pending.push(id);
  }

  buildActors() {
    if (this.actors) return;
    const g = this.g;
    this.actors = {};
    Object.entries(ACTORS).forEach(([id, look], i) => {
      const rig = buildCharacter(g.renderer, LOOKS[look]);
      rig.root.visible = false; g.world.root.add(rig.root);
      this.actors[id] = { id, rig, anim: new Animator(rig, 3 + i * 0.7), pos: [0, 0, 0], yaw: 0, state: 'idle', name: id };
    });
  }

  /** Called every frame in play mode: start a queued scene or a story trigger. */
  tick() {
    const g = this.g;
    if (this.run || g.mode !== 'play' || g.fading || g.combat.dead || g.dialogue.active) return;
    if (!this.pending.length) {
      for (const t of TRIGGERS) if (t.when(g.quests) && dist2d(g.player.pos[0], g.player.pos[2], t.at[0], t.at[1]) < t.r) { this.pending.push(t.scene); break; }
    }
    if (this.pending.length) this.start(this.pending.shift());
  }

  start(id) {
    const g = this.g;
    this.buildActors();
    this.run = { id, beats: SCENES[id].beats, i: -1, t: 0, line: 0, shown: 0, k: 0, placed: {} };
    g.mode = 'scene'; g.input.unlock();
    g.fishing = null; g.player.vel = [0, 0]; g.ui.prompt(null);
    g.ui.show('hud', false); g.ui.show('skip', true);
    $('bars').classList.add('on');
    this.next();
  }

  next() {
    const r = this.run;
    for (;;) {
      r.i++;
      if (r.i >= r.beats.length) return this.finish();
      const b = r.beats[r.i];
      r.beat = b; r.k = 0; r.line = 0; r.shown = 0;
      if (b.fn) b.fn(this.g);
      if (b.card) {
        $('card-text').textContent = typeof b.card === 'function' ? b.card(this.g) : b.card; $('card').classList.add('on'); $('bars').classList.remove('on');
        this.g.ui.dialogueHide(); this.shot = null; return;
      }
      if (b.shot) {
        $('card').classList.remove('on'); $('bars').classList.add('on');
        this.shot = b.shot;
        for (const [id, p] of Object.entries(b.place || {})) this.placeActor(id, p);
        if (b.lines) this.showLine(); else this.g.ui.dialogueHide();
        return;
      }
    }
  }

  placeActor(id, [x, z, yaw, state = 'idle']) {
    const g = this.g;
    if (id === 'player') { g.player.pos = [x, g.world.collision.groundAt(x, z, 3), z]; g.player.yaw = yaw; return; }
    const a = this.actors[id] || g.npcs.byId[id];
    if (!a) throw new Error(`Scene places unknown actor ${id}`);
    a.pos = [x, g.world.collision.groundAt(x, z, 3), z]; a.yaw = yaw;
    this.run.placed[id] = { actor: a, state };
    if (a.rig && !this.actors[id]) { a.hidden = false; a.talking = false; }
    a.rig.root.visible = true;
  }

  speakerOf(name) {
    if (name === 'Kael') return this.g.playerAnim;
    const g = this.g;
    const npc = g.npcs.list.find((n) => n.name === name);
    if (npc) return npc.anim;
    const key = { 'Captain Marr': 'marr' }[name];
    return key ? this.actors[key].anim : null;
  }

  showLine() {
    const r = this.run, [speaker, text, mood] = r.beat.lines[r.line], g = this.g;
    r.text = text; r.shown = 0; r.speaker = speaker;
    g.voice?.say(speaker, text, mood);
    const npc = g.npcs.list.find((n) => n.name === speaker);
    g.ui.dialogueLine(speaker, '', npc ? npc.def.role : speaker === 'Kael' ? 'You' : speaker === 'Captain Marr' ? 'Westmere captain' : '');
    for (const a of [g.playerAnim, ...g.npcs.list.map((n) => n.anim), ...Object.values(this.actors).map((x) => x.anim)]) { a.talking = false; }
    const sp = this.speakerOf(speaker);
    if (sp && mood) sp.mood = mood;
    r.sp = sp;
  }

  advance() {
    const r = this.run;
    if (!r || r.beat.card) return;
    if (r.beat.lines) {
      if (r.shown < r.text.length) { r.shown = r.text.length; this.g.ui.dialogueText(r.text); return; }
      if (r.line < r.beat.lines.length - 1) { r.line++; this.showLine(); return; }
    }
    this.next();
  }

  update(dt) {
    const r = this.run, g = this.g;
    if (!r) return;
    r.k += dt;
    const b = r.beat;
    if (b.card) { if (r.k > b.t) this.next(); }
    else if (b.lines) {
      if (r.shown < r.text.length) {
        r.shown = Math.min(r.text.length, r.shown + dt * 55);
        g.ui.dialogueText(r.text.slice(0, Math.floor(r.shown)));
        if (r.sp) r.sp.talking = true;
      } else if (r.sp) r.sp.talking = false;
    } else if (b.t && r.k > b.t) this.next();
    if (!this.run) return;
    // Slide the ship, if this beat does.
    if (this.run.beat.move?.ship) {
      const [a, c, secs] = this.run.beat.move.ship, k = Math.min(1, this.run.k / secs);
      g.world.ship.position[0] = lerp(a[0], c[0], k); g.world.ship.position[2] = lerp(a[1], c[1], k);
    }
    // Everyone else keeps their post (the town's own update is paused during a scene).
    for (const n of g.npcs.list) {
      if (n.hidden || this.run.placed[n.id]) continue;
      n.rig.root.visible = true; n.rig.root.position = [n.pos[0], n.pos[1], n.pos[2]]; n.rig.root.rotation[1] = n.yaw;
      n.anim.update(dt, { state: n.activity === 'inside' ? 'idle' : n.activity, speed: 0, vy: 0 });
    }
    // Animate everyone who has been placed.
    for (const { actor, state } of Object.values(this.run.placed)) {
      actor.rig.root.position = [actor.pos[0], actor.pos[1], actor.pos[2]];
      actor.rig.root.rotation[1] = actor.yaw;
      actor.anim.update(dt, { state: actor.talkingNow ? 'talk' : state, speed: 0, vy: 0 });
    }
  }

  /** Set the camera for the current shot. */
  applyCamera(cam) {
    const r = this.run, s = this.shot;
    if (!r || !s) return;
    const d = s.drift || [0, 0, 0];
    cam.eye = s.eye.map((v, i) => v + d[i] * r.k);
    cam.target = s.look.slice();
    cam.fov = ((s.fov || 52) * Math.PI) / 180;
    cam.headDistance = 5;
  }

  skip() {
    const r = this.run;
    if (!r) return;
    while (this.run) {
      r.i++;
      if (r.i >= r.beats.length) { this.finish(); break; }
      const b = r.beats[r.i];
      if (b.fn) b.fn(this.g);
    }
  }

  finish() {
    const g = this.g;
    for (const a of Object.values(this.actors)) { a.rig.root.visible = false; a.anim.talking = false; }
    this.run = null; this.shot = null; g.voice?.stop();
    $('card').classList.remove('on'); $('bars').classList.remove('on');
    g.ui.dialogueHide(); g.ui.show('skip', false); g.ui.show('hud');
    g.ui.cache = {};
    for (const n of g.npcs.list) n.anim.talking = false;
    g.playerAnim.talking = false; g.playerAnim.mood = 'neutral';
    g.mode = 'play';
    g.camera.pivot = null;
    g.npcs.settle(g.env, g.quests.holds());
    g.applyStory();
    g.autoT = 1e9;
  }
}
