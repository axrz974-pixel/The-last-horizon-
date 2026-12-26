// DOM-based HUD and menus.
import { ITEMS, CAPACITY, CATEGORIES } from '../data/items.js';
import { SHOPS } from '../data/shops.js';
import { LOCATIONS } from '../data/locations.js';
import { QUESTS } from '../data/quests.js';
import { terrainHeight, roadDistance } from '../world/terrain.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

const MAPD = { WX0: -130, WX1: 215, WZ0: -330, WZ1: 440, S: 2 };
/** Plain words for a reputation value, so the journal never shows bare numbers. */
const standing = (v, one = false) => { const a = one ? v : Math.abs(v); const w = a >= 40 ? 'great' : a >= 25 ? 'high' : a >= 10 ? 'some' : a >= 3 ? 'a little' : 'none'; return one || v >= 0 ? w : w === 'none' ? 'none' : `bad (${w})`; };
export class UI {
  constructor() { this.toastQueue = []; this.cache = {}; }
  show(id, on = true) { $(id).hidden = !on; }
  setText(id, text) { if (this.cache[id] !== text) { this.cache[id] = text; $(id).textContent = text; } }

  fight({ health, weapon, foes, crosshair, flash }) {
    $('health-fill').style.width = health + '%';
    $('health').setAttribute('aria-valuenow', Math.round(health));
    this.setText('weapon', weapon);
    this.show('crosshair', crosshair);
    $('hurt').style.opacity = flash;
    const box = $('foes');
    while (box.children.length < foes.length) { const d = el('div', 'foe'); d.append(el('span'), el('div', 'bar')); d.lastChild.append(el('i')); box.append(d); }
    [...box.children].forEach((d, i) => {
      const f = foes[i];
      if (d.hidden !== !f) d.hidden = !f;
      if (!f) return;
      d.style.transform = `translate(${f.x}px, ${f.y}px)`;
      // Touch the page only when something changed: rewriting text every frame is slow on phones.
      const key = `${f.mark}|${f.label}|${f.locked}|${Math.round(f.hp * 100)}`;
      if (d.dataset.key === key) return;
      d.dataset.key = key;
      d.className = 'foe' + (f.locked ? ' locked' : '') + (f.mark ? ' aware' : '');
      d.firstChild.textContent = f.mark || f.label;
      d.lastChild.hidden = !!f.mark;
      d.lastChild.firstChild.style.width = f.hp * 100 + '%';
    });
  }

  hud({ stamina, exhausted, wellFed, silver, clock, period, day, weather }) {
    $('stamina-fill').style.width = stamina + '%';
    $('stamina-fill').className = exhausted ? 'tired' : wellFed ? 'fed' : '';
    this.setText('silver', `${silver} silver`);
    if (this.cache.coins !== silver) { const first = this.cache.coins === undefined; this.cache.coins = silver; $('coins-n').textContent = silver; if (!first) { const c = $('coins'); c.classList.remove('gain'); void c.offsetWidth; c.classList.add('gain'); } }
    this.setText('clock', `Day ${day} · ${clock} ${period} · ${weather}`);
  }

  objective(cur) {
    const key = cur ? cur.quest.title + cur.objectives.map((o) => o.text + o.done).join() : 'free';
    if (this.cache.obj === key) return;
    this.cache.obj = key;
    const box = $('objective');
    box.replaceChildren(el('div', 'obj-title', cur ? cur.quest.title : 'Greyhaven'));
    if (cur) for (const o of cur.objectives) box.append(el('div', o.done ? 'obj done' : 'obj', o.text));
    else box.append(el('div', 'obj', 'No active quest. Explore freely.'));
  }

  prompt(text) {
    this.show('prompt', !!text);
    if (text) this.setText('prompt-text', text);
  }

  marker(screen, dist, w, h) {
    const m = $('marker');
    m.hidden = !screen;
    if (!screen) return;
    let { x, y, behind } = screen;
    if (behind) { x = w - x; y = h - 40; }
    const low = document.body.classList.contains('touch') ? Math.min(250, h * 0.4) : 150;
    const cx = Math.min(w - 30, Math.max(30, x)), cy = Math.min(h - low, Math.max(30, y));
    m.style.transform = `translate(${cx}px, ${cy}px)`;
    this.setText('marker-dist', `${Math.round(dist)} m`);
  }

