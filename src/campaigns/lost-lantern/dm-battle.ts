/**
 * The battle map's scenes and the monsters' areas for The Lost Lantern. DM-only (imported by ./dm.ts alone, so it is in
 * a dm-* chunk the phones and the TV never download): the names say who is fought where, and the tower's rooms are
 * the tower's secrets. The DM's device sends the table only the scene's picture, its grid and the visible tokens.
 */
import type { BattleScene } from '../types';
import type { TplDef } from '../../world/templates';
// Painted scenes (made to the layouts below). ?no-inline: each picture's address stays out of every other file, so a
// phone can't fetch one by name before the DM puts its scene on the table.
import festival from './art/battle.festival.webp?no-inline';
import clearing from './art/battle.clearing.webp?no-inline';
import door from './art/battle.door.webp?no-inline';
import lantern from './art/battle.lantern.webp?no-inline';

const lbl = (x: number, y: number, t: string) => `<text x="${x}" y="${y}" class="bmlbl">${t}</text>`;
/** The drawn fallbacks (made on smaller grids, stretched below); the painted pictures replace them. */
export const scenes: Record<string, BattleScene> = {
  festival: { n: 'Festival square (goblins)', act: 1, w: 16, h: 12, img: festival, art: `<rect width="80" height="60" fill="#3a3a2c"/>
    ${[[8, 8], [57, 8], [8, 44], [57, 44]].map(([x, y]) => `<rect x="${x}" y="${y}" width="15" height="7" rx="1" fill="#6b4a2a" stroke="#2a1c10" stroke-width=".4"/>${lbl(x + 7.5, y + 4.5, 'stall')}`).join('')}
    <rect x="0" y="24" width="5" height="12" fill="#1c1c16"/><rect x="75" y="24" width="5" height="12" fill="#1c1c16"/>${lbl(2.5, 22.5, 'alley')}${lbl(77.5, 22.5, 'alley')}
    <circle cx="40" cy="30" r="6" fill="#f2c14e" opacity=".18"/><circle cx="40" cy="30" r="2.5" fill="#c9a24a" stroke="#5a4515" stroke-width=".4"/>${lbl(40, 36, 'lantern pillar')}`,
    foe: [[57.5, 37.5], [2.5, 57.5], [117.5, 57.5], [7.5, 62.5], [112.5, 52.5], [52.5, 32.5], [62.5, 32.5], [47.5, 32.5], [67.5, 32.5]], hero: [[52.5, 97.5], [57.5, 97.5], [62.5, 97.5], [52.5, 102.5], [57.5, 102.5], [62.5, 102.5]] },
  clearing: { n: 'Mistwood clearing (wolves)', act: 2, w: 14, h: 14, img: clearing, art: `<rect width="70" height="70" fill="#1f3326"/>
    ${Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return `<circle cx="${(35 + 31 * Math.cos(a)).toFixed(1)}" cy="${(35 + 31 * Math.sin(a)).toFixed(1)}" r="4" fill="#12241a" stroke="#0a160f" stroke-width=".5"/>`; }).join('')}
    <circle cx="35" cy="35" r="10" fill="#f2c14e" opacity=".12" stroke="#f2c14e" stroke-dasharray="1 1" stroke-width=".3"/>${lbl(35, 23.5, 'Shard light, 10 ft')}
    <rect x="14" y="48" width="20" height="3" rx="1.5" fill="#5a3d22" transform="rotate(-15 24 49.5)"/>${lbl(24, 55.5, 'fallen log (difficult)')}`,
    foe: [[62.5, 17.5], [97.5, 52.5], [22.5, 47.5], [67.5, 97.5], [87.5, 27.5]], hero: [[52.5, 52.5], [62.5, 52.5], [52.5, 62.5], [67.5, 62.5], [57.5, 67.5], [67.5, 52.5]] },
  door: { n: 'Tower door (armour)', act: 3, w: 10, h: 10, img: door, art: `<rect width="50" height="50" fill="#33382c"/>
    <rect width="50" height="12" fill="#55524a"/><path d="M0 3h50M0 6h50M0 9h50" stroke="#45423b" stroke-width=".3"/>
    <rect x="20" y="7" width="10" height="5" fill="#4a2f18" stroke="#24160a" stroke-width=".4"/>${lbl(25, 10.5, 'door')}
    <rect x="18" y="12" width="14" height="3" fill="#6a665c"/><rect x="19.5" y="15" width="11" height="3" fill="#77736a"/>${lbl(25, 21, 'steps')}
    ${lbl(8, 4.5, 'climbable wall')}<rect y="40" width="50" height="10" fill="#26413d"/>${lbl(25, 46, 'marsh edge')}`,
    foe: [[57.5, 47.5], [47.5, 52.5], [67.5, 52.5]], hero: [42.5, 47.5, 52.5, 57.5, 62.5, 67.5].map(x => [x, 72.5]) },
  lantern: { n: 'Lantern room (the Whisper)', act: 4, w: 12, h: 12, img: lantern, art: `<rect width="60" height="60" fill="#0e1513"/>
    <circle cx="30" cy="30" r="29" fill="#2b2e2a" stroke="#4d4a40" stroke-width=".8"/>
    <circle cx="30" cy="30" r="7" fill="#f2c14e" opacity=".15"/><circle cx="30" cy="30" r="2.5" fill="#e0b24a"/>${lbl(30, 36, 'the Hearthlantern')}
    ${[[30, 1.5, 0], [8.5, 9.5, -45], [51.5, 9.5, 45], [1.5, 30, 90]].map(([x, y, r]) => `<rect x="${x - 3}" y="${y - 1}" width="6" height="2" fill="#7fa3b4" transform="rotate(${r} ${x} ${y})"/>`).join('')}
    ${lbl(30, 5.5, 'window')}<rect x="57.5" y="26" width="2.5" height="8" fill="#4a2f18"/>${lbl(52.5, 40, 'stair door')}`,
    foe: [[57.5, 37.5], [32.5, 37.5], [82.5, 37.5], [57.5, 82.5]], hero: [[102.5, 57.5], [102.5, 62.5], [97.5, 52.5], [97.5, 57.5], [97.5, 62.5], [97.5, 67.5]] }
};
// Every battle map is 120 × 120 ft (24 × 24 squares), and the starting spots above are placed on the painted maps.
// The drawn fallbacks were made on smaller grids: stretch them to fit.
for (const k of Object.values(scenes)) if (k.w !== 24) { k.art = `<g transform="scale(${24 / k.w} ${24 / k.h})">${k.art}</g>`; k.w = k.h = 24; }

/** The monsters' areas, on the DM's template list only. `on`: it follows the token the DM has picked. */
export const templates: TplDef[] = [
  { name: 'Wave of Forgetting', shape: 'cone', size: 15 },
  { name: 'Reach ring', shape: 'sphere', size: 10, on: true }
];
