/**
 * The shared battle map (Part C): a scene with a 5-ft grid, a token for every hero and monster that moves freely (not
 * snapped), rulers, range circles and spell templates. The same map on the DM's screen (moves anything), the TV
 * (watches) and the phones (each asks to move only their own hero). Everything is measured in feet.
 *
 * This file is in every phone's download, so it names no place and no monster: the scenes, where foes start and the
 * monsters' areas are in the adventure's DM-only guide (BattleOpts.scenes and .dmTemplates), and the table's map is
 * drawn from what the DM's device sends (see battleView in sync/state).
 */
import { fogBits, packFog, moveBlock, MOVE_GAP, type PublicState, type Intent, type DmAction, type Tpl, type Ruler } from '../sync/state';
import type { BattleScene } from '../campaigns/types';
import { IC, classOf, heroByName } from '../world/rules.js';
import { TEMPLATES, GENERIC, heroTemplates, outline, touches, feet, ftLabel, speedOf, type TplDef } from '../world/templates';
import { $, esc } from '../lib/dom';
import '../styles/battle.css';

/** An empty grid, for when no scene is picked (or a scene has no picture). */
const blankArt = (w: number, h: number) => `<rect width="${w * 5}" height="${h * 5}" fill="#1d2a24"/>`;
const BLANK: BattleScene = { n: 'Blank grid', w: 24, h: 24, art: blankArt(24, 24) };

/* ---------------- tokens ---------------- */
interface Tok { id: string; kind: 'hero' | 'monster' | 'ally'; name: string; label: string; col: string; icon?: string; art?: string; hidden?: boolean; status?: string; cond?: string; speed?: number; s: number; x: number; y: number; placed: boolean; mine: boolean }
/** "Goblin 3" → G3, "The Grey Knight" → GK. */
const short = (n: string) => { const w = n.replace(/^the\s+/i, '').split(/\s+/); const num = /^\d+$/.test(w[w.length - 1]) ? w.pop() : ''; return (w.map(x => x[0]).join('').slice(0, 2) + num).toUpperCase(); };
const sq = (x: number, y: number) => `${String.fromCharCode(65 + Math.max(0, Math.floor(x / 5)))}${Math.max(0, Math.floor(y / 5)) + 1}`;
/** A condition as a badge: its first word or two ("Prone", "Poisoned+"). */
const badge = (c: string) => { const all = c.split(/[,;]/).map(x => x.trim()).filter(Boolean); return all.length ? all[0].slice(0, 12) + (all.length > 1 ? '+' : '') : ''; };

/**
 * Every token on the map. `sc`: the DM's map, which has the scene's starting places, so a token with no place yet
 * gets one there (the DM's device then sends it). The table's map leaves out anything with no place: the DM's
 * device hasn't placed it, has hidden it, or it stands in the fog.
 */
