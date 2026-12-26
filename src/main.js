// Composition root: builds the world, wires systems together and runs the loop.
import { Renderer } from './engine/renderer.js';
import { Node } from './engine/scene.js';
import { GeoBuilder } from './engine/geometry.js';
import { damp, smooth, clamp, dist2d } from './core/math.js';
import { Input } from './core/input.js';
import { TouchControls } from './ui/touch.js';
import { CombatSystem } from './combat/combat.js';
import { Pace } from './core/pace.js';
import { SaveStore, SLOTS, SAVE_VERSION } from './save/save.js';
import { WEAPONS } from './data/weapons.js';
import { buildGreyhaven, interiorAt } from './world/greyhaven.js';
import { Environment } from './world/environment.js';
import { Ambient } from './world/ambient.js';
import { terrainHeight, roadDistance, NORTH } from './world/terrain.js';
import { herbBundle, apple, ropeCoil, sack, crate } from './world/props.js';
import { buildCharacter } from './characters/rig.js';
import { Animator } from './characters/animator.js';
import { LOOKS } from './data/appearances.js';
import { ITEMS } from './data/items.js';
import { SHOPS } from './data/shops.js';
import { QUESTS } from './data/quests.js';
import { soldiersOn, shipAway } from './data/story.js';
import { toothOn, CAMPAIGN_NOTES } from './data/campaign.js';
import { CAMPAIGN2_NOTES, coveOn, storyExamine2 } from './data/campaign2.js';
import { Director } from './story/director.js';
import { Dinghy, DINGHY_PRICE } from './systems/dinghy.js';

// Where Kael can fish. `deep` water holds cod; the rest holds herring and the odd eel.
// The last two numbers are the direction to cast, away from the planks and over open water.
const FISH_SPOTS = [[-9, 36.2, true, 0, 1], [10, 30.2, true, 0, 1], [-9, 27, false, -1, 0], [10, 22, false, 1, 0], [50.4, -161.6, true, 0.2, -1, 1.1]];
import { LOCATIONS, EXAMINE, PICKUPS, EXPLORE_REWARDS } from './data/locations.js';
import { NpcManager } from './ai/npc.js';
import { NODES, links, findPath, nearestNode } from './ai/navigation.js';
import { PlayerController } from './player/controller.js';
import { ThirdPersonCamera } from './player/camera.js';
import { Interactions } from './interaction/interactions.js';
import { Inventory } from './inventory/inventory.js';
import { QuestLog } from './quests/quests.js';
import { DialogueRunner } from './dialogue/dialogue.js';
import { AudioSystem } from './audio/audio.js';
import { UI } from './ui/ui.js';
import { Riding, RIDER_Y } from './systems/riding.js';
import { Sailing } from './systems/sailing.js';
import { Companions } from './systems/companion.js';
import { Settlement } from './systems/settlement.js';
import { Voice } from './systems/voice.js';
import { PORTS } from './data/sea.js';
import { dirName } from './systems/sailing.js';
import { Reputation } from './systems/reputation.js';

const NOTES = {
  ...CAMPAIGN_NOTES,
  ...CAMPAIGN2_NOTES,
  heard_westmere_coin: 'Daren paid Oskar in new Westmere silver.',
  saw_chest: "Daren has started locking his sea chest.",
  vowed_ironhold: 'You told Ser Corvin you would see the case to Ironhold.',
  doubted_ironhold: 'You told Ser Corvin that Ironhold is a long way for a herring crew.',
  saw_arrest: 'Westmere soldiers took Daren and the Sea Wren\'s crew at night. Corporal Wace swore you had sailed with them.',
  opened_chest: "Daren's letter: find Astrid at the Old Light. Do not trust a kind man with a ledger.",
  astrid_honest: 'You told Astrid the truth: Daren left only a name.',
  got_ledger: "The captain's ledger: three crowns paying one broker for a quiet road. A margin note names Daren.",
  defended_daren: 'You told Bjorn the ledger only says Daren was paid to fetch the courier.',
  angry_at_daren: 'You told Bjorn that Daren knew all along.',
  bjorn_confessed: 'Bjorn once stood at a quartermaster\'s table when the first of those coins was counted.',
  astrid_joined: 'Astrid sails with you now. She follows, fights beside you and remembers how you treat people.',
  cove_claimed: "You claimed Daren's Cove on Gull Isle. Build it up from the ledger post on the shelf above the pier.",
  saw_chart: "Daren's chart circles a cove beyond the Skall rocks.",
  asked_about_road: 'Daren spent the morning watching the road.',
  shared_mira_worry: 'Daren asked Mira how long a sword wound can wait.',
  paid_bjorn: 'You paid Bjorn for the sailcloth.',
  owes_bjorn: 'You owe Bjorn a favour. He will remember it.',
  found_cache: 'Someone hid old silver under the Warden Stone.',
  found_chapel: 'A relic and silver lay under the altar of the Hollow Chapel. Someone keeps lighting its candles.',
  found_barrow: 'Outlaws held Wolf Barrow. Their best plunder was a coat of scale.',
  found_lodge: "Old Hob keeps a chest by his fire for whoever needs it more than he does.",
  found_skiff: 'A fisherman never came back from the old skiff on Lake Verrin.',
  found_cairn: 'From the Windy Cairn you can see the sea, and a ridge of snow with no road across it.',
  told_garrick: 'Garrick of the Harrow Arms thanked you for clearing the barrow.',
  camp_cleared: "The deserters' captain carried new Westmere silver, and orders to watch the northern sea road. They were unsigned.",
};

const $ = (id) => document.getElementById(id);
// Landscape: ask for fullscreen + an orientation lock on a tap (browsers refuse this in some viewers, so it is best effort),
// and show a "turn your phone" cover whenever a touch device is held upright.
function lockLandscape() {
  if (!coarsePointer() || navigator.webdriver) return;
  try { const r = document.documentElement.requestFullscreen?.(); r?.catch?.(() => {}).then?.(() => screen.orientation?.lock?.('landscape')?.catch?.(() => {})); } catch (e) { /* refused */ }
  try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch (e) { /* refused */ }
}
// Loading screen: pinch (or wheel) to zoom, drag when zoomed, double-tap to cycle Fit -> Fill -> Stretch.
let bootBusy = 0;
function bootView() {
  const boot = document.getElementById('loading'), art = boot?.querySelector('.boot-art'); if (!art) return;
  const modes = [['contain', 'Fit'], ['cover', 'Fill'], ['100% 100%', 'Stretch']];
  let mode = 0, sc = 1, tx = 0, ty = 0, lastTap = 0; const pts = new Map(); let pd = 0;
  const hint = document.createElement('div'); hint.className = 'boot-hint'; boot.appendChild(hint);
  const say = (t) => { hint.textContent = t; hint.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => hint.classList.remove('on'), 1400); };
  const apply = () => {
    const w = boot.clientWidth, h = boot.clientHeight, mx = (sc - 1) * w / 2, my = (sc - 1) * h / 2;
    tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty));
    art.style.animation = 'none'; art.style.backgroundSize = modes[mode][0];
    art.style.transform = `translate(${tx}px,${ty}px) scale(${sc})`;
  };
  const touch = () => { bootBusy = performance.now(); };
  boot.style.touchAction = 'none';
  boot.addEventListener('pointerdown', (e) => {
    touch(); try { boot.setPointerCapture?.(e.pointerId); } catch (_) { /* synthetic or ended pointer */ } pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pd = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    else if (pts.size === 1) { const now = performance.now(); if (now - lastTap < 320) { mode = (mode + 1) % 3; sc = 1; tx = ty = 0; apply(); say(modes[mode][1]); lastTap = 0; } else lastTap = now; }
  });
  boot.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; touch();
    const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd > 0) { sc = Math.max(1, Math.min(4, sc * d / pd)); apply(); } pd = d; }
    else if (pts.size === 1 && sc > 1) { tx += e.clientX - prev[0]; ty += e.clientY - prev[1]; apply(); }
  });
  const up = (e) => { pts.delete(e.pointerId); pd = 0; };
  boot.addEventListener('pointerup', up); boot.addEventListener('pointercancel', up);
  boot.addEventListener('wheel', (e) => { touch(); e.preventDefault(); sc = Math.max(1, Math.min(4, sc * (e.deltaY < 0 ? 1.12 : 1 / 1.12))); apply(); }, { passive: false });
  window.addEventListener('resize', apply);
  boot.__view = { get: () => ({ mode: modes[mode][0], sc, tx, ty }) };
  setTimeout(() => { if (!boot.hidden && !boot.classList.contains('out')) say('Pinch to zoom, double-tap to change fit'); }, 300);
}
function watchOrientation() {
  const el = document.getElementById('rotate'); if (!el) return;
  const upd = () => { el.hidden = !(coarsePointer() && innerHeight > innerWidth * 1.05) || (navigator.webdriver && !/[?&]rotate/.test(location.search)); };
  addEventListener('resize', upd); addEventListener('orientationchange', upd); upd();
}
const coarsePointer = () => !!window.matchMedia?.('(pointer: coarse)').matches;
const store = {
  get() { try { return JSON.parse(localStorage.getItem('tlh-settings')) || {}; } catch { return {}; } },
  set(v) { try { localStorage.setItem('tlh-settings', JSON.stringify(v)); } catch { /* settings just won't persist */ } },
};

