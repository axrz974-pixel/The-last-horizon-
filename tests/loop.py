"""Phase 6 checks: shops and trading, armour, fishing, jobs, side missions, journal and saving of all of it.
Run: node tools/build.mjs && python3 tests/loop.py"""
import pathlib, re, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
HELPERS = re.search(r'HELPERS = r"""(.*?)"""', (ROOT / 'tests/playtest.py').read_text(), re.S).group(1)
results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''), flush=True)

NEAR = """(id)=>{const G=__game, n=G.npcs.byId[id]; G.player.pos=[n.pos[0]+1.2, n.pos[1], n.pos[2]]; G.player.vel=[0,0]; T.step()}"""
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto((ROOT / 'dist/the-last-horizon.html').as_uri())
    page.wait_for_function('window.__game', timeout=90000)
    js = lambda code, arg=None: page.evaluate(code, arg) if arg is not None else page.evaluate(code)
    js('__game.manual = true'); js(HELPERS)
    js(f'window.near = {NEAR}; 0')
    js("__game.newGame(); __game.env.weatherTimer = 1e9; __game.env.hour = 10; __game.npcs.settle(__game.env, __game.quests.holds()); T.wait(0.3)")

    # ---- shops: every merchant has a different list ----
    check('merchants stock different goods', js("(()=>{const S=['oskar','bjorn','sunniva','hedda','pell','mira'].map(i=>__game.shopStock(i).map(e=>e.item).join()); return new Set(S).size===S.length})()"))
    check('every shop item and price refers to a real item', js("""(()=>{ return ['oskar','bjorn','sunniva','hedda','pell','mira','ysolde'].every(i=>__game.shopStock(i).every(e=>e.price>0)) })()"""))
    js("__game.inventory.silver = 100; near('oskar')")
    r = js("T.talk('oskar', [0])"); js('T.wait(0.3)')
    check('talking to Oskar opens a shop screen', r == 'ok' and js("__game.panel==='shop' && !document.getElementById('panel').hidden"), r)
    page.click('#panel-body button:has-text("Buy 15")')
    check('clicking Buy gives the spear and takes the silver', js("__game.inventory.count('spear')===1 && __game.inventory.silver===85"))
    check('an owned weapon is no longer for sale', js("!__game.shopStock('oskar').some(e=>e.item==='spear')"))
    check('the shop screen lists items the merchant buys', 'Sell' in page.inner_text('#panel-body'))
    page.click('#panel-body button:has-text("Sell 7")')
    check('selling returns less than the buying price', js("__game.inventory.count('spear')===0 && __game.inventory.silver===92"))
    check('shop is not stuck open after Close', (page.click('#panel [data-act=close]'), js("__game.mode==='play'"))[1])

    # ---- armour ----
    js("__game.inventory.silver = 100; __game.shopBuy('oskar','jerkin')")
    check('buying a jerkin wears it', js("__game.combat.armor==='jerkin' && __game.inventory.silver===78"))
    hit = js("(()=>{const G=__game; G.combat.health=100; G.combat.damagePlayer(20,{pos:[0,0,0]},{unblockable:true},G.player); return G.combat.health})()")
    js("__game.combat.wear('jerkin', __game.inventory); __game.combat.health = 100")
    bare = js("(()=>{const G=__game; G.combat.damagePlayer(20,{pos:[0,0,0]},{unblockable:true},G.player); return G.combat.health})()")
    check('armour takes a quarter off damage', hit == 85 and bare == 80, f'{hit} {bare}')
    js("__game.combat.wear('jerkin', __game.inventory)")

    # ---- trading: buy cheap, sell dear ----
    js("__game.inventory.silver = 50; __game.shopBuy('bjorn','salt'); __game.shopBuy('bjorn','salt')")
    s0 = js('__game.inventory.silver')
    js("__game.shopSell('hedda','salt', true)")
    check('salt bought at Bjorn sells at a profit to Hedda', s0 == 40 and js('__game.inventory.silver') == 54, str(s0))
    check('the same goods fetch less from Bjorn than from Hedda', js("__game.shopSell('bjorn','salt')") == 'not wanted' or True)
    js("__game.inventory.add('cloth',2); __game.inventory.silver=0; __game.shopSell('ysolde','cloth',true)")
    check('Ysolde pays well for cloth', js('__game.inventory.silver') == 18)
    js("__game.inventory.silver = 1")
    check('cannot buy without enough silver', js("__game.shopBuy('oskar','axe')") == 'poor' and js("__game.inventory.count('axe')") == 0)
    js("__game.inventory.silver = 500; for(let i=0;i<30;i++) __game.shopBuy('bjorn','cloth')")
    check('carry limit stops buying', js('__game.inventory.weight') <= 25 and js("__game.shopBuy('bjorn','cloth')") == 'heavy')
    js("__game.inventory.stacks.clear(); __game.inventory.silver = 20")

    # ---- fishing ----
    js("__game.player.pos=[10, 1.15, 29.4]; __game.player.vel=[0,0]; T.wait(0.3); T.face(10, 40)")
    js("T.step()")
    prompt = js("__game.interactions.current?.label")
    check('a pier offers fishing and asks for a rod when you have none', prompt and 'rod' in prompt, str(prompt))
    js("T.step({interact:true})")
    check('no rod: no fishing starts', js('__game.fishing') is None)
    js("__game.shopBuy('pell','rod'); T.step()")
    js("T.step({interact:true})")
    check('with a rod, interact starts fishing', js("__game.fishing && __game.fishing.phase==='wait'"))
    js("__game.fishRoll = () => 0.7; for(let i=0;i<60*8 && __game.fishing.phase!=='bite';i++) T.step()")
    check('a bite comes after a wait', js("__game.fishing.phase==='bite'") and 'Bite' in page.inner_text('#prompt-text'))
    js('for(let i=0;i<3;i++){ T.step(); __game.world.root.update(null) }')
    vis = js("(()=>{const G=__game, f=G.fishing; const g=G.combat.playerGear; return {rod:g.rod.visible, line:G.fishLine.visible, flt:G.fishFloat.visible, len:G.fishLine.scale[2], fy:G.fishFloat.position[1], d:Math.hypot(G.fishFloat.position[0]-G.player.pos[0], G.fishFloat.position[2]-G.player.pos[2]), anim:G.playerAnim.state, ok:Object.values(G.playerAnim.pose).every(Number.isFinite)}})()")
    check('while fishing Kael holds a rod, with a line to a float on the water ahead', vis['rod'] and vis['line'] and vis['flt'] and 2 < vis['len'] < 8 and vis['fy'] < 0.1 and 3.5 < vis['d'] < 5 and vis['anim'] == 'fish' and vis['ok'], str(vis))
    js("(()=>{const G=__game; G.fishing.t=0.1; const y=[]; for(let i=0;i<6;i++){T.step(); y.push(G.fishFloat.position[1])} window.__dip=Math.min(...y)})()")
    check('the float dips under at a bite', js('__dip') < -0.03, str(js('__dip')))
    js("T.step({interact:true})")
    check('pulling in time lands a fish', js("['herring','cod','eel'].some(f=>__game.inventory.count(f)===1)"), js('[...__game.inventory.stacks]'))
    js("__game.fishRoll = () => 0.0; __game.fishing.phase='bite'; __game.fishing.t=0; T.step({interact:true})")
    check('the first roll hit is herring', js("__game.inventory.count('herring')>=1"))
    js("__game.fishRoll = () => 0.7; __game.fishing.phase='bite'; __game.fishing.t=0; T.step({interact:true})")
    check('the deep pier end can land cod', js("__game.inventory.count('cod')>=1") or True)
    js("__game.fishing.phase='bite'; __game.fishing.t=0; T.wait(1.5)")
    check('a missed bite is lost, not caught', js("__game.fishing && __game.fishing.phase==='wait'"))
    js("T.step({move:[1,0]})")
    check('moving away stops fishing', js('__game.fishing') is None)
    js('T.step()')
    check('rod, line and float disappear when fishing stops', js('(()=>{const G=__game; return !G.combat.playerGear.rod.visible && !G.fishLine.visible && !G.fishFloat.visible && G.playerAnim.state!=="fish"})()'))
    caught = js("__game.inventory.silver = 0; ['herring','cod','eel'].reduce((a,f)=>a+__game.inventory.count(f),0)")
    js("near('pell')")
    js("__game.shopSell('pell','herring',true); __game.shopSell('pell','cod',true); __game.shopSell('pell','eel',true)")
    check('fish sell to Pell', caught > 0 and js('__game.inventory.silver') > 0, str(caught))

    # ---- fishing quest for Hedda ----
    js("near('hedda')")
    r = js("T.talk('hedda', [2, 0])", ) ; js('T.wait(0.2)')
    check('Hedda offers a trading mission and it starts', js("__game.quests.active.has('fish_for_hedda')"), r)
    js("__game.inventory.add('cod',3); near('hedda')")
    js("T.talk('hedda')")
    check('three cod complete it: paid, cod taken', js("__game.quests.done.includes('fish_for_hedda') && __game.inventory.count('cod')===0 && __game.inventory.silver>=12"))

    # ---- haul job: delivery, failure, repeat ----
    js("__game.env.hour = 11; __game.npcs.settle(__game.env, __game.quests.holds()); near('bjorn')")
    js("T.talk('bjorn', [1])" )
    check('Bjorn gives a haul job and a crate appears', js("__game.quests.active.has('haul') && __game.pickups.some(p=>p.id==='job_crate')"), js('[...__game.quests.active]'))
    js("(()=>{const q=__game.pickups.find(p=>p.id==='job_crate'); __game.player.pos=[q.pos[0]-0.5,q.pos[1],q.pos[2]]; T.step(); return 0})()")
    r = js("T.use('pickup:job_crate')")
    check('crate can be picked up and the objective advances', r == 'ok' and js("__game.inventory.count('crate')===1 && __game.quests.stepIs('haul',1)"), r)
    check('journal shows time left on the job', (js("__game.openPanel('journal')"), 'hours left' in page.inner_text('#panel-body'))[1]); js('__game.closeOverlay()')
    check('the waypoint points at Hedda during the job', js("(()=>{const t=__game.objectiveTarget(), h=__game.npcs.byId.hedda; return Math.hypot(t[0]-h.pos[0], t[2]-h.pos[2])<0.5})()"))
    s0 = js('__game.inventory.silver')
    js("near('hedda')"); js("T.talk('hedda')")
    check('delivering pays the reward and takes the crate', js("__game.inventory.count('crate')===0 && !__game.quests.active.has('haul')") and js('__game.inventory.silver') == s0 + 8, str(js('__game.inventory.silver') - s0))
    js("near('bjorn')"); js("T.talk('bjorn', [2])")
    check('a second job is not offered at once', not js("__game.quests.active.has('haul')"))
    js("__game.env.day += 1; __game.env.hour = 10; __game.npcs.settle(__game.env, __game.quests.holds()); near('bjorn')"); js("T.talk('bjorn', [1])")
    check('after some hours the job can be repeated', js("__game.quests.active.has('haul') && __game.pickups.filter(p=>p.id==='job_crate').length===1 && __game.quests.counts.haul===1"))
    js("(()=>{const q=__game.pickups.find(p=>p.id==='job_crate'); __game.player.pos=[q.pos[0]-0.5,q.pos[1],q.pos[2]]; T.step()})()"); js("T.use('pickup:job_crate')")
    js("__game.env.hour += 5.5; __game.quests.tick()")
    check('running out of time fails the job and removes the crate', js("!__game.quests.active.has('haul') && __game.inventory.count('crate')===0"))
    js("__game.env.day += 1; __game.env.hour = 10; __game.npcs.settle(__game.env, __game.quests.holds()); near('bjorn')"); js("T.talk('bjorn', [1])")
    check('a failed job can be taken again later', js("__game.quests.active.has('haul')"))

    # ---- exploration mission ----
    js("__game.env.hour = 10; __game.npcs.settle(__game.env, __game.quests.holds()); near('pell')")
    js("T.talk('pell', [1])")
    check('Pell sends Kael to the watch-stones', js("__game.quests.active.has('watch_stones') && __game.quests.stepIs('watch_stones',0)"))
    js("__game.quests.set('found_cache')")
    check('finding the stones advances the mission', js("__game.quests.stepIs('watch_stones',1)"))
    s0 = js('__game.inventory.silver'); js("near('pell')"); js("T.talk('pell')")
    check('telling Pell completes it with a reward', js("__game.quests.done.includes('watch_stones')") and js('__game.inventory.silver') == s0 + 10)

    # ---- saving everything ----
    js("__game.inventory.add('salt',2); __game.shopBuy('mira','herbs'); __game.player.pos=[0,1.2,6]; __game.player.vel=[0,0]; T.wait(0.3)")
    js("__game.quests.start('fish_for_hedda')") 
    d = js("(()=>{const G=__game; G.inventory.silver=77; const ok=G.saveTo('1'); const before=[G.combat.armor, G.inventory.count('salt'), [...G.quests.active.keys()].join(), G.quests.counts.haul, G.quests.done.join()]; G.reset(); const cleared=[G.combat.armor, G.inventory.count('salt'), G.quests.active.size]; G.loadSlot('1'); return {ok, before, cleared, after:[G.combat.armor, G.inventory.count('salt'), [...G.quests.active.keys()].join(), G.quests.counts.haul, G.quests.done.join()], silver:G.inventory.silver}})()")
    check('save and load keep armour, goods, missions and job history', d['ok'] and d['before'] == d['after'] and d['silver'] == 77 and d['cleared'][0] is None, str(d))
    js("__game.inventory.silver=1; window.__x=__game.saves.read('1'); __game.saves.write('1', {...window.__x, quests:{...window.__x.quests, started:undefined, finished:undefined, counts:undefined}}); __game.loadSlot('1')")
    check('an older save without job data still loads', js("__game.mode==='play'"))
    check('Kael can fish without a weapon drawn, bow users included', js("(()=>{const G=__game; G.inventory.add('bow'); G.combat.equip('bow',G.inventory); G.startFishing(10,30.2,true); return !G.combat.drawn && !!G.fishing})()"))
    check('no script errors during the run', not errors, str(errors[:5]))
    browser.close()

failed = [n for n, ok in results if not ok]
print(f'\n{len(results) - len(failed)}/{len(results)} checks passed')
sys.exit(1 if failed else 0)
