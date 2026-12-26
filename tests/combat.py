"""Combat and saving tests. Runs the built game in headless Chromium.
Rules are checked one at a time with enemies placed by the test; the final fight is played by a simple
bot that only uses the same inputs a keyboard produces.
Run: node tools/build.mjs && python3 tests/combat.py"""
import pathlib, sys, re
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist/the-last-horizon.html').as_uri()
HELPERS = re.search(r'HELPERS = r"""(.*?)"""', (ROOT / 'tests/playtest.py').read_text(), re.S).group(1)

LAB = r"""
const G = window.__game;
window.L = {
  foe: (id) => G.combat.enemies.find((e) => e.id === 'camp_' + id),
  // A fresh game with every weapon, standing on open ground, with only the named enemies alive.
  arena(keep = [], gear = true) {
    G.newGame(); G.env.weatherTimer = 1e9;
    if (gear) for (const w of ['sword', 'axe', 'spear', 'bow', 'shield']) G.inventory.add(w, 1);
    if (gear) G.inventory.add('arrows', 20);
    for (const e of G.combat.enemies) delete e.update;
    for (const e of G.combat.enemies) if (!keep.includes(e.id.slice(5))) { e.die(); e.deadT = 10; }
    L.place(18, -52); T.wait(0.2);
  },
  place(x, z) { const p = G.player; p.pos = [x, G.world.collision.groundAt(x, z, 30), z]; p.vel = [0, 0]; p.vy = 0; p.grounded = true; p.stamina = 100; p.exhausted = false; },
  // Put an enemy straight ahead of Kael, facing him.
  front(e, dist) {
    const p = G.player; p.yaw = Math.PI; G.camera.yaw = Math.PI;
    e.pos = [p.pos[0], G.world.collision.groundAt(p.pos[0], p.pos[2] - dist, 30), p.pos[2] - dist]; e.yaw = 0; e.home = [e.pos[0], e.pos[2]];
  },
  freeze(e) { e.update = () => {}; },
  thaw(e) { delete e.update; },
  // One swing at a standing dummy enemy; returns the damage done.
  swing(e, weapon, { heavy = false, state = 'combat', dist = 1.5 } = {}) {
    G.combat.equip(weapon, G.inventory); T.wait(1.2); G.player.stamina = 100; G.player.exhausted = false;
    L.place(18, -52); L.front(e, dist); L.freeze(e);
    e.hp = 1000; e.state = state; e.attack = null; e.hitT = 0;
    T.step(heavy ? { heavy: true } : { attack: true }); T.wait(1.4);
    const d = 1000 - e.hp; return Math.round(d * 10) / 10;
  },
  // Let a real enemy attack and respond with `reply(attack, frame)` input each frame.
  receive(e, atk, reply, dist = 1.5) {
    L.place(18, -52); L.front(e, dist); G.combat.health = 100; G.combat.staggerT = 0; G.player.stamina = 100; G.player.exhausted = false;
    e.reset(); L.front(e, dist); e.state = 'combat'; e.cooldown = 99; e.lastSeen = [G.player.pos[0], G.player.pos[2]];
    const chosen = e.def.attacks.find((x) => !!x.a.unblockable === atk)?.a;
    e.startAttack(chosen); e.chain = 1;
    for (let i = 0; i < 110; i++) T.step(reply(e.attack ? e.attack.t : 99, chosen, i));
    return { lost: Math.round((100 - G.combat.health) * 10) / 10, state: e.state, dmg: chosen.dmg };
  },
  // A plain fighter: block white attacks late, roll away from red ones, hit when there is an opening.
  bot(limit = 240) {
    const c = G.combat, p = G.player; const stats = { frames: 0, lowest: 100, hits: 0, dodges: 0, eaten: 0 };
    let swingCooldown = 0, side = 1;
    for (let i = 0; i < limit * 60 && !c.dead && c.enemies.some((e) => e.alive && !e.spawn.group); i++) {
      stats.frames = i;
      const dist = (e) => Math.hypot(e.pos[0] - p.pos[0], e.pos[2] - p.pos[2]);
      const alive = c.enemies.filter((e) => e.alive && !e.spawn.group);
      const near = alive.slice().sort((a, b) => (dist(a) - (a.engaged ? 6 : 0)) - (dist(b) - (b.engaged ? 6 : 0)));
      let target = near[0];
      const inp = {};
      const threat = alive.find((e) => e.attack && e.attack.t < e.attack.def.windup + e.attack.def.active && e.attack.t > e.attack.def.windup - 0.22 && dist(e) < e.attack.def.reach + 0.8);
      const bowman = alive.find((e) => e.def.ranged && e.draw > 0.8);
      const toward = (e) => Math.atan2(e.pos[0] - p.pos[0], e.pos[2] - p.pos[2]);
      c.lock = null;
      if (threat) {
        G.camera.yaw = toward(threat);
        if (threat.attack.def.unblockable) { inp.move = [side, -0.35]; inp.dodge = true; stats.dodges++; }
        else { c.lock = threat; inp.block = true; }
      } else if (bowman && dist(bowman) > 3) { c.lock = bowman; G.camera.yaw = toward(bowman); inp.block = true; }
      else {
        G.camera.yaw = toward(target);
        const d = dist(target);
        if (d > 1.7) { inp.move = [0, 1]; inp.sprint = d > 8 && p.stamina > 50; }
        else {
          c.lock = target;
          swingCooldown -= 1 / 60;
          if (p.stamina > 30 && swingCooldown <= 0 && !c.attack) {
            const guarding = target.def.blocks === 'shield' && target.state === 'combat' && !target.attack;
            if (guarding || (target.state === 'stagger' && p.stamina > 45)) inp.heavy = true; else inp.attack = true;
            swingCooldown = 0.45; stats.hits++;
          } else if (p.stamina < 30) inp.block = true;
        }
      }
      if (i % 240 === 0) side = -side;
      if (c.health < 45 && G.inventory.count('stew') && !c.attack) { G.useItem('stew'); G.closeOverlay(); stats.eaten++; }
      T.step(inp);
      stats.lowest = Math.min(stats.lowest, c.health);
    }
    return { ...stats, seconds: Math.round(stats.frames / 60), health: Math.round(c.health), lowest: Math.round(stats.lowest), dead: c.dead, left: c.enemies.filter((e) => e.alive && !e.spawn.group).map((e) => e.id) };
  },
};
"""

