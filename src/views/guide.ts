/**
 * The DM's guide as a run sheet: one tab per act, each act one numbered list of steps. Every step carries
 * what to do, the read-aloud text it uses (titled, with Show on TV), its buttons and its rolls, and can be
 * ticked off. The next step to run is highlighted. DM-only (imported by views/dm.ts).
 *
 * Buttons use the same data attributes as the chips under Live and Tools, so the DM view handles them in one place.
 * The guide also keeps its own place: using a step ticks the ones before it, ending a fight ticks its step, and the
 * button at the end of an act moves the party on.
 */
import type { ActGuide, Campaign, DmCampaign, DmGuide, GuideAction, GuideStep } from '../campaigns/types';
import type { GameState } from '../sync/state';
import { esc } from '../lib/dom';
import { store } from '../lib/store';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'Dawn'];
export const stepId = (act: number, i: number) => `${act}.${i + 1}`;

function actionHtml(c: DmCampaign, g: DmGuide, a: GuideAction) {
  switch (a.do) {
    case 'act': return `<button class="goact" data-go="${a.act}">${a.act === 5 ? 'Show dawn on the map' : `Move the party to Act ${ROMAN[a.act]} on the map`}</button>`;
    case 'face': { const f = c.faces.find(x => x.id === a.id); return f ? `<button data-spot="face:${f.id}">Show ${esc(f.name)} on the TV</button>` : ''; }
    case 'item': { const it = c.items.find(x => x.id === a.id); return it ? `<button data-give="${it.id}">${a.label ? esc(a.label) : `Bram gives: ${esc(it.name)}`}</button>` : ''; }
    case 'shop': { const sh = g.shops?.find(x => x.id === a.id); return sh ? `<button class="shopb" data-shop="${esc(sh.id)}" aria-haspopup="dialog">${esc(sh.button)}…</button>` : ''; }
    case 'handout': { const h = c.handouts.find(x => x.id === a.id); return h ? `<button data-handout="${h.id}">Show ${esc(h.name)} on the TV</button>` : ''; }
    case 'tower': return '<button data-spot="tower:tower">Show the tower on the TV</button>';
    case 'floor': { const f = c.floors.find(x => x.n === a.n); return f ? `<button data-floor="${f.n}">Show floor ${f.n} on the TV: ${esc(f.t)}</button>` : ''; }
    case 'fight': { const i = g.encounters.findIndex(x => x.name === a.name); return i < 0 ? '' : `<button class="fight" data-setup="${i}" title="Adds the monsters and the heroes, asks everyone for initiative, and starts when they have rolled">Start the fight: ${esc(a.name)}</button>`; }
    case 'talk': return '<button data-chal="1">Start the talk with Morwen</button>';
    case 'bond': return `<button class="bond" data-bond="${esc(a.id)}" aria-pressed="false">${esc(a.label)}</button>`;
  }
}