export function tokensOf(s: PublicState, me = '', sc?: BattleScene): Tok[] {
  const b = s.battle, P = b.pos, out: Tok[] = [], w = b.w || 24, h = b.h || 24;
  const heroes = Object.values(s.members).filter(m => m.hero);
  heroes.forEach((m, i) => {
    const p = P[m.id]; if (!p && !sc) return;
    const hr = heroByName(m.hero), cl = hr && classOf(hr);
    out.push({ id: m.id, kind: 'hero', name: m.hero, label: m.hero[0], col: hr?.col || '#555', icon: hr ? IC[hr.i] : '', speed: cl ? speedOf(m.hero) : 30, s: p?.s || 5, cond: m.cond ? badge(m.cond) : '',
      status: m.hp <= 0 ? '0 HP' : '', x: p?.x ?? sc?.hero?.[i]?.[0] ?? 7.5 + (i % w) * 5, y: p?.y ?? sc?.hero?.[i]?.[1] ?? h * 5 - 2.5 - 5 * Math.floor(i / w), placed: !!p, mine: m.id === me });
  });
  // Starting places: the one-of-a-kind foes (no number in their name) take the scene's first spots, a pack the rest; allies stand with the heroes.
  const foes = s.encounter.list.filter(c => c.kind === 'monster'), lone = (n: string) => /\d$/.test(n) ? 1 : 0;
  const order = [...foes.slice().sort((a, c) => lone(a.name) - lone(c.name)), ...s.encounter.list.filter(c => c.kind === 'ally')];
  order.forEach(c => {
    const p = P[c.id]; if (!p && !sc) return;
    const ally = c.kind === 'ally', i = ally ? heroes.length + order.filter(x => x.kind === 'ally').indexOf(c) : order.indexOf(c), spots = ally ? sc?.hero : sc?.foe;
    out.push({ id: c.id, kind: c.kind as 'monster' | 'ally', name: c.name, label: short(c.name), col: ally ? '#2c5a4a' : '#3b2622', status: c.status, cond: c.cond ? badge(c.cond) : '', s: p?.s || 5, art: c.art, hidden: c.hidden,
      x: p?.x ?? spots?.[i]?.[0] ?? 2.5 + (i % w) * 5, y: p?.y ?? spots?.[i]?.[1] ?? (ally ? h * 5 - 7.5 : 2.5 + 5 * Math.floor(i / w)), placed: !!p, mine: false });
  });
  return out;
}
const centreOf = (t: Tpl, toks: Tok[]) => { const k = t.on && toks.find(x => x.id === t.on); return k ? { ...t, x: k.x, y: k.y } : t; };
/** Caught: its circle touches the shape, unless the DM has put it in or taken it out by hand. */
const inTpl = (t: Tpl, k: Tok) => t.excl?.includes(k.id) ? false : !!t.incl?.includes(k.id) || touches(t, k.x, k.y, k.s / 2);
/** The monsters a template has caught (for an area spell's list of targets), from what this screen can see. */
export const caughtBy = (s: PublicState, t: Tpl) => { const toks = tokensOf(s); const c = centreOf(t, toks); return toks.filter(k => k.kind !== 'hero' && inTpl(c, k)).map(k => k.id); };

export interface BattleOpts {
  role: 'dm' | 'tv' | 'player';
  /** The player's device id. */
  me?: string;
  send?: (i: Intent) => void;
  dm?: (a: DmAction) => void;
  /** DM: a monster's space in feet, from its stat block. */
  sizeOf?: (ref?: string) => number;
  /** DM: the adventure's scenes, by key, and its monsters' areas. */
  scenes?: Record<string, BattleScene>;
  dmTemplates?: TplDef[];
}
export interface BattleMap { update(s: PublicState): void; fit(): void }