class Game {
  constructor() {
    this.canvas = $('game');
    this.settings = { sensitivity: 1, invertY: false, volume: 0.7, music: 0.5, quality: coarsePointer() ? 'medium' : 'high', fov: 60, touch: 'auto', showFps: false, autoRes: true, voice: true, voiceVol: 0.9, ...store.get() };
    this.renderer = new Renderer(this.canvas);
    this.ui = new UI();
    this.audio = new AudioSystem();
    this.input = new Input(this.canvas);
    this.touch = new TouchControls(this.canvas);
    this.sawTouch = false;
    // Laptops with touchscreens report a fine pointer, so also switch on at the first real touch.
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !this.sawTouch) { this.sawTouch = true; this.applyTouchMode(); } }, true);
    this.world = buildGreyhaven(this.renderer);
    const { root, collision } = this.world;
    this.env = new Environment();
    this.ambient = new Ambient(this.renderer, root, this.world.emitters);
    this.ambient.height = terrainHeight;
    this.npcs = new NpcManager(this.renderer, root, collision, this.world.doors);

    this.playerRig = buildCharacter(this.renderer, LOOKS.kael);
    root.add(this.playerRig.root);
    this.playerAnim = new Animator(this.playerRig, 0.5);
    this.playerAnim.onStep = (speed) => this.audio.footstep(this.surface(), clamp(speed / 5, 0.35, 1));
    const oskar = this.npcs.byId.oskar;
    oskar.anim.onStrike = () => { const d = dist2d(oskar.pos[0], oskar.pos[2], this.player.pos[0], this.player.pos[2]); if (this.mode !== 'title') this.audio.anvil(clamp(1 - d / 28, 0, 1) ** 2); };

    this.saves = new SaveStore();
    this.cloudInit();
    this.combat = new CombatSystem(this.renderer, root, collision, this.playerRig, {
      sound: (name, loud) => this.audio.combat(name, loud),
      toast: (a, b) => this.ui.toast(a, b),
      loot: (e) => this.loot(e),
      killed: (e) => this.onEnemyKilled(e),
      hurt: () => { this.flash = 1; },
      playerDied: () => { this.deathT = 0; this.ui.prompt(null); },
    });
    const dummy = { pos: [-13.2, -5.4], t: 0 };
    this.dummy = dummy;

    this.itemMeshes = {};
    for (const [key, fn] of Object.entries({ apple, herbs: herbBundle, rope: ropeCoil, stew: sack, crate: (g) => crate(g, 0.7) })) {
      const g = new GeoBuilder(); fn(g); this.itemMeshes[key] = this.renderer.mesh(g.build());
    }
    for (const key of ['sword', 'axe', 'spear', 'bow', 'shield', 'arrows']) this.itemMeshes[key] = this.combat.meshes[key === 'arrows' ? 'arrow' : key];
    this.pickups = [];
    this.interactions = new Interactions();
    this.registerInteractions();
    this.voice = new Voice(this);
    this.dialogue = new DialogueRunner(this.ui, () => this.dialogueContext(), {
      begin: (npc) => { this.mode = 'dialogue'; npc.talking = true; this.input.unlock(); this.camera.talk = npc; this.player.faceToward(npc.pos[0], npc.pos[2]); this.player.vel = [0, 0]; this.ui.prompt(null); },
      line: (npc, speaker, mood) => { const them = speaker === npc.name; npc.anim.mood = them ? mood || npc.def.mood : npc.def.mood; this.playerAnim.mood = them ? 'neutral' : mood || 'neutral'; this.speaker = them ? npc.anim : this.playerAnim; this.audio.ui(); },
      speaking: (on) => { for (const n of this.npcs.list) n.anim.talking = false; this.playerAnim.talking = false; if (on && this.speaker) this.speaker.talking = true; },
      end: (npc) => { npc.talking = false; npc.anim.talking = false; this.playerAnim.talking = false; npc.anim.mood = npc.def.mood; this.playerAnim.mood = 'neutral'; this.camera.talk = null; this.mode = 'play';
        if (this.pendingShop) { this.shopId = this.pendingShop; this.pendingShop = null; this.openPanel('shop'); } },
    });
    this.dialogue.voice = this.voice;
    this.director = new Director(this);
    this.queue = [];
    $('dialogue').addEventListener('click', () => (this.director.active ? this.director.advance() : this.dialogue.advance()));

    this.bindMenus();
    this.input.onPointerUnlock = () => { if (this.mode === 'play') this.openPause(); };
    // Phones switch apps often: pause instead of carrying on in the background.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      this.autosave(); // the phone may discard the page while it is in the background
      if (this.mode === 'play') this.openPause();
    });
    window.addEventListener('pagehide', () => this.autosave());
    this.riding = new Riding(this);
    this.sailing = new Sailing(this);
    this.dinghy = new Dinghy(this);
    this.companions = new Companions(this);
    this.settlement = new Settlement(this);
    this.rep = new Reputation();
    this.reset();
    this.pace = new Pace();
    this.applySettings();
    this.toTitle();
    this.time = 0; this.last = performance.now(); this.fps = 60;
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---------- state ----------
  reset() {
    this.player = new PlayerController(this.world.collision);
    this.camera = new ThirdPersonCamera(this.world.collision);
    this.camera.yaw = Math.PI / 2; this.camera.pitch = 0.2; this.camera.fovBase = this.settings.fov;
    this.inventory = new Inventory(8);
    this.discovered = new Set();
    this.quests = new QuestLog((type, quest, step) => this.onQuestEvent(type, quest, step));
    this.quests.clock = () => (this.env.day - 1) * 24 + this.env.hour;
    this.fishing = null; this.pendingShop = null;
    this.env.hour = 7.25; this.env.day = 1; this.env.setWeather('Clear'); this.env.fogAmount = 0.28; this.env.update(0);
    for (const p of this.pickups) this.world.root.remove(p.node);
    this.pickups = [];
    for (const def of PICKUPS) this.spawnPickup(def);
    for (const d of this.world.doors) { d.open = false; d.angle = 0; d.npcNear = 0; d.blocker.disabled = false; }
    this.combat.reset(); this.riding?.reset(); this.sailing?.reset(); this.dinghy?.reset(); this.rep?.reset(); this.companions?.reset(); this.settlement?.reset();
    this.speaker = null; this.fading = null; this.deathT = null; this.flash = 0; this.autoT = 0;
    $('fade').style.opacity = 0;
    if (this.dialogue?.active) { this.dialogue.active = null; this.ui.dialogueHide(); }
    this.camera.talk = null;
    for (const n of this.npcs.list) { n.talking = false; n.anim.talking = false; n.path = []; n.patrolIndex = 0; }
    this.playerAnim.pose.bodyRx = 0; this.playerAnim.prevBody = 0; this.playerAnim.pose.drop = 0; this.playerAnim.talking = false;
    this.queue = []; this.director?.reset();
    this.applyStory();
  }

  /** Put the story's props where the quest log says they are. Safe to call at any time. */
  applyStory() {
    const q = this.quests, ship = this.world.ship, away = shipAway(q);
    if (!this.director?.active) { ship.visible = !away; if (!away) this.sailing?.place(); }
    this.combat.setGroup('wm', soldiersOn(q));
    for (const [grp, ids] of Object.entries(toothOn(q))) this.combat.setGroup(grp, ids);
    this.combat.setGroup('cove', coveOn(q));
    this.checkChapel();
  }

  /** Chapter 9 asks the player to clear the Hollow Chapel; outlaws killed earlier in the game count too. */
  checkChapel() {
    const q = this.quests; if (!q.active.has('quiet_clerk') || q.has('chapel_cleared')) return;
    const es = this.combat.enemies.filter((e) => e.spawn.id === 'chapel_a' || e.spawn.id === 'chapel_b');
    if (es.length === 2 && es.every((e) => !e.alive)) q.set('chapel_cleared');
  }

  teleport(x, z, yaw) {
    const p = this.player;
    p.pos = [x, this.world.collision.groundAt(x, z, 4), z]; p.vel = [0, 0]; p.vy = 0; p.grounded = true; p.swimming = false; p.yaw = yaw;
    this.camera.yaw = yaw; this.camera.pivot = null;
  }

  sceneShip(on) { const s = this.world.ship; s.visible = on; if (on) this.sailing.home(); s.position[0] = 15.3; s.position[2] = 29; }

  // ---------- saving ----------
  /** Saving mid-air, mid-swim or mid-fight would restore into trouble, so it is not allowed. */
  saveBlocker() {
    const p = this.player;
    if (this.mode === 'title' || this.mode === 'dead' || this.mode === 'scene' || this.combat.dead) return 'Nothing to save.';
    if (this.director.pending.length) return 'A scene is about to begin.';
    if (this.riding.mounted) return 'Dismount first (Y).';
    if (this.sailing.berth) return 'Wait until the ship is moored.';
    if (this.combat.threatened) return 'You cannot save while enemies are hunting you.';
    if (this.dialogue.active) return 'Finish the conversation first.';
    if (p.swimming || !p.grounded) return 'Stand on solid ground (or on a boat) first.';
    return null;
  }

  snapshot() {
    const p = this.player;
    return {
      version: SAVE_VERSION, savedAt: Date.now(), place: this.placeName(),
      player: { pos: [...p.pos], yaw: p.yaw, stamina: p.stamina, wellFed: p.wellFed, camYaw: this.camera.yaw },
      inventory: { silver: this.inventory.silver, stacks: [...this.inventory.stacks] },
      quests: this.quests.serialize(), discovered: [...this.discovered],
      pickups: this.pickups.map(({ node, ...d }) => d),
      env: { hour: this.env.hour, day: this.env.day, weather: this.env.weather },
      doors: this.world.doors.filter((d) => d.open).map((d) => d.id),
      combat: this.combat.serialize(),
      riding: this.riding.serialize(), sailing: this.sailing.serialize(), dinghy: this.dinghy.serialize(), rep: this.rep.serialize(), companions: this.companions.serialize(), settlement: this.settlement.serialize(),
    };
  }

  placeName() {
    let best = 'Greyhaven', bd = 14;
    for (const l of LOCATIONS) { const d = dist2d(this.player.pos[0], this.player.pos[2], l.pos[0], l.pos[1]); if (this.discovered.has(l.id) && d < bd) { bd = d; best = l.name; } }
    return best;
  }

  /** Keeps a second copy of each save in the artifact database when the viewer offers one, so a phone that wipes page storage does not lose progress. */
  async cloudInit() {
    try {
      const c = window.claude; if (!c?.use) return;
      const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
      if (!db || !user) return;
      const col = db.collection('data/users/' + (await user.id()));
      const snaps = await Promise.all(SLOTS.map((s) => col.doc('save_' + s).get().catch(() => null)));
      SLOTS.forEach((s, i) => { const d = snaps[i]?.exists ? snaps[i].data() : null; if (d && typeof d.text === 'string') this.saves.adopt(s, d.text); });
      this.saves.cloud = true;
      const timers = {};
      this.saves.onWrite = (slot, text) => {
        clearTimeout(timers[slot]);
        timers[slot] = setTimeout(() => col.doc('save_' + slot).set({ text, savedAt: Date.now() }).catch(() => {}), slot === 'auto' ? 15000 : 500);
      };
      this.saves.onRemove = (slot) => { clearTimeout(timers[slot]); col.doc('save_' + slot).delete().catch(() => {}); };
      const cont = $('btn-continue'); if (cont && this.mode === 'title') cont.hidden = !this.saves.newest();
    } catch { /* no database in this viewer: browser storage only */ }
  }

  /** Ports the player has sailed to that are not already listed as discovered places. */
  mapHavens() {
    const q = this.quests, out = [];
    if (q.has('sailed_cove') || q.has('cove_claimed')) out.push({ name: "Daren's Cove", pos: [-96, 186] });
    if (q.has('sailed_tooth')) out.push({ name: 'Hollow Tooth', pos: [-60, 366] });
    return out;
  }

  autosave() {
    if (this.saveBlocker()) return false;
    this.autoT = 0;
    return this.saves.write('auto', this.snapshot());
  }

  saveTo(slot) {
    const why = this.saveBlocker();
    if (why) { this.ui.toast('Not saved', why); return false; }
    const kept = this.saves.write(slot, this.snapshot());
    this.ui.toast(kept ? 'Game saved' : 'Saved for this visit only', kept ? `Slot ${slot}` : 'This browser is blocking storage, so the save will be lost if the page reloads.', 6000);
    return kept;
  }

  loadSlot(slot) {
    const d = this.saves.read(slot);
    if (!d || d.damaged) { this.ui.toast('Could not load', 'That save is empty or damaged.'); return false; }
    this.reset();
    const p = this.player;
    p.pos = [...d.player.pos]; p.yaw = d.player.yaw; p.stamina = d.player.stamina; p.wellFed = d.player.wellFed || 0;
    this.camera.yaw = d.player.camYaw ?? p.yaw; this.camera.pivot = null;
    this.inventory.silver = d.inventory.silver; this.inventory.stacks = new Map(d.inventory.stacks.filter(([id]) => ITEMS[id]));
    this.quests.restore(d.quests);
    this.discovered = new Set(d.discovered);
    for (const q of this.pickups) this.world.root.remove(q.node);
    this.pickups = [];
    for (const q of d.pickups) if (ITEMS[q.item]) this.spawnPickup(q);
    this.env.hour = d.env.hour; this.env.day = d.env.day; this.env.setWeather(d.env.weather); this.env.fogAmount = this.env.fogTarget; this.env.update(0);
    for (const door of this.world.doors) { door.open = d.doors.includes(door.id); door.angle = door.open ? 1.85 : 0; door.blocker.disabled = door.open; }
    this.combat.restore(d.combat, (e) => e.spawn.group !== 'wm' || this.quests.has('saw_arrest'));
    this.riding.restore(d.riding); this.sailing.restore(d.sailing); this.dinghy.restore(d.dinghy); this.rep.restore(d.rep); this.companions.restore(d.companions); this.settlement.restore(d.settlement);
    this.applyStory();
    this.enterPlay();
    this.resumeVessel();
    this.ui.toast('Game loaded', d.place);
    return true;
  }

  /** A game saved on the water comes back on the water: at the helm of the Gull, on its deck, or in the dinghy. */
  resumeVessel() {
    const s = this.sailing, dg = this.dinghy;
    if (s.resumeHelm) { s.resumeHelm = false; s.board(); this.camera.yaw = this.player.yaw; }
    if (dg.resumeRow) { dg.resumeRow = false; dg.active = true; dg.speed = 0; dg.placePlayer(); }
  }

  enterPlay() {
    this.mode = 'play';
    this.input.enabled = true;
    for (const id of ['title', 'pause', 'panel', 'death', 'dialogue']) this.ui.show(id, false);
    this.ui.show('hud'); this.ui.cache = {};
    $('toasts').replaceChildren();
    this.playerRig.root.visible = true;
    this.npcs.settle(this.env, this.quests.holds());
    this.input.lock();
  }

  loot(e) {
    const l = e.def.loot, got = [];
    if (l.silver) { this.inventory.silver += l.silver; this.audio.coin(); got.push(`${l.silver} silver`); }
    const drops = [];
    if (l.item && !(ITEMS[l.item].weapon && this.inventory.count(l.item))) drops.push([l.item, l.count || 1]);
    if (l.extra) drops.push(l.extra);
    drops.forEach(([item, count], i) => {
      const at = [e.pos[0] + 0.6 - i * 1.2, e.pos[1], e.pos[2] + 0.4];
      this.spawnPickup({ id: `loot_${e.id}_${i}`, item, count, pos: [at[0], this.world.collision.groundAt(at[0], at[2], at[1] + 0.8) + (ITEMS[item].weapon || item === 'arrows' ? 0.1 : 0), at[2]] });
      got.push(`${ITEMS[item].name} on the ground`);
    });
    this.ui.toast(`${e.name} defeated`, got.join(' · '));
  }

  onEnemyKilled(e) {
    const g = e?.spawn?.group;
    this.rep.add(g === 'wm' ? { fear: 2 } : g === 'wild' ? { honor: 2, fear: 2 } : { honor: 1, fear: 1 });
    if (e?.spawn?.id === 'tooth_marr') this.quests.set('marr_beaten');
    this.checkChapel();
    const gs = this.combat.enemies.filter((x) => x.spawn.group === 'tooth' || x.spawn.group === 'tooth_v');
    if ((g === 'tooth' || g === 'tooth_v') && gs.filter((x) => !x.dormant).every((x) => !x.alive)) this.quests.set('station_cleared');
    if (this.combat.enemies.filter((e) => !e.spawn.group).every((e) => !e.alive)) { this.quests.set('camp_cleared'); this.autoT = 1e9; }
  }

  spawnPickup(def) {
    const node = this.world.root.add(new Node(this.itemMeshes[def.item] || this.itemMeshes.stew));
    const y = def.pos[1] ?? this.world.collision.groundAt(def.pos[0], def.pos[2]);
    const pos = [def.pos[0], y, def.pos[2]];
    node.position = pos;
    this.pickups.push({ ...def, pos, node, count: def.count || 1 });
  }

  toTitle() {
    this.mode = 'title';
    this.input.enabled = false; this.input.unlock();
    this.env.hour = 18.15; this.env.setWeather('Clear'); this.env.fogAmount = 0.2; this.env.update(0);
    this.npcs.settle(this.env, {});
    for (const id of ['pause', 'panel', 'dialogue', 'hud', 'death']) this.ui.show(id, false);
    this.ui.show('title');
    $('btn-continue').hidden = !this.saves.newest();
    this.disarm();
    $('hurt').style.opacity = 0;
    this.playerRig.root.visible = false;
  }

  newGame() {
    this.reset();
    this.enterPlay();
    this.quests.start('low_tide');
    this.npcs.settle(this.env, this.quests.holds());
    this.ui.toast('How to move', this.touch.enabled ? 'Left thumb to move, drag elsewhere to look. Tap a prompt to interact.' : 'WASD to move, mouse or arrow keys to look, Shift to sprint, E to interact.', 9000);
    this.autosave();
  }

  onQuestEvent(type, quest, step) {
    if (type !== 'objective') this.autoT = 1e9; // save as soon as it is safe
    if (type === 'start') this.ui.toast(quest.title, step ? '' : this.touch.enabled ? 'New quest. Tap Journal for details.' : 'New quest. Press J for your journal.');
    else if (type === 'advance') this.ui.toast('Objective updated', step.objectives[0].text);
    else if (type === 'objective') this.ui.toast('Done', quest.title);
    else if (type === 'complete') {
      this.rep.add({ honor: quest.rep?.honor ?? 3, influence: quest.rep?.influence ?? 3, fear: quest.rep?.fear ?? 0 });
      this.inventory.silver += quest.reward.silver; this.audio.fanfare(); this.ui.toast(`${quest.title} complete`, `+${quest.reward.silver} silver. ${quest.epilogue}`, 11000);
      if (quest.endScene) this.director.play(quest.endScene);
      if (quest.next) this.queue.push(quest.next);
    }
    else if (type === 'fail') {
      this.inventory.stacks.delete('crate');
      for (const q of this.pickups.filter((x) => x.id === 'job_crate')) { this.world.root.remove(q.node); this.pickups.splice(this.pickups.indexOf(q), 1); }
      this.ui.toast(`${quest.title} failed`, quest.failure, 9000);
    }
    if (type === 'start') for (const def of quest.spawn || []) if (!this.pickups.some((p) => p.id === def.id)) this.spawnPickup(def);
    if (type === 'start' && quest.scene) this.director.play(quest.scene);
    this.applyStory();
  }

  dialogueContext() {
    const inv = this.inventory;
    return {
      quest: this.quests, hour: this.env.hour, day: this.env.day, fog: this.env.fogAmount, silver: inv.silver,
      inside: interiorAt(this.world.interiors, this.player.pos)?.id || null,
      has: (f) => this.quests.has(f), set: (f) => this.quests.set(f),
      count: (id) => inv.count(id),
      give: (id, n = 1) => {
        if (inv.add(id, n)) { this.audio.pickup(); this.ui.toast(ITEMS[id].name + (n > 1 ? ` × ${n}` : ''), 'Added to satchel'); }
        else { this.spawnPickup({ id: `drop${Math.random()}`, item: id, count: n, pos: [this.player.pos[0], this.player.pos[1], this.player.pos[2]] }); this.ui.toast('Satchel too heavy', `${ITEMS[id].name} was set down at your feet.`); }
      },
      take: (id, n) => inv.remove(id, n),
      rep: this.rep, repAdd: (d) => this.rep.add(d), dinghy: { owns: () => this.dinghy.owned, price: () => (this.rep.respected ? DINGHY_PRICE - 15 : DINGHY_PRICE), acquire: () => this.dinghy.acquire(), recall: () => this.dinghy.recall() }, comp: this.companions, scene: (id) => this.director.play(id), settle: this.settlement,
      horse: { owns: (id) => this.riding.owns(id), price: (id) => this.horsePrice(id), buy: (id) => this.buyHorse(id) },
      shop: (id) => { if (this.rep.refuses(id)) { this.ui.toast('They will not trade', 'They keep their eyes on the counter and do not meet yours.'); return; } this.pendingShop = id; },
      pay: (n) => { inv.silver -= n; this.audio.coin(); },
      earn: (n) => { inv.silver += n; this.audio.coin(); this.ui.toast(`+${n} silver`); },
    };
  }

  // ---------- interactions ----------
  registerInteractions() {
    const I = this.interactions;
    I.register(() => this.npcs.list.filter((n) => !n.hidden).map((n) => ({
      id: 'talk:' + n.id, pos: n.pos, range: ['bjorn', 'sunniva', 'hedda', 'oskar'].includes(n.id) ? 3.6 : 2.3, label: `Talk to ${n.name}`,
      run: () => { this.dialogue.start(n); },
    })));
    I.register(() => (this.dinghy.canBoard() ? [{ id: 'dinghy', pos: [this.dinghy.pos[0], 0.2, this.dinghy.pos[1]], range: 3.4, label: 'Board your dinghy', run: () => this.dinghy.board() }] : []));
    I.register(() => this.world.doors.map((d) => ({
      id: 'door:' + d.id, pos: d.pos, range: 1.9, label: `${d.open ? 'Close' : 'Open'} door · ${d.name}`,
      run: () => {
        if (d.open && dist2d(d.pos[0], d.pos[2], this.player.pos[0], this.player.pos[2]) < 0.75) { this.ui.toast('Step out of the doorway first'); return; }
        d.open = !d.open; this.audio.door();
      },
    })));
    I.register(() => this.pickups.filter((p) => p.questStep === undefined || this.quests.stepIs('low_tide', p.questStep)).map((p) => ({
      id: 'pickup:' + p.id, pos: p.pos, range: 1.6, label: `Pick up ${ITEMS[p.item].name}${p.count > 1 ? ` × ${p.count}` : ''}`,
      run: () => {
        if (!this.inventory.add(p.item, p.count)) { this.ui.toast('Satchel too heavy', 'Drop or eat something first.'); return; }
        this.player.interactTimer = 0.55; this.player.faceToward(p.pos[0], p.pos[2]);
        this.world.root.remove(p.node); this.pickups.splice(this.pickups.indexOf(p), 1);
        this.audio.pickup(); this.ui.toast(ITEMS[p.item].name, 'Added to satchel');
        if (p.flag) this.quests.set(p.flag);
      },
    })));
    I.register(() => EXAMINE.map((x) => ({
      id: 'look:' + x.id, pos: [x.pos[0], x.y ?? this.world.collision.height(x.pos[0], x.pos[1]), x.pos[1]], range: 1.7, label: `Examine ${x.label}`,
      run: () => {
        this.player.interactTimer = 0.55; this.player.faceToward(x.pos[0], x.pos[1]);
        if (this.storyExamine(x)) return;
        const first = x.flag && !this.quests.has(x.flag);
        const spent = x.id === 'stone' ? 'Four names, three struck through. The hiding place is empty now.' : x.after;
        if (first && x.item && !this.inventory.add(x.item, x.count || 1)) { this.ui.toast('Satchel too heavy', 'Make room, then come back for what is here.'); return; }
        this.ui.toast(x.title, !first && spent ? spent : x.text, 8000);
        if (first) {
          this.quests.set(x.flag);
          if (x.silver) { this.inventory.silver += x.silver; this.audio.coin(); }
          if (x.item) { this.audio.pickup(); this.ui.toast(ITEMS[x.item].name + (x.count > 1 ? ` × ${x.count}` : ''), 'Added to satchel'); if (ITEMS[x.item].armor && !this.combat.armor) this.combat.wear(x.item, this.inventory); }
        }
      },
    })));
    I.register(() => [{ id: 'dummy', pos: [this.dummy.pos[0], 1.2, this.dummy.pos[1]], range: this.combat.drawn ? 0 : 1.6, label: 'Examine the straw man', run: () => this.ui.toast('Straw man', this.combat.weapon ? 'Draw your weapon to practise on it.' : 'Oskar keeps it for trying out blades.') }]);
    I.register(() => this.fishing ? [] : FISH_SPOTS.map(([x, z, deep, dx, dz, y = 1.15]) => ({
      id: `fish:${x}`, pos: [x, y, z], range: 2.2, label: this.inventory.count('rod') ? 'Fish from here' : 'Fish from here (you need a rod)',
      run: () => this.startFishing(x, z, deep, dx, dz),
    })));
    I.register(() => {
      const sl = this.sailing, port = PORTS[sl.dock];
      if (!port || sl.active || sl.berth || !this.world.ship.visible) return [];
      return [{ id: 'ship:' + sl.dock, pos: [(port.board || port.land).x, (port.board || port.land).y + 0.6, (port.board || port.land).z], range: 2.6, label: (this.quests.has('astrid_joined') ? 'The Gull' : 'The Sea Wren') + ': helm, crew and locker', run: () => this.openPanel('ship') }];
    });
    I.register(() => this.riding.horses.map((h) => {
      const y = h.pos[1], pos = [h.pos[0], y, h.pos[2]];
      if (h.owned) return { id: 'horse:' + h.id, pos, range: 3.0, label: `Mount ${h.name}`, run: () => this.riding.mount(h) };
      if (!h.def.wild) return null;
      const food = h.def.calmWith.find((f) => this.inventory.count(f));
      return { id: 'horse:' + h.id, pos, range: 3.0, label: food ? `Offer ${ITEMS[food].name.toLowerCase()} to ${h.name}` : `${h.name} is wary (a wild horse; she might take an apple)`,
        run: () => { if (!food) { this.ui.toast(h.name, 'She watches your hands. An apple or a piece of cheese might win her over.'); return; }
          this.inventory.remove(food, 1); this.audio.pickup(); this.riding.acquire(h.id); this.rep.add({ honor: 1 }); this.audio.neigh(0.5);
          this.ui.toast(`${h.name} takes the ${ITEMS[food].name.toLowerCase()}`, 'She lets you stand beside her. Press Y to mount; Y from afar to whistle.', 8000); } };
    }).filter(Boolean));
    I.register(() => {
      const sl = this.sailing; if (!sl.deck) return [];
      const w = sl.toWorld(0, -4.7);
      return [{ id: 'helm', pos: [w[0], sl.deckFloor(-4.7) + 0.9, w[1]], range: 2.2, label: 'Take the helm', run: () => sl.board() }];
    });
    I.register(() => this.settlement.interactions());
    I.register(() => [{ id: 'bed', pos: [-20.1, 1.32, 7.3], range: 1.7, label: 'Sleep in your bed', run: () => this.sleep() }]);
  }

  /** A panel whose body is built by a system (settlement, companions). */
  openCustom(title, builder) { this.customTitle = title; this.customBuilder = builder; this.openPanel('custom'); }

  // ---------- the ship ----------
  shipPanel() {
    const sl = this.sailing, port = PORTS[sl.dock];
    this.ui.ship({
      port: port?.name || 'the open sea', wind: `${sl.windWord()} from the ${dirName(sl.windDir)}`, weather: this.env.weather,
      crew: [0, 1].map((i) => ({ name: sl.crew[i].def.name, role: sl.crew[i].def.role, line: sl.crewPeek(i) })),
      locker: [...sl.locker], inv: this.inventory,
    }, {
      board: () => { this.ui.show('panel', false); this.mode = 'play'; this.input.lock(); sl.board(); },
      ask: (i) => { sl.crewAdvance(i); this.openPanel('ship'); },
      store: (id, all) => { sl.store(id, all); this.audio.pickup(); this.openPanel('ship'); },
      take: (id, all) => { sl.take(id, all); this.audio.pickup(); this.openPanel('ship'); },
    });
  }

  /** The sailing readout in the corner while the ship is under way. */
  sailHud(dt, on) {
    const box = $('sail-hud');
    this.sailHudT = (this.sailHudT || 0) - dt;
    if (!on && !this.sailing.berth) { if (!box.hidden) box.hidden = true; return; }
    if (box.hidden) box.hidden = false;
    if (this.sailHudT > 0) return;
    this.sailHudT = 0.12;
    const h = this.sailing.hud();
    box.innerHTML = `<div class="sh-row"><b>${h.knots}</b> kn <span class="sh-sep"></span> sail <b>${h.sail}%</b></div><div class="sh-row">${h.heading}</div><div class="sh-row sh-wind"><i style="transform:rotate(${(-(h.rel + Math.PI) * 180 / Math.PI).toFixed(0)}deg)">➤</i>wind ${h.wind}</div><div class="sh-pt">${h.point}</div>`;
  }

  // ---------- shops ----------
  shopStock(id) { return SHOPS[id].sells.filter((e) => !(ITEMS[e.item].unique && this.inventory.count(e.item))).map((e) => ({ ...e, price: Math.max(1, Math.round(e.price * this.rep.buyMult())) })); }
  sellPrice(id, item) { const b = SHOPS[id].buys[item]; return b ? Math.max(1, Math.round(b * this.rep.sellMult())) : 0; }

  horsePrice(id) { const base = this.riding.get(id)?.def.price || 0; return Math.round(base * (this.rep.connected ? 0.85 : 1) * this.rep.buyMult()); }
  buyHorse(id) {
    const price = this.horsePrice(id);
    if (this.riding.owns(id)) return 'owned';
    if (this.inventory.silver < price) return 'poor';
    this.inventory.silver -= price; this.audio.coin(); this.riding.acquire(id); this.rep.add({ influence: 1 });
    this.ui.toast(this.riding.get(id).name + ' is yours', 'Press Y beside your horse to mount. Press Y from afar to whistle for it.', 8000);
    return 'ok';
  }

  shopBuy(id, item) {
    const e = this.shopStock(id).find((x) => x.item === item);
    if (!e) return 'not for sale';
    if (this.inventory.silver < e.price) { this.ui.toast('Not enough silver', `${e.price} needed.`); return 'poor'; }
    if (!this.inventory.add(item, e.qty || 1)) { this.ui.toast('Satchel too heavy', 'Sell or drop something first.'); return 'heavy'; }
    this.inventory.silver -= e.price; this.audio.coin();
    if (ITEMS[item].armor && !this.combat.armor) this.combat.wear(item, this.inventory);
    this.ui.toast(ITEMS[item].name + (e.qty > 1 ? ` × ${e.qty}` : ''), `Bought for ${e.price} silver`);
    return 'ok';
  }

  shopSell(id, item, all = false) {
    const price = this.sellPrice(id, item), have = this.inventory.count(item);
    if (!price || !have) return 'not wanted';
    const n = all ? have : 1;
    this.inventory.remove(item, n); this.inventory.silver += price * n; this.audio.coin();
    this.ui.toast(`Sold ${ITEMS[item].name}${n > 1 ? ` × ${n}` : ''}`, `+${price * n} silver`);
    return 'ok';
  }

  // ---------- fishing ----------
  startFishing(x, z, deep, dx = 0, dz = 1) {
    if (!this.inventory.count('rod')) { this.ui.toast('You need a fishing rod', 'Old Pell sells them, on the piers or at the net rack.'); return; }
    if (this.combat.drawn) { this.combat.drawn = false; this.combat.refreshGear(); }
    this.player.faceToward(this.player.pos[0] + dx * 10, this.player.pos[2] + dz * 10);
    this.fishing = { phase: 'wait', t: 0, wait: 2 + Math.random() * 4, deep, caught: 0, fx: this.player.pos[0] + dx * 4.2, fz: this.player.pos[2] + dz * 4.2 };
    this.ui.toast('You cast your line', 'Wait for the float to dip, then pull. Move to stop.');
  }

  fishRoll() { return Math.random(); }

  /** Rod in hand, line from the tip to a float that bobs, and dips hard at a bite. */
  drawFishing() {
    const f = this.fishing, gear = this.combat.playerGear;
    gear.rod.visible = !!f;
    if (!this.fishLine) {
      this.fishLine = this.world.root.add(new Node(this.combat.meshes.line)); this.fishFloat = this.world.root.add(new Node(this.combat.meshes.float));
      this.fishLine.castShadow = this.fishFloat.castShadow = false;
    }
    this.fishLine.visible = this.fishFloat.visible = !!f;
    if (!f) return;
    // The rod's position is only current after it has been drawn once; wait a frame so the line cannot streak from the origin.
    f.frames = (f.frames || 0) + 1;
    if (f.frames < 3) { this.fishLine.visible = false; this.fishFloat.position = [f.fx, 0.01, f.fz]; return; }
    const w = gear.rod.world, L = 2.45;
    const tip = [w[8] * L + w[12], w[9] * L + w[13] + 0.13, w[10] * L + w[14]];
    const dip = f.phase === 'bite' ? -0.07 + Math.sin(f.t * 40) * 0.025 : Math.sin(this.time * 2.3) * 0.02 + Math.sin(this.time * 5.1) * 0.01;
    const fl = [f.fx, 0.01 + dip, f.fz], top = [fl[0], fl[1] + 0.1, fl[2]];
    this.fishFloat.position = fl;
    const dx = top[0] - tip[0], dy = top[1] - tip[1], dz = top[2] - tip[2], len = Math.hypot(dx, dy, dz);
    this.fishLine.position = tip; this.fishLine.rotation = [-Math.asin(dy / len), Math.atan2(dx, dz), 0]; this.fishLine.scale = [1, 1, len];
  }

  updateFishing(dt, s) {
    const f = this.fishing, p = this.player;
    if (Math.hypot(s.move[0], s.move[1]) > 0.3 || s.jump || s.dodge || this.combat.inCombat || p.swimming || !p.grounded || this.fading) {
      this.fishing = null; this.ui.prompt(null); return false;
    }
    f.t += dt;
    if (f.phase === 'wait') {
      if (s.interact) { this.fishing = null; this.ui.toast('You reel in', f.caught ? `${f.caught} caught` : 'Nothing today'); this.ui.prompt(null); return true; }
      if (f.t >= f.wait) { f.phase = 'bite'; f.t = 0; this.audio.splash(); }
    } else if (s.interact) {
      const night = this.env.hour < 5.5 || this.env.hour > 19.5;
      const w = [['herring', 60], ['cod', f.deep ? 32 : 0], ['eel', (night ? 12 : 4)]];
      let r = this.fishRoll() * w.reduce((a, [, n]) => a + n, 0), fish = 'herring';
      for (const [id, n] of w) { if (r < n) { fish = id; break; } r -= n; }
      if (this.inventory.add(fish, 1)) { f.caught++; this.audio.pickup(); this.ui.toast(`You land a ${ITEMS[fish].name.toLowerCase()}`, `Worth about ${ITEMS[fish].value} silver`); }
      else this.ui.toast('Satchel too heavy', 'The fish slips back into the water.');
      f.phase = 'wait'; f.t = 0; f.wait = 2 + Math.random() * 4;
    } else if (f.t > 1.1) {
      f.phase = 'wait'; f.t = 0; f.wait = 2 + Math.random() * 4; this.ui.toast('It got away', 'Pull as soon as the float dips.');
    }
    this.ui.prompt(f.phase === 'bite' ? 'Bite! Pull now' : 'Waiting for a bite… (stop)');
    return true;
  }

  sleep() {
    if (this.combat.threatened) { this.ui.toast('Not while you are being hunted'); return; }
    if (this.quests.stepIs('missing', 0)) { this.director.play('wake_raid'); return; }
    this.fadeThrough(() => {
      this.combat.health = 100;
      const h = this.env.hour;
      const wake = h >= 18 || h < 5 ? 6.5 : 18.0;
      this.env.advance((wake - h + 24) % 24);
      this.player.stamina = 100; this.env.update(0);
      this.npcs.settle(this.env, this.quests.holds());
      this.ui.toast(wake < 12 ? 'You sleep until morning' : 'You rest until evening');
      this.autoT = 1e9;
    });
  }

  waitHour() {
    if (this.combat.threatened) { this.ui.toast('Not while you are being hunted'); return; }
    this.fadeThrough(() => { this.env.advance(1); this.env.update(0); this.npcs.settle(this.env, this.quests.holds()); this.ui.toast('An hour passes', this.env.clock); });
  }

  fadeThrough(fn) {
    if (this.fading) return;
    this.fading = { t: 0, fn, done: false };
    $('fade').style.opacity = 1;
  }

  useItem(id) {
    const use = ITEMS[id].use;
    if (!use || !this.inventory.remove(id)) return;
    this.player.stamina = Math.min(100, this.player.stamina + use.stamina);
    this.player.exhausted = false;
    if (use.health) this.combat.health = Math.min(100, this.combat.health + use.health);
    if (use.wellFed) this.player.wellFed = use.wellFed;
    this.audio.pickup(); this.ui.toast(`You eat the ${ITEMS[id].name.toLowerCase()}`);
    this.openPanel('satchel');
  }

  dropItem(id) {
    if (!ITEMS[id].droppable || !this.inventory.remove(id)) return;
    const p = this.player, x = p.pos[0] + Math.sin(p.yaw) * 0.7, z = p.pos[2] + Math.cos(p.yaw) * 0.7;
    const blocked = [x, p.pos[1], z]; this.world.collision.resolve(blocked, 0.15, 0.5, 0.45);
    this.spawnPickup({ id: `drop${performance.now()}`, item: id, pos: [blocked[0], this.world.collision.groundAt(blocked[0], blocked[2], p.pos[1] + 0.5), blocked[2]] });
    this.audio.ui();
    this.openPanel('satchel');
  }

  objectiveTarget() {
    const cur = this.quests.current();
    const o = cur?.objectives.find((x) => !x.done);
    if (!o) return null;
    if (o.target.pos) return [o.target.pos[0], this.world.collision.height(...o.target.pos) + 2, o.target.pos[1]];
    if (o.target.npc) {
      const n = this.npcs.byId[o.target.npc];
      return [n.pos[0], n.pos[1] + (n.def.look === 'tam' ? 1.7 : 2.15), n.pos[2]];
    }
    const p = this.pickups.find((x) => x.id === o.target.pickup);
    return p ? [p.pos[0], p.pos[1] + 0.8, p.pos[2]] : null;
  }

  surface() {
    const p = this.player.pos;
    if (this.player.swimming || (p[1] < 0.12)) return 'water';
    if (interiorAt(this.world.interiors, p) || (p[2] > 16.4 && p[1] > 0.8)) return 'wood';
    if (p[1] < 0.9 && p[2] > 5) return 'sand';
    if (p[0] > -23 && p[0] < 31 && p[2] > -16 && (p[2] > 8.5 || roadDistance(p[0], p[2]) < 2.2)) return 'stone';
    return 'grass';
  }

  // ---------- menus ----------
  bindMenus() {
    document.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      this.audio.init(); this.audio.setVolumes(this.settings.volume, this.settings.music); this.audio.ui();
      lockLandscape();
      e.target.blur?.();
      const button = e.target.closest('[data-act]');
      if (act !== 'new') this.disarm();
      if (act === 'new') {
        // Starting over replaces the autosave, so ask once.
        const auto = this.saves.read('auto');
        if (auto && !auto.damaged && !button.dataset.armed) { button.dataset.armed = '1'; button.textContent = 'Tap again to start over'; return; }
        this.disarm(); this.newGame();
      } else if (act === 'continue') { const n = this.saves.newest(); if (n) this.loadSlot(n.slot); }
      else if (act === 'retry') { const n = this.saves.newest(); if (n) this.loadSlot(n.slot); else this.newGame(); }
      else if (act === 'resume' || act === 'close') this.closeOverlay();
      else if (act === 'quit') { this.autosave(); this.toTitle(); }
      else if (act === 'wait') { this.closeOverlay(); this.waitHour(); }
      else if (act === 'shoulder') { this.camera.shoulder *= -1; this.closeOverlay(); }
      else if (act === 'weather') { this.closeOverlay(); this.env.cycleWeather(); this.ui.toast('Weather', this.env.weather); }
      else this.openPanel(act);
    });
  }

  disarm() { const b = $('btn-new'); delete b.dataset.armed; b.textContent = 'New Game'; }

  savePanel(body, saving) {
    body.replaceChildren();
    if (!this.saves.persistent && !this.saves.cloud) body.append(Object.assign(document.createElement('p'), { textContent: 'This browser is blocking storage. Saves will last only until the page is closed or reloaded.' }));
    const why = saving ? this.saveBlocker() : null;
    if (why) body.append(Object.assign(document.createElement('p'), { textContent: why }));
    for (const slot of SLOTS) {
      if (saving && slot === 'auto') continue;
      const d = this.saves.read(slot), row = document.createElement('div'), info = document.createElement('div'), title = document.createElement('div'), sub = document.createElement('div'), b = document.createElement('button');
      row.className = 'slot'; title.className = 'item-name'; sub.className = 'muted';
      title.textContent = slot === 'auto' ? 'Autosave' : `Slot ${slot}`;
      sub.textContent = !d ? 'Empty' : d.damaged ? 'Damaged save' : `${d.place} · Day ${d.env.day} · ${d.inventory.silver} silver · ${new Date(d.savedAt).toLocaleString()}`;
      b.textContent = saving ? 'Save here' : 'Load';
      b.dataset.slot = slot;
      b.disabled = saving ? !!why : !d || !!d.damaged;
      b.onclick = () => {
        this.audio.ui();
        if (!saving) { this.loadSlot(slot); return; }
        if (d && !b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Overwrite?'; return; }
        this.saveTo(slot); this.savePanel(body, true);
      };
      info.append(title, sub); row.append(info, b); body.append(row);
    }
    if (!saving && this.mode !== 'title') body.append(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Loading discards anything since your last save.' }));
  }

  openPause() { this.mode = 'pause'; this.input.unlock(); this.ui.show('pause'); this.ui.show('panel', false); }

  closeOverlay() {
    if (!this.ui.cache.panelFromMenu && !$('panel').hidden) { this.ui.show('panel', false); this.mode = 'play'; this.input.lock(); return; }
    if (!$('panel').hidden) { this.ui.show('panel', false); return; }
    this.ui.show('pause', false); this.mode = 'play'; this.input.lock();
  }

  openPanel(name) {
    const fromMenu = ['settings', 'controls', 'credits', 'save', 'load'].includes(name);
    this.ui.cache.panelFromMenu = fromMenu;
    if (this.mode === 'play') { this.mode = 'panel'; this.input.unlock(); }
    this.panel = name;
    this.ui.show('panel');
    $('panel-title').textContent = { journal: 'Journal', satchel: 'Satchel', map: 'Map', save: 'Save Game', load: 'Load Game', settings: 'Settings', controls: 'Controls', credits: 'Credits', shop: SHOPS[this.shopId]?.title, ship: this.quests.has('astrid_joined') ? 'The Gull' : 'The Sea Wren', custom: this.customTitle }[name];
    const tabs = $('tabs');
    tabs.replaceChildren();
    if (!fromMenu && name !== 'shop' && name !== 'ship' && name !== 'custom') for (const [id, label] of [['journal', 'Journal'], ['satchel', 'Satchel'], ['map', 'Map']]) {
      const b = document.createElement('button'); b.textContent = label; b.dataset.act = id; if (id === name) b.className = 'on'; tabs.append(b);
    }
    const body = $('panel-body');
    if (name === 'shop') this.ui.shop(this.shopId, this.inventory, { buy: (i) => { this.shopBuy(this.shopId, i); this.openPanel('shop'); }, sell: (i, all) => { this.shopSell(this.shopId, i, all); this.openPanel('shop'); }, price: (i) => this.sellPrice(this.shopId, i) }, this.shopStock(this.shopId));
    else if (name === 'ship') this.shipPanel();
    else if (name === 'custom') { body.replaceChildren(); this.customBuilder(body); }
    else if (name === 'journal') this.ui.journal(this.quests, Object.entries(NOTES).filter(([f]) => this.quests.has(f)).map(([, t]) => t), (id) => { this.quests.tracked = id; this.openPanel('journal'); }, this.rep);
    else if (name === 'save' || name === 'load') this.savePanel(body, name === 'save');
    else if (name === 'satchel') this.ui.satchel(this.inventory, { wear: (id) => { this.combat.wear(id, this.inventory); this.openPanel('satchel'); }, use: (id) => this.useItem(id), drop: (id) => this.dropItem(id), equip: (id) => { this.combat.equip(id, this.inventory); this.openPanel('satchel'); } }, this.combat)
    else if (name === 'map') this.ui.map(this.player.pos, this.player.yaw, this.discovered, this.objectiveTarget(), this.mapHavens());
    else if (name === 'controls' && this.touch.enabled) body.innerHTML = '<div class="keys">' + [['Left side', 'Put a thumb down and push to move. A gentle push walks, a full push runs'], ['Drag', 'Drag the rest of the view to look around'], ['Pinch', 'Two fingers on the view change camera distance'], ['Prompt', 'Tap the prompt that appears to interact'], ['Sprint', 'Tap to switch on or off; it also switches off when you let go of the stick'], ['Jump / Crouch / Dodge', 'Buttons on the right'], ['Attack / Heavy', 'Strike. With the bow, hold Attack to draw and release to loose; drag elsewhere to aim'], ['Block', 'Hold. Pressing just before a blow lands staggers the attacker'], ['Lock', 'Keep the camera and Kael on one enemy'], ['Weapon', 'Next weapon you own, then put away'], ['Warning glint', 'White: block or dodge. Red: dodge, it cannot be blocked'], ['Dialogue', 'Tap the box to continue; tap a reply to choose it'], ['Shops', 'Choose the trade reply when talking to a merchant, then tap Buy or Sell'], ['Fishing', 'Buy a rod from Old Pell. Tap the prompt at a pier, tap again when the float dips. Move to stop'], ['Top bar', 'Menu, Journal, Bag, Map'], ['Menu', 'Save, load, wait an hour, swap shoulder, change weather, settings']].map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('') + '</div><p class="muted">With a keyboard, set Touch controls to Off in Settings to see the key list.</p>';
    else if (name === 'controls') body.innerHTML = '<div class="keys">' + [['W A S D', 'Move (camera-relative)'], ['Mouse', 'Look. Click the view to capture the cursor, or drag'], ['Arrow keys', 'Turn camera; Up/Down also move'], ['Wheel', 'Camera distance'], ['Shift', 'Sprint (uses stamina)'], ['Z', 'Toggle walk / run'], ['Space', 'Jump'], ['C', 'Crouch'], ['Q', 'Dodge roll'], ['E', 'Interact · advance dialogue'], ['Left click or X', 'Attack. With the bow, hold to draw and release to loose'], ['R or middle click', 'Heavy attack'], ['Right click or B', 'Hold to block. Press just before a blow lands to stagger the attacker'], ['F', 'Lock on to an enemy'], ['1 – 4', 'Sword, axe, spear, bow'], ['5 / H', 'Shield on or off / Draw or put away weapon'], ['Warning glint', 'White: block or dodge. Red: dodge, it cannot be blocked'], ['1 – 4 in dialogue', 'Choose a reply'], ['Shops', 'Choose the trade reply when talking to a merchant, then click Buy or Sell'], ['Fishing', 'Buy a rod from Old Pell. At a pier press E to cast and E again when the float dips. Move to stop'], ['V', 'Swap shoulder'], ['J / I / M', 'Journal / Satchel / Map'], ['T', 'Wait one hour'], ['G', 'Cycle weather (preview aid)'], ['Esc or P', 'Pause'], ['Gamepad', 'Sticks move and look · A jump · B dodge · X interact · RB attack · RT heavy · LB block · RS lock on · Y next weapon · LS sprint · D-pad: up draw/put away, down crouch, left shoulder, right map · Start pause']].map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('') + '</div>';
    else if (name === 'credits') body.innerHTML = '<p><strong>The Last Horizon</strong>, an original game.</p><p>Models, animation, sound and music in this build are generated by the game\'s own code. No third-party assets or libraries are used.</p><p class="muted">Built with Claude.</p>';
    else if (name === 'settings') this.settingsPanel(body);
  }

  settingsPanel(body) {
    body.replaceChildren();
    const row = (label, input) => { const d = document.createElement('label'); d.className = 'setting'; const s = document.createElement('span'); s.textContent = label; d.append(s, input); body.append(d); };
    const range = (key, min, max, step) => { const i = document.createElement('input'); i.type = 'range'; Object.assign(i, { min, max, step }); i.value = this.settings[key]; i.oninput = () => { this.settings[key] = +i.value; this.applySettings(); }; return i; };
    row('Look sensitivity', range('sensitivity', 0.3, 2.5, 0.1));
    row('Field of view', range('fov', 50, 78, 1));
    row('Sound volume', range('volume', 0, 1, 0.05));
    row('Music volume', range('music', 0, 1, 0.05));
    const vo = document.createElement('input'); vo.type = 'checkbox'; vo.checked = this.settings.voice !== false; vo.onchange = () => { this.settings.voice = vo.checked; if (!vo.checked) this.voice.stop(); this.applySettings(); };
    row('Voiced dialogue', vo);
    row('Voice volume', range('voiceVol', 0, 1, 0.05));
    const src = { clips: 'Recorded voice clips', 'clips+browser': "Recorded clips for some lines, your browser's speech voices for the rest", browser: "Your browser's speech voices (not recorded actors)", none: 'No voices available here: dialogue is text only' }[this.voice.source];
    const note = document.createElement('p'); note.className = 'muted'; note.textContent = 'Voice source: ' + src + '.'; body.append(note);
    const test = document.createElement('button'); test.textContent = 'Play a voice test';
    const info = document.createElement('p'); info.className = 'muted'; info.textContent = this.voice.status();
    test.onclick = () => { this.voice.test(); setTimeout(() => { info.textContent = this.voice.status(); }, 700); setTimeout(() => { info.textContent = this.voice.status(); }, 2500); };
    body.append(test, info);
    const inv = document.createElement('input'); inv.type = 'checkbox'; inv.checked = this.settings.invertY; inv.onchange = () => { this.settings.invertY = inv.checked; this.applySettings(); };
    row('Invert vertical look', inv);
    const q = document.createElement('select');
    for (const [v, t] of [['high', 'High'], ['medium', 'Medium'], ['low', 'Low (no shadows)']]) q.add(new Option(t, v));
    q.value = this.settings.quality; q.onchange = () => { this.settings.quality = q.value; this.applySettings(); };
    row('Graphics quality', q);
    const tm = document.createElement('select');
    for (const [v, t] of [['auto', 'Automatic'], ['on', 'On'], ['off', 'Off']]) tm.add(new Option(t, v));
    tm.value = this.settings.touch; tm.onchange = () => { this.settings.touch = tm.value; if (tm.value === 'off') this.sawTouch = false; this.applySettings(); };
    row('Touch controls', tm);
    const fps = document.createElement('input'); fps.type = 'checkbox'; fps.checked = this.settings.showFps; fps.onchange = () => { this.settings.showFps = fps.checked; this.applySettings(); };
    row('Show frame rate', fps);
    const auto = document.createElement('input'); auto.type = 'checkbox'; auto.checked = this.settings.autoRes; auto.onchange = () => { this.settings.autoRes = auto.checked; this.applySettings(); };
    row('Keep play smooth (soften picture when slow)', auto);
  }

  applySettings() {
    const s = this.settings, r = this.renderer;
    const q = { high: [1, 2048, true], medium: [0.8, 1024, true], low: [0.6, 1024, false] }[s.quality] || [1, 2048, true];
    if (!s.autoRes || this.lastQuality !== s.quality) { this.pace.scale = 1; this.pace.reset(); }
    this.lastQuality = s.quality; this.baseScale = q[0];
    r.renderScale = q[0] * this.pace.scale; r.shadowsOn = q[2]; r.drawDist = { high: 320, medium: 240, low: 170 }[s.quality] || 320;
    this.applyTouchMode();
    if (r.shadowSize !== q[1]) r.setShadowSize(q[1]);
    this.audio.setVolumes(s.volume, s.music);
    $('fps').hidden = !s.showFps;
    if (this.camera) this.camera.fovBase = s.fov;
    store.set(s);
  }

  applyTouchMode() {
    const mode = this.settings.touch;
    const on = mode === 'on' || (mode === 'auto' && (coarsePointer() || this.sawTouch));
    this.touch.setEnabled(on);
    this.input.touchMode = on;
    if (on) this.input.unlock();
  }

  // ---------- loop ----------
  handleUi(s) {
    if (this.mode === 'scene') { if (s.advance) this.director.advance(); return; }
    if (this.mode === 'dialogue') {
      for (let i = 0; i < 4; i++) if (s.keys.has('Digit' + (i + 1))) this.dialogue.choose(i);
      const focused = document.activeElement?.classList?.contains('choice') && (s.keys.has('Space') || s.keys.has('Enter'));
      if (s.advance && !focused) {
        if (s.gamepad && this.dialogue.active?.choices) this.dialogue.choose(this.padChoice || 0);
        else this.dialogue.advance();
      }
      const n = this.dialogue.active?.choices?.length;
      if (n && (s.padUp || s.padDown)) { this.padChoice = ((this.padChoice || 0) + (s.padDown ? 1 : n - 1)) % n; $('choices').children[this.padChoice]?.focus(); }
      return;
    }
    if (this.mode === 'play') {
      if (s.pause) this.openPause();
      else if (s.journal) this.openPanel('journal');
      else if (s.satchel) this.openPanel('satchel');
      else if (s.map) this.openPanel('map');
    } else if (this.mode === 'panel') {
      if (s.pause || (s.journal && this.panel === 'journal') || (s.map && this.panel === 'map') || (s.satchel && this.panel === 'satchel')) this.closeOverlay();
      else if (s.journal) this.openPanel('journal'); else if (s.map) this.openPanel('map'); else if (s.satchel) this.openPanel('satchel');
    } else if (this.mode === 'pause' && s.pause) this.closeOverlay();
  }

  /** Advance the simulation by dt using an input snapshot. */
  update(dt, s) {
    this.time += dt;
    this.handleUi(s);
    const playing = this.mode === 'play', frozen = this.mode === 'pause' || this.mode === 'panel';
    const p = this.player;
    if (this.fading) {
      this.fading.t += dt;
      if (!this.fading.done && this.fading.t > 0.95) { this.fading.fn(); this.fading.done = true; $('fade').style.opacity = 0; }
      if (this.fading.t > 1.7) this.fading = null;
    }
    if (frozen) return;

    if (this.mode !== 'title') {
      if (playing) {
        const k = this.settings.sensitivity;
        this.camera.rotate(s.look[0] * k, s.look[1] * k * (this.settings.invertY ? -1 : 1));
        if (s.zoom) this.camera.zoom(s.zoom);
        if (s.shoulder) this.camera.shoulder *= -1;
        if (s.wait) this.waitHour();
        if (s.weather) { this.env.cycleWeather(); this.ui.toast('Weather', this.env.weather); }
      }
      const idle = { move: [0, 0], look: [0, 0], keys: new Set() };
      const active = playing && !this.fading && !this.combat.dead;
      if (this.mode === 'scene' || this.mode === 'dialogue' || this.combat.dead) { if (this.riding.mounted) this.riding.dismount(true); if (this.sailing.active) this.sailing.leave(); if (this.dinghy.active) this.dinghy.leave(true); if (this.mode === 'scene' || this.combat.dead) this.sailing.deck = false; }
      const sailing = this.sailing.active || !!this.sailing.berth;
      if (playing && active && s.horse && !sailing && !this.dinghy.active) this.riding.toggle();
      const rowing = this.dinghy.active;
      const mounted = !!this.riding.mounted || sailing || this.sailing.deck || rowing;
      const c = this.mode === 'dialogue' || mounted ? {} : this.combat.control(dt, active ? s : idle, p, this.camera, this.inventory);
      this.camera.mounted = !!this.riding.mounted; this.camera.sailing = sailing;
      if (mounted) p.interactTimer = 0; else p.update(dt, active ? s : idle, this.camera.yaw, c);
      if (this.mode !== 'scene') this.riding.update(dt, active ? s : idle, this.camera.yaw); else this.riding.update(dt, idle, this.camera.yaw);
      this.sailing.update(dt, active ? s : idle);
      this.dinghy.update(dt, active ? s : idle);
      this.companions.update(dt, this.player, active);
      this.settlement.update(dt, this.player, this.player.pos);
      this.sailHud(dt, sailing);
      this.rep.tickDay(this.env.day); $('t-horse').hidden = !this.riding.ownedList.length;
      if (this.mode !== 'dialogue' && this.mode !== 'scene') this.combat.update(dt, p, { night: this.env.hour < 5.5 || this.env.hour > 19.8, noticeMul: this.rep.noticeMul });
      this.updateDummy(dt);
      this.flash = Math.max(0, this.flash - dt * 2.2);
      if (this.combat.dead) {
        this.deathT = (this.deathT || 0) + dt;
        if (this.mode === 'play' && this.deathT > 1.8) {
          this.mode = 'dead'; this.input.unlock(); this.ui.show('death');
          const n = this.saves.newest();
          $('death-note').textContent = n ? `Your last save: ${n.data.place}, day ${n.data.env.day}.` : 'No save was found.';
        }
      } else if (playing) {
        this.autoT += dt;
        if (this.autoT > 90 && !this.fading) this.autosave();
      }
      for (const e of p.events.splice(0)) {
        if (e === 'splash') this.audio.splash();
        else if (e === 'land') this.audio.footstep(this.surface(), 1.4);
        else this.audio.burst(600, 0.18, 0.08);
      }
    }
    if (this.mode !== 'dialogue' && this.mode !== 'scene') this.env.update(dt); else this.env.update(0);
    while (this.queue.length && this.mode !== 'title') this.quests.start(this.queue.shift());

    const holds = this.quests.holds();
    const focus = this.mode === 'title' ? [0, 2, 12] : p.pos;
    if (this.mode !== 'scene') this.npcs.update(dt, this.env, holds, this.mode === 'title' ? { pos: [999, 0, 999] } : p, focus);

    for (const d of this.world.doors) {
      d.npcNear = Math.max(0, (d.npcNear || 0) - dt);
      const open = d.open || d.npcNear > 0;
      d.angle = damp(d.angle, open ? 1.85 : 0, 6, dt);
      d.leaf.rotation[1] = d.yaw + d.angle;
      const inDoorway = dist2d(d.pos[0], d.pos[2], p.pos[0], p.pos[2]) < 0.6;
      d.blocker.disabled = d.angle > 0.7 || (d.blocker.disabled && inDoorway);
    }
    for (const f of this.world.floaters) {
      f.node.position[1] = f.y + Math.sin(this.time * 0.9 + f.phase) * f.amp;
      f.node.rotation[2] = Math.sin(this.time * 0.7 + f.phase) * f.amp * 0.22;
      f.node.rotation[0] = Math.sin(this.time * 0.55 + f.phase * 2) * f.amp * 0.12;
    }

    const indoors = this.mode !== 'title' ? interiorAt(this.world.interiors, p.pos) : null;
    this.indoors = indoors;
    if (this.mode === 'title') {
      const a = Math.sin(this.time * 0.045) * 0.28;
      this.titleCam = { eye: [-27 + a * 9, 8.2, 38 + a * 3], target: [3 + a * 2, 2.2, 6], fov: (52 * Math.PI) / 180 };
    } else {
      this.camera.aiming = this.combat.bow > 0; this.camera.fighting = this.combat.inCombat;
      this.camera.update(dt, p, !!indoors);
      this.director.update(dt); this.director.applyCamera(this.camera);
      this.playerRig.root.position = [p.pos[0], p.pos[1] + (this.riding.mounted ? RIDER_Y : 0), p.pos[2]];
      this.playerRig.root.rotation[1] = p.yaw;
      const pose = this.combat.playerPose();
      this.playerAnim.update(dt, { state: this.combat.dead ? 'idle' : this.fishing ? 'fish' : p.state, speed: this.combat.dead ? 0 : p.speed, vy: p.vy, rollT: p.rollT, combat: pose });
      this.combat.playerGear.pose(this.playerAnim.pose, pose?.kind === 'block' || pose?.kind === 'attack');
      this.drawFishing();
      this.playerRig.root.visible = this.camera.headDistance > 1.05;
    }

    this.dialogue.update(dt);
    if (this.mode === 'play') { this.quests.tick(); this.director.tick(); }

    if (this.mode === 'play') {
      const fished = this.fishing && this.updateFishing(dt, s);
      const ridden = !!this.riding.mounted, sailing = this.sailing.active, rowing = this.dinghy.active;
      if (sailing) {
        this.interactions.current = null;
        const port = this.sailing.moorTarget();
        this.ui.prompt((port ? `Moor at ${PORTS[port].name}` : 'Hail the crew') + '  ·  Space: leave the helm');
        if (s.jump && !this.fading) this.sailing.stepAway();
        else if (s.interact && !this.fading) { if (port) this.sailing.startBerth(port); else this.sailing.hail(); }
      } else if (rowing) {
        this.interactions.current = null;
        this.ui.prompt('Step out (E, near a shore or pier)  ·  W/S row, A/D turn');
        if (s.interact && !this.fading) this.dinghy.leave();
      } else if (this.sailing.berth) this.ui.prompt(null);
      const it = sailing || rowing || this.sailing.berth ? null : ridden ? ((this.interactions.current = null), null) : fished || this.combat.inCombat || this.combat.dead ? ((this.interactions.current = null), null) : this.interactions.update(p);
      if (sailing || rowing || this.sailing.berth) { /* prompt set above */ }
      else if (ridden) this.ui.prompt(`Y to dismount from ${this.riding.mounted.name}`);
      else if (!fished) this.ui.prompt(it && !this.fading && !p.swimming && p.grounded ? it.label : null);
      if (s.interact && it && !this.fading && !p.swimming && p.grounded) it.run();
      for (const l of LOCATIONS) {
        if (dist2d(p.pos[0], p.pos[2], l.pos[0], l.pos[1]) >= l.radius) continue;
        if (!this.discovered.has(l.id)) { this.discovered.add(l.id); this.ui.banner(l.name); if (l.secret) this.ui.toast('Hidden place found', l.name); this.exploreCheck(); }
        break;
      }
    }
  }

  /** Pay each exploration milestone once, when enough places have been found. */
  exploreCheck() {
    for (const r of EXPLORE_REWARDS) {
      const flag = `explore_${r.n}`;
      if (this.discovered.size >= r.n && !this.quests.has(flag)) {
        this.quests.set(flag); this.inventory.silver += r.silver; this.audio.coin();
        this.ui.toast(`Explorer: ${r.n} places found`, `${r.text} +${r.silver} silver`, 6000);
      }
    }
  }

  /** Story objects that do more than show text. Returns true when it handled the examine. */
  storyExamine(x) {
    const q = this.quests;
    if (storyExamine2(this, x)) return true;
    if (x.id === 'chest' && q.has('got_key') && !q.has('opened_chest')) {
      q.set('opened_chest');
      this.inventory.silver += 12; this.audio.coin();
      const g = this.dialogueContext().give; g('chart');
      this.ui.toast("Daren's Sea Chest", "A purse of Westmere silver (12), a chart with a cove circled, and a letter in Daren's hand: \"If you are reading this, I was right about the road and wrong about everything else. Find Astrid at the Old Light. Do not trust a blue tabard, or a kind man with a ledger. I am sorry I let you carry the nails.\"", 16000);
      return true;
    }
    if (x.id === 'chest' && q.has('opened_chest')) { this.ui.toast("Daren's Sea Chest", 'Empty now, but for the smell of tar and the shape of a man who packed in a hurry.'); return true; }
    if (x.id === 'tooth_chest') {
      if (q.stepIs('northern_passage', 2) && !q.has('got_case')) { q.set('got_case'); this.director.play('accord_read'); }
      else this.ui.toast("The Keeper's Chest", q.has('got_case') ? 'Empty now. The Accord is in your keeping.' : 'Locked. Clear the station first, and see what Daren left.');
      return true;
    }
    if (x.id === 'strongbox') {
      if (q.stepIs('merchants_deal', 1)) {
        this.dialogueContext().give('ledger');
        this.ui.toast("The Captain's Strongbox", 'Forced open, with a damp pay-book inside, bound in oilcloth. Page after page of the same three seals, and the same broker.', 10000);
        q.set('got_ledger');
      } else this.ui.toast("The Captain's Strongbox", q.has('got_ledger') ? 'Empty now.' : 'Iron-bound and locked. You have no reason to break it open yet.');
      return true;
    }
    return false;
  }

  /** The straw figure rocks when struck, so swings and timing can be tried safely. */
  updateDummy(dt) {
    const d = this.dummy, a = this.combat.attack;
    d.t = Math.max(0, d.t - dt);
    if (a && a !== d.last && a.t >= a.def.windup && a.t <= a.def.windup + a.def.active && this.combat.inArc(this.player, this.player.yaw, a.def.reach, a.def.arc, [d.pos[0], this.player.pos[1], d.pos[1]], 0.3)) {
      d.last = a; d.t = 0.5; this.audio.combat('hit', 0.8); this.combat.burst([d.pos[0], this.player.pos[1] + 1.1, d.pos[1]], [0.85, 0.72, 0.35], 10);
      this.ui.toast(a.def.heavy ? 'Heavy hit' : 'Hit', `${a.def.dmg} damage on the straw man`, 1600);
    }
  }

  hudFight() {
    const c = this.combat, p = this.player, w = this.canvas.clientWidth, h = this.canvas.clientHeight, foes = [];
    if (this.mode === 'play') for (const e of c.enemies) {
      if (!e.alive || dist2d(e.pos[0], e.pos[2], p.pos[0], p.pos[2]) > 24) continue;
      const mark = e.state === 'alert' ? '?' : e.state === 'search' ? '…' : null;
      if (!mark && !e.engaged && e !== c.lock && e.hp >= e.def.hp) continue;
      const s = this.renderer.project([e.pos[0], e.pos[1] + 2.35, e.pos[2]]);
      if (s.behind || s.x < 0 || s.x > w || s.y < 0 || s.y > h) continue;
      foes.push({ x: Math.round(s.x), y: Math.round(s.y), name: e.name, hp: clamp(e.hp / e.def.hp, 0, 1), mark, locked: e === c.lock, dist: dist2d(e.pos[0], e.pos[2], p.pos[0], p.pos[2]) });
    }
    // Name only one enemy (the locked one, else the nearest): several names in a crowd became an unreadable pile.
    const named = foes.find((f) => f.locked) || foes.reduce((a, f) => (!a || f.dist < a.dist ? f : a), null);
    for (const f of foes) f.label = f === named ? f.name : '\u00a0';
    let label = '';
    if (c.weapon) label = `${c.armor ? 'Jerkin · ' : ''}${WEAPONS[c.weapon].name}${c.shield && WEAPONS[c.weapon].shield ? ' + shield' : ''}${c.weapon === 'bow' ? ` · ${this.inventory.count('arrows')} arrows` : ''}${c.drawn ? '' : ' (put away)'}`;
    this.ui.fight({ health: Math.round(c.health), weapon: label, foes, crosshair: this.mode === 'play' && c.bow > 0, flash: Math.max(this.flash * 0.9, c.health < 30 && !c.dead ? 0.35 : 0).toFixed(2) });
    $('touch').classList.toggle('unarmed', !c.weapon);
  }

  activeLights(focus) {
    const u = this.env.uniforms, out = [];
    for (const l of this.world.lights) {
      let k = l.night ? u.glow : 1;
      if (k < 0.03) continue;
      const d = Math.hypot(l.pos[0] - focus[0], l.pos[2] - focus[2]);
      if (d > 48) continue;
      if (l.flicker) k *= 1 + Math.sin(this.time * 11 + l.pos[0]) * l.flicker * 0.6 + Math.sin(this.time * 23 + l.pos[2]) * l.flicker * 0.4;
      // Interior lights belong to their room; keep them from bleeding through walls outdoors.
      if (l.interior && this.indoors?.id !== l.interior) k *= 0.7;
      out.push({ pos: l.pos, radius: l.radius, color: l.color.map((c) => c * k), score: d - (l.interior && this.indoors?.id === l.interior ? 100 : 0) });
    }
    return out.sort((a, b) => a.score - b.score);
  }

  render() {
    const title = this.mode === 'title';
    const cam = title ? this.titleCam : this.camera;
    if (!cam) return;
    const focus = title ? [-4, 1.2, 14] : this.player.pos;
    const env = { ...this.env.uniforms };
    if (this.indoors) { env.skyAmbient = env.skyAmbient.map((v) => v * 0.62); env.groundAmbient = env.groundAmbient.map((v) => v * 0.8); }
    this.renderer.render(this.world.root, cam, env, this.activeLights(focus), this.particles || [], focus, this.time);

    if (!title) {
      const p = this.player;
      this.ui.hud({ stamina: Math.round(p.stamina), exhausted: p.exhausted, wellFed: p.wellFed > 0, silver: this.inventory.silver, clock: this.env.clock, period: this.env.period, day: this.env.day, weather: this.env.weather });
      this.ui.objective(this.quests.current());
      this.ui.minimap(p.pos, p.yaw, this.discovered, this.mode === 'play' && !this.combat.inCombat ? this.objectiveTarget() : null, this.time);
      this.hudFight();
      const t = this.mode === 'play' && !this.combat.inCombat ? this.objectiveTarget() : null; // no waypoint over a fight
      const d = t ? dist2d(t[0], t[2], p.pos[0], p.pos[2]) : 0;
      this.ui.marker(t && d > 2.8 ? this.renderer.project(t) : null, d, this.canvas.clientWidth, this.canvas.clientHeight);
    }
  }

  audioMix() {
    const p = this.mode === 'title' ? [0, 1, 14] : this.player.pos, near = (x, z, r) => clamp(1 - dist2d(p[0], p[2], x, z) / r, 0, 1);
    const tav = this.indoors?.id === 'tavern', h = this.env.hour;
    return {
      sea: smooth(-24, 22, p[2]), forest: smooth(-18, -48, p[2]), hour: h, fog: this.env.fogAmount, indoors: !!this.indoors,
      murmur: tav ? (h >= 17 || h < 1 ? 1 : 0.4) : h > 8 && h < 18 ? near(0, 4, 18) * 0.4 : 0,
      fire: Math.max(near(20.6, -6.5, 10) * (tav ? 1 : 0.2), near(-16, -4, 9) * 0.8, near(25.2, -63.2, 11)),
      combat: this.mode !== 'title' && this.combat.inCombat && !this.combat.dead,
    };
  }

  tickAmbient(dt) {
    const base = this.ambient.update(dt, this.time, this.mode === 'title' ? [0, 0, 8] : this.player.pos, this.env);
    this.particles = this.mode === 'title' ? base : this.combat.particles().concat(base);
  }

  frame(now) {
    const raw = (now - this.last) / 1000;
    this.last = now;
    const dt = clamp(raw, 0.001, 0.05);
    this.fps = this.fps * 0.95 + (1 / Math.max(raw, 0.001)) * 0.05;
    if (!this.manual) {
      this.update(dt, this.touch.apply(this.input.poll(dt)));
      if (this.mode !== 'pause' && this.mode !== 'panel') this.tickAmbient(dt);
      this.audio.update(dt, this.audioMix());
    }
    this.touch.show(this.mode === 'play' && !this.fading && !this.combat.dead);
    if (this.settings.autoRes && !this.manual && this.mode === 'play' && this.pace.frame(raw)) this.renderer.renderScale = this.baseScale * this.pace.scale;
    if (this.settings.showFps) this.ui.setText('fps', `${Math.round(this.fps)} fps · ${Math.round(this.pace.scale * 100)}% sharpness · ${this.renderer.stats.draws} draws`);
    this.render();
    requestAnimationFrame((t) => this.frame(t));
  }
}

const BOOT_TIPS = [
  'At the helm: W and S raise or lower the sail, A and D steer.',
  'Press Space at the helm to step onto the deck. Run to the rail and jump to dive in.',
  'The Journal lists every chapter and what to do next.',
  'Honor, Fear and Influence change who will deal with you.',
  'Astrid fights beside you. Treat her well and she will stay.',
  'Daren\'s Cove grows with the food and timber you bring it.',
];
{ const tip = document.getElementById('boot-tip'); if (tip) tip.textContent = BOOT_TIPS[Math.floor(Math.random() * BOOT_TIPS.length)]; }
// Building the world blocks the page for a while, so let the boot art paint first, then build.
function startGame() {
  watchOrientation(); bootView();
try {
  const bootStart = performance.now();
  const game = new Game();
  window.__game = game; // used by the automated playtest
  game.debug = { NODES, links, findPath, nearestNode, interiorAt, LOCATIONS, EXAMINE, SHOPS, terrainHeight, NORTH };
  // Show the boot art for a moment so it can be seen; skipped under automation so tests are not delayed.
  const boot = $('loading'), hold = (!navigator.webdriver || /[?&]boot/.test(location.search)) ? Math.max(1300, 2300 - (performance.now() - bootStart)) : 0;
  // Keep the art up while the player is pinching or dragging it (until 2.5 s after the last touch, at most 20 s).
  const t0 = performance.now(), leave = () => {
    if (hold && performance.now() - bootBusy < 2500 && performance.now() - t0 < 20000) return setTimeout(leave, 400);
    boot.classList.add('out'); setTimeout(() => { boot.hidden = true; }, hold ? 650 : 0);
  };
  setTimeout(leave, hold);
  if (!hold) boot.hidden = true;
} catch (err) {
  console.error(err);
  const boot = $('loading'), msg = $('boot-msg');
  boot.classList.add('failed'); if (msg) { msg.classList.add('error'); msg.textContent = 'The game could not start: ' + err.message; }
  else boot.textContent = 'The game could not start: ' + err.message;
}
}
requestAnimationFrame(() => setTimeout(startGame, 40));