  toast(title, sub = '', ms = 3800) {
    const t = el('div', 'toast');
    t.append(el('div', 'toast-title', title));
    if (sub) t.append(el('div', 'toast-sub', sub));
    $('toasts').append(t);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    setTimeout(() => t.remove(), ms);
  }

  banner(name) {
    const b = $('banner');
    b.textContent = name;
    b.classList.remove('play'); void b.offsetWidth; b.classList.add('play');
  }

  dialogueLine(speaker, text, role) { this.show('dialogue'); $('speaker').textContent = speaker; $('speaker-role').textContent = role; this.dialogueText(text); $('choices').replaceChildren(); this.show('continue', true); }
  dialogueText(t) { $('line').textContent = t; }
  dialogueChoices(list, pick) {
    this.show('continue', false);
    $('choices').replaceChildren(...list.map((text, i) => { const b = el('button', 'choice', `${i + 1}.  ${text}`); b.onclick = (e) => { e.stopPropagation(); pick(i); }; return b; }));
  }
  dialogueHide() { this.show('dialogue', false); }

  journal(quests, flagsNotes, track, rep) {
    const body = $('panel-body');
    body.replaceChildren();
    if (rep) body.append(el('h3', '', 'Standing'), el('p', '', rep.title()), el('p', 'muted', `Honor ${standing(rep.honor)} · Fear ${standing(rep.fear, true)} · Influence ${standing(rep.influence, true)}`));
    const cur = quests.current();
    if (!quests.active.size) body.append(el('p', 'muted', 'No active quests. Talk to people, check the piers and ask around for work.'));
    for (const [id, step] of quests.active) {
      const q = QUESTS[id], tracked = cur?.id === id, left = quests.hoursLeft(id);
      body.append(el('h3', '', q.title), el('p', 'muted', `${q.type}${tracked ? ' · tracked' : ''} · reward ${q.reward.silver} silver${left !== null ? ` · ${left.toFixed(1)} hours left` : ''}`), el('p', '', q.description));
      for (const o of q.steps[step].objectives) body.append(el('div', quests.has(o.flag) ? 'obj done' : 'obj', o.text));
      if (!tracked) { const b = el('button', '', 'Track this quest'); b.onclick = () => track(id); body.append(b); }
    }
    const jobs = Object.entries(quests.counts).filter(([id, n]) => QUESTS[id]?.repeatable && n);
    for (const id of quests.done) body.append(el('h3', '', `${QUESTS[id].title} (complete)`), el('p', 'muted', QUESTS[id].type), el('p', '', QUESTS[id].epilogue));
    for (const [id, n] of jobs) body.append(el('p', 'muted', `${QUESTS[id].title}: done ${n} time${n > 1 ? 's' : ''}`));
    if (flagsNotes.length) { body.append(el('h3', '', 'Things you have noticed')); for (const n of flagsNotes) body.append(el('p', 'note', n)); }
  }

  shop(id, inv, actions, stock) {
    const sh = SHOPS[id], body = $('panel-body');
    body.replaceChildren(el('p', 'muted', `${inv.silver} silver · carrying ${inv.weight} of ${CAPACITY}`), el('h3', '', 'For sale'));
    if (!stock.length) body.append(el('p', 'muted', 'Nothing for sale here.'));
    for (const e of stock) {
      const it = ITEMS[e.item], row = el('div', 'item'), info = el('div', 'item-info'), b = el('button', '', `Buy ${e.price}`);
      info.append(el('div', 'item-name', it.name + (e.qty > 1 ? ` × ${e.qty}` : '')), el('div', 'item-desc', it.desc));
      b.disabled = inv.silver < e.price; b.onclick = () => actions.buy(e.item);
      row.append(info, el('div', 'item-actions')); row.lastChild.append(b); body.append(row);
    }
    body.append(el('h3', '', 'They will buy'));
    const mine = [...inv.stacks].filter(([item]) => sh.buys[item]);
    if (!mine.length) body.append(el('p', 'muted', `Nothing you carry. They pay for: ${Object.keys(sh.buys).map((k) => ITEMS[k].name.toLowerCase()).join(', ') || 'nothing'}.`));
    for (const [item, n] of mine) {
      const it = ITEMS[item], row = el('div', 'item'), info = el('div', 'item-info'), box = el('div', 'item-actions');
      info.append(el('div', 'item-name', n > 1 ? `${it.name} × ${n}` : it.name), el('div', 'muted', `${(actions.price ? actions.price(item) : sh.buys[item])} silver each`));
      const unit = actions.price ? actions.price(item) : sh.buys[item], one = el('button', '', `Sell ${unit}`); one.onclick = () => actions.sell(item, false); box.append(one);
      if (n > 1) { const all = el('button', '', `Sell all ${unit * n}`); all.onclick = () => actions.sell(item, true); box.append(all); }
      row.append(info, box); body.append(row);
    }
  }

