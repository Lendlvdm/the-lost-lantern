/**
 * Play mode: a player's phone during a game. The handbook's sections sit behind four bottom tabs
 * (Me, Table, Story, Book) so everything used while playing is on one screen: your hero, hit points,
 * the rolls you make most, and your attacks. The phone buzzes when it's your turn or the DM asks for a roll,
 * and says so when the party finds something new.
 */
import { SKILLS, ABN, turnStats } from '../world/rules.js';
import type { Campaign } from '../campaigns/types';
import { outcome, natOf, floorsOf, type PublicState, type Roll } from '../sync/state';
import type { Book } from './book';
import { $, $$, esc } from '../lib/dom';
import { store } from '../lib/store';
import { rollOptions, setSheetFold, type Sheet } from '../components/handbook';
import type { Attack } from '../world/attacks';
import { askDamage, type DiceResult, type Mode } from '../lib/dice';
import { hintHtml, hintDone } from '../components/hint';
import { canInstall, promptInstall, isIos, isInstalled, onInstallChange } from '../lib/install';
import { textSizeControl } from '../lib/textsize';
import '../styles/play.css';

export type PTab = 'me' | 'table' | 'story' | 'book';
type Sub = 'map' | 'things' | 'faces' | 'tower';
const TABS: [PTab, string, string][] = [
  ['me', 'Me', '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'],
  ['table', 'Table', '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20c.5-4 3-6 6-6s5.5 2 6 6M12 15c1-1 2.5-1 4-1 3 0 5.5 2 6 6"/>'],
  ['story', 'Story', '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>'],
  ['book', 'Book', '<path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z"/><path d="M20 4h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5z"/>']
];
const SUBS: [Sub, string][] = [['map', 'Map'], ['things', 'What you carry'], ['faces', 'Faces'], ['tower', 'The tower']];
const sgn = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n);

export interface PlayApi {
  me: string; room: string;
  state(): PublicState | null;
  sheet(hero: string): { cl: any; s: Sheet } | null;
  attacks(hero: string): Attack[];
  /** Change my hit points on my sheet and tell the table. */
  setHp(hp: number): void;
  /** Send a roll that wasn't made with a d20 and a bonus (damage, for instance). `rid` lets the phone find it again. */
  sendRoll(label: string, how: string, total: number, die: number, rid?: string): void;
}
/** A roll made on this phone, to show at once; what came of it is filled in when the table answers. */
export interface Rolled { rid: string; big: string; label: string; how: string; note?: string; /** What a success wins (a festival prize). */ win?: string }
export interface Play {
  bar: HTMLElement;
  go(tab: PTab, sub?: Sub): void;
  update(s: PublicState): void;
  /** `text` is the short status for the top bar; `why` says what has happened and what to do, in a line under it. */
  setStatus(online: boolean, text: string, why?: string): void;
  /** Show a roll made on this phone, whichever tab is open, and (once the table has judged it) what came of it. */
  rolled(x: Rolled): void;
  /** A fresh id for a roll made on this phone. */
  rid(): string;
  /** Take the result card down (a new turn starts with a clear screen). */
  clearResult(): void;
  /** Buzz (and chime, if the player switched sound on). */
  alert(kind: 'turn' | 'ask'): void;
}

