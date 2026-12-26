"""Phase 9a checks: horses (buying, taming, whistling, mounting, gaits, collision, water, saving) and reputation.
Run: node tools/build.mjs && python3 tests/ride.py"""
import pathlib, re
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
HELPERS = re.search(r'HELPERS = r"""(.*?)"""', (ROOT / 'tests/playtest.py').read_text(), re.S).group(1)
results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''), flush=True)

AT = """(x,z)=>{const G=__game; G.player.pos=[x, G.world.collision.groundAt(x,z,400), z]; G.player.vel=[0,0]; G.camera.yaw=G.player.yaw; T.wait(0.5)}"""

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
    js("window.toasts=[]; const t=__game.ui.toast.bind(__game.ui); __game.ui.toast=(a,b,c)=>{window.toasts.push([a,b]); return t(a,b,c)}")

    # ---- horses exist and stand on the ground ----
    check('two horses exist, neither owned at the start', js("__game.riding.horses.length===2 && __game.riding.ownedList.length===0"))
    check('Bramble stands in the paddock on dry ground', js("(()=>{const h=__game.riding.get('bramble'); return Math.hypot(h.pos[0]+22,h.pos[2]+201)<4 && h.pos[1]>1.5})()"))
    check('the horse mesh is drawn (skinned parts present)', js("__game.riding.horses.every(h=>h.rig.root.skin && h.rig.root.skin.parts.length===16)"))
    check('the Horse touch button is hidden until you own a horse', js("document.getElementById('t-horse').hidden"))
    check('Y with no horse explains instead of failing silently', js("(()=>{__game.riding.toggle(); return window.toasts.some(t=>t[0]==='You have no horse')})()"))

    # ---- buying Bramble from Wenna ----
    js("__game.inventory.silver=20; at(2.2,-217.4)")
    r = js("T.talk('wenna',[1])")
    check('Wenna will not sell a horse you cannot afford (option hidden)', js("!__game.riding.owns('bramble') && __game.inventory.silver===20"), r)
    js("__game.inventory.silver=100; __game.npcs.settle(__game.env, __game.quests.holds()); at(2.2,-217.4)")
    r = js("T.talk('wenna',[1,0])"); js("T.wait(0.3)")
    check('paying Wenna 60 silver gives you Bramble', js("__game.riding.owns('bramble') && __game.inventory.silver===40"), r)
    check('buying the horse unlocks the Horse button', js("!document.getElementById('t-horse').hidden"))

    # ---- whistle: the horse comes ----
    js("at(2.2,-217.4)")
    js("T.step({keys:new Set(['KeyY']), horse:true})")
    check('Y from afar whistles; Bramble sets off', js("__game.riding.get('bramble').mode==='come'"))
    js("T.wait(20)")
    d = js("(()=>{const h=__game.riding.get('bramble'),p=__game.player.pos; return Math.hypot(h.pos[0]-p[0],h.pos[2]-p[2])})()")
    check('he trots up and stops beside you', d < 3.2, str(d))

    # ---- mounting ----
    js("T.step({horse:true}); T.wait(0.5)")
    check('Y beside him mounts', js("__game.riding.mounted?.id==='bramble'"))
    check('rider sits on the saddle (above the horse, same spot)', js("(()=>{const h=__game.riding.mounted, r=__game.playerRig.root.position; return Math.abs(r[0]-h.pos[0])<0.01 && Math.abs(r[1]-(h.pos[1]+1.02))<0.02})()"))
    check('rider uses the riding pose', js("__game.playerAnim.state==='ride'"))
    check('camera pulls back and up when mounted', js("__game.camera.mounted===true"))
    check('cannot save while riding', js("__game.saveBlocker()==='Dismount first (Y).'"))
    check('combat is off while mounted (no weapon draw)', js("!__game.combat.drawn"))
    check('the interaction prompt offers to dismount', js("document.getElementById('prompt-text')?.textContent?.includes('dismount')"))

    # ---- gaits ----
    js("window.RIDE=(sec,inp)=>{const G=__game; let top=0; for(let i=0;i<sec*60;i++){G.camera.yaw=0.0; T.step({move:[0,1],...inp}); top=Math.max(top,G.riding.mounted.speed)} return top}")
    js("at(-22,-201); __game.riding.mounted=null; __game.riding.mount(__game.riding.get('bramble'))")
    js("__game.riding.mounted.pos=[-14,__game.riding.mounted.pos[1],-196]; __game.riding.mounted.yaw=1.57; __game.camera.yaw=1.57")
    sp = js("(()=>{let top=0; for(let i=0;i<150;i++){T.step({move:[0,1]}); top=Math.max(top,__game.riding.mounted.speed)} return top})()")
    check('default riding is a trot (about 5.4 m/s)', 4.8 < sp < 5.6, str(sp))
    js("__game.riding.mounted.pos[0]=-14")
    sp = js("(()=>{const h=__game.riding.mounted; h.yaw=1.57; h.stam=100; let top=0; for(let i=0;i<240;i++){T.step({move:[0,1],sprint:true}); top=Math.max(top,h.speed)} return top})()")
    check('sprint is a gallop (over 9 m/s)', sp > 9, str(sp))
    check('galloping drains horse stamina', js("__game.riding.mounted.stam < 80"))
    js("(()=>{const h=__game.riding.mounted; h.pos[0]=-14; h.yaw=1.57; for(let i=0;i<60*12;i++){T.step({move:[0,1],sprint:true}); if(h.pos[0]>10) h.pos[0]=-14}})()")
    check('a tired horse falls back to a trot', js("(()=>{const h=__game.riding.mounted; return h.tired && h.speed < 6.5})()"), js("__game.riding.mounted.speed"))
    amp = js("(()=>{const h=__game.riding.mounted; h.stam=100; h.tired=false; let lo=9,hi=-9; for(let i=0;i<120;i++){T.step({move:[0,1],sprint:true}); const a=h.rig.legs[0].thigh.rotation[0]; lo=Math.min(lo,a); hi=Math.max(hi,a)} return hi-lo})()")
    check('the legs swing through a wide arc at the gallop', amp > 1.2, str(amp))
    js("(()=>{const h=__game.riding.mounted; h.speed=0; T.wait(2)})()")
    check('standing still, the horse stops', js("__game.riding.mounted.speed < 0.1"))

    # ---- collision, slopes, water ----
    js("(()=>{const h=__game.riding.mounted; h.pos=[-24,h.pos[1],-201]; h.yaw=-1.57; h.speed=0; __game.camera.yaw=-1.57; T.wait(3,{move:[0,1]})})()")
    check('the paddock fence stops him', js("__game.riding.mounted.pos[0] > -26.5"), js("__game.riding.mounted.pos[0]"))
    js("(()=>{const h=__game.riding.mounted; h.pos=[40,2.2,-172]; h.yaw=1.57; h.speed=0; __game.camera.yaw=1.57; h.stam=100})()")
    wet = js("(()=>{const G=__game,h=G.riding.mounted; let worst=9; for(let i=0;i<60*8;i++){T.step({move:[0,1],sprint:true}); worst=Math.min(worst,G.world.collision.groundAt(h.pos[0],h.pos[2],h.pos[1]+1))} return [worst,h.pos[0]]})()")
    check('he will not carry you into deep water', wet[0] > -0.7 and wet[1] < 58, str(wet))
    js("(()=>{const G=__game,h=G.riding.mounted; h.pos=[-14,2.2,-190]; h.yaw=0; h.speed=0;})()")

    # ---- dismounting ----
    js("T.step({horse:true}); T.wait(0.3)")
    check('Y dismounts', js("__game.riding.mounted===null"))
    check('Kael is on firm ground beside the horse', js("(()=>{const G=__game,h=G.riding.get('bramble'),p=G.player; return p.grounded && !p.swimming && Math.hypot(p.pos[0]-h.pos[0],p.pos[2]-h.pos[2])<3 && Math.abs(p.pos[1]-G.world.collision.groundAt(p.pos[0],p.pos[2],400))<0.3})()"))
    check('the horse can be mounted again from the interaction prompt', js("(()=>{const h=__game.riding.get('bramble'); T.step(); return __game.interactions.current?.id==='horse:bramble'})()"))
    js("T.step({interact:true}); T.wait(0.2)")
    check('E mounts too', js("__game.riding.mounted?.id==='bramble'"))
    js("__game.riding.mounted.pos=[-14,2.2,-190]")
    js("__game.mode='scene'; T.step(); __game.mode='play'")
    check('a story scene dismounts the rider', js("__game.riding.mounted===null && !__game.player.swimming"))

    # ---- indoors ----
    js("(()=>{const G=__game; at(-15,-224); const h=G.riding.get('bramble'); h.pos=[G.player.pos[0]+1.2,G.player.pos[1],G.player.pos[2]]; T.wait(0.3)})()")
    ins = js("!!__game.indoors")
    if ins:
        js("window.toasts.length=0; __game.riding.toggle()")
        check('you cannot mount indoors', js("__game.riding.mounted===null && window.toasts.some(t=>/indoors/.test(t[1]))"))
    else:
        print('SKIP indoors check (the inn spot was not inside an interior)')

    # ---- saving and loading ----
    js("at(-20,-200); const h=__game.riding.get('bramble'); h.pos=[-19,h.pos[1],-198]; h.yaw=2.0; T.wait(0.3)")
    js("__game.saveTo('1')")
    js("__game.riding.reset(); __game.inventory.silver=0")
    check('reset forgets ownership (fresh state)', js("!__game.riding.owns('bramble')"))
    js("__game.loadSlot('1'); T.wait(0.2)")
    check('loading restores ownership and position', js("(()=>{const h=__game.riding.get('bramble'); return h.owned && Math.hypot(h.pos[0]+19,h.pos[2]+198)<3 && __game.inventory.silver===40})()"))
    check('the loaded game starts on foot', js("__game.riding.mounted===null && __game.player.state!=='ride'"))
    check('the Horse button is visible again after loading', js("!document.getElementById('t-horse').hidden"))

    # ---- the wild mare ----
    js("__game.inventory.add('apple',2); const a=__game.riding.get('ash'); a.pos=[12,a.pos[1],-194]; a.goal=null; a.mode='idle'; at(12,-188); T.wait(0.1)")
    d0 = js("(()=>{const a=__game.riding.get('ash'),p=__game.player.pos; return Math.hypot(a.pos[0]-p[0],a.pos[2]-p[2])})()")
    js("T.wait(3)")
    d1 = js("(()=>{const a=__game.riding.get('ash'),p=__game.player.pos; return [Math.hypot(a.pos[0]-p[0],a.pos[2]-p[2]), a.speed]})()")
    check('Ash bolts when you walk up standing', d1[0] > d0 + 2.5, f'{d0:.1f} -> {d1}')
    check('a wild mare cannot be mounted or whistled for', js("!__game.riding.owns('ash') && __game.riding.nearestOwned(3)===null || __game.riding.nearestOwned(3).id==='bramble'"))
    js("(()=>{const G=__game,a=G.riding.get('ash'); a.pos=[12,a.pos[1],-194]; a.speed=0; a.mode='idle'; a.goal=null; a.pause=99; G.player.crouching=true; at(12,-191.4); T.wait(0.2)})()")
    check('creeping up crouched does not spook her at 2.8 m', js("(()=>{const a=__game.riding.get('ash'); return a.speed<1})()"))
    check('with an apple in the satchel the prompt offers it', js("__game.interactions.current?.id==='horse:ash' && /Offer apple/.test(__game.interactions.current.label)"), js("String(__game.interactions.current?.label)"))
    js("T.step({interact:true}); T.wait(0.2)")
    check('she takes the apple and is yours', js("__game.riding.owns('ash') && __game.inventory.count('apple')===1"))
    check('taming her is remembered in the quest flags', js("__game.quests.has('horse_ash')"))
    check('both horses are owned now and each can be mounted', js("__game.riding.ownedList.length===2"))
    js("__game.player.crouching=false")

    # ---- reputation ----
    js("window.toasts.length=0; __game.rep.reset()")
    check('reputation starts neutral', js("__game.rep.honor===0 && __game.rep.fear===0 && __game.rep.influence===0"))
    js("__game.onEnemyKilled({spawn:{group:'wild'}})")
    check('killing an outlaw raises honor and fear a little', js("__game.rep.honor===2 && __game.rep.fear===2"))
    check('reputation changes never pop up a message', js("window.toasts.length===0"), js("JSON.stringify(window.toasts)"))
    js("__game.rep.reset()")
    ax = js("__game.shopStock('oskar').find(e=>e.item==='axe').price")
    js("__game.rep.honor=12")
    ax_r = js("__game.shopStock('oskar').find(e=>e.item==='axe').price")
    js("__game.rep.honor=30")
    ax_b = js("__game.shopStock('oskar').find(e=>e.item==='axe').price")
    js("__game.rep.honor=-15")
    ax_s = js("__game.shopStock('oskar').find(e=>e.item==='axe').price")
    check('honorable customers pay less; shunned ones pay more', ax == 18 and ax_r == 17 and ax_b == 16 and ax_s == 21, f'{ax} {ax_r} {ax_b} {ax_s}')
    js("__game.rep.honor=0"); j0 = js("__game.sellPrice('oskar','jerkin')")
    js("__game.rep.honor=12"); j1 = js("__game.sellPrice('oskar','jerkin')")
    js("__game.rep.honor=-15"); j2 = js("__game.sellPrice('oskar','jerkin')")
    check('and honest sellers get paid more, shunned ones less', j0 == 11 and j1 == 12 and j2 == 10, f'{j0} {j1} {j2}')
    js("__game.rep.honor=0; __game.rep.fear=30; __game.pendingShop=null; __game.dialogueContext().shop('wenna')")
    check('a timid merchant will not trade with someone she fears', js("__game.pendingShop===null"))
    js("__game.dialogueContext().shop('oskar')")
    check('a bold merchant still trades with a feared man', js("__game.pendingShop==='oskar'"))
    js("__game.pendingShop=null; __game.rep.honor=12; __game.dialogueContext().shop('wenna')")
    check('but a timid one trades if she trusts you', js("__game.pendingShop==='wenna'"))
    js("__game.pendingShop=null; __game.rep.reset(); __game.rep.fear=50")
    check('infamy makes enemies notice you sooner', js("Math.abs(__game.rep.noticeMul-1.6)<1e-9") and js("(()=>{__game.rep.fear=0; return __game.rep.noticeMul===1})()"))
    js("__game.rep.reset(); __game.rep.fear=10; __game.rep.tickDay(1); __game.rep.tickDay(4)")
    check('fear fades by a point per day', js("__game.rep.fear===7"), js("__game.rep.fear"))

    # dialogue consequences
    js("__game.rep.reset(); __game.rep.honor=-15; __game.inventory.silver=100; __game.env.hour=10; __game.npcs.settle(__game.env, __game.quests.holds()); at(2.2,-217.4)")
    js("(()=>{const n=__game.npcs.byId.wenna; at(n.pos[0]+0.3,n.pos[2]-1.4)})()")
    txt = js("(()=>{const G=__game; T.face(G.npcs.byId.wenna.pos[0],G.npcs.byId.wenna.pos[2]); T.use('talk:wenna'); T.wait(0.1); const t=G.dialogue.active?.text; G.dialogue.active.shown=t.length; T.wait(0.1); return t})()")
    check('a shunned Kael is turned away by Wenna in her own words', 'I know who you are' in txt, txt)
    js("(()=>{const G=__game; G.dialogue.end?.(); G.mode='play'; G.camera.talk=null; G.npcs.byId.wenna.talking=false})()")
    js("__game.rep.reset(); __game.rep.fear=30; __game.dialogueContext().shop('wenna')")
    js("(()=>{const G=__game; T.use('talk:wenna'); T.wait(0.1)})()")
    txt = js("(()=>{const G=__game; const t=G.dialogue.active?.text; return t})()")
    check('a feared Kael finds Wenna frightened and unwilling to trade', txt and 'I would rather close the stall' in txt, str(txt))
    js("(()=>{const G=__game; G.dialogue.end?.(); G.mode='play'; G.camera.talk=null; G.npcs.byId.wenna.talking=false})()")
    js("__game.rep.reset(); __game.rep.honor=12; __game.inventory.silver=100; __game.quests.flags?.delete?.('garrick_gift'); __game.npcs.settle(__game.env, __game.quests.holds())")
    js("(()=>{const n=__game.npcs.byId.garrick; at(n.pos[0]+0.3,n.pos[2]-1.4)})()")
    js("const stew0=__game.inventory.count('stew'); window.stew0=stew0; T.talk('garrick',[1])")
    check('an honored Kael is given a free bowl of stew by Garrick, once', js("__game.inventory.count('stew')===window.stew0+1 && __game.quests.has('garrick_gift')"))
    js("__game.rep.reset(); __game.rep.fear=30; __game.quests.flags?.delete?.('garrick_cowed'); __game.inventory.silver=100")
    js("window.stew1=__game.inventory.count('stew'); T.talk('garrick',[1])")
    check('a feared Kael can bully stew out of Garrick, at a cost to honor', js("__game.inventory.count('stew')===window.stew1+1 && __game.rep.honor===-3 && __game.rep.fear===31"), js("[__game.inventory.count('stew'),__game.rep.honor,__game.rep.fear]"))

    # journal and saving
    js("__game.rep.reset(); __game.rep.honor=14; __game.rep.fear=3; __game.rep.influence=9; __game.openPanel('journal')")
    check('the journal shows a Standing section in words', js("(()=>{const t=document.getElementById('panel-body').textContent; return /Standing/.test(t) && /Known as honest/.test(t) && !/14/.test(t.split('Standing')[1].slice(0,120))})()"), js("document.getElementById('panel-body').textContent.slice(0,160)"))
    js("__game.closeOverlay(); __game.saveTo('2'); __game.rep.reset()")
    js("__game.loadSlot('2')")
    check('reputation survives saving and loading', js("__game.rep.honor===14 && __game.rep.fear===3 && __game.rep.influence===9"))
    js("__game.saves.write('old', (()=>{const d=__game.snapshot(); delete d.riding; delete d.rep; return d})()); __game.loadSlot('old')")
    check('an old save without horses or reputation still loads', js("__game.riding.ownedList.length===0 && __game.rep.honor===0 && __game.mode==='play'"))

    check('no console errors during the run', not errors, str(errors[:3]))
    browser.close()

bad = [n for n, ok in results if not ok]
print(f'\n{len(results) - len(bad)}/{len(results)} passed')
raise SystemExit(1 if bad else 0)