  /** The Sea Wren at her berth: take the helm, talk to the crew, use the ship's locker. */
  ship(info, actions) {
    const body = $('panel-body');
    body.replaceChildren(el('p', 'muted', `Moored at ${info.port}. Wind ${info.wind}; ${info.weather.toLowerCase()}.`));
    const go = el('button', 'primary', 'Cast off and take the helm'); go.onclick = actions.board;
    body.append(go, el('p', 'muted', 'At sea: W/S raise or lower the sail, A/D steer, E moors when you are near a port. The wind decides how well she sails: head to wind she will not move at all.'));
    body.append(el('h3', '', 'Crew'));
    info.crew.forEach((c, i) => {
      const row = el('div', 'item'), t = el('div', 'item-info'), box = el('div', 'item-actions'), b = el('button', '', 'Ask again');
      t.append(el('div', 'item-name', `${c.name}, ${c.role}`), el('div', 'item-desc', '“' + c.line + '”')); b.onclick = () => actions.ask(i);
      box.append(b); row.append(t, box); body.append(row);
    });
    body.append(el('h3', '', "Ship's locker"));
    if (!info.locker.length) body.append(el('p', 'muted', 'Empty. Anything stored here stays aboard, safe from the satchel weight limit.'));
    for (const [id, n] of info.locker) {
      const it = ITEMS[id], row = el('div', 'item'), t = el('div', 'item-info'), box = el('div', 'item-actions');
      t.append(el('div', 'item-name', n > 1 ? `${it.name} × ${n}` : it.name));
      const one = el('button', '', 'Take'); one.onclick = () => actions.take(id, false); box.append(one);
      if (n > 1) { const all = el('button', '', `Take all ${n}`); all.onclick = () => actions.take(id, true); box.append(all); }
      row.append(t, box); body.append(row);
    }
    body.append(el('h3', '', 'In your satchel'));
    const mine = [...info.inv.stacks].filter(([id]) => ITEMS[id] && !ITEMS[id].unique && !ITEMS[id].weapon && !ITEMS[id].armor);
    if (!mine.length) body.append(el('p', 'muted', 'Nothing you can store.'));
    for (const [id, n] of mine) {
      const it = ITEMS[id], row = el('div', 'item'), t = el('div', 'item-info'), box = el('div', 'item-actions');
      t.append(el('div', 'item-name', n > 1 ? `${it.name} × ${n}` : it.name));
      const one = el('button', '', 'Store'); one.onclick = () => actions.store(id, false); box.append(one);
      if (n > 1) { const all = el('button', '', `Store all ${n}`); all.onclick = () => actions.store(id, true); box.append(all); }
      row.append(t, box); body.append(row);
    }
  }

  satchel(inv, actions, equipped) {
    const body = $('panel-body');
    body.replaceChildren(el('p', 'muted', `${inv.silver} silver · carrying ${inv.weight} of ${CAPACITY}`));
    if (!inv.stacks.size) body.append(el('p', '', 'Your satchel is empty.'));
    for (const cat of CATEGORIES) {
      const own = [...inv.stacks].filter(([id]) => ITEMS[id].type === cat);
      if (!own.length) continue;
      body.append(el('h3', '', cat));
      for (const [id, n] of own) {
        const it = ITEMS[id], row = el('div', 'item'), info = el('div', 'item-info'), btns = el('div', 'item-actions');
        info.append(el('div', 'item-name', n > 1 ? `${it.name} × ${n}` : it.name), el('div', 'muted', `weight ${it.weight}${it.value ? ` · worth about ${it.value} silver` : ''}`), el('div', 'item-desc', it.desc));
        if (it.weapon) {
          const on = id === 'shield' ? equipped.shield : equipped.weapon === id;
          const b = el('button', '', on ? (id === 'shield' ? 'Put away' : 'Equipped') : 'Equip'); b.disabled = on && id !== 'shield'; b.onclick = () => actions.equip(id); btns.append(b);
        }
        if (it.armor) { const b = el('button', '', equipped.armor === id ? 'Take off' : 'Wear'); b.onclick = () => actions.wear(id); btns.append(b); }
        if (it.use) { const b = el('button', '', 'Eat'); b.onclick = () => actions.use(id); btns.append(b); }
        if (it.droppable) { const b = el('button', '', 'Drop'); b.onclick = () => actions.drop(id); btns.append(b); }
        row.append(info, btns);
        body.append(row);
      }
    }
  }