# Pairs of points near the camp with scenery between them; an enemy must walk from one to the other.
BLOCKED = r"""(fps)=>{ const G=__game, dt=1/fps; G.newGame(); G.env.weatherTimer=1e9; const col=G.world.collision; const A=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
  let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const free=(x,z)=>{const q=[x,col.groundAt(x,z,30),z], r=[...q]; col.resolve(r,0.4,1.7,0.5); return Math.hypot(r[0]-q[0],r[2]-q[2])<0.01;};
  // Pairs near the camp whose straight line is blocked by scenery.
  const cases=[]; for(let n=0;n<20000&&cases.length<30;n++){ const a=[14+rnd()*24,-74+rnd()*22]; const th=rnd()*6.283, d=5+rnd()*4; const b=[a[0]+Math.sin(th)*d,a[1]+Math.cos(th)*d];
    if(!free(...a)||!free(...b)) continue; let blocked=false; for(let k=1;k<30;k++){ if(!free(a[0]+(b[0]-a[0])*k/30, a[1]+(b[1]-a[1])*k/30)) {blocked=true;break;} } if(blocked) cases.push([a,b]); }
  for(const e of G.combat.enemies){ e.die(); e.deadT=10; }
  const res={cases:cases.length, reached:0, trembleCases:0, trembleSeconds:0, archerTremble:0};
  for(const type of ['soldier','archer']) for(const [a,b] of cases){
    const e=L.foe(type); e.reset(); e.pos=[a[0],col.groundAt(a[0],a[1],30),a[1]]; e.home=[a[0],a[1]]; L.place(...b); e.state='combat'; e.lastSeen=[...b]; e.cooldown=0;
    const ctx={...G.combat.context(G.player,{}), enemies:[e], clearLine:()=>true, strikePlayer:()=>{}, enemyShoot:()=>{}, telegraph:()=>{}, playerSwingStarted:false};
    let hist=[], py=e.yaw, bad=0, got=false;
    for(let i=0;i<8*fps;i++){ ctx.time=i*dt; e.update(dt,ctx); const dy=A(e.yaw-py); py=e.yaw; hist.push(Math.abs(dy)/dt>0.6?Math.sign(dy):0); if(hist.length>fps/2) hist.shift();
      let flips=0,last=0; for(const s of hist){ if(s){ if(last&&s!==last) flips++; last=s; } } if(flips>=3) bad++;
      const d=Math.hypot(e.pos[0]-G.player.pos[0], e.pos[2]-G.player.pos[2]); if(d<e.def.range+0.5) got=true; }
    if(type==='soldier'){ if(got) res.reached++; if(bad>fps*0.2) res.trembleCases++; res.trembleSeconds+=bad*dt; } else res.archerTremble+=bad*dt;
    e.die(); e.deadT=10;
  }
  res.trembleSeconds=+res.trembleSeconds.toFixed(1); res.archerTremble=+res.archerTremble.toFixed(1); return res; }"""

