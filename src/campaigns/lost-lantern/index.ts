/**
 * The Lost Lantern: a one-shot for 3 to 5 new heroes at level 3, about 2 hours.
 * Everything here is safe for players to see. DM spoilers are in ./dm.ts (loaded only by the DM view).
 */
import { sceneSvg, mapSvg, towerSvg, shardSvg, faces, floors } from './art';
import type { ArtAsset, Campaign } from '../types';
import { art } from './art-pack';

const ACTS = [
  null,
  { n: 'Act I: The light goes out', short: 'Act I', p: 0, d: 'The Lantern Festival in Thornwick. Music, games, roasted chestnuts and a great golden lantern in the square. Then the lights go out.' },
  { n: 'Act II: The Mistwood', short: 'Act II', p: .52, d: 'Grey fog, black trees and something breathing. Keep close to the Ember Shard and listen for small voices in the dark.' },
  { n: 'Act III: The crooked tower', short: 'Act III', p: .93, d: 'Past the black pools of the Hollow Fen, a stone tower leans into the fog. One window at the top glows gold.' },
  { n: 'Act IV: The top of the tower', short: 'Act IV', p: 1, d: 'The Hearthlantern is here, its flame no bigger than a candle. And someone is waiting beside it.' },
  { n: 'Dawn', short: 'Dawn', p: 1, d: 'The mist pulls back from the forest. Whatever happened in the tower, the story of this night will be told in Thornwick for years.' }
];

const LABELS = [
  { t: 'Thornwick', x: 50, y: 94, a: 1 },
  { t: 'The Mistwood', x: 25, y: 52, a: 2 },
  { t: 'Silver-eyes hollow', x: 70, y: 45, a: 2 },
  { t: 'The Hollow Fen', x: 28, y: 12, a: 3 },
  { t: 'The crooked tower', x: 61, y: 9, a: 3 }
];

/* ---------- art, generated exactly as the artifact does (same seeds, same shapes) ---------- */
function rng(seed: number) { return () => (seed = seed * 16807 % 2147483647) / 2147483647; }

function decorateScene(root: ParentNode) {
  const rnd = rng(7);
  const q = (s: string) => root.querySelector(s)!;
  q('#stars').innerHTML = Array.from({ length: 70 }, () => `<circle cx="${(rnd() * 1200).toFixed(0)}" cy="${(rnd() * 260).toFixed(0)}" r="${(rnd() * 1.6 + .4).toFixed(1)}" opacity="${(rnd() * .6 + .3).toFixed(2)}"/>`).join('');
  q('#farTrees').innerHTML = Array.from({ length: 46 }, (_, i) => { const x = i * 27 + rnd() * 14, h = 50 + rnd() * 60, b = 330 + rnd() * 30; return `<path d="M${x - 16} ${b} L${x} ${b - h} L${x + 16} ${b}Z"/>`; }).join('');
  const cot = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-40" y="-40" width="80" height="54" fill="#2b3a33"/><path d="M-50 -38 L0 -80 L50 -38Z" fill="#5a4426"/><path d="M-50 -38 L0 -80 L0 -38Z" fill="#6e542f"/><rect x="-26" y="-26" width="16" height="16" fill="#ffd76a"/><rect x="10" y="-26" width="16" height="16" fill="#ffd76a"/><rect x="-6" y="-10" width="14" height="24" fill="#1b1607"/></g>`;
  q('#cots').innerHTML = cot(330, 470, 1.1) + cot(460, 460, .8) + cot(760, 462, .85) + cot(900, 478, 1.15) + cot(160, 486, .9) + cot(1060, 490, .9);
}

