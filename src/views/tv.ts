/**
 * The shared screen at the table. Shows only what everyone may see; it has no controls.
 *
 * It is laid out like a stage, not a page: one scene in the main area (the map, a picture, whoever's turn it is),
 * the read-aloud text in a band underneath it, and everything else in the rail on the right (where the party is,
 * the fight or the party, the last roll). Nothing sits on top of anything else. Text is sized for a sofa:
 * nothing smaller than 24px on a 1080p screen, scaling with the screen.
 */
import { heroByName, IC } from '../world/rules.js';
import type { Campaign } from '../campaigns/types';
import { outcome, CHEERS, deedLines, floorsOf, mvpWords, type PublicState, type Roll } from '../sync/state';
import { Client, outdatedNotice, type ClientStatus } from '../sync/client';
import { $, esc, reduceMotion } from '../lib/dom';
import { fmtCode } from '../lib/store';
import { qrSvg, joinUrl } from '../lib/qr';
import { mountMap } from '../components/map';
import { mountBattle } from '../components/battle';
import { knownHtml } from '../components/known';
import { LANTERN } from './book';
import { wakeLock } from '../lib/wake';
import { helpButton, firstVisit } from '../components/tour';
import { TV as TOUR, VERSION } from './tours';
import { sceneHtml, decorateSceneIn, applyArtVars, facePortrait, itemPicture, handoutPage, towerInner, setTowerOpen, floorsList, towerOpen, heroBadge, heroToken, heroPortrait, img, warmArt, warmRevealed } from '../components/art';
import { tvSound } from './tvsound';
import '../styles/tv.css';

const SEATS = 5;
const ROMAN = ['', 'Act I', 'Act II', 'Act III', 'Act IV', 'Dawn'];

/** The die that was rolled, face on (d4, d6, d8, d10, d12, d20), for the TV's roll card. */
const DICE: Record<number, string> = {
  4: '<path d="M50.0 6.0 94.0 90.0 6.0 90.0Z" fill="#1c3a35"/><path d="M50.0 6.0 94.0 90.0 6.0 90.0Z" fill="#13261f" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 6.0 94.0 90.0 6.0 90.0Z" fill="none" stroke="#c9973a" stroke-width="2.4" stroke-linejoin="round"/>',
  6: '<path d="M16.0 32.0 28.0 14.0 88.0 14.0 88.0 74.0 76.0 92.0 16.0 92.0Z" fill="#1c3a35"/><path d="M16.0 32.0 28.0 14.0 88.0 14.0 76.0 32.0Z" fill="#33735a" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M76.0 32.0 88.0 14.0 88.0 74.0 76.0 92.0Z" fill="#31594d" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M16.0 32.0 76.0 32.0 76.0 92.0 16.0 92.0Z" fill="#13261f" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M16.0 32.0 28.0 14.0 88.0 14.0 88.0 74.0 76.0 92.0 16.0 92.0Z" fill="none" stroke="#c9973a" stroke-width="2.4" stroke-linejoin="round"/>',
  8: '<path d="M50.0 5.0 89.0 27.5 89.0 72.5 50.0 95.0 11.0 72.5 11.0 27.5Z" fill="#1c3a35"/><path d="M11.0 27.5 50.0 5.0 89.0 27.5Z" fill="#33735a" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M89.0 27.5 89.0 72.5 50.0 95.0Z" fill="#31594d" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 95.0 11.0 72.5 11.0 27.5Z" fill="#234737" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M11.0 27.5 89.0 27.5 50.0 95.0Z" fill="#13261f" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 5.0 89.0 27.5 89.0 72.5 50.0 95.0 11.0 72.5 11.0 27.5Z" fill="none" stroke="#c9973a" stroke-width="2.4" stroke-linejoin="round"/>',
  10: '<path d="M50.0 4.0 92.0 48.0 50.0 96.0 8.0 48.0Z" fill="#1c3a35"/><path d="M50.0 4.0 8.0 48.0 28.0 56.0Z" fill="#33735a" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 4.0 72.0 56.0 92.0 48.0Z" fill="#31594d" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M8.0 48.0 28.0 56.0 50.0 68.0 50.0 96.0Z" fill="#234737" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M92.0 48.0 50.0 96.0 50.0 68.0 72.0 56.0Z" fill="#14302a" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 4.0 28.0 56.0 50.0 68.0 72.0 56.0Z" fill="#13261f" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 4.0 92.0 48.0 50.0 96.0 8.0 48.0Z" fill="none" stroke="#c9973a" stroke-width="2.4" stroke-linejoin="round"/>',
  12: '<path d="M50.0 6.0 77.0 14.8 93.7 37.8 93.7 66.2 77.0 89.2 50.0 98.0 23.0 89.2 6.3 66.2 6.3 37.8 23.0 14.8Z" fill="#1c3a35"/><path d="M50.0 31.0 70.0 45.5 93.7 37.8 77.0 14.8 50.0 6.0Z" fill="#33735a" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M70.0 45.5 62.3 69.0 77.0 89.2 93.7 66.2 93.7 37.8Z" fill="#31594d" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M62.3 69.0 37.7 69.0 23.0 89.2 50.0 98.0 77.0 89.2Z" fill="#234737" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M37.7 69.0 30.0 45.5 6.3 37.8 6.3 66.2 23.0 89.2Z" fill="#14302a" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M30.0 45.5 50.0 31.0 50.0 6.0 23.0 14.8 6.3 37.8Z" fill="#66756f" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 31.0 70.0 45.5 62.3 69.0 37.7 69.0 30.0 45.5Z" fill="#13261f" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 6.0 77.0 14.8 93.7 37.8 93.7 66.2 77.0 89.2 50.0 98.0 23.0 89.2 6.3 66.2 6.3 37.8 23.0 14.8Z" fill="none" stroke="#c9973a" stroke-width="2.4" stroke-linejoin="round"/>',
  20: '<path d="M50.0 5.0 89.0 27.5 89.0 72.5 50.0 95.0 11.0 72.5 11.0 27.5Z" fill="#1c3a35"/><path d="M11.0 27.5 50.0 5.0 50.0 30.0Z" fill="#33735a" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 5.0 89.0 27.5 50.0 30.0Z" fill="#31594d" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M89.0 27.5 72.0 67.0 50.0 30.0Z" fill="#234737" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M89.0 27.5 89.0 72.5 72.0 67.0Z" fill="#14302a" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M89.0 72.5 50.0 95.0 72.0 67.0Z" fill="#66756f" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 95.0 28.0 67.0 72.0 67.0Z" fill="#2a5444" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 95.0 11.0 72.5 28.0 67.0Z" fill="#33735a" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M11.0 72.5 11.0 27.5 28.0 67.0Z" fill="#31594d" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M11.0 27.5 50.0 30.0 28.0 67.0Z" fill="#234737" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 30.0 72.0 67.0 28.0 67.0Z" fill="#13261f" stroke="#a79a69" stroke-opacity=".7" stroke-width="1.35" stroke-linejoin="round"/><path d="M50.0 5.0 89.0 27.5 89.0 72.5 50.0 95.0 11.0 72.5 11.0 27.5Z" fill="none" stroke="#c9973a" stroke-width="2.4" stroke-linejoin="round"/>',
};

