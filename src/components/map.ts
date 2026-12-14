/** The road-north map with mist that lifts act by act and a lantern token that walks the road. Ported from the artifact. */
import type { Campaign } from '../campaigns/types';
import { reduceMotion } from '../lib/dom';

export interface MapView { setAct(a: number, instant?: boolean): void; /** Which place names show (the DM's reveal switches). */ labels(shown: (i: number) => boolean): void; el: HTMLElement }

export function mountMap(box: HTMLElement, c: Campaign): MapView {
  box.classList.add('map');
  box.innerHTML = c.mapSvg + `<div class="lbls">${c.labels.map((l, i) => `<div class="lbl" data-l="${i}" style="left:${l.x}%;top:${l.y}%">${l.t}</div>`).join('')}</div>`;
  // ids inside the SVG are shared by every copy on the page, so scope lookups to this box
  c.decorateMap(box);
  const q = <T extends Element>(s: string) => box.querySelector(s) as T;
  const road = q<SVGPathElement>('#road'), trail = q<SVGPathElement>('#trail'), tok = q<SVGGElement>('#tok'), tg = q<SVGCircleElement>('#tokGlow');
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
  let act = 0;
  return {
    el: box,
    setAct(a, instant) {
      const A = c.acts[a]; if (!A) return;
      const first = act === 0; if (a === act) return; act = a;
      box.querySelectorAll<SVGGElement>('.mz').forEach(g => g.style.opacity = a >= +g.dataset.c! ? '0' : '1');
      // Painted pieces that are spoilers until their act (the tower) only get their picture then.
      box.querySelectorAll<SVGImageElement>('image[data-at]').forEach(i => { if (a >= +i.dataset.at! && i.dataset.href) { i.setAttribute('href', i.dataset.href); delete i.dataset.href; } });
      box.querySelectorAll<HTMLElement>('.lbl').forEach(l => l.classList.toggle('off', a < c.labels[+l.dataset.l!].a));
      q('.townGlow')?.setAttribute('opacity', a >= 5 ? '.95' : '.25');
      instant || first ? place(A.p) : moveTo(A.p);
    },
    labels(shown) { box.querySelectorAll<HTMLElement>('.lbl').forEach(l => l.classList.toggle('off', !shown(+l.dataset.l!))); }
  };
}
