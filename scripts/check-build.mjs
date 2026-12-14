// Run after `vite build` (npm run build does): fails if the DM's secrets could reach a player's or the TV's device.
//
// 1. DM text lives only in files named assets/dm-*. Vite names a chunk after its module, so the DM-only modules
//    (views/dm.ts, campaigns/<id>/dm.ts) produce dm-<hash>.js. If a refactor pulls DM text into a shared chunk,
//    this catches it.
// 2. Nothing named assets/dm-* or assets/dm.* is in the service worker's up-front download, which every device gets.
import { readFileSync, readdirSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
// Text that only the DM's code contains. Pick lines a rewrite of the adventure is unlikely to touch.
const MARKERS = ['The secret behind the story', 'Goblins in the square'];

const fail = msg => { console.error(`check-build: ${msg}`); process.exitCode = 1; };
const assets = readdirSync(new URL('assets/', dist)).filter(f => /\.(js|css)$/.test(f));

for (const m of MARKERS) {
  const has = assets.filter(f => readFileSync(new URL(`assets/${f}`, dist), 'utf8').includes(m));
  if (!has.length) fail(`no built file contains "${m}": update MARKERS to text that is still in the DM's code`);
  for (const f of has.filter(f => !f.startsWith('dm-'))) fail(`"${m}" is in assets/${f}, which isn't a DM-only (dm-*) file`);
}

const sw = readFileSync(new URL('sw.js', dist), 'utf8');
const precached = [...sw.matchAll(/url:"([^"]+)"/g)].map(m => m[1]);
if (precached.length < 10) fail(`found only ${precached.length} precached files in sw.js: has its format changed?`);
for (const u of precached.filter(u => /(^|\/)assets\/dm[-.]/.test(u))) fail(`${u} is in the up-front download every device gets`);

if (!process.exitCode) console.log(`check-build: DM text only in dm-* files, none of them precached (${precached.length} precached files checked)`);
