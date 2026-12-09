/**
 * First-visit walkthrough: a spotlight that dims the page, rings one control at a time, and explains it in a card.
 * It's a modal <dialog> (the page behind is inert, Esc skips, focus comes back afterwards), shown once per screen
 * and replayable from the Help button.
 */
import { esc } from '../lib/dom';
import { store } from '../lib/store';

export interface Step {
  /** CSS selector for the control to ring. Leave it out for a centred card. */
  el?: string;
  title: string;
  text: string;
  /** Skip this step when the control isn't on screen (instead of showing a centred card). */
  optional?: boolean;
  /** The tour version that added this card. Returning visitors see only cards newer than the tour they saw. */
  since?: number;
}

const visible = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};
const find = (sel?: string) => sel ? [...document.querySelectorAll(sel)].find(visible) || null : null;
/** The version of this screen's tour this device has seen (0: never). */
const seenVersion = (id: string) => Number(store.get<number>('tour:' + id, 0)) || 0;

let open: HTMLDialogElement | null = null;

export function runTour(id: string, all: Step[], version = 1): Promise<void> {
  if (open) return Promise.resolve();
  const steps = all.filter(s => !s.optional || find(s.el));
  if (!steps.length) return Promise.resolve();
  const dlg = document.createElement('dialog');
  dlg.className = 'tour';
  dlg.setAttribute('aria-labelledby', 'tourTitle');
  dlg.setAttribute('aria-describedby', 'tourText');
  dlg.innerHTML = `<div class="tourhole" aria-hidden="true"></div>
    <section class="tourcard">
      <div class="tourk"></div>
      <h2 id="tourTitle"></h2>
      <p id="tourText"></p>
      <div class="tourb"><button type="button" class="tourskip">Skip the tour</button><span class="sp"></span><button type="button" class="tourback">Back</button><button type="button" class="tournext pri">Next</button></div>
    </section>`;
  document.body.appendChild(dlg);
  open = dlg;
  const hole = dlg.querySelector<HTMLElement>('.tourhole')!, card = dlg.querySelector<HTMLElement>('.tourcard')!;
  const back = dlg.querySelector<HTMLButtonElement>('.tourback')!, next = dlg.querySelector<HTMLButtonElement>('.tournext')!;
  let i = 0, target: HTMLElement | null = null, raf = 0, token = 0;

  const place = () => {
    const vw = innerWidth, vh = innerHeight, m = 12;
    const cw = card.offsetWidth, ch = card.offsetHeight;
    if (!target || !visible(target)) {
      dlg.classList.add('nohole');
      card.style.left = `${Math.max(m, (vw - cw) / 2)}px`; card.style.top = `${Math.max(m, (vh - ch) / 2)}px`;
      return;
    }
    dlg.classList.remove('nohole');
    const r = target.getBoundingClientRect(), pad = 6;
    const box = { l: Math.max(4, r.left - pad), t: Math.max(4, r.top - pad), r: Math.min(vw - 4, r.right + pad), b: Math.min(vh - 4, r.bottom + pad) };
    Object.assign(hole.style, { left: `${box.l}px`, top: `${box.t}px`, width: `${Math.max(0, box.r - box.l)}px`, height: `${Math.max(0, box.b - box.t)}px` });
    // Below the control if it fits, else above, else beside it; on phones the card docks to whichever edge is further away.
    let left = Math.min(Math.max(m, r.left + r.width / 2 - cw / 2), vw - cw - m), top: number;
    if (vw < 600) top = (r.top + r.bottom) / 2 > vh / 2 ? m : vh - ch - m;
    else if (box.b + m + ch <= vh) top = box.b + m;
    else if (box.t - m - ch >= 0) top = box.t - m - ch;
    else {
      top = Math.min(Math.max(m, r.top + r.height / 2 - ch / 2), vh - ch - m);
      left = box.r + m + cw <= vw ? box.r + m : Math.max(m, box.l - m - cw);
    }
    card.style.left = `${left}px`; card.style.top = `${Math.max(m, top)}px`;
  };
  const follow = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };

  const show = async (n: number) => {
    i = n; const s = steps[i], me = ++token;
    target = find(s.el);
    dlg.querySelector('.tourk')!.textContent = `${i + 1} of ${steps.length}`;
    dlg.querySelector('#tourTitle')!.innerHTML = esc(s.title);
    dlg.querySelector('#tourText')!.innerHTML = esc(s.text);
    back.hidden = i === 0;
    next.textContent = i === steps.length - 1 ? 'Done' : 'Next';
    if (target) {
      // Bring it into view if it's off screen or under a sticky bar. An instant jump: the ring glides to it instead.
      const r = target.getBoundingClientRect();
      const under = [...document.querySelectorAll('.dmbar, .nav')].filter(e => !e.contains(target) && getComputedStyle(e).position === 'sticky');
      const topLimit = Math.max(0, ...under.map(e => e.getBoundingClientRect().bottom));
      if (r.top < topLimit + 4 || r.bottom > innerHeight - 4) {
        const room = innerHeight - topLimit;
        const y = r.height > room * 0.8 ? r.top - topLimit - 16 : r.top - topLimit - (room - r.height) / 2;
        window.scrollTo({ top: scrollY + y, behavior: 'instant' as ScrollBehavior });
        await new Promise(res => requestAnimationFrame(res));
        if (me !== token) return;
      }
    }
    place();
    next.focus();
  };

  return new Promise<void>(resolve => {
    const done = () => {
      store.set('tour:' + id, Math.max(version, seenVersion(id)));
      removeEventListener('resize', follow); removeEventListener('scroll', follow, true);
      if (dlg.open) dlg.close();
      dlg.remove(); open = null; resolve();
    };
    next.addEventListener('click', () => i < steps.length - 1 ? show(i + 1) : done());
    back.addEventListener('click', () => i > 0 && show(i - 1));
    dlg.querySelector('.tourskip')!.addEventListener('click', done);
    dlg.addEventListener('cancel', e => { e.preventDefault(); done(); });
    dlg.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' && !(e.target as HTMLElement).matches('input,textarea')) { e.preventDefault(); next.click(); }
      if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); back.click(); }
    });
    addEventListener('resize', follow); addEventListener('scroll', follow, true);
    dlg.showModal();
    show(0);
  });
}

