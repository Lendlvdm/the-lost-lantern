/**
 * Painted art from art packs (docs/asset-pack/), with the campaign's vector art as the fallback.
 * Every helper returns HTML for one spot in the app. If the slot isn't filled, it returns the vector version.
 *
 * Visibility: `public` art (c.art) can show at any time. Pictures of faces, items, handouts, endings and the tower
 * aren't in c.art at all: each arrives with the thing it belongs to once the DM reveals it (Shown.art, passed to
 * these helpers as `art`). `dm` art isn't in this module's reach either: it lives in art-pack-dm.ts, which only DM
 * code imports.
 */
import type { ArtAsset, ArtSet, Campaign, Face } from '../campaigns/types';
import { esc } from '../lib/dom';
import { floorsOf, type Shown } from '../sync/state';

type Img = { a: ArtAsset; cls?: string; alt?: string; lazy?: boolean; defer?: boolean; attrs?: string };

/** CSS custom properties for an asset's animation preset (the CSS in app.css reads them). */
function animVars(a: ArtAsset): string {
  const an = a.anim; if (!an) return '';
  const v: string[] = [];
  const n = (k: string) => typeof an[k] === 'number' ? an[k] as number : undefined;
  if (n('durationMs')) v.push(`--dur:${n('durationMs')}ms`);
  if (n('everyMs')) v.push(`--dur:${n('everyMs')}ms`);
  if (n('intensity') !== undefined) v.push(`--int:${n('intensity')}`);
  if (n('scale')) v.push(`--scale:${n('scale')}`);
  if (n('depth') !== undefined) v.push(`--depth:${n('depth')}`);
  if (an.preset === 'drift' && n('distance')) {
    const dir = an.direction === 'right' ? 1 : -1;
    if (an.wrap && a.frame) {
      // A seamless strip: move by one repeat, as a share of the strip's own width, then loop.
      const unitsWide = a.w / (a.h / a.frame.h);
      v.push(`--dx:${(dir * 100 * n('distance')! / unitsWide).toFixed(4)}%`);
    } else v.push(`--dx:${dir * n('distance')!}px`);
  }
  return v.join(';');
}

export function img({ a, cls = '', alt, lazy, defer, attrs = '' }: Img) {
  const preset = a.anim && a.anim.preset !== 'parallax' ? ` data-anim="${a.anim.preset}${a.anim.preset === 'drift' && a.anim.wrap ? '-wrap' : ''}"` : '';
  const style = animVars(a);
  return `<img class="${cls}" ${defer ? 'data-src' : 'src'}="${a.src}" width="${a.w}" height="${a.h}" alt="${esc(alt ?? a.alt)}" decoding="async"${lazy ? ' loading="lazy"' : ''}${preset}${style ? ` style="${style}"` : ''}${attrs}>`;
}

/** Give deferred (on-reveal) images inside `root` their real src. */
export function hydrate(root: ParentNode) {
  root.querySelectorAll<HTMLImageElement>('img[data-src]').forEach(i => { i.src = i.dataset.src!; i.removeAttribute('data-src'); });
}

export const heroSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ---------------- the night scene (page header, TV waiting screen) ---------------- */

export const sceneIsArt = (c: Campaign) => !!(c.art['scene.sky'] && c.art['scene.village']);

export function sceneHtml(c: Campaign, cls = 'scene') {
  if (!sceneIsArt(c)) return c.sceneSvg.replace('<svg ', `<svg class="${cls}" `);
  const A = c.art;
  const villageDepth = (A['scene.village']?.anim?.depth as number | undefined) ?? 0.6;
  const order = ['scene.sky', 'scene.far', 'scene.glow', 'scene.village', 'scene.mist', 'scene.front'];
  const layers = order.filter(s => A[s]).map(s => {
    const a = A[s]!;
    // The glow belongs to the lantern, so it moves with the village; the mist sits between village and front.
    const depth = s === 'scene.glow' ? villageDepth : s === 'scene.mist' ? 0.8 : (a.anim?.depth as number | undefined) ?? 0;
    return `<div class="layer" style="--depth:${depth};z-index:${a.z ?? 0}">${img({ a, alt: '', cls: s === 'scene.mist' ? 'wide' : '', attrs: s === 'scene.village' ? ' fetchpriority="high"' : '' })}</div>`;
  }).join('');
  return `<div class="${cls} sceneart" aria-hidden="true"><div class="stage">${layers}</div></div>`;
}

/** The vector scene is drawn partly by code; the painted one isn't. */
export function decorateSceneIn(c: Campaign, root: ParentNode) { if (!sceneIsArt(c)) c.decorateScene(root); }

/* ---------------- faces ---------------- */

