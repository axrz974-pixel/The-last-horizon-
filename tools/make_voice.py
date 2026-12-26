#!/usr/bin/env python3
"""Render the game's dialogue to speech with ElevenLabs and drop the clips in vo/.
The next `node tools/build.mjs` embeds every vo/<key>.mp3 into dist/the-last-horizon.html, and the game plays a clip
instead of browser speech for that line.

  export ELEVENLABS_API_KEY=...        # your own key; never commit it
  python3 tools/make_voice.py --max-chars 9000      # free plan = 10,000 characters a month
  python3 tools/make_voice.py --dry-run             # print the plan and the character cost, spend nothing

Lines are rendered in priority order (story scenes, then the main-story characters, then the rest), skipping clips that already exist."""
import argparse, json, os, pathlib, subprocess, sys, urllib.request, urllib.error

ROOT = pathlib.Path(__file__).resolve().parent.parent
ORDER = ['scene', 'daren', 'astrid', 'mira', 'courier', 'wace', 'bjorn', 'oskar', 'garrick', 'wenna', 'hedda']

ap = argparse.ArgumentParser()
ap.add_argument('--max-chars', type=int, default=9000)
ap.add_argument('--model', default='eleven_flash_v2_5')
ap.add_argument('--dry-run', action='store_true')
a = ap.parse_args()

data = json.loads(subprocess.run(['node', str(ROOT / 'tools/export_lines.mjs')], capture_output=True, text=True, check=True).stdout)
voices = json.loads((ROOT / 'tools/voices.json').read_text())
out = ROOT / 'vo'; out.mkdir(exist_ok=True)
rank = lambda l: next((i for i, k in enumerate(ORDER) if l['where'].split('.')[0] == k), len(ORDER))
todo = [l for l in sorted(data['lines'], key=rank) if not (out / f"{l['key']}.mp3").exists()]
plan, used = [], 0
for l in todo:
    if used + len(l['text']) > a.max_chars: continue
    plan.append(l); used += len(l['text'])
print(f"{len(data['lines'])} lines in the game ({data['dynamic']} computed lines cannot be pre-rendered); {len(todo)} without a clip.")
print(f"This run: {len(plan)} lines, {used} characters (limit {a.max_chars}).")
if a.dry_run: sys.exit(0)
key = os.environ.get('ELEVENLABS_API_KEY')
if not key: sys.exit('Set ELEVENLABS_API_KEY first.')
for i, l in enumerate(plan, 1):
    vid = voices.get(l['speaker'], voices['default'])
    body = json.dumps({'text': l['text'], 'model_id': a.model}).encode()
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_64', body, {'xi-api-key': key, 'Content-Type': 'application/json'})
    try:
        (out / f"{l['key']}.mp3").write_bytes(urllib.request.urlopen(req, timeout=60).read())
    except urllib.error.HTTPError as e:
        sys.exit(f"{l['speaker']}: HTTP {e.code} {e.read()[:200]!r} (stopped after {i-1} clips)")
    print(f"[{i}/{len(plan)}] {l['speaker']}: {l['text'][:50]}")
print('Done. Now run: node tools/build.mjs')
