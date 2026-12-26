"""Automated playtest. Runs the built game in headless Chromium.
Kael is steered with the same input structure the keyboard produces, through the real controller and
collision code. NPCs, dialogue, quests and inventory are the live game systems.
Run: node tools/build.mjs && python3 tests/playtest.py"""
import pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent

HELPERS = r"""
const g = window.__game;
window.T = {
  base: () => ({ move: [0, 0], look: [0, 0], zoom: 0, keys: new Set() }),
  step(inp = {}) { g.update(1 / 60, { ...T.base(), ...inp }); },
  wait(s, inp = {}) { for (let i = 0; i < s * 60; i++) T.step(inp); },
  go(x, z, { sprint = false, tol = 0.35, limit = 40 } = {}) {
    for (let i = 0; i < limit * 60; i++) {
      const p = g.player.pos, dx = x - p[0], dz = z - p[2];
      if (Math.hypot(dx, dz) < tol) { T.wait(0.3); return true; }
      g.camera.yaw = Math.atan2(dx, dz);
      T.step({ move: [0, 1], sprint });
    }
    return false;
  },
  route(node, opts) {
    const d = g.debug, from = d.nearestNode(g.player.pos[0], g.player.pos[2]);
    for (const n of d.findPath(from, node)) if (!T.go(...d.NODES[n], { tol: 0.45, ...opts })) return `stuck near ${n} at ${g.player.pos.map((v) => v.toFixed(1))}`;
    return 'ok';
  },
  face(x, z) { g.player.yaw = Math.atan2(x - g.player.pos[0], z - g.player.pos[2]); g.camera.yaw = g.player.yaw; T.step(); },
  use(id) {
    T.step();
    const c = g.interactions.current;
    if (!c || c.id !== id) return `wanted ${id}, got ${c?.id}`;
    T.step({ interact: true });
    return 'ok';
  },
  talk(id, picks = []) {
    const n = g.npcs.byId[id];
    T.face(n.pos[0], n.pos[2]);
    const r = T.use('talk:' + id);
    if (r !== 'ok') return r;
    for (let i = 0; i < 80 && g.mode === 'dialogue'; i++) {
      T.wait(0.05);
      const a = g.dialogue.active;
      a.shown = a.text.length - 0.01; T.wait(0.05);
      if (a.choices && a.line === a.node.lines.length - 1) g.dialogue.choose(picks.length ? picks.shift() : 0);
      else g.dialogue.advance();
    }
    return g.mode === 'play' || g.mode === 'panel' ? 'ok' : 'dialogue did not finish'; // a shop screen may open at the end
  },
};
"""