function decorateMap(root: ParentNode) {
  let rnd = rng(11);
  const q = (s: string) => root.querySelector(s)!;
  const tree = (x: number, y: number, s: number) => `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${s.toFixed(2)})"><ellipse cx="4" cy="16" rx="16" ry="5" fill="#0c1a16" opacity=".5"/><path d="M-14 14 L0 -26 L14 14Z" fill="#285c47"/><path d="M-14 14 L0 -26 L0 14Z" fill="#33735a"/></g>`;
  let t = '';
  for (let i = 0; i < 230; i++) {
    const x = rnd() * 1000, y = 190 + rnd() * 330;
    const dx = x - 490, onRoad = Math.abs(dx - (y < 300 ? 60 : y < 420 ? 20 : -60)) < 55;
    if (!onRoad && !(x > 700 && x < 860)) t += tree(x, y, .8 + rnd() * .7);
  }
  q('#trees').innerHTML = t;
  let f = '';
  for (let i = 0; i < 14; i++) f += `<ellipse cx="${(250 + rnd() * 500).toFixed(0)}" cy="${(40 + rnd() * 140).toFixed(0)}" rx="${(30 + rnd() * 40).toFixed(0)}" ry="${(8 + rnd() * 10).toFixed(0)}" fill="#1f4a46"/>`;
  for (let i = 0; i < 60; i++) { const x = 220 + rnd() * 560, y = 40 + rnd() * 150; f += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l${(rnd() * 6 - 3).toFixed(1)} -14" stroke="#6f8a52" stroke-width="2"/>`; }
  q('#fen').innerHTML = `<rect x="0" y="0" width="1000" height="200" fill="#1a3833"/>` + f;
  let tw = '';
  ([[470, 600, 1], [530, 610, 1.1], [500, 640, .9], [440, 630, .8], [560, 640, .8]] as const).forEach(([x, y, s]) => tw += `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-16" y="-14" width="32" height="20" fill="#3c4a43"/><path d="M-20 -12 L0 -30 L20 -12Z" fill="#7a5a32"/><rect x="-5" y="-8" width="8" height="8" fill="#ffd76a"/></g>`);
  q('#town').innerHTML = `<circle class="townGlow" cx="500" cy="615" r="90" fill="url(#glowM)" opacity=".25"/>` + tw;
  rnd = rng(23);
  const patch = (cx: number, cy: number, w: number, h: number, n: number, clear: number) => { let s = ''; for (let i = 0; i < n; i++) s += `<ellipse cx="${(cx + (rnd() - .5) * w).toFixed(0)}" cy="${(cy + (rnd() - .5) * h).toFixed(0)}" rx="${(120 + rnd() * 120).toFixed(0)}" ry="${(70 + rnd() * 60).toFixed(0)}" fill="url(#mistM)"/>`; return `<g class="mz" data-c="${clear}">${s}</g>`; };
  q('#cloud').innerHTML = patch(500, 380, 1000, 300, 26, 2) + patch(500, 110, 1000, 200, 20, 3) + patch(500, 360, 1100, 700, 12, 5);
}

/* ---------- the painted map (art packs), built round the same road, token and compass ---------- */
const part = (re: RegExp) => mapSvg.match(re)?.[0] ?? '';
const ROAD = part(/<path id="road"[^>]*\/>\s*<path id="trail"[^>]*\/>/);
const TOKEN = part(/<g id="tok">[\s\S]*?<\/g>/);
const COMPASS = part(/<g transform="translate\(905 615\)"[\s\S]*?<\/g>/);
const NORTH = (y: number) => `<text x="905" y="${y}" text-anchor="middle" fill="#ffc94a" font-family="IM Fell English, serif" font-size="24">N</text>`;
const mapArt = ['map.base', 'map.fog.forest', 'map.fog.fen', 'map.fog.veil', 'map.town', 'map.tower'].every(s => art[s]);

function artMapSvg() {
  const A = art as Record<string, ArtAsset>;
  const placed = (slot: string, extra = '') => {
    const a = A[slot]; const an = a.anchor!;
    const w = an.w, h = w * a.h / a.w;
    const x = an.origin === 'top-left' ? an.x : an.x - w / 2, y = an.origin === 'bottom-center' ? an.y - h : an.origin === 'center' ? an.y - h / 2 : an.y;
    return `<image ${extra || `href="${a.src}"`} x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  };
  // Each fog is drawn a little oversized so its slow drift never shows an edge. data-c is the act that clears it.
  const fog = (slot: string, clears: number) => {
    const a = A[slot]; const an = a.anim as { durationMs?: number; distance?: number; direction?: string } | undefined;
    const style = an ? ` style="--dur:${an.durationMs}ms;--dx:${(an.direction === 'right' ? 1 : -1) * (an.distance ?? 0)}px"` : '';
    return `<g class="mz" data-c="${clears}"><image class="fogimg" href="${a.src}" x="-24" y="-17" width="1048" height="734" preserveAspectRatio="none"${style}/></g>`;
  };
  const tok = A['map.token'] ? `<g id="tok"><image href="${A['map.token'].src}" x="-15" y="-15" width="30" height="30"/></g>` : TOKEN;
  const compass = A['map.compass'] ? `<image href="${A['map.compass'].src}" x="845" y="545" width="120" height="140" opacity=".9"/>${NORTH(538)}` : COMPASS + NORTH(560);
  return `<svg viewBox="0 0 1000 700" aria-label="Map from Thornwick through the Mistwood to the Hollow Fen">
    <image href="${A['map.base'].src}" width="1000" height="700" preserveAspectRatio="none"/>
    <circle class="townGlow" cx="500" cy="615" r="90" fill="url(#glowM)" opacity=".25"/>
    ${placed('map.town')}
    ${placed('map.tower', `data-href="${A['map.tower'].src}" data-at="3"`)}
    ${ROAD}
    ${fog('map.fog.forest', 2)}${fog('map.fog.fen', 3)}${fog('map.fog.veil', 5)}
    <circle id="tokGlow" r="46" fill="url(#glowM)"/>
    ${tok}
    ${compass}
  </svg>`;
}

export const lostLantern: Campaign = {
  id: 'lost-lantern',
  title: 'The Lost Lantern',
  world: 'Thornwick and the Mistwood',
  tagline: 'For three hundred years, the Hearthlantern has kept the Grey Mist out of Thornwick. Tonight it was stolen. You are going to bring it home.',
  blurb: 'A one-shot for 3 to 5 new heroes at level 3. About 2 hours.',
  players: '3 to 5', length: 'About 2 hours', level: 3,
  acts: ACTS as Campaign['acts'],
  labels: LABELS,
  sceneSvg, towerSvg, shardSvg, faces, floors,
  mapSvg: mapArt ? artMapSvg() : mapSvg,
  decorateScene,
  decorateMap: mapArt ? () => {} : decorateMap,
  art,
  heroes: ['Maren Holt', 'Grug Ashfoot', 'Tess Quickfingers', 'Faelin Ashwood', 'Brother Odo', 'Seraphine Vale', 'Pemberton Fizzlewick', 'Ember', 'Wren Blackthorn', 'Lark Merriweather', 'Moss', 'Sister Juniper'],
  items: [
    { id: 'shard', kind: 'Wondrous item', name: 'Ember Shard', text: 'A chip of the Hearthlantern\'s glass. It glows like a torch, and the Grey Mist can\'t hurt or confuse anyone within 10 feet of it. Don\'t drop it.' },
    { id: 'hymn', kind: 'Song', name: 'The Keeper\'s Hymn', text: 'Little flame, remember the hands that tended you.<br>Burn, and we will keep you.<br>Burn, and you will keep us.', note: 'Bram says: "Sing it beside the lantern if ever its flame grows weak."' }
  ],
  handouts: [
    { id: 'diary', name: 'Morwen\'s diary', act: 3, text: '"I set two places at supper again. Silly."<br>…<br>"The Whisper says if I take the lantern, they\'ll finally need me."<br>…<br>"The Whisper wants the flame to die completely. But Bram tended it for forty years. I\'m not sure anymore."' }
  ],
  endings: [
    { id: 'helped', name: 'Morwen helped', text: 'The Whisper falls, the lantern blazes, and the Mist rolls back across the whole forest. Morwen carries the lantern home herself. Bram waits at the village edge, and the festival starts again in the heroes\' honour.' },
    { id: 'fought', name: 'Morwen fought them', text: 'The Whisper is destroyed and the lantern returned. Morwen wakes ashamed and slips into the fen before anyone can stop her. The village celebrates, but Bram watches the forest for a long time.' },
    { id: 'fell', name: 'The heroes fell', text: 'The Whisper is freed and the Mist swallows Thornwick. The villagers flee south. A sad ending, and a great start for a sequel.' }
  ],
  rewards: '25 gold pieces each from the village, and a tiny Ember Shard keepsake that glows like a candle.',
  /** Default visibility before the DM overrides anything: same rules as the artifact. */
  defaultReveal(key, act) {
    const [kind, id] = key.split(':');
    if (kind === 'face') return act >= (faces.find(f => f.id === id)?.at ?? 9);
    if (kind === 'item') return act >= 2;           // Bram hands them over at the end of Act I
    if (kind === 'handout') return false;            // the DM shows these when the heroes find them
    if (kind === 'tower') return act >= 3;
    return false;
  },
  dmGuide: () => import('./dm')
};
