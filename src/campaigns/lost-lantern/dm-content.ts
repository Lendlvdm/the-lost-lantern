/**
 * What the DM reveals as the story goes: the faces, the tower's floors, the map's place names, the items, the
 * handouts and the endings, with their text. DM-only: only the DM's screen (through ./dm.ts) and the solo handbook import it, and its chunk
 * is named dm-content so the service worker keeps it off players' phones. The DM's device sends each piece in the
 * game state once it is revealed (see shownFor in src/sync/state.ts).
 */
import type { Face, Floor, MapLabel, Secrets } from '../types';
import { revealArt } from './art-pack-reveal';

const faces: Face[] = [
  {id: "bram", at: 1, name: "Old Bram", text: "Thornwick's lantern-keeper for forty years. Gentle, slow to speak, and hiding something that makes him sad.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><circle cx="100" cy="70" r="34" fill="#e2b58f"/><path d="M68 78 q32 70 64 0 q-8 18 -32 20 q-24 -2 -32 -20z" fill="#eceae2"/><circle cx="88" cy="66" r="4" fill="#2a2112"/><circle cx="112" cy="66" r="4" fill="#2a2112"/><path d="M72 48 q28 -26 56 0" fill="#b9b6ac"/><circle cx="160" cy="108" r="24" fill="url(#glowM)"/><rect x="150" y="96" width="20" height="24" rx="3" fill="#c9973a"/></svg>`},
  {id: "snik", at: 1, name: "Snik", text: "A young goblin who stole a pie and got caught. Snik talks about Snik a lot. Snik saw something.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><path d="M60 62 L22 40 L66 82Z M140 62 L178 40 L134 82Z" fill="#7fa04a"/><circle cx="100" cy="80" r="40" fill="#8fb456"/><circle cx="86" cy="74" r="8" fill="#fff6c8"/><circle cx="114" cy="74" r="8" fill="#fff6c8"/><circle cx="87" cy="75" r="4" fill="#1b1607"/><circle cx="113" cy="75" r="4" fill="#1b1607"/><path d="M84 100 q16 10 32 0" stroke="#1b1607" stroke-width="3" fill="none"/><path d="M96 102 v6 M106 102 v6" stroke="#fff" stroke-width="3"/></svg>`},
  {id: "pip", at: 2, name: "Pip", text: "A talking fox with one white ear. Wants news first, cheese second. Knows the forest paths.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><path d="M62 70 L66 22 L92 56Z" fill="#d9661f"/><path d="M138 70 L134 22 L108 56Z" fill="#f4efe4"/><path d="M58 64 Q100 40 142 64 L100 128Z" fill="#e2762a"/><path d="M76 92 L100 128 L124 92 Q100 104 76 92Z" fill="#f4efe4"/><circle cx="100" cy="126" r="6" fill="#1b1607"/><circle cx="84" cy="76" r="5" fill="#1b1607"/><circle cx="116" cy="76" r="5" fill="#1b1607"/></svg>`},
  {id: "cinder", at: 3, name: "Cinder", text: "A black raven that always seems to be watching. It looks hungry, and a little lonely.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><path d="M60 112 Q70 50 116 52 Q150 56 146 98 Q120 124 60 112Z" fill="#241f30"/><circle cx="128" cy="58" r="24" fill="#2c2438"/><path d="M150 56 L180 64 L150 70Z" fill="#4a4458"/><circle cx="134" cy="54" r="5" fill="#ffc94a"/><path d="M70 104 L36 128 L84 112Z" fill="#1a1624"/></svg>`},
  {id: "morwen", at: 4, name: "Morwen Vell", text: "The woman in the black feather cloak. Bram's apprentice, once. She took the lantern. Nobody knows why.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><path d="M50 150 Q60 70 100 64 Q140 70 150 150Z" fill="#1c1826"/><path d="M50 150 L40 120 L60 128 L54 104 L74 112 Z M150 150 L160 120 L140 128 L146 104 L126 112Z" fill="#2c2438"/><circle cx="100" cy="56" r="26" fill="#d9b49a"/><path d="M72 56 Q74 20 100 24 Q126 20 128 56 Q118 36 100 38 Q82 36 72 56Z" fill="#3a2a22"/><circle cx="91" cy="58" r="3" fill="#1b1607"/><circle cx="109" cy="58" r="3" fill="#1b1607"/></svg>`},
];
// Silver-eyes hollow names the wolves of Act II before the party meets them; the others are in the act titles.
const labels: MapLabel[] = [
  { id: 'thornwick', t: 'Thornwick', x: 50, y: 94, a: 1 },
  { id: 'mistwood', t: 'The Mistwood', x: 25, y: 52, a: 2 },
  { id: 'hollow', t: 'Silver-eyes hollow', x: 70, y: 45, a: 2 },
  { id: 'fen', t: 'The Hollow Fen', x: 28, y: 12, a: 3 },
  { id: 'tower', t: 'The crooked tower', x: 61, y: 9, a: 3 }
];
const floors: Floor[] = [{"n": 4, "t": "The top room", "d": "A golden light glows behind the door."}, {"n": 3, "t": "The winding stairs", "d": "Something with feathers keeps watch here."}, {"n": 2, "t": "The living rooms", "d": "A kitchen, hanging herbs and books. Someone lives here alone."}, {"n": 1, "t": "The front door", "d": "Something made of metal stands guard. The old walls have good handholds, though."}];

/** Items that wait for the DM's button whatever the act: Bram's message (it counts in the talk only once shown), and the drawing and badge in Morwen's rooms. */
const SHOWN_BY_DM = ['message', 'drawing', 'badge'];

export const secrets: Secrets = {
  faces, floors, labels, revealArt,
  items: [
    { id: 'shard', kind: 'Wondrous item', name: 'Ember Shard', text: 'A chip of the Hearthlantern\'s glass. It glows like a torch, and the Grey Mist can\'t hurt or confuse anyone within 10 feet of it. Don\'t drop it.' },
    { id: 'hymn', kind: 'Song', name: 'The Keeper\'s Hymn', text: 'Little flame, remember the hands that tended you.<br>Burn, and we will keep you.<br>Burn, and you will keep us.', note: 'Bram says: "Sing it beside the lantern if ever its flame grows weak."' },
    { id: 'message', kind: 'Message', name: 'Bram\'s message', text: '"If she\'ll listen, tell her the door\'s still open."' },
    // Found in Morwen's rooms (DM-3.2): the DM shows them when the heroes pick them up.
    { id: 'drawing', kind: 'Drawing', name: 'A child\'s drawing', text: 'Crayon on old paper, pinned above the table: a girl and an old man beside a great golden lantern, both smiling. In the corner, in careful letters: <i>Me and Bram</i>.' },
    { id: 'badge', kind: 'Keepsake', name: 'An apprentice badge', text: 'A small brass badge on a nail, polished thin: a lantern, and the words <i>Keeper\'s apprentice</i>. Someone has kept it bright for twenty years.', note: 'Holding it out to Morwen might mean something to her.' }
  ],
  handouts: [
    { id: 'diary', name: 'Morwen\'s diary', act: 3, text: '"I set two places at supper again. Silly."<br>…<br>"The Whisper says if I take the lantern, they\'ll finally need me."<br>…<br>"The Whisper wants the flame to die completely. But Bram tended it for forty years. I\'m not sure anymore."' }
  ],
  endings: [
    { id: 'helped', name: 'Morwen helped', text: 'The Whisper falls, the lantern blazes, and the Mist rolls back across the whole forest. Morwen carries the lantern home herself. Bram waits at the village edge, and the festival starts again in the heroes\' honour.' },
    { id: 'fought', name: 'Morwen fought them', text: 'The Whisper is destroyed and the lantern returned. Morwen wakes ashamed and slips into the fen before anyone can stop her. The village celebrates, but Bram watches the forest for a long time.' },
    { id: 'fell', name: 'The heroes fell', text: 'Don\'t kill them: the Mist takes them instead. They wake at the edge of the Mistwood with Pip licking their faces. The villagers got out, south, with the goblins, but the light has gone out. "So," says Pip. "What do we do now?" A sad ending, and a great start for a sequel.' }
  ],
  /** Default visibility before the DM overrides anything: the artifact's rules, with the tower at Act II (B-12). */
  defaultReveal(key: string, act: number) {
    const [kind, id] = key.split(':');
    if (kind === 'face') return act >= (faces.find(f => f.id === id)?.at ?? 9);
    if (kind === 'item' && SHOWN_BY_DM.includes(id)) return false;   // Bram's message once it is given; what is found in her rooms
    if (kind === 'item') return act >= 2;           // Bram hands them over at the end of Act I
    if (kind === 'handout') return false;            // the DM shows these when the heroes find them
    if (kind === 'floor') return act >= 2;           // the brief (B-12): the tower from Act II, every floor at once
    if (kind === 'label') return act >= (labels.find(l => l.id === id)?.a ?? 9);
    return false;
  }
};
