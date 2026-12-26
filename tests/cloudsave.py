"""The save mirror: with a stand-in for the artifact database, saves are copied out and a wiped browser gets them back.
The stand-in is NOT the real claude.ai viewer; it only proves our side of the calls."""
import pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = """
window.__store = window.__store || JSON.parse(sessionStorage.getItem('stub')||'{}');
const persist=()=>sessionStorage.setItem('stub',JSON.stringify(window.__store));
window.claude={use:async(n)=>{
  if(n==='user') return {id:async()=>'u1'};
  if(n==='db') return {collection:(p)=>({doc:(d)=>({
     get:async()=>{const v=window.__store[p+'/'+d]; return {exists:!!v, data:()=>v}},
     set:async(v)=>{window.__store[p+'/'+d]=v; persist()},
     delete:async()=>{delete window.__store[p+'/'+d]; persist()} })})};
  return null;}};
"""
results=[]
def check(n,ok,d=''):
    results.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n+(f' [{d}]' if d and not ok else ''),flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':960,'height':540}); ctx.add_init_script(STUB)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((ROOT/'dist/the-last-horizon.html').as_uri()); pg.wait_for_function('window.__game',timeout=120000)
    pg.evaluate("__game.manual=true; __game.newGame()"); pg.wait_for_timeout(1500)
    check('the database stand-in is found', pg.evaluate("__game.saves.cloud===true"))
    pg.evaluate("__game.player.pos=[10,__game.world.collision.groundAt(10,10,400),10]; window.__r=[__game.saveBlocker(), __game.saveTo('1')]")
    pg.wait_for_timeout(4000); print('saveTo ->', pg.evaluate('window.__r'), list(pg.evaluate('Object.keys(window.__store)')))
    check('a manual save is copied to the database', pg.evaluate("!!window.__store['data/users/u1/save_1']"))
    # wipe this browser's own storage, then reload: the copy must come back
    pg.evaluate("localStorage.clear()")
    pg.reload(); pg.wait_for_function('window.__game',timeout=120000); pg.wait_for_timeout(2500)
    check('after wiping browser storage the save is restored from the database', pg.evaluate("(()=>{const d=__game.saves.read('1'); return !!d && !d.damaged})()"))
    check('Continue is offered again', pg.evaluate("!document.getElementById('btn-continue').hidden"))
    check('no page errors', not errs, errs[:2])
    # and with no database at all the game still works
    pg2=b.new_page(); pg2.goto((ROOT/'dist/the-last-horizon.html').as_uri()); pg2.wait_for_function('window.__game',timeout=120000)
    check('without a database the game starts and saves locally', pg2.evaluate("(__game.manual=true, __game.newGame(), __game.saveTo('2'), !!__game.saves.read('2'))"))
print(f"{sum(results)}/{len(results)} cloudsave checks passed")
raise SystemExit(0 if all(results) else 1)