  /** The terrain picture behind both maps. Sampled every 2 m and built a slice at a time so it never freezes a frame. */
  ensureMapBase(sync = false) {
    const { WX0, WX1, WZ0, WZ1, S } = MAPD, STEP = 2;
    if (this.mapReady) return true;
    if (!this.mapJob) {
      const base = document.createElement('canvas'); base.width = (WX1 - WX0) * S; base.height = (WZ1 - WZ0) * S;
      this.mapJob = { base, b: base.getContext('2d'), x: WX0 };
    }
    const job = this.mapJob, b = job.b;
    const slice = () => {
      if (this.mapReady) return;
      const stop = sync ? WX1 : Math.min(WX1, job.x + 40);
      for (; job.x < stop; job.x += STEP) for (let z = WZ0; z < WZ1; z += STEP) {
        const x = job.x, h = terrainHeight(x + 1, z + 1);
        b.fillStyle = h < -0.2 ? '#7c9a9a' : h < 0.7 ? '#d9c592' : roadDistance(x + 1, z + 1) < 1.7 ? '#8f7450' : h > 14 ? '#9d9580' : z < -48 ? '#8d9a63' : '#b9b47d';
        b.fillRect((x - WX0) * S, (z - WZ0) * S, S * STEP, S * STEP);
      }
      if (job.x >= WX1) {
        b.fillStyle = '#7a5a3a';
        for (const [x, z, w, d] of [[-10.7, 16, 3.4, 21], [7.9, 16, 4.2, 15], [-14, 37, 10, 3], [3.6 - 2.2, -159.4, 4.4, 14], [49.4, -162.5, 2, 10]]) b.fillRect((x - WX0) * S, (z - WZ0) * S, w * S, d * S);
        this.mapBase = job.base; this.mapReady = true; return;
      }
      if (!sync) setTimeout(slice, 0);
    };
    if (sync) slice(); else if (!job.started) { job.started = true; setTimeout(slice, 0); }
    return this.mapReady;
  }