/** Show the tour once, the first time this screen is opened on this device. */
export function firstVisit(id: string, steps: Step[], delay = 700, version = 1) {
  const seen = seenVersion(id);
  if (seen >= version) return;
  // Seen an older tour: only what's new since then.
  const fresh = steps.filter(s => (s.since || 1) > seen);
  const run = seen === 0 ? steps : [{ title: 'What\'s new', text: 'A few things have changed since you were last here. This short tour shows them; Help shows the whole tour again.' }, ...fresh];
  if (seen && !fresh.length) { store.set('tour:' + id, version); return; }
  setTimeout(() => { if (seenVersion(id) < version) runTour(id, run, version); }, delay);
}

/**
 * The "?" Help button and its little menu (Show me around / Read the user manual).
 * `newTab` keeps a live game screen open while the manual is read.
 */
export function helpButton(into: HTMLElement, id: string, steps: Step[], opts: { newTab?: boolean; cls?: string; version?: number } = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'helpbtn' + (opts.cls ? ' ' + opts.cls : '');
  b.setAttribute('popovertarget', 'helpmenu');
  b.setAttribute('aria-haspopup', 'true');
  b.innerHTML = '<span class="q" aria-hidden="true">?</span><span class="hl">Help</span>';
  b.setAttribute('aria-label', 'Help');
  const m = document.createElement('div');
  m.id = 'helpmenu';
  m.className = 'helpmenu';
  m.setAttribute('popover', '');
  m.innerHTML = `<button type="button" data-tour>Show me around</button><a href="#/help"${opts.newTab ? ' target="_blank" rel="noopener"' : ''}>Read the user manual</a>`;
  into.append(b, m);
  m.querySelector('[data-tour]')!.addEventListener('click', () => { m.hidePopover?.(); runTour(id, steps, opts.version || 1); });
  m.querySelector('a')!.addEventListener('click', () => m.hidePopover?.());
  // Older browsers without the Popover API: a plain toggle.
  if (!('popover' in HTMLElement.prototype)) {
    m.hidden = true;
    b.addEventListener('click', () => { m.hidden = !m.hidden; });
  }
  return b;
}
