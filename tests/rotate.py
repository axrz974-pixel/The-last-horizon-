"""Landscape cover (0.9.5). Run: python3 tests/rotate.py"""
import pathlib, sys
from playwright.sync_api import sync_playwright
URL=(pathlib.Path(__file__).resolve().parent.parent/'dist/the-last-horizon.html').as_uri()+'?rotate=1'
ok=True
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for tag,vp,want in (('phone upright',{'width':390,'height':780},True),('phone landscape',{'width':780,'height':390},False)):
        c=b.new_context(viewport=vp,has_touch=True,is_mobile=True); pg=c.new_page()
        pg.goto(URL); pg.wait_for_function('!!window.__game',timeout=90000); pg.wait_for_timeout(500)
        got=pg.evaluate("!document.getElementById('rotate').hidden")
        print(('PASS ' if got==want else 'FAIL ')+tag+': cover shown='+str(got)); ok&=got==want
        if want:
            pg.set_viewport_size({'width':780,'height':390}); pg.wait_for_timeout(500)
            g=pg.evaluate("!document.getElementById('rotate').hidden"); print(('PASS ' if not g else 'FAIL ')+'rotating hides cover'); ok&=not g
            pg.set_viewport_size({'width':390,'height':780}); pg.wait_for_timeout(500)
            pg.screenshot(path='/tmp/rot.png')
sys.exit(0 if ok else 1)
