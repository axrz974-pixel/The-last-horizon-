// Lists every spoken line (dialogue graphs and story scenes) as JSON: [{key, speaker, text, mood, where}].
// Lines whose text is computed at run time (functions) are skipped and counted as "dynamic".
import { DIALOGUES } from '../src/data/dialogues.js';
import { SCENES } from '../src/data/story.js';
import { lineKey } from '../src/systems/voice.js';

const out = [], seen = new Set(); let dynamic = 0;
const add = (where, [speaker, text, mood]) => {
  if (typeof text !== 'string') { dynamic++; return; }
  const key = lineKey(speaker, text);
  if (seen.has(key)) return; seen.add(key);
  out.push({ key, speaker, text, mood: mood || 'neutral', where });
};
for (const [npc, g] of Object.entries(DIALOGUES)) for (const [id, n] of Object.entries(g.nodes)) for (const l of n.lines || []) add(`${npc}.${id}`, l);
for (const [id, s] of Object.entries(SCENES)) for (const b of (s.beats || s)) for (const l of b.lines || []) add(`scene.${id}`, l);
process.stdout.write(JSON.stringify({ lines: out, dynamic }, null, 1));
