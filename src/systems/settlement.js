// Daren's Cove: a small buildable settlement on Gull Isle. Claim the land, choose a building for each fixed plot, pay in silver and
// materials, help with the labour, welcome villagers and give them jobs. It grows through four stages and the cove changes with it.
import { GeoBuilder } from '../engine/geometry.js';
import { Node } from '../engine/scene.js';
import { buildCharacter } from '../characters/rig.js';
import { Animator } from '../characters/animator.js';
import { LOOKS } from '../data/appearances.js';
import { ITEMS } from '../data/items.js';
import { COVE } from '../data/sea.js';
import { PAL } from '../world/props.js';
import * as P from '../world/props.js';
import { house, gableRoof } from '../world/buildings.js';
import { rowboat, DECK_Y } from '../world/harbour.js';
import { dampAngle, damp, dist2d } from '../core/math.js';
import { PLOTS, BUILDINGS, ROLES, VILLAGERS, NODES, NODE_YIELD, RECIPES, TRADES, STOCK_BASE_CAP, STOCK_PER_WAREHOUSE, START_STOCK, STAGES, VILLAGER_LINES } from '../data/settlement.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const costText = (c) => Object.entries(c).map(([k, v]) => `${v} ${k}`).join(', ');
const PLAZA = [COVE.x, COVE.z + 2];
const LEDGER = [COVE.x, COVE.z - 3];

export class Settlement {
  constructor(game) {
    this.game = game;
    this.root = new Node(); game.world.root.add(this.root);
    this.vis = {};            // plotId -> { marker, scaff, scaffStep, built:{ type, node, colliders } }
    this.decor = [];          // [{ stage, node, light? }]
    this.lightsOn = [];
    this.villagers = [];      // live villager actors
    this.reset();
  }

  // ---------- state ----------
  reset() {
    this.claimed = false; this.stock = { ...START_STOCK }; this.plots = {}; this.pop = []; this.stage = 0; this.starve = 0; this.stamp = null; this.nodeDay = {}; this.seen = [];
    this.clearVisuals();
  }
  clearVisuals() {
    for (const k of Object.keys(this.vis)) { const v = this.vis[k]; if (v.marker) v.marker.visible = false; this.dropScaffold(k); this.dropBuilt(k); }
    for (const d of this.decor) { this.root.remove(d.node); }
    this.decor = [];
    for (const l of this.lightsOn) { const i = this.game.world.lights.indexOf(l); if (i >= 0) this.game.world.lights.splice(i, 1); }
    this.lightsOn = [];
    for (const v of this.villagers) this.root.remove(v.rig.root);
    this.villagers = [];
  }
  get env() { return this.game.env; }
  get cap() { return STOCK_BASE_CAP + STOCK_PER_WAREHOUSE * this.count('warehouse'); }
  get housing() { return this.count('house') * 2; }
  get silver() { return this.game.inventory.silver; }
  count(type) { return Object.values(this.plots).filter((p) => p.type === type && p.done).length; }
  get buildingCount() { return Object.values(this.plots).filter((p) => p.done).length; }
  role(r) { return this.pop.filter((v) => v.role === r).length; }
  stampNow() { return this.env.day * 24 + this.env.hour; }
  get unlocked() { return this.game.quests.has('astrid_joined'); }
  canAfford(cost) { return Object.entries(cost).every(([k, v]) => (k === 'silver' ? this.silver : this.stock[k] || 0) >= v); }
  pay(cost) { for (const [k, v] of Object.entries(cost)) { if (k === 'silver') this.game.inventory.silver -= v; else this.stock[k] -= v; } }
  addStock(res, n) { const before = this.stock[res] || 0; this.stock[res] = Math.min(this.cap, before + n); return this.stock[res] - before; }

  // ---------- claiming ----------
  claim() {
    if (this.claimed) return;
    const g = this.game;
    this.claimed = true; this.stamp = this.stampNow(); this.stage = 0;
    g.quests.set('cove_claimed');
    g.companions?.like('astrid', 4);
    g.ui.toast("Daren's Cove is yours", 'Choose a plot and a building, then help with the labour. Gather timber and stone along the shelf.', 9000);
    this.rebuildVisuals();
  }