function stepHtml(c: DmCampaign, g: DmGuide, act: ActGuide, s: GuideStep, i: number, n: number) {
  const id = stepId(act.act, i);
  const read = (s.read || []).map(r => `<div class="rabox"><div class="rah"><b>Read aloud: ${esc(r.title)}</b><button class="ontv" data-title="${esc(r.title)}" data-text="${esc(r.text)}">Show on TV</button></div><blockquote class="ra">${esc(r.text)}</blockquote></div>`).join('');
  const rolls = (s.rolls || []).map(r => {
    const k = r.ask ? g.rolls.findIndex(p => p.act === act.act && p.label === r.ask) : -1;
    return `<div class="rollrow"><div><b>${esc(r.moment)}</b><span>${esc(r.roll)}${r.dc !== 'none' ? ` · DC ${esc(r.dc)}` : ''}</span><em>${esc(r.what)}</em>${r.note ? `<small>${esc(r.note)}</small>` : ''}</div>${k >= 0 ? `<button data-req="${k}">Ask for it</button><div class="rwho" hidden></div><div class="rres" data-rres="${k}" hidden></div>` : ''}</div>`;
  }).join('');
  const actions = (s.actions || []).map(a => actionHtml(c, g, a)).filter(Boolean).join('');
  // One button that offers every player the step's rolls to choose from (the festival's three games)
  const pick = s.pick ? `<div class="pickrow"><button class="pri" data-pick="${id}" data-label="${esc(s.pick.button)}">${esc(s.pick.button)}</button><div class="rres" data-rres-pick="${esc(s.pick.label)}" hidden></div></div>` : '';
  // Lines to say in someone's voice: each is a small read-aloud that goes on the TV in their name.
  const says = (s.says || []).map(v => `<details class="saybox autofold"><summary>What ${esc(v.who)} says</summary>${v.lines.map(l => `<div class="sayl"><q>${esc(l)}</q><button class="ontv" data-title="${esc(v.who)}" data-text="${esc(l)}">Show on TV</button></div>`).join('')}</details>`).join('');
  const endings = s.endings ? `<div class="endlist">${c.endings.map(e => `<div class="endrow"><div><b>${esc(e.name)}</b><p>${esc(e.text)}</p></div><button data-end="${e.id}">Show this ending</button></div>`).join('')}</div>` : '';
  const notes = (s.notes || []).map(x => `<div class="box${x.warn ? ' warn' : ''}">${x.html}</div>`).join('')
    + (s.app?.length ? `<details class="appn autofold"><summary>What the app does here</summary>${s.app.map(h => `<div class="box app">${h}</div>`).join('')}</details>` : '');
  const details = s.details ? `<details class="sbx"><summary>${esc(s.details.summary)}</summary><div class="sb">${s.details.html}</div></details>` : '';
  // Hidden until that hero is at the table (see updateGuide), so the DM only reads what applies tonight.
  const hooks = (s.hooks || []).map(h => `<div class="hook" data-hook="${esc(h.hero)}" hidden><b>${esc(h.hero)}<span class="hkp"></span></b><p>${esc(h.text)}</p></div>`).join('');
  return `<li class="stepc${s.sub ? ' sub' : ''}" data-step="${id}">
    <div class="sh">
      <button class="tick" data-tick="${id}" aria-pressed="false" aria-label="Mark step ${s.sub ? '' : n + ' '}done"><span aria-hidden="true"></span></button>
      <h4>${s.sub ? '' : `<span class="no">${n}</span>`}${esc(s.title)}</h4>
      <span class="here">You are here</span>
      ${s.min ? `<span class="tm">${s.min} min</span>` : ''}
    </div>
    <div class="sbody">
      <p class="what">${s.text}</p>
      ${actions ? `<div class="sacts">${actions}</div>` : ''}
      ${read}${says}${pick}${rolls}${endings}
      ${hooks ? `<details class="hooks" hidden><summary></summary>${hooks}</details>` : ''}
      ${notes}${details}
    </div>
  </li>`;
}

/** The whole guide: the secret, the act tabs and one run sheet per act. */
export function guideHtml(c: DmCampaign, g: DmGuide) {
  const tabs = g.acts.map((a, i) => `<button role="tab" id="t${i + 1}" aria-controls="p${i + 1}" aria-selected="${i === 0}">${esc(a.tab)}<small class="prog"></small></button>`).join('');
  const panels = g.acts.map((a, i) => {
    let n = 0;
    const steps = a.steps.map((s, k) => stepHtml(c, g, a, s, k, s.sub ? n : ++n)).join('');
    return `<div class="panel" role="tabpanel" id="p${i + 1}" aria-labelledby="t${i + 1}">
      <div class="phead"><h3>${esc(a.title)}</h3><span class="clock">${a.minutes} minutes</span></div>
      <p class="goal">${/^[A-Z]/.test(a.goal) ? a.goal : `<b>By the end of this act:</b> ${a.goal}`}</p>
      <ol class="run">${steps}</ol>
      ${a.next ? `<div class="nextact"><p class="next">${esc(a.next.text)}</p><button class="pri" data-tab="${a.next.tab}" title="${a.next.tab <= 4 ? 'Ticks this act off and moves the party on: the map, the TV and every phone follow' : 'Opens the endings'}">${esc(a.next.label)}<span aria-hidden="true"> →</span></button></div>` : ''}
    </div>`;
  }).join('');
  return g.secretHtml + `<div class="tabs" role="tablist" aria-label="Acts">${tabs}</div>${panels}`;
}

