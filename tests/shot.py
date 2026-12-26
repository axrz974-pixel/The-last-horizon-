# Quick screenshot harness for visual review.
import sys, json, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
shots = json.loads(sys.argv[2]) if len(sys.argv) > 2 else []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None)
    pg.goto((ROOT / 'dist/the-last-horizon.html').as_uri())
    pg.wait_for_function('window.__game || document.getElementById("loading").textContent.includes("could not")', timeout=90000)
    pg.wait_for_timeout(2500)
    pg.screenshot(path=str(out / 'title.png'))
    for name, js in shots:
        pg.evaluate(js); pg.wait_for_timeout(1800); pg.screenshot(path=str(out / f'{name}.png'))
    print('ERRORS:', errs[:10])
    b.close()