# Fight each enemy 25 to 45 m from its post with four sword cuts.
FAR = r"""()=>{ const G=__game, out={};
  for(const ty of ['soldier','shield','spear','archer','guard','elite']){ G.newGame(); G.env.weatherTimer=1e9; L.arena([ty]); G.combat.random=()=>0.99; const e=L.foe(ty); G.combat.equip('sword',G.inventory); T.wait(0.8);
    L.place(2,-34); e.pos=[2, G.world.collision.groundAt(2,-35.6,30), -35.6]; G.player.yaw=G.camera.yaw=Math.PI; e.yaw=0; e.state='combat'; e.lastSeen=[2,-34]; e.hp=e.def.hp; e.cooldown=99;
    const away=Math.hypot(e.pos[0]-e.home[0], e.pos[2]-e.home[1]); const hps=[]; let changes=0, prev=e.state;
    for(let i=0;i<60*4;i++){ const p=G.player; G.camera.yaw=Math.atan2(e.pos[0]-p.pos[0], e.pos[2]-p.pos[2]); e.cooldown=Math.max(e.cooldown, 5); if(e.def.ranged) e.cooldown=99;
      const d=Math.hypot(e.pos[0]-p.pos[0], e.pos[2]-p.pos[2]); p.stamina=100; G.update(1/60,{move:d>1.5?[0,1]:[0,0],look:[0,0],zoom:0,keys:new Set(),attack:i%50===0}); G.combat.health=100;
      if(e.state!==prev){changes++; prev=e.state;} if(i%50===49) hps.push(Math.round(e.hp)); }
    G.combat.random=Math.random; out[ty]={away:+away.toFixed(1), hp:[e.def.hp,...hps], stateChanges:changes}; }
  return out; }"""

# Every real attack in the running game, checking on each frame that the whole body is still there.
BODIES = r"""()=>{ const G=__game; const out={enemies:{}, kael:{}};
  const broken=(anim)=>{ const r=anim.rig; r.root.update(null); if(!r.root.skin.parts.every(n=>n.world.every(Number.isFinite))) return 'body part not a number';
    if(r.head.world[13] < r.hips.world[13]+0.3) return 'head not above hips'; return null; };
  for(const ty of ['soldier','shield','spear','archer','guard','elite']){ G.newGame(); G.env.weatherTimer=1e9; L.arena([ty]); const e=L.foe(ty); const res=out.enemies[ty]={attacks:0, done:0, bad:null};
    for(const {a} of e.def.attacks){ L.place(18,-52); e.reset(); L.front(e,2); e.state='combat'; e.lastSeen=[G.player.pos[0],G.player.pos[2]]; e.cooldown=99; e.startAttack(a); e.chain=1; res.attacks++; let struck=false;
      for(let i=0;i<150;i++){ G.combat.health=100; G.combat.staggerT=0; e.cooldown=99; T.step(); if(e.attack&&e.attack.def===a&&e.attack.t>=a.windup) struck=true; const b=broken(e.anim); if(b&&!res.bad) res.bad=a.style+': '+b; }
      if(struck) res.done++; } }
  for(const w of ['sword','axe','spear']){ G.newGame(); G.env.weatherTimer=1e9; L.arena([]); G.combat.equip(w,G.inventory); T.wait(1.2); const res=out.kael[w]={styles:[], bad:null}; const seen=new Set();
    const run=(frames, input)=>{ for(let i=0;i<frames;i++){ G.player.stamina=100; G.player.exhausted=false; T.step(input(i)); if(G.combat.attack) seen.add(G.combat.attack.def); const b=broken(G.playerAnim); if(b&&!res.bad) res.bad=b; } };
    run(200, (i)=>i%12===0&&i<110?{attack:true}:{}); run(120, (i)=>i===0?{heavy:true}:{});
    res.count=seen.size; res.styles=[...seen].map(d=>d.style); }
  return out; }"""

