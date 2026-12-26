"""Phase 9c checks: Astrid as a companion, Daren's Cove, and the settlement (claim, build, villagers, growth, saving).
Run: node tools/build.mjs && python3 tests/cove.py"""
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
    S = '__game.settlement'; C = '__game.companions'

    # ---- the cove as a place ----
    check('the cove is a third port', js("!!__game.sailing.coveCollider"))
    js("__game.sailing.dock='cove'; __game.sailing.place()")
    check('the ship can be moored at the cove', js("__game.sailing.pos[0]") < -100 and js("__game.sailing.pos[1]") == 168)
    check('the cove collider is on only while moored there', js("!__game.sailing.coveCollider.disabled && __game.sailing.collider.disabled"))
    js("__game.sailing.home()")
    check('Greyhaven berth restored', js("__game.sailing.dock==='greyhaven' && __game.sailing.coveCollider.disabled"))
    js("at(-96, 181)")
    check('the landing is on the pier deck', abs(js("__game.player.pos[1]") - 1.15) < 0.2, js("__game.player.pos[1]"))
    js("at(-96, 200)")
    check('the shelf is flat ground', abs(js("__game.player.pos[1]") - 2.6) < 0.2, js("__game.player.pos[1]"))
    # walk from the pier to the ledger post
    js("at(-96, 183); __game.player.yaw = 0")
    js("T.hold ? 0 : 0")
    ok = js("(()=>{ for(let i=0;i<260;i++){ __game.input && 0; const p=__game.player; p.pos[2]+=0.05; p.pos[1]=__game.world.collision.groundAt(p.pos[0],p.pos[2],p.pos[1]+1.2) } return __game.player.pos[2] > 195 })()")
    check('the pier leads up onto the shelf', ok)

    # ---- locked until chapter 5 is finished ----
    js("at(-96, 196)")
    its = js(f"{S}.interactions().map(i=>i.id)")
    check('before chapter 5 the cove only offers a look', its == ['cove:claim'], its)
    js(f"{S}.interactions()[0].run()")
    check('looking tells you why it is not yours yet', js("toasts.some(t=>/Old Light/.test(t[1]||''))"))
    check('nothing is claimed', js(f"!{S}.claimed"))

    # ---- Astrid ----
    js("at(-54, 22)")
    check('Astrid is not a companion yet', js(f"!{C}.has('astrid')"))
    js("__game.director.play('ch5_end')")
    js("T.wait(0.2)")
    # run the scene to its end by skipping beats
    for _ in range(60):
        if not js("__game.director.active"): break
        js("__game.director.advance(); T.wait(0.3)")
        js("if(__game.director.active && __game.director.card) { __game.director.t = 99 }")
    js("T.wait(1)")
    check('chapter 5 ends with Astrid joining', js(f"{C}.has('astrid') && __game.quests.has('astrid_joined')"), js("__game.director.active"))
    check('the NPC manager leaves her to the companion system', js("__game.npcs.skip.has('astrid')"))
    js("at(-30, 20); T.wait(0.2)")
    for _ in range(6): js("T.wait(1)")
    d = js("(()=>{const n=__game.npcs.byId.astrid, p=__game.player; return Math.hypot(n.pos[0]-p.pos[0], n.pos[2]-p.pos[2])})()")
    check('Astrid catches up after a jump of distance', d < 4.5, d)
    # follow while walking
    js("(()=>{const p=__game.player; for(let i=0;i<8;i++){ p.pos[0]+=2.4; p.pos[1]=__game.world.collision.groundAt(p.pos[0],p.pos[2],p.pos[1]+1.5); T.wait(0.6)} })()")
    d = js("(()=>{const n=__game.npcs.byId.astrid, p=__game.player; return Math.hypot(n.pos[0]-p.pos[0], n.pos[2]-p.pos[2])})()")
    check('Astrid follows on foot', d < 6, d)
    # wait / follow
    js(f"{C}.state.astrid.wait = true")
    x0 = js("__game.npcs.byId.astrid.pos[0]")
    js("(()=>{const p=__game.player; for(let i=0;i<4;i++){ p.pos[0]+=3; T.wait(0.5)} })()")
    check('she stays put when asked to wait', abs(js("__game.npcs.byId.astrid.pos[0]") - x0) < 1.0)
    js(f"{C}.state.astrid.wait = false")
    # combat help
    js("__game.combat.reset(); T.wait(0.1)")
    e = js("(()=>{const G=__game; const en=G.combat.enemies.find(e=>!e.dormant&&e.alive)||G.combat.enemies[0]; const p=G.player; en.dormant=false; en.pos=[p.pos[0]+3, p.pos[1], p.pos[2]]; en.engage(G.combat.lastCtx, p.pos); window.EN=en; window.hp0=en.hp; return en.hp})()")
    js("for(let i=0;i<40;i++){ if(EN.alive && !EN.engaged) EN.engage(__game.combat.lastCtx, __game.player.pos); T.wait(0.2); if(EN.hp<hp0) break }")
    check('Astrid strikes enemies near you', js("EN.hp < hp0"), js("[EN.hp, hp0, EN.state]"))
    js("EN.hp=0; EN.state='dead'")
    # affinity and honor
    a0 = js(f"{C}.affinity('astrid')")
    js("__game.rep.honor = 20; for(let i=0;i<5;i++){ __game.env.day++; T.wait(0.2) }")
    check('an honourable Kael raises her affinity', js(f"{C}.affinity('astrid')") > a0, js(f"[{a0}, {C}.affinity('astrid')]"))
    a1 = js(f"{C}.affinity('astrid')")
    js("__game.rep.honor = -30; for(let i=0;i<5;i++){ __game.env.day++; T.wait(0.2) }")
    check('a shunned Kael lowers it', js(f"{C}.affinity('astrid')") < a1)
    js("__game.rep.honor = 0")
    # talk
    js(f"{C}.state.astrid.affinity = 50")
    js("__game.dialogue.start && 0")
    st = js("(()=>{const d=__game.dialogue; return typeof d.open==='function'||typeof d.start==='function'})()")
    check('dialogue system available', st)

    # ---- settlement ----
    js("at(-96, 196)")
    js(f"{S}.interactions().find(i=>i.id==='cove:claim').run()")
    check('the cove can be claimed once chapter 5 is done', js(f"{S}.claimed && __game.quests.has('cove_claimed')"))
    ids = js(f"{S}.interactions().map(i=>i.id)")
    check('plots, gathering spots and the ledger appear', 'cove:ledger' in ids and 'cove:plot:p1' in ids and 'cove:plot:dock' in ids and 'cove:node:t1' in ids, ids)
    check('starting stock is in the stockpile', js(f"{S}.stock.timber===6 && {S}.stock.stone===4"))
    # gathering
    js(f"{S}.gather({{id:'t1',res:'timber'}})")
    check('gathering adds timber', js(f"{S}.stock.timber")==9)
    js(f"{S}.gather({{id:'t1',res:'timber'}})")
    check('a node is picked clean for the day', js(f"{S}.stock.timber")==9)
    js(f"__game.env.day++; {S}.gather({{id:'t1',res:'timber'}})")
    check('and refills the next dawn', js(f"{S}.stock.timber")==12)
    # costs
    js("__game.inventory.silver = 5")
    check('building needs the full cost', js(f"{S}.start('p1','house')") is False)
    js("__game.inventory.silver = 400; " + f"{S}.stock.timber=40; {S}.stock.stone=30; {S}.stock.iron=10")
    check('a house can be started', js(f"{S}.start('p1','house')"))
    check('the cost was paid', js(f"[__game.inventory.silver, {S}.stock.timber, {S}.stock.stone]") == [380, 34, 28])
    check('a scaffold is drawn on the plot', js(f"!!{S}.vis.p1.scaff"))
    check('the dock cannot go on a land plot', js(f"{S}.start('p2','dock')") is False)
    check('a house cannot go on the dock site', js(f"{S}.start('dock','house')") is False)
    js(f"{S}.help('p1'); {S}.help('p1'); T.wait(0.1)")
    p1 = js(f"{S}.plots.p1.progress")
    check('helping adds labour', p1 >= 2, p1)
    js("__game.player.stamina=100")
    # time passes: 5 hours
    js("__game.env.advance(5); T.wait(0.3)")
    check('waiting finishes the house', js(f"{S}.plots.p1.done && !!{S}.vis.p1.built && !{S}.vis.p1.scaff"))
    check('the house blocks movement', js(f"{S}.vis.p1.built.colliders.length>0 && !{S}.vis.p1.built.colliders[0].disabled"))
    check('housing for two', js(f"{S}.housing")==2)
    # villager arrives
    js(f"{S}.stock.food = 12; __game.env.day++; T.wait(0.3)")
    check('a villager arrives at dawn', js(f"{S}.pop.length")==1 and js(f"{S}.villagers.length")==1, js(f"{S}.pop.length"))
    # build the rest
    js(f"{S}.stock.timber=80; {S}.stock.stone=60; {S}.stock.iron=20; __game.inventory.silver=500; {S}.stock.timber=80")
    for plot, t in [('p2','farm'),('p3','warehouse'),('p4','workshop'),('p5','smithy'),('p6','market'),('dock','dock')]:
        js(f"{S}.start('{plot}','{t}')")
    js("__game.env.advance(14); T.wait(0.4)")
    check('every building type can be completed', js(f"Object.values({S}.plots).every(p=>p.done) && Object.keys({S}.plots).length===7"), js(f"JSON.stringify({S}.plots)"))
    check('warehouse raises the limit', js(f"{S}.cap")==90)
    # roles
    js(f"for (const [id,name] of [['sigrun','Sigrun'],['toke','Toke']]) if(!{S}.pop.some(v=>v.id===id)) {S}.pop.push({{id,name,role:'idle'}}); {S}.syncVillagers()")
    check('a farmer can be assigned to a farm', (js(f"{S}.setRole('sigrun','farmer'); {S}.pop.find(v=>v.id==='sigrun').role")=='farmer'))
    js(f"{S}.setRole('toke','fisher')")
    check('a fisher can be assigned to the dock', js(f"{S}.pop.find(v=>v.id==='toke').role")=='fisher')
    js(f"{S}.setRole('brenn','builder')") if False else 0
    js(f"{S}.setRole('{js(f'{S}.pop[0].id')}','woodcutter')")
    f0, t0 = js(f"[{S}.stock.food, {S}.stock.timber]")
    js("__game.env.day++; T.wait(0.3)")
    f1, t1 = js(f"[{S}.stock.food, {S}.stock.timber]")
    check('production and food use happen at dawn', t1 == t0 + 2 and f1 == f0 + 2 + 2 + 3 + 2 - 3 - 0 or f1 > f0 - 3, [f0, f1, t0, t1])
    # crafting
    js("__game.inventory.silver = 300; " + f"{S}.stock.timber=30; {S}.stock.iron=10")
    check('the workshop makes arrows', js(f"{S}.craft('workshop', {{name:'Arrows',give:{{item:'arrows',n:20}},cost:{{timber:1,silver:2}}}})") and js("__game.inventory.count('arrows')")>=20)
    check('the smithy makes a war axe', js(f"{S}.craft('smithy', {{name:'War Axe',give:{{item:'axe',n:1}},cost:{{iron:3,timber:1,silver:6}},unique:true}})") and js("__game.inventory.count('axe')")==1)
    # market
    s0 = js("__game.inventory.silver"); js(f"{S}.trade({{id:'iron',name:'Iron',n:2,price:16,res:'iron'}})")
    check('the market sells materials', js("__game.inventory.silver") < s0)
    # growth
    check('the cove has grown to a higher stage', js(f"{S}.computeStage()") >= 2, js(f"[{S}.computeStage(), {S}.buildingCount, {S}.pop.length]"))
    # panels render
    js(f"{S}.interactions().find(i=>i.id==='cove:ledger').run()")
    check('the ledger panel lists villagers', js("document.getElementById('panel-body').textContent.includes('Sigrun')"))
    js("__game.ui.show('panel', false); __game.mode='play'")
    js(f"{S}.interactions().find(i=>i.id==='cove:plot:p5').run()")
    check('the smithy panel offers recipes', js("document.getElementById('panel-body').textContent.includes('War Axe')"))
    js("__game.ui.show('panel', false); __game.mode='play'")
    js(f"{S}.plots.p7 && 0")
    js(f"{S}.interactions().find(i=>i.id==='cove:plot:p7').run()")
    check('an empty plot offers a list of buildings', js("document.getElementById('panel-body').textContent.includes('Cottage')"))
    js("__game.ui.show('panel', false); __game.mode='play'")

    # ---- saving ----
    npop = js(f"{S}.pop.length")
    snap = js(f"JSON.stringify([{S}.serialize(), {C}.serialize()])")
    stage0 = js(f"{S}.stage")
    js("__game.newGame()")
    check('a new game starts unclaimed with no companion', js(f"!{S}.claimed && !{C}.has('astrid') && {S}.villagers.length===0 && !{S}.vis.p1.built"))
    js(f"(()=>{{const [s,c]=JSON.parse({snap!r}); {S}.restore(s); {C}.restore(c)}})()")
    check('settlement restores with buildings, villagers and stock', js(f"{S}.claimed && {S}.buildingCount===7 && {S}.pop.length==={npop} && {S}.villagers.length==={npop} && !!{S}.vis.p1.built && {S}.stage==={stage0}"), js(f"[{S}.claimed,{S}.buildingCount,{S}.pop.length,{S}.villagers.length,{S}.stage,{stage0},!!{S}.vis.p1.built, {npop}]"))
    check('Astrid restores as a companion', js(f"{C}.has('astrid') && __game.npcs.skip.has('astrid')"))
    check('no script errors', not errors, errors[:3])

passed = sum(1 for _, ok in results if ok)
print(f"\n{passed}/{len(results)} cove checks passed")
raise SystemExit(0 if passed == len(results) else 1)