/** A revealed face's picture (the face cards and the TV). `art` is what came with it (Shown.art). */
export function facePortrait(art: ArtSet, f: Face) {
  const por = art[`face.${f.id}.portrait`];
  if (!por) return f.svg ?? '';
  const blink = art[`face.${f.id}.blink`];
  return `<div class="fart">${img({ a: por, cls: 'por' })}${blink ? img({ a: blink, cls: 'blink', alt: '' }) : ''}</div>`;
}

/** A small round picture of a revealed face. */
export function faceAvatar(art: ArtSet, f: Face) {
  const a = art[`face.${f.id}.avatar`];
  return a ? img({ a, alt: '' }) : (f.svg ?? '').replace(/viewBox="[^"]*"/, 'viewBox="52 32 96 96"');
}

/**
 * The block that stands in for anything not revealed yet (a face, an item, a handout, the tower): the same for
 * all of them, with no name, identifying picture or hint of when it comes, so it gives nothing away.
 */
export const undiscovered = (cls = '') => `<div class="undiscovered${cls ? ' ' + cls : ''}"><span class="mist" aria-hidden="true"></span><p>Not discovered yet</p></div>`;

/* ---------------- items, papers, tower ---------------- */

export function itemPicture(c: Campaign, art: ArtSet, id: string, fallback = '') {
  const a = art[`item.${id}`];
  if (!a) return id === 'shard' ? c.shardSvg : fallback;
  const glow = art[`item.${id}.glow`];
  return `<div class="itemart">${glow ? img({ a: glow, cls: 'glow', alt: '' }) : ''}${img({ a, cls: 'itempic' })}</div>`;
}

/** A handout on its own painted page, with the text in the page's blank area; null if there's no art. */
export function handoutPage(art: ArtSet, h: { id: string; name: string; text: string }, cls = '') {
  const a = art[`handout.${h.id}`];
  if (!a) return null;
  const tb = a.textBox || { x: 10, y: 10, w: 80, h: 80 };
  return `<div class="handpage ${cls}" style="aspect-ratio:${a.w}/${a.h}">${img({ a, cls: 'bg' })}<div class="tx" style="left:${tb.x}%;top:${tb.y}%;width:${tb.w}%;height:${tb.h}%"><h3>${esc(h.name)}</h3><blockquote>${h.text}</blockquote></div></div>`;
}

/** The inside of a `.tw` box: the cut-away tower. Its painted art only arrives once the tower is revealed. */
export function towerInner(c: Campaign, art: ArtSet, open: boolean) {
  const cut = art['tower.cutaway'];
  if (!cut) return c.towerSvg;
  const glow = art['tower.glow'], fog = art['tower.fog'];
  return `<div class="towerart">${img({ a: cut, cls: 'cut', defer: !open })}${glow ? img({ a: glow, cls: 'glow', alt: '', defer: !open }) : ''}${fog ? img({ a: fog, cls: 'towerfog', alt: '' }) : '<div class="towerfog plain"></div>'}</div>`;
}

/**
 * The tower's floors that are revealed, top first. Where floors are still hidden (above, below or between them), one
 * "Not discovered yet" row stands for each run of them, without saying how many. The drawing stays in the mist until
 * every floor is revealed: it shows them all.
 */
export function floorsList(sh: Pick<Shown, 'floors' | 'someFloors' | 'moreFloors' | 'hiddenAt'>, art: ArtSet) {
  const fl = floorsOf(sh) || [], at = new Set(sh.hiddenAt ?? (sh.moreFloors ? [0] : []));
  const hid = `<li class="hid"><b aria-hidden="true">?</b><div>Not discovered yet</div></li>`;
  return `<ol class="floors">${fl.map((f, i) => {
    const pic = art['tower.floor.' + f.n];
    return `${at.has(i) ? hid : ''}<li><b>${esc(f.n)}</b><div>${esc(f.t)}<span>${esc(f.d)}</span></div>${pic ? img({ a: pic, cls: 'floorpic' }) : ''}</li>`;
  }).join('')}${at.has(fl.length) ? hid : ''}</ol>`;
}
/** The whole tower is revealed: its drawing comes out of the mist. */
export const towerOpen = (sh: Pick<Shown, 'floors' | 'someFloors' | 'moreFloors'>) => !!floorsOf(sh) && !sh.moreFloors;

/** Show or hide the tower's fog, whichever art is in use. */
export function setTowerOpen(root: ParentNode, open: boolean) {
  const vec = root.querySelector<SVGGElement>('#towerFog');
  if (vec) vec.style.opacity = open ? '0' : '1';
  const art = root.querySelector<HTMLElement>('.towerart');
  if (art) { art.classList.toggle('open', open); if (open) hydrate(art); }
}

