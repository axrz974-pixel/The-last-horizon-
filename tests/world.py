"""Phase 8 checks: the northern country (road, bridge, lake, Harrowfield, ruins, rewards, map, saving).
Run: node tools/build.mjs && python3 tests/world.py"""
import pathlib, re, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
HELPERS = re.search(r'HELPERS = r"""(.*?)"""', (ROOT / 'tests/playtest.py').read_text(), re.S).group(1)
results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''), flush=True)

# Stand beside an examine point (or NPC) on real ground and let the player settle.
AT = """(x,z)=>{const G=__game; G.player.pos=[x, G.world.collision.groundAt(x,z,400), z]; G.player.vel=[0,0]; G.camera.yaw=G.player.yaw; T.wait(0.7)}"""
ROAD = [[0, -14], [2, -34], [-5, -55], [-2, -78], [6, -104], [9, -124], [5, -143], [3.6, -148], [3.6, -157], [1, -168], [-4, -190], [-4, -205]]

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto((ROOT / 'dist/the-last-horizon.html').as_uri())
    page.wait_for_function('window.__game', timeout=120000)
    js = lambda code: page.evaluate(code)
    js('__game.manual = true'); js(HELPERS); js(f'window.at = {AT}; 0')
    js("__game.newGame(); __game.env.weatherTimer = 1e9; __game.env.hour = 10; __game.env.update(0); __game.npcs.settle(__game.env, __game.quests.holds()); T.wait(0.3)")

    # ---- data ----
    check('every place sits on dry, standable ground', js("""(()=>{const G=__game; const L=G.debug.LOCATIONS; return L.length===23 && L.slice(10).every(l=>{const y=G.world.collision.groundAt(l.pos[0],l.pos[1],400); return y>0.4 && y<40})})()"""))
    check('every examine point is on dry ground', js("""(()=>{const G=__game; return G.debug.EXAMINE.every(x=>G.world.collision.groundAt(x.pos[0],x.pos[1],400)>0.4)})()"""))

    # ---- no dry dips, no sandy flats: low ground in the valley is only ever lake or river ----
    dips = js("""(()=>{const D=__game.debug, N=D.NORTH, bad=[]; const rd=(x,z)=>{let b=1e9; for(let i=0;i+1<N.river.length;i++){const [ax,az]=N.river[i],[bx,bz]=N.river[i+1]; const t=Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(z-az)*(bz-az))/((bx-ax)**2+(bz-az)**2))); b=Math.min(b,Math.hypot(x-ax-(bx-ax)*t,z-az-(bz-az)*t));} return b};
      for(let x=-120;x<=120;x+=3) for(let z=-310;z<=-115;z+=3){ const y=D.terrainHeight(x,z), wet=Math.hypot(x-N.lake.x,z-N.lake.z)<N.lake.r*1.3||rd(x,z)<6; if(y<1.0&&!wet) bad.push([x,z,+y.toFixed(1)]); } return bad.slice(0,5)})()""")
    check('no dry sandy dips in the northern valley', dips == [], str(dips))
    wet = js("""(()=>{const D=__game.debug, L=D.NORTH.lake; return [D.terrainHeight(L.x,L.z), D.terrainHeight(L.x+L.r*0.5,L.z)]})()""")
    check('the lake basin is deep, so the water mesh fills it', wet[0] < -2 and wet[1] < -1.5, str(wet))
    # ---- buildings sit on the ground: the ground under each house's corners is within 1.2 m of its floor ----
    gap = js("""(()=>{const D=__game.debug, out=[]; for(const [x,z,fy] of [[-16,-205,2.2],[8,-206,2.2],[9,-229,2.2],[-16,-241,2.2],[8,-243,2.2],[22,-213,2.2],[-15,-224,2.2],[20,-234,2.2]]) for(const [dx,dz] of [[-3,-3],[3,-3],[-3,3],[3,3]]) { const g=D.terrainHeight(x+dx,z+dz); if(Math.abs(g-fy)>1.2) out.push([x,z,+g.toFixed(1)]); } return out})()""")
    check('all Harrowfield buildings stand on level ground', gap == [], str(gap))

    # ---- walk the whole road north, on foot ----
    js("__game.player.pos=[0,1.2,12]; T.wait(0.3)")
    ok, bridge_y, swam = True, None, False
    for i, (x, z) in enumerate(ROAD):
        r = js(f"(()=>{{const ok=T.go({x},{z},{{sprint:true,tol:1.2,limit:30}}); return [ok, __game.player.pos[1], __game.player.swimming]}})()")
        swam = swam or r[2]
        if (x, z) == (3.6, -148): bridge_y = js("(()=>{T.go(3.6,-152.4,{sprint:true,tol:0.5,limit:6}); return [__game.player.pos[1], __game.player.swimming]})()")
        if not r[0]:
            ok = False; print('INFO stuck at', (x, z), js('__game.player.pos.map(v=>+v.toFixed(1))'), flush=True); break
    check('the North Road can be walked from Greyhaven to Harrowfield', ok)
    check('the river is crossed on the bridge deck, not by swimming', bridge_y and abs(bridge_y[0] - 4.0) < 0.25 and not bridge_y[1] and not swam, str(bridge_y))
    check('walking the road discovers the new places', js("['longroad','stonebridge'].every(i=>__game.discovered.has(i))"))
    js("T.go(-4,-214,{sprint:true,tol:1.5,limit:20}); T.wait(0.3)")
    check('arriving banners Harrowfield and discovers it', js("__game.discovered.has('harrowfield') && __game.placeName()==='Harrowfield'"))
    check('the road really is far from the harbour (over 200 m)', js("Math.hypot(__game.player.pos[0], __game.player.pos[2]) > 200"))

    # ---- water: lake is swimmable, dock fishing is offered ----
    js("at(58,-172)")
    js("T.wait(0.8)")
    check('the lake is deep enough to swim in', js("__game.player.swimming"))
    js("__game.inventory.add('rod',1); at(50.4,-161.2); T.wait(0.3)")
    check('the lake dock offers fishing', js("__game.interactions.current?.id?.startsWith('fish:50.4')"), js("String(__game.interactions.current?.id)"))
    js("T.step({interact:true}); T.wait(0.2)")
    check('casting from the dock starts fishing', js("!!__game.fishing"))
    js("__game.fishing=null")

    # ---- Harrowfield people ----
    js("__game.env.hour = 10; __game.env.update(0); __game.npcs.settle(__game.env, __game.quests.holds()); T.wait(0.3)")
    check('Garrick, Wenna and Hob are all in their posts at 10:00', js("""(()=>{const G=__game; const near=(id,x,z)=>Math.hypot(G.npcs.byId[id].pos[0]-x, G.npcs.byId[id].pos[2]-z)<3; return near('garrick',-17.6,-221.4)&&near('wenna',2.2,-215.6)&&near('hob',45.4,-262.8)})()"""))
    js("__game.env.hour = 2; __game.npcs.settle(__game.env, __game.quests.holds())")
    check('at 2 am the villagers are indoors', js("['garrick','wenna','hob'].every(i=>__game.npcs.byId[i].hidden)"))
    js("__game.env.hour = 10; __game.npcs.settle(__game.env, __game.quests.holds()); __game.inventory.silver=60")
    js("(()=>{const n=__game.npcs.byId.wenna; at(n.pos[0]+0.3,n.pos[2]-1.4)})()")
    r = js("T.talk('wenna',[0])"); js("T.wait(0.3)")
    check('Wenna opens a shop', r == 'ok' and js("__game.panel==='shop'"), r)
    page.click('#panel-body button:has-text("Buy 4")')
    check('wool is cheap here (4) and goes into the satchel', js("__game.inventory.count('cloth')===1 && __game.inventory.silver===56"))
    check('Ysolde in Greyhaven pays more for that wool than Wenna charges', js("""(()=>{const S=__game.debug.SHOPS; return S.ysolde.buys.cloth > S.wenna.sells.find(e=>e.item==='cloth').price})()"""))
    check('Garrick pays more for fish than the harbour does', js("""(()=>{const S=__game.debug.SHOPS; return S.garrick.buys.eel > S.hedda.buys.eel && S.garrick.buys.cod > S.hedda.buys.cod})()"""))
    page.click('#panel [data-act=close]')

    # ---- exploration rewards ----
    js("__game.player.pos=[-60,3.2,-150]; T.wait(0.5)")
    wild = js("__game.combat.enemies.filter(e=>e.spawn.group==='wild').map(e=>e.spawn.id)")
    check('five outlaws hold the barrow and the chapel', len(wild) == 5, str(wild))
    check('they do not count as the deserters\' camp', js("__game.combat.enemies.filter(e=>!e.spawn.group).length===6"))
    js("__game.combat.enemies.forEach(e=>{ if(e.spawn.group==='wild') e.dormant=true })")
    js("__game.inventory.silver=0; at(-58,-233.3)")
    r1 = js("T.use('look:chapelchest')")
    check('the chapel chest pays silver and a relic once', r1 == 'ok' and js("__game.inventory.silver===22 && __game.inventory.count('relic')===1 && __game.quests.has('found_chapel')"), r1)
    js("T.wait(0.8)"); js("T.use('look:chapelchest')")
    check('opening it again pays nothing more', js("__game.inventory.silver===22 && __game.inventory.count('relic')===1"))
    js("at(-71.4,-150)")
    r2 = js("T.use('look:barrowchest')")
    check('the barrow chest gives the Scale Coat and Kael wears it', r2 == 'ok' and js("__game.inventory.count('mail')===1 && __game.combat.armor==='mail'"), r2)
    js("__game.combat.armor=null; at(-90.1,-262)")
    js("(()=>{const G=__game; G.inventory.silver=0; })()")
    r3 = js("T.use('look:cairn')")
    check('the windy cairn pays silver from the hilltop', r3 == 'ok' and js("__game.inventory.silver===26 && __game.quests.has('found_cairn')"), r3)
    check('the hill really is a hill (cairn over 15 m above the valley)', js("__game.world.collision.groundAt(-90.1,-262,400) - __game.world.collision.groundAt(-60,-262,400) > 12"))
    js("__game.inventory.silver=0; while(__game.inventory.add('salt',1)); while(__game.inventory.add('herbs',1)); at(51.6,-261.2)")
    r4 = js("T.use('look:lodgecache')")
    check('a full satchel refuses chest loot and the chest is not spent', r4 == 'ok' and js("!__game.quests.has('found_lodge') && __game.inventory.silver===0"), r4)
    js("__game.inventory.remove('salt', __game.inventory.count('salt')); __game.inventory.remove('herbs', __game.inventory.count('herbs')); T.wait(0.8)")
    js("T.use('look:lodgecache')")
    check('after making room the lodge chest pays out', js("__game.quests.has('found_lodge') && __game.inventory.count('arrows')===20 && __game.inventory.silver===10"))
    js("__game.discovered.clear(); for (const n of [8,14,23]) __game.quests.flags.delete('explore_'+n); __game.inventory.silver=0; for (const l of __game.debug.LOCATIONS.slice(0,8)) __game.discovered.add(l.id); __game.exploreCheck(); __game.exploreCheck()")
    check('eight places found pays the first exploration reward exactly once', js("__game.inventory.silver===15 && __game.quests.has('explore_8')"))
    js("for (const l of __game.debug.LOCATIONS) __game.discovered.add(l.id); __game.exploreCheck()")
    check('finding all 23 places pays every milestone', js("__game.inventory.silver===15+30+60"))

    # ---- map ----
    js("__game.openPanel('map')")
    check('the map opens, draws the whole world and lists 23 of 23', js("!!document.querySelector('#panel-body canvas.map')") and '23 of 23' in page.inner_text('#panel-body'))
    js("__game.openPanel('map')")  # still open, ok
    page.click('#panel [data-act=close]')
    js("__game.newGame(); T.wait(0.3); __game.openPanel('map')")
    check('a new game shows a small zoomed map', js("!!document.querySelector('#panel-body canvas.map')") and re.search(r'Discovered \d of 23', page.inner_text('#panel-body')))
    page.click('#panel [data-act=close]')

    # ---- bounds and saving ----
    js("__game.player.pos=[0,3,-300]; T.wait(0.2); T.step({move:[0,1]}); T.go(0,-500,{limit:6})")
    check('the world ends at the Marches Stone (z = -330) and the player cannot walk past', js("__game.player.pos[2] >= -330.01"))
    js("__game.newGame(); for (const f of ['found_chapel','found_cairn']) __game.quests.set(f); __game.discovered.add('chapel'); __game.discovered.add('cairn'); __game.inventory.silver=33; __game.player.pos=[-4,2.2,-214]")
    d = js("(()=>{const G=__game; const ok=G.saveTo('2'); G.reset(); const cleared=[G.discovered.size, G.quests.has('found_cairn')]; G.loadSlot('2'); return {ok, cleared, after:[G.discovered.size, G.quests.has('found_cairn'), G.quests.has('found_chapel'), G.inventory.silver, G.player.pos.map(v=>Math.round(v))]}})()")
    check('saving in Harrowfield keeps discoveries, loot flags and position', d['ok'] and d['cleared'] == [0, False] and d['after'][:4] == [2, True, True, 33] and d['after'][4][2] == -214, str(d))
    # ---- sleeping story soldiers must never be saved as corpses (bug seen on a phone in 0.5.1) ----
    r = js("""(()=>{const G=__game; G.newGame(); T.wait(0.3); G.saveTo('2'); G.reset(); G.loadSlot('2'); T.wait(0.3);
      const wm=G.combat.enemies.filter(e=>e.spawn.group==='wm'); return [wm.length, wm.every(e=>e.dormant && e.state!=='dead' && !e.rig.root.visible), JSON.parse(localStorage.getItem('tlh-save-2')).combat.dead.length]})()""")
    check('a fresh save holds no dead soldiers and the Westmere group stays asleep after loading', r[0] == 5 and r[1] and r[2] == 0, str(r))
    r = js("""(()=>{const G=__game; const d=JSON.parse(localStorage.getItem('tlh-save-2')); d.combat.dead=G.combat.enemies.filter(e=>e.spawn.group==='wm').map(e=>({id:e.id,pos:[...e.pos],yaw:0})); localStorage.setItem('tlh-save-2', JSON.stringify(d)); G.reset(); G.loadSlot('2'); T.wait(0.3);
      return G.combat.enemies.filter(e=>e.spawn.group==='wm').every(e=>e.state!=='dead' && e.dormant)})()""")
    check('an older save that recorded sleeping soldiers as dead loads without corpses', r)
    check('no script errors during the whole run', not errors, str(errors[:3]))
    browser.close()

failed = [n for n, ok in results if not ok]
print(f'\n{len(results) - len(failed)}/{len(results)} passed')
sys.exit(1 if failed else 0)
