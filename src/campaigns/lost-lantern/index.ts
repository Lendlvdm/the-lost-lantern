/**
 * The Lost Lantern: a one-shot for 3 to 5 new heroes at level 3, about 2 hours.
 * Everything here is safe for players to see. DM spoilers are in ./dm.ts (loaded only by the DM view).
 */
import { sceneSvg, mapSvg, towerSvg, shardSvg, faces, floors } from './art';
import type { Campaign, MonsterDef } from '../types';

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

/* ---------- monsters (SRD 5.1 stat blocks, plus the artifact's Pale Whisper) ---------- */
const MONSTERS: Record<string, MonsterDef> = {
  goblin: { name: 'Goblin', ac: 15, hp: 7, init: 2, block: '<h4>Goblin</h4><i>Small humanoid, neutral evil</i><hr><p><b>Armour Class</b> 15 · <b>Hit Points</b> 7 · <b>Speed</b> 30 ft.</p><hr><p>STR 8 · DEX 14 · CON 10 · INT 10 · WIS 8 · CHA 8</p><hr><p><b>Nimble Escape.</b> Disengage or Hide as a bonus action.</p><p><b>Scimitar.</b> +4 to hit, 5 (1d6+2) slashing.</p><p><b>Shortbow.</b> +4 to hit, range 80/320 ft, 5 (1d6+2) piercing.</p><p><i>Scared, not evil. They beg for mercy once half are down.</i></p>' },
  wolf: { name: 'Wolf', ac: 13, hp: 11, init: 2, block: '<h4>Silver-eyed wolf</h4><i>Medium beast</i><hr><p><b>Armour Class</b> 13 · <b>Hit Points</b> 11 · <b>Speed</b> 40 ft.</p><hr><p>STR 12 · DEX 15 · CON 12 · INT 3 · WIS 12 · CHA 6</p><hr><p><b>Keen Hearing and Smell.</b> Advantage on Perception checks that rely on hearing or smell.</p><p><b>Pack Tactics.</b> Advantage on attacks when another wolf is next to the target.</p><p><b>Bite.</b> +4 to hit, 7 (2d4+2) piercing. DC 11 Strength save or knocked prone.</p>' },
  armour: { name: 'Animated armour', ac: 18, hp: 33, init: 0, block: '<h4>Animated armour</h4><i>Medium construct</i><hr><p><b>Armour Class</b> 18 · <b>Hit Points</b> 33 · <b>Speed</b> 25 ft.</p><hr><p>STR 14 · DEX 11 · CON 13 · INT 1 · WIS 3 · CHA 1</p><hr><p><b>Immune</b> poison, psychic; blinded, charmed, deafened, frightened, paralysed, petrified, poisoned.</p><p><b>False Appearance.</b> Looks like an ordinary suit of armour while still.</p><p><b>Multiattack.</b> Two Slam attacks. <b>Slam.</b> +4 to hit, 5 (1d6+2) bludgeoning.</p><p><i>AC 18: remind spellcasters that saving-throw spells ignore armour.</i></p>' },
  whisper: { name: 'The Pale Whisper', ac: 13, hp: 50, init: 3, scale: { 3: 35, 4: 50, 5: 65 }, block: '<h4>The Pale Whisper</h4><i>Large undead, neutral evil</i><hr><p><b>Armour Class</b> 13 · <b>Hit Points</b> 50 (35 for 3 players, 65 for 5)</p><p><b>Speed</b> fly 30 ft. (hover)</p><hr><p>STR 10 · DEX 16 · CON 14 · INT 14 · WIS 12 · CHA 16</p><hr><p><b>Resists</b> cold, necrotic (lost when the Hymn is sung) · <b>Vulnerable</b> radiant · <b>Immune</b> charmed, frightened, poisoned</p><hr><p><b>Multiattack.</b> Two Cold Touch attacks.</p><p><b>Cold Touch.</b> +5 to hit, reach 10 ft. Hit: 6 (1d8+2) cold.</p><p><b>Wave of Forgetting (recharge 5-6).</b> 15-ft cone, DC 13 Wisdom save, 9 (2d8) psychic, half on a success.</p>' },
  morwen: { name: 'Morwen Vell', ac: 13, hp: 33, init: 2, block: '<h4>Morwen Vell (cult fanatic)</h4><i>Medium humanoid</i><hr><p><b>Armour Class</b> 13 · <b>Hit Points</b> 33 · <b>Speed</b> 30 ft.</p><hr><p>STR 11 · DEX 14 · CON 12 · INT 10 · WIS 13 · CHA 14</p><hr><p><b>Dark Devotion.</b> Advantage on saves against being charmed or frightened.</p><p><b>Spellcasting</b> (Wisdom, save DC 11, +3 to hit): <i>light, sacred flame, thaumaturgy; command, inflict wounds, shield of faith; hold person, spiritual weapon.</i></p><p><b>Multiattack.</b> Two dagger attacks. <b>Dagger.</b> +4 to hit, 4 (1d4+2) piercing.</p><p><i>At 0 hit points she falls unconscious, not dead.</i></p>' }
};

