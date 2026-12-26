"""Walking, jumping and diving on the ship's deck, and leaving and retaking the helm."""
import pathlib, re
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
HELPERS = re.search(r'HELPERS = r"""(.*?)"""', (ROOT / 'tests/playtest.py').read_text(), re.S).group(1)
results = []
def check(n, ok, d=''):
    results.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + n + (f'  [{d}]' if d and not ok else ''), flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 960, 'height': 540}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto((ROOT / 'dist/the-last-horizon.html').as_uri()); pg.wait_for_function('window.__game', timeout=120000)
    js = pg.evaluate
    js('__game.manual = true'); js(HELPERS)
    js("__game.newGame(); __game.env.weatherTimer=1e9; __game.env.hour=10; __game.env.update(0); __game.quests.flags.add('saw_arrest'); __game.quests.flags.add('astrid_joined'); __game.applyStory(); __game.companions.state.astrid.wait=true; 0")
    js("window.S=()=>__game.sailing; window.P=()=>__game.player; 0")
    js("window.run=(yaw,sec,extra)=>{__game.camera.yaw=yaw; T.wait(sec,{move:[0,1],...(extra||{})})}; 0")
    js("window.loc=()=>{const s=S(),p=P(); const l=s.toLocal(p.pos[0],p.pos[2]); return [l[0],l[1],p.pos[1]-s.ship.position[1]]}")
    check('the ship is at the quay', js("S().ship.visible && S().dock==='greyhaven'"))
    # stand on the pier and jump onto the deck (the ship lies east of the pier)
    js("(()=>{const p=P(); p.pos=[11.2,__game.world.collision.groundAt(11.2,29.5,400),29.5]; p.vel=[0,0]; p.grounded=true; T.wait(0.3)})()")
    check('Kael stands on the pier first', abs(js("P().pos[1]")-1.15) < 0.3, js("P().pos[1]"))
    js("run(Math.PI/2, 0.35, {jump:true})"); js("run(Math.PI/2, 0.9)")
    check('jumping from the pier lands Kael on the deck', js("S().deck===true"), js("[S().deck, P().pos, S().pos]"))
    l = js("loc()")
    check('Kael stands at deck height', abs(l[2]-0.05) < 0.12 or abs(l[2]-0.67) < 0.12, l)
    # run along the ship
    z0 = js("loc()[1]")
    js("S().toWorld(0,0)"); 
    js("(()=>{const s=S(); const w=s.toWorld(0,-5); P().pos[0]=w[0]; P().pos[2]=w[1]; T.wait(0.2)})()")
    js("run(S().yaw, 2.0)")
    l = js("loc()")
    check('running forward carries Kael down the deck', l[1] > 2.5, l)
    check('Kael stays on the deck while running', js("S().deck===true") and abs(l[0]) <= 2.3, l)
    # run into the rail: stays aboard
    js("run(S().yaw + Math.PI/2, 2.0)"); js("run(S().yaw - Math.PI/2, 2.0)")
    check('running into the rail does not drop Kael overboard', js("S().deck===true"), js("loc()"))
    # jump on the spot
    js("(()=>{const s=S(); const w=s.toWorld(0,2); P().pos[0]=w[0]; P().pos[2]=w[1]; P().vel=[0,0]; T.wait(0.3)})()")
    y0 = js("loc()[2]"); js("T.step({jump:true})"); js("T.wait(0.25)"); y1 = js("loc()[2]")
    check('Space jumps on the deck', y1 > y0 + 0.4, [y0, y1]); js("T.wait(1.0)")
    check('and Kael lands again', js("P().grounded && S().deck"))
    # dive over the rail on the sea side (east, away from the pier)
    js("(()=>{const s=S(); const w=s.toWorld(1.0,1); P().pos[0]=w[0]; P().pos[2]=w[1]; P().vel=[0,0]; T.wait(0.3)})()")
    js("__game.camera.yaw = Math.atan2(Math.cos(S().yaw), -Math.sin(S().yaw))")  # toward the ship's local +x? just try both sides below
    off = False
    for sgn in (-1,):
        js("(()=>{const s=S(); const w=s.toWorld(0,1); P().pos[0]=w[0]; P().pos[2]=w[1]; P().vel=[0,0]; P().grounded=true; T.wait(0.3)})()")
        js(f"__game.camera.yaw = S().yaw + {-sgn}*Math.PI/2")
        js("T.wait(1.0,{move:[0,1]})")          # run at the rail, it holds Kael
        held = js("S().deck===true")
        js("T.step({move:[0,1],jump:true})"); js("T.wait(0.9,{move:[0,1]})")
        if held and js("S().deck===false"): off = True; break
        js("S().enterDeck(0,1)")
    check('jumping over the rail takes Kael off the ship', off, js("[S().deck, P().pos]"))
    js("T.wait(2.0)")
    sw = js("[P().swimming, P().pos[1]]")
    check('Kael splashes into the sea', sw[0] and sw[1] < -0.5, sw)
    check('the ship stays where it is', js("Math.hypot(S().pos[0]-15.3, S().pos[1]-29)") < 0.1)
    # climb back aboard
    js("(()=>{const s=S(); const w=s.toWorld(3.1,0.5); P().pos[0]=w[0]; P().pos[2]=w[1]; T.wait(0.5)})()")
    check('Kael is swimming beside the hull', js("P().swimming"), js("[P().swimming,P().pos]"))
    js("T.step({jump:true}); T.wait(0.3)")
    check('jumping beside the hull climbs back aboard', js("S().deck===true"), js("[S().deck, P().swimming, S().toLocal(P().pos[0],P().pos[2])]"))
    # take the helm
    js("(()=>{const s=S(); const w=s.toWorld(0,-4.7); P().pos[0]=w[0]; P().pos[2]=w[1]; P().pos[1]=s.deckFloor(-4.7); P().vel=[0,0]; T.wait(0.3)})()")
    cur = js("__game.interactions.current?.id")
    check('the helm offers itself when Kael stands at it', cur == 'helm', cur)
    js("T.step({interact:true}); T.wait(0.3)")
    check('taking the helm starts sailing', js("S().active && !S().deck"))
    # sail a little, then step away
    js("(()=>{S().sailSet=1; T.wait(6)})()")
    sp = js("S().speed")
    js("T.step({jump:true}); T.wait(0.3)")
    check('Space at the helm steps Kael away onto the deck', js("!S().active && S().deck && !!S().anchored"), js("[S().active,S().deck,S().anchored]"))
    pos1 = js("[...S().pos]"); js("T.wait(3)"); pos2 = js("[...S().pos]")
    check('the ship holds its place after Kael leaves the helm', abs(pos1[0]-pos2[0]) < 0.05 and abs(pos1[1]-pos2[1]) < 0.05, [pos1, pos2])
    check('the ship is not left in the quay collider at sea', js("S().collider.disabled && S().skallCollider.disabled"))
    # retake the helm from the anchored position
    js("(()=>{const s=S(); const w=s.toWorld(0,-4.7); P().pos[0]=w[0]; P().pos[2]=w[1]; P().pos[1]=s.deckFloor(-4.7); T.wait(0.3)})()")
    js("T.step({interact:true}); T.wait(0.3)")
    check('Kael can retake the helm after stepping away', js("S().active && !S().anchored"))
    # save/load: no ghost deck state
    js("S().stepAway(); T.wait(0.2)")
    js("__game.sailing.deck=true; __game.saveTo('1'); __game.loadSlot('1'); T.wait(0.3)")
    check('loading a game saved on deck keeps the deck and the anchored ship (0.10.2)', js("S().deck && !!S().anchored && S().ship.visible"))
    # arriving by swimming or jumping, without berthing, still counts
    js("__game.newGame(); for (const f of ['saw_arrest','astrid_joined']) __game.quests.flags.add(f); __game.quests.start('northern_passage'); __game.applyStory(); T.wait(0.2)")
    js("(()=>{const G=__game; const l=G.sailing.constructor===Object?0:0; G.player.pos=[-60, G.world.collision.groundAt(-60,362,400), 362]; T.wait(1.2)})()")
    check('reaching the Tooth on foot sets sailed_tooth', js("__game.quests.has('sailed_tooth')"))
    check('and the station guards appear', js("__game.combat.enemies.filter(e=>e.spawn.group==='tooth' && !e.dormant).length") == 3)
    check('no page errors', not errs, errs[:2])
print(f"{sum(results)}/{len(results)} deck checks passed")
raise SystemExit(0 if all(results) else 1)