  /** Small round map in the HUD corner: north up, about 70 m across, redrawn a few times a second. */
  minimap(player, yaw, discovered, target, now) {
    const m = this.miniLast, moved = !m || Math.abs(m[0] - player[0]) + Math.abs(m[1] - player[2]) > 0.25 || Math.abs(m[2] - yaw) > 0.04 || (!!m[3] !== !!target) || (target && Math.abs(m[3] - target[0]) + Math.abs(m[4] - target[2]) > 0.5);
    if (this.miniT && !moved && now - this.miniT < 1) return;
    if (this.miniT && now - this.miniT < 0.12) return;
    this.miniT = now; this.miniLast = [player[0], player[2], yaw, target && target[0], target && target[2]];
    if (!this.ensureMapBase()) { this.miniT = 0; return; }
    const c = $('minimap'), g = c.getContext('2d'), W = c.width, R = 36, { S, WX0, WZ0 } = MAPD, k = W / (R * 2);
    g.save(); g.clearRect(0, 0, W, W); g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, 7); g.clip();
    g.fillStyle = '#7c9a9a'; g.fillRect(0, 0, W, W);
    g.drawImage(this.mapBase, (player[0] - R - WX0) * S, (player[2] - R - WZ0) * S, R * 2 * S, R * 2 * S, 0, 0, W, W);
    const at = (x, z) => [(x - player[0] + R) * k, (z - player[2] + R) * k];
    for (const l of LOCATIONS) { if (!discovered.has(l.id)) continue; const [x, y] = at(l.pos[0], l.pos[1]); if (Math.hypot(x - W / 2, y - W / 2) > W / 2 - 6) continue; g.fillStyle = '#3a2a1a'; g.strokeStyle = '#efe2bd'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke(); }
    if (target) { let [x, y] = at(target[0], target[2]); const dx = x - W / 2, dy = y - W / 2, d = Math.hypot(dx, dy), lim = W / 2 - 12; if (d > lim) { x = W / 2 + (dx / d) * lim; y = W / 2 + (dy / d) * lim; }
      g.fillStyle = '#f2b632'; g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 7, y); g.lineTo(x, y + 10); g.lineTo(x - 7, y); g.closePath(); g.fill(); g.stroke(); }
    g.translate(W / 2, W / 2); g.rotate(Math.PI - yaw); g.fillStyle = '#a12f22'; g.strokeStyle = '#fff3d6'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.fillStyle = '#efe2bd'; g.font = '700 18px Georgia, serif'; g.textAlign = 'center'; g.fillText('N', W / 2, 20);
  }

  map(player, yaw, discovered, target, extra = []) {
    const body = $('panel-body');
    const canvas = el('canvas', 'map');
    // The whole world is drawn once at 2 px per metre; the view zooms to the places you have found.
    const { WX0, S } = MAPD, WZ0 = MAPD.WZ0;
    this.ensureMapBase(true);
    // View: bounding box of everything found plus the player, padded, at the canvas aspect ratio.
    const W = 640, H = 620, pts = [[player[0], player[2]], ...LOCATIONS.filter((l) => discovered.has(l.id)).map((l) => l.pos), ...extra.map((e) => e.pos)];
    let x0 = Math.min(...pts.map((p) => p[0])) - 22, x1 = Math.max(...pts.map((p) => p[0])) + 22, z0 = Math.min(...pts.map((p) => p[1])) - 22, z1 = Math.max(...pts.map((p) => p[1])) + 22;
    const aspect = W / H;
    if (x1 - x0 < 140) { const m = (x0 + x1) / 2; x0 = m - 70; x1 = m + 70; }
    if (z1 - z0 < 136) { const m = (z0 + z1) / 2; z0 = m - 68; z1 = m + 68; }
    if ((x1 - x0) / (z1 - z0) < aspect) { const m = (x0 + x1) / 2, w = (z1 - z0) * aspect; x0 = m - w / 2; x1 = m + w / 2; } else { const m = (z0 + z1) / 2, h = (x1 - x0) / aspect; z0 = m - h / 2; z1 = m + h / 2; }
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    g.fillStyle = '#7c9a9a'; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.mapBase, (x0 - WX0) * S, (z0 - WZ0) * S, (x1 - x0) * S, (z1 - z0) * S, 0, 0, W, H);
    const at = (x, z) => [((x - x0) / (x1 - x0)) * W, ((z - z0) / (z1 - z0)) * H];
    g.font = '600 14px Georgia, serif'; g.textAlign = 'center';
    for (const l of LOCATIONS) {
      if (!discovered.has(l.id)) continue;
      const [px, py] = at(...l.pos);
      g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill();
      g.lineWidth = 3; g.strokeStyle = '#efe2bd'; g.strokeText(l.name, px, py - 9); g.fillText(l.name, px, py - 9);
    }
    for (const e of extra) {   // havens reached by ship
      const [px, py] = at(...e.pos);
      g.fillStyle = '#1f3a5a'; g.beginPath(); g.moveTo(px, py - 6); g.lineTo(px + 5, py); g.lineTo(px, py + 6); g.lineTo(px - 5, py); g.closePath(); g.fill();
      g.lineWidth = 3; g.strokeStyle = '#efe2bd'; g.strokeText(e.name, px, py - 11); g.fillText(e.name, px, py - 11);
    }
    if (target) { const [px, py] = at(target[0], target[2]); g.fillStyle = '#f2b632'; g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py - 10); g.lineTo(px + 8, py); g.lineTo(px, py + 10); g.lineTo(px - 8, py); g.closePath(); g.fill(); g.stroke(); }
    const [px, py] = at(player[0], player[2]);
    g.save(); g.translate(px, py); g.rotate(Math.PI - yaw); g.fillStyle = '#a12f22'; g.strokeStyle = '#fff3d6'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
    body.replaceChildren(canvas, el('p', 'muted', `Discovered ${discovered.size} of ${LOCATIONS.length} places. Red arrow: you. Gold diamond: objective.`));
  }
}