export const lostLantern: Campaign = {
  id: 'lost-lantern',
  title: 'The Lost Lantern',
  world: 'Thornwick and the Mistwood',
  tagline: 'For three hundred years, the Hearthlantern has kept the Grey Mist out of Thornwick. Tonight it was stolen. You are going to bring it home.',
  blurb: 'A one-shot for 3 to 5 new heroes at level 3. About 2 hours.',
  players: '3 to 5', length: 'About 2 hours', level: 3,
  acts: ACTS as Campaign['acts'],
  labels: LABELS,
  sceneSvg, mapSvg, towerSvg, shardSvg, faces, floors,
  decorateScene, decorateMap,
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
  monsters: MONSTERS,
  /** One-tap encounters, sized by the DM guide's rules. */
  encounters: [
    { act: 1, name: 'Goblins in the square', make: n => [{ key: 'goblin', count: Math.max(1, n - 1) }] },
    { act: 2, name: 'The silver-eyed wolves', make: n => [{ key: 'wolf', count: Math.max(2, n - 1) }] },
    { act: 3, name: 'Animated armour at the door', make: () => [{ key: 'armour', count: 1 }] },
    { act: 4, name: 'The Pale Whisper', make: n => [{ key: 'whisper', count: 1 }, { key: 'wolf', count: Math.max(1, Math.floor(n / 2)) }] },
    { act: 4, name: 'Morwen (if the talk fails)', make: () => [{ key: 'morwen', count: 1 }] }
  ],
  /** The "Rolls in this act" tables, as one-tap roll requests. Keys tell player sheets which bonus to add. */
  rolls: [
    { act: 1, label: 'Archery game', key: 'ability:1', dc: 13 },
    { act: 1, label: 'Arm-wrestling', key: 'skill:Athletics', dc: 14 },
    { act: 1, label: 'Charm the crowd', key: 'skill:Performance', dc: 12 },
    { act: 1, label: 'Initiative', key: 'init', dc: 0 },
    { act: 2, label: 'Wandering from the light (Wisdom save)', key: 'save:4', dc: 10 },
    { act: 2, label: 'Sneak past the wolves', key: 'skill:Stealth', dc: 12 },
    { act: 2, label: 'Distract the wolves', key: 'skill:Animal Handling', dc: 13 },
    { act: 2, label: 'Initiative', key: 'init', dc: 0 },
    { act: 3, label: 'Climb the tower wall', key: 'skill:Athletics', dc: 13 },
    { act: 3, label: 'Win over Cinder', key: 'skill:Animal Handling', dc: 12 },
    { act: 3, label: 'Initiative', key: 'init', dc: 0 },
    { act: 4, label: 'Convince Morwen', key: 'best:Persuasion,Insight,Deception,Performance', dc: 13 },
    { act: 4, label: 'Sing the Hymn', key: 'best:Performance,Religion', dc: 13 },
    { act: 4, label: 'Wave of Forgetting (Wisdom save)', key: 'save:4', dc: 13 },
    { act: 4, label: 'Initiative', key: 'init', dc: 0 }
  ],
  dmGuide: () => import('./dm')
};
