/**
 * The handbook page from the artifact: left menu, story scene, the table, heroes, class handbook,
 * map, gear, faces, tower and dice. Players and the DM both use it; the DM adds a console and the guide.
 */
import { HEROES, IC, classOf, heroByName, spellDc } from '../world/rules.js';
import type { Campaign, Secrets } from '../campaigns/types';
import { outcome, shownFor, floorsOf, NOTHING_SHOWN, type Member, type PublicState, type Roll, type Shown } from '../sync/state';
import { $, $$, esc, num, armed, editing } from '../lib/dom';
import { store } from '../lib/store';
import { askDice, parseDice, realDice, type DiceResult, type Mode } from '../lib/dice';
import { mountMap, type MapView } from '../components/map';
import { mountHandbook, getSheet, rollOptions, setSheetPicture, type Handbook } from '../components/handbook';
import { sceneHtml, decorateSceneIn, facePortrait, itemPicture, handoutPage, towerInner, setTowerOpen, floorsList, towerOpen, undiscovered, warmRevealed, heroBadge, heroPortrait, heroToken, applyArtVars, img } from '../components/art';

export type BookRole = 'dm' | 'player' | 'solo';
export interface BookOpts {
  role: BookRole;
  campaign: Campaign;
  me: string;                                 // this device's id
  onClaim(hero: string): void;
  onRoll(r: DiceResult, label: string, reqId?: string): void;
  onSheet(cls: string): void;
  onAct?(a: number): void;                    // DM only
  onPartyEdit?(field: 'hp' | 'cond', value: string | number): void;
  extraNav?: { href: string; label: string; icon: string }[];
  /** Play mode (a player at a table): the hero picker is a grid of small tiles that open a card. */
  play?: boolean;
  /** Solo only: the revealable content, shown by the handbook's own act. At a table it comes in the game state. */
  secrets?: Secrets;
}
export interface Book {
  root: HTMLElement; main: HTMLElement; handbook: Handbook; map: MapView;
  update(s: PublicState | null): void;
  setStatus(status: string, here: string, role: string): void;
  insertAfter(sectionId: string, el: HTMLElement): void;
  setRollFor(key: string, label: string, reqId?: string): void;
  rollNow(): void;
  /** Roll straight away, without touching the dice section's controls. */
  rollWith(die: number, mod: number, mode: Mode, label: string, reqId?: string): Promise<DiceResult | null>;
}

const NAV = [
  ['#top', 'The story', '<path d="M12 3c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-7z"/>'],
  ['#table', 'The table', '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20c.5-4 3-6 6-6s5.5 2 6 6M12 15c1-1 2.5-1 4-1 3 0 5.5 2 6 6"/>'],
  ['#heroes', 'Choose your hero', '<path d="M12 2l2.6 6.2 6.4.5-4.9 4.2 1.5 6.4L12 16l-5.6 3.3 1.5-6.4L3 8.7l6.4-.5z"/>'],
  ['#classes', 'Class handbook', '<path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z"/><path d="M20 4h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5z"/>'],
  ['#map', 'The map', '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>'],
  ['#gear', 'What you carry', '<path d="M12 2l6 8-3 12-7-2-3-10z"/><path d="M12 2l1 10-8-2M13 12l2 10"/>'],
  ['#faces', 'Faces in the mist', '<circle cx="12" cy="9" r="5"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'],
  ['#towerSec', 'The tower', '<path d="M7 21l1-14h8l1 14z"/><path d="M6 7l6-5 6 5"/><path d="M11 21v-4h2v4M11 11h2"/>'],
  ['#dice', 'Roll the dice', '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 2l4 8H8zM3 7l5 3M21 7l-5 3M8 10l4 7 4-7M12 17v5"/>']
];
export const LANTERN = '<svg viewBox="0 0 34 42" aria-hidden="true"><circle cx="17" cy="24" r="17" fill="url(#glowM)"/><path d="M11 6 q6 -8 12 0" fill="none" stroke="#c9973a" stroke-width="2.5"/><rect x="7" y="10" width="20" height="26" rx="3" fill="#c9973a"/><rect x="11" y="14" width="12" height="18" rx="2" fill="#ffe08a"/><path d="M17 18 q4 5 0 11 q-4 -6 0 -11z" fill="#fff6c8"/></svg>';

export function rollsHtml(rolls: Roll[], me: Record<string, string> = {}) {
  if (!rolls.length) return '<li class="tempty">Rolls from the Roll the dice section show up here for everyone.</li>';
  return rolls.map(r => {
    const out = outcome(r), good = r.kind === 'heal' || r.ok === true, flair = r.flair && !(r.kind === 'attack' && r.flair === 'Critical hit!') ? ` <em>${esc(r.flair)}</em>` : '';
    return `<li${r.secret ? ' class="secretroll"' : ''}><b class="rt">${r.total}</b><div><span>${esc(r.hero || r.who)}</span>${r.label ? ` · ${esc(r.label)}` : ''}: ${esc(r.how)}${flair}${out ? ` <strong class="${good ? 'pass' : r.ok === false ? 'fail' : 'pass'}">${esc(out)}</strong>` : ''}${r.secret ? ' <small>(only you see this)</small>' : ''}${me[r.id] || ''}</div></li>`;
  }).join('');
}

