"""Voiced dialogue checks: speech-synthesis fallback, bundled clips, settings, scenes, and the build step that embeds clips.
Run: node tools/build.mjs && python3 tests/voice.py"""
import pathlib, re, subprocess, os, shutil
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
HELPERS = re.search(r'HELPERS = r"""(.*?)"""', (ROOT / 'tests/playtest.py').read_text(), re.S).group(1)
results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''), flush=True)

STUB = """(()=>{
  window.spoken=[]; window.cancels=0;
  const voices=[{name:'Test Male Daniel',lang:'en-GB'},{name:'Test Female Susan',lang:'en-GB'},{name:'Test German Anna',lang:'de-DE'}];
  window.SpeechSynthesisUtterance=function(t){this.text=t;};
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>voices,speak:(u)=>window.spoken.push({text:u.text,voice:u.voice&&u.voice.name,pitch:u.pitch,rate:u.rate,volume:u.volume}),cancel:()=>{window.cancels++},addEventListener(){}}});
  __game.voice.refreshVoices(); return voices.length})()"""

def build():
    env = dict(os.environ, ESBUILD_PATH=os.environ.get('ESBUILD_PATH', '/opt/npm-tools/node_modules/esbuild'))
    return subprocess.run(['node', 'tools/build.mjs'], cwd=ROOT, env=env, capture_output=True, text=True).stdout

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto((ROOT / 'dist/the-last-horizon.html').as_uri())
    page.wait_for_function('window.__game', timeout=120000)
    js = lambda code: page.evaluate(code)
    js('__game.manual = true'); js(HELPERS)
    js("__game.newGame(); __game.env.weatherTimer = 1e9; __game.env.hour = 10; __game.env.update(0); __game.npcs.settle(__game.env, __game.quests.holds()); T.wait(0.3)")
    js(f'window.stubVoices = {STUB}; 0')
    js("window.near = (id)=>{const G=__game, n=G.npcs.byId[id]; G.player.pos=[n.pos[0]+1.2, n.pos[1], n.pos[2]]; G.player.vel=[0,0]; T.wait(0.6)}; 0")

    shipped = js("Object.keys(window.__VO||{}).length")
    check('the build carries the recorded ElevenLabs clips from vo/', shipped >= 7, str(shipped))
    js("window.realVO = window.__VO; delete window.__VO; 0")
    key = js("(()=>{const v=__game.voice; return [v.source, v.hasClips]})()")
    check('with no clips the source is the browser voices', key == ['browser', False], str(key))

    # ---- dialogue ----
    js("near('daren'); T.step({interact:true}); T.wait(0.2)")
    sp = js("window.spoken")
    check('opening Daren\'s dialogue speaks his first line', len(sp) >= 1 and sp[0]['text'].startswith('There he is'), str(sp[:1]))
    check('a male speaker gets a male voice, lower than neutral pitch', sp and sp[0]['voice'] == 'Test Male Daniel' and sp[0]['pitch'] < 1.0, str(sp[:1]))
    check('non-English voices are never chosen', js("[...new Set(window.spoken.map(s=>s.voice))].every(v=>!/German/.test(v))"))
    n0 = js("window.spoken.length; ")
    js("window.cancels=0; __game.dialogue.advance(); __game.dialogue.advance(); T.wait(0.1)")
    check('advancing to the next line cancels the old one and speaks the new', js("window.cancels>=1 && window.spoken.length>=2 && window.spoken[window.spoken.length-1].text.length>0"))
    check('Kael\'s own lines are spoken too, with his own profile', js("window.spoken.some(s=>s.text.startsWith('They tried'))"))
    js("window.cancels=0; for (let i=0;i<30 && __game.dialogue.active;i++){ __game.dialogue.advance(); if(__game.dialogue.active?.choices){ __game.dialogue.choose(0); } }")
    check('closing a conversation stops the voice', js("window.cancels>=1 && __game.voice.speaking===false && !__game.dialogue.active"))

    js("window.spoken.length=0; near('mira'); T.step({interact:true}); T.wait(0.2)")
    check('a female speaker gets a female voice', js("window.spoken.length>0 && window.spoken[0].voice==='Test Female Susan'"), str(js("window.spoken")))
    js("for (let i=0;i<40 && __game.dialogue.active;i++){ __game.dialogue.advance(); if(__game.dialogue.active?.choices){ __game.dialogue.choose(0); } }")

    js("__game.ui.show('panel',false); __game.pendingShop=null; if (__game.mode!=='play') __game.mode='play'; T.wait(0.3)")
    # ---- settings ----
    js("__game.settings.voice=false; window.spoken.length=0; near('daren'); T.step({interact:true}); T.wait(0.2)")
    check('(the conversation really opened)', js("!!__game.dialogue.active"))
    check('with Voiced dialogue off nothing is spoken', js("window.spoken.length===0"))
    js("for (let i=0;i<40 && __game.dialogue.active;i++){ __game.dialogue.advance(); if(__game.dialogue.active?.choices){ __game.dialogue.choose(0); } }")
    js("__game.settings.voice=true; __game.settings.voiceVol=0.3; window.spoken.length=0; T.wait(0.5); near('daren'); T.step({interact:true}); T.wait(0.2)")
    check('voice volume scales the utterance', js("window.spoken[0] && Math.abs(window.spoken[0].volume-0.3)<0.001"))
    js("for (let i=0;i<40 && __game.dialogue.active;i++){ __game.dialogue.advance(); if(__game.dialogue.active?.choices){ __game.dialogue.choose(0); } }; __game.settings.voiceVol=0.9")
    js("__game.openPanel('settings')")
    body = page.inner_text('#panel-body')
    check('the settings panel has the toggle, volume and an honest source note', 'Voiced dialogue' in body and 'Voice volume' in body and "Voice source: Your browser's speech voices" in body, body[:300])
    js("__game.ui.show('panel',false); __game.mode='play'")

    # ---- the recorded clips that ship in the build ----
    js("__game.newGame(); __game.env.hour = 10; __game.env.update(0); __game.npcs.settle(__game.env, __game.quests.holds()); T.wait(0.3)")
    js("window.__VO = window.realVO; window.plays=[]; HTMLMediaElement.prototype.play=function(){window.plays.push(1); return Promise.resolve()}; window.spoken.length=0; near('daren'); T.step({interact:true}); T.wait(0.2)")
    check('Daren\'s first line plays his recorded clip, not browser speech', js("window.plays.length===1 && window.spoken.length===0 && __game.voice.source==='clips+browser'"), str(js("[window.plays.length, window.spoken.length]")))
    js("__game.dialogue.advance(); __game.dialogue.advance(); T.wait(0.1)")
    check('Kael\'s recorded reply plays too', js("window.plays.length===2"))
    js("__game.dialogue.advance(); __game.dialogue.advance(); T.wait(0.1)")
    check('a line with no recording falls back to browser speech in the same conversation', js("window.spoken.length>=1"), str(js("[window.plays.length, window.spoken.length]")))
    js("for (let i=0;i<40 && __game.dialogue.active;i++){ __game.dialogue.advance(); if(__game.dialogue.active?.choices){ __game.dialogue.choose(0); } }; __game.ui.show('panel',false); __game.mode='play'; __game.voice.stop()")
    js("window.__VO = window.realVO; window.plays.length=0; window.spoken.length=0; __game.voice.say('Ingrid','A ship from Greyhaven! We see two a year, and one of them is always lost. Welcome to Skall Landing. Mind the gulls; they steal.'); __game.voice.say('Old Hob','You walk loud for a coast boy. Good. Things that sneak get shot.'); __game.voice.say('Bjorn','Sailcloth for the Wren. Good waxed linen. Five silver.'); __game.voice.say('Astrid','That is far enough. One more step and you can explain yourself to the gulls.')")
    check('Ingrid, Hob, Bjorn and Astrid each have a recorded clip', js("window.plays.length===4 && window.spoken.length===0"), str(js("[window.plays.length, window.spoken.length]")))
    js("delete window.__VO; __game.voice.stop()")

    # ---- story scene ----
    js("window.spoken.length=0; for (const f of ['met_daren','got_rope','got_nails','got_sailcloth','delivered','got_salve','toasted']) __game.quests.set(f); T.wait(0.5)")
    js("(()=>{const d=__game.director; window.sceneSpoke=0; for(let i=0;i<4000 && (d.active||d.pending.length||__game.mode==='scene'||i<30); i++){ T.step(); if(window.spoken.length) window.sceneSpoke++; const r=d.run; if(r&&r.beat&&r.beat.lines&&r.shown>=r.text.length) d.advance(); } })()")
    check('a story scene voices its lines', js("window.sceneSpoke>0"), str(js("window.spoken.length")))
    js("window.cancels=0; T.wait(0.2)")
    check('the scene ends back in play and the voice is stopped', js("__game.mode==='play' && !__game.voice.speaking"))

    # ---- clips ----
    wav = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=0.4', '-f', 'wav', '-'], capture_output=True).stdout
    import base64
    uri = 'data:audio/wav;base64,' + base64.b64encode(wav).decode()
    js("window.plays=[]; HTMLMediaElement.prototype.play=function(){window.plays.push(this.src.slice(0,20)); return Promise.resolve()}; 0")
    js("window.spoken.length=0; __game.voice.say('Daren','Hello there.')")
    check('with no clip for a line, browser speech is used', js("window.spoken.length===1 && window.plays.length===0"))
    k = js("(()=>{ const h=(s,t)=>{let x=0x811c9dc5; const q=s+'|'+t; for(let i=0;i<q.length;i++){x^=q.charCodeAt(i); x=Math.imul(x,0x01000193)>>>0;} return x.toString(16).padStart(8,'0')}; return h('Daren','There he is. I was starting to think the gulls had carried you off.') })()")
    check('line keys are stable (same hash the export tool uses)', k == '845a2818', k)
    js(f"window.__VO={{'{k}':'{uri}'}}; window.spoken.length=0; window.plays.length=0; window.said=__game.voice.say('Daren','There he is. I was starting to think the gulls had carried you off.')")
    check('a bundled clip plays instead of browser speech', js("window.said==='clip' && window.plays.length===1 && window.spoken.length===0 && __game.voice.source.startsWith('clips')"))
    js("__game.voice.stop()")
    check('stopping pauses the clip', js("__game.voice.audio===null && __game.voice.speaking===false"))
    js("delete window.__VO")

    # ---- phone behaviour: unlock on first tap, one shared audio element, speech with no listed voices, Settings test ----
    js("window.__VO = window.realVO; window.plays=[]; HTMLMediaElement.prototype.play=function(){window.plays.push(this); return Promise.resolve()}; 0")
    page.mouse.click(300, 300); page.wait_for_timeout(200)
    check('the first tap unlocks audio and speech (silent element played)', js("__game.voice.unlocked===true && window.plays.length>=1"))
    js("window.plays.length=0; __game.voice.say('Daren','There he is. I was starting to think the gulls had carried you off.'); __game.voice.say('Kael','They tried. I negotiated.')")
    check('recorded clips reuse the one unlocked element', js("window.plays.length===2 && window.plays[0]===window.plays[1] && window.plays[0]===__game.voice.el"))
    js("window.speechSynthesis.getVoices=()=>[]; __game.voice.refreshVoices(); window.spoken.length=0; __game.voice.say('Mira','Nothing recorded for this one.')")
    check('with no listed voices the browser default voice still speaks', js("window.spoken.length===1 && __game.voice.source!=='none'"))
    js("delete window.__VO; __game.openPanel('settings')")
    body = page.inner_text('#panel-body')
    check('Settings has a Play a voice test button and a status line', 'Play a voice test' in body and 'browser voices' in body, body[-200:])
    js("window.spoken.length=0; [...document.querySelectorAll('#panel-body button')].find(b=>b.textContent==='Play a voice test').click()")
    page.wait_for_timeout(900)
    body = page.inner_text('#panel-body')
    check('the test button makes the game speak and reports it', js("window.spoken.length===1") and 'Last attempt: speech' in body, body[-200:])
    js("__game.ui.show('panel',false); __game.mode='play'")

    check('no page errors during the run', not errors, '; '.join(errors[:3]))
    browser.close()

# ---- build step embeds clips ----
vo = ROOT / 'vo'; made = not vo.exists(); vo.mkdir(exist_ok=True)
before = len(list(vo.glob('*.mp3')))
wav = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=0.3', '-f', 'mp3', '-'], capture_output=True).stdout
(vo / 'deadbeef.mp3').write_bytes(wav)
msg = build()
check('the build embeds clips found in vo/', f'{before + 1} voice clips' in msg, msg)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(); pg.goto((ROOT / 'dist/the-last-horizon.html').as_uri()); pg.wait_for_function('window.__game', timeout=120000)
    check('the built page carries the clip and reports clips as the voice source', pg.evaluate("'deadbeef' in (window.__VO||{}) && __game.voice.source.startsWith('clips')"))
    b.close()
(vo / 'deadbeef.mp3').unlink()
if made: shutil.rmtree(vo)
check('the build drops the test clip again', f'{before} voice clips' in build())

bad = [n for n, ok in results if not ok]
print(f'\n{len(results)-len(bad)}/{len(results)} passed')
raise SystemExit(1 if bad else 0)
