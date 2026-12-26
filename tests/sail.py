"""Phase 9b checks: the Sea Wren under sail, wind, grounding, berthing, locker, crew, Skall Landing and saving.
Run: node tools/build.mjs && python3 tests/sail.py"""
import pathlib, re
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
HELPERS = re.search(r'HELPERS = r"""(.*?)"""', (ROOT / 'tests/playtest.py').read_text(), re.S).group(1)
results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''), flush=True)

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto((ROOT / 'dist/the-last-horizon.html').as_uri())
    page.wait_for_function('window.__game', timeout=120000)
    js = lambda code: page.evaluate(code)
    js('__game.manual = true'); js(HELPERS)
    js("window.at=(x,z)=>{const G=__game; G.player.pos=[x, G.world.collision.groundAt(x,z,400), z]; G.player.vel=[0,0]; G.camera.yaw=G.player.yaw; T.wait(0.5)}")
    js("__game.newGame(); __game.env.weatherTimer = 1e9; __game.env.hour = 10; __game.env.update(0); __game.npcs.settle(__game.env, __game.quests.holds()); T.wait(0.3)")
    js("window.toasts=[]; const t=__game.ui.toast.bind(__game.ui); __game.ui.toast=(a,b,c)=>{window.toasts.push([a,b]); return t(a,b,c)}")
    js("window.wind=(dir,spd=3.5)=>{const S=__game.sailing; Object.defineProperty(S,'windDir',{get:()=>dir,configurable:true}); Object.defineProperty(S,'windSpeed',{get:()=>spd,configurable:true})}")
    G = '__game.sailing'

    # ---- the world ----
    check('the ship is moored at Greyhaven with her collider on', js(f"{G}.dock==='greyhaven' && !{G}.active && !{G}.collider.disabled && __game.world.ship.visible"))
    check('there are 23 discoverable places now', js("__game.debug.LOCATIONS.length===23"))
    check('Skall Isle is real land and the sea between is deep', js("(()=>{const h=__game.debug.terrainHeight; return h(130,352)>8 && h(-95,228)>5 && h(60,150)<-2 && h(15,100)<-2})()"))
    check('Ingrid keeps a stall in Skall Landing and sells amber', js("__game.npcs.byId.ingrid && !!__game.npcs.byId.ingrid.def"))

    # ---- boarding ----
    js("at(11.2,29.5)"); js("T.step()")
    check('beside the ship an interaction offers the helm, crew and locker', js("__game.interactions.current?.id==='ship:greyhaven'"))
    js("T.step({interact:true})")
    check('using it opens the Sea Wren panel', js("__game.panel==='ship' && document.getElementById('panel-body').textContent.includes('Cast off')"))
    check('the panel lists the crew with a line each', js("document.getElementById('panel-body').textContent.includes('Marn, Bosun') && document.getElementById('panel-body').textContent.includes('Tilda, Deckhand')"))
    js("document.querySelector('#panel-body button.primary').click()")
    js("T.wait(0.3)")
    check('Cast off puts you at the helm', js(f"{G}.active && __game.mode==='play'"))
    check('the ship collider is off while she sails', js(f"{G}.collider.disabled"))
    check('Kael stands on the stern castle at the helm', js(f"(()=>{{const p=__game.player.pos,s=__game.world.ship.position; return Math.hypot(p[0]-s[0],p[2]-(s[2]-4.7))<0.3 && p[1]>s[1]}})()"))
    check('he uses the helm pose and the camera pulls out', js("__game.playerAnim.state==='helm' && __game.camera.sailing===true"))
    check('saving at sea is allowed and keeps the ship where it is (tests/resume.py)', js("__game.saveBlocker()===null"))
    check('the sailing readout is on screen', js("!document.getElementById('sail-hud').hidden && document.getElementById('sail-hud').textContent.includes('kn')"))
    check('combat and riding are off at the helm', js("(()=>{__game.riding.toggle(); return !__game.riding.mounted})()"))

    # ---- wind and sail ----
    js("wind(0)")   # from +z, the way the bow points
    js("T.wait(0.1,{move:[0,1]}); T.wait(14,{move:[0,1]})")
    check('sail trim rises with W (to full)', js(f"{G}.sailSet>0.99"))
    check('head to wind the ship makes no way (in irons)', js(f"{G}.speed<0.3"), js(f"{G}.speed"))
    js(f"{G}.pos=[15,60]; {G}.yaw=0")
    js("wind(Math.PI/2)")   # from the left, a beam reach
    js("T.wait(26)")
    sp = js(f"{G}.speed")
    check('on a beam reach she sails fast (about 4 to 7 m/s)', 3.8 < sp < 7.5, str(sp))
    check('and her position advances along the heading', js(f"{G}.pos[1]>100"))
    js(f"{G}.pos=[15,60]; {G}.yaw=0; {G}.speed=0"); js("wind(Math.PI)"); js("T.wait(26)")
    sr = js(f"{G}.speed")
    check('running before the wind is a little slower than a reach', 2.5 < sr < sp, f'{sr} vs {sp}')
    js(f"{G}.pos=[15,60]; {G}.yaw=0; {G}.sailSet=1; {G}.speed=5")
    js("T.wait(6,{move:[0,-1]}); T.wait(30,{move:[0,-1]})")
    check('S lowers the sail and she slows to a stop', js(f"{G}.sailSet<0.01 && {G}.speed<0.6"), js(f"{G}.speed"))
    js(f"{G}.sailSet=1; {G}.speed=4; {G}.yaw=0; {G}.pos=[15,60]"); js("wind(Math.PI/2)")
    y0 = js(f"{G}.yaw"); js("T.wait(3,{move:[1,0]})"); yd = js(f"{G}.yaw")
    check('D turns her to starboard (the heading decreases)', yd < y0 - 0.15, f'{y0}->{yd}')
    js(f"{G}.yaw=0; {G}.speed=4"); js("T.wait(3,{move:[-1,0]})")
    check('A turns her to port', js(f"{G}.yaw")>0.15)
    check('the ship rolls and pitches with the swell (node rotated)', js("(()=>{const r=__game.world.ship.rotation; return Math.abs(r[0])+Math.abs(r[2])>0.001})()"))
    check('the sail is drawn and billows', js(f"{G}.sail.visible && {G}.sail.scale[1]>0.5"))
    check('stronger weather means a bigger swell', js("(()=>{const S=__game.sailing; __game.env.setWeather('Overcast'); const a=S.swell; __game.env.setWeather('Clear'); return a>S.swell})()"))

    # ---- shallows and edges ----
    js(f"{G}.sailSet=1; {G}.yaw=1.57; {G}.speed=4; {G}.pos=[10,40]; window.toasts.length=0"); js("wind(0.2)")
    js("T.wait(30,{move:[0,1]})")
    check('she grounds on the shore instead of sailing onto land', js(f"__game.debug.terrainHeight({G}.pos[0],{G}.pos[1])<-0.9"))
    check('a grounding is reported to the player', js("window.toasts.some(t=>t[0]==='Aground')"))
    js(f"{G}.sailSet=1; {G}.yaw=0; {G}.speed=5; {G}.pos=[-30,420]; window.toasts.length=0"); js("wind(Math.PI/2)"); js("T.wait(10)")
    check('the edge of the chart turns her back', js(f"{G}.pos[1]<=430.01 && window.toasts.some(t=>t[1].includes('uncharted'))"))
    js(f"{G}.sailSet=1; {G}.yaw=-1.57; {G}.speed=4; {G}.pos=[-30,215]; window.toasts.length=0"); js("T.wait(30)")
    check('Gull Isle stops her too, short of the sand', js(f"{G}.pos[0]<-30 && {G}.pos[0]>-80 && __game.debug.terrainHeight({G}.pos[0],{G}.pos[1])<-0.9"))

    # ---- crew ----
    js("window.toasts.length=0; T.step({interact:true})")
    check('E far from a port hails the crew, who speak', js("window.toasts.some(t=>t[0]==='Marn'||t[0]==='Tilda')"))
    js("window.toasts.length=0; wind(Math.PI/2); __game.sailing.say=0; __game.sailing.crew.forEach(c=>c.line=0); T.step({interact:true})")
    check('crew advice uses the real wind', js("window.toasts.some(t=>/breeze|blow|air/.test(t[1]))"))

    # ---- berthing at Skall Landing ----
    js(f"{G}.pos=[104,200]; {G}.yaw=0; {G}.speed=5; {G}.sailSet=0.5; window.toasts.length=0; T.step()")
    check('far from a port there is no mooring', js(f"{G}.moorTarget()===null"))
    js(f"{G}.pos=[107,236]; {G}.yaw=0; {G}.speed=5; window.toasts.length=0; T.step({{interact:true}})")
    check('too fast to moor is refused', js("window.toasts.some(t=>t[0]==='Too fast')"))
    js(f"{G}.speed=0.5; {G}.sailSet=0; T.step({{interact:true}})")
    check('slow near the port she starts to berth', js(f"!!{G}.berth"))
    js("T.wait(4)")
    check('she ties up at Skall Landing and Kael steps ashore', js(f"!{G}.active && {G}.dock==='skall' && Math.hypot(__game.player.pos[0]-112, __game.player.pos[2]-256)<1.5"))
    check('the Skall collider is on, Greyhaven\'s is off', js(f"!{G}.skallCollider.disabled && {G}.collider.disabled"))
    check('the ship rests at the Skall mooring', js("(()=>{const s=__game.world.ship.position; return Math.hypot(s[0]-107.2,s[2]-248)<0.6})()"))
    check('Skall Landing is discovered', js("__game.discovered.has('skall')"))
    check('the voyage is recorded', js("__game.quests.has('sailed_skall')"))
    check('saving works again once moored', js("__game.saveBlocker()===null"))

    # ---- Skall Landing and Ingrid ----
    js("at(113,288)"); js("__game.npcs.settle(__game.env, __game.quests.holds()); T.wait(0.5)")
    ing = js("(()=>{const n=__game.npcs.byId.ingrid; return [n.pos[0],n.pos[2],n.hidden]})()")
    check('Ingrid is at her stall in the daytime', not ing[2] and abs(ing[0]-113) < 6 and abs(ing[1]-286.6) < 6, str(ing))
    js("__game.inventory.silver=50; at(113,288)")
    r = js("T.talk('ingrid',[0])")
    check('she opens her shop and sells amber', js("__game.panel==='shop' && document.getElementById('panel-body').textContent.includes('Amber')"), r)
    js("__game.shopBuy('ingrid','amber'); __game.shopBuy('ingrid','amber')")
    check('buying amber costs silver and fills the satchel', js("__game.inventory.count('amber')===2 && __game.inventory.silver<=38"))
    js("__game.closePanelForTest?.()")
    js("__game.shopId='bjorn'; ")
    check('Bjorn in Greyhaven will buy amber at 14', js("__game.sellPrice('bjorn','amber')===14"))
    check('Skall Landing has four houses, a stall and lamps (colliders exist)', js("__game.world.collision.all.filter(c=>c.x>95&&c.x<130&&c.z>270&&c.z<320).length>8"))

    # ---- the locker ----
    js("__game.ui.show('panel',false); __game.mode='play'; at(112,256); T.step()")
    check('beside the moored ship at Skall the interaction is offered', js("__game.interactions.current?.id==='ship:skall'"))
    js("__game.inventory.add('apple',3); __game.openPanel('ship')")
    js("__game.sailing.store('apple',true); __game.sailing.store('amber',false)")
    check('storing moves items out of the satchel into the locker', js("__game.sailing.lockerCount('apple')===3 && __game.inventory.count('apple')===0 && __game.sailing.lockerCount('amber')===1 && __game.inventory.count('amber')===1"))
    js("__game.openPanel('ship')")
    check('the panel shows the locker contents', js("document.getElementById('panel-body').textContent.includes('Apple')"))
    js("__game.sailing.take('apple',false)")
    check('taking returns one item at a time', js("__game.inventory.count('apple')===1 && __game.sailing.lockerCount('apple')===2"))
    js("__game.ui.show('panel',false); __game.mode='play'")
    ok = js("__game.saveTo('1')")
    check('save while moored at Skall succeeds', ok)
    js("__game.sailing.locker.clear(); __game.sailing.dock='greyhaven'; __game.sailing.place()")
    js("__game.loadSlot('1'); T.wait(0.3)")
    check('loading restores the berth at Skall', js(f"{G}.dock==='skall' && Math.hypot(__game.world.ship.position[0]-107.2, __game.world.ship.position[2]-248)<0.6"))
    check('and the locker contents', js(f"{G}.lockerCount('apple')===2 && {G}.lockerCount('amber')===1"))
    check('the ship at Skall has its collider after load', js(f"!{G}.skallCollider.disabled && {G}.collider.disabled"))

    # ---- sailing home ----
    js("at(112,256); T.step(); __game.sailing.board(); T.wait(0.2)")
    check('boarding at Skall works too', js(f"{G}.active && {G}.dock===null"))
    js(f"{G}.pos=[15,40]; {G}.yaw=3.14; {G}.speed=0.5; {G}.sailSet=0; window.toasts.length=0; T.step()")
    check('near Greyhaven Quay she can moor', js(f"{G}.moorTarget()==='greyhaven'"))
    js("T.step({interact:true}); T.wait(4)")
    check('she returns to her Greyhaven berth', js(f"{G}.dock==='greyhaven' && !{G}.active && !{G}.collider.disabled && Math.hypot(__game.world.ship.position[0]-15.3,__game.world.ship.position[2]-29)<0.6"))
    check('Kael lands on the quay at Greyhaven', js("Math.hypot(__game.player.pos[0]-11.2,__game.player.pos[2]-24.5)<1.5"))
    check('the HUD readout disappears when moored', js("T.wait(0.3); document.getElementById('sail-hud').hidden"))

    # ---- story gating and Gull Isle ----
    js("__game.sailing.board(); T.wait(0.1); __game.mode='scene'; T.wait(0.2)")
    check('a story scene takes Kael off the ship safely', js(f"!{G}.active && {G}.dock!==null"))
    js("__game.mode='play'; __game.quests.set('saw_arrest'); __game.applyStory()")
    check('when the story takes the Wren away she cannot be boarded', js(f"!{G}.available()"))
    js("__game.newGame(); T.wait(0.3)")
    js("at(-95,215); T.wait(1)")
    check('Gull Isle is discovered by landing there', js("__game.discovered.has('gull')"))
    js("at(-88.2,211.0); T.step()")
    check('the castaway chest can be examined', js("__game.interactions.current?.id?.includes('gullchest')"))
    js("__game.inventory.silver=0; T.step({interact:true}); T.wait(0.3)")
    check('it gives amber and silver once', js("__game.inventory.count('amber')===3 && __game.inventory.silver===18"))

    check('no page errors during the run', not errors, '; '.join(errors[:3]))
    browser.close()

bad = [n for n, ok in results if not ok]
print(f'\n{len(results)-len(bad)}/{len(results)} passed')
raise SystemExit(1 if bad else 0)
