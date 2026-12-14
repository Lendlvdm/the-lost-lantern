/** The road-north map with mist that lifts act by act and a lantern token that walks the road. Ported from the artifact. */
import type { ArtAsset, Campaign } from '../campaigns/types';
import { floorsOf, type Shown } from '../sync/state';
import { reduceMotion, esc } from '../lib/dom';

export interface MapView {
  setAct(a: number, instant?: boolean): void;
  /** Place names and the tower: only what the DM has revealed (see shownFor), so nothing else is ever on the page. */
  reveal(sh: Pick<Shown, 'labels' | 'floors' | 'someFloors' | 'art'>): void;
  el: HTMLElement;
}

/** A painted piece placed on the map by its anchor (frame units). */
export function placedImage(a: ArtAsset) {
  const an = a.anchor!, w = an.w, h = w * a.h / a.w;
  const x = an.origin === 'top-left' ? an.x : an.x - w / 2, y = an.origin === 'bottom-center' ? an.y - h : an.origin === 'center' ? an.y - h / 2 : an.y;
  return `<image href="${esc(a.src)}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
}

export function mountMap(box: HTMLElement, c: Campaign): MapView {
  box.classList.add('map');
  box.innerHTML = c.mapSvg + '<div class="lbls"></div>';
  // ids inside the SVG are shared by every copy on the page, so scope lookups to this box
  c.decorateMap(box);
  const q = <T extends Element>(s: string) => box.querySelector(s) as T;
  const road = q<SVGPathElement>('#road'), trail = q<SVGPathElement>('#trail'), tok = q<SVGGElement>('#tok'), tg = q<SVGCircleElement>('#tokGlow');
  // The tower: drawn in the vector map (hidden until revealed), or a painted piece that arrives with the reveal.
  const vecTower = q<SVGGElement>('#tower'), towerSlot = q<SVGGElement>('.maptower'), lbls = q<HTMLElement>('.lbls');
  if (vecTower) vecTower.style.display = 'none';
  const len = road.getTotalLength();
  trail.style.strokeDasharray = `${len} ${len}`;
  let cur = 0, raf = 0;
  const place = (p: number) => {
    const pt = road.getPointAtLength(p * len);
    tok.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
    tg.setAttribute('cx', String(pt.x)); tg.setAttribute('cy', String(pt.y));
    trail.style.strokeDashoffset = String(len - p * len);
    cur = p;
  };
  const moveTo = (p: number) => {
    cancelAnimationFrame(raf);
    if (reduceMotion()) return place(p);
    const from = cur, t0 = performance.now(), dur = 1400;
    const step = (now: number) => { const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; place(from + (p - from) * e); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  let act = 0, towerHtml = '', wanted = new Set<string>();
  return {
    el: box,
    setAct(a, instant) {
      const A = c.acts[a]; if (!A) return;
      const first = act === 0; if (a === act) return; act = a;
      box.querySelectorAll<SVGGElement>('.mz').forEach(g => g.style.opacity = a >= +g.dataset.c! ? '0' : '1');
      q('.townGlow')?.setAttribute('opacity', a >= 5 ? '.95' : '.25');
      instant || first ? place(A.p) : moveTo(A.p);
    },
    reveal(sh) {
      // Labels fade in and out; one that is hidden again leaves the page once it has faded.
      const want = new Map((sh.labels || []).map(l => [l.id, l]));
      wanted = new Set(want.keys());
      lbls.querySelectorAll<HTMLElement>('.lbl').forEach(el => {
        if (want.has(el.dataset.l!)) { el.classList.remove('off'); return; }
        if (el.classList.contains('off')) { el.remove(); return; }
        el.classList.add('off'); setTimeout(() => { if (el.classList.contains('off')) el.remove(); }, reduceMotion() ? 0 : 800);
      });
      for (const l of want.values()) {
        if (lbls.querySelector(`.lbl[data-l="${CSS.escape(l.id)}"]`)) continue;
        const el = document.createElement('div');
        el.className = 'lbl off'; el.dataset.l = l.id; el.textContent = l.t;
        el.style.left = `${+l.x || 0}%`; el.style.top = `${+l.y || 0}%`;
        lbls.append(el);
        requestAnimationFrame(() => requestAnimationFrame(() => { if (wanted.has(l.id)) el.classList.remove('off'); }));
      }
      if (vecTower) vecTower.style.display = floorsOf(sh) ? '' : 'none';
      const t = sh.art['map.tower'], html = t?.anchor ? placedImage(t) : '';
      if (towerSlot && html !== towerHtml) { towerSlot.innerHTML = html; towerHtml = html; }
    }
  };
}