  // ---------- visuals ----------
  mesh(fn, x, y, z, yaw) {
    const g = new GeoBuilder(); g.at(x, y, z, yaw, fn);
    return this.root.add(new Node(this.game.renderer.mesh(g.build())));
  }
  groundY(x, z) { return this.game.world.collision.height(x, z); }
  rebuildVisuals() {
    for (const p of PLOTS) {
      const st = this.plots[p.id], v = (this.vis[p.id] ||= {});
      if (!v.marker) v.marker = this.mesh((g) => { for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.box(sx * 2.2, 0.45, sz * 2.2, 0.1, 0.9, 0.1, PAL.woodDark); } g.box(-2.2, 1.0, -2.2, 0.5, 0.28, 0.04, PAL.cloth); }, p.x, this.groundY(p.x, p.z) - 0.05, p.z, p.yaw);
      v.marker.visible = this.claimed && !st;
      if (st?.done) { this.dropScaffold(p.id); this.showBuilt(p); } else { this.dropBuilt(p.id); if (st) this.showScaffold(p); else this.dropScaffold(p.id); }
    }
    this.applyStage(true);
    this.syncVillagers();
  }
  dropScaffold(id) { const v = this.vis[id]; if (v?.scaff) { this.root.remove(v.scaff); v.scaff = null; v.scaffStep = -1; } }
  dropBuilt(id) { const v = this.vis[id]; if (v?.built) { this.root.remove(v.built.node); for (const c of v.built.colliders) c.disabled = true; v.built = null; } }
  showScaffold(p) {
    const st = this.plots[p.id], B = BUILDINGS[st.type], v = this.vis[p.id], step = Math.min(8, Math.floor((st.progress / B.hours) * 9));
    if (v.scaffStep === step && v.scaff) return;
    if (v.scaff) this.root.remove(v.scaff);
    const [w, d] = B.size, h = 0.4 + (step / 8) * 2.3;
    v.scaff = this.mesh((g) => {
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(sx * w / 2, 1.4, sz * d / 2, 0.14, 2.8, 0.14, PAL.woodDark);
      g.box(0, 2.8, -d / 2, w, 0.12, 0.12, PAL.wood); g.box(0, 2.8, d / 2, w, 0.12, 0.12, PAL.wood);
      g.box(0, 0.12, 0, w, 0.2, d, PAL.stoneDark);
      if (step > 0) { g.box(0, h / 2 + 0.2, -d / 2, w - 0.2, h, 0.12, PAL.plank); g.box(-w / 2, h / 2 + 0.2, 0, 0.12, h, d - 0.2, PAL.plank); g.box(w / 2, h / 2 + 0.2, 0, 0.12, h, d - 0.2, PAL.plank); }
      if (step > 4) g.box(0, h / 2 + 0.2, d / 2, w - 0.2, h, 0.12, PAL.plank);
    }, p.x, this.groundY(p.x, p.z) - 0.1, p.z, p.yaw);
    v.scaffStep = step;
  }
  showBuilt(p) {
    const st = this.plots[p.id], v = this.vis[p.id];
    if (v.built?.type === st.type) return;
    this.dropBuilt(p.id);
    const y = this.groundY(p.x, p.z) - 0.15, col = this.game.world.collision, colliders = [];
    const box = (w, d, h, ox = 0, oz = 0) => colliders.push(col.box(p.x + ox, p.z + oz, w, d, y - 1, y + h, p.yaw, { noStand: true }));
    let node;
    const T = st.type;
    if (T === 'house') { node = this.mesh((g) => { house(g, { w: 5, d: 4.4, wall: PAL.plasterWarm, roof: PAL.thatch }); }, p.x, y, p.z, p.yaw); box(5.2, 4.6, 3); }
    else if (T === 'workshop') { node = this.mesh((g) => { house(g, { w: 5.6, d: 4.6, wall: PAL.woodLight, roof: PAL.shingle }); g.at(3.8, 0.2, 0.5, 0.3, () => P.woodpile(g)); g.at(-3.6, 0.2, 1.6, 0, () => P.table(g, 1.6, 0.8)); }, p.x, y, p.z, p.yaw); box(5.8, 4.8, 3); }
    else if (T === 'smithy') { node = this.mesh((g) => { house(g, { w: 5.4, d: 4.6, wall: PAL.stone, roof: PAL.slate }); g.at(3.7, 0.2, 1.8, 0.4, () => P.anvil(g)); }, p.x, y, p.z, p.yaw); box(5.6, 4.8, 3); }
    else if (T === 'warehouse') { node = this.mesh((g) => { house(g, { w: 6.4, d: 5, wall: PAL.wood, roof: PAL.slate }); g.at(-4.2, 0.2, 2.6, 0.2, () => P.crate(g, 0.8)); g.at(-4.3, 0.2, 1.4, 0, () => P.barrel(g)); g.at(4.2, 0.2, 2.4, 0, () => P.barrel(g)); }, p.x, y, p.z, p.yaw); box(6.6, 5.2, 3); }
    else if (T === 'farm') {
      node = this.mesh((g) => {
        for (let r = 0; r < 4; r++) { g.box(0, 0.12, -2 + r * 1.3, 4.6, 0.24, 0.8, 0x5a4330); for (let i = 0; i < 9; i++) g.box(-2 + i * 0.5, 0.42, -2 + r * 1.3, 0.22, 0.4, 0.22, r % 2 ? PAL.leaf : 0xb8a24a); }
        g.at(0, 0, 3.1, 0, () => P.fence(g, 5.6)); g.at(0, 0, -3.1, 0, () => P.fence(g, 5.6));
        g.box(2.8, 1.0, 0, 0.1, 2.0, 0.1, PAL.woodDark); g.box(2.8, 1.7, 0, 1.1, 0.1, 0.1, PAL.woodDark); g.blob(2.8, 2.2, 0, 0.22, 0.22, 0.22, PAL.thatch);
      }, p.x, y + 0.1, p.z, p.yaw); box(0.3, 0.3, 0.3, 2.8, 0);
    } else if (T === 'market') {
      node = this.mesh((g) => { g.at(-1.7, 0, 0, 0, () => P.marketStall(g, 0x3c6e84, true)); g.at(1.7, 0, 0, 0, () => P.marketStall(g, PAL.cloth, true)); }, p.x, y, p.z, p.yaw); box(6, 1.8, 2);
    } else if (T === 'dock') {
      node = this.mesh((g) => {
        for (let x = -4.6; x < 4.6; x += 0.42) g.box(x + 0.2, DECK_Y - 0.06 - (y + 0.15), 0, 0.38, 0.12, 2.6, Math.round(x * 3) % 3 ? PAL.plank : PAL.wood);
        for (const x of [-4.2, 0, 4.2]) for (const z of [-1.2, 1.2]) g.cyl(x, -3.4 - (y + 0.15), z, 0.18, 0.16, DECK_Y + 3.8 - 0.4, 7, PAL.woodDark);
        g.at(-1.5, DECK_Y - (y + 0.15), -2.4, 0, () => P.netRack(g));
      }, p.x, y + 0.15, p.z, 0);
      colliders.push(col.box(p.x, p.z, 9.2, 2.6, DECK_Y - 0.3, DECK_Y, 0, { noCamera: true }));
      const boat = this.root.add(new Node(this.game.renderer.mesh(rowboat(0x6b4f3a)))); boat.position = [p.x + 3.5, 0.02, p.z + 3.4]; boat.rotation = [0, 0.2, 0.03];
      const inner = node; node = new Node(); node.add(inner); node.add(boat); this.root.remove(inner); this.root.add(node);
    }
    const sm = ['house', 'workshop', 'smithy'].includes(T);
    if (sm && this.game.world.emitters) { /* chimneys already smoke through the world emitter list only for static houses; none added at runtime */ }
    v.built = { type: T, node, colliders };
  }

  /** Stage dressing: lamps, a well and banner, a bonfire and watch post. Added as the settlement grows. */
  applyStage(force) {
    const s = this.stage;
    if (!force && this.decor.length) return;
    for (const d of this.decor) this.root.remove(d.node);
    this.decor = [];
    for (const l of this.lightsOn) { const i = this.game.world.lights.indexOf(l); if (i >= 0) this.game.world.lights.splice(i, 1); }
    this.lightsOn = [];
    if (!this.claimed) return;
    const add = (fn, x, z, yaw = 0) => { const n = this.mesh(fn, x, this.groundY(x, z) - 0.05, z, yaw); this.decor.push({ node: n }); return n; };
    const lamp = (x, z) => { add((g) => P.lanternPost(g), x, z); const l = { pos: [x + 0.48, this.groundY(x, z) + 2.2, z], color: [1.35, 0.76, 0.32], radius: 10, night: true, flicker: 0.08 }; this.game.world.lights.push(l); this.lightsOn.push(l); };
    add((g) => { g.box(0, 0.9, 0, 0.14, 1.8, 0.14, PAL.woodDark); g.box(0, 1.55, 0.08, 1.1, 0.7, 0.06, PAL.plank); g.box(0, 1.55, 0.12, 0.9, 0.5, 0.02, PAL.clothCream); }, LEDGER[0], LEDGER[1], Math.PI);
    if (s >= 1) { lamp(COVE.x - 3.5, COVE.z - 8); lamp(COVE.x + 3.5, COVE.z - 8); for (const x of [-3.2, 3.2]) add((g) => P.fence(g, 6), COVE.x + x, COVE.z - 11, Math.PI / 2); }
    if (s >= 2) {
      lamp(COVE.x - 3.5, COVE.z + 4); lamp(COVE.x + 3.5, COVE.z + 4);
      add((g) => { g.cyl(0, 0, 0, 0.8, 0.8, 0.75, 10, PAL.stone); g.cyl(0, 0.2, 0, 0.55, 0.55, 0.56, 10, 0x223a47); g.box(-0.7, 1.4, 0, 0.1, 1.4, 0.1, PAL.woodDark); g.box(0.7, 1.4, 0, 0.1, 1.4, 0.1, PAL.woodDark); g.box(0, 2.1, 0, 1.6, 0.1, 0.12, PAL.woodDark); }, COVE.x + 5, COVE.z - 1);
      add((g) => { g.box(0, 2.2, 0, 0.14, 4.4, 0.14, PAL.woodDark); g.box(0.6, 3.9, 0, 1.1, 0.8, 0.04, PAL.clothBlue); g.box(0.6, 3.9, 0, 0.9, 0.1, 0.05, PAL.cloth); }, COVE.x - 5, COVE.z - 1);
    }
    if (s >= 3) {
      add((g) => { g.box(0, 1.2, 0, 2.2, 2.4, 2.2, PAL.stone); g.box(0, 3.4, 0, 2.6, 0.2, 2.6, PAL.woodDark); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(x, 4.0, z, 0.12, 1.0, 0.12, PAL.woodDark); g.box(0, 4.6, 0, 2.6, 0.16, 2.6, PAL.shingle); g.blob(0, 3.8, 0, 0.3, 0.3, 0.3, PAL.fire, { emissive: 1 }); }, COVE.x - 13, COVE.z - 10);
      const l = { pos: [COVE.x - 13, this.groundY(COVE.x - 13, COVE.z - 10) + 4.0, COVE.z - 10], color: [1.6, 0.9, 0.35], radius: 18, night: true, flicker: 0.12 }; this.game.world.lights.push(l); this.lightsOn.push(l);
      add((g) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.blob(Math.sin(a) * 0.9, 0.18, Math.cos(a) * 0.9, 0.22, 0.2, 0.22, PAL.stoneDark); } g.blob(0, 0.3, 0, 0.35, 0.3, 0.35, PAL.fire, { emissive: 1 }); }, COVE.x - 2, COVE.z + 11);
    }
  }
  computeStage() {
    let s = 0; const b = this.buildingCount, v = this.pop.length;
    STAGES.forEach((st, i) => { if (b >= st.need.buildings && v >= st.need.villagers) s = i; });
    return this.claimed ? s : 0;
  }

  // ---------- time ----------
  update(dt, player, camPos) {
    if (!this.claimed) return;
    const now = this.stampNow();
    if (this.stamp == null) this.stamp = now;
    const hours = Math.max(0, now - this.stamp);
    if (hours > 0) {
      this.stamp = now;
      this.labour(hours);
    }
    // daily tick: once for every dawn passed
    const dayNow = this.env.day;
    if (this.lastDay == null) this.lastDay = dayNow;
    while (this.lastDay < dayNow) { this.lastDay++; this.dailyTick(); }
    const s = this.computeStage();
    if (s !== this.stage) this.stageUp(s);
    this.updateVillagers(dt, player, camPos);
  }
  labour(hours) {
    const builders = this.role('builder');
    for (const p of PLOTS) {
      const st = this.plots[p.id];
      if (!st || st.done) continue;
      const B = BUILDINGS[st.type];
      st.progress = Math.min(B.hours, st.progress + hours * (1 + 0.6 * builders));
      if (st.progress >= B.hours) this.finish(p, st);
      else this.showScaffold(p);
    }
  }
  finish(p, st) {
    st.done = true; st.progress = BUILDINGS[st.type].hours;
    const g = this.game, B = BUILDINGS[st.type];
    this.dropScaffold(p.id); this.showBuilt(p); this.vis[p.id].marker.visible = false;
    g.audio.pickup();
    g.ui.toast(`${B.name} finished`, B.blurb, 7000);
    g.quests.set('cove_built_' + st.type);
    if (!this.seen.includes(st.type)) { this.seen.push(st.type); g.companions?.like('astrid', 2); }
  }
  stageUp(s) {
    const old = this.stage; this.stage = s; this.applyStage(true);
    if (s > old) {
      const g = this.game;
      g.rep.add({ influence: [0, 2, 3, 5][s] }); g.companions?.like('astrid', 3);
      g.ui.toast(`The cove is now a ${STAGES[s].name}`, ['', 'Lamps are lit along the lane and a fence marks the road.', 'A well, a banner and more lamps. Traders are starting to hear of it.', 'A watch post with a beacon and a bonfire ring. People call this place a haven.'][s], 9000);
    }
  }
  dailyTick() {
    const g = this.game, farms = this.count('farm'), farmers = Math.min(this.role('farmer'), farms);
    const out = [];
    const food = farms * 2 + farmers * 2 + (this.count('dock') && this.role('fisher') ? 3 : 0);
    const timber = this.role('woodcutter') * 2, stone = this.role('quarryman') * 2;
    this.addStock('food', food); this.addStock('timber', timber); this.addStock('stone', stone);
    if (this.count('dock') && this.role('fisher')) { g.inventory.silver += 0; }
    const eat = this.pop.length;
    this.stock.food -= eat;
    if (this.stock.food < 0) {
      this.stock.food = 0; this.starve++;
      if (this.starve >= 2 && this.pop.length) { const v = this.pop.pop(); g.rep.add({ honor: -2 }); g.ui.toast(`${v.name} leaves the cove`, 'There was not enough food. Build farms and assign farmers.', 8000); this.starve = 0; this.syncVillagers(); }
      else out.push('Food has run out');
    } else this.starve = 0;
    if (this.pop.length < this.housing && this.stock.food >= 4) {
      const next = VILLAGERS.find((v) => !this.pop.some((p) => p.id === v.id));
      if (next) { g.quests.set('cove_villager'); this.pop.push({ id: next.id, name: next.name, role: 'idle' }); g.ui.toast(`${next.name} arrives at the cove`, 'A new villager has found a roof. Give them a job at the ledger post.', 8000); g.companions?.like('astrid', 1); this.syncVillagers(); }
    }
    if (out.length) g.ui.toast('Cove report', out.join('. ') + '.', 6000);
  }

  // ---------- villagers ----------
  syncVillagers() {
    for (const v of [...this.villagers]) if (!this.pop.some((p) => p.id === v.id)) { this.root.remove(v.rig.root); this.villagers.splice(this.villagers.indexOf(v), 1); }
    for (const p of this.pop) {
      if (this.villagers.some((v) => v.id === p.id)) continue;
      const def = VILLAGERS.find((d) => d.id === p.id), rig = buildCharacter(this.game.renderer, LOOKS[def.look]);
      this.root.add(rig.root);
      const i = this.villagers.length, x = PLAZA[0] + (i - 2) * 1.2, z = PLAZA[1] + 1;
      this.villagers.push({ id: p.id, p, rig, anim: new Animator(rig, i * 1.7), pos: [x, this.groundY(x, z), z], yaw: 0, speed: 0, stuck: 0 });
    }
  }
  spotFor(v) {
    const role = v.p.role, others = this.pop.filter((q) => q.role === role), k = Math.max(0, others.indexOf(v.p));
    if (role === 'builder') { const site = PLOTS.find((q) => this.plots[q.id] && !this.plots[q.id].done); if (site) return [site.x + 2.8 + k * 0.8, site.z + 2.6]; }
    if (role === 'farmer') { const f = PLOTS.filter((q) => this.plots[q.id]?.done && this.plots[q.id].type === 'farm')[k]; if (f) return [f.x + 3.6, f.z + 0.6]; }
    if (role === 'fisher') { const d = PLOTS.find((q) => q.dock && this.plots[q.id]?.done); if (d) return [d.x + 4.2, d.z + 0.4]; }
    if (role === 'woodcutter') return [NODES[0].x + 1.5, NODES[0].z + 0.8 + k * 0.8];
    if (role === 'quarryman') return [NODES[3].x - 1.2, NODES[3].z + 0.8 + k * 0.8];
    const i = this.pop.indexOf(v.p); return [PLAZA[0] + ((i % 4) - 1.5) * 1.3, PLAZA[1] + 1 + Math.floor(i / 4) * 1.3];
  }
  updateVillagers(dt, player, camPos) {
    const night = this.env.hour >= 21 || this.env.hour < 5.5, col = this.game.world.collision;
    for (const v of this.villagers) {
      const far = dist2d(v.pos[0], v.pos[2], camPos[0], camPos[2]) > 60;
      v.rig.root.visible = !night && !far;
      if (night || far) continue;
      const spot = this.spotFor(v), dx = spot[0] - v.pos[0], dz = spot[1] - v.pos[2], d = Math.hypot(dx, dz);
      let target = 0;
      if (d > 0.5) {
        target = 1.4; v.yaw = dampAngle(v.yaw, Math.atan2(dx, dz), 9, dt);
        const m = Math.min(v.speed * dt, d); v.pos[0] += (dx / d) * m; v.pos[2] += (dz / d) * m;
        const px = v.pos[0], pz = v.pos[2]; col.resolve(v.pos, 0.2, 1.7, 0.45);
        v.stuck = Math.hypot(v.pos[0] - px, v.pos[2] - pz) > m * 0.6 ? v.stuck + dt : Math.max(0, v.stuck - dt);
        if (v.stuck > 4) { v.pos[0] = spot[0]; v.pos[2] = spot[1]; v.stuck = 0; }
      }
      v.speed = damp(v.speed, target, 8, dt);
      v.pos[1] = damp(v.pos[1], col.groundAt(v.pos[0], v.pos[2], v.pos[1] + 0.6), 14, dt);
      v.rig.root.position = [v.pos[0], v.pos[1], v.pos[2]]; v.rig.root.rotation[1] = v.yaw;
      const working = d <= 0.5 && v.p.role !== 'idle';
      if (v.rig.hammer) v.rig.hammer.visible = false;
      v.anim.update(dt, { state: v.speed > 0.15 ? 'move' : working ? (v.p.role === 'builder' ? 'hammer' : 'work') : 'idle', speed: v.speed, vy: 0 });
    }
  }

  // ---------- actions ----------
  start(plotId, type) {
    const B = BUILDINGS[type], plot = PLOTS.find((p) => p.id === plotId);
    if (!B || !plot || this.plots[plotId] || !!B.dock !== !!plot.dock) return false;
    if (!this.canAfford(B.cost)) { this.game.ui.toast('Not enough', `${B.name} needs ${costText(B.cost)}.`); return false; }
    this.pay(B.cost);
    this.plots[plotId] = { type, progress: 0, done: false };
    this.vis[plotId].marker.visible = false; this.showScaffold(plot);
    this.game.audio.pickup();
    this.game.ui.toast(`${B.name} begun`, 'Help with the labour, wait, or put builders on it.', 6000);
    return true;
  }
  help(plotId) {
    const st = this.plots[plotId], g = this.game;
    if (!st || st.done) return false;
    if (g.player.stamina < 14) { g.ui.toast('Too tired', 'Rest a moment, then lend a hand.'); return false; }
    g.player.spend(14);
    const p = PLOTS.find((q) => q.id === plotId), B = BUILDINGS[st.type];
    st.progress = Math.min(B.hours, st.progress + 1);
    g.audio.burst && g.audio.burst(420, 0.08, 0.1);
    if (st.progress >= B.hours) this.finish(p, st); else this.showScaffold(p);
    return true;
  }
  cancel(plotId) {
    const st = this.plots[plotId]; if (!st || st.done) return;
    const B = BUILDINGS[st.type];
    for (const [k, v] of Object.entries(B.cost)) { const back = Math.floor(v / 2); if (k === 'silver') this.game.inventory.silver += back; else this.addStock(k, back); }
    delete this.plots[plotId]; this.dropScaffold(plotId); this.vis[plotId].marker.visible = true;
    this.game.ui.toast('Construction stopped', 'Half the materials were saved.');
  }
  gather(node) {
    const g = this.game, today = this.env.day;
    if ((this.nodeDay[node.id] ?? 0) >= today) { g.ui.toast('Picked clean', 'There will be more at dawn.'); return; }
    if (g.player.stamina < 10) { g.ui.toast('Too tired', 'Rest a moment first.'); return; }
    g.player.spend(10);
    const got = this.addStock(node.res, NODE_YIELD);
    if (!got) { g.ui.toast('Stockpile full', 'Build a warehouse to raise the limit.'); return; }
    this.nodeDay[node.id] = today; g.audio.pickup();
    g.ui.toast(`+${got} ${node.res}`, `Stockpile: ${this.stock[node.res]} of ${this.cap}.`);
  }
  craft(type, recipe) {
    const g = this.game;
    if (recipe.unique && g.inventory.count(recipe.give.item)) { g.ui.toast('Already have one', ITEMS[recipe.give.item].name + ' is in your satchel.'); return false; }
    if (!this.canAfford(recipe.cost)) { g.ui.toast('Not enough', `Needs ${costText(recipe.cost)}.`); return false; }
    if (!g.inventory.add(recipe.give.item, recipe.give.n)) { g.ui.toast('Satchel too heavy', 'Make room first.'); return false; }
    this.pay(recipe.cost); g.audio.pickup(); g.ui.toast(recipe.name + ' made', 'Added to your satchel.'); return true;
  }
  trade(t) {
    const g = this.game, price = Math.max(1, Math.round(t.price * g.rep.buyMult()));
    if (g.inventory.silver < price) { g.ui.toast('Not enough silver', `${t.name} costs ${price}.`); return; }
    if (this.stock[t.res] >= this.cap) { g.ui.toast('Stockpile full', 'Build a warehouse to raise the limit.'); return; }
    g.inventory.silver -= price; this.addStock(t.res, t.n); g.audio.coin();
  }
  sellFood() {
    const n = Math.min(10, Math.max(0, this.stock.food - this.pop.length * 2));
    if (n <= 0) { this.game.ui.toast('Nothing to spare', 'Keep two days of food per villager.'); return; }
    this.stock.food -= n; const pay = Math.round(n * 1.5 * this.game.rep.sellMult()); this.game.inventory.silver += pay; this.game.audio.coin();
    this.game.ui.toast(`Sold ${n} food`, `+${pay} silver.`);
  }
  setRole(id, role) {
    const p = this.pop.find((v) => v.id === id); if (!p) return;
    if (role === 'farmer' && !this.count('farm')) { this.game.ui.toast('No farm yet', 'A farmer needs a farm to work.'); return; }
    if (role === 'fisher' && !this.count('dock')) { this.game.ui.toast('No dock yet', 'A fisher needs the fishing dock.'); return; }
    if (role === 'farmer' && this.role('farmer') >= this.count('farm') && p.role !== 'farmer') { this.game.ui.toast('Farms are staffed', 'One farmer per farm.'); return; }
    if (role === 'fisher' && this.role('fisher') >= 1 && p.role !== 'fisher') { this.game.ui.toast('Dock is staffed', 'One fisher per dock.'); return; }
    p.role = role;
  }

  // ---------- interactions ----------
  interactions() {
    const g = this.game, out = [], sl = g.sailing;
    if (sl.active || sl.berth) return out;
    const gy = (x, z) => this.groundY(x, z) + 0.9;
    if (!this.claimed) {
      if (dist2d(g.player.pos[0], g.player.pos[2], LEDGER[0], LEDGER[1]) < 40) out.push({ id: 'cove:claim', pos: [LEDGER[0], gy(...LEDGER), LEDGER[1]], range: 4, label: this.unlocked ? "Claim Daren's Cove" : 'A quiet cove on Gull Isle', run: () => this.unlocked ? this.claim() : g.ui.toast("Daren's Cove", "Your brother's circled cove. Finish the journey that begins at the Old Light, and this land is yours to settle.", 8000) });
      return out;
    }
    out.push({ id: 'cove:ledger', pos: [LEDGER[0], gy(...LEDGER), LEDGER[1]], range: 3.6, label: 'Settlement ledger', run: () => g.openCustom("Daren's Cove", (b) => this.overview(b)) });
    for (const p of PLOTS) {
      const st = this.plots[p.id], B = st && BUILDINGS[st.type];
      const label = !st ? (p.dock ? 'Dock site: choose a building' : 'Building plot: choose a building') : !st.done ? `Help build the ${B.name} (${Math.round((st.progress / B.hours) * 100)}%)` : `${B.name}`;
      out.push({ id: 'cove:plot:' + p.id, pos: [p.x, gy(p.x, p.z), p.z], range: 4.2, label, run: () => this.plotRun(p) });
    }
    for (const n of NODES) out.push({ id: 'cove:node:' + n.id, pos: [n.x, gy(n.x, n.z), n.z], range: 2.4, label: (this.nodeDay[n.id] ?? 0) >= this.env.day ? 'Picked clean until dawn' : n.label, run: () => this.gather(n) });
    for (const v of this.villagers) if (v.rig.root.visible) out.push({ id: 'cove:vil:' + v.id, pos: [v.pos[0], v.pos[1] + 0.9, v.pos[2]], range: 2.2, label: `Speak with ${v.p.name} (${ROLES[v.p.role].name})`, run: () => { const L = VILLAGER_LINES[v.p.role]; g.ui.toast(v.p.name, L[(this.env.day + v.p.id.length) % L.length], 7000); } });
    return out;
  }
  plotRun(p) {
    const g = this.game, st = this.plots[p.id];
    if (st && !st.done) { if (this.help(p.id)) g.openCustom('Construction', (b) => this.plotPanel(b, p), true); else g.openCustom('Construction', (b) => this.plotPanel(b, p)); return; }
    g.openCustom(st ? BUILDINGS[st.type].name : 'Choose a building', (b) => this.plotPanel(b, p));
  }

  // ---------- panels ----------
  stockLine() { return Object.keys(this.stock).map((k) => `${k} ${this.stock[k]}`).join(' · ') + ` · silver ${this.silver}  (limit ${this.cap} each)`; }
  plotPanel(body, p) {
    const g = this.game, st = this.plots[p.id], refresh = () => g.openCustom(g.customTitle, (b) => this.plotPanel(b, p));
    body.append(el('p', 'muted', this.stockLine()));
    if (!st) {
      body.append(el('p', 'muted', p.dock ? 'Only the fishing dock can be built at the water.' : 'Choose a building for this plot. Silver and materials are spent now; labour follows.'));
      for (const [id, B] of Object.entries(BUILDINGS)) {
        if (!!B.dock !== !!p.dock) continue;
        const row = el('div', 'item'), t = el('div', 'item-info'), box = el('div', 'item-actions'), b = el('button', '', 'Build');
        t.append(el('div', 'item-name', B.name), el('div', 'item-desc', `${B.blurb} Cost: ${costText(B.cost)}. Labour: ${B.hours} hours.`));
        b.disabled = !this.canAfford(B.cost); b.onclick = () => { if (this.start(p.id, id)) refresh(); };
        box.append(b); row.append(t, box); body.append(row);
      }
      return;
    }
    const B = BUILDINGS[st.type];
    if (!st.done) {
      body.append(el('p', '', `${B.name}: ${Math.round((st.progress / B.hours) * 100)}% built. Builders: ${this.role('builder')}. Each hour of waiting adds labour; each press of Help adds an hour for 14 stamina.`));
      const help = el('button', 'primary', 'Help build (1 hour of labour)'); help.onclick = () => { this.help(p.id); refresh(); };
      const stop = el('button', '', 'Stop and recover half the materials'); stop.onclick = () => { this.cancel(p.id); g.openCustom('Choose a building', (b) => this.plotPanel(b, p)); };
      body.append(help, stop); return;
    }
    body.append(el('p', 'muted', B.blurb));
    const recipes = RECIPES[st.type];
    if (recipes) for (const r of recipes) {
      const row = el('div', 'item'), t = el('div', 'item-info'), box = el('div', 'item-actions'), b = el('button', '', 'Make');
      t.append(el('div', 'item-name', r.name), el('div', 'item-desc', 'Cost: ' + costText(r.cost)));
      b.disabled = !this.canAfford(r.cost); b.onclick = () => { this.craft(st.type, r); refresh(); };
      box.append(b); row.append(t, box); body.append(row);
    }
    if (st.type === 'market') {
      for (const t of TRADES) {
        const price = Math.max(1, Math.round(t.price * g.rep.buyMult())), row = el('div', 'item'), info = el('div', 'item-info'), box = el('div', 'item-actions'), b = el('button', '', `Buy (${price})`);
        info.append(el('div', 'item-name', t.name)); b.onclick = () => { this.trade(t); refresh(); }; box.append(b); row.append(info, box); body.append(row);
      }
      const s = el('button', '', 'Sell spare food'); s.onclick = () => { this.sellFood(); refresh(); }; body.append(s);
    }
    if (st.type === 'house') body.append(el('p', '', `Housing: ${this.pop.length} of ${this.housing} places filled.`));
    if (st.type === 'warehouse') body.append(el('p', '', `The stockpile holds ${this.cap} of each resource.`));
    if (st.type === 'farm') body.append(el('p', '', `Farms: ${this.count('farm')}, farmers: ${this.role('farmer')}.`));
    if (st.type === 'dock') body.append(el('p', '', this.role('fisher') ? 'A fisher works the boat.' : 'Nobody is fishing yet. Assign a fisher at the ledger post.'));
  }
  overview(body) {
    const g = this.game, refresh = () => g.openCustom(g.customTitle, (b) => this.overview(b));
    body.append(el('p', '', `${STAGES[this.stage].name}. Buildings: ${this.buildingCount}. Villagers: ${this.pop.length} of ${this.housing} housed.`));
    body.append(el('p', 'muted', this.stockLine()));
    const next = STAGES[this.stage + 1];
    body.append(el('p', 'muted', next ? `Next stage (${next.name}): ${next.need.buildings} buildings and ${next.need.villagers} villagers.` : 'The cove has grown as far as this build allows.'));
    body.append(el('h3', '', 'Villagers'));
    if (!this.pop.length) body.append(el('p', 'muted', 'Nobody lives here yet. Finish a cottage and keep four food in the stockpile; a villager arrives each dawn.'));
    for (const p of this.pop) {
      const row = el('div', 'item'), t = el('div', 'item-info'), box = el('div', 'item-actions');
      t.append(el('div', 'item-name', `${p.name}: ${ROLES[p.role].name}`), el('div', 'item-desc', ROLES[p.role].blurb));
      for (const r of Object.keys(ROLES)) { if (r === p.role) continue; const b = el('button', '', ROLES[r].name); b.onclick = () => { this.setRole(p.id, r); refresh(); }; box.append(b); }
      row.append(t, box); body.append(row);
    }
    body.append(el('p', 'muted', 'Gather timber and stone along the shelf each day. Woodcutters, quarrymen, farms and the dock produce at dawn; every villager eats one food a day.'));
  }

  // ---------- save ----------
  serialize() {
    return { claimed: this.claimed, stock: { ...this.stock }, plots: JSON.parse(JSON.stringify(this.plots)), pop: this.pop.map((v) => ({ ...v })), starve: this.starve, stamp: this.stamp, lastDay: this.lastDay, nodeDay: { ...this.nodeDay }, seen: [...this.seen] };
  }
  restore(d) {
    this.reset(); this.lastDay = undefined;
    if (!d || !d.claimed) return;
    this.claimed = true; this.stock = { ...START_STOCK, ...d.stock }; this.plots = d.plots || {}; this.pop = d.pop || []; this.starve = d.starve || 0; this.stamp = d.stamp ?? null; this.lastDay = d.lastDay; this.nodeDay = d.nodeDay || {}; this.seen = d.seen || [];
    this.stage = this.computeStage();
    this.rebuildVisuals();
  }
}