/* ---- progress: ticked steps, saved on the DM's device for this game (a restart starts afresh) ---- */
const key = (c: Campaign, s: GameState) => `guideDone:${c.id}:${s.started}`;
export const doneSteps = (c: Campaign, s: GameState) => new Set(store.get<string[]>(key(c, s), []));
export function toggleStep(c: Campaign, s: GameState, id: string) {
  const d = doneSteps(c, s); d.has(id) ? d.delete(id) : d.add(id);
  store.set(key(c, s), [...d]);
}
const mark = (c: Campaign, s: GameState, ids: string[]) => { const d = doneSteps(c, s), n = d.size; ids.forEach(id => d.add(id)); if (d.size !== n) store.set(key(c, s), [...d]); };
/** Tick one step (never un-tick it). */
export const markStep = (c: Campaign, s: GameState, id: string) => mark(c, s, [id]);
/** The DM is working in step `id` ("2.3"): the steps before it in that act are behind them. */
export function markBefore(c: Campaign, s: GameState, id: string) {
  const [act, n] = id.split('.').map(Number);
  mark(c, s, Array.from({ length: Math.max(0, n - 1) }, (_, i) => `${act}.${i + 1}`));
}
/** The whole act is done. */
export const markAct = (c: Campaign, s: GameState, g: DmGuide, act: number) => mark(c, s, (g.acts.find(a => a.act === act)?.steps || []).map((_, i) => stepId(act, i)));
/** The step that starts a fight, by the fight's name ('' if none does). */
export function fightStep(g: DmGuide, name: string) {
  for (const a of g.acts) { const i = a.steps.findIndex(st => (st.actions || []).some(x => x.do === 'fight' && x.name === name)); if (i >= 0) return stepId(a.act, i); }
  return '';
}

/**
 * Reflect the game in the guide: ticks, the step to run next, what's on the TV, what's been done.
 * `ask` is the roll being asked (or the last one): its answers show in the step that asked for it.
 */