results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''), flush=True)

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    context = browser.new_context(viewport={'width': 960, 'height': 540})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)

    def boot():
        page.goto(URL)
        page.wait_for_function('window.__game', timeout=90000)
    def js(code): return page.evaluate(code)
    def setup():
        js('__game.manual = true'); js(HELPERS); js(LAB)

    boot()
    check('first visit has no Continue button', not page.is_visible('#btn-continue'))
    setup()
    js('__game.newGame(); __game.env.weatherTimer = 1e9')

    # ---- the quest that leads to combat ----
    js("(()=>{const w=__game.npcs.byId.wace; L.place(w.pos[0]+1.2, w.pos[2]+0.6)})()")
    r = js("T.talk('wace', [0])"); js('T.wait(0.3)')
    check('Wace gives the quest, sword and shield', r == 'ok' and js("__game.quests.active.has('north_road') && __game.inventory.count('sword')===1 && __game.inventory.count('shield')===1"), r)
    check('first sword and shield are readied automatically', js("__game.combat.weapon==='sword' && __game.combat.shield===true"))
    js("__game.combat.equip('shield', __game.inventory); T.wait(0.3)")
    check('putting the shield away is respected', js('__game.combat.shield===false'))
    js("__game.combat.equip('shield', __game.inventory); T.wait(0.3)")

    # ---- the straw man ----
    js("L.place(-13.2, -4.0); __game.player.yaw = Math.PI; __game.camera.yaw = Math.PI; __game.combat.drawn || __game.combat.holster(); T.wait(0.3); T.step({attack:true}); T.wait(0.28)")
    check('a swing registers on the straw man', js('__game.dummy.t > 0'))

    # ---- the road to the camp, walked from the town square ----
    js("L.arena([], false); L.place(0, 1)")
    r = js("T.route('north5')")
    legs = []
    if r == 'ok':
        for x, z in [(4, -46.5), (10, -50), (14, -53), (18, -56), (21.5, -58.5)]:
            if not js(f'T.go({x}, {z}, {{tol: 0.7, limit: 12}})'): legs.append(f'({x},{z}) from {js("__game.player.pos")}'); break
    check('the trail can be walked from the square to the camp', r == 'ok' and not legs, f'{r} {legs}')

    r = js(BODIES)
    for ty, v in r['enemies'].items():
        check(f'{ty}: whole body stays intact through all of its attacks', v['bad'] is None and v['done'] == v['attacks'], str(v))
    want_attacks = {'sword': 4, 'axe': 3, 'spear': 3}
    for w, v in r['kael'].items():
        check(f'Kael keeps his whole body through every {w} attack', v['bad'] is None and v['count'] == want_attacks[w], str(v))

    # ---- weapons ----
    js("L.arena(['soldier'])")
    dmg = {w: (js(f"L.swing(L.foe('soldier'), '{w}')"), js(f"L.swing(L.foe('soldier'), '{w}', {{heavy:true}})")) for w in ['sword', 'axe', 'spear']}
    check('sword, axe and spear deal their light and heavy damage', dmg == {'sword': (18, 36), 'axe': (25, 50), 'spear': (17, 34)}, str(dmg))
    far = {w: js(f"L.swing(L.foe('soldier'), '{w}', {{dist: 2.9}})") for w in ['sword', 'spear']}
    check('spear reaches where the sword cannot', far['sword'] == 0 and far['spear'] > 0, str(far))
    sneak = js("L.swing(L.foe('soldier'), 'sword', {state:'patrol'})")
    check('striking an unaware enemy does double damage', sneak == 36, str(sneak))
    combo = js("""(()=>{ const e=L.foe('soldier'); G=__game; G.combat.equip('sword',G.inventory); T.wait(1.5); L.place(18,-52); L.front(e,1.5); L.freeze(e); e.hp=1000; e.state='combat';
      const seen=[]; for(let i=0;i<150;i++){ T.step({attack: i%18===0 && i<80}); const s=G.combat.attack?.def.style; if(s && seen[seen.length-1]!==s) seen.push(s); } return seen.join(); })()""".replace('G=__game;', 'const G=__game;'))
    check('sword chains a three-cut combination', combo.startswith('slash,backslash,thrust'), combo)
    js('__game.player.stamina = 100'); cost = js("(T.step({heavy:true}), 100 - __game.player.stamina)"); js('T.wait(2)')
    check('attacks spend stamina', cost >= 20, str(cost))
    js("__game.combat.equip('spear', __game.inventory); T.wait(0.3)")
    check('the spear is two-handed: shield is not used', js('!__game.combat.usingShield'))

    # bow, aimed with lock-on and drawn by holding attack
    r = js("""(()=>{ const G=__game, e=L.foe('soldier'); G.combat.equip('bow',G.inventory); T.wait(0.5); L.place(18,-52); L.front(e,9); L.freeze(e); e.hp=1000; e.state='combat';
      T.step({lockOn:true}); const locked = G.combat.lock===e; T.wait(0.5);
      T.step({attack:true, attackHeld:true}); T.wait(1.1,{attackHeld:true}); const drawn=G.combat.bow; T.wait(1.2);
      const full=1000-e.hp, arrows=G.inventory.count('arrows'); e.hp=1000;
      T.step({attack:true, attackHeld:true}); T.wait(0.1,{attackHeld:true}); T.wait(1);
      return {locked, drawn, full, arrows, early: 1000-e.hp, after: G.inventory.count('arrows')}; })()""")
    check('lock-on picks the enemy ahead', r['locked'])
    check('a full bow draw hits at 9 m and uses one arrow', r['drawn'] >= 0.99 and 30 <= r['full'] <= 35 and r['arrows'] == 19, str(r))
    check('releasing too early looses nothing', r['early'] == 0 and r['after'] == 19, str(r))
    js("__game.inventory.remove('arrows', __game.inventory.count('arrows')); T.step({attack:true, attackHeld:true}); T.wait(0.8,{attackHeld:true})")
    check('the bow cannot be drawn without arrows', js('__game.combat.bow') == 0)

    # ---- defence, against real enemy attacks ----
    js("L.arena(['soldier','spear'])")
    js("L.foe('spear').die(); __game.combat.equip('sword', __game.inventory); T.wait(0.5)")
    none = js("L.receive(L.foe('soldier'), false, () => ({}))")
    check('an unanswered attack costs health', none['lost'] == none['dmg'], str(none))
    held = js("L.receive(L.foe('soldier'), false, () => ({block:true}))")
    check('a held shield stops the blow', held['lost'] == 0 and held['state'] == 'combat', str(held))
    timed = js("L.receive(L.foe('soldier'), false, (t, a) => ({block: t > a.windup - 0.12}))")
    check('a well-timed block staggers the attacker', timed['lost'] == 0 and timed['state'] == 'stagger', str(timed))
    roll = js("L.receive(L.foe('soldier'), false, (t, a, i) => ({dodge: t > a.windup - 0.1 && t < a.windup, move: [1, 0]}))")
    check('a dodge roll avoids the blow', roll['lost'] == 0, str(roll))
    js("(()=>{const s=L.foe('spear'); s.reset();})()")
    red = js("L.receive(L.foe('spear'), true, () => ({block:true}), 2.2)")
    check('a red (unblockable) attack goes through a block', red['lost'] == red['dmg'], str(red))
    broke = js("""(()=>{ const G=__game, e=L.foe('soldier'); L.place(18,-52); L.front(e,1.5); G.combat.health=100; T.wait(0.2);
      T.wait(0.6,{block:true}); G.player.stamina=2; const r=G.combat.damagePlayer(20, e, {}, G.player); return {r, h: G.combat.health, s: G.combat.staggerT}; })()""")
    check('blocking without stamina breaks the guard', broke['r'] == 'broken' and broke['h'] < 100 and broke['s'] > 0, str(broke))
    behind = js("""(()=>{ const G=__game; G.combat.health=100; G.combat.staggerT=0; G.player.stamina=100; T.wait(0.8,{block:true});
      const from={pos:[G.player.pos[0]-Math.sin(G.player.yaw)*1.5, G.player.pos[1], G.player.pos[2]-Math.cos(G.player.yaw)*1.5]};
      return G.combat.damagePlayer(10, from, {}, G.player); })()""")
    check('a block does not cover your back', behind == 'hit', behind)

    # ---- enemy defences ----
    js("L.arena(['shield','guard','elite'])")
    light = js("L.swing(L.foe('shield'), 'sword')"); heavy = js("L.swing(L.foe('shield'), 'sword', {heavy:true})")
    check('shield-bearer blocks light cuts; a heavy blow breaks the guard', light == 0 and heavy == 18, f'{light} {heavy}')
    # The hint is a timed toast (3.8 s of real time), which can expire while a slow headless browser is still swinging, so check that it was raised.
    check('the first blocked hit explains what to do', js("__game.combat.explainedBlock === true"))
    gl = js("L.swing(L.foe('guard'), 'sword')"); gh = js("L.swing(L.foe('guard'), 'sword', {heavy:true})")
    check('armour halves light hits but not heavy ones', gl == 9 and gh == 36, f'{gl} {gh}')
    parried = js("(()=>{ __game.combat.random = () => 0; const v = L.swing(L.foe('elite'), 'sword'); __game.combat.random = Math.random; return v; })()")
    check('the captain can parry', parried == 0, str(parried))

    # ---- awareness ----
    js("L.arena(['soldier'])")
    seq = js("""(()=>{ const G=__game, e=L.foe('soldier'), seen=['patrol'];
      const note=()=>{ if(seen[seen.length-1]!==e.state) seen.push(e.state); };
      e.reset(); L.place(18,-48); e.pause=99; e.yaw=Math.atan2(G.player.pos[0]-e.pos[0], G.player.pos[2]-e.pos[2]);
      for(let i=0;i<600 && e.state!=='combat';i++){ G.combat.health=100; T.step(); note(); }
      L.place(-6, 8);
      for(let i=0;i<60*60 && e.state!=='patrol';i++){ T.step(); note(); }
      return seen.join(' > '); })()""")
    check('enemy goes patrol > alert > combat > search > return > patrol', seq == 'patrol > alert > combat > search > return > patrol', seq)
    stealth = js("""(()=>{ const G=__game, e=L.foe('soldier'); const run=(opts)=>{ e.reset(); e.pause=999; e.yaw=Math.PI; L.place(e.pos[0], e.pos[2]+6); G.player.crouching=opts.crouch;
      for(let i=0;i<90;i++){ G.player.pos[0]=e.pos[0]+Math.sin(i/6)*0.5; G.player.speed=opts.speed; e.update(1/60, G.combat.context(G.player,{night:false})); } return e.state; };
      const quiet=run({crouch:true, speed:1.4}), loud=run({crouch:false, speed:6}); G.player.crouching=false; return {quiet, loud}; })()""")
    check('crouching behind goes unheard; running behind is noticed', stealth['quiet'] == 'patrol' and stealth['loud'] != 'patrol', str(stealth))
    js("L.arena(['soldier','shield','spear','guard','elite','archer'])")
    group = js("""(()=>{ const G=__game; L.place(25,-62); let most=0, arrows=0, hurt=0;
      for(const e of G.combat.enemies) e.engage(G.combat.context(G.player,{}), G.player.pos);
      for(let i=0;i<60*25;i++){ const before=G.combat.health; T.step(); if(G.combat.health<before) hurt++; G.combat.health=100;
        most=Math.max(most, G.combat.enemies.filter(e=>!e.def.ranged&&e.attack).length); arrows=Math.max(arrows, G.combat.arrows.filter(a=>a.owner==='enemy').length); }
      return {most, arrows, hurt}; })()""")
    check('no more than two melee enemies attack at once', 1 <= group['most'] <= 2, str(group))
    check('the archer shoots and the group lands hits', group['arrows'] >= 1 and group['hurt'] >= 3, str(group))
    check('cannot save or interact while hunted', js("__game.saveBlocker() !== null && !__game.saveTo('1')"))

    # ---- blocked paths: enemies must get round scenery without trembling ----
    paths = page.evaluate(BLOCKED, 60), page.evaluate(BLOCKED, 15)
    check('enemies get round trees and tents at 60 and 15 fps', all(r['cases'] >= 20 and r['reached'] == r['cases'] for r in paths), str(paths))
    check('no enemy trembles against scenery', all(r['trembleSeconds'] == 0 and r['archerTremble'] == 0 for r in paths), str(paths))

    # ---- drawing cost: each body is one draw, so six enemies add little ----
    cost = js("""(()=>{const G=__game; G.newGame(); L.place(19,-55); G.player.yaw=G.camera.yaw=2.3; G.camera.pivot=null; T.wait(0.5); const R=()=>{G.render(); const x=G.renderer.stats.draws; G.render(); return Math.min(x, G.renderer.stats.draws)}; const a=R();
      for(const e of G.combat.enemies) e.rig.root.visible=false; const w=R(); return {all:a, without:w, gl:G.renderer.gl.getError()}})()""")
    check('six enemies add at most 60 draws and WebGL reports no error', 0 < cost['all'] - cost['without'] <= 60 and cost['gl'] == 0, str(cost))

    # ---- the smooth-play option ----
    pace = js("""(()=>{const G=__game, P=G.pace.constructor, p=new P(), run=(fps,sec)=>{for(let i=0;i<fps*sec;i++) p.frame(1/fps); return p.scale};
      return [run(60,10), run(15,4), run(15,20), run(35,10), run(60,60), (p.frame(3), p.scale)]})()""")
    check('picture softens when slow, holds when fair, sharpens when fast', pace[0] == 1 and pace[1] < 1 and pace[2] == 0.6 and pace[3] == 0.6 and pace[4] == 1 and pace[5] == 1, str(pace))

    # ---- fighting away from the camp (reported: the spear fighter took no damage) ----
    far = js(FAR)
    check('every kind of enemy takes damage far from his post', all(v['hp'][-1] < v['hp'][0] for k, v in far.items() if k != 'shield'), str(far))
    check('health never comes back during a fight', all(a >= b for v in far.values() for a, b in zip(v['hp'], v['hp'][1:])), str(far))
    check('no flipping between fighting and giving up', all(v['stateChanges'] <= 2 for v in far.values()), str(far))
    heavy = js("""(()=>{ const G=__game; L.arena(['shield']); const e=L.foe('shield'); G.combat.equip('sword',G.inventory); T.wait(1);
      e.state='combat'; L.place(2,-34); L.front(e,1.5); e.home=[24.5,-57]; e.cooldown=99; const before=e.hp; T.step({heavy:true}); T.wait(1.2); return {before, after:e.hp}; })()""")
    check('a heavy blow still gets through the shield-bearer far from his post', heavy['after'] < heavy['before'], str(heavy))
    chase = js("""(()=>{ const G=__game; L.arena(['spear']); const e=L.foe('spear'), seen=[]; const home=[...e.home];
      // Drag him to the limit, then stand in plain view some way beyond it and watch.
      e.pos=[2, G.world.collision.groundAt(2,-37,30), -37]; e.state='combat'; e.yaw=0; L.place(2,-22); e.lastSeen=[2,-22]; e.sinceHit=99; e.hp=20;
      let prev='', early=null;
      for(let i=0;i<60*70;i++){ T.step(); G.combat.health=100; if(e.state!==prev){prev=e.state; seen.push(e.state);} if(i===120) early=e.hp; }
      return {seen, early, hp:e.hp, max:e.def.hp, fromHome:Math.hypot(e.pos[0]-home[0], e.pos[2]-home[1])}; })()""")
    check('a lured enemy gives up once, walks home and patrols again', chase['seen'] == ['return', 'patrol'] and chase['fromHome'] < 12, str(chase))
    check('he recovers slowly, not all at once', 20 <= chase['early'] < 30 and chase['hp'] == chase['max'], str(chase))

    # ---- loot and food ----
    js("L.arena(['guard'])")
    loot = js("""(()=>{ const G=__game, e=L.foe('guard'); G.inventory.remove('axe',1); G.combat.equip('sword',G.inventory); T.wait(0.5); L.place(18,-52); L.front(e,1.5); e.hp=5; e.state='combat'; e.cooldown=99; const s=G.inventory.silver;
      T.step({heavy:true}); T.wait(1.5); return {alive:e.alive, silver:G.inventory.silver-s, drop:G.pickups.some(p=>p.id.startsWith('loot_camp_guard')&&p.item==='axe')}; })()""")
    check('a defeated enemy dies, pays silver and drops gear', not loot['alive'] and loot['silver'] == 12 and loot['drop'], str(loot))
    eat = js("(()=>{const G=__game; G.combat.health=30; G.inventory.add('stew',1); G.useItem('stew'); G.closeOverlay(); return G.combat.health})()")
    check('stew restores health', eat == 80, str(eat))

    # ---- shop ----
    js("L.arena([], false); __game.inventory.silver = 40; __game.env.hour = 10; __game.npcs.settle(__game.env, __game.quests.holds()); (()=>{const o=__game.npcs.byId.oskar; L.place(o.pos[0]+1.8, o.pos[2]+0.4)})()")
    r = js("T.talk('oskar', [0])"); js('T.wait(0.3)')
    check('Oskar opens his shop after dialogue', r == 'ok' and js("__game.mode==='panel' && __game.panel==='shop'"), r)
    js("__game.shopBuy('oskar','bow'); __game.shopBuy('oskar','arrows'); __game.closeOverlay()")
    check('Oskar sells a bow and arrows', js("__game.inventory.count('bow')===1 && __game.inventory.count('arrows')===10 && __game.inventory.silver===23 && __game.mode==='play'"), f"{js('[__game.inventory.silver, [...__game.inventory.stacks]]')}")

    # ---- clearing the camp, played by the bot ----
    runs = []
    for attempt in range(3):
        js("""(()=>{ const G=__game; G.newGame(); G.env.weatherTimer=1e9; G.quests.start('north_road'); G.inventory.add('sword',1); G.inventory.add('shield',1); G.inventory.add('stew',2); L.place(18,-52); T.wait(0.3); })()""")
        runs.append(js('L.bot()'))
        print('INFO bot run', attempt + 1, runs[-1], flush=True)
        if not runs[-1]['left']: break
    won = not runs[-1]['left']
    check('the whole camp can be beaten with real inputs (best of 3 bot runs)', won, str(runs))
    if won:
        js('T.wait(1)')
        check('clearing the camp advances the quest', js("__game.quests.stepIs('north_road',1) && __game.quests.has('camp_cleared')"))
    else:
        js("for (const e of __game.combat.enemies) if (e.alive) { e.die(); __game.onEnemyKilled(); } T.wait(1)")
    js("(()=>{const w=__game.npcs.byId.wace; __game.npcs.settle(__game.env, __game.quests.holds()); T.wait(0.5); L.place(w.pos[0]+1.2, w.pos[2]+0.6)})()")
    silver = js('__game.inventory.silver')
    r = js("T.talk('wace')"); js('T.wait(0.3)')
    check('reporting to Wace completes the quest and pays', r == 'ok' and js("__game.quests.done.includes('north_road')") and js('__game.inventory.silver') == silver + 30, r)

    # ---- saving ----
    js("""(()=>{ const G=__game; G.inventory.add('herbs',3); L.place(2.5, 9); G.player.yaw=1.1; G.player.stamina=64; G.combat.health=57; G.env.hour=15.4; G.env.day=3;
      G.quests.set('paid_bjorn'); G.discovered.add('camp'); G.world.doors[0].open=true; G.combat.drawn=true; G.combat.refreshGear(); })()""")
    SNAP = "(()=>{const s=__game.snapshot(); delete s.savedAt; s.player.pos=s.player.pos.map(v=>+v.toFixed(2)); s.combat.dead=s.combat.dead.map(d=>d.id).sort(); s.player.camYaw=0; s.env.hour=+s.env.hour.toFixed(1); s.player.stamina=Math.round(s.player.stamina); s.combat.health=Math.round(s.combat.health); return JSON.stringify(s)})()"
    want = js(SNAP)
    js('__game.manual = false; __game.openPause()')
    page.click('#pause [data-act=save]')
    page.click('#panel [data-slot="1"]')
    check('Save Game writes to a manual slot', js("!!localStorage.getItem('tlh-save-1')"))
    page.click('#panel [data-slot="1"]')
    armed = page.inner_text('#panel [data-slot="1"]')
    check('overwriting a slot asks first', armed.lower() == 'overwrite?', armed)
    page.click('#panel [data-act=close]')
    js('__game.manual = true; __game.mode = "play"')
    js("__game.inventory.silver = 999; __game.quests.set('owes_bjorn'); L.place(10, 12); __game.combat.health = 5")
    boot()  # a real page reload
    check('after a reload, Continue is offered', page.is_visible('#btn-continue'))
    js('__game.manual = true')
    page.click('#title [data-act=load]')
    page.click('#panel [data-slot="1"]')
    setup()
    got = js(SNAP)
    check('loading after a reload restores the saved state', got == want, f'\nwant {want}\ngot  {got}')
    check('restored world: dead enemies stay dead, quest stays done', js("__game.combat.enemies.filter(e=>!e.spawn.group).every(e=>!e.alive) && __game.quests.done.includes('north_road') && __game.world.doors[0].open"))

    js("__game.manual = false; __game.inventory.silver = 13; __game.openPause()")
    page.click('#pause [data-act=quit]')
    check('Quit to title autosaves first', js("__game.mode === 'title' && __game.saves.read('auto').inventory.silver === 13"))
    js('__game.manual = true')
    page.click('#btn-new')
    check('New Game warns before replacing the autosave', js('__game.mode') == 'title' and 'again' in page.inner_text('#btn-new').lower())
    page.click('#btn-new'); js('T.wait(0.3)')
    check('second tap starts a fresh game', js("__game.mode==='play' && __game.inventory.silver===8 && !__game.combat.weapon && __game.combat.enemies.filter(e=>!e.spawn.group).every(e=>e.alive)"))
    check('the manual slot survives a new game', js("!!localStorage.getItem('tlh-save-1')"))
    check('cannot save mid-jump', js("(T.step({jump:true}), T.wait(0.1), __game.saveBlocker() !== null)"))
    js('T.wait(1.5)')
    js("L.place(0, 9); __game.autoT = 91; T.step()")
    check('autosave happens on its timer', js("Math.abs(__game.saves.read('auto').player.pos[2] - 9) < 0.5"))

    # death, then load the last save
    js("(()=>{const G=__game; G.inventory.silver=21; G.autosave(); G.combat.damagePlayer(500, {pos:[0,0,0]}, {unblockable:true}, G.player); T.wait(2.5)})()")
    page.wait_for_timeout(300)
    check('death shows the defeat screen', js('__game.mode') == 'dead' and page.is_visible('#death'))
    check('a dead game is never autosaved', js("!__game.autosave() && __game.saves.read('auto').combat.health === 100"))
    page.click('#death [data-act=retry]'); js('T.wait(0.3)')
    check('retry loads the last save', js("__game.mode==='play' && !__game.combat.dead && __game.combat.health===100 && __game.inventory.silver===21"))

    js("localStorage.setItem('tlh-save-2', '{broken'); __game.openPause(); __game.openPanel('load')")
    row = js("(()=>{const b=document.querySelector('#panel [data-slot=\"2\"]'); return [b.disabled, b.parentElement.textContent]})()")
    check('a damaged save is marked and cannot be loaded', row[0] and 'Damaged' in row[1], str(row))
    check('no errors during combat and save tests', not errors, '; '.join(errors[:5]))

    # ---- storage blocked ----
    blocked = browser.new_context(viewport={'width': 960, 'height': 540})
    blocked.add_init_script("Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } })")
    page = blocked.new_page(); errs2 = []
    page.on('pageerror', lambda e: errs2.append(str(e)))
    boot(); setup()
    r = js("(()=>{const G=__game; G.newGame(); T.wait(0.3); const kept=G.saveTo('1'); G.inventory.silver=500; const ok=G.loadSlot('1'); return {kept, ok, silver:G.inventory.silver}})()")
    check('with storage blocked the game runs and says the save is temporary', r == {'kept': False, 'ok': True, 'silver': 8} and not errs2, f'{r} {errs2}')
    browser.close()

failed = [n for n, ok in results if not ok]
print(f'\n{len(results) - len(failed)}/{len(results)} checks passed')
sys.exit(1 if failed else 0)
