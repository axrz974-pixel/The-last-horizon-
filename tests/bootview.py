"""Loading-screen zoom/fit controls (0.9.5). Run: python3 tests/bootview.py"""
import pathlib, sys
from playwright.sync_api import sync_playwright
URL=(pathlib.Path(__file__).resolve().parent.parent/'dist/the-last-horizon.html').as_uri()+'?boot=1'
ok=True
def chk(n,c):
    global ok; print(('PASS ' if c else 'FAIL ')+n); ok&=bool(c)
JS="""(()=>{const b=document.getElementById('loading'),r=[];const pe=(t,id,x,y)=>b.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:x,clientY:y,bubbles:true}));
const g=()=>b.__view.get();
r.push(g().mode);
pe('pointerdown',1,100,100);pe('pointerup',1,100,100);pe('pointerdown',1,100,100);r.push(g().mode);pe('pointerup',1,100,100);
pe('pointerdown',1,100,100);pe('pointerup',1,100,100);pe('pointerdown',1,100,100);r.push(g().mode);pe('pointerup',1,100,100);
// pinch
pe('pointerdown',2,200,200);pe('pointerdown',3,300,200);pe('pointermove',3,400,200);r.push(g().sc);pe('pointerup',2,200,200);pe('pointerup',3,400,200);
b.dispatchEvent(new WheelEvent('wheel',{deltaY:100,cancelable:true}));r.push(g().sc);
r.push(b.hidden);return r})()"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_context(viewport={'width':900,'height':500}).new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(URL); pg.wait_for_function('!!window.__game',timeout=90000)
    r=pg.evaluate(JS); print(r)
    chk('starts in Fit',r[0]=='contain'); chk('double-tap -> Fill',r[1]=='cover'); chk('double-tap again -> Stretch',r[2]=='100% 100%')
    chk('pinch out zooms in',r[3]>1.5); chk('wheel out zooms back',r[4]<r[3]); chk('screen still up while touched',r[5] is False)
    pg.screenshot(path='/tmp/bv.png')
    pg.wait_for_function("document.getElementById('loading').hidden",timeout=40000); chk('hides after touch stops',True)
    chk('no page errors',not errs)
sys.exit(0 if ok else 1)
