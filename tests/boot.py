"""Boot screen checks (0.9.5). Run: python3 tests/boot.py"""
import pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist/the-last-horizon.html').as_uri()
ok = fail = 0
def chk(name, cond):
    global ok, fail
    print(('PASS ' if cond else 'FAIL ') + name); ok += bool(cond); fail += (not cond)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for tag, vp in (('landscape', {'width': 1000, 'height': 560}), ('phone', {'width': 390, 'height': 780})):
        pg = b.new_page(viewport=vp); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL + '?boot=1')
        pg.wait_for_function('!!window.__game', timeout=90000)
        chk(tag + ': boot overlay exists with art', pg.evaluate("getComputedStyle(document.querySelector('#loading .boot-art')).backgroundImage.startsWith('url(\"data:image/jpeg')"))
        chk(tag + ': tip text is set', pg.evaluate("document.getElementById('boot-tip').textContent.length>10"))
        pg.wait_for_function("document.getElementById('loading').hidden", timeout=20000)
        chk(tag + ': boot hides after hold (?boot=1)', True)
        chk(tag + ': title menu visible afterwards', pg.evaluate("!document.getElementById('title').hidden"))
        chk(tag + ': no page errors', not errs)
        pg.close()
    pg = b.new_page(viewport={'width': 1000, 'height': 560})
    pg.goto(URL); pg.wait_for_function('!!window.__game', timeout=90000)
    chk('automation: boot skipped immediately (no test delay)', pg.evaluate("document.getElementById('loading').hidden"))
print(f'{ok} passed, {fail} failed'); sys.exit(1 if fail else 0)
