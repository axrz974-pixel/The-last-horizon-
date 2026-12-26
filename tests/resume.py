"""0.10.2: leave while on a boat, come back in the same place. Run: node tools/build.mjs && python3 tests/resume.py"""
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
    js("window.fresh=()=>{const G=__game; G.newGame(); G.env.weatherTimer=1e9; G.env.hour=10; G.env.update(0); G.npcs.settle(G.env,G.quests.holds()); T.wait(0.3)}; 0")
    js("window.D=()=>__game.dinghy; window.S=()=>__game.sailing; window.P=()=>__game.player.pos.map(v=>+v.toFixed(2)); 0")

    # ---------- dinghy ----------
    js("fresh(); D().acquire(); __game.player.pos=[-10.3,1.3,21.5]; T.wait(0.4); D().board()")
    js("D().yaw=0.9; for(let i=0;i<60*8;i++) T.step({move:[0,1]})")
    before = js("({boat:D().pos.map(v=>+v.toFixed(2)), yaw:+D().yaw.toFixed(3), p:P()})")
    check('saving while rowing is allowed', js("__game.saveBlocker()") is None, js("__game.saveBlocker()"))
    check('leaving the page (autosave) while rowing writes a save', js("__game.autosave()") is True)
    js("D().leave(true); D().reset(); __game.player.pos=[-30,1.3,5]; T.wait(0.3)")
    check('after the session is wiped you are not in a boat', not js("D().active") and not js("D().owned"))
    js("__game.loadSlot('auto'); T.wait(0.5)")
    after = js("({boat:D().pos.map(v=>+v.toFixed(2)), yaw:+D().yaw.toFixed(3), p:P(), active:D().active})")
    check('rejoining puts you back in the dinghy', after['active'] is True, after)
    check('the dinghy is exactly where you left it', after['boat'] == before['boat'] and abs(after['yaw'] - before['yaw']) < 0.01, [before, after])
    check('you are in the boat, on the water', abs(after['p'][0] - after['boat'][0]) < 0.1 and abs(after['p'][2] - after['boat'][1]) < 0.1)
    js("T.wait(0.5)")
    check('the boat does not drift after loading', js("D().pos.map(v=>+v.toFixed(2))") == before['boat'])
    js("for(let i=0;i<60*3;i++) T.step({move:[0,1]})")
    check('you can keep rowing after rejoining', js("D().pos").__ne__(before['boat']))
    js("D().leave(true)")

    # saved ashore, the dinghy stays moored and you are not put in it
    js("fresh(); D().acquire(); __game.player.pos=[-9,1.3,36]; T.wait(0.4); __game.saveTo('2'); __game.newGame(); __game.loadSlot('2'); T.wait(0.3)")
    check('saved on land: you load on land, not in the boat', not js("D().active") and js("D().owned"))

    # ---------- the Gull at the helm ----------
    js("fresh(); S().dock='greyhaven'; S().board(); T.wait(0.3)")
    js("S().pos=[40,150]; S().yaw=2.2; S().sailSet=0; S().speed=0; S().followPlayer(); T.wait(0.3)")
    b = js("({pos:S().pos.map(v=>+v.toFixed(1)), yaw:+S().yaw.toFixed(2)})")
    check('saving at the helm out at sea is allowed', js("S().active") and js("__game.saveBlocker()") is None, js("__game.saveBlocker()"))
    js("__game.autosave(); S().reset(); __game.player.pos=[-30,1.3,5]; T.wait(0.3); __game.loadSlot('auto'); T.wait(0.6)")
    a = js("({pos:S().pos.map(v=>+v.toFixed(1)), yaw:+S().yaw.toFixed(2), active:S().active, near: Math.hypot(__game.player.pos[0]-S().pos[0], __game.player.pos[2]-S().pos[1])})")
    check('rejoining puts you back at the helm of the Gull', a['active'] is True and a['near'] < 6, a)
    check('the ship is where you left it, not at a port', abs(a['pos'][0] - b['pos'][0]) < 3 and abs(a['pos'][1] - b['pos'][1]) < 3 and abs(a['yaw'] - b['yaw']) < 0.1, [b, a])
    check('the ship was not snapped to the harbour', js("Math.hypot(S().pos[0]-15.3, S().pos[1]-29)") > 50)

    # ---------- on deck of an anchored Gull ----------
    js("S().stepAway(); T.wait(0.4); for(let i=0;i<60;i++) T.step({move:[0,1]})")
    pd = js("P()")
    check('saving while walking on the deck at sea is allowed', js("S().deck") and js("__game.saveBlocker()") is None, js("__game.saveBlocker()"))
    js("__game.autosave(); S().reset(); __game.player.pos=[-30,1.3,5]; T.wait(0.3); __game.loadSlot('auto'); T.wait(0.6)")
    check('rejoining puts you on the deck, ship still at anchor out at sea', js("S().deck && !S().active && S().anchored!==null") and js("Math.hypot(S().pos[0]-15.3, S().pos[1]-29)") > 50, [js("S().deck"), js("S().pos")])
    check('you stand where you were on the deck', max(abs(a - b) for a, b in zip(pd, js("P()"))) < 0.5, [pd, js("P()")])

    # ---------- things that are still blocked ----------
    js("fresh(); S().dock='greyhaven'; S().board(); S().startBerth('greyhaven')")
    check('saving is still refused during the moment of berthing', js("__game.saveBlocker()") is not None)
    check('no page errors', not errors, errors[:3])

print(f"\n{sum(1 for _, ok in results if ok)}/{len(results)} checks passed")
raise SystemExit(0 if all(ok for _, ok in results) else 1)
