/**
 * The shared battle map (Part C, phase 1): a scene with a 5-ft grid, a token for every hero and monster that moves
 * freely (not snapped), rulers, range circles and spell templates. The same map on the DM's screen (moves anything),
 * the TV (watches) and the phones (each moves only their own hero). Everything is measured in feet.
 */
import { fogged, type PublicState, type Intent, type DmAction, type Tpl, type Ruler } from '../sync/state';
import { IC, classOf, heroByName } from '../world/rules.js';
import { TEMPLATES, GENERIC, heroTemplates, outline, touches, feet, type TplDef } from '../world/templates';
import { $, esc } from '../lib/dom';
/** Painted scenes (made to the layouts below); the shapes stay as the fallback and give the labels. */
const IMG = import.meta.glob('../campaigns/lost-lantern/art/battle.*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const imgOf = (k: string) => IMG[`../campaigns/lost-lantern/art/battle.${k}.webp`];

/* ---------------- scenes: w × h squares of 5 ft, drawn in feet ---------------- */
const lbl = (x: number, y: number, t: string) => `<text x="${x}" y="${y}" class="bmlbl">${t}</text>`;
/** `foe` and `hero`: where tokens start, in the order they join (feet, centres). */
export const SCENES: Record<string, { n: string; w: number; h: number; art: string; foe?: number[][]; hero?: number[][] }> = {
  festival: { n: 'Festival square (goblins)', w: 16, h: 12, art: `<rect width="80" height="60" fill="#3a3a2c"/>
    ${[[8, 8], [57, 8], [8, 44], [57, 44]].map(([x, y]) => `<rect x="${x}" y="${y}" width="15" height="7" rx="1" fill="#6b4a2a" stroke="#2a1c10" stroke-width=".4"/>${lbl(x + 7.5, y + 4.5, 'stall')}`).join('')}
    <rect x="0" y="24" width="5" height="12" fill="#1c1c16"/><rect x="75" y="24" width="5" height="12" fill="#1c1c16"/>${lbl(2.5, 22.5, 'alley')}${lbl(77.5, 22.5, 'alley')}
    <circle cx="40" cy="30" r="6" fill="#f2c14e" opacity=".18"/><circle cx="40" cy="30" r="2.5" fill="#c9a24a" stroke="#5a4515" stroke-width=".4"/>${lbl(40, 36, 'lantern pillar')}`,
    foe: [[2.5, 57.5], [117.5, 57.5], [7.5, 62.5], [112.5, 52.5], [52.5, 32.5], [62.5, 32.5]], hero: [[52.5, 97.5], [57.5, 97.5], [62.5, 97.5], [52.5, 102.5], [57.5, 102.5], [62.5, 102.5]] },
  clearing: { n: 'Mistwood clearing (wolves)', w: 14, h: 14, art: `<rect width="70" height="70" fill="#1f3326"/>
    ${Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return `<circle cx="${(35 + 31 * Math.cos(a)).toFixed(1)}" cy="${(35 + 31 * Math.sin(a)).toFixed(1)}" r="4" fill="#12241a" stroke="#0a160f" stroke-width=".5"/>`; }).join('')}
    <circle cx="35" cy="35" r="10" fill="#f2c14e" opacity=".12" stroke="#f2c14e" stroke-dasharray="1 1" stroke-width=".3"/>${lbl(35, 23.5, 'Shard light, 10 ft')}
    <rect x="14" y="48" width="20" height="3" rx="1.5" fill="#5a3d22" transform="rotate(-15 24 49.5)"/>${lbl(24, 55.5, 'fallen log (difficult)')}`,
    foe: [[62.5, 17.5], [97.5, 52.5], [22.5, 47.5], [67.5, 97.5], [87.5, 27.5]], hero: [[52.5, 52.5], [62.5, 52.5], [52.5, 62.5], [67.5, 62.5], [57.5, 67.5], [67.5, 52.5]] },
  door: { n: 'Tower door (armour)', w: 10, h: 10, art: `<rect width="50" height="50" fill="#33382c"/>
    <rect width="50" height="12" fill="#55524a"/><path d="M0 3h50M0 6h50M0 9h50" stroke="#45423b" stroke-width=".3"/>
    <rect x="20" y="7" width="10" height="5" fill="#4a2f18" stroke="#24160a" stroke-width=".4"/>${lbl(25, 10.5, 'door')}
    <rect x="18" y="12" width="14" height="3" fill="#6a665c"/><rect x="19.5" y="15" width="11" height="3" fill="#77736a"/>${lbl(25, 21, 'steps')}
    ${lbl(8, 4.5, 'climbable wall')}<rect y="40" width="50" height="10" fill="#26413d"/>${lbl(25, 46, 'marsh edge')}`,
    foe: [[57.5, 47.5]], hero: [42.5, 47.5, 52.5, 57.5, 62.5, 67.5].map(x => [x, 72.5]) },
  lantern: { n: 'Lantern room (the Whisper)', w: 12, h: 12, art: `<rect width="60" height="60" fill="#0e1513"/>
    <circle cx="30" cy="30" r="29" fill="#2b2e2a" stroke="#4d4a40" stroke-width=".8"/>
    <circle cx="30" cy="30" r="7" fill="#f2c14e" opacity=".15"/><circle cx="30" cy="30" r="2.5" fill="#e0b24a"/>${lbl(30, 36, 'the Hearthlantern')}
    ${[[30, 1.5, 0], [8.5, 9.5, -45], [51.5, 9.5, 45], [1.5, 30, 90]].map(([x, y, r]) => `<rect x="${x - 3}" y="${y - 1}" width="6" height="2" fill="#7fa3b4" transform="rotate(${r} ${x} ${y})"/>`).join('')}
    ${lbl(30, 5.5, 'window')}<rect x="57.5" y="26" width="2.5" height="8" fill="#4a2f18"/>${lbl(52.5, 40, 'stair door')}`,
    foe: [[57.5, 37.5], [32.5, 37.5], [82.5, 37.5], [57.5, 82.5]], hero: [[102.5, 57.5], [102.5, 62.5], [97.5, 52.5], [97.5, 57.5], [97.5, 62.5], [97.5, 67.5]] },
  blank: { n: 'Blank grid', w: 24, h: 24, art: '<rect width="120" height="120" fill="#1d2a24"/>' }
};
// Every battle map is 120 × 120 ft (24 × 24 squares), and the starting spots above are placed on the painted maps.
// The drawn fallbacks were made on smaller grids: stretch them to fit.
for (const k of Object.values(SCENES)) if (k.w !== 24) { k.art = `<g transform="scale(${24 / k.w} ${24 / k.h})">${k.art}</g>`; k.w = k.h = 24; }

/* ---------------- tokens ---------------- */
interface Tok { id: string; kind: 'hero' | 'monster' | 'ally'; name: string; label: string; col: string; icon?: string; art?: string; hidden?: boolean; status?: string; speed?: number; s: number; x: number; y: number; placed: boolean; mine: boolean }
/** "Goblin 3" → G3, "The Pale Whisper" → PW. */
const short = (n: string) => { const w = n.replace(/^the\s+/i, '').split(/\s+/); const num = /^\d+$/.test(w[w.length - 1]) ? w.pop() : ''; return (w.map(x => x[0]).join('').slice(0, 2) + num).toUpperCase(); };
const sq = (x: number, y: number) => `${String.fromCharCode(65 + Math.max(0, Math.floor(x / 5)))}${Math.max(0, Math.floor(y / 5)) + 1}`;

/** `all`: the DM's map, where a monster with no place yet gets a starting one. The table's map leaves out a monster with no place: it is hidden or in the fog. */
export function tokensOf(s: PublicState, me = '', all = true): Tok[] {
  const sc = SCENES[s.battle.scene] || SCENES.blank, P = s.battle.pos, out: Tok[] = [];
  const heroes = Object.values(s.members).filter(m => m.hero);
  heroes.forEach((m, i) => {
    const h = heroByName(m.hero), cl = h && classOf(h), p = P[m.id];
    out.push({ id: m.id, kind: 'hero', name: m.hero, label: m.hero[0], col: h?.col || '#555', icon: h ? IC[h.i] : '', speed: cl?.spd || 30, s: p?.s || 5,
      x: p?.x ?? sc.hero?.[i]?.[0] ?? 7.5 + (i % sc.w) * 5, y: p?.y ?? sc.hero?.[i]?.[1] ?? sc.h * 5 - 2.5 - 5 * Math.floor(i / sc.w), placed: !!p, mine: m.id === me });
  });
  // Starting places: the one-of-a-kind foes (the Whisper, Morwen) take the scene's first spots, a pack the rest; allies stand with the heroes.
  const foes = s.encounter.list.filter(c => c.kind === 'monster'), lone = (n: string) => /\d$/.test(n) ? 1 : 0;
  const order = [...foes.slice().sort((a, b) => lone(a.name) - lone(b.name)), ...s.encounter.list.filter(c => c.kind === 'ally')];
  order.forEach(c => {
    const p = P[c.id]; if (!p && !all) return;
    const ally = c.kind === 'ally', i = ally ? heroes.length + order.filter(x => x.kind === 'ally').indexOf(c) : order.indexOf(c), spots = ally ? sc.hero : sc.foe;
    out.push({ id: c.id, kind: c.kind as 'monster' | 'ally', name: c.name, label: short(c.name), col: c.kind === 'ally' ? '#2c5a4a' : '#3b2622', status: c.status, s: p?.s || 5, art: c.art, hidden: c.hidden,
      x: p?.x ?? spots?.[i]?.[0] ?? 2.5 + (i % sc.w) * 5, y: p?.y ?? spots?.[i]?.[1] ?? (ally ? sc.h * 5 - 7.5 : 2.5 + 5 * Math.floor(i / sc.w)), placed: !!p, mine: false });
  });
  return out;
}
const centreOf = (t: Tpl, toks: Tok[]) => { const k = t.on && toks.find(x => x.id === t.on); return k ? { ...t, x: k.x, y: k.y } : t; };
/** Caught: its circle touches the shape, unless the DM has put it in or taken it out by hand. */
const inTpl = (t: Tpl, k: Tok) => t.excl?.includes(k.id) ? false : !!t.incl?.includes(k.id) || touches(t, k.x, k.y, k.s / 2);
/** The monsters a template has caught (for an area spell's list of targets). */
export const caughtBy = (s: PublicState, t: Tpl) => { const toks = tokensOf(s, '', false); const c = centreOf(t, toks); return toks.filter(k => k.kind !== 'hero' && inTpl(c, k)).map(k => k.id); };

export interface BattleOpts {
  role: 'dm' | 'tv' | 'player';
  /** The player's device id. */
  me?: string;
  send?: (i: Intent) => void;
  dm?: (a: DmAction) => void;
  /** DM: a monster's space in feet, from its stat block. */
  sizeOf?: (ref?: string) => number;
}
export interface BattleMap { update(s: PublicState): void; fit(): void }

export function mountBattle(box: HTMLElement, o: BattleOpts): BattleMap {
  const dm = o.role === 'dm', tv = o.role === 'tv';
  box.classList.add('bm', 'bm-' + o.role);
  const tplOpts = (list: TplDef[], pre: string) => list.map((t, i) => `<option value="${pre}${i}">${esc(t.name)} (${t.size} ft ${t.shape === 'sphere' ? 'radius' : t.shape})</option>`).join('');
  box.innerHTML = `${tv ? '' : `<div class="bmbar">
    ${dm ? `<select class="bmscene" aria-label="Scene">${Object.entries(SCENES).map(([k, v]) => `<option value="${k}">${esc(v.n)}</option>`).join('')}</select>
      <label class="chk"><input type="checkbox" class="bmshow"> On the TV and phones</label><label class="chk"><input type="checkbox" class="bmlock"> Lock players</label>
      <label class="chk"><input type="checkbox" class="bmsnap"> Snap to grid</label><label class="chk"><input type="checkbox" class="bmpin"> Pin rulers</label><label class="chk"><input type="checkbox" class="bmknown"> Show known characters</label>
      <button type="button" class="bmundo">Undo last move</button><button type="button" class="bmrclear">Clear rulers</button></div>
    <div class="bmbar bmfogbar"><select class="bmfogm" aria-label="Fog of war"><option value="">Fog: off (move tokens)</option><option value="1">Fog: paint it on</option><option value="0">Fog: wipe it off</option></select>
      <select class="bmbrush" aria-label="Brush size"><option value="0">Brush 5 ft</option><option value="1" selected>Brush 15 ft</option><option value="2">Brush 25 ft</option></select>
      <button type="button" class="bmfogall">Fog everything</button><button type="button" class="bmfogclr">Clear all fog</button>` : ''}
    <select class="bmtpl" aria-label="Place a template"><option value="">Template…</option></select>
    <label class="bmsz" hidden>Size <input type="number" class="bmsize" inputmode="numeric" min="5" max="120" step="5" value="15"> ft</label>
    <button type="button" class="bmtclear">${dm ? 'Clear all templates' : 'Clear my template'}</button>
    <button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">−</button>
    ${o.role === 'player' ? '<button type="button" class="bmme">Centre on me</button>' : '<button type="button" class="bmfit">Whole map</button>'}
  </div>
  <div class="bmsel" hidden></div>`}
  <svg class="bmsvg" tabindex="0" aria-label="Battle map" preserveAspectRatio="xMidYMid meet"><defs><filter id="${'f' + o.role}" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation=".9"/></filter></defs><g class="bmscn"></g><g class="bmgrid"></g><g class="bmfog" filter="url(#${'f' + o.role})"></g><g class="bmtpls"></g><g class="bmrul"></g><g class="bmtoks"></g><g class="bmover"></g></svg>
  ${tv ? '' : `<p class="hint bmtip"></p><div class="chips bmtlist"></div>
  <details class="bmlist"><summary>Tokens as a list</summary><p class="hint">Pick one, then use the arrow keys on the map to move it 5 ft at a time.${dm ? ' Shift-click to pick several.' : ''}</p><div class="chips"></div></details>${dm ? '<div class="bmpp"></div>' : ''}`}`;
  const svg = box.querySelector('svg')!, L = (c: string) => svg.querySelector('.' + c)!;
  const q = <T extends Element>(c: string) => box.querySelector('.' + c) as T | null;

  let S: PublicState | null = null, toks: Tok[] = [], scene = '', vb = { x: 0, y: 0, w: 80, h: 60 };
  const uid = 'bm' + Math.random().toString(36).slice(2, 6);
  let sel = '', range = 0, snap = false, pin = false, tip = '';
  const many = new Set<string>();   // the DM's shift-click picks, to reveal or hide together
  let pan: { x: number; y: number; vb: typeof vb } | null = null;   // middle-button drag
  let drag: { id: string; sx: number; sy: number; x: number; y: number; moved: boolean; sent: number } | null = null;
  let ruler: Ruler | null = null;
  let placing: { def: TplDef; t?: Tpl } | null = null;
  const ptrs = new Map<number, { x: number; y: number }>();
  let pinch: { d: number; mx: number; my: number; vb: typeof vb } | null = null;
  const autoSent = new Set<string>();
  // Fog painting (the DM): the squares as they're being painted, sent when the stroke ends.
  let fogMode = '', brush = 1, paint: string[] | null = null;
  const fogOf = () => { const k = sc(), f = S?.battle.fog?.[S.battle.scene]; return f && f.w === k.w && f.c.length === k.w * k.h ? f.c.split('') : Array<string>(k.w * k.h).fill('0'); };
  const sendFog = (c: string[]) => o.dm?.({ t: 'bfog', scene: S!.battle.scene, w: sc().w, c: c.join('') });
  const dab = (p: { x: number; y: number }) => { const k = sc(), cx = Math.floor(p.x / 5), cy = Math.floor(p.y / 5); for (let y = cy - brush; y <= cy + brush; y++) for (let x = cx - brush; x <= cx + brush; x++) if (x >= 0 && y >= 0 && x < k.w && y < k.h) paint![y * k.w + x] = fogMode; };

  const sc = () => SCENES[S?.battle.scene || 'blank'] || SCENES.blank;
  const setVb = () => svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  const fit = () => { const k = sc(); vb = { x: 0, y: 0, w: k.w * 5, h: k.h * 5 }; setVb(); };
  const zoom = (f: number, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2) => {
    const k = sc(), w = Math.max(20, Math.min(k.w * 5 * 1.5, vb.w / f)), h = w * k.h / k.w;
    vb = { x: cx - (cx - vb.x) * w / vb.w, y: cy - (cy - vb.y) * h / vb.h, w, h }; setVb();
  };
  const centreOnMe = () => { const t = toks.find(x => x.mine); if (!t) return; const k = sc(), w = 50, h = w * k.h / k.w, cl = (v: number, max: number) => Math.max(0, Math.min(max, v)); vb = { x: cl(t.x - w / 2, k.w * 5 - w), y: cl(t.y - h / 2, k.h * 5 - h), w, h }; setVb(); };
  const toFeet = (e: { clientX: number; clientY: number }) => { const m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; };
  const canMove = (t: Tok) => dm || (o.role === 'player' && t.mine && !S?.battle.locked);
  const snapTo = (v: number, s: number) => snap ? Math.round((v - s / 2) / 5) * 5 + s / 2 : v;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const ftLabel = (d: number) => Math.round(d / 5) * 5;

  /* ---- drawing ---- */
  const shapeSvg = (t: Tpl, cls: string) => {
    const lab = `<text x="${t.x}" y="${t.y - 1}" class="bmtl">${esc(t.label)}</text>`;
    if (t.shape === 'sphere') return `<g class="${cls}"><circle cx="${t.x}" cy="${t.y}" r="${t.size}"/>${lab}</g>`;
    return `<g class="${cls}"><polygon points="${outline(t).map(p => p.map(r1).join(',')).join(' ')}"/>${lab}</g>`;
  };
  const draw = () => {
    if (!S) return;
    const b = S.battle, k = sc();
    if (scene !== b.scene) {
      scene = b.scene;
      const img = imgOf(b.scene);
      L('bmscn').innerHTML = img ? `<image href="${img}" width="${k.w * 5}" height="${k.h * 5}" preserveAspectRatio="none"/>` : k.art;
      L('bmgrid').innerHTML = [...Array.from({ length: k.w + 1 }, (_, i) => `<line x1="${i * 5}" y1="0" x2="${i * 5}" y2="${k.h * 5}"/>`), ...Array.from({ length: k.h + 1 }, (_, i) => `<line x1="0" y1="${i * 5}" x2="${k.w * 5}" y2="${i * 5}"/>`)].join('');
      if (o.role === 'player' && toks.some(x => x.mine)) centreOnMe(); else fit();
    }
    const live = toks.map(t => drag && drag.id === t.id ? { ...t, x: drag.x, y: drag.y } : t);
    const tpls = [...b.tpl.map(t => centreOf(t, live)), ...(placing?.t ? [placing.t] : [])];
    L('bmtpls').innerHTML = tpls.map(t => shapeSvg(t, placing?.t === t ? 'bmt prev' : 'bmt')).join('');
    L('bmrul').innerHTML = [...b.rulers, ...(ruler ? [ruler] : [])].map(r => `<g class="bmruler"><line x1="${r.x1}" y1="${r.y1}" x2="${r.x2}" y2="${r.y2}"/><text x="${(r.x1 + r.x2) / 2}" y="${(r.y1 + r.y2) / 2 - 1}">${ftLabel(feet(r.x1, r.y1, r.x2, r.y2))} ft</text></g>`).join('');
    const cur = S.encounter.on ? S.encounter.list[S.encounter.turn] : undefined, turnId = cur ? (cur.kind === 'hero' ? cur.ref : cur.id) : '';
    { const k = sc(), c = paint || fogOf(); let h = '';
      for (let y = 0; y < k.h; y++) for (let x = 0; x < k.w; x++) if (c[y * k.w + x] === '1') { let e = x; while (e + 1 < k.w && c[y * k.w + e + 1] === '1') e++; h += `<rect x="${x * 5 - .4}" y="${y * 5 - .4}" width="${(e - x + 1) * 5 + .8}" height="5.8"/>`; x = e; }
      L('bmfog').innerHTML = h; }
    L('bmtoks').innerHTML = live.map((t, i) => {
      const R = t.s / 2, caught = tpls.some(x => inTpl(x, t)), clip = `${uid}${i}`;
      return `<g class="btok ${t.kind}${t.hidden ? ' hid' : ''}${t.mine ? ' mine' : ''}${t.id === turnId ? ' turn' : ''}${t.id === sel || many.has(t.id) ? ' sel' : ''}${canMove(t) ? ' can' : ''}" data-id="${esc(t.id)}" transform="translate(${r1(t.x)} ${r1(t.y)})">
        ${caught ? `<circle class="caught" r="${R + .9}"/>` : ''}<circle class="body" r="${R - .3}" fill="${t.col}"/>
        ${t.art ? `<clipPath id="${clip}"><circle r="${R - .3}"/></clipPath><image href="${esc(t.art)}" x="${-R}" y="${-R}" width="${2 * R}" height="${2 * R}" clip-path="url(#${clip})" preserveAspectRatio="xMidYMid slice"/><circle class="rim" r="${R - .3}"/><text class="ini" x="${R * .6}" y="${R * .85}">${esc(t.label)}</text>`
          : t.icon ? `<g transform="scale(${(R * .9 / 12).toFixed(3)}) translate(-12 -12)" class="ico">${t.icon}</g><text class="ini" x="${R * .55}" y="${R * .85}">${esc(t.label)}</text>` : `<text class="mlab" y="${R * .3}" style="font-size:${Math.min(2.6, R * .8)}px">${esc(t.label)}</text>`}
        ${t.status ? `<text class="st" y="${R + 2}">${esc(t.status)}</text>` : ''}<title>${esc(t.name)}${t.status ? ' · ' + esc(t.status) : ''}</title></g>`;
    }).join('');
    // While dragging: a line from where it started, and how far, against the hero's speed.
    const st = sel && live.find(x => x.id === sel);
    let over = '';
    if (drag) {
      const t = live.find(x => x.id === drag!.id), d = ftLabel(feet(drag.sx, drag.sy, drag.x, drag.y)), far = t?.speed && d > t.speed;
      over += `<g class="bmdrag${far ? ' far' : ''}"><line x1="${drag.sx}" y1="${drag.sy}" x2="${drag.x}" y2="${drag.y}"/><text x="${drag.x}" y="${drag.y - (t?.s || 5) / 2 - 1.2}">${d} ft${t?.speed ? ` of ${t.speed}` : ''}</text></g>`;
    }
    if (st && range) over += `<g class="bmrange"><circle cx="${st.x}" cy="${st.y}" r="${range + st.s / 2}"/><text x="${st.x}" y="${st.y - range - st.s / 2 - .8}">${range} ft</text></g>`;
    L('bmover').innerHTML = over;
    if (tv) return;
    // The bar under the map
    const selEl = q<HTMLElement>('bmsel')!;
    selEl.hidden = !st && !many.size;
    if (many.size) selEl.innerHTML = `<b>${many.size} picked</b> <button type="button" data-hideall="0">Reveal them to the table</button> <button type="button" data-hideall="1">Hide them from the table</button> <button type="button" data-unpick>Clear picks</button>`;
    else if (st) selEl.innerHTML = `<b>${esc(st.name)}</b> near ${sq(st.x, st.y)} · Range: ${[5, 10, 30, 60, 120].map(r => `<button type="button" data-range="${r}" aria-pressed="${range === r}">${r}</button>`).join('')}${dm ? ` · Size: ${[5, 10, 15].map(z => `<button type="button" data-size="${z}" aria-pressed="${st.s === z}">${z}</button>`).join('')}` : ''}${dm && st.kind !== 'hero' ? ` <button type="button" data-hide="${st.hidden ? 0 : 1}">${st.hidden ? 'Reveal to the table' : 'Hide from the table'}</button>` : ''}${dm ? tpls.filter(x => x !== placing?.t).map(x => ` <button type="button" data-tin="${esc(x.id)}" aria-pressed="${inTpl(x, st)}">In ${esc(x.label)}</button>`).join('') : ''}`;
    q<HTMLElement>('bmtip')!.textContent = tip || (placing ? `Tap the map to place ${placing.def.name}${placing.def.shape === 'cone' || placing.def.shape === 'line' ? ': drag to aim it from ' + (dm && !sel ? 'where you press' : 'the caster') : ''}.`
      : dm ? 'Drag any token. Drag on empty map to measure. Shift-click monsters to pick several. Middle-drag or two fingers to move the view, wheel to zoom.' : b.locked ? 'The DM has locked the map for now. Drag on the map to measure.'
      : 'Drag your hero to move. Drag on empty map to measure. Middle-drag to move the view. Tap a token for range circles.');
    const pp = q<HTMLElement>('bmpp');
    if (pp) { const hs = Object.values(S.members).filter(m => m.hero).sort((x, y) => y.pp - x.pp); pp.innerHTML = hs.length ? `<h4>Passive Perception</h4><ul>${hs.map(m => `<li><span>${esc(m.hero)}</span><b>${m.pp}</b></li>`).join('')}</ul>` : ''; }
    q<HTMLElement>('bmtlist')!.innerHTML = b.tpl.filter(t => dm || t.by === o.me).map(t => `<button type="button" data-tdel="${esc(t.id)}">${esc(t.label)} ×</button>`).join('');
    const ls = box.querySelector('.bmlist .chips'); if (ls) ls.innerHTML = live.map(t => `<button type="button" data-pick="${esc(t.id)}" aria-pressed="${t.id === sel || many.has(t.id)}">${esc(t.name)}: near ${sq(t.x, t.y)}</button>`).join('');
  };

  /* ---- sending ---- */
  const sendMove = (id: string, x: number, y: number, fin?: { x: number; y: number }) => {
    if (dm) o.dm?.({ t: 'bmove', id, x: r1(x), y: r1(y), ...(fin ? { fin } : {}) });
    else if (fin) o.send?.({ t: 'move', x: r1(x), y: r1(y) });
  };
  const sendTpl = (t: Tpl) => {
    if (dm) o.dm?.({ t: 'btpl', tpl: { ...t, id: 'd:' + Date.now().toString(36), by: 'dm' } });
    else o.send?.({ t: 'tpl', tpl: { shape: t.shape, size: t.size, x: r1(t.x), y: r1(t.y), angle: t.angle, label: t.label, ...(t.on ? { on: t.on } : {}) } });
  };
  const caster = () => toks.find(x => dm ? x.id === sel : x.mine);
  const aim = (p: { x: number; y: number }, down: { x: number; y: number }) => {
    const d = placing!.def, size = d.size, c = caster();
    if (d.on && c) return { shape: d.shape, size, x: c.x, y: c.y, angle: 0, label: d.name, on: c.id } as Tpl;
    if (d.shape === 'cone' || d.shape === 'line') {
      const ox = c ? c.x : down.x, oy = c ? c.y : down.y, ang = Math.round(Math.atan2(p.y - oy, p.x - ox) * 180 / Math.PI);
      const off = c ? c.s / 2 : 0;   // from the edge of the caster's space
      return { shape: d.shape, size, x: r1(ox + off * Math.cos(ang * Math.PI / 180)), y: r1(oy + off * Math.sin(ang * Math.PI / 180)), angle: ang, label: d.name } as Tpl;
    }
    return { shape: d.shape, size, x: r1(snapTo(p.x, 0)), y: r1(snapTo(p.y, 0)), angle: 0, label: d.name } as Tpl;
  };

  /* ---- pointer: drag a token, measure, place a template; two fingers zoom and pan ---- */
  let down = { x: 0, y: 0 };
  svg.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });   // no auto-scroll
  svg.addEventListener('pointerdown', e => {
    if (e.button === 1) { e.preventDefault(); pan = { x: e.clientX, y: e.clientY, vb: { ...vb } }; svg.setPointerCapture(e.pointerId); return; }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, vb: { ...vb } };
      if (drag) { drag = null; } ruler = null; draw(); return;
    }
    if (tv || ptrs.size > 2) return;
    const p = toFeet(e); down = p;
    svg.setPointerCapture(e.pointerId);
    if (dm && fogMode) { paint = fogOf(); dab(p); draw(); return; }
    if (placing) { placing.t = aim(p, p); draw(); return; }
    const el = (e.target as Element).closest<SVGGElement>('[data-id]'), t = el && toks.find(x => x.id === el.dataset.id);
    if (t && dm && e.shiftKey) { if (sel && !many.size) many.add(sel); sel = ''; if (!many.delete(t.id)) many.add(t.id); draw(); return; }
    many.clear();
    if (t && canMove(t)) { drag = { id: t.id, sx: t.x, sy: t.y, x: t.x, y: t.y, moved: false, sent: 0 }; return; }
    if (t) { sel = sel === t.id ? '' : t.id; draw(); return; }
    ruler = { x1: r1(p.x), y1: r1(p.y), x2: r1(p.x), y2: r1(p.y) };
  });
  svg.addEventListener('pointermove', e => {
    if (pan) { const r = svg.getBoundingClientRect(), f = Math.max(pan.vb.w / r.width, pan.vb.h / r.height); vb = { ...pan.vb, x: pan.vb.x - (e.clientX - pan.x) * f, y: pan.vb.y - (e.clientY - pan.y) * f }; setVb(); return; }
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()], r = svg.getBoundingClientRect(), k = sc();
      const w = Math.max(20, Math.min(k.w * 7.5, pinch.vb.w * pinch.d / (Math.hypot(a.x - b.x, a.y - b.y) || 1))), h = w * k.h / k.w;
      const fx = (pinch.mx - r.left) / r.width, fy = (pinch.my - r.top) / r.height, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const ax = pinch.vb.x + fx * pinch.vb.w, ay = pinch.vb.y + fy * pinch.vb.h;
      vb = { x: ax - (mx - r.left) / r.width * w, y: ay - (my - r.top) / r.height * h, w, h }; setVb(); return;
    }
    const p = toFeet(e);
    if (paint) { dab(p); draw(); return; }
    if (drag) {
      const t = toks.find(x => x.id === drag!.id)!;
      drag.x = snapTo(p.x, t.s); drag.y = snapTo(p.y, t.s); drag.moved ||= Math.hypot(drag.x - drag.sx, drag.y - drag.sy) > 1;
      if (dm && drag.moved && Date.now() - drag.sent > 200) { drag.sent = Date.now(); sendMove(drag.id, drag.x, drag.y); }   // the table sees it move
      draw();
    } else if (ruler) { ruler.x2 = r1(p.x); ruler.y2 = r1(p.y); draw(); }
    else if (placing?.t) { placing.t = aim(p, down); draw(); }
  });
  const up = (e: PointerEvent) => {
    if (pan) { pan = null; return; }
    ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) pinch = null; return; }
    if (paint) { sendFog(paint); paint = null; }
    else if (drag) {
      const d = drag; drag = null;
      if (d.moved) { const t = toks.find(x => x.id === d.id); if (t) { t.x = d.x; t.y = d.y; } sendMove(d.id, d.x, d.y, { x: d.sx, y: d.sy }); }
      else sel = sel === d.id ? '' : d.id;
    } else if (ruler) {
      if (dm && pin && feet(ruler.x1, ruler.y1, ruler.x2, ruler.y2) >= 2.5) o.dm?.({ t: 'bruler', r: ruler });
      ruler = null;
    } else if (placing?.t) {
      sendTpl(placing.t); placing = null; const s = q<HTMLSelectElement>('bmtpl'); if (s) s.value = ''; q<HTMLElement>('bmsz')!.hidden = true;
    }
    draw();
  };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; drag = null; ruler = null; draw(); });
  svg.addEventListener('wheel', e => { e.preventDefault(); const p = toFeet(e); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y); }, { passive: false });
  // Arrow keys move the picked token 5 ft (the list under the map picks one).
  svg.addEventListener('keydown', e => {
    const t = toks.find(x => x.id === sel), d = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] } as Record<string, number[]>)[e.key];
    if (!t || !d || !canMove(t)) return;
    e.preventDefault(); sendMove(t.id, t.x + d[0], t.y + d[1], { x: t.x, y: t.y }); t.x += d[0]; t.y += d[1]; draw();
  });

  /* ---- the bar ---- */
  box.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b || !S) return;
    if (b.dataset.z) zoom(b.dataset.z === '1' ? 1.4 : 1 / 1.4);
    else if (b.classList.contains('bmme')) centreOnMe();
    else if (b.classList.contains('bmfit')) fit();
    else if (b.classList.contains('bmundo') && S.battle.last) { const l = S.battle.last; o.dm?.({ t: 'bmove', id: l.id, x: l.x, y: l.y }); }
    else if (b.classList.contains('bmrclear')) o.dm?.({ t: 'bruler', r: null });
    else if (b.classList.contains('bmfogall')) sendFog(fogOf().map(() => '1'));
    else if (b.classList.contains('bmfogclr')) sendFog([]);
    else if (b.classList.contains('bmtclear')) dm ? o.dm?.({ t: 'btpl', clear: true }) : o.send?.({ t: 'tpl', tpl: null });
    else if (b.dataset.tdel) dm ? o.dm?.({ t: 'btpl', clear: true, id: b.dataset.tdel }) : o.send?.({ t: 'tpl', tpl: null });
    else if (b.dataset.range) { range = range === +b.dataset.range ? 0 : +b.dataset.range; draw(); }
    else if (b.dataset.size && sel) { const t = toks.find(x => x.id === sel); if (t) o.dm?.({ t: 'bmove', id: t.id, x: t.x, y: t.y, s: +b.dataset.size }); }
    else if (b.dataset.hideall) { for (const id of many) if (toks.find(x => x.id === id)?.kind !== 'hero') o.dm?.({ t: 'enc-hide', id, hidden: b.dataset.hideall === '1' }); }
    else if (b.hasAttribute('data-unpick')) { many.clear(); draw(); }
    else if (b.dataset.hide && sel) o.dm?.({ t: 'enc-hide', id: sel, hidden: b.dataset.hide === '1' });
    else if (b.dataset.tin && sel) {
      const t = S.battle.tpl.find(x => x.id === b.dataset.tin), k = toks.find(x => x.id === sel); if (!t || !k) return;
      const on = !inTpl(centreOf(t, toks), k), incl = (t.incl || []).filter(x => x !== sel), excl = (t.excl || []).filter(x => x !== sel);
      o.dm?.({ t: 'btpl', tpl: { ...t, incl: on ? [...incl, sel] : incl, excl: on ? excl : [...excl, sel] } });
    }
    else if (b.dataset.pick && dm && e.shiftKey) { if (sel && !many.size) many.add(sel); sel = ''; if (!many.delete(b.dataset.pick)) many.add(b.dataset.pick); draw(); }
    else if (b.dataset.pick) { many.clear(); sel = sel === b.dataset.pick ? '' : b.dataset.pick; draw(); svg.focus(); }
  });
  box.addEventListener('change', e => {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    if (el.classList.contains('bmscene')) o.dm?.({ t: 'battle', scene: el.value });
    else if (el.classList.contains('bmshow')) o.dm?.({ t: 'battle', show: (el as HTMLInputElement).checked });
    else if (el.classList.contains('bmknown')) o.dm?.({ t: 'show-known', on: (el as HTMLInputElement).checked });
    else if (el.classList.contains('bmlock')) o.dm?.({ t: 'battle', locked: (el as HTMLInputElement).checked });
    else if (el.classList.contains('bmsnap')) snap = (el as HTMLInputElement).checked;
    else if (el.classList.contains('bmfogm')) { fogMode = el.value; svg.classList.toggle('fogging', !!fogMode); }
    else if (el.classList.contains('bmbrush')) brush = +el.value;
    else if (el.classList.contains('bmpin')) pin = (el as HTMLInputElement).checked;
    else if (el.classList.contains('bmtpl') || el.classList.contains('bmsize')) {
      const v = q<HTMLSelectElement>('bmtpl')!.value, gen = v.startsWith('g'), list = gen ? GENERIC : v.startsWith('h') ? myTpls() : TEMPLATES, def = v ? list[+v.slice(1)] : null;
      q<HTMLElement>('bmsz')!.hidden = !gen;
      placing = def ? { def: gen ? { ...def, size: Math.max(5, Math.min(120, +q<HTMLInputElement>('bmsize')!.value || def.size)) } : def } : null;
      draw();
    }
  });
  const myTpls = () => { const m = o.me && S?.members[o.me]; return m && m.hero ? heroTemplates(m.hero) : []; };
  let tplKey = '';
  const fillTpls = () => {
    const s = q<HTMLSelectElement>('bmtpl'); if (!s) return;
    const mine = myTpls(), key = dm ? 'dm' : mine.map(t => t.name).join();
    if (key === tplKey) return; tplKey = key;
    s.innerHTML = `<option value="">Template…</option>${dm ? `<optgroup label="Spells and effects">${tplOpts(TEMPLATES, 't')}</optgroup>` : mine.length ? `<optgroup label="Your spells">${tplOpts(mine, 'h')}</optgroup>` : ''}<optgroup label="Any shape (type the size)">${GENERIC.map((t, i) => `<option value="g${i}">${t.name}</option>`).join('')}</optgroup>`;
  };

  return {
    fit,
    update(s) {
      if (S && S.battle.scene !== s.battle.scene) autoSent.clear();   // a new scene: everyone takes its starting places
      S = s; toks = tokensOf(s, o.me, dm);
      if (dm) {
        const set = (c: string, on: boolean) => { const el = q<HTMLInputElement>(c); if (el) el.checked = on; };
        set('bmshow', s.battle.show); set('bmlock', s.battle.locked); set('bmknown', !!s.showKnown);
        const scn = q<HTMLSelectElement>('bmscene'); if (scn && document.activeElement !== scn) scn.value = s.battle.scene;
        const und = q<HTMLButtonElement>('bmundo'); if (und) und.disabled = !s.battle.last;
        // New tokens get a place (and Large monsters their size) from the DM's device, which is the one that keeps it.
        const fresh = toks.filter(t => !t.placed && !autoSent.has(t.id));
        if (fresh.length) setTimeout(() => {
          // Where they start on the scene as it is by now (a fight's scene may have changed since).
          const cur = tokensOf(S!, o.me, dm), ref = (id: string) => S!.encounter.list.find(c => c.id === id)?.ref;
          for (const t of fresh.map(f => cur.find(x => x.id === f.id)).filter((x): x is Tok => !!x && !x.placed)) { autoSent.add(t.id); const z = t.kind !== 'hero' ? o.sizeOf?.(ref(t.id)) || 5 : 5; o.dm?.({ t: 'bmove', id: t.id, x: t.x + (z - 5) / 2, y: t.y + (z - 5) / 2, ...(z !== 5 ? { s: z } : {}) }); }
        });
      }
      fillTpls();
      if (!drag) draw();
    }
  };
}