export function buildBook(root: HTMLElement, o: BookOpts): Book {
  const c = o.campaign;
  const dm = o.role === 'dm';
  const nav = NAV.concat((o.extraNav || []).map(n => [n.href, n.label, n.icon]));
  root.innerHTML = `
<nav class="nav" aria-label="Sections">
  <a class="brand" href="#/">${LANTERN}${esc(c.title)}</a>
  <ul>${nav.map(([h, l, i]) => `<li><a class="lnk" href="${h}" data-jump="${h}"><svg viewBox="0 0 24 24">${i}</svg>${l}</a></li>`).join('')}</ul>
  <div class="where">The party is at<b class="navAct">Act I</b></div>
</nav>
<button class="ntab" aria-expanded="false" aria-controls="npad"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h10l4 4v14H5z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>Notes</button>
<aside class="npad" id="npad" aria-label="Notepad" inert>
  <div class="nhead"><h2>Notepad</h2><button class="nx" aria-label="Close notepad">&times;</button></div>
  <label for="notes" style="position:absolute;left:-9999px">Your notes</label>
  <textarea id="notes" placeholder="${dm ? 'Initiative, who said what, things to remember...' : 'Names, clues, loot, who owes who gold...'}"></textarea>
  <div class="nfoot"><button class="ncopy">Copy</button><button class="nclear">Clear</button><span class="nstat">Saved on this device</span></div>
</aside>
<div class="main">
<header class="hero" id="top">
  ${sceneHtml(c)}
  <div class="t"><h1>${esc(c.title)}</h1><p>${esc(c.tagline)}</p></div>
</header>

<section class="band" id="table">
  <div class="wrap">
    <h2>The table</h2>
    <p class="lede">${dm ? 'Your table: everyone who joins with your room code shows up here. You move the map for everybody, and every hero\'s hit points and rolls appear live.' : 'Play together: the DM\'s map moves for everybody, each player\'s hero and hit points show here live, and dice rolls appear for the whole table.'}</p>
    <div class="tstat"><span class="tStatus">Playing on this device only</span><span class="tHere">Just you</span></div>
    <p class="tRole"></p>
    <div class="you" hidden></div>
    <div class="tgrid">
      <div><h3 style="margin-bottom:12px">The party</h3><div class="tparty"></div></div>
      <div><h3 style="margin-bottom:12px">Table rolls</h3><ul class="rolls" aria-live="polite"></ul></div>
    </div>
  </div>
</section>

<section class="band" id="heroes" style="background:#12251f">
  <div class="wrap">
    <h2>Choose your hero</h2>
    <p class="lede">Twelve ready-to-play level 3 heroes, one for every class. Each already lives in or near Thornwick. Pick one, claim it, and your character sheet is ready in the class handbook.</p>
    <div class="filt" role="group" aria-label="Filter by difficulty">
      <button data-f="all" aria-pressed="true">All 12</button><button data-f="Easy" aria-pressed="false">Easy to play</button><button data-f="Medium" aria-pressed="false">Medium</button><button data-f="Tricky" aria-pressed="false">Tricky</button>
    </div>
    <div class="heroes heroGrid"></div>
    <p class="hnote">Numbers use D&amp;D 5th Edition rules at level 3 with standard ability scores. Tap Claim so nobody picks the same hero twice; tap again to release it.</p>
  </div>
</section>

<section class="band" id="classes">
  <div class="wrap">
    <h2>Class handbook</h2>
    <p class="lede">Backstories, personalities, full character sheets, attacks, spells and everything each class unlocks from level 1 to 20 for all twelve classes, plus a list of every weapon. Based on the 2014 5th Edition rules (the free SRD 5.1); the 2024 rules change some details.</p>
    <div class="ctabs" role="tablist" aria-label="Classes"></div>
    <div class="cpanel" role="tabpanel"></div>
  </div>
</section>

<section class="band" id="map">
  <div class="wrap">
    <h2>The road north</h2>
    <p class="lede">The mist hides what you haven't reached yet. Your Dungeon Master will lift it as your party travels.</p>
    <div class="mapgrid">
      <div class="mapbox" aria-label="Map from Thornwick through the Mistwood to the Hollow Fen"></div>
      <aside class="legend" aria-live="polite">
        <div class="k">Where the party is</div>
        <div class="acts" role="group" aria-label="Choose the act">
          <button data-a="1" aria-pressed="false">I</button><button data-a="2" aria-pressed="false">II</button><button data-a="3" aria-pressed="false">III</button><button data-a="4" aria-pressed="false">IV</button><button data-a="5" aria-pressed="false" aria-label="Dawn">&#9728;</button>
        </div>
        <h3 class="actName">Act I: The light goes out</h3>
        <p class="actText"></p>
        <p class="note">${dm ? 'DM: tap an act to move the party and clear the mist, on every screen at the table.' : o.role === 'solo' ? 'Playing on this device only: tap an act to move the party.' : 'Your DM moves the party. Your map follows along live.'}</p>
      </aside>
    </div>
  </div>
</section>

<section class="band" style="background:#12251f" id="gear">
  <div class="wrap">
    <h2>What you carry</h2>
    <p class="lede">Gifts, finds, and the things you have bought along the way.</p>
    <div class="gear"></div>
  </div>
</section>

<section class="band" id="faces">
  <div class="wrap">
    <h2>Faces in the mist</h2>
    <p class="lede">People and creatures you'll meet. More appear as your journey goes on.</p>
    <div class="faces"></div>
    <div class="handouts"></div>
  </div>
</section>

<section class="band" style="background:#12251f" id="towerSec">
  <div class="wrap">
    <h2>The crooked tower</h2>
    <p class="lede" hidden>What Pip remembers of the tower in the Hollow Fen.</p>
    <div class="tbody"></div>
  </div>
</section>

<section class="band" id="dice">
  <div class="wrap">
    <h2>Roll the dice</h2>
    <p class="lede">New to D&amp;D? When your hero tries something risky, roll a d20, add your bonus, and try to reach the number the DM has in mind.</p>
    <div class="dice">
      <div class="roller">
        <div class="dz" role="group" aria-label="Die">${[4, 6, 8, 10, 12, 20].map(d => `<button data-d="${d}" aria-pressed="${d === 20}">d${d}</button>`).join('')}</div>
        <div class="row"><label for="cnt">How many</label><div class="step"><button type="button" data-cnt="-1" aria-label="One die fewer">−</button><input id="cnt" type="number" inputmode="numeric" value="1" min="1" max="10"><button type="button" data-cnt="1" aria-label="One die more">+</button><span class="sronly" id="cntSay" aria-live="polite"></span></div></div>
        <div class="row typed"><label for="expr">Or type dice</label><input id="expr" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="2d6+3" aria-describedby="exprHint"><p class="hint" id="exprHint" aria-live="polite"></p></div>
        <div class="row rollfor"><label for="rollFor">Roll for</label><select id="rollFor"><option value="">Anything (type a bonus)</option></select></div>
        <div class="row"><label for="mod">Bonus</label><div class="step"><button type="button" data-step="-1" aria-label="Bonus down 1">−</button><input id="mod" type="number" value="0" min="-5" max="15"><button type="button" data-step="1" aria-label="Bonus up 1">+</button><span class="sronly" id="modSay" aria-live="polite"></span></div>${dm ? '<label class="secretbox"><input type="checkbox" id="secret"> Secret roll (only you see it)</label>' : ''}</div>
        <div class="row"><div class="md" role="group" aria-label="Roll mode">
          <button data-m="n" aria-pressed="true">Normal</button><button data-m="a" aria-pressed="false">Advantage</button><button data-m="d" aria-pressed="false">Disadvantage</button>
        </div></div>
        <button class="go">Roll</button>
        <label class="chk realdice"><input type="checkbox" class="realbox"> I roll real dice: the app asks what I rolled</label>
      </div>
      <div class="res" aria-live="polite">
        <div><div class="big">13</div><div class="how">d20 rolled 13</div><div class="flair"></div></div>
        <div class="ladder"></div>
      </div>
    </div>
    <div class="rules">
      <div><h3>Ability checks</h3><p>Climbing, sneaking, talking someone round. Roll d20 and add the skill bonus from your sheet.</p></div>
      <div><h3>Attacks</h3><p>Roll d20 plus your attack bonus. Match or beat the enemy's Armour Class to hit, then roll your weapon's damage die.</p></div>
      <div><h3>Advantage</h3><p>When luck is on your side, roll two d20s and keep the higher. Disadvantage: keep the lower.</p></div>
    </div>
  </div>
</section>
<footer class="band foot" style="background:#0a1613;text-align:center;color:var(--dim);font-size:15px">
  <p>${esc(c.title)}: a one-shot adventure for new heroes. Play it with the free D&amp;D Basic Rules. <a href="#/">All tales of Thornwick</a></p>
</footer>
</div>`;

  const main = $('.main', root);
  let state: PublicState | null = null;
  let act = 0;

  /* ---- art ---- */
  decorateSceneIn(c, $('#top', root));
  applyArtVars(c);
  const map = mountMap($('.mapbox', root), c);

  /* ---- what has been revealed: it arrives with the game state (or, solo, from the handbook's own act) ---- */
  const shown = (): Shown => state ? state.shown : o.secrets ? shownFor(o.secrets, { act, reveals: {} }) : NOTHING_SHOWN;
  /** Redraw only when it changes, so pictures aren't fetched again on every update. */
  const draw = (el: HTMLElement, html: string) => { if (el.dataset.k === html) return false; el.innerHTML = html; el.dataset.k = html; return true; };

  /* ---- gear ---- */
  const drawGear = (sh: Shown) => {
    // What this hero has won along the way: theirs alone, kept with what the party carries.
    const mine = (state?.members[o.me]?.prizes || []).map(p => `<div class="item prize" data-prize="${esc(p.id)}"><div><div class="k">Yours · won at ${esc(p.from)}</div><h3>${esc(p.name)}</h3><p>${p.gold ? `${p.gold} gold pieces, added to the Gold on your sheet.` : 'A keepsake of the night the lantern went out. It changes no roll, but it is yours.'}</p></div></div>`).join('');
    const hero = state?.members[o.me]?.hero;
    const counts = new Map<string, number>();
    for (const name of hero ? state?.kit?.[hero]?.bought || [] : []) counts.set(name, (counts.get(name) || 0) + 1);
    const bought = [...counts].map(([name, count]) => {
      const it = sh.shopItems?.find(i => i.name === name);
      if (!it) return '';
      return `<div class="item bought">${itemPicture(c, sh.art, it.id)}<div><div class="k">Yours · bought${count > 1 ? ` · ${count} held` : ''}</div><h3>${esc(it.name)}</h3><p>${esc(it.text)}</p></div></div>`;
    }).join('');
    const items = sh.items.map(it => {
      if (!it) return undiscovered('item');
      if (it.id === 'shard') return `<div class="item">${itemPicture(c, sh.art, 'shard')}<div><div class="k">${esc(it.kind)}</div><h3>${esc(it.name)}</h3><p>${esc(it.text)}</p></div></div>`;
      return `<div class="scroll">${sh.art['item.' + it.id] ? `<div class="scrollpic">${itemPicture(c, sh.art, it.id)}</div>` : ''}<h3>${esc(it.name)}</h3><blockquote>${it.text}</blockquote>${it.note ? `<p class="k">${esc(it.note)}</p>` : ''}</div>`;
    }).join('');
    draw($('.gear', root), mine + bought + items || '<p class="tempty">Nothing yet.</p>');
  };

  /* ---- heroes ---- */
  let filt = 'all';
  const solo = store.get<Record<string, 1>>('soloClaims:' + c.id, {});
  const owner = (n: string) => state ? Object.values(state.members).find(m => m.hero === n) : null;
  const claimInfo = (n: string) => {
    if (o.role === 'solo') { const t = !!solo[n]; return { taken: t, dis: false, label: t ? 'Claimed' : 'Claim this hero' }; }
    if (dm) { const m = owner(n); return { taken: !!m, dis: true, label: m ? 'Played by ' + (m.name || 'a player') : 'Free' }; }
    const m = owner(n);
    if (!m) return { taken: false, dis: false, label: 'Claim this hero' };
    if (m.id === o.me) return { taken: true, dis: false, label: 'Your hero (tap to release)' };
    return { taken: true, dis: true, label: 'Played by ' + (m.name || 'another player') };
  };
  const cardHtml = (h: any) => {
    const ci = claimInfo(h.n), t = ci.taken, dc = spellDc(h);
    return `<article class="hc${t ? ' taken' : ''}" style="--c:${h.col}">
        ${heroPortrait(c, h.n) ? img({ a: heroPortrait(c, h.n)!, cls: 'hcp', lazy: !o.play }) : ''}<div class="top"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[h.i]}</svg><div><h3>${esc(h.n)}</h3><div class="cls">${esc(h.c)}</div></div></div>
        <div class="body">
          <div><span class="pill">${h.d}</span><span style="font-size:15px">${esc(h.role)}</span></div>
          <div class="stats${dc ? ' s4' : ''}"><div><b>${h.ac}</b>Armour</div><div><b>${h.hp}</b>Hit points</div><div><b>${h.atk}</b>To hit</div>${dc ? `<div><b>${dc}</b>Spell DC</div>` : ''}</div>
          <ul>${h.m.map((x: string) => `<li>${esc(x)}</li>`).join('')}</ul>
          <p class="hook">${esc(h.h)}</p>
          <button class="claim" data-n="${esc(h.n)}" aria-pressed="${t}"${ci.dis ? ' disabled' : ''}>${esc(o.play && !t ? 'Play this hero' : ci.label)}</button>
        </div></article>`;
  };
  /** Play mode: one small tile per hero (they all fit on a phone); tapping one opens its card. */
  const tileHtml = (h: any) => {
    const m = owner(h.n), mine = !!m && m.id === o.me, tok = heroToken(c, h.n);
    return `<button class="ht${m ? ' taken' : ''}${mine ? ' mine' : ''}" data-hero="${esc(h.n)}" style="--c:${h.col}">
      ${tok ? img({ a: tok, cls: 'htp', alt: '' }) : `<svg class="htp" viewBox="0 0 24 24" aria-hidden="true">${IC[h.i]}</svg>`}
      <b>${esc(h.n)}</b><span>${esc(String(h.c).split(' ').slice(-1)[0])} · ${h.d}</span>${m ? `<em>${mine ? 'You' : esc(m.name || 'Taken')}</em>` : ''}</button>`;
  };
  const heroDlg = document.createElement('dialog');
  heroDlg.className = 'herodlg'; heroDlg.setAttribute('aria-label', 'Hero'); heroDlg.setAttribute('closedby', 'any');
  if (o.play) root.appendChild(heroDlg);
  let dlgHero = '';
  const drawHeroDlg = () => {
    const h: any = HEROES.find((x: any) => x.n === dlgHero); if (!h) return;
    heroDlg.innerHTML = `<form method="dialog"><button class="nx" aria-label="Close">&times;</button></form>${cardHtml(h)}`;
  };
  const drawHeroes = () => {
    const list = HEROES.filter((h: any) => c.heroes.includes(h.n) && (filt === 'all' || h.d === filt));
    $('.heroGrid', root).innerHTML = list.map(o.play ? tileHtml : cardHtml).join('');
    if (heroDlg.open) drawHeroDlg();
  };
  const claim = (n: string) => {
    if (o.role === 'solo') { if (solo[n]) Reflect.deleteProperty(solo, n); else solo[n] = 1; store.set('soloClaims:' + c.id, solo); drawHeroes(); }
    o.onClaim(n);
  };
  $('.heroGrid', root).addEventListener('click', e => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.ht');
    if (t) { dlgHero = t.dataset.hero!; drawHeroDlg(); heroDlg.showModal(); return; }
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.claim'); if (!b || b.disabled) return;
    claim(b.dataset.n!);
  });
  heroDlg.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.claim'); if (!b || b.disabled) return;
    heroDlg.close(); claim(b.dataset.n!);
  });
  $$('.filt button', root).forEach(b => b.addEventListener('click', () => {
    filt = b.dataset.f!; $$('.filt button', root).forEach(x => x.setAttribute('aria-pressed', String(x === b))); drawHeroes();
  }));

  /* ---- handbook ---- */
  setSheetPicture(cl => {
    const h: any = HEROES.find((x: any) => String(cl.who).startsWith(x.n));
    const t = h && heroToken(c, h.n);
    return t ? img({ a: t, cls: 'tok', alt: '' }) : '';
  });
  const handbook = mountHandbook($('.ctabs', root), $('.cpanel', root), cls => { o.onSheet(cls); fillRollFor(); });

  /* ---- party + rolls ---- */
  const myMember = () => state ? state.members[o.me] : undefined;
  const drawParty = () => {
    const box = $('.tparty', root);
    const ms = state ? Object.values(state.members) : [];
    if (!ms.length) { box.innerHTML = `<p class="tempty">${state ? 'Nobody has claimed a hero yet. Pick one in Choose your hero.' : 'Join a table to see the party here.'}</p>`; return; }
    ms.sort((a, b) => (a.id === o.me ? -1 : b.id === o.me ? 1 : a.hero.localeCompare(b.hero)));
    box.innerHTML = ms.map(p => partyCard(p, p.id === o.me && o.role === 'player', dm, c)).join('');
  };
  const pBox = $('.tparty', root);
  pBox.addEventListener('input', e => {
    const t = e.target as HTMLInputElement, f = t.dataset.pm as 'hp' | 'cond' | undefined;
    if (f && o.onPartyEdit) o.onPartyEdit(f, f === 'hp' ? num(t.value, 0) : t.value);
  });
  pBox.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pmx]'); if (!b || !o.onPartyEdit) return;
    const m = myMember(); if (!m) return;
    o.onPartyEdit('hp', Math.max(0, Math.min(m.max, m.hp + +b.dataset.pmx!)));
  });
  const drawRolls = () => { $('.rolls', root).innerHTML = rollsHtml(state ? state.rolls : localRolls); };
  const localRolls: Roll[] = [];

  /* ---- you banner (players) ---- */
  const drawYou = () => {
    const you = $('.you', root);
    const m = myMember();
    if (o.role !== 'player' || !m) { you.hidden = true; return; }
    const h: any = heroByName(m.hero);
    you.hidden = false;
    you.innerHTML = `<div class="youc" style="--c:${h?.col || '#333'}">${heroBadge(c, m.hero, h ? IC[h.i] : '')}<div><b>You are ${esc(m.hero)}</b><span>${esc(h?.c || '')} · ${m.hp} / ${m.max} HP · AC ${m.ac}</span></div><a class="btn" href="#classes" data-sheet="${esc(m.cls)}">${o.play ? 'My sheet' : 'Open my sheet'}</a></div>`;
  };
  $('.you', root).addEventListener('click', e => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-sheet]'); if (!a) return;
    e.preventDefault(); handbook.show(a.dataset.sheet!); $('#classes', root).scrollIntoView({ behavior: 'smooth' });
  });

  /* ---- map legend ---- */
  const setActUi = (a: number) => {
    const A = c.acts[a]; if (!A) return;
    $$('.acts button', root).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.a! === a)));
    $('.actName', root).textContent = A.n;
    $('.actText', root).textContent = A.d;
    $('.navAct', root).textContent = A.short;
    map.setAct(a);
  };
  $$<HTMLButtonElement>('.acts button', root).forEach(b => {
    if (o.role === 'player') b.disabled = true;
    b.addEventListener('click', () => {
      const a = +b.dataset.a!;
      if (o.role === 'solo') { store.set('soloAct:' + c.id, a); applyAct(a); }
      else o.onAct?.(a);
    });
  });

  /* ---- faces, tower, handouts: each thing not revealed yet is one "Not discovered yet" block ---- */
  const drawReveals = () => {
    const sh = shown();
    warmRevealed(sh.art);                                               // kept for offline play as each thing is found
    draw($('.faces', root), sh.faces.map(f => f ? `<article class="face" data-face="${esc(f.id)}">${facePortrait(sh.art, f)}<div><h3>${esc(f.name)}</h3><p>${esc(f.text)}</p></div></article>` : undiscovered('face')).join(''));
    // The tower: hidden, it is the placeholder alone (no drawing, no floors); revealed floor by floor, the mist
    // lifts off the drawing once every floor is.
    const fl = floorsOf(sh), tb = $('.tbody', root), open = towerOpen(sh);
    $('#towerSec .lede', root).hidden = !fl;
    const floors = fl ? `<div class="towergrid${sh.moreFloors ? ' partial' : ''}"><div class="tw">${towerInner(c, sh.art, false)}</div><div>${floorsList(sh, sh.art)}</div></div>` : undiscovered('tower');
    if (draw(tb, floors) && open) requestAnimationFrame(() => setTowerOpen(tb, true));
    map.reveal(sh);
    draw($('.handouts', root), sh.handouts.map(h => !h ? undiscovered('handout') : handoutPage(sh.art, h, 'handout') ?? `<div class="scroll handout"><h3>${esc(h.name)}</h3><blockquote>${h.text}</blockquote></div>`).join(''));
    drawGear(sh);
  };
  const applyAct = (a: number) => { if (a !== act) { act = a; setActUi(a); } drawReveals(); };

  /* ---- dice ---- */
  let die = 20, mode: Mode = 'n', reqId: string | undefined, label = '';
  const DCS: [string, number][] = [['Easy', 10], ['Medium', 13], ['Hard', 15]];
  // How hard was that? Only for a single d20; anything else clears it.
  const ladder = (total: number | null) => { $('.ladder', root).innerHTML = total == null ? '' : DCS.map(([n, v]) => `<div class="${total >= v ? 'hit' : ''}"><b>${v}</b>${n}${total >= v ? ' ✓' : ''}</div>`).join(''); };
  ladder(13);
  const pressDie = () => $$('.dz button', root).forEach(x => x.setAttribute('aria-pressed', String(!expr.value.trim() && +x.dataset.d! === die)));
  // Typed dice ("2d6+3") replace the die buttons and the Bonus box; touching either goes back to them.
  const expr = $<HTMLInputElement>('#expr', root), ehint = $('#exprHint', root);
  const EHINT = 'Like 2d6+3, d8-1 or 3d6. Put the bonus in what you type: the Bonus box is not added.';
  // The hint is a live region: only touch it when it changes, or a screen reader repeats it on every key.
  const say = (t: string, bad = false) => { if (ehint.textContent !== t) ehint.textContent = t; ehint.classList.toggle('bad', bad); };
  const exprOk = () => { expr.removeAttribute('aria-invalid'); say(EHINT); };
  const untype = () => { if (expr.value) { expr.value = ''; exprOk(); pressDie(); } };
  exprOk();
  expr.addEventListener('input', () => { exprOk(); pressDie(); if (sel.value) { sel.value = ''; label = ''; } });
  expr.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); doRoll(); } });
  $$('.dz button', root).forEach(b => b.addEventListener('click', () => { die = +b.dataset.d!; expr.value = ''; exprOk(); pressDie(); }));
  const setMode = (m: Mode) => { mode = m; $$('.md button', root).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.m === m))); };
  $$('.md button', root).forEach(b => b.addEventListener('click', () => setMode(b.dataset.m as Mode)));
  // The iPhone number keypad (inputmode=numeric) has no minus key: the box opens the keyboard that has one, and −/+ sit beside it.
  const modIn = $<HTMLInputElement>('#mod', root);
  modIn.addEventListener('input', untype);
  // The new bonus is read out after a -/+ tap (the button's own name doesn't change), and only then.
  const modSay = $('#modSay', root);
  $$('[data-step]', root).forEach(b => b.addEventListener('click', () => {
    untype(); const v = Math.max(-5, Math.min(15, (parseInt(modIn.value, 10) || 0) + +b.dataset.step!));
    modIn.value = String(v); modSay.textContent = `Bonus ${v >= 0 ? '+' : '−'}${Math.abs(v)}`;
  }));
  // How many of the chosen die (a Fireball's 8d6 without typing it), with − and + beside it like Bonus.
  const cntIn = $<HTMLInputElement>('#cnt', root), cntSay = $('#cntSay', root);
  const count = () => Math.max(1, Math.min(10, parseInt(cntIn.value, 10) || 1));
  // A skill, a save or a roll the DM asked for is one d20: several dice let go of it.
  const many = () => { untype(); if (count() > 1 && (sel.value || reqId)) { sel.value = ''; label = ''; reqId = undefined; } };
  cntIn.addEventListener('input', many);
  $$('[data-cnt]', root).forEach(b => b.addEventListener('click', () => {
    const v = Math.max(1, Math.min(10, count() + +b.dataset.cnt!));
    cntIn.value = String(v); cntSay.textContent = `${v} ${v === 1 ? 'die' : 'dice'}`; many();
  }));
  const sel = $<HTMLSelectElement>('#rollFor', root);
  const mySheet = () => {
    const m = myMember();
    const name = m ? m.hero : o.role === 'solo' ? Object.keys(solo)[0] : '';
    const cl = name ? classOf(heroByName(name)) : null;
    return cl ? getSheet(cl) : null;
  };
  const fillRollFor = () => {
    const s = mySheet(); const keep = sel.value;
    sel.innerHTML = '<option value="">Anything (type a bonus)</option>' + (s ? rollOptions(s).map(r => `<option value="${r.key}" data-mod="${r.mod}">${esc(r.label)} (${r.mod >= 0 ? '+' : ''}${r.mod})</option>`).join('') : '');
    sel.value = keep; if (sel.value !== keep) sel.value = '';
    $('.rollfor', root).hidden = !s;
  };
  sel.addEventListener('change', () => {
    const opt = sel.selectedOptions[0];
    reqId = undefined; untype();
    label = sel.value ? opt.textContent!.replace(/ \([+-]\d+\)$/, '') : '';
    if (sel.value) { modIn.value = opt.dataset.mod!; die = 20; cntIn.value = '1'; pressDie(); }
  });
  const showRoll = (r: DiceResult, d: number, lbl: string) => {
    const big = $('.big', root);
    big.textContent = String(r.total); big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop');
    $('.how', root).textContent = (lbl ? lbl + ': ' : '') + r.how;
    $('.flair', root).textContent = r.flair;
    ladder(d === 20 ? r.total : null);
    if (!state) { localRolls.unshift({ id: String(Date.now()), who: 'You', hero: '', label: lbl, how: r.how, total: r.total, die: d, flair: r.flair, at: Date.now() }); localRolls.length = Math.min(localRolls.length, 12); drawRolls(); }
  };
  const doRoll = async () => {
    let r: DiceResult | null;
    if (expr.value.trim()) {
      const p = parseDice(expr.value);
      if (!p) { expr.setAttribute('aria-invalid', 'true'); say('Dice look like 2d6+3, d8-1 or 3d6: up to 10 dice, d2 to d100, then any bonus.', true); expr.focus(); return; }
      // Advantage and Disadvantage are for one d20: anything else rolls normally, and the buttons say so.
      if (mode !== 'n' && !(p.n === 1 && p.die === 20)) { setMode('n'); say('Advantage and Disadvantage only work on a single d20, so this was a normal roll.'); }
      r = await askDice(p.die, mode, p.mod, p.n, label || undefined);                 // several dice come back as die 0: never a natural 20
    } else {
      let m = parseInt(modIn.value, 10); if (isNaN(m)) m = 0;
      const n = count(); cntIn.value = String(n);
      if (mode !== 'n' && n > 1) { setMode('n'); say('Advantage and Disadvantage only work on a single d20, so this was a normal roll.'); }
      r = await askDice(die, mode, m, n, label || undefined);
    }
    if (!r) return;
    showRoll(r, r.die, label);
    o.onRoll(r, label, reqId);
    reqId = undefined;
  };
  $('.go', root).addEventListener('click', doRoll);
  realDice.bind($<HTMLInputElement>('.realbox', root));

  /* ---- notepad (ported) ---- */
  const npad = $('.npad', root), ntab = $('.ntab', root), notes = $<HTMLTextAreaElement>('#notes', root), nstat = $('.nstat', root);
  const NK = `notes:${c.id}:${o.role === 'dm' ? 'dm' : 'me'}`;
  notes.value = store.get(NK, '');
  const setPad = (open: boolean) => {
    npad.classList.toggle('open', open); npad.inert = !open;            // closed: out of the tab order and unread, not just off screen
    ntab.setAttribute('aria-expanded', String(open)); ntab.style.display = open ? 'none' : '';
    document.body.classList.toggle('notes-open', open);
    if (open) notes.focus({ preventScroll: true });
    store.set('notesOpen', open);
  };
  ntab.addEventListener('click', () => setPad(true));
  $('.nx', root).addEventListener('click', () => { setPad(false); ntab.focus(); });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && npad.classList.contains('open')) { setPad(false); ntab.focus(); } });
  let nt = 0 as unknown as ReturnType<typeof setTimeout>;
  notes.addEventListener('input', () => { nstat.textContent = 'Saving...'; clearTimeout(nt); nt = setTimeout(() => { nstat.textContent = store.set(NK, notes.value) ? 'Saved on this device' : 'Could not save here'; }, 400); });
  $('.ncopy', root).addEventListener('click', async () => { try { await navigator.clipboard.writeText(notes.value); nstat.textContent = 'Copied'; } catch { notes.select(); nstat.textContent = 'Press Ctrl+C to copy'; } });
  $('.nclear', root).addEventListener('click', e => { const b = e.currentTarget as HTMLElement; if (!armed(b, 'Clear', 'Tap again to clear')) return; notes.value = ''; store.set(NK, ''); nstat.textContent = 'Cleared'; });
  if (store.get('notesOpen', false) && innerWidth > 900) setPad(true);

  /* ---- scroll spy (ported) ---- */
  const links = $$<HTMLAnchorElement>('.nav a.lnk', root);
  links.forEach(l => l.addEventListener('click', e => { e.preventDefault(); const t = root.querySelector(l.dataset.jump!); t?.scrollIntoView({ behavior: 'smooth' }); }));
  const secs = links.map(l => root.querySelector<HTMLElement>(l.dataset.jump!));
  const spy = () => {
    const y = innerHeight * .35; let idx = 0;
    secs.forEach((s, i) => { if (s && s.offsetParent !== null && s.getBoundingClientRect().top <= y) idx = i; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) idx = secs.length - 1;
    links.forEach((l, i) => { l.classList.toggle('on', i === idx); if (i === idx) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
  };
  addEventListener('scroll', spy, { passive: true }); addEventListener('resize', spy);

  /* ---- first paint ---- */
  const start = store.get<number>('soloAct:' + c.id, 1);
  applyAct(o.role === 'solo' ? start : 1);
  drawHeroes(); drawParty(); drawRolls(); fillRollFor(); spy();

  let lastMine = '';
  return {
    root, main, handbook, map,
    update(s) {
      state = s;
      if (s) applyAct(s.act);
      drawHeroes(); drawRolls(); drawYou(); drawReveals();
      if (!editing(pBox)) drawParty();
      const m = myMember();
      const mine = m ? m.cls : '';
      if (mine !== lastMine) { lastMine = mine; handbook.setMine(mine); fillRollFor(); }
    },
    setStatus(status, here, role) { $('.tStatus', root).textContent = status; $('.tHere', root).textContent = here; $('.tRole', root).textContent = role; },
    insertAfter(id, el) { const s = root.querySelector('#' + id); s?.after(el); secs.splice(0, secs.length, ...links.map(l => root.querySelector<HTMLElement>(l.dataset.jump!))); },
    setRollFor(key, l, rid) {
      fillRollFor();
      sel.value = [...sel.options].some(op => op.value === key) ? key : '';
      sel.dispatchEvent(new Event('change'));
      label = l; reqId = rid;
    },
    rollNow: doRoll,
    async rollWith(d, m, md, lbl, rid) { const r = await askDice(d, md, m, 1, lbl); if (r) { showRoll(r, d, lbl); o.onRoll(r, lbl, rid); } return r; }
  };
}

export function partyCard(p: Member, editable: boolean, dm: boolean, c?: Campaign) {
  const hp = Number(p.hp) || 0, mx = Math.max(1, Number(p.max) || 1);
  const pct = Math.max(0, Math.min(100, hp / mx * 100));
  const h: any = heroByName(p.hero);
  const down = hp <= 0;
  return `<article class="pm${editable ? ' me' : ''}${down ? ' down' : ''}" data-id="${esc(p.id)}"><div class="pmh${c && heroToken(c, p.hero) ? ' withtok' : ''}"><i class="dotl${p.online ? ' on' : ''}" title="${p.online ? 'Here now' : 'Away'}"></i>${c && heroToken(c, p.hero) ? img({ a: heroToken(c, p.hero)!, cls: 'tok', alt: '' }) : ''}<div><b>${esc(p.hero || '')}</b><span>${esc(h ? h.c : '')} · ${esc(editable ? 'You' : (p.name || 'A player'))}</span></div><span class="pac">AC ${esc(String(Number(p.ac) || 0))}</span></div>
    <div class="hpbar"><i style="width:${pct}%"></i></div>
    ${editable ? `<div class="pmed"><label>HP <input type="number" inputmode="numeric" data-pm="hp" value="${hp}"></label><span>/ ${mx}</span><button data-pmx="-1">−1</button><button data-pmx="-5">−5</button><button data-pmx="1">+1</button><button data-pmx="5">+5</button></div>
    <label class="pmc">Conditions <input type="text" data-pm="cond" value="${esc(p.cond || '')}" placeholder="e.g. poisoned"></label>`
    : `<div class="pmro"><span><b>${hp}</b> / ${mx} HP${Number(p.temp) ? ` (+${Number(p.temp)} temp)` : ''}</span><span>${p.cond ? esc(p.cond) : 'No conditions'}</span></div>`}
    ${dm ? `<div class="pmdm"><span>Passive Perception <b>${p.pp}</b></span><button data-dmhp="-5">−5</button><button data-dmhp="-1">−1</button><button data-dmhp="1">+1</button><button data-dmhp="5">+5</button><button data-dmkick class="kick">Remove</button></div>` : ''}
  </article>`;
}