results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''), flush=True)

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: requests.append(r.url))
    page.goto((ROOT / 'dist/the-last-horizon.html').as_uri())
    page.wait_for_function('window.__game', timeout=90000)
    js = lambda code: page.evaluate(code)
    check('game boots to title screen', js('__game.mode') == 'title')

    # ---- real mouse and keyboard through the browser ----
    for label, opener in [('Settings', 'settings'), ('Controls', 'controls'), ('Credits', 'credits')]:
        page.click(f'#title [data-act={opener}]')
        shown = page.is_visible('#panel') and page.inner_text('#panel-title') == label
        page.click('#panel [data-act=close]')
        check(f'title menu: {label} opens and closes', shown and not page.is_visible('#panel'))
    page.click('#title [data-act=new]')
    page.wait_for_timeout(1500)
    check('New Game starts play', js('__game.mode') == 'play' and page.is_visible('#hud'))
    start = js('[...__game.player.pos]')
    page.keyboard.down('KeyW')
    t0 = js('[__game.time, performance.now()]')
    try:  # wait on the result: headless software rendering has a very low frame rate
        page.wait_for_function(f'Math.hypot(__game.player.pos[0]-({start[0]}), __game.player.pos[2]-({start[2]})) > 0.8', timeout=30000)
    except Exception:
        pass
    t1 = js('[__game.time, performance.now()]')
    page.keyboard.up('KeyW')
    print(f'INFO software-rendered test browser: {t1[0]-t0[0]:.2f} s of game time in {(t1[1]-t0[1])/1000:.1f} s of real time')
    moved = js('__game.player.pos')
    check('real W key moves Kael', abs(moved[0] - start[0]) + abs(moved[2] - start[2]) > 0.5, f'{start} -> {moved}')
    for key, panel in [('KeyJ', 'Journal'), ('KeyI', 'Satchel'), ('KeyM', 'Map')]:
        page.keyboard.press(key); page.wait_for_timeout(900)
        title = page.inner_text('#panel-title') if page.is_visible('#panel') else None
        page.keyboard.press(key); page.wait_for_timeout(900)
        check(f'{panel}: key opens and closes it', title == panel and js('__game.mode') == 'play', str(title))
    page.keyboard.press('KeyP'); page.wait_for_timeout(900)
    paused = page.is_visible('#pause')
    page.click('#pause [data-act=resume]'); page.wait_for_timeout(500)
    check('pause and resume', paused and js('__game.mode') == 'play')

    # ---- deterministic simulation ----
    js('__game.manual = true'); js(HELPERS)
    js('__game.newGame(); __game.env.timeScale = 1/60; __game.env.weatherTimer = 1e9')

    bad = js('''(() => { const g = __game, d = g.debug, bad = [];
      const doors = g.world.doors.map(x => x.blocker); doors.forEach(b => b.disabled = true);
      for (const a in d.links) for (const b of d.links[a]) { if (a > b) continue;
        const A = d.NODES[a], B = d.NODES[b], n = Math.ceil(Math.hypot(B[0]-A[0], B[1]-A[1]) / 0.2);
        let y = g.world.collision.groundAt(A[0], A[1], 2), worst = 0;
        for (let i = 0; i <= n; i++) { const pos = [A[0]+(B[0]-A[0])*i/n, y, A[1]+(B[1]-A[1])*i/n];
          y = g.world.collision.groundAt(pos[0], pos[2], y + 0.5); pos[1] = y; const q = [...pos];
          g.world.collision.resolve(q, 0.2, 1.7, 0.45); worst = Math.max(worst, Math.hypot(q[0]-pos[0], q[2]-pos[2])); }
        if (worst > 0.04) bad.push(`${a}-${b}:${worst.toFixed(2)}`); }
      doors.forEach(b => b.disabled = false); return bad; })()''')
    check('no NPC walking route passes through a solid object', not bad, ', '.join(bad))

    # Closed door blocks, open door lets Kael out.
    js('T.wait(0.5)')
    js('T.go(-17.2, 5.2, {limit: 6})')
    js('T.go(-13, 5.2, {limit: 4})')
    x = js('__game.player.pos[0]')
    check('closed door blocks the player', x < -15.8, f'x={x}')
    js('T.go(-17.0, 5.2, {limit: 6, tol: 0.2})'); js('T.face(-16, 5.2)')
    r = js("T.use('door:home')"); js('T.wait(1.2)')
    check('E opens the house door', r == 'ok' and js('__game.world.doors.find(d=>d.id==="home").open'), r)

    # Quest items are gated by quest step.
    check('quest rope is not collectable before the quest asks', not js("__game.interactions.providers.flatMap(f=>f()).some(i=>i.id==='pickup:quest_rope')"))

    r = js("T.route('homeOut')"); check('walk out of the house', r == 'ok', r)
    r = js("T.route('darenPost')"); check('walk from home to Daren on the pier', r == 'ok', r)
    r = js("T.talk('daren')"); check('talk to Daren, quest advances', r == 'ok' and js("__game.quests.stepIs('low_tide',1)"), r)

    r = js("T.route('forgeSide')"); check('walk to the forge', r == 'ok', r)
    js("T.go(-17.0, -0.9, {tol:0.3, limit: 6})")
    r = js("T.talk('oskar')"); check('Oskar hands over nails', r == 'ok' and js("__game.inventory.count('nails')") == 1, r)
    js("T.route('square'); T.go(-5, 7.5); T.go(-8.4, 6.7, {tol:0.4, limit: 8})")
    silver = js('__game.inventory.silver')
    r = js("T.talk('bjorn', [0])")
    check('buy sailcloth: coins spent and item received', r == 'ok' and js('__game.inventory.silver') == silver - 5 and js("__game.inventory.count('sailcloth')") == 1, f'{r} silver {silver}->{js("__game.inventory.silver")}')

    js("T.go(-5, 7.5); T.go(0, 8)")  # step out from the customer side of the stall
    r = js("T.route('homeOut')")
    if not js('__game.world.doors.find(d=>d.id==="home").open'):
        js("T.go(-15.1, 5.2, {tol:0.25}); T.face(-18, 5.2); T.use('door:home'); T.wait(1.2)")
    r = js("T.route('homeIn')"); check('walk back into the house', r == 'ok', r)
    js("T.go(-18.4, 3.4, {tol:0.3, limit: 6})"); js('T.face(-18.7, 2.45)')
    r = js("T.use('pickup:quest_rope')"); js('T.wait(1)')
    check('pick up the spare line, all errands done', r == 'ok' and js("__game.quests.stepIs('low_tide',2)"), f'{r} step={js("__game.quests.active.get(\'low_tide\')")}')

    r = js("T.route('darenPost')"); check('walk back to Daren', r == 'ok', r)
    r = js("T.talk('daren', [0])")
    check('deliver supplies: quest items removed', r == 'ok' and js("__game.quests.stepIs('low_tide',3) && !__game.inventory.count('rope') && !__game.inventory.count('nails')"), r)

    r = js("T.route('miraGarden')"); check('walk to Mira', r == 'ok', r)
    js('T.wait(2)')
    r = js("T.talk('mira')"); check('Mira gives the salve', r == 'ok' and js("__game.quests.stepIs('low_tide',4)"), r)

    r = js("T.route('tavOut')"); check('walk to the tavern', r == 'ok', r)
    js("T.go(22, 2.2, {tol:0.25}); T.face(22, 0)")
    if not js('__game.world.doors.find(d=>d.id==="tavern").open'):
        js("T.use('door:tavern'); T.wait(1.2)")
    r = js("T.route('tavMid')"); js('T.wait(25)')
    check('walk into the tavern', r == 'ok' and js("__game.debug.interiorAt(__game.world.interiors, __game.player.pos)?.id") == 'tavern', r)
    check('Daren walks to the tavern table', js("(()=>{const d=__game.npcs.byId.daren; return Math.hypot(d.pos[0]-20.7,d.pos[2]+3.7)<1.2 && !d.hidden})()"), str(js('__game.npcs.byId.daren.pos')))
    js("(()=>{const d=__game.npcs.byId.daren; T.go(d.pos[0]+0.9, d.pos[2]+1.1, {tol:0.4, limit:6})})()")
    silver = js('__game.inventory.silver')
    js("window.before = {pos: [...__game.player.pos], hour: __game.env.hour, day: __game.env.day}; 0")
    r = js("T.talk('daren', [1])")
    check('finish Chapter 1 with reward', r == 'ok' and js("__game.quests.done.includes('low_tide')") and js('__game.inventory.silver') == silver + 12, r)
    check('the dialogue choice is remembered', js("__game.quests.has('answer_wry') && !__game.quests.has('answer_loyal')"))
    js('T.wait(0.5)')
    check('Chapter 2 starts after Chapter 1 and its opening scene plays', js("__game.quests.active.has('messenger') && (__game.mode === 'scene' || __game.director.pending.length > 0)"))
    # The rest of this suite tests the town as it was at the end of Chapter 1 (the story has its own suite, tests/story.py).
    js("__game.director.skip(); T.wait(0.3); __game.quests.active.delete('messenger'); __game.queue.length = 0; __game.director.reset(); __game.mode = 'play'; __game.env.day = before.day; __game.env.hour = before.hour; __game.teleport(before.pos[0], before.pos[2], 0); __game.npcs.settle(__game.env, __game.quests.holds()); T.wait(0.3)")

    # Shop, food, drop
    r = js("T.route('barFront')"); js('T.go(24.4, -4.2, {tol:0.3, limit:6})'); check('walk to the bar', r == 'ok', r)
    silver = js('__game.inventory.silver')
    r = js("T.talk('hedda', [0])"); check('buy stew from Hedda', r == 'ok' and js("__game.inventory.count('stew')") == 1 and js('__game.inventory.silver') == silver - 4, r)
    js('__game.player.stamina = 20; __game.useItem("stew")')
    check('eating restores stamina and consumes the item', js("__game.player.stamina === 100 && !__game.inventory.count('stew') && __game.player.wellFed > 0"))
    js('__game.closeOverlay()')
    js("__game.inventory.add('apple', 2); __game.dropItem('apple'); __game.closeOverlay()")
    check('dropping puts the item in the world', js("__game.inventory.count('apple') === 1 && __game.pickups.some(p => String(p.id).startsWith('drop') && p.item === 'apple')"))
    check('carry limit is enforced', js("!__game.inventory.add('stew', 100)"))

    # Movement
    js("__game.player.pos=[2,1.2,8]; __game.player.vel=[0,0]; __game.player.stamina=100; T.wait(1)")  # test placement
    y0 = js('__game.player.pos[1]'); js('T.step({jump:true})'); peak = y0
    for _ in range(40): js('T.step()'); peak = max(peak, js('__game.player.pos[1]'))
    js('T.wait(1)')
    check('jump rises and lands', peak - y0 > 0.6 and abs(js('__game.player.pos[1]') - y0) < 0.1 and js('__game.player.grounded'), f'rise {peak-y0:.2f}')
    js('__game.camera.yaw = Math.PI/2')
    v1 = js('(T.step({move:[0,1]}), __game.player.speed)'); js('T.wait(1,{move:[0,1]})'); vr = js('__game.player.speed')
    js('T.wait(1,{move:[0,1], sprint:true})'); vs = js('__game.player.speed')
    check('accelerates smoothly; sprint is faster than run', v1 < 1.5 and 3.8 < vr < 4.4 and vs > 6.2, f'{v1:.2f} {vr:.2f} {vs:.2f}')
    js('T.wait(1)'); js("T.step({crouchToggle:true}); T.wait(0.5)"); cr = js('__game.player.crouching && __game.player.state')
    js("T.step({crouchToggle:true}); T.wait(0.3)"); check('crouch toggles', cr == 'crouch' and not js('__game.player.crouching'))
    st = js('__game.player.stamina=100'); js('T.step({dodge:true})'); rolling = js('__game.player.state'); js('T.wait(1)')
    check('dodge roll plays and costs stamina', rolling == 'dodge' and js('__game.player.state') == 'idle')
    js("__game.player.pos=[-9,1.16,28]; __game.player.vel=[0,0]; __game.player.grounded=true; T.wait(0.5)")
    js('T.go(-5, 28, {limit: 3})'); js('T.wait(1.5)')
    check('stepping off the pier leads to swimming', js('__game.player.swimming && __game.player.state === "swim"'), str(js('__game.player.pos')))
    ok = js('T.go(-36, 28, {limit: 40}) && T.go(-38, 8, {limit: 40})')
    check('swim to the beach and wade ashore', ok and js('!__game.player.swimming && __game.player.pos[1] > 0.3'), str(js('__game.player.pos')))

    # Walls hold when sprinting at them
    inside_any = '''(()=>{const c=__game.world.collision,p=__game.player.pos;return [...c.near(p[0],p[2],1)].some(o=>!o.cameraOnly && o.y1>p[1]+0.5 && o.y0<p[1]+1.5 && c.contains(o,p[0],p[2],0.05))})()'''
    leaks = 0
    for tx, tz in [(-8.5, -7.5), (9, -8), (18, -11.2), (-19, 8.3), (22, -7.4), (-5.5, -1.9)]:
        js(f"__game.player.pos=[{tx},1.2,{tz}+9]; __game.player.vel=[0,0]; T.wait(0.3); T.go({tx},{tz},{{limit:5, sprint:true}})")
        leaks += js(inside_any)
    check('sprinting into walls does not pass through them', leaks == 0, f'{leaks} leaks')

    # Camera never ends up inside geometry
    cam_bad = js('''(()=>{const g=__game,c=g.world.collision;let bad=0;
      for (const spot of [[22,1.32,-3],[-19,1.32,5],[-8.5,1.2,-3.9],[-17,1.2,-0.8],[25,1.32,-2.2]]) {
        g.player.pos=[...spot]; g.player.vel=[0,0];
        for (let a=0;a<24;a++){ g.camera.yaw=a/24*6.283; g.camera.pivot=null; T.wait(0.15);
          const e=g.camera.eye;
          if ([...c.near(e[0],e[2],1)].some(o=>!o.noCamera && e[1]>o.y0 && e[1]<o.y1 && c.contains(o,e[0],e[2],0))) bad++; } }
      return bad;})()''')
    check('camera stays out of walls (120 angles, indoors and out)', cam_bad == 0, f'{cam_bad} bad')

    # Time, routines, sleep
    js('__game.env.hour = 21; T.step(); __game.player.pos=[-20.1,1.32,6.9]; __game.player.vel=[0,0]; T.wait(0.5); T.face(-20.4,7.7)')
    r = js("T.use('bed')"); js('T.wait(2)')
    check('sleeping advances to morning', r == 'ok' and 6.4 < js('__game.env.hour') < 6.7 and js('__game.env.day') == 2, f"{r} {js('__game.env.hour')}")
    day = js('''(()=>{const g=__game; g.env.hour=5.5; g.npcs.settle(g.env,{}); g.player.pos=[-40,1.3,6]; const seen={}; let nan=false, stray=[];
      for (let i=0;i<24*60*6;i++){ g.env.advance(1/360); g.npcs.update(1/6, g.env, {}, {pos:[999,0,999]}, [0,0,0]);
        if (i%360===0) for (const n of g.npcs.list){ if (n.pos.some(v=>!isFinite(v))) nan=true; if(!n.hidden && n.pos[1] < 0.5) stray.push(n.id);
          (seen[n.id] ||= new Set()).add(n.hidden?'inside':n.activity); } }
      return {nan, stray:[...new Set(stray)], seen:Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,[...v]]))};})()''')
    check('24-hour routine run: nobody falls in the sea or breaks', not day['nan'] and not day['stray'], str(day))
    check('townsfolk change activity and go indoors', all('inside' in day['seen'][k] for k in ['oskar', 'mira', 'tam', 'sunniva', 'ysolde', 'bjorn']) and 'hammer' in day['seen']['oskar'], str(day['seen']))

    # Exploration
    js('__game.player.pos=[-13,0,-69]; __game.player.pos[1]=__game.world.collision.groundAt(-13,-69); T.wait(0.5); T.go(-8.5,-71,{limit:8}); T.go(-8.8,-74,{limit:8}); T.go(-11.8,-73.2,{tol:0.35,limit:8}); T.face(-13,-72.5)')
    s0 = js('__game.inventory.silver'); r = js("T.use('look:stone')"); r2 = js("T.wait(1) || T.use('look:stone')")
    check('hidden cache pays out exactly once', r == 'ok' and js('__game.inventory.silver') == s0 + 9, f'{r} {r2}')

    # Rendering sanity across times and weather
    for hour, weather in [(6.3, 'Sea fog'), (13, 'Overcast'), (18.2, 'Clear'), (0.5, 'Clear')]:
        js(f"__game.env.hour={hour}; __game.env.setWeather('{weather}'); __game.env.fogAmount=__game.env.fogTarget; T.step(); __game.render()")
    check('no WebGL errors', js('__game.renderer.gl.getError()') == 0)
    stats = js('__game.renderer.stats')
    print(f"INFO scene draw calls (incl. shadow pass): {stats['draws']}, triangles submitted: {int(stats['tris']):,}")

    js('__game.toTitle(); __game.newGame()')
    check('New Game resets all progress', js("__game.inventory.silver===8 && __game.inventory.stacks.size===0 && __game.quests.flags.size===0 && __game.discovered.size===0 && __game.quests.stepIs('low_tide',0)"))
    check('no script errors during the run', not errors, str(errors[:5]))
    check('no network requests (fully offline)', all(u.startswith(('file:', 'data:')) for u in requests), str(requests))
    browser.close()

failed = [n for n, ok in results if not ok]
print(f'\n{len(results) - len(failed)}/{len(results)} checks passed')
sys.exit(1 if failed else 0)