export function mountBattle(box: HTMLElement, o: BattleOpts): BattleMap {
  const dm = o.role === 'dm', tv = o.role === 'tv', player = o.role === 'player', scenes = o.scenes || {};
  box.classList.add('bm', 'bm-' + o.role);
  const tplOpts = (list: TplDef[], pre: string) => list.map((t, i) => `<option value="${pre}${i}">${esc(t.name)} (${t.size} ft ${t.shape === 'sphere' ? 'radius' : t.shape})</option>`).join('');
  box.innerHTML = `${tv ? '' : `<div class="bmbar">
    ${dm ? `<select class="bmscene" aria-label="Scene">${[...Object.entries(scenes), ['blank', BLANK] as const].map(([k, v]) => `<option value="${esc(k)}">${esc(v.n)}</option>`).join('')}</select>
      <label class="chk"><input type="checkbox" class="bmshow"> On the TV and phones</label><label class="chk"><input type="checkbox" class="bmlock"> Lock players</label>
      <label class="chk"><input type="checkbox" class="bmsnap"> Snap to grid</label><label class="chk"><input type="checkbox" class="bmpin"> Pin rulers</label>
      <button type="button" class="bmundo">Undo last move</button><button type="button" class="bmrclear">Clear rulers</button></div>
    <div class="bmbar bmpm" aria-live="polite"></div>
    <div class="bmbar bmfogbar"><select class="bmfogm" aria-label="Fog of war"><option value="">Fog: off (move tokens)</option><option value="1">Fog: paint it on</option><option value="0">Fog: wipe it off</option></select>
      <select class="bmbrush" aria-label="Brush size"><option value="0">Brush 5 ft</option><option value="1" selected>Brush 15 ft</option><option value="2">Brush 25 ft</option></select>
      <button type="button" class="bmfogall">Fog everything</button><button type="button" class="bmfogclr">Clear all fog</button>` : ''}
    <select class="bmtpl" aria-label="Place a template"><option value="">Template…</option></select>
    <label class="bmsz" hidden>Size <input type="number" class="bmsize" inputmode="numeric" min="5" max="120" step="5" value="15"> ft</label>
    <button type="button" class="bmtclear">${dm ? 'Clear all templates' : 'Clear my template'}</button>
    <button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">−</button>
    ${player ? '<button type="button" class="bmme">Centre on me</button>' : '<button type="button" class="bmfit">Whole map</button>'}
  </div>`}
  <svg class="bmsvg" tabindex="0" aria-label="Battle map" preserveAspectRatio="xMidYMid meet"><defs><filter id="${'f' + o.role}" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation=".9"/></filter></defs><g class="bmscn"></g><g class="bmgrid"></g><g class="bmfog" filter="url(#${'f' + o.role})"></g><g class="bmtpls"></g><g class="bmrul"></g><g class="bmtoks"></g><g class="bmover"></g></svg>
  ${tv ? '' : `<div class="bmsel" hidden></div><p class="hint bmtip" aria-live="polite"></p><div class="chips bmtlist"></div>
  <details class="bmlist"><summary>Tokens as a list</summary><p class="hint">Pick one, then use the arrow keys on the map to move it 5 ft at a time.${dm ? ' Shift-click to pick several.' : ''}</p><div class="chips"></div></details>${dm ? '<div class="bmpp"></div>' : ''}`}`;
  const svg = box.querySelector('svg')!, L = (c: string) => svg.querySelector('.' + c)!;
  const q = <T extends Element>(c: string) => box.querySelector('.' + c) as T | null;

  let S: PublicState | null = null, toks: Tok[] = [], drawn = '', vb = { x: 0, y: 0, w: 120, h: 120 };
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
  // A player's move waits for the DM's device to take it: shown where it was dropped until then, back if it isn't.
  let asked: { x: number; y: number; far: boolean } | null = null, sentAt = 0, askT = 0 as unknown as ReturnType<typeof setTimeout>;
  // Fog painting (the DM): the squares as they're being painted, sent when the stroke ends.
  let fogMode = '', brush = 1, paint: string[] | null = null;

  const grid = () => ({ w: S?.battle.w || 24, h: S?.battle.h || 24 });
  const fogOf = () => { const k = grid(); return fogBits(S?.battle.fog || '', k.w * k.h).split(''); };
  const sendFog = (c: string[], label?: string) => o.dm?.({ t: 'bfog', scene: S!.battle.scene, c: packFog(c.join('')), ...(label ? { label } : {}) });
  const dab = (p: { x: number; y: number }) => { const k = grid(), cx = Math.floor(p.x / 5), cy = Math.floor(p.y / 5); for (let y = cy - brush; y <= cy + brush; y++) for (let x = cx - brush; x <= cx + brush; x++) if (x >= 0 && y >= 0 && x < k.w && y < k.h) paint![y * k.w + x] = fogMode; };

  const setVb = () => svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  const fit = () => { const k = grid(); vb = { x: 0, y: 0, w: k.w * 5, h: k.h * 5 }; setVb(); };
  const zoom = (f: number, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2) => {
    const k = grid(), w = Math.max(20, Math.min(k.w * 5 * 1.5, vb.w / f)), h = w * k.h / k.w;
    vb = { x: cx - (cx - vb.x) * w / vb.w, y: cy - (cy - vb.y) * h / vb.h, w, h }; setVb();
  };
  const centreOnMe = () => { const t = toks.find(x => x.mine); if (!t) return; const k = grid(), w = 50, h = w * k.h / k.w, cl = (v: number, max: number) => Math.max(0, Math.min(max, v)); vb = { x: cl(t.x - w / 2, k.w * 5 - w), y: cl(t.y - h / 2, k.h * 5 - h), w, h }; setVb(); };
  const toFeet = (e: { clientX: number; clientY: number }) => { const m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; };
  /** Why this phone can't move its hero now ('' if it can): the same rule the DM's device applies. */
  const blocked = () => S && o.me ? moveBlock(S, o.me) : 'Choose a hero first.';
  const canMove = (t: Tok) => dm || (player && t.mine && !blocked());
  /** My turn in a fight: moves count against my speed from where the turn began. */
  const myFightTurn = () => { const e = S?.encounter, c = e?.on ? e.list[e.turn] : undefined; return !!c && c.kind === 'hero' && c.ref === o.me; };
  const snapTo = (v: number, s: number) => snap ? Math.round((v - s / 2) / 5) * 5 + s / 2 : v;
  const r1 = (n: number) => Math.round(n * 10) / 10;

  /* ---- drawing ---- */
  const shapeSvg = (t: Tpl, cls: string) => {
    const lab = `<text x="${t.x}" y="${t.y - 1}" class="bmtl">${esc(t.label)}</text>`;
    if (t.shape === 'sphere') return `<g class="${cls}"><circle cx="${t.x}" cy="${t.y}" r="${t.size}"/>${lab}</g>`;
    return `<g class="${cls}"><polygon points="${outline(t).map(p => p.map(r1).join(',')).join(' ')}"/>${lab}</g>`;
  };
  const draw = () => {
    if (!S) return;
    const b = S.battle, k = grid();
    // The scene: its picture from the DM's device, or (on the DM's own map) the drawn fallback.
    const key = `${b.scene}|${b.art || ''}|${k.w}x${k.h}`;
    if (drawn !== key) {
      drawn = key;
      const sc = scenes[b.scene];
      L('bmscn').innerHTML = b.art ? `<image href="${esc(b.art)}" width="${k.w * 5}" height="${k.h * 5}" preserveAspectRatio="none"/>` : dm && sc ? sc.art : blankArt(k.w, k.h);
      L('bmgrid').innerHTML = [...Array.from({ length: k.w + 1 }, (_, i) => `<line x1="${i * 5}" y1="0" x2="${i * 5}" y2="${k.h * 5}"/>`), ...Array.from({ length: k.h + 1 }, (_, i) => `<line x1="0" y1="${i * 5}" x2="${k.w * 5}" y2="${i * 5}"/>`)].join('');
      if (player && toks.some(x => x.mine)) centreOnMe(); else fit();
    }
    const live = toks.map(t => drag && drag.id === t.id ? { ...t, x: drag.x, y: drag.y } : t.mine && asked ? { ...t, x: asked.x, y: asked.y } : t);
    const tpls = [...b.tpl.map(t => centreOf(t, live)), ...(placing?.t ? [placing.t] : [])];
    L('bmtpls').innerHTML = tpls.map(t => shapeSvg(t, placing?.t === t ? 'bmt prev' : 'bmt')).join('');
    L('bmrul').innerHTML = [...b.rulers, ...(ruler ? [ruler] : [])].map(r => `<g class="bmruler"><line x1="${r.x1}" y1="${r.y1}" x2="${r.x2}" y2="${r.y2}"/><text x="${(r.x1 + r.x2) / 2}" y="${(r.y1 + r.y2) / 2 - 1}">${ftLabel(feet(r.x1, r.y1, r.x2, r.y2))} ft</text></g>`).join('');
    const cur = S.encounter.on ? S.encounter.list[S.encounter.turn] : undefined, turnId = cur ? (cur.kind === 'hero' ? cur.ref : cur.id) : '';
    { const c = paint || fogOf(); let h = '';
      for (let y = 0; y < k.h; y++) for (let x = 0; x < k.w; x++) if (c[y * k.w + x] === '1') { let e = x; while (e + 1 < k.w && c[y * k.w + e + 1] === '1') e++; h += `<rect x="${x * 5 - .4}" y="${y * 5 - .4}" width="${(e - x + 1) * 5 + .8}" height="5.8"/>`; x = e; }
      L('bmfog').innerHTML = h; }
    L('bmtoks').innerHTML = live.map((t, i) => {
      const R = t.s / 2, caught = tpls.some(x => inTpl(x, t)), clip = `${uid}${i}`;
      const down = t.kind !== 'hero' && t.status === 'Down';
      return `<g class="btok ${t.kind}${down ? ' down' : ''}${t.hidden ? ' hid' : ''}${t.mine ? ' mine' : ''}${t.mine && asked ? ' asked' : ''}${t.id === turnId ? ' turn' : ''}${t.id === sel || many.has(t.id) ? ' sel' : ''}${canMove(t) ? ' can' : ''}" data-id="${esc(t.id)}" transform="translate(${r1(t.x)} ${r1(t.y)})">
        ${caught ? `<circle class="caught" r="${R + .9}"/>` : ''}<circle class="body" r="${R - .3}" fill="${t.col}"/>
        ${t.art ? `<clipPath id="${clip}"><circle r="${R - .3}"/></clipPath><image href="${esc(t.art)}" x="${-R}" y="${-R}" width="${2 * R}" height="${2 * R}" clip-path="url(#${clip})" preserveAspectRatio="xMidYMid slice"/><circle class="rim" r="${R - .3}"/><text class="ini" x="${R * .6}" y="${R * .85}">${esc(t.label)}</text>`
          : t.icon ? `<g transform="scale(${(R * .9 / 12).toFixed(3)}) translate(-12 -12)" class="ico">${t.icon}</g><text class="ini" x="${R * .55}" y="${R * .85}">${esc(t.label)}</text>` : `<text class="mlab" y="${R * .3}" style="font-size:${Math.min(2.6, R * .8)}px">${esc(t.label)}</text>`}
        ${t.cond ? `<text class="cnd" y="${-R - .6}">${esc(t.cond)}</text>` : ''}${down ? `<path class="dead" d="M${-R * .6} ${-R * .6}L${R * .6} ${R * .6}M${R * .6} ${-R * .6}L${-R * .6} ${R * .6}"/>` : ''}${t.hidden ? `<text class="st" y="${R + 2}">Hidden</text>` : ''}<title>${esc(t.name)}${t.status ? ' · ' + esc(t.status) : ''}${t.cond ? ' · ' + esc(t.cond) : ''}</title></g>`;
    }).join('');
    // While dragging: a line from where the move is measured from, and how far, against the hero's speed on their turn.
    const st = sel && live.find(x => x.id === sel);
    let over = '';
    if (b.from && myFightTurn() && b.from.id === o.me) over += `<circle class="bmstart" cx="${b.from.x}" cy="${b.from.y}" r="1.2"/>`;
    if (drag) {
      const t = live.find(x => x.id === drag!.id), o0 = player && b.from?.id === drag.id ? b.from : { x: drag.sx, y: drag.sy };
      const counts = player ? myFightTurn() : !!S.encounter.on && t?.kind === 'hero';
      const d = ftLabel(feet(o0.x, o0.y, drag.x, drag.y)), far = counts && !!t?.speed && d > t.speed;
      over += `<g class="bmdrag${far ? ' far' : ''}"><line x1="${o0.x}" y1="${o0.y}" x2="${drag.x}" y2="${drag.y}"/><text x="${drag.x}" y="${drag.y - (t?.s || 5) / 2 - 1.2}">${d} ft${counts && t?.speed ? ` of ${t.speed}` : ''}</text></g>`;
    }
    if (st && range) over += `<g class="bmrange"><circle cx="${st.x}" cy="${st.y}" r="${range + st.s / 2}"/><text x="${st.x}" y="${st.y - range - st.s / 2 - .8}">${range} ft</text></g>`;
    L('bmover').innerHTML = over;
    if (tv) return;
    // The bar under the map
    const selEl = q<HTMLElement>('bmsel')!;
    selEl.hidden = !st && !many.size;
    if (many.size) selEl.innerHTML = `<b>${many.size} picked</b> <button type="button" data-hideall="0">Reveal them to the table</button> <button type="button" data-hideall="1">Hide them from the table</button> <button type="button" data-unpick>Clear picks</button>`;
    else if (st) selEl.innerHTML = `<b>${esc(st.name)}</b> near ${sq(st.x, st.y)} · Range: ${[5, 10, 30, 60, 120].map(r => `<button type="button" data-range="${r}" aria-pressed="${range === r}">${r}</button>`).join('')}${dm ? ` · Size: ${[5, 10, 15].map(z => `<button type="button" data-size="${z}" aria-pressed="${st.s === z}">${z}</button>`).join('')}` : ''}${dm && st.kind !== 'hero' ? ` <button type="button" data-hide="${st.hidden ? 0 : 1}">${st.hidden ? 'Reveal to the table' : 'Hide from the table'}</button>` : ''}${dm ? tpls.filter(x => x !== placing?.t).map(x => ` <button type="button" data-tin="${esc(x.id)}" aria-pressed="${inTpl(x, st)}">In ${esc(x.label)}</button>`).join('') : ''}`;
    const why = player ? blocked() : '';
    q<HTMLElement>('bmtip')!.textContent = tip || (placing ? `Tap the map to place ${placing.def.name}${placing.def.shape === 'cone' || placing.def.shape === 'line' ? ': drag to aim it from ' + (dm && !sel ? 'where you press' : 'the caster') : ''}.`
      : dm ? 'Drag any token. Drag on empty map to measure. Shift-click monsters to pick several. Middle-drag or two fingers to move the view, wheel to zoom.'
      : why ? `${why} Drag on the map to measure.`
      : `Drag your hero to move${myFightTurn() ? ` (up to ${toks.find(x => x.mine)?.speed || 30} ft this turn)` : ''}. Drag on empty map to measure. Two fingers move the view. Tap a token for range circles.`);
    const pp = q<HTMLElement>('bmpp');
    if (pp) { const hs = Object.values(S.members).filter(m => m.hero).sort((x, y) => y.pp - x.pp); pp.innerHTML = hs.length ? `<h4>Passive Perception</h4><ul>${hs.map(m => `<li><span>${esc(m.hero)}</span><b>${m.pp}</b></li>`).join('')}</ul>` : ''; }
    const pm = q<HTMLElement>('bmpm');
    if (pm) { const back = (b.undo || []).map(id => toks.find(t => t.id === id)).filter((t): t is Tok => !!t); pm.hidden = !back.length; pm.innerHTML = back.map(t => `<button type="button" data-bundo="${esc(t.id)}">Undo ${esc(t.name)}'s move</button>`).join(''); }
    q<HTMLElement>('bmtlist')!.innerHTML = b.tpl.filter(t => dm || t.by === o.me).map(t => `<button type="button" data-tdel="${esc(t.id)}" aria-label="Remove ${esc(t.label)}">${esc(t.label)} ×</button>`).join('');
    const ls = box.querySelector('.bmlist .chips'); if (ls) ls.innerHTML = live.map(t => `<button type="button" data-pick="${esc(t.id)}" aria-pressed="${t.id === sel || many.has(t.id)}">${esc(t.name)}${t.cond ? ` (${esc(t.cond)})` : ''}: near ${sq(t.x, t.y)}</button>`).join('');
  };

  /* ---- sending ---- */
  /** A player's move: sent once the last one is far enough behind it, then shown as asked until the DM's device answers. */
  const ask = (x: number, y: number) => {
    const me = toks.find(t => t.mine); if (!me) return;
    const from = S?.battle.from?.id === o.me ? S!.battle.from! : me;
    asked = { x: r1(x), y: r1(y), far: myFightTurn() && ftLabel(feet(from.x, from.y, x, y)) > (me.speed || 30) };
    const go = () => { sentAt = Date.now(); o.send?.({ t: 'move', x: asked!.x, y: asked!.y }); };
    clearTimeout(askT);
    const wait = Math.max(0, sentAt + MOVE_GAP + 60 - Date.now());
    askT = setTimeout(() => {
      if (asked) go();
      // No answer: the DM's device didn't take it (too far, not your turn, locked). The hero goes back.
      askT = setTimeout(() => { if (!asked) return; tip = asked.far ? `That's further than your speed this turn, so ${toks.find(t => t.mine)?.name || 'your hero'} stays put.` : 'That move didn\'t go through. Try again.'; asked = null; draw(); }, 2500);
    }, wait);
  };
  const sendMove = (id: string, x: number, y: number, fin?: { x: number; y: number }) => {
    if (dm) o.dm?.({ t: 'bmove', id, x: r1(x), y: r1(y), ...(fin ? { fin } : {}) });
    else if (fin) ask(x, y);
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
    const p = toFeet(e); down = p; tip = '';
    svg.setPointerCapture(e.pointerId);
    if (dm && fogMode) { paint = fogOf(); dab(p); draw(); return; }
    if (placing) { placing.t = aim(p, p); draw(); return; }
    const el = (e.target as Element).closest<SVGGElement>('[data-id]'), t = el && toks.find(x => x.id === el.dataset.id);
    if (t && dm && e.shiftKey) { if (sel && !many.size) many.add(sel); sel = ''; if (!many.delete(t.id)) many.add(t.id); draw(); return; }
    many.clear();
    if (t && canMove(t)) { const at = t.mine && asked ? asked : t; drag = { id: t.id, sx: at.x, sy: at.y, x: at.x, y: at.y, moved: false, sent: 0 }; return; }
    if (t) { if (t.mine) tip = blocked(); sel = sel === t.id ? '' : t.id; draw(); return; }
    ruler = { x1: r1(p.x), y1: r1(p.y), x2: r1(p.x), y2: r1(p.y) };
  });
  svg.addEventListener('pointermove', e => {
    if (pan) { const r = svg.getBoundingClientRect(), f = Math.max(pan.vb.w / r.width, pan.vb.h / r.height); vb = { ...pan.vb, x: pan.vb.x - (e.clientX - pan.x) * f, y: pan.vb.y - (e.clientY - pan.y) * f }; setVb(); return; }
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()], r = svg.getBoundingClientRect(), k = grid();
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
      if (d.moved) { const t = toks.find(x => x.id === d.id); if (t && dm) { t.x = d.x; t.y = d.y; } sendMove(d.id, d.x, d.y, { x: d.sx, y: d.sy }); }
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
  // Arrow keys move the picked token 5 ft (the list under the map picks one). A player's steps go as one move.
  svg.addEventListener('keydown', e => {
    const t = toks.find(x => x.id === sel), d = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] } as Record<string, number[]>)[e.key];
    if (!t || !d) return;
    if (!canMove(t)) { if (t.mine) { tip = blocked(); draw(); } return; }
    e.preventDefault();
    if (dm) { sendMove(t.id, t.x + d[0], t.y + d[1], { x: t.x, y: t.y }); t.x += d[0]; t.y += d[1]; draw(); return; }
    const at = asked || t; ask(at.x + d[0], at.y + d[1]); tip = ''; draw();
  });

  /* ---- the bar ---- */
  box.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b || !S) return;
    if (b.dataset.z) zoom(b.dataset.z === '1' ? 1.4 : 1 / 1.4);
    else if (b.classList.contains('bmme')) centreOnMe();
    else if (b.classList.contains('bmfit')) fit();
    else if (b.classList.contains('bmundo') && S.battle.last) { const l = S.battle.last; o.dm?.({ t: 'bmove', id: l.id, x: l.x, y: l.y }); }
    else if (b.dataset.bundo) o.dm?.({ t: 'bundo', id: b.dataset.bundo });
    else if (b.classList.contains('bmrclear')) o.dm?.({ t: 'bruler', r: null });
    else if (b.classList.contains('bmfogall')) sendFog(fogOf().map(() => '1'), 'Fogged the whole map');
    else if (b.classList.contains('bmfogclr')) sendFog([], 'Cleared the fog');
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
    if (el.classList.contains('bmscene')) { const k = el.value, sc = scenes[k] || BLANK; o.dm?.({ t: 'battle', scene: k, art: sc.img || '', w: sc.w, h: sc.h, label: `Moved the battle map to ${sc.n}` }); }
    else if (el.classList.contains('bmshow')) o.dm?.({ t: 'battle', show: (el as HTMLInputElement).checked });
    else if (el.classList.contains('bmlock')) o.dm?.({ t: 'battle', locked: (el as HTMLInputElement).checked });
    else if (el.classList.contains('bmsnap')) snap = (el as HTMLInputElement).checked;
    else if (el.classList.contains('bmfogm')) { fogMode = el.value; svg.classList.toggle('fogging', !!fogMode); }
    else if (el.classList.contains('bmbrush')) brush = +el.value;
    else if (el.classList.contains('bmpin')) pin = (el as HTMLInputElement).checked;
    else if (el.classList.contains('bmtpl') || el.classList.contains('bmsize')) {
      const v = q<HTMLSelectElement>('bmtpl')!.value, gen = v.startsWith('g'), list = gen ? GENERIC : v.startsWith('h') ? myTpls() : v.startsWith('m') ? o.dmTemplates || [] : TEMPLATES, def = v ? list[+v.slice(1)] : null;
      q<HTMLElement>('bmsz')!.hidden = !gen;
      placing = def ? { def: gen ? { ...def, size: Math.max(5, Math.min(120, +q<HTMLInputElement>('bmsize')!.value || def.size)) } : def } : null;
      draw();
    }
  });
  const has = (item: string) => !!S?.shown.items.some(i => i?.id === item);
  const myTpls = () => { const m = o.me && S?.members[o.me]; return m && m.hero ? heroTemplates(m.hero, has) : []; };
  let tplKey = '';
  const fillTpls = () => {
    const s = q<HTMLSelectElement>('bmtpl'); if (!s) return;
    const mine = myTpls(), key = dm ? 'dm' : mine.map(t => t.name).join();
    if (key === tplKey) return; tplKey = key;
    s.innerHTML = `<option value="">Template…</option>${dm ? `<optgroup label="Spells and effects">${tplOpts(TEMPLATES, 't')}</optgroup>${o.dmTemplates?.length ? `<optgroup label="Monsters">${tplOpts(o.dmTemplates, 'm')}</optgroup>` : ''}` : mine.length ? `<optgroup label="Your spells">${tplOpts(mine, 'h')}</optgroup>` : ''}<optgroup label="Any shape (type the size)">${GENERIC.map((t, i) => `<option value="g${i}">${t.name}</option>`).join('')}</optgroup>`;
  };

  return {
    fit,
    update(s) {
      if (S && S.battle.scene !== s.battle.scene) autoSent.clear();   // a new scene: everyone takes its starting places
      S = s; toks = tokensOf(s, o.me, dm ? scenes[s.battle.scene] || BLANK : undefined);
      // The DM's device has answered a move this phone asked for: it took it, or it moved the hero somewhere else.
      const mine = toks.find(t => t.mine);
      if (asked && mine && Math.abs(mine.x - asked.x) < .05 && Math.abs(mine.y - asked.y) < .05) { asked = null; clearTimeout(askT); }
      if (dm) {
        const set = (c: string, on: boolean) => { const el = q<HTMLInputElement>(c); if (el) el.checked = on; };
        set('bmshow', s.battle.show); set('bmlock', s.battle.locked);
        const scn = q<HTMLSelectElement>('bmscene'); if (scn && document.activeElement !== scn) scn.value = scenes[s.battle.scene] ? s.battle.scene : 'blank';
        const und = q<HTMLButtonElement>('bmundo'); if (und) und.disabled = !s.battle.last;
        // New tokens get a place (and Large monsters their size) from the DM's device, which is the one that keeps it.
        const fresh = toks.filter(t => !t.placed && !autoSent.has(t.id));
        if (fresh.length) setTimeout(() => {
          // Where they start on the scene as it is by now (a fight's scene may have changed since).
          const cur = tokensOf(S!, o.me, scenes[S!.battle.scene] || BLANK), ref = (id: string) => S!.encounter.list.find(c => c.id === id)?.ref;
          for (const t of fresh.map(f => cur.find(x => x.id === f.id)).filter((x): x is Tok => !!x && !x.placed)) { autoSent.add(t.id); const z = t.kind !== 'hero' ? o.sizeOf?.(ref(t.id)) || 5 : 5; o.dm?.({ t: 'bmove', id: t.id, x: t.x + (z - 5) / 2, y: t.y + (z - 5) / 2, ...(z !== 5 ? { s: z } : {}) }); }
        });
      }
      fillTpls();
      if (!drag) draw();
    }
  };
}
