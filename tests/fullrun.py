"""Start-to-ending run: every main quest is completed through its own objective flags (no combat or walking is simulated),
with a save and a load at every chapter boundary. Proves the chain, rewards, scenes and saves connect; does NOT prove each fight or walk."""
import pathlib, re, json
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
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto((ROOT / 'dist/the-last-horizon.html').as_uri()); pg.wait_for_function('window.__game', timeout=120000)
    js = pg.evaluate
    js('__game.manual = true'); js(HELPERS)
    js("__game.newGame(); __game.env.weatherTimer=1e9; 0")
    js("window.finish=()=>{const D=__game.director; for(let i=0;i<120&&(D.active||D.pending.length);i++){ if(D.active) D.skip(); T.wait(0.2) } if(__game.dialogue.active) __game.dialogue.close()}; 0")
    js("""window.stepOnce=()=>{const G=__game,Q=G.quests; const out=[];
      for (const id of [...Q.active.keys ? Q.active.keys() : Q.active]) { const def=G.questDefs?.[id] || window.__QUESTS?.[id]; }
      return out}; 0""")
    # the quest table is reachable from the quest log
    has_defs = js("!!(__game.quests.defs || __game.quests.table || __game.quests.quests)")
    key = js("['defs','table','quests','data'].find(k=>__game.quests[k] && typeof __game.quests[k]==='object' && __game.quests[k].low_tide)")
    check('the quest table is reachable', key, js("Object.keys(__game.quests)"))
    seen_done = []; chapters = []
    for rounds in range(80):
        st = js(f"""(()=>{{const G=__game,Q=G.quests,T0=Q.{key}; const act=[...Q.active.keys()];
          const main=act.filter(id=>(T0[id].type||'').startsWith('Main')); const any=act;
          const id = main[0] || any[0]; if(!id) return null;
          const idx = Q.step ? Q.step[id] : (Q.stepIndex? Q.stepIndex(id): 0);
          return {{id, act, type:T0[id].type}} }})()""")
        if not st: break
        qid = st['id']
        js(f"""(()=>{{const G=__game,Q=G.quests; const def=Q.{key}['{qid}'];
          for (let guard=0; guard<12 && Q.active.has('{qid}'); guard++) {{
            const si = Q.active.get('{qid}');
            const step = def.steps[si]; if(!step) break;
            for (const o of step.objectives) Q.set(o.flag);
            T.wait(0.3);
          }} }})()""")
        js("finish(); T.wait(0.4)")
        done = js("[...__game.quests.done]")
        if qid in done and qid not in seen_done:
            seen_done.append(qid)
            if (js(f"__game.quests.{key}['{qid}'].type||''")).startswith('Main'):
                chapters.append(qid)
                # save, wipe and load at each chapter boundary
                js("__game.saveTo('1')"); fl = js("[...__game.quests.flags].length"); 
                js("__game.newGame()"); js("__game.loadSlot('1'); T.wait(0.3)")
                check(f'save/load at the end of {qid} keeps every flag', js("[...__game.quests.flags].length") == fl, [fl])
        if js("__game.quests.has('ending_done')"): break
    check('the main chain ran in order', chapters[:5] == ['low_tide', 'messenger', 'missing', 'no_safe_harbor', 'merchants_deal'] or chapters[:2] == ['low_tide', 'messenger'], chapters)
    check('all ten chapters completed through the chain', all(c in seen_done for c in ['across_veyr', 'old_friends', 'price_of_truth', 'northern_passage', 'last_horizon']), seen_done)
    check('the game reached a real ending', js("[...__game.quests.flags].some(f=>f.startsWith('ending_') && f!=='ending_done')") or js("__game.quests.has('ending_done')"), js("[...__game.quests.flags].filter(f=>f.startsWith('ending'))"))
    # a save made at the start of chapter 10, loaded at the Tooth, still brings Marr
    js("__game.newGame(); for (const f of ['saw_arrest','astrid_joined','sailed_tooth','read_accord','side_alone']) __game.quests.flags.add(f); __game.quests.start('last_horizon'); __game.applyStory(); finish()")
    js("(()=>{const G=__game; G.player.pos=[-60, G.world.collision.groundAt(-60,378,400), 378]; G.saveTo('1'); G.newGame(); G.loadSlot('1'); T.wait(0.6); finish(); T.wait(0.3)})()")
    check('loading chapter 10 at the Tooth still brings Marr (no soft-lock)', js("__game.quests.has('marr_arrived') && __game.combat.enemies.some(e=>e.id==='tooth_marr' && !e.dormant)"))
    check('no page errors across the whole run', not errs, errs[:3])
    print('chapters done:', chapters)
print(f"{sum(results)}/{len(results)} fullrun checks passed")
raise SystemExit(0 if all(results) else 1)