export function tvView(root: HTMLElement, c: Campaign, room: string) {
  document.body.classList.add('tvmode');
  root.innerHTML = `
<div class="tv" data-mode="lobby">
  <div class="tvwait">
    ${sceneHtml(c)}
    <div class="lobby">
      <div class="lt"><div class="tvbrand">${LANTERN}<span>Tales of Thornwick</span></div><h1>${esc(c.title)}</h1><p>${esc(c.tagline)}</p>
        <div class="seats" aria-label="Heroes at the table"></div>
        <p class="tvst">Waiting for the Dungeon Master…</p></div>
      <div class="lj"><div class="qr">${qrSvg(joinUrl(room, 'join', c.id))}</div><div class="k">Join on your phone</div><b>${fmtCode(room)}</b><span>Scan the code with your camera, or open the app and type it in</span></div>
    </div>
  </div>
  <div class="tvstage">
    <div class="tvmain">
      <div class="tvknown" hidden aria-label="People you've met"></div>
      <div class="tvmapwrap"><div class="tvmapbox"></div></div>
      <div class="tvbattle" hidden></div>
      <div class="tvspot" hidden></div>
      <div class="tvmoment" hidden aria-live="polite"></div>
      <div class="tvcheers" aria-hidden="true"></div>
    </div>
    <div class="tvnar" hidden></div>
  </div>
  <aside class="tvside">
    <div class="tvact"><div class="k">Where the party is</div><h2></h2></div>
    <div class="tvclock" hidden></div>
    <div class="tvenc" hidden></div>
    <div class="tvchal" hidden></div>
    <div class="tvparty"></div>
    <div class="tvroll" hidden aria-live="polite"></div>
    <div class="tvlog" hidden><div class="k">Rolls</div><ul class="rolls tvrolls" tabindex="0" aria-label="Every roll, newest first"></ul></div>
    <div class="tvjoin"></div>
  </aside>
  <button class="tvfs" aria-label="Full screen">⛶</button>
  <div class="tvconn"></div>
  <button class="tvsnd" hidden>Tap here once to switch the sound on</button>
</div>`;
  const tv = $('.tv', root), tvWait = $('.tvwait', root);
  decorateSceneIn(c, tvWait);
  applyArtVars(c);
  const map = mountMap($('.tvmapbox', root), c);
  const bm = mountBattle($('.tvbattle', root), { role: 'tv' });
  map.setAct(1, true);

  const fs = $('.tvfs', root);
  fs.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); wakeLock(true); });
  document.addEventListener('fullscreenchange', () => fs.classList.toggle('on', !!document.fullscreenElement));

  /* ---- sound: only when the DM has switched it on, and only after someone has tapped the TV once ---- */
  const sound = tvSound(), sndHint = $<HTMLButtonElement>('.tvsnd', root);
  const unlock = () => { sound.unlock(); setTimeout(() => { sndHint.hidden = !sound.needsTap(); }, 300); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);

  /* ---- moments: a held beat that takes the main area for a few seconds (a new act, a natural 20 or 1) ---- */
  const momentEl = $('.tvmoment', root);
  let momentT = 0 as unknown as ReturnType<typeof setTimeout>;
  /**
   * Cards take turns. One that is showing is never cut off by the next: the next waits. Story cards (a new act, a
   * fight beginning, the lantern blazing) go ahead of dice cards (a natural 20 or 1) in the line, and a dice card
   * that is holding a story card up steps aside after a moment. A card that has waited too long is dropped: a
   * natural 20 from ten seconds ago is old news.
   */
  interface Card { cls: string; html: string; ms: number; dice: boolean; bd?: string; at: number }
  let showing: Card | null = null, shownAt = 0;
  const waiting: Card[] = [];
  const showCard = (m: Card) => {
    showing = m; shownAt = Date.now();
    momentEl.style.setProperty('--bd', m.bd ? `url("${m.bd}")` : 'none');
    momentEl.className = 'tvmoment ' + m.cls; momentEl.innerHTML = m.html; momentEl.hidden = false;
    // With others waiting, a card keeps to a shorter turn so a run of them doesn't hold the stage for long.
    clearTimeout(momentT); momentT = setTimeout(nextCard, waiting.some(x => !x.dice || m.dice) ? Math.min(m.ms, least(m)) : m.ms);   // a dice card waiting never hurries a story card
  };
  /** The least time a card is on screen once something is waiting behind it: long enough to read. */
  const least = (m: Card) => m.dice ? 1200 : 2600;
  const nextCard = () => {
    showing = null;
    waiting.sort((x, y) => Number(x.dice) - Number(y.dice) || x.at - y.at);          // story first, then in order
    for (let m; (m = waiting.shift());) if (Date.now() - m.at < (m.dice ? 6000 : 20000)) { showCard(m); return; }
    momentEl.hidden = true;
  };
  const moment = (cls: string, html: string, ms: number, o: { dice?: boolean; bd?: string } = {}) => {
    const m: Card = { cls, html, ms, dice: !!o.dice, bd: o.bd, at: Date.now() };
    if (!showing) { showCard(m); return; }
    if (m.dice) { const i = waiting.findIndex(x => x.dice); if (i >= 0) waiting.splice(i, 1); }   // only the latest dice card waits
    waiting.push(m);
    if (waiting.length > 4) waiting.splice(waiting.findIndex(x => x.dice) >= 0 ? waiting.findIndex(x => x.dice) : 0, 1);
    // The card on screen finishes its shorter turn and lets the line move. (A dice card waiting never hurries a story card.)
    if (!m.dice || showing.dice) { const on = Date.now() - shownAt, left = Math.max(0, Math.min(showing.ms - on, least(showing) - on)); clearTimeout(momentT); momentT = setTimeout(nextCard, left); }
  };

  /* ---- the last roll: it has its own place in the rail, so it never covers the scene ---- */
  let lastRoll = '', lastRollKey = '', lastFight: string | null = null, lastCheck: string | null = null;
  let talkDoneAt = 0, talkT = 0 as unknown as ReturnType<typeof setTimeout>;
  let wasWon = false, downSeen: Set<string> | null = null, rendered = false, lastClock: string | null = null, bubbles = 0;
  const cheered = new Set<string>();
  const yields = new Set<string>(), beats = new Set<string>();                                       // surrenders already announced (an Undo can bring an old one back)
  const rollKey = (r: Roll) => `${r.id}:${r.ok}:${r.dealt ?? ''}`;
  let rollT = 0 as unknown as ReturnType<typeof setTimeout>;
  const natOf = (r: Roll) => r.die === 20 && /rolled 20\b|kept 20\b/.test(r.how) ? 20 : r.die === 20 && /rolled 1\b|kept 1\b/.test(r.how) ? 1 : 0;
  const rollHtml = (r: Roll) => {
    const h: any = heroByName(r.hero), shape = DICE[r.die];
    return `<div class="who">${h ? heroBadge(c, h.n, IC[h.i]) : ''}<span>${esc(r.hero || r.who)}</span></div>${r.label ? `<div class="lbl2">${esc(r.label)}</div>` : ''}${shape ? `<div class="d20 pop"><svg viewBox="0 0 100 100" aria-hidden="true">${shape}</svg><div class="big">${r.total}</div></div>` : `<div class="big pop">${r.total}</div>`}<div class="how">${esc(r.how)}</div>${r.flair && r.flair !== 'Critical hit!' ? `<div class="flair">${esc(r.flair)}</div>` : ''}${outcome(r) ? `<div class="${r.kind === 'heal' || r.ok === true ? 'pass' : 'fail'}">${esc(outcome(r))}</div>` : ''}`;
  };
  /** A roll in the history: the number, who and what for, and what came of it in a word or two. */
  const short = (r: Roll) => r.kind === 'attack' ? (r.ok ? `Hit${r.dealt !== undefined ? ' · ' + r.dealt : ''}` : 'Miss') : r.kind === 'heal' ? `+${r.dealt ?? r.total}` : r.kind === 'save' ? (r.ok ? 'Saved' : 'Failed') : r.ok === true ? 'Pass' : r.ok === false ? 'Fail' : '';
  const logHtml = (rolls: Roll[]) => rolls.map((r, i) => `<li${i === 0 ? ' class="new"' : ''}><b class="rt">${r.total}</b><div><span>${esc(r.hero || r.who)}</span>${r.label ? ' · ' + esc(r.label) : ''}</div>${short(r) ? `<strong class="${r.kind === 'heal' || r.ok === true ? 'pass' : 'fail'}">${short(r)}</strong>` : ''}</li>`).join('');
  const showRoll = (r: Roll, fresh: boolean) => {
    const el = $('.tvroll', root), h: any = heroByName(r.hero), nat = natOf(r);
    el.className = 'tvroll' + (nat === 20 ? ' nat20' : nat === 1 ? ' nat1' : '') + (fresh ? '' : ' old');
    el.style.setProperty('--c', h?.col || '#3a4a44');
    el.innerHTML = rollHtml(r);
    el.hidden = !fresh;                                                  // only a roll made just now gets the big card
    clearTimeout(rollT);
    if (!fresh) return;
    rollT = setTimeout(() => { el.hidden = true; }, 9000);               // then it joins the history underneath
    sound.dice();
    if (nat && tv.dataset.mode === 'stage') {
      moment(nat === 20 ? 'nat20' : 'nat1', `<div class="mk">${esc(r.hero || r.who)}${r.label ? ` · ${esc(r.label)}` : ''}</div><h2>${nat === 20 ? 'Natural 20!' : 'Natural 1'}</h2><p>${nat === 20 ? 'Something amazing happens.' : 'Oh no.'}</p>`, 3200, { dice: true });
      if (nat === 20) sound.nat20(); else sound.nat1();
    }
  };

  /** The MVP vote on the ending: how many have voted (never for whom), then the result. */
  const mvpTv = (s: PublicState) => {
    const v = s.mvp; if (!v) return '';
    return v.result ? `<p class="mvp"><span class="k">MVP</span>${esc(mvpWords(v.result))}</p>` : `<p class="mvp open">Vote for the MVP on your phone · ${v.voted.length} of ${v.voters} ${v.voters === 1 ? 'has' : 'have'} voted</p>`;
  };
  const spotHtml = (s: PublicState) => {
    const sp = s.spotlight;
    if (s.ending) {
      const e = s.shown.ending;
      if (e) return `<div class="spotcard ending"><div class="k">The end</div><h2>${esc(e.name)}</h2><p>${esc(e.text)}</p>${deedLines(s).map(t => `<p class="deed">${esc(t)}</p>`).join('')}<p class="rw"><b>Rewards:</b> ${esc(c.rewards)}</p><p class="rw tally">${s.recap.rolls} rolls · ${s.recap.nat20} natural ${s.recap.nat20 === 1 ? '20' : '20s'} · ${s.recap.nat1} natural ${s.recap.nat1 === 1 ? '1' : '1s'} · ${s.recap.fights} ${s.recap.fights === 1 ? 'fight' : 'fights'}</p>${(() => { const ls = Object.values(s.members).filter(m => m.last).sort((a, b) => a.hero.localeCompare(b.hero)); return ls.length ? `<ul class="lasts">${ls.map(m => `<li><b>${esc(m.hero)}</b><span>${esc(m.last)}</span></li>`).join('')}</ul>` : ''; })()}${mvpTv(s)}${c.dedication ? `<p class="dedic">${esc(c.dedication)}</p>` : ''}</div>`;
    }
    if (!sp || sp.kind === 'map') return '';
    if (sp.kind === 'hero') {
      const h: any = heroByName(sp.id), m = Object.values(s.members).find(x => x.hero === sp.id), p = heroPortrait(c, sp.id);
      const pct = m ? Math.max(0, Math.min(100, m.hp / Math.max(1, m.max) * 100)) : 0;
      return `<div class="spotcard herocard" style="--c:${h?.col || '#3a4a44'}">${p ? img({ a: p, cls: 'hp1' }) : `<svg viewBox="0 0 24 24" aria-hidden="true">${h ? IC[h.i] : ''}</svg>`}<div><div class="k">${m?.name ? esc(m.name) + '\'s turn' : 'Their turn'}</div><h2>${esc(sp.id)}</h2>${h ? `<p>${esc(h.c)}</p>` : ''}${m ? `<div class="hpline"><div class="hpbar"><i style="width:${pct}%"></i></div><b>${m.hp}<small>/${m.max} HP</small></b></div>` : ''}</div></div>`;
    }
    if (sp.kind === 'monster') return sp.src ? `<div class="spotcard monster"><img src="${esc(sp.src)}" alt="${esc(sp.name || '')}" width="1600" height="900" decoding="async"><h2>${esc(sp.name || '')}</h2></div>` : `<div class="spotcard monster"><h2>${esc(sp.name || '')}</h2></div>`;
    // Only what the DM has revealed arrives with its text, so that is all the TV can show.
    if (sp.kind === 'face') { const f = s.shown.faces.find(x => x?.id === sp.id); if (f) return `<div class="spotcard face">${facePortrait(s.shown.art, f)}<div><h2>${esc(f.name)}</h2><p>${esc(f.text)}</p></div></div>`; }
    if (sp.kind === 'item') {
      const it = s.shown.items.find(x => x?.id === sp.id);
      if (it?.id === 'shard') return `<div class="spotcard item">${itemPicture(c, s.shown.art, 'shard')}<div><div class="k">${esc(it.kind)}</div><h2>${esc(it.name)}</h2><p>${esc(it.text)}</p></div></div>`;
      if (it) return `<div class="scroll spotscroll">${s.shown.art['item.' + it.id] ? `<div class="scrollpic">${itemPicture(c, s.shown.art, it.id)}</div>` : ''}<h3>${esc(it.name)}</h3><blockquote>${it.text}</blockquote>${it.note ? `<p class="k">${esc(it.note)}</p>` : ''}</div>`;
    }
    if (sp.kind === 'handout') { const h = s.shown.handouts.find(x => x?.id === sp.id); if (h) return handoutPage(s.shown.art, h, 'spotpage') ?? `<div class="scroll spotscroll"><h3>${esc(h.name)}</h3><blockquote>${h.text}</blockquote></div>`; }
    if (sp.kind === 'tower') return `<div class="spotcard tower"><div class="tw">${towerInner(c, s.shown.art, towerOpen(s.shown))}</div>${floorsOf(s.shown) ? floorsList(s.shown, s.shown.art) : ''}</div>`;
    return '';
  };

  /* The people the party has met: avatars beside the map once the TV is back on the map, unless the DM hides them. */
  const spotKey = (sp: PublicState['spotlight']) => !sp || sp.kind === 'map' ? '' : sp.kind === 'tower' ? 'tower' : `${sp.kind}:${sp.id}`;
  let lastSeen = '';
  const drawKnown = (s: PublicState) => {
    const el = $('.tvknown', root);
    const now = spotKey(s.spotlight);
    if (now) lastSeen = now;
    const html = s.showKnown === false || now || s.ending ? '' : knownHtml(s.shown, lastSeen);   // a DM on an older app sends no switch: on
    el.hidden = !html;
    if (el.hidden) return;
    if (el.dataset.k !== html) { el.innerHTML = html; el.dataset.k = html; }
  };

  /** A fighter's picture: heroes from the campaign's art, monsters only from the URL the DM put in the fight. */
  const fighterPic = (x: PublicState['encounter']['list'][number]) => {
    const t = x.kind === 'hero' ? heroToken(c, x.name) : null;
    if (t) return img({ a: t, cls: 'ftok', alt: '' });
    return x.art ? `<img class="ftok" src="${esc(x.art)}" alt="" width="256" height="256" decoding="async">` : '';
  };

  /** Read-aloud text always fits its band: long passages step down in size rather than being cut off. */
  const fitNar = (nar: HTMLElement) => {
    const p = nar.querySelector<HTMLElement>('p'); if (!p) return;
    p.style.fontSize = '';
    for (let i = 0; i < 6 && nar.scrollHeight > nar.clientHeight + 1; i++) p.style.fontSize = `${1.5 - (i + 1) * 0.08}em`;
  };

  const seatsHtml = (s: PublicState | null) => {
    const ms = s ? Object.values(s.members).sort((a, b) => a.at - b.at) : [];
    const n = Math.max(SEATS, ms.length);
    return Array.from({ length: n }, (_, i) => {
      const m = ms[i]; if (!m) return '<div class="seat empty"><span class="sv" aria-hidden="true"></span><b>Free seat</b></div>';
      const h: any = heroByName(m.hero), t = heroToken(c, m.hero);
      return `<div class="seat" style="--c:${h?.col || '#3a4a44'}">${t ? img({ a: t, cls: 'sv', alt: '' }) : `<span class="sv"><svg viewBox="0 0 24 24" aria-hidden="true">${h ? IC[h.i] : ''}</svg></span>`}<b>${esc(m.hero)}</b><span>${esc(m.name || '')}</span></div>`;
    }).join('');
  };
  $('.seats', root).innerHTML = seatsHtml(null);

  let lastSpot = '', lastAct = 0, lastTurn = '', lastScene = '', latest: PublicState | null = null;
  const render = (s: PublicState) => {
    const mode = s.begun ? 'stage' : 'lobby';
    tv.dataset.mode = mode;
    // lobby: who has sat down
    $('.seats', root).innerHTML = seatsHtml(s);
    const heroes = Object.keys(s.members).length;
    $('.tvst', root).textContent = heroes ? `${heroes} ${heroes === 1 ? 'hero is' : 'heroes are'} ready. The Dungeon Master will begin.` : 'Pick up your phone and choose a hero.';
    const lj = $('.lj', root);
    if (lj.dataset.room !== s.room) { lj.dataset.room = s.room; $('.qr', lj).innerHTML = qrSvg(joinUrl(s.room, 'join', s.campaign)); $('b', lj).textContent = fmtCode(s.room); }

    // The battle map takes the story map's place while the DM shows it.
    $('.tvbattle', root).hidden = !s.battle.show; $('.tvmapwrap', root).hidden = s.battle.show;
    if (s.battle.show) bm.update(s);
    map.setAct(s.act);
    map.reveal(s.shown);
    const A = c.acts[s.act];
    if (A) $('.tvact h2', root).textContent = A.n;
    // A new act gets a title card for a few seconds
    if (lastAct && s.act !== lastAct && mode === 'stage' && !s.ending && A) {
      const bd = c.art[`act.${s.act}.backdrop`];
      moment('act', `<div class="mk">${ROMAN[s.act] || ''}</div><h2>${esc(A.n.replace(/^Act [IVX]+:\s*/, ''))}</h2><p>${esc(A.d)}</p>`, 4500, { bd: bd?.src });
      sound.scene();
    }
    lastAct = s.act;
    // the scene: a spotlight, or the map
    const sp = $('.tvspot', root);
    // With the battle map up, the turn-by-turn pictures stay off it (the token glows instead); anything else the DM shows still covers it.
    const html = s.battle.show && !s.ending && (s.spotlight?.kind === 'hero' || s.spotlight?.kind === 'monster') ? '' : spotHtml(s);
    sp.hidden = !html;
    const bd = s.ending ? s.shown.art['ending.' + s.ending] : c.art[`act.${s.act}.backdrop`];
    sp.classList.toggle('hasbd', !!bd); sp.classList.toggle('endbd', !!(s.ending && bd));
    if (bd) sp.style.setProperty('--bd', `url("${bd.src}")`); else sp.style.removeProperty('--bd');
    if (html && html !== lastSpot) {
      sp.innerHTML = html; lastSpot = html;
      setTowerOpen(sp, towerOpen(s.shown));
    }
    drawKnown(s);
    // read-aloud: its own band under the scene
    const nar = $('.tvnar', root);
    if (s.narration && !s.ending) {
      const fresh = nar.dataset.id !== s.narration.id;
      if (fresh) {
        nar.dataset.id = s.narration.id;
        nar.innerHTML = `${s.narration.title ? `<div class="k">${esc(s.narration.title)}</div>` : ''}<p>${esc(s.narration.text)}</p>`;
      }
      nar.hidden = false;
      if (fresh) fitNar(nar);
    } else { nar.hidden = true; nar.dataset.id = ''; }
    // the rail: a fight replaces the party list (the heroes are in the turn order)
    const fight = s.encounter.on && s.encounter.list.length > 0;
    const ms = Object.values(s.members).sort((a, b) => a.hero.localeCompare(b.hero));
    const party = $('.tvparty', root);
    party.hidden = fight;
    party.innerHTML = ms.length ? ms.map(m => {
      const h: any = heroByName(m.hero), pct = Math.max(0, Math.min(100, m.hp / Math.max(1, m.max) * 100));
      return `<div class="tvp${m.hp <= 0 ? ' down' : ''}${m.online ? '' : ' away'}" style="--c:${h?.col || '#333'}">${heroBadge(c, m.hero, h ? IC[h.i] : '')}<div><b>${esc(m.hero)}</b>${m.cond ? `<span>${esc(m.cond)}</span>` : ''}<div class="hpbar"><i style="width:${pct}%"></i></div></div><em>${m.hp}<small>/${m.max}</small></em></div>`;
    }).join('') : '<p class="tempty">Heroes appear here as players choose them.</p>';
    const enc = $('.tvenc', root);
    enc.hidden = !fight;
    if (fight) {
      enc.innerHTML = `<div class="k">Fight · round ${s.encounter.round}</div><ol>${s.encounter.list.map((x, i) => `<li class="${i === s.encounter.turn ? 'now' : ''} k-${x.kind}${x.status === 'Down' ? ' out' : ''}"><b>${x.init}</b><span>${fighterPic(x)}${esc(x.name)}</span><em>${x.kind === 'hero' && x.max ? `${x.hp}/${x.max}` : esc(x.status)}</em></li>`).join('')}</ol>`;
      const key = `${s.encounter.round}:${s.encounter.turn}`;
      if (lastTurn && key !== lastTurn) sound.turn();
      lastTurn = key;
      enc.querySelector('li.now')?.scrollIntoView({ block: 'nearest' });
    } else lastTurn = '';
    // the fight's clock: the lantern's flame, going out one light a round until the Hymn is sung
    const clk = fight ? s.encounter.clock : undefined, ckEl = $('.tvclock', root);
    ckEl.hidden = !clk;
    if (clk) {
      const state = clk.lit ? 'lit' : clk.v <= 0 ? 'out' : clk.v <= clk.low ? 'low' : '';
      const h = `<div class="k">${esc(clk.name)}</div><div class="flames ${state}" role="img" aria-label="${clk.lit ? 'blazing' : `${clk.v} of ${clk.max}`}">${Array.from({ length: clk.max }, (_, i) => `<i class="${i < clk.v ? 'on' : ''}"></i>`).join('')}</div>${state === 'lit' ? '<span>Blazing</span>' : ''}`;
      if (ckEl.dataset.h !== h) { ckEl.innerHTML = h; ckEl.dataset.h = h; }
      const key = `${clk.lit ? 'lit' : clk.v}`;
      if (lastClock !== null && key !== lastClock && mode === 'stage') {
        if (clk.lit) { moment('nat20', `<div class="mk">${esc(clk.name)}</div><h2>The lantern blazes!</h2><p>The Hymn is sung. The light is back.</p>`, 4200); sound.nat20(); }
        else if (clk.v <= 0 && lastClock !== '0') { moment('failm', `<div class="mk">${esc(clk.name)}</div><h2>The flame is going out</h2><p>${esc(clk.outText)}</p>`, 4200); sound.nat1(); }
        else if (clk.v === clk.low && +lastClock > clk.low) moment('failm', `<div class="mk">${esc(clk.name)}</div><h2>${clk.v} left</h2><p>${esc(clk.lowText)}</p>`, 3400);
      }
      lastClock = key;
    } else lastClock = fight ? '' : null;
    // cheers from the phones: a bubble for each, rising beside the scene
    const box = $('.tvcheers', root);
    for (const ch of s.cheers || []) {
      if (cheered.has(ch.id)) continue;
      cheered.add(ch.id);
      if (!rendered || mode !== 'stage') continue;                        // not the ones from before this screen opened
      const h: any = heroByName(ch.hero), el = document.createElement('div'), tok = heroToken(c, ch.hero);
      el.className = 'cheer'; el.style.setProperty('--c', h?.col || '#3a4a44'); el.style.setProperty('--x', `${8 + (bubbles++ % 5) * 17}%`);
      el.innerHTML = `${tok ? img({ a: tok, alt: '' }) : ''}<b>${esc(CHEERS.find(k => k[0] === ch.kind)?.[1] || '')}</b><span>${esc(ch.hero)}</span>`;
      box.appendChild(el);
      setTimeout(() => el.remove(), 3600);
    }
    // rolls: one made just now gets the big card for a few seconds; every roll is in the history, newest first
    const newest = s.rolls[0];
    if (newest && newest.id !== lastRoll) { showRoll(newest, !!lastRoll); lastRoll = newest.id; lastRollKey = rollKey(newest); }
    else if (newest && rollKey(newest) !== lastRollKey) { lastRollKey = rollKey(newest); $('.tvroll', root).innerHTML = rollHtml(newest); }   // what it did has just come in
    if (!newest || s.ending) { if (!newest) lastRoll = '-'; clearTimeout(rollT); $('.tvroll', root).hidden = true; }   // the ending has the screen to itself
    const log = $('.tvlog', root), ul = $('.tvrolls', root), lh = logHtml(s.rolls);
    log.hidden = !s.rolls.length;
    if (ul.dataset.h !== lh) { ul.innerHTML = lh; ul.dataset.h = lh; ul.scrollTop = 0; }
    // a fight begins (or something new joins it): its name and picture take the stage for a moment
    const fname = fight ? s.encounter.name || '' : '';
    if (lastFight !== null && fight && fname && fname !== lastFight && mode === 'stage') {
      const first = s.encounter.list[s.encounter.turn];
      moment('fight', `<div class="mk">${lastFight ? 'Into the fight' : 'Fight!'}</div><h2>${esc(fname)}</h2>${first ? `<p>${esc(first.name)} goes first.</p>` : ''}`, 4200, { bd: s.encounter.art });
      sound.scene();
    }
    // …and when it is over with nothing left standing, the table gets its cheer
    if (lastFight && !fight && wasWon && mode === 'stage') { moment('pass', `<div class="mk">${esc(lastFight)}</div><h2>Victory!</h2><p>The fight is won.</p>`, 3600); sound.nat20(); }
    wasWon = fight && s.encounter.list.some(x => x.kind === 'monster') && !s.encounter.list.some(x => x.kind === 'monster' && x.status !== 'Down');
    lastFight = fname;
    // a friend made earlier comes to the rescue
    const bt = s.beat;
    if (bt && !beats.has(bt.id)) { if (rendered && mode === 'stage') { moment('pass', `<div class="mk">A friend</div><h2>${esc(bt.title)}</h2><p>${esc(bt.text)}</p>`, 4200); sound.nat20(); } beats.add(bt.id); }
    // the monsters give up: the fight is over, and the table hears why
    const yd = s.yielded;
    if (yd && !yields.has(yd.id)) { if (rendered && mode === 'stage') { moment('pass', `<div class="mk">${esc(yd.names[0] || 'The fight is over')}</div><h2>${esc(yd.title)}</h2><p>${esc(yd.text)}</p>`, 5200); sound.scene(); } yields.add(yd.id); }
    rendered = true;
    // a hero falls
    const downNow = new Set(ms.filter(m => m.hp <= 0).map(m => m.hero));
    if (downSeen && mode === 'stage') { const fell = [...downNow].find(h => !downSeen!.has(h)); if (fell) { moment('failm', `<div class="mk">Down!</div><h2>${esc(fell)} falls</h2><p>Someone get to them, quickly.</p>`, 3600); sound.nat1(); } }
    downSeen = downNow;
    // prizes won (the festival games): the winners get their names up
    if (s.check && s.check.id !== lastCheck && lastCheck !== null && s.check.wins?.length && mode === 'stage') {
      const w = s.check.wins;
      moment('pass', `<div class="mk">${esc(s.check!.label)}</div><h2>${w.length === 1 ? 'A winner!' : 'The winners!'}</h2><p>${w.slice(0, 5).map(x => `<b>${esc(x.hero)}</b>: ${esc(x.prize.replace(/^A /, 'a '))}`).join('<br>')}</p>`, 5200); sound.nat20();
    }
    // a group check: everyone sees whether the party made it together
    const ck = s.check;
    if (ck && ck.id !== lastCheck) {
      if (lastCheck !== null && ck.group && mode === 'stage') moment(ck.pass ? 'pass' : 'failm', `<div class="mk">${esc(ck.label)}</div><h2>${ck.pass ? 'The party succeeds' : 'The party fails'}</h2><p>${ck.ok} of ${ck.n} passed. ${ck.pass ? 'Half or more: everyone makes it.' : 'Fewer than half.'}</p>`, 4200);
      lastCheck = ck.id;
    } else if (!ck && lastCheck === null) lastCheck = '';
    // skill challenge
    const ch = $('.tvchal', root);
    // Once the talk is settled and a fight is on, its tally has done its job: it stays a little while, then makes room.
    const talkDone = s.challenge.s >= s.challenge.need || s.challenge.f >= s.challenge.need;
    if (!talkDone || !s.challenge.on) talkDoneAt = 0; else if (!talkDoneAt) talkDoneAt = Date.now();
    ch.hidden = !s.challenge.on || (talkDone && fight && Date.now() - talkDoneAt > 15000);
    if (talkDone && fight && !ch.hidden) { clearTimeout(talkT); talkT = setTimeout(() => { if (latest) render(latest); }, 15200 - (Date.now() - talkDoneAt)); }
    if (s.challenge.on) ch.innerHTML = `<div class="k">${esc(s.challenge.label)}</div><div class="marks"><span>For</span>${Array.from({ length: s.challenge.need }, (_, i) => `<i class="ok${i < s.challenge.s ? ' on' : ''}"></i>`).join('')}<span>Against</span>${Array.from({ length: s.challenge.need }, (_, i) => `<i class="no${i < s.challenge.f ? ' on' : ''}"></i>`).join('')}</div>`;
    // the join code, small, once the game has begun
    const j = $('.tvjoin', root);
    j.hidden = !s.showJoin;
    if (s.showJoin && j.dataset.room !== s.room) { j.dataset.room = s.room; j.innerHTML = `<div class="qr">${qrSvg(joinUrl(s.room, 'join', s.campaign))}</div><div><div class="k">Join</div><b>${fmtCode(s.room)}</b></div>`; }
    // sound follows the DM's switch
    sound.set(s.tvSound, s.act);
    sndHint.hidden = !sound.needsTap();
  };
  /** A change of scene cross-fades; everything else (hit points, a roll) just updates. */
  const draw = (s: PublicState) => {
    latest = s;
    const scene = [s.begun, s.act, s.ending, spotKey(s.spotlight), s.narration?.id || '', s.encounter.on].join('|');
    const changed = scene !== lastScene && lastScene !== ''; lastScene = scene;
    const vt = (document as any).startViewTransition as undefined | ((cb: () => void) => unknown);
    if (changed && vt && !reduceMotion() && document.visibilityState === 'visible') {
      let done = false;
      const t = vt.call(document, () => { done = true; render(latest!); }) as { ready?: Promise<unknown>; finished?: Promise<unknown> };
      t.ready?.catch(() => {}); t.finished?.catch(() => {});           // a newer scene skipping this one is not an error
      setTimeout(() => { if (!done) render(latest!); }, 600);            // never wait on a browser that is slow to paint
    } else render(s);
  };

  $('.tvact h2', root).textContent = 'Waiting for the DM';
  const client = new Client(room, 'tv', 'TV');
  const conn = $('.tvconn', root);
  const ST: Record<ClientStatus, string> = { connecting: 'Connecting…', online: '', offline: 'Lost touch with the DM\'s screen. This reconnects by itself when they wake it.', 'no-host': 'Waiting for the DM to open the table…', kicked: 'Removed by the DM' };
  client.onStatus(st => {
    const txt = !navigator.onLine ? 'The TV is offline. Check its Wi-Fi.' : st === 'offline' && !client.everOnline ? 'Looking for the DM\'s table…' : ST[st];
    conn.textContent = txt; conn.hidden = !txt;
    if (!latest) $('.tvst', root).textContent = st === 'no-host' ? `Waiting for the Dungeon Master to open room ${fmtCode(room)}…` : 'Connecting…';
  });
  const old = outdatedNotice(root);
  client.onState(s => { old.hidden = !client.dmOutdated; warmRevealed(s.shown.art); draw(s); });
  client.start();
  wakeLock(true);
  warmArt(c, 'tv');
  helpButton(tv, 'tv', TOUR, { newTab: true, cls: 'tvhelp', version: VERSION.tv });
  firstVisit('tv', TOUR, 1200, VERSION.tv);
  return () => { client.stop(); sound.stop(); wakeLock(false); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); document.body.classList.remove('tvmode'); };
}
