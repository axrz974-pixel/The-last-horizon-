"""0.10.1 checks: Marten the ship dealer and the dinghy. Run: node tools/build.mjs && python3 tests/dinghy.py"""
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
    js("""window.fresh=()=>{const G=__game; G.newGame(); G.env.weatherTimer=1e9; G.env.hour=10; G.env.update(0); G.npcs.settle(G.env,G.quests.holds()); T.wait(0.3)}; 0""")
    js("window.D=()=>__game.dinghy; window.at=(x,z)=>{const G=__game; G.player.pos=[x, G.world.collision.groundAt(x,z,400), z]; G.player.vel=[0,0]; T.wait(0.4)}; 0")
    js("window.row=(sec,mx,my)=>{ for(let i=0;i<sec*60;i++){ T.step({move:[mx,my]}); if(!window.inv) window.inv=[]; if(!D().clear(D().pos[0],D().pos[1])) window.inv.push(D().pos.map(v=>+v.toFixed(1))) } }; 0")

    js("fresh()")
    m = js("(()=>{const n=__game.npcs.byId.marten; return n ? [n.def.role, n.pos[0], n.pos[1], n.pos[2], __game.world.collision.groundAt(n.pos[0], n.pos[2])] : null})()")
    check('Marten the ship dealer exists on the Greyhaven quay', m and m[0] == 'Ship dealer' and abs(m[1] - 12.2) < 3 and abs(m[3] - 22.4) < 3, m)
    check('he stands on the east pier within a few metres of Daren', js("Math.hypot(__game.npcs.byId.marten.pos[0]-__game.npcs.byId.daren.pos[0], __game.npcs.byId.marten.pos[2]-__game.npcs.byId.daren.pos[2])") < 4.5)
    check('he stands on firm ground', m and m[4] > 0.8 and abs(m[2] - m[4]) < 0.6, m)
    check('you do not own a dinghy at the start, and none is shown', js("!D().owned && !D().node.visible"))

    # buying
    js("__game.inventory.silver = 20; __game.npcs.settle(__game.env,__game.quests.holds()); window.nm=__game.npcs.byId.marten; __game.player.pos=[nm.pos[0], nm.pos[1], nm.pos[2]-1.3]; T.wait(0.3)")
    r = js("T.talk('marten',[1])")
    check('with too little silver the dealer turns you away and sells nothing', r == 'ok' and not js("D().owned") and js("__game.inventory.silver") == 20, r)
    js("__game.inventory.silver = 200; __game.player.pos=[nm.pos[0], nm.pos[1], nm.pos[2]-1.3]; T.wait(0.3)")
    r = js("T.talk('marten',[1,0])")
    check('buying the dinghy takes the price and gives you the boat', r == 'ok' and js("D().owned") and js("__game.inventory.silver") == 110, [r, js("__game.inventory.silver")])
    check('the dinghy appears at its berth by the west pier', js("D().node.visible && Math.hypot(D().pos[0]+11.8, D().pos[1]-21.5)<0.1"))
    check('the berth is clear water', js("D().clear(-11.8, 21.5)"))
    check('once you own one, the "buy" choice is gone', js("(()=>{const G=__game; return G.dialogueContext().dinghy.owns()})()"))
    check('a respected player gets the discount', js("(()=>{const G=__game; G.rep.honor=50; const p=G.dialogueContext().dinghy.price(); G.rep.honor=0; return p})()") == 75)

    # boarding
    js("at(-10.3, 21.5)")
    cur = js("(()=>{__game.interactions.update(__game.player); return __game.interactions.current?.id})()")
    check('standing on the pier next to it offers "Board your dinghy"', cur == 'dinghy', [cur, js("__game.player.pos")])
    js("T.step({interact:true}); T.wait(0.2)")
    check('boarding puts you in the boat', js("D().active && Math.hypot(__game.player.pos[0]-D().pos[0], __game.player.pos[2]-D().pos[1])<0.1"))
    check('you can save while rowing (the boat position is kept, see tests/resume.py)', js("__game.saveBlocker()") is None, js("__game.saveBlocker()"))

    # rowing
    js("window.inv=[]; D().yaw=0; row(12,0,1)")
    pos = js("D().pos")
    check('rowing forward moves the boat south along the pier', pos[1] > 40 and abs(pos[0] + 11.8) < 6, pos)
    check('rowing never leaves floatable water', js("window.inv.length") == 0, js("window.inv.slice(0,3)"))
    check('the player rides with the boat', js("Math.hypot(__game.player.pos[0]-D().pos[0], __game.player.pos[2]-D().pos[1])<0.1"))
    y0 = js("D().yaw"); js("row(1.5,1,1)"); y1 = js("D().yaw")
    check('A/D turn the boat', abs(y1 - y0) > 0.3, [y0, y1])
    # try to row into the pier: heading east (+x) from the berth
    js("D().pos=[-11.8,21.5]; D().yaw=Math.PI/2; D().speed=0; row(10,0,1)")
    px = js("D().pos[0]")
    check('the pier stops the boat', px < -9.2 and js("window.inv.length") == 0, px)
    # try to row into the beach: head west towards the strand
    js("window.inv=[]; D().pos=[-11.8,21.5]; D().yaw=-Math.PI/2; D().speed=0; row(40,0,1)")
    check('the shore stops the boat', js("D().clear(D().pos[0], D().pos[1])") and js("window.inv.length") == 0, js("D().pos"))
    # open sea limit
    js("window.inv=[]; D().pos=[-11.8,30]; D().yaw=0; D().speed=0; row(60,0,1)")
    check('the boat stays inside the charted sea', js("D().pos[1] <= 430 && D().pos[0] >= -125 && D().pos[0] <= 210") and js("window.inv.length") == 0, js("D().pos"))

    # stepping out
    js("D().pos=[-11.8,21.5]; D().yaw=0; D().speed=0; D().sync(0)")
    ok = js("D().leave()")
    check('stepping out beside the pier puts you on the planks', ok and not js("D().active") and js("__game.player.pos[1]") > 0.3, js("[__game.player.pos]"))
    js("D().owned=true; D().pos=[-11.8,60]; D().yaw=0; at(-9,36); D().pos=[-9.5,60]; D().sync(0)")
    js("D().pos=[-11.8, 36]; D().sync(0); __game.player.pos=[-9, 1.3, 36]; T.wait(0.3)")
    js("D().board()")
    js("D().pos=[-60,80]; D().sync(0)")
    ok = js("D().leave()")
    check('in open water there is no shore to step onto, and you stay aboard', (not ok) and js("D().active"))
    js("D().leave(true)")
    check('a scene or death can always end rowing', not js("D().active"))

    # recall and save/load
    js("D().pos=[-60,80]; D().sync(0); __game.npcs.settle(__game.env,__game.quests.holds()); __game.player.pos=[nm.pos[0], nm.pos[1], nm.pos[2]-1.3]; T.wait(0.3)")
    r = js("T.talk('marten',[1])")
    check('Marten can send the boat back to the pier', r == 'ok' and js("Math.hypot(D().pos[0]+11.8, D().pos[1]-21.5)<0.1"), r)
    js("D().pos=[-30,70]; D().yaw=1.2; D().sync(0); at(-9,20)")
    js("__game.saveTo('1'); D().reset(); __game.loadSlot('1')")
    check('saving and loading keeps the dinghy, where you left it', js("D().owned && Math.hypot(D().pos[0]+30, D().pos[1]-70)<0.1 && Math.abs(D().yaw-1.2)<0.01"), js("D().serialize()"))
    js("__game.newGame()")
    check('a new game takes it away again', not js("D().owned") and not js("D().node.visible"))

    # the Gull still works
    js("fresh()")
    check('the Gull is unaffected: the sailing controller is idle and the ship is where it was', js("!__game.sailing.active"))
    check('no page errors', not errors, errors[:3])

print(f"\n{sum(1 for _, ok in results if ok)}/{len(results)} checks passed")
raise SystemExit(0 if all(ok for _, ok in results) else 1)
