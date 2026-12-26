// Produces index.html (dev, ES modules) and dist/the-last-horizon.html (single offline file).
// esbuild is only needed for the dist build.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const root = new URL('..', import.meta.url).pathname;
const markup = readFileSync(root + 'src/ui/markup.html', 'utf8');
const bootJpg = readFileSync(root + 'src/ui/boot.jpg');
const head = (extra, img = 'src/ui/boot.jpg') => `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>The Last Horizon</title>\n${extra}\n</head>\n<body>\n${markup.replaceAll('__BOOT_IMG__', img)}`;

writeFileSync(root + 'index.html', head('<link rel="stylesheet" href="src/ui/styles.css">') + '<script type="module" src="src/main.js"></script>\n</body>\n</html>\n');

let esbuild;
const require = createRequire(import.meta.url);
for (const id of ['esbuild', process.env.ESBUILD_PATH].filter(Boolean)) { try { esbuild = require(id); break; } catch { /* try next */ } }
if (!esbuild) { console.log('index.html written. esbuild not found, so dist/ was not rebuilt.'); process.exit(0); }
const out = esbuild.buildSync({ entryPoints: [root + 'src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020' });
let js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// Pre-rendered voice clips (vo/<key>.mp3, made by tools/make_voice.py) are embedded so the single file stays offline.
let clips = 0;
if (existsSync(root + 'vo')) {
  const map = {};
  for (const f of readdirSync(root + 'vo')) if (/^[0-9a-f]{8}\.(mp3|ogg|wav)$/.test(f)) { const t = { mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav' }[f.split('.')[1]]; map[f.slice(0, 8)] = `data:${t};base64,` + readFileSync(root + 'vo/' + f).toString('base64'); clips++; }
  if (clips) js = `window.__VO=${JSON.stringify(map)};` + js;
}
mkdirSync(root + 'dist', { recursive: true });
writeFileSync(root + 'dist/the-last-horizon.html', head(`<style>\n${readFileSync(root + 'src/ui/styles.css', 'utf8')}</style>`, 'data:image/jpeg;base64,' + bootJpg.toString('base64')) + `<script>${js}</script>\n</body>\n</html>\n`);
console.log(`Built dist/the-last-horizon.html (${(js.length / 1024).toFixed(0)} KB of script, ${clips} voice clips)`);
