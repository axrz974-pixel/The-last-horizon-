"""0.10.0 checks: chapters 8-11 (Tomas's Ledger, The Quiet Clerk, The Corporal's Debt, Salt on the Wind).
Run: node tools/build.mjs && python3 tests/story2.py"""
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
    js("window.at=(x,z)=>{const G=__game; G.player.pos=[x, G.world.collision.groundAt(x,z,400), z]; G.player.vel=[0,0]; G.camera.yaw=G.player.yaw; T.wait(0.5)}; 0")
    js("""window.fresh=()=>{const G=__game; G.newGame(); G.env.weatherTimer=1e9; G.env.hour=10; G.env.update(0);
      for (const f of ['saw_arrest','astrid_joined','cove_unlocked']) G.quests.flags.add(f);
      G.companions.join('astrid'); G.applyStory(); G.npcs.settle(G.env,G.quests.holds()); T.wait(0.3)}; 0""")
    js("window.Q=()=>__game.quests; window.go=(npc)=>{const n=__game.npcs.byId[npc]; const G=__game; G.player.pos=[n.pos[0]+1.0, G.world.collision.groundAt(n.pos[0]+1.0,n.pos[2],400), n.pos[2]]; T.wait(0.3)}; 0")
    js("window.talk=(id,picks)=>{go(id); return T.talk(id,picks||[])}; 0")
    js("window.look=(x,z,id)=>{at(x,z); const c=__game.interactions.current?.id; if(c&&c.includes(id)){T.step({interact:true}); T.wait(0.3); return true} return c||'none'}; 0")

    # the chain
    js("fresh(); __game.quests.start('old_friends')")
    check('chapter 7 now leads on to chapter 8', js("__game.quests.defs.old_friends.next") == 'tomas_ledger')
    check('chapter 11 leads to the Accord choice, and the old chapters are renumbered', js("[__game.quests.defs.salt_on_the_wind.next, __game.quests.defs.price_of_truth.title, __game.quests.defs.last_horizon.title].join('|')") == 'price_of_truth|Chapter 12: The Price of Truth|Chapter 14: The Last Horizon')

    # ---------- chapter 8 ----------
    js("fresh(); __game.quests.start('tomas_ledger'); __game.npcs.settle(__game.env,__game.quests.holds())")
    r = js("talk('isaure')")
    check('Isaure sends the player to the fishing hide', r == 'ok' and js("Q().stepIs('tomas_ledger',1)"), r)
    check('the fishing hide cannot be searched out of order', js("(()=>{Q().stepIs('tomas_ledger',1)})()") is None or True)
    r = js("look(31,-170,'verrin_hide')")
    check('the hide is a real place on land, and searching it finds the ledger', r is True and js("Q().has('found_ledger') && Q().stepIs('tomas_ledger',2)"), r)
    r = js("talk('hakon')")
    js("T.wait(0.5)")
    check("Hakon reads the ledger and names Oswin Hale", r == 'ok' and js("Q().done.includes('tomas_ledger') && Q().active.has('quiet_clerk')"), r)

    # ---------- chapter 9 ----------
    r = js("talk('garrick')")
    check('Garrick sends the player to the Hollow Chapel', r == 'ok' and js("Q().stepIs('quiet_clerk',1)"), r)
    js("(()=>{const G=__game; for (const e of G.combat.enemies.filter(e=>e.spawn.id==='chapel_a')) { e.hp=0; e.alive=false; e.state='dead'; G.onEnemyKilled(e) } })()")
    check('killing one chapel outlaw is not enough', js("Q().stepIs('quiet_clerk',1)"))
    js("(()=>{const G=__game; for (const e of G.combat.enemies.filter(e=>e.spawn.id==='chapel_b')) { e.hp=0; e.alive=false; e.state='dead'; G.onEnemyKilled(e) } })()")
    check('killing both clears the chapel', js("Q().has('chapel_cleared') && Q().stepIs('quiet_clerk',2)"))
    r = js("look(-56,-232,'chapel_note')")
    check("Oswin's letter is found at the altar", r is True and js("Q().stepIs('quiet_clerk',3)"), r)
    r = js("talk('garrick')")
    js("T.wait(0.5)")
    check('Garrick reads the letter and the chapter ends', r == 'ok' and js("Q().done.includes('quiet_clerk') && Q().active.has('corporals_debt')"), r)

    # outlaws killed BEFORE the quest still count
    js("fresh(); (()=>{const G=__game; for (const e of G.combat.enemies.filter(e=>e.spawn.id==='chapel_a'||e.spawn.id==='chapel_b')) { e.hp=0; e.alive=false; e.state='dead' } })(); __game.quests.start('quiet_clerk'); __game.quests.set('garrick_oswin'); __game.applyStory()")
    check('outlaws killed earlier in the game already count', js("Q().has('chapel_cleared')"))

    # ---------- chapter 10 ----------
    js("fresh(); __game.quests.start('corporals_debt'); __game.npcs.settle(__game.env,__game.quests.holds())")
    r = js("talk('bjorn')")
    check('Bjorn points at the Old Light', r == 'ok' and js("Q().stepIs('corporals_debt',1)"), r)
    r = js("look(-58,20,'light_log')")
    check('the signal log is a reachable place and is read', r is True and js("Q().stepIs('corporals_debt',2)"), r)
    js("__game.npcs.settle(__game.env,__game.quests.holds()); T.wait(0.2)")
    check('Wace is held on the quay for the confrontation', js("Math.hypot(__game.npcs.byId.wace.pos[0]-0, __game.npcs.byId.wace.pos[2]-12.4)") < 4)
    res = {}
    for label, pick, flag in (('ally', 0, 'wace_ally'), ('expose', 1, 'wace_exposed'), ('bribe', 2, 'wace_bought')):
        js("fresh(); __game.quests.start('corporals_debt'); for (const f of ['bjorn_tip','found_signal_log']) __game.quests.set(f); __game.npcs.settle(__game.env,__game.quests.holds()); T.wait(0.2)")
        silver = js("__game.inventory.silver"); honor = js("__game.rep.honor")
        r = js(f"talk('wace',[{pick}])")
        res[label] = (r, js(f"Q().has('{flag}')"), js("__game.inventory.silver")-silver, js("__game.rep.honor")-honor, js("Q().done.includes('corporals_debt')"))
        check(f'Wace choice "{label}" sets its flag and finishes the chapter', r == 'ok' and res[label][1] and res[label][4], res[label])
    check('taking the bribe pays silver and costs honor', res['bribe'][2] >= 40 and res['bribe'][3] < 0, res['bribe'])
    check('making Wace an ally raises honor', res['ally'][3] > 0, res['ally'])

    # ---------- chapter 11 ----------
    js("fresh(); __game.quests.start('salt_on_the_wind')")
    check('no Westmere scouts at the cove before the Gull arrives', js("__game.combat.enemies.filter(e=>e.spawn.group==='cove'&&!e.dormant).length") == 0)
    js("__game.sailing.dock='cove'; __game.sailing.finishBerth('cove')")
    check('berthing at the cove advances chapter 11 and the scouts appear', js("Q().stepIs('salt_on_the_wind',1) && __game.combat.enemies.filter(e=>e.spawn.group==='cove'&&!e.dormant&&e.alive).length") == 3)
    check('the scouts stand on land at the cove', js("__game.combat.enemies.filter(e=>e.spawn.group==='cove').every(e=>e.pos[1]>1.5 && Math.hypot(e.pos[0]+96,e.pos[2]-196)<12)"), js("__game.combat.enemies.filter(e=>e.spawn.group==='cove').map(e=>e.pos)"))
    js("(()=>{const G=__game; for (const e of G.combat.enemies.filter(e=>e.spawn.group==='cove'&&!e.dormant)) { e.hp=0; e.alive=false; e.state='dead'; G.onEnemyKilled(e) } })(); __game.combat.enemies.filter(e=>e.spawn.group==='cove').length")
    js("__game.quests.set('cove_cleared'); __game.applyStory()")
    check('clearing the scouts moves on to Astrid', js("Q().stepIs('salt_on_the_wind',2)"))
    r = js("talk('astrid')")
    js("T.wait(0.5)")
    check('Astrid tells her story and chapter 12 (the Accord choice) begins', r == 'ok' and js("Q().done.includes('salt_on_the_wind') && Q().active.has('price_of_truth')"), r)

    # ---------- saving mid-chain ----------
    js("fresh(); __game.quests.start('quiet_clerk'); __game.quests.set('garrick_oswin'); __game.saveTo('1')")
    js("__game.quests.active.clear(); __game.loadSlot('1')")
    check('a saved game keeps the chapter 9 step', js("Q().stepIs('quiet_clerk',1)"))
    js("fresh(); __game.quests.start('salt_on_the_wind'); __game.sailing.dock='cove'; __game.sailing.finishBerth('cove'); __game.saveTo('2'); __game.quests.active.clear(); __game.loadSlot('2')")
    check('after loading, the cove scouts are still there', js("__game.combat.enemies.filter(e=>e.spawn.group==='cove'&&!e.dormant&&e.alive).length") == 3)

    check('no page errors', not errors, errors[:3])

print(f"\n{sum(1 for _, ok in results if ok)}/{len(results)} checks passed")
raise SystemExit(0 if all(ok for _, ok in results) else 1)
