"""Touch-control checks on emulated phones (Chromium), using real touch events sent through DevTools.
Run: python3 tests/mobile.py [screenshot folder]"""
import pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
results = []
def check(name, ok, detail=''):
    results.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''), flush=True)

# Every control must be fully on screen, finger-sized and not covered by another element.
LAYOUT = """(() => { const bad = [];
  for (const b of document.querySelectorAll('#touch button')) { const r = b.getBoundingClientRect();
    if (!b.offsetParent) continue; // combat buttons are hidden until Kael owns a weapon
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(b.textContent + ' off screen');
    if (r.width < 40 || r.height < 40) bad.push(b.textContent + ' too small');
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (hit !== b) bad.push(b.textContent + ' covered by ' + (hit?.id || hit?.className)); }
  return bad; })()"""

# The headless renderer is very slow, so the game is stepped by hand, reading input exactly as a frame does.
STEP = """window.step = (n = 1) => { const g = __game; for (let i = 0; i < n; i++) { g.update(1/60, g.touch.apply(g.input.poll(1/60))); g.touch.show(g.mode === 'play' && !g.fading); } }"""

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for label, w, h in [('landscape', 844, 390), ('portrait', 390, 844), ('small', 667, 375)]:
        print(f'--- {label} {w}x{h}')
        ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = ctx.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto((ROOT / 'dist/the-last-horizon.html').as_uri())
        page.wait_for_function('window.__game', timeout=90000)
        js = page.evaluate
        cdp = ctx.new_cdp_session(page)
        fingers = {}
        def touch(kind, fid, x=0, y=0):
            # DevTools protocol: a touchEnd lists the finger being lifted; other events list all fingers down.
            if kind == 'touchEnd': points = [fingers.pop(fid)]
            else:
                fingers[fid] = {'x': x, 'y': y, 'id': fid}; points = list(fingers.values())
            cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})
            page.wait_for_timeout(250)
        def centre(sel):
            r = page.locator(sel).bounding_box(); return r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
        def tap(sel, fid=9):
            touch('touchStart', fid, *centre(sel)); touch('touchEnd', fid)
        def shot(name):
            if SHOTS: js('__game.render()'); page.screenshot(path=str(SHOTS / f'{label}-{name}.png'), timeout=90000)

        check('touch mode is detected, with lighter graphics by default', js('__game.touch.enabled && __game.settings.quality === "medium"'))
        shot('title')
        js('__game.manual = true'); js(STEP)
        page.tap('#title [data-act=new]', timeout=60000); js('step(5)')
        check('tapping New Game starts play and shows controls', js('__game.mode') == 'play' and page.is_visible('#touch'))
        js('__game.env.weatherTimer = 1e9; __game.player.pos=[0,1.2,9]; __game.player.vel=[0,0]; __game.camera.yaw=0; __game.camera.pivot=null; step(60)')
        bad = js(LAYOUT); check('all buttons are on screen, finger-sized and uncovered', not bad, str(bad))
        shot('play')

        sx, sy = w * 0.18, h - 95
        z0 = js('__game.player.pos[2]'); touch('touchStart', 1, sx, sy); touch('touchMove', 1, sx, sy - 90); js('step(60)')
        run = js('__game.player.speed'); z1 = js('__game.player.pos[2]')
        check('pushing the stick moves forward at running speed', z1 - z0 > 2 and run > 3.8, f'{z1-z0:.2f} m, {run:.2f} m/s')
        touch('touchMove', 1, sx, sy - 28)
        page.wait_for_function('__game.touch.move[1] < 0.8', timeout=30000)  # moves arrive with the next rendered frame
        js('step(60)'); slow = js('__game.player.speed')
        check('a gentle push walks', 0.5 < slow < 2.2, f'{slow:.2f}')

        yaw0 = js('__game.camera.yaw'); lx, ly = w * 0.62, h * 0.42
        touch('touchStart', 2, lx, ly); touch('touchMove', 2, lx + 80, ly)
        try: page.wait_for_function('(y) => { step(1); return Math.abs(__game.camera.yaw - y) > 0.3; }', arg=yaw0, timeout=30000)  # waits for the next frame
        except Exception: pass
        check('a second finger looks while the first keeps moving', abs(js('__game.camera.yaw') - yaw0) > 0.3 and js('__game.touch.move[1]') > 0)
        touch('touchEnd', 2)

        js('__game.player.pos=[0,1.2,9]; __game.player.vel=[0,0]; __game.camera.yaw=Math.PI; __game.camera.pivot=null')
        touch('touchMove', 1, sx, sy - 90); tap('#t-sprint')
        js('step(60)'); fast = js('__game.player.speed')
        check('sprint button works while the stick is held', fast > 6, f'{fast:.2f}')
        touch('touchEnd', 1); js('step(60)')
        check('releasing the stick stops Kael and sprint', js('__game.player.speed') < 0.2 and not js('__game.touch.sprint'))

        js('__game.player.pos=[0,1.2,8]; __game.player.vel=[0,0]; __game.player.stamina=100; step(40)')
        tap('#t-jump'); js('step(8)'); check('Jump button', js('__game.player.pos[1]') > 1.5); js('step(70)')
        tap('#t-crouch'); js('step(10)'); c = js('__game.player.crouching'); tap('#t-crouch'); js('step(10)')
        check('Crouch button toggles', c and not js('__game.player.crouching'))
        tap('#t-dodge'); js('step(4)'); check('Dodge button', js('__game.player.state') == 'dodge'); js('step(70)')

        d0 = js('__game.camera.distance'); cx = w * 0.6
        touch('touchStart', 3, cx - 20, ly); touch('touchStart', 4, cx + 20, ly)
        touch('touchMove', 3, cx - 80, ly); touch('touchMove', 4, cx + 80, ly); js('step(2)')
        d1 = js('__game.camera.distance'); touch('touchEnd', 3); touch('touchEnd', 4)
        check('pinching out moves the camera closer', d1 < d0 - 0.5, f'{d0} -> {d1}')
        check('touching never captures the mouse pointer', js('document.pointerLockElement === null'))

        for button, title in [('journal', 'Journal'), ('satchel', 'Satchel'), ('map', 'Map')]:
            tap(f'#t-top [data-touch={button}]'); js('step(2)')
            opened = page.is_visible('#panel') and page.inner_text('#panel-title') == title and not page.is_visible('#touch')
            if button == 'map': shot('map')
            page.locator('#panel [data-act=close]').scroll_into_view_if_needed()
            page.tap('#panel [data-act=close]', timeout=60000); js('step(2)')
            check(f'{title} opens and closes by touch', opened and js('__game.mode') == 'play')

        tap('#t-top [data-touch=pause]'); js('step(2)'); paused = page.is_visible('#pause'); shot('pause')
        hour = js('__game.env.hour'); page.tap('#pause [data-act=wait]', timeout=60000); js('step(150)')
        check('Menu pauses, and Wait one hour works', paused and js('__game.env.hour') - hour > 0.9 and js('__game.mode') == 'play')

        # Talk to Daren: tap the prompt, tap through the lines, tap a reply.
        js('__game.env.hour=8; __game.npcs.settle(__game.env, __game.quests.holds()); const d=__game.npcs.byId.daren.pos; __game.player.pos=[d[0],1.15,d[2]-1.6]; __game.player.vel=[0,0]; __game.player.yaw=0; __game.camera.yaw=0; __game.camera.pivot=null; step(60)')
        check('interaction prompt appears', page.is_visible('#prompt') and 'Daren' in page.inner_text('#prompt'))
        shot('prompt')
        tap('#prompt'); js('step(2)')
        check('tapping the prompt starts the conversation', js('__game.mode') == 'dialogue')
        seen_choice = False
        for i in range(20):
            if js('__game.mode') != 'dialogue': break
            js('step(240)')
            if page.locator('#choices button').count():
                if not seen_choice: shot('dialogue')
                seen_choice = True; page.locator('#choices button').last.tap(timeout=60000)
            else: page.tap('#speaker', timeout=60000)
            js('step(2)')
        check('dialogue and replies work by tap; quest advances', seen_choice and js("__game.mode === 'play' && __game.quests.stepIs('low_tide', 1)"))
        # ---- combat controls ----
        check('combat buttons are hidden while unarmed', not page.is_visible('#t-attack'))
        js('''for (const w of ['sword','shield','spear','bow']) __game.inventory.add(w,1); __game.inventory.add('arrows',10);
          for (const e of __game.combat.enemies) if (e.id !== 'camp_soldier') { e.die(); e.deadT = 10; }
          const g=__game, e=g.combat.enemies[0], p=g.player; p.pos=[18, g.world.collision.groundAt(18,-52,30), -52]; p.vel=[0,0]; p.yaw=Math.PI; g.camera.yaw=Math.PI; g.camera.pivot=null;
          e.pos=[18, g.world.collision.groundAt(18,-54,30), -54]; e.yaw=0; e.update=()=>{}; e.state='combat'; e.hp=500; step(30)''')
        bad = js(LAYOUT)
        shown = js("[...document.querySelectorAll('#touch button')].filter(b => b.offsetParent).length")
        check('armed: all combat buttons are on screen, finger-sized and uncovered', page.is_visible('#t-attack') and shown == 13 and not bad, f'{shown} {bad}')
        # The fight read-outs must not sit on top of the buttons.
        overlap = js('''(() => { const out = []; for (const id of ['health','stamina','weapon','objective']) { const a = document.getElementById(id)?.getBoundingClientRect(); if (!a || !a.width) continue;
          for (const b of document.querySelectorAll('#touch button')) { if (!b.offsetParent) continue; const r = b.getBoundingClientRect();
            if (a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top) out.push(id + ' x ' + b.textContent); } } return out; })()''')
        check('health, stamina and weapon read-outs are clear of the buttons', not overlap, str(overlap))
        tap('#t-attack'); js('step(4)'); drew = js('__game.combat.drawn'); js('step(40)')
        tap('#t-attack'); js('step(30)')
        check('Attack button draws the weapon and strikes', drew and js('__game.combat.enemies[0].hp') < 500, str(js('__game.combat.enemies[0].hp')))
        js('step(60)')
        tap('#t-lock'); js('step(4)'); locked = js('__game.combat.lock !== null'); js('__game.render()'); shot('fight')
        tap('#t-lock'); js('step(4)')
        check('Lock button locks on and releases', locked and js('__game.combat.lock === null'))
        hp = js('__game.combat.enemies[0].hp'); tap('#t-heavy'); js('step(80)')
        check('Heavy button', hp - js('__game.combat.enemies[0].hp') >= 36)
        touch('touchStart', 5, *centre('#t-block')); js('step(20)'); on = js('__game.combat.blocking')
        touch('touchEnd', 5); js('step(5)')
        check('Block is held while the finger stays down', on and not js('__game.combat.blocking'))
        seen = []
        for _ in range(3): tap('#t-weapon'); js('step(20)'); seen.append(js('__game.combat.drawn && __game.combat.weapon'))
        check('Weapon button moves through the weapons', seen[:2] == ['spear', 'bow'], str(seen))
        js("__game.combat.equip('bow', __game.inventory); step(20)")
        touch('touchStart', 6, *centre('#t-attack')); js('step(75)'); drawn = js('__game.combat.bow'); y0 = js('__game.camera.yaw')
        touch('touchStart', 7, w * 0.55, h * 0.4); touch('touchMove', 7, w * 0.55 + 40, h * 0.4); js('step(3)'); aimed = abs(js('__game.camera.yaw') - y0)
        touch('touchEnd', 7); shot('bow'); touch('touchEnd', 6); js('step(10)')
        check('bow: hold Attack to draw, drag elsewhere to aim, lift to loose', drawn > 0.95 and aimed > 0.1 and js("__game.inventory.count('arrows')") == 9, f"{drawn} {aimed} {js(chr(95)*2+'game.inventory.count(\"arrows\")')}")
        check('no script errors', not errors, str(errors))
        ctx.close()

    # A desktop browser must not show the touch controls.
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    page.goto((ROOT / 'dist/the-last-horizon.html').as_uri()); page.wait_for_function('window.__game', timeout=90000)
    page.click('#title [data-act=new]'); page.wait_for_timeout(2000)
    check('desktop: touch controls stay hidden', not page.is_visible('#touch') and page.evaluate('!__game.touch.enabled && __game.settings.quality === "high"'))
    browser.close()

print(f'\n{sum(results)}/{len(results)} touch checks passed')
sys.exit(0 if all(results) else 1)