export function updateGuide(el: HTMLElement, c: Campaign, g: DmGuide, s: GameState, ask?: { label: string; html: string; active: boolean } | null) {
  const done = doneSteps(c, s);
  g.acts.forEach((a, i) => {
    const steps = [...el.querySelectorAll<HTMLElement>(`#p${i + 1} .stepc`)];
    let current: HTMLElement | undefined;
    for (const li of steps) {
      const d = done.has(li.dataset.step!);
      li.classList.toggle('done', d);
      li.querySelector('.tick')!.setAttribute('aria-pressed', String(d));
      if (!d && !current) current = li;
    }
    steps.forEach(li => {
      const now = li === current;
      li.classList.toggle('now', now);
      // What people say and what the app does are open on the step being run and folded on the rest, so the sheet
      // stays short. They follow the step as it becomes current; in between, the DM's own opening and closing stands.
      if (li.dataset.was !== String(now)) { li.dataset.was = String(now); li.querySelectorAll<HTMLDetailsElement>('details.autofold').forEach(d => { d.open = now; }); }
    });
    const nDone = steps.filter(li => li.classList.contains('done')).length;
    const prog = el.querySelector(`#t${i + 1} .prog`);
    if (prog) prog.textContent = nDone ? ` ${nDone}/${steps.length}` : '';
    el.querySelector(`#t${i + 1}`)?.classList.toggle('complete', nDone === steps.length);
  });
  const sp = s.spotlight;
  const on = (b: HTMLElement, yes: boolean, label?: string) => {
    b.classList.toggle('on', yes);
    if (label !== undefined) { if (!b.dataset.label) b.dataset.label = b.textContent!; b.textContent = yes ? label : b.dataset.label; }
  };
  el.querySelectorAll<HTMLElement>('.ontv').forEach(b => on(b, s.narration?.text === b.dataset.text, 'On the TV · tap to hide'));
  el.querySelectorAll<HTMLElement>('[data-spot]').forEach(b => { const [k, id] = b.dataset.spot!.split(':'); on(b, !!sp && sp.kind === k && (k === 'tower' || sp.id === id)); });
  el.querySelectorAll<HTMLElement>('[data-handout]').forEach(b => on(b, sp?.kind === 'handout' && sp.id === b.dataset.handout));
  el.querySelectorAll<HTMLElement>('[data-floor]').forEach(b => on(b, s.reveals['floor:' + b.dataset.floor] === true));
  el.querySelectorAll<HTMLElement>('[data-give]').forEach(b => on(b, s.reveals['item:' + b.dataset.give] === true || (sp?.kind === 'item' && sp.id === b.dataset.give)));
  el.querySelectorAll<HTMLElement>('.goact').forEach(b => on(b, s.act === +b.dataset.go!, +b.dataset.go! === 5 ? 'Dawn is on the map' : 'The party is here on the map'));
  // Each fight's button speaks for its own fight. While another is still going, a new one joins it.
  const busy = s.encounter.on && s.encounter.list.some(x => x.kind === 'monster' && x.hp > 0);
  el.querySelectorAll<HTMLElement>('[data-setup]').forEach(b => {
    const p = g.encounters[+b.dataset.setup!], mine = s.encounter.list.length > 0 && !!p && (s.encounter.name === p.name || !!s.encounter.also?.includes(p.name));
    if (!b.dataset.label) b.dataset.label = b.textContent!;
    b.classList.toggle('on', mine);
    const txt = mine ? (s.encounter.on ? `The fight is running · round ${s.encounter.round}` : 'Waiting for initiative…') : busy ? `Add to the fight: ${p?.name || ''}` : b.dataset.label;
    if (b.textContent !== txt) b.textContent = txt;
  });
  el.querySelectorAll<HTMLElement>('[data-chal]').forEach(b => on(b, s.challenge.on));
  el.querySelectorAll<HTMLElement>('[data-bond]').forEach(b => { const yes = (s.bonds || []).includes(b.dataset.bond!); b.classList.toggle('on', yes); b.setAttribute('aria-pressed', String(yes)); });
  el.querySelectorAll<HTMLElement>('[data-end]').forEach(b => on(b, s.ending === b.dataset.end, 'On the TV'));
  el.querySelectorAll<HTMLElement>('[data-req]').forEach(b => on(b, !!s.request && s.request.label === g.rolls[+b.dataset.req!]?.label, 'Asking…'));
  // A hero's own moments: only for the heroes at the table tonight, with who plays them.
  const seated = new Map(Object.values(s.members).map(m => [m.hero, m.name]));
  el.querySelectorAll<HTMLElement>('[data-hook]').forEach(d => {
    const here = seated.has(d.dataset.hook!);
    d.hidden = !here;
    if (here) { const who = seated.get(d.dataset.hook!), sp = d.querySelector('.hkp')!, txt = who ? ` · ${who}` : ''; if (sp.textContent !== txt) sp.textContent = txt; }
  });
  // They sit under the step's buttons, open while there are one or two and folded to a line of names beyond that,
  // so a full table doesn't push the buttons off the screen. The DM's own opening and closing is left alone.
  el.querySelectorAll<HTMLDetailsElement>('details.hooks').forEach(h => {
    const names = [...h.querySelectorAll<HTMLElement>('.hook:not([hidden])')].map(d => d.dataset.hook!.split(' ')[0]);
    h.hidden = !names.length;
    const sum = h.querySelector('summary')!, txt = names.length === 1 ? `A moment for ${names[0]}` : `Moments for ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    if (sum.textContent !== txt) sum.textContent = txt;
    if (h.dataset.n !== String(names.length)) { h.dataset.n = String(names.length); h.open = names.length > 0 && names.length <= 2; }
  });
  el.querySelectorAll<HTMLElement>('[data-rres-pick]').forEach(d => {
    const show = !!ask && ask.label === d.dataset.rresPick, html = show ? ask!.html : '';
    if (d.dataset.h !== html) { d.innerHTML = html; d.dataset.h = html; }
    d.hidden = !show;
    const b = d.parentElement!.querySelector<HTMLElement>('[data-pick]')!, asking = show && ask!.active, txt = asking ? 'Asking…' : b.dataset.label!;
    if (b.textContent !== txt) b.textContent = txt;
  });
  // The answers, in the step that asked: who rolled what, and what it comes to.
  el.querySelectorAll<HTMLElement>('[data-rres]').forEach(d => {
    const r = g.rolls[+d.dataset.rres!], show = !!ask && !!r && ask.label === r.label && r.act === Math.min(4, s.act);
    const html = show ? ask!.html : '';
    if (d.dataset.h !== html) { d.innerHTML = html; d.dataset.h = html; }
    d.hidden = !show;
  });
}

/** The step to run next in an act's tab (for the Guide button in the DM bar). */
export const currentStep = (el: HTMLElement, act: number) => el.querySelector<HTMLElement>(`#p${Math.min(5, act)} .stepc.now`);