export function mountPlay(root: HTMLElement, c: Campaign, book: Book, dock: HTMLElement, api: PlayApi): Play {
  const body = document.body;
  body.classList.add('playmode');
  setSheetFold(true); book.handbook.refresh();
  const main = book.main;

  /* ---- top bar and bottom tabs ---- */
  const bar = document.createElement('header');
  bar.className = 'pbar';
  bar.innerHTML = `<i class="dotl" aria-hidden="true"></i><b class="pwho">Joining the table…</b><span class="pact"></span><span class="pst" role="status"></span><button type="button" class="pnotes">Notes</button><p class="pwhy" hidden></p>`;
  const tabs = document.createElement('div');
  tabs.className = 'ptabs'; tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Views');
  tabs.innerHTML = TABS.map(([t, l, i]) => `<button type="button" role="tab" id="pt-${t}" data-ptab="${t}" aria-selected="${t === 'me'}"><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg><span>${l}</span><i class="badge" hidden></i></button>`).join('');
  root.append(bar, tabs);
  $('.pnotes', bar).addEventListener('click', () => $('.ntab', root).click());

  /* ---- the handbook's sections, sorted into tabs ---- */
  const tag = (sel: string, tab: PTab, sub?: Sub) => { const el = $(sel, root); if (el) { el.dataset.tab = tab; if (sub) el.dataset.sub = sub; } };
  tag('#heroes', 'me'); tag('#table', 'table');
  tag('#map', 'story', 'map'); tag('#gear', 'story', 'things'); tag('#faces', 'story', 'faces'); tag('#towerSec', 'story', 'tower');
  tag('#classes', 'book'); tag('#dice', 'book'); tag('.foot', 'book');
  $('#gear .wrap', root).append($('.handouts', root));                 // handouts are things you carry, not faces
  const meSec = document.createElement('section');
  meSec.className = 'band pme'; meSec.id = 'playMe'; meSec.dataset.tab = 'me';
  meSec.innerHTML = `<div class="wrap">
    <div class="mehp" hidden>
      <div class="hpbar"><i></i></div>
      <div class="mehprow"><button type="button" data-hp="-5" class="dmg" aria-label="Lose 5 hit points">−5</button><button type="button" data-hp="-1" class="dmg" aria-label="Lose 1 hit point">−1</button><output class="mehpv" aria-live="polite"></output><button type="button" data-hp="1" class="heal" aria-label="Gain 1 hit point">+1</button><button type="button" data-hp="5" class="heal" aria-label="Gain 5 hit points">+5</button></div>
      <div class="stats mestats"></div>
    </div>
    <div class="mecard" id="meRoll"><div class="mehead"><h3>Roll</h3>
      <div class="memode" role="group" aria-label="Roll two dice and keep one">${([['a', 'Advantage'], ['d', 'Disadvantage']] as [Mode, string][]).map(([m, l]) => `<button type="button" data-mm="${m}" aria-pressed="false">${l}</button>`).join('')}</div></div>
      <div class="mechips"></div>
    </div>
    <div class="mecard" id="meAtk"><h3>Attacks and healing</h3><div class="meatk"></div><p class="hint"></p></div>
    <details class="mecard mehow"${store.get('fought', false) ? '' : ' open'}><summary><h3>How to play</h3></summary>
      <p><b>On your turn:</b> move up to your speed (usually 30 feet, 6 squares) · take <b>one action</b>: attack, cast a spell, drink a potion, Help a friend, Dash or Dodge · take a <b>bonus action</b> only if your sheet has one.</p>
      <p><b>At 0 hit points</b> you're unconscious, not dead: roll a d20 each turn; 10 or more is a success. 3 successes and you're stable. Nobody dies tonight: 3 failures and you're out cold until the fight ends. A 20 wakes you with 1 hit point. Any healing wakes you.</p>
    </details>
    <div class="merow"><button type="button" data-me="change">Change hero</button><label class="chk"><input type="checkbox" id="meSound"> Sound on my turn</label></div>
    <div class="meinstall" hidden></div>
  </div>`;
  $('#heroes', root).before(meSec);
  $('.merow', meSec).after(textSizeControl());
  $('.wrap', meSec).prepend($('.you', root));                           // "You are Maren Holt" heads the Me tab
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'pickback'; back.textContent = '← Back to my hero';
  $('#heroes .wrap', root).prepend(back);
  const ssub = document.createElement('div');
  ssub.className = 'ssub'; ssub.dataset.tab = 'story'; ssub.setAttribute('role', 'group'); ssub.setAttribute('aria-label', 'Story');
  $('#map', root).before(ssub);
  const allDlg = document.createElement('dialog');
  allDlg.className = 'rolldlg'; allDlg.setAttribute('aria-labelledby', 'rollDlgT'); allDlg.setAttribute('closedby', 'any');
  root.appendChild(allDlg);

  /* ---- floating cards: your last roll, and things the party has just found ---- */
  const resEl = document.createElement('div'); resEl.className = 'pres'; resEl.hidden = true; resEl.setAttribute('role', 'status');
  const newEl = document.createElement('div'); newEl.className = 'pnew'; newEl.hidden = true;
  dock.prepend(newEl);
  root.appendChild(resEl);                                              // under the top bar, clear of the fight and roll cards

  /* ---- tabs ---- */
  let tab: PTab = 'me', sub: Sub = 'map', picking = false;
  const scrolls: Partial<Record<PTab, number>> = {};
  const paint = () => {
    body.dataset.ptab = tab; body.dataset.ssub = sub;
    $$<HTMLButtonElement>('[role=tab]', tabs).forEach(b => { const on = b.dataset.ptab === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    $$<HTMLButtonElement>('button', ssub).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sub === sub)));
    if (tab === 'story') seeSub();
  };
  const go = (t: PTab, s?: Sub) => {
    scrolls[tab] = scrollY;
    const same = t === tab && (!s || s === sub);
    tab = t; if (s) sub = s;
    if (t === 'me') setPicking(false);
    if (t === 'story') { carded = new Set(fresh); if (!s) { const first = firstNew(); if (first) sub = first; } }
    paint();
    scrollTo(0, same || s ? 0 : scrolls[t] || 0);
  };
  tabs.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ptab]'); if (b) go(b.dataset.ptab as PTab); });
  tabs.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const bs = $$<HTMLButtonElement>('[role=tab]', tabs), i = bs.findIndex(b => b.dataset.ptab === tab), k = (i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length;
    go(bs[k].dataset.ptab as PTab); bs[k].focus();
  });
  ssub.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-sub]'); if (b) go('story', b.dataset.sub as Sub); });
  const setPicking = (on: boolean) => { picking = on; body.classList.toggle('picking', on); };
  back.addEventListener('click', () => { setPicking(false); scrollTo(0, 0); });

  /* ---- Me: hit points, armour, speed and initiative, quick rolls, attacks ---- */
  let mode: Mode = 'n';
  const mine = () => api.state()?.members[api.me];
  const setMode = (m: Mode) => { mode = m; $$('.memode button', meSec).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mm === m))); };
  const quick = (key: string, label: string, mod: number) => { void key; book.rollWith(20, mod, mode, label); setMode('n'); };
  const rid = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const options = () => { const m = mine(), x = m && api.sheet(m.hero); return x ? rollOptions(x.s) : []; };
  /** The rolls a hero is good at: initiative, the saves and skills they're proficient in. Everything else is one tap further. */
  const favourites = (s: Sheet) => rollOptions(s).filter(o => {
    const [kind, arg] = o.key.split(':');
    return kind === 'init' || (kind === 'save' && !!s.sv[+arg]) || (kind === 'skill' && (s.sk[arg] || 0) > 0);
  });
  const chip = (o: { key: string; label: string; mod: number }) => `<button type="button" data-rk="${esc(o.key)}"><span>${esc(o.label.replace(' saving throw', ' save'))}</span><b>${sgn(o.mod)}</b></button>`;
  let meKey = '';
  const drawMe = () => {
    const m = mine(), x = m && api.sheet(m.hero);
    body.classList.toggle('hashero', !!m);
    if (!m || !x) { $('.mehp', meSec).hidden = true; return; }
    const s = x.s, hp = Number(s.hp) || 0, max = Math.max(1, Number(s.max) || 1);
    $('.mehp', meSec).hidden = false;
    $<HTMLElement>('.mehp .hpbar i', meSec).style.width = Math.max(0, Math.min(100, hp / max * 100)) + '%';
    $('.mehpv', meSec).innerHTML = `<span><b>${hp}</b>/${max}</span><small>${s.temp ? `+${s.temp} temporary · ` : ''}hit points</small>`;
    $('.mestats', meSec).innerHTML = turnStats(s).map(([l, v]) => `<div><b>${esc(v)}</b>${l}</div>`).join('');
    const e = api.state()?.encounter, atks = api.attacks(m.hero);
    const key = JSON.stringify([m.hero, s.ab, s.prof, s.sk, s.sv, s.init, !!e?.on]);
    if (key === meKey) return;                                        // nothing that changes the buttons
    meKey = key;
    $('.mechips', meSec).innerHTML = favourites(s).map(chip).join('') + '<button type="button" class="more" data-more>More: every skill, save and die</button>';
    $('.meatk', meSec).innerHTML = atks.map((a, i) => `<button type="button" data-atk="${i}"${e?.on ? ' disabled' : ''}><b>${esc(a.name)}</b><span>${esc(a.label.replace(a.name, '').replace(/^[ ·]+/, ''))}${a.cost === 'bonus' ? ' · bonus action' : ''}</span></button>`).join('') || '<p class="hint">No attack rolls: use your spells and tricks from the full sheet.</p>';
    $('#meAtk .hint', meSec).textContent = !atks.length ? '' : e?.on ? 'In a fight these open at the bottom of the screen on your turn.' : 'Tap one to roll it. In a fight they open at the bottom of the screen on your turn.';
  };
  meSec.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
    const m = mine(), x = m && api.sheet(m.hero);
    if (b.dataset.mm) { setMode(mode === b.dataset.mm ? 'n' : b.dataset.mm as Mode); return; }
    if (b.dataset.me === 'change') { setPicking(true); scrollTo(0, 0); return; }
    if (!m || !x) return;
    if (b.dataset.hp) { api.setHp(Math.max(0, Math.min(Number(x.s.max) || 1, (Number(x.s.hp) || 0) + +b.dataset.hp))); return; }
    if (b.dataset.rk) { const o = options().find(o => o.key === b.dataset.rk); if (o) quick(o.key, o.label, o.mod); return; }
    if (b.dataset.more !== undefined) { openAll(); return; }
    if (b.dataset.atk) {
      const a = api.attacks(m.hero)[+b.dataset.atk]; if (!a) return;
      const id = rid();
      // To hit first (real dice: roll the d20, then the damage), healing and save spells straight to their dice.
      const r = a.heal || a.save ? null : await book.rollWith(20, a.hit, mode, `${a.name} to hit`); if (!a.heal && !a.save && !r) return;
      const d = await askDamage([a.dice], a.dmgPlus, `${a.name}${a.heal ? '' : ' damage'}${r ? (r.kept === 20 ? ' (a natural 20: the app doubles the dice)' : ' (counts if it hits)') : ''}`); if (!d) return;
      if (a.heal) { const amt = a.heal.pool ? a.heal.pool : d.normal; api.sendRoll(a.name, a.heal.pool ? `up to ${a.heal.pool}` : d.how, amt, 20, id); rolled({ rid: id, big: String(amt), label: a.name, how: a.heal.pool ? `A pool of ${a.heal.pool} hit points to share out.` : d.how, note: a.heal.pool ? '' : `Heals ${amt} hit points.` }); }
      else if (a.save) { api.sendRoll(`${a.name} damage`, d.how, d.normal, 20, id); rolled({ rid: id, big: String(d.normal), label: `${a.name} damage`, how: d.how, note: `The target makes a DC ${a.dc} ${ABN[a.save.ab]} save${a.save.half ? ': half if it saves' : ': none if it saves'}.` }); }
      else if (r) { setMode('n'); if (res) { res.note = r.kept === 20 ? `Critical hit! ${d.crit} ${a.type} damage.` : `If it hits: ${d.normal} ${a.type} damage.`; drawRes(); } }
    }
  });
  const sound = $<HTMLInputElement>('#meSound', meSec);
  sound.checked = store.get('turnSound', false);
  sound.addEventListener('change', () => { store.set('turnSound', sound.checked); if (sound.checked) chime(); });

  /* ---- "Add to Home Screen", offered once you hold a hero (not before you've seen what the app is) ---- */
  const inst = $('.meinstall', meSec);
  const drawInstall = () => {
    const asked = store.get('installAsked', false), can = canInstall(), ios = isIos() && !isInstalled();
    inst.hidden = asked || !(can || ios) || !mine();
    if (inst.hidden) return;
    inst.innerHTML = `<div><b>Keep your hero one tap away</b><span>${can ? 'Add this app to your Home Screen. It opens full screen and keeps working if the internet drops.' : 'Tap the Share button in Safari, then <b>Add to Home Screen</b>.'}</span></div>${can ? '<button type="button" class="pri" data-inst="go">Add</button>' : ''}<button type="button" data-inst="no">${can ? 'Not now' : 'Got it'}</button>`;
  };
  inst.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-inst]'); if (!b) return;
    if (b.dataset.inst === 'go') await promptInstall();
    store.set('installAsked', true); drawInstall();
  });
  onInstallChange(drawInstall);

  /* ---- every skill and save, one tap away ---- */
  const openAll = () => {
    const o = options(), by = (k: string) => o.filter(x => x.key.startsWith(k));
    const group = (t: string, list: typeof o) => `<h3>${t}</h3><div class="mechips">${list.map(chip).join('')}</div>`;
    allDlg.innerHTML = `<form method="dialog"><button class="nx" aria-label="Close">&times;</button></form><h2 id="rollDlgT">Roll for…</h2>
      <p class="hint">${mode === 'a' ? 'Rolling with advantage.' : mode === 'd' ? 'Rolling with disadvantage.' : 'Tap one to roll it with your bonus.'}</p>
      ${group('Skills', by('skill'))}${group('Saving throws', by('save'))}${group('Other', by('init'))}
      <h3>Just a die</h3><div class="medice">${[20, 12, 10, 8, 6, 4].map(d => `<button type="button" data-die="${d}">d${d}</button>`).join('')}</div>`;
    allDlg.showModal();
  };
  allDlg.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-rk], [data-die]'); if (!b) return;
    allDlg.close();
    if (b.dataset.die) { book.rollWith(+b.dataset.die, 0, +b.dataset.die === 20 ? mode : 'n', `d${b.dataset.die}`); setMode('n'); return; }
    const o = options().find(o => o.key === b.dataset.rk);
    if (o) quick(o.key, o.label, o.mod);
  });
  void SKILLS;

  /* ---- your roll and what came of it, on whatever tab you're on ---- */
  let resT = 0 as unknown as ReturnType<typeof setTimeout>, res: (Rolled & { cls?: string; verdict?: string }) | null = null, resKey = '';
  /** What the table made of the roll in the card: a hit or a miss, a pass or a fail, what it did. */
  const judge = () => {
    const st = api.state(); if (!res || !st) return;
    const r = st.rolls.find(x => x.id === res!.rid), parts = st.rolls.filter(x => x.id.startsWith(res!.rid + ':')).reverse();
    let verdict = res.verdict || '', cls = res.cls || '';
    if (r) {
      const nat = natOf(r);
      verdict = outcome(r) || (nat === 20 ? 'Natural 20!' : nat === 1 ? 'Natural 1' : '');
      cls = r.kind === 'heal' || r.ok === true ? 'ok' : r.ok === false ? 'no' : '';
      if (nat === 20 && r.ok !== false) cls = 'ok crit';
    } else if (parts.length) {                                         // a spell they save against: one line a target
      verdict = parts.map(p => `${p.who}: ${p.ok ? (p.dealt ? `saved, ${p.dealt} damage` : 'saved, no damage') : `failed${p.dealt !== undefined ? `, ${p.dealt} damage` : ''}`}`).join(' · ');
      cls = parts.some(p => !p.ok || p.dealt) ? 'ok' : 'no';
    }
    if (verdict !== res.verdict || cls !== res.cls) { res.verdict = verdict; res.cls = cls; return true; }
    return false;
  };
  const drawRes = (keep = false) => {
    if (!res) { resEl.hidden = true; resKey = ''; return; }
    judge();
    const key = JSON.stringify(res);
    if (key === resKey) return;
    resKey = key;
    resEl.hidden = false;
    resEl.className = 'pres ' + (res.cls || '');
    // The explanation ("if it hits…") gives way to what actually happened, once the table has judged the roll.
    resEl.innerHTML = `<b class="rbig">${esc(res.big)}</b><div><span>${esc(res.label || 'You rolled')}</span>${res.verdict ? `<strong class="rv">${esc(res.verdict)}</strong>` : ''}<small>${esc(res.how)}</small>${res.note && !res.verdict ? `<em>${esc(res.note)}</em>` : ''}${res.win && /\bok\b/.test(res.cls || '') ? `<em class="win">${esc(res.win)}</em>` : ''}</div><button type="button" class="nx" aria-label="Close">&times;</button>`;
    if (!keep) { resEl.classList.remove('pop'); void resEl.offsetWidth; resEl.classList.add('pop'); }
    clearTimeout(resT); resT = setTimeout(() => { res = null; drawRes(); }, 12000);
  };
  const rolled = (x: Rolled) => { res = { ...x }; resKey = ''; drawRes(); };
  resEl.addEventListener('click', e => { if ((e.target as HTMLElement).closest('.nx')) { clearTimeout(resT); res = null; drawRes(); } });

  /* ---- what happens to you: a monster's hit, a friend's healing, how a group check came out ---- */
  let seenRolls: Set<string> | null = null, seenCheck = '';
  const seenYield = new Set<string>(), seenBeat = new Set<string>();
  const aboutMe = (s: PublicState) => {
    const m = s.members[api.me];
    const key = (r: Roll) => `${r.id}:${r.ok}:${r.dealt ?? ''}`;
    const first = !seenRolls; seenRolls = seenRolls || new Set();
    for (const r of s.rolls.slice().reverse()) {
      const k = key(r); if (seenRolls.has(k)) continue;
      seenRolls.add(k);
      if (first || !m || r.to !== m.hero || r.hero === m.hero) continue;
      const src = r.label.split(' → ')[0];
      if (r.kind === 'attack' && r.ok === false) rolled({ rid: '', big: '✗', label: `${r.who}'s ${src} misses you`, how: `It rolled ${r.total} against your Armour Class.`, verdict: 'Missed!', cls: 'ok' } as Rolled);
      else if (r.kind === 'attack' && r.dealt !== undefined) { rolled({ rid: '', big: `−${r.dealt}`, label: `${r.who}'s ${src} hits you`, how: `It rolled ${r.total} against your Armour Class.`, verdict: `You take ${r.dealt} damage${r.flair === 'Critical hit!' ? ': a critical hit' : ''}`, cls: 'no' } as Rolled); navigator.vibrate?.(200); }
      else if (r.kind === 'heal' && r.dealt !== undefined) rolled({ rid: '', big: `+${r.dealt}`, label: `${r.who}'s ${src}`, how: 'Your hit points are already updated.', verdict: `You heal ${r.dealt} hit points`, cls: 'ok' } as Rolled);
    }
    if (seenRolls.size > 400) seenRolls = new Set(s.rolls.map(key));
    // A friend made earlier comes to the rescue
    const bt = s.beat;
    if (bt && !seenBeat.has(bt.id)) { if (!first && m) rolled({ rid: '', big: '★', label: 'A friend made on the way', how: bt.text, verdict: bt.title, cls: 'ok crit' } as Rolled); seenBeat.add(bt.id); }
    // The monsters gave up: say so, since the fight has just vanished from the bottom of the screen
    const yd = s.yielded;
    if (yd && !seenYield.has(yd.id)) { if (!first && m) setTimeout(() => rolled({ rid: '', big: '✓', label: yd.names[0] || 'The fight is over', how: yd.text, verdict: yd.title, cls: 'ok' } as Rolled), 1800); seenYield.add(yd.id); }
    // A group check the whole party made together
    const ch = s.check;
    if (ch && ch.id !== seenCheck) {
      if (seenCheck !== '' && ch.group && m) setTimeout(() => rolled({ rid: '', big: `${ch.ok}/${ch.n}`, label: ch.label, how: `${ch.ok} of ${ch.n} passed. A group check needs half or more.`, verdict: ch.pass ? 'The party succeeds together' : 'The party fails together', cls: ch.pass ? 'ok' : 'no' } as Rolled), 2500);
      seenCheck = ch.id;
    } else if (!ch && seenCheck === '') seenCheck = '-';
  };

  /* ---- "New": what the party has found since you last looked ---- */
  const seenKey = `seen:${api.room}`;
  let seen: Set<string> | null = (() => { const a = store.get<string[] | null>(seenKey, null); return a ? new Set(a) : null; })();
  /** `fresh`: found but not looked at yet (the badge and the dots). `carded`: already announced, so the card stays away. */
  let fresh: string[] = [], carded = new Set<string>(), newT = 0 as unknown as ReturnType<typeof setTimeout>, newKey = '';
  /** What has been revealed, by key ("face:pip", "tower", "prize:…"), with its name: only that reaches the phone. */
  const names = new Map<string, string>();
  const nameOf = (k: string) => names.get(k);
  const subOf = (k: string): Sub => k.startsWith('face') ? 'faces' : k === 'tower' || k.startsWith('floor:') ? 'tower' : 'things';
  /** Where "See it" goes: something you were given first, then a place, then a face. */
  const firstNew = (): Sub | undefined => (['things', 'tower', 'faces'] as Sub[]).find(x => fresh.some(k => subOf(k) === x));
  const saveSeen = () => store.set(seenKey, [...(seen || [])]);
  /** Looking at a part of the story marks what's new there as seen. */
  const seeSub = () => {
    const here = fresh.filter(k => subOf(k) === sub); if (!here.length) return;
    here.forEach(k => seen!.add(k)); fresh = fresh.filter(k => subOf(k) !== sub); saveSeen(); drawNew();
  };
  const drawNew = () => {
    const b = $('#pt-story .badge', tabs); b.hidden = !fresh.length; b.textContent = fresh.length ? String(fresh.length) : '';
    $$<HTMLElement>('button', ssub).forEach(x => x.classList.toggle('new', fresh.some(k => subOf(k) === x.dataset.sub)));
    const say = fresh.filter(k => !carded.has(k));
    newEl.hidden = !say.length;
    // It announces itself, then steps aside: the dot on Story stays until it has been looked at.
    if (say.join() !== newKey) { newKey = say.join(); clearTimeout(newT); if (say.length) newT = setTimeout(() => { carded = new Set(fresh); drawNew(); }, 12000); }
    if (say.length) newEl.innerHTML = `<div><span class="k">New</span><b>${say.map(k => esc(nameOf(k) || '')).join(', ')}</b></div><button type="button" class="psee" data-see>See ${say.length > 1 ? 'them' : 'it'}</button><button type="button" class="nx" aria-label="Close">&times;</button>${hintHtml('new', 'Everything the party finds is kept under Story.')}`;
  };
  newEl.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-see]')) { hintDone('new'); go('story', firstNew()); }
    else if (t.closest('.nx')) { hintDone('new'); carded = new Set(fresh); drawNew(); }
  });
  const drawStory = (s: PublicState) => {
    // Every part is always there: what isn't found yet shows as "Not discovered yet", which gives nothing away.
    ssub.innerHTML = SUBS.map(([k, l]) => `<button type="button" data-sub="${k}" aria-pressed="${k === sub}">${l}</button>`).join('');
    // Something this hero has won counts as found too: it gets the same "New" card and a place under What you carry.
    const won = s.members[api.me]?.prizes || [], sh = s.shown, fls = floorsOf(sh) || [];
    const found: [string, string][] = [
      ...sh.faces.flatMap(f => f ? [['face:' + f.id, f.name] as [string, string]] : []),
      ...sh.items.flatMap(i => i ? [['item:' + i.id, i.name] as [string, string]] : []),
      ...sh.handouts.flatMap(h => h ? [['handout:' + h.id, h.name] as [string, string]] : []),
      ...(fls.length ? [['tower', 'The crooked tower'] as [string, string]] : []),
      ...fls.map(f => ['floor:' + f.n, `The crooked tower: ${f.t}`] as [string, string]),
      ...won.map(p => ['prize:' + p.id, p.name] as [string, string])
    ];
    found.forEach(([k, n]) => names.set(k, n));
    const now = found.map(([k]) => k);
    if (!seen) { seen = new Set(now); saveSeen(); }                   // first time at this table: nothing is "new" yet
    // The tower arrives with the floors revealed so far, as one piece of news (so does a tower seen before floors had
    // keys of their own); each floor revealed after that is news of its own.
    const sn = seen;
    if (fls.length && (!sn.has('tower') || ![...sn].some(k => k.startsWith('floor:')))) { fls.forEach(f => sn.add('floor:' + f.n)); saveSeen(); }
    const add = now.filter(k => !sn.has(k) && !fresh.includes(k));
    if (add.length) {
      fresh.push(...add);
      if (tab === 'story') { add.forEach(k => carded.add(k)); seeSub(); } else navigator.vibrate?.(60);
    }
    fresh = fresh.filter(k => now.includes(k));
    drawNew();
  };

  /* ---- buzz and chime ---- */
  let audio: AudioContext | null = null;
  addEventListener('pointerdown', () => { if (store.get('turnSound', false) && !audio) try { audio = new AudioContext(); } catch { /* no sound on this device */ } }, { passive: true });
  function chime() {
    try {
      audio = audio || new AudioContext();
      const t = audio.currentTime;
      [660, 880].forEach((f, i) => {
        const o = audio!.createOscillator(), g = audio!.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + i * 0.16); g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.16 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + 0.3);
        o.connect(g).connect(audio!.destination); o.start(t + i * 0.16); o.stop(t + i * 0.16 + 0.32);
      });
    } catch { /* no sound on this device */ }
  }

  // Keep the bottom of the page reachable while cards float over it (a fight, a roll request).
  new ResizeObserver(() => body.style.setProperty('--dockh', Math.round(dock.getBoundingClientRect().height) + 'px')).observe(dock);

  let whyT = 0 as unknown as ReturnType<typeof setTimeout>;
  new ResizeObserver(() => body.style.setProperty('--barh', Math.round(bar.getBoundingClientRect().height) + 'px')).observe(bar);
  paint();
  return {
    bar, go,
    update(s) {
      if (s.encounter.on && !store.get('fought', false)) store.set('fought', true);   // How to play folds away after the first fight
      const m = s.members[api.me];
      $('.pwho', bar).textContent = m ? m.hero : 'Choose your hero';
      $('.pact', bar).textContent = c.acts[s.act]?.short || '';
      drawMe(); drawStory(s); drawInstall(); paint();
      aboutMe(s);
      if (res && judge()) drawRes(true);                                // the verdict has arrived for the roll on show
    },
    setStatus(online, text, why = '') {
      $('.dotl', bar).classList.toggle('on', online); $('.pst', bar).textContent = online ? '' : text; bar.classList.toggle('off', !online);
      // The explanation waits a moment, so a quick reconnect doesn't flash a warning.
      clearTimeout(whyT);
      const el = $('.pwhy', bar);
      if (online || !why) { el.hidden = true; return; }
      whyT = setTimeout(() => { el.textContent = why; el.hidden = false; }, 1500);
    },
    rolled, rid,
    clearResult() { clearTimeout(resT); res = null; drawRes(); },
    alert(kind) { navigator.vibrate?.(kind === 'turn' ? [160, 80, 160] : 120); if (kind === 'turn' && store.get('turnSound', false)) chime(); }
  };
}