/* ---------------- heroes ---------------- */

export const heroToken = (c: Campaign, name: string) => c.art[`hero.${heroSlug(name)}.token`];
export const heroPortrait = (c: Campaign, name: string) => c.art[`hero.${heroSlug(name)}.portrait`];

/** A round hero picture, or the class icon (a 24×24 stroke icon) if there's no token. */
export function heroBadge(c: Campaign, name: string, icon: string, cls = '') {
  const t = heroToken(c, name);
  return t ? img({ a: t, cls: `tok ${cls}`, alt: '' }) : `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`;
}

/* ---------------- whole-page touches ---------------- */

/** Shared textures, as CSS variables the stylesheet picks up. */
export function applyArtVars(c: Campaign) {
  const s = document.documentElement.style;
  const p = c.art['paper.parchment'], g = c.art['ui.grain'];
  const mist = c.art['ui.undiscovered'];
  if (p) { s.setProperty('--art-parchment', `url("${p.src}")`); document.documentElement.classList.add('has-parchment'); }
  if (g) { s.setProperty('--art-grain', `url("${g.src}")`); document.documentElement.classList.add('grain'); }
  s.setProperty('--art-undiscovered', mist ? `url("${mist.src}")` : '');
}

/**
 * Fetch the pictures this kind of screen can ever show, quietly, soon after it opens, so the service worker has
 * them when the internet isn't there. Each screen takes only its own: a phone at the table never shows the TV's
 * backdrops, the big d20 or the title scene, and opens hero portraits one at a time; the DM's screen shows tokens
 * and little else. Pictures the party hasn't found yet are fetched but not shown (as before, when every device
 * downloaded everything).
 */
export function warmArt(c: Campaign, role: 'player' | 'tv' | 'solo' | 'dm') {
  // Pictures of things the DM reveals are never fetched up front (and aren't in c.art): see warmRevealed.
  const secret = /^(face|item|handout|ending|tower)\./;
  const skip: RegExp[] = role === 'player' ? [/^act\.\d\.backdrop$/, /^ui\.d20$/, /^scene\./, /^hero\..*\.portrait$/, secret]
    : role === 'solo' ? [/^act\.\d\.backdrop$/, /^ui\.d20$/, /^ending\./, secret]
    : role === 'dm' ? [/^(?!hero\..*\.token$)/] : [secret];
  const urls = Object.entries(c.art).filter(([k, a]) => a && !skip.some(r => r.test(k))).map(([, a]) => a!.src).filter(u => !u.startsWith('data:'));   // tiny ones are already inside the code
  const go = () => urls.forEach(u => fetch(u, { priority: 'low' } as RequestInit).catch(() => { /* offline: next time */ }));
  const idle = () => { if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 8000 }); else setTimeout(go, 4000); };
  whenControlled(idle);
}

/**
 * Run `fn` once the service worker is in charge of this page, or what it fetches wouldn't be kept (on a first visit
 * that takes a few seconds). If there is none, or it never takes over, run it anyway: the browser's own cache helps.
 */
function whenControlled(fn: () => void) {
  const sw = navigator.serviceWorker;
  if (!sw || sw.controller) fn();
  else { let done = false; const once = () => { if (!done) { done = true; fn(); } }; sw.addEventListener('controllerchange', once, { once: true }); setTimeout(once, 12000); }
}

/**
 * The DM's code (assets/dm-*) isn't in the up-front download, so phones never carry the guide. The DM's device keeps
 * its own copy for offline play by fetching what this page loaded again once the service worker can keep it.
 */
export function warmDmCode() {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  // Unlike pictures, there's no point fetching before the worker is in charge: nothing else would keep the code.
  // If it never takes over (a hard reload), the next visit does this; a new version fetches it as it installs.
  const go = () => performance.getEntriesByType('resource').map(e => e.name)
    .filter(u => /^\/assets\/dm-[^/]*\.(js|css)$/.test(new URL(u).pathname))
    .forEach(u => fetch(u, { priority: 'low' } as RequestInit).catch(() => { /* offline: next time */ }));
  if (sw.controller) go(); else sw.addEventListener('controllerchange', go, { once: true });
}

const warmed = new Set<string>();
/** Fetch the pictures of what has just been revealed (Shown.art), once each, so they are kept for offline play. */
export function warmRevealed(art: ArtSet) {
  for (const a of Object.values(art)) {
    const u = a?.src;
    if (!u || u.startsWith('data:') || warmed.has(u)) continue;
    warmed.add(u);
    fetch(u, { priority: 'low' } as RequestInit).catch(() => warmed.delete(u));   // offline: try again next time
  }
}
