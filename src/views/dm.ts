/**
 * The Dungeon Master's device: hosts the table, runs the story, and sees everything.
 * A cockpit, not a page: the run sheet on one side and the live table on the other (Table, Fight, TV),
 * which become four bottom tabs on a tablet or phone. The player handbook is a link away, not in the way.
 */
import { SKILLS, ABN, heroByName } from '../world/rules.js';
import type { Campaign, DmGuide } from '../campaigns/types';
import { Host } from '../sync/host';
import { newId, healthWord, spentNow, type Combatant, type GameState, type Member } from '../sync/state';
import { $, $$, esc, num, armed, editing } from '../lib/dom';
import { fmtCode, store } from '../lib/store';
import { qrSvg, joinUrl } from '../lib/qr';
import { isRevealed, rollsHtml } from './book';
import { wakeLock } from '../lib/wake';
import { rollExpr, rollDice, rollDamage, type Mode } from '../lib/dice';
import { heroToken, applyArtVars, img, warmArt } from '../components/art';
import { runTour, firstVisit } from '../components/tour';
import { DM as TOUR, VERSION } from './tours';
import { guideHtml, updateGuide, toggleStep, currentStep } from './guide';
import { hintHtml, hintDone } from '../components/hint';
import { canInstall, promptInstall, onInstallChange, canShare, shareLink } from '../lib/install';
import { textSizeControl } from '../lib/textsize';
import '../styles/cockpit.css';

const KEYS: [string, string][] = [
  ['none', 'Plain d20'], ['init', 'Initiative'],
  ...ABN.map((n: string, i: number) => ['save:' + i, n + ' saving throw'] as [string, string]),
  ...ABN.map((n: string, i: number) => ['ability:' + i, n + ' check'] as [string, string]),
  ...SKILLS.map(([n]: [string, number]) => ['skill:' + n, n] as [string, string])
];
type Tab = 'guide' | 'table' | 'fight' | 'tv';
const TABS: [Tab, string, string][] = [
  ['guide', 'Guide', '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/>'],
  ['table', 'Table', '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20c.5-4 3-6 6-6s5.5 2 6 6M12 15c1-1 2.5-1 4-1 3 0 5.5 2 6 6"/>'],
  ['fight', 'Fight', '<path d="M4 20l9-9M13 11l5-7 2 2-7 5M6 14l4 4M3 21l3-3"/>'],
  ['tv', 'TV', '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>']
];
const ROMAN = ['', 'I', 'II', 'III', 'IV', '☀'];

export function dmView(root: HTMLElement, c: Campaign, g: DmGuide) {
  const host = new Host(c.id, c.heroes);
  let S: GameState = host.state;
  let showGuideTab: (i: number) => void = () => {};
  let guideAct = 0, guideTab = 0;
  const dmName = 'The DM';
  applyArtVars(c);
  document.body.classList.add('dmmode', 'cockpit');

  /* ---------------- the cockpit ---------------- */
  root.innerHTML = `<div class="ck" data-tab="guide" data-side="table">
  <header class="ckbar dmbar">
    <div class="room"><span class="k">Room</span><b class="code"></b><i class="dotl"></i><span class="st"></span><span class="tHere"></span></div>
    <div class="acts mini-acts" role="group" aria-label="Move the party">${[1, 2, 3, 4, 5].map(a => `<button data-a="${a}" aria-pressed="false" aria-label="${a === 5 ? 'Dawn' : 'Act ' + ROMAN[a]}" title="Move the party to ${a === 5 ? 'dawn' : 'Act ' + ROMAN[a]}">${ROMAN[a]}</button>`).join('')}</div>
    <select class="actsel" aria-label="Move the party">${[1, 2, 3, 4, 5].map(a => `<option value="${a}">${a === 5 ? 'Dawn' : 'Act ' + ROMAN[a]}</option>`).join('')}</select>
    <p class="ckwarn" role="status" hidden></p>
    <div class="btns">
      <button class="cksearch" title="Search and do (press /)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/></svg><span>Search</span><kbd>/</kbd></button>
      <button class="ckundo" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12"/></svg><span>Undo</span></button>
      <button class="invite">Invite</button>
      <button class="ckmore" popovertarget="ckMenu" aria-label="More" aria-haspopup="true"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg></button>
    </div>
  </header>
  <div class="cktv"><span class="k">On the TV</span><div class="tvnow"></div><button class="pri ckbegin" hidden title="Take the TV from the lobby to the map">Begin</button><button class="tvclear" title="Hide read-aloud text, the spotlight and the ending; show the map">Clear the TV</button></div>
  <div class="cktabs" role="tablist" aria-label="DM views">${TABS.map(([t, l, i]) => `<button type="button" role="tab" id="ckt-${t}" data-tab="${t}" aria-selected="${t === 'guide'}"><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg><span>${l}</span><i class="badge" hidden></i></button>`).join('')}</div>

  <section class="ckp ckguide" id="dm" data-p="guide" role="tabpanel" aria-labelledby="ckt-guide">
    <div class="guide">Loading the guide…</div>
    <button class="ckhere" data-guidenow title="Jump to the step to run next">You are here <span aria-hidden="true">↓</span></button>
  </section>

  <section class="ckp" id="ckTable" data-p="table" role="tabpanel" aria-labelledby="ckt-table">
    <div class="cbox setup" id="cSetup" hidden></div>
    <div class="cbox" id="cParty"><h3>The party</h3><div class="tparty"></div></div>
    <div class="cbox" id="cReq"><h3>Ask for a roll</h3>
      <div class="chips" id="reqPresets"></div>
      <div class="crow wrapr"><input id="reqLabel" placeholder="What for?"><select id="reqKey" aria-label="Which roll">${KEYS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select><label class="dc">DC <input id="reqDc" type="number" inputmode="numeric" value="13" min="0" max="30"></label></div>
      <div class="crow wrapr"><select id="reqTo" aria-label="Who rolls"><option value="all">Everyone</option></select><label class="chk"><input type="checkbox" id="reqShow"> Tell players the DC</label><button class="pri" id="reqGo">Ask</button><button id="reqClear">Stop asking</button></div>
      <div id="reqNow"></div>
    </div>
    <div class="cbox" id="cRolls"><h3>Table rolls</h3><ul class="rolls" aria-live="polite"></ul></div>
    <div class="cbox" id="cQuick"><h3>Quick dice</h3><div class="crow"><input id="qExpr" value="2d6+2" style="width:110px" aria-label="Dice, e.g. 2d6+2"><label class="chk"><input type="checkbox" id="qSecret" checked> Secret</label><button class="pri" id="qGo">Roll</button></div><p id="qOut" class="hint"></p></div>
    <div class="cbox" id="cNotes"><h3><label for="dmNotes">Notes</label></h3><textarea id="dmNotes" rows="4" placeholder="Who said what, things to remember..."></textarea><p class="hint nstat">Saved on this device</p></div>
    <div class="cbox" id="cSess"><h3>This session</h3>
      <p class="hint">The game is saved on this device as you play. Export it to move it to another device or keep a copy.</p>
      <div class="crow wrapr"><button id="sExport">Export save</button><label class="btn">Import save<input type="file" id="sImport" accept="application/json" hidden></label><button id="sRoom">New room code</button><button id="sReset" class="danger">Restart the adventure</button></div>
    </div>
  </section>

  <section class="ckp" id="ckFight" data-p="fight" role="tabpanel" aria-labelledby="ckt-fight">
    <div class="cbox" id="cFight"><h3>Fight</h3>
      <div id="encPending" aria-live="polite"></div>
      <div id="encWait"></div>
      <div id="encList"></div>
      <div class="chips" id="encShow"></div>
      <div class="fightbar"><button id="encPrev" title="Back a turn (B)">◀ Back</button><button class="pri" id="encStart">Start now</button><button class="pri" id="encNext" title="Next turn (N)">Next turn ▶</button></div>
      <div class="crow wrapr"><button id="encExtra" title="Action Surge, Flurry of Blows, a reaction: one more action this turn">Give an extra action</button><button id="encEnd">End the fight</button><label class="chk"><input type="checkbox" id="encTv"> TV follows the turn</label></div>
      <div id="encBlocks"></div>
      <details class="encadd"><summary>Add to the fight</summary>
        <div class="chips" id="encPresets"></div>
        <div class="crow wrapr"><button id="encHeroes">Add the heroes</button><button id="encInitRoll" title="Ask every hero in the fight to roll initiative on their phone">Roll initiative</button></div>
        <div class="crow wrapr"><input id="encName" placeholder="Monster name" aria-label="Monster name"><input id="encHp" type="number" inputmode="numeric" placeholder="HP" aria-label="Hit points" style="max-width:80px"><input id="encAc" type="number" inputmode="numeric" placeholder="AC" aria-label="Armour class" style="max-width:80px"><input id="encInit" type="number" inputmode="numeric" placeholder="Init +" aria-label="Initiative bonus" style="max-width:90px"><button id="encAdd">Add</button></div>
      </details>
    </div>
  </section>

  <section class="ckp" id="ckTv" data-p="tv" role="tabpanel" aria-labelledby="ckt-tv">
    <div class="cbox" id="cTv"><h3>Show on the TV</h3>
      <h4>Spotlight</h4><div class="chips" id="spotChips"></div>
      <label class="fld">Read-aloud text<textarea id="narText" rows="3" placeholder="Type, or use the Show on TV buttons in the guide"></textarea></label>
      <div class="crow"><input id="narTitle" placeholder="Heading (optional)" aria-label="Heading"><button class="pri" id="narGo">Show on TV</button><button id="narClear">Hide text</button></div>
      <h4>What players can see</h4><p class="hint">Faces, items and handouts unlock with the act. Tap to show or hide one early; the dot shows if players see it now.</p><div class="chips" id="revChips"></div>
      <label class="chk"><input type="checkbox" id="showJoin"> Show the join code on the TV</label>
      <label class="chk"><input type="checkbox" id="tvSound"> Sound on the TV: dice, a turn chime and quiet ambience</label>
      <p class="hint">The TV only makes sound after someone has tapped it once. It asks when it needs to.</p>
      <div class="crow"><button id="tvLobby">Back to the lobby</button></div>
    </div>
    <div class="cbox" id="cChal"><h3>Talk to Morwen</h3>
      <p class="hint">${esc('2 successes before 2 failures. Bram\'s message, quoting her diary, or Cinder landing on her shoulder count as automatic successes.')}</p>
      <div class="chal"></div>
      <div class="crow"><button id="chOn"></button><button id="chS">+ Success</button><button id="chF">+ Failure</button><button id="chReset">Reset</button></div>
    </div>
    <div class="cbox" id="cEnd"><h3>Ending</h3><p class="hint">Pick the ending that matches what happened. It shows on the TV and every phone.</p><div class="chips" id="endChips"></div></div>
  </section>

  <div id="ckMenu" class="helpmenu" popover>
    <button type="button" data-m="invite">Invite players and the TV</button>
    <button type="button" data-m="install" hidden>Add to Home Screen</button>
    <a href="#/solo/${esc(c.id)}" target="_blank" rel="noopener">Player handbook</a>
    <a href="#/help" target="_blank" rel="noopener">User manual</a>
    <button type="button" data-m="tour">Show me around</button>
    <button type="button" data-m="keys">Keyboard shortcuts</button>
    <a href="#/" data-m="leave">Leave the table</a>
  </div>
  <div class="cktoasts" role="region" aria-label="Notifications"><div class="cktoast" popover="manual"><span class="msg"></span><button type="button" class="tundo">Undo</button><button type="button" class="tclose" aria-label="Close">&times;</button></div></div>
  <p class="sronly">Announcements</p><div class="sronly" id="ckSay" aria-live="polite"></div>
</div>`;
  const ck = $('.ck', root), con = ck, bar = $('.ckbar', ck), dmSec = $('#dm', ck);

  /* ---------------- views: two panes on a wide screen, bottom tabs on a narrow one ---------------- */
  const wide = matchMedia('(min-width: 1000px)');
  let tab: Tab = S.begun ? 'guide' : 'table', side: Exclude<Tab, 'guide'> = S.encounter.list.length ? 'fight' : 'table';
  const panels = $$<HTMLElement>('.ckp', ck), tabBtns = $$<HTMLButtonElement>('.cktabs [role=tab]', ck);
  const scrolls = new Map<HTMLElement, number>();
  const paintTabs = () => {
    panels.forEach(p => { if (p.offsetParent) scrolls.set(p, p.scrollTop); });
    ck.dataset.tab = tab; ck.dataset.side = side;
    const sel = wide.matches ? side : tab;
    tabBtns.forEach(b => { const on = b.dataset.tab === sel; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    panels.forEach(p => { if (p.offsetParent && scrolls.has(p)) p.scrollTop = scrolls.get(p)!; });
  };
  /** Bring the step to run next into view in the guide. */
  const toStep = (smooth = true) => {
    showGuideTab(Math.min(4, S.act - 1));
    const st = currentStep(dmSec, S.act);
    (st || $('.guide', dmSec)).scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: st ? 'center' : 'start' });
  };
  const showTab = (t: Tab) => {
    const again = t === 'guide' && (wide.matches || tab === 'guide');
    tab = t; if (t !== 'guide') side = t;
    paintTabs();
    if (again) toStep();
  };
  tabBtns.forEach((b, i) => {
    b.addEventListener('click', () => showTab(b.dataset.tab as Tab));
    b.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const vis = tabBtns.filter(x => x.offsetParent), k = (vis.indexOf(b) + (e.key === 'ArrowRight' ? 1 : vis.length - 1)) % vis.length;
      vis[k].focus(); vis[k].click(); void i;
    });
  });
  wide.addEventListener('change', paintTabs);
  paintTabs();
  $('[data-guidenow]', ck).addEventListener('click', () => toStep());

  /* ---------------- top bar ---------------- */
  const setAct = (a: number) => host.dm({ t: 'act', act: a });
  $$<HTMLButtonElement>('.mini-acts button', bar).forEach(b => b.addEventListener('click', () => setAct(+b.dataset.a!)));
  const actSel = $<HTMLSelectElement>('.actsel', bar);
  actSel.addEventListener('change', () => setAct(+actSel.value));
  const clearTv = () => { host.dm({ t: 'narrate-clear' }); host.dm({ t: 'spotlight', s: null }); if (S.ending) host.dm({ t: 'ending', id: null }); };
  $('.tvclear', ck).addEventListener('click', clearTv);
  $('.ckbegin', ck).addEventListener('click', () => { host.dm({ t: 'begin', on: true }); if (!wide.matches) showTab('guide'); });
  $('.tvnow', ck).addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-goto]'); if (b) showTab(b.dataset.goto as Tab); });
  const menu = $('#ckMenu', ck);
  if (!('popover' in HTMLElement.prototype)) { menu.hidden = true; $('.ckmore', bar).addEventListener('click', () => { menu.hidden = !menu.hidden; }); }
  menu.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('a,button'); if (!b || b.dataset.tz) return;
    (menu as any).hidePopover?.();
    if (b.dataset.m === 'tour') runTour('dm', TOUR, VERSION.dm);
    if (b.dataset.m === 'keys') openPalette('');
    if (b.dataset.m === 'invite') $<HTMLButtonElement>('.invite', bar).click();
    if (b.dataset.m === 'install') void promptInstall();
    if (b.dataset.m === 'leave' && Object.values(S.members).some(m => m.online) && !confirm('Leave the table? Players stay connected only while this screen is open. Your game is saved.')) e.preventDefault();
  });

  menu.append(textSizeControl());
  const instItem = $<HTMLElement>('[data-m="install"]', menu);
  const drawInstItem = () => { instItem.hidden = !canInstall(); };
  drawInstItem(); onInstallChange(drawInstItem);
  /** Copy and Share buttons, wherever they are. */
  const linkButtons = async (e: Event) => {
    const t = e.target as HTMLElement;
    const cp = t.closest<HTMLElement>('[data-copy]');
    if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy!); cp.textContent = 'Copied'; } catch { cp.textContent = 'Copy failed'; } return; }
    const sh = t.closest<HTMLElement>('[data-share]');
    if (sh) await shareLink(c.title, sh.dataset.sharetext || '', sh.dataset.share!);
  };
  const shareBtn = (url: string, text: string) => canShare() ? `<button data-share="${esc(url)}" data-sharetext="${esc(text)}">Share</button>` : '';

  /* ---------------- invite dialog ---------------- */
  const dlg = document.createElement('dialog');
  dlg.className = 'invitedlg';
  root.appendChild(dlg);
  const drawInvite = () => {
    const pj = joinUrl(S.room, 'join', c.id), tv = joinUrl(S.room, 'tv', c.id);
    dlg.innerHTML = `<form method="dialog"><button class="nx" aria-label="Close">&times;</button></form>
      <h2>Invite your table</h2>
      <div class="invgrid">
        <div><h3>Players</h3><div class="qr">${qrSvg(pj)}</div><p>Scan with a phone camera, or open the app and enter the room code <b>${fmtCode(S.room)}</b>.</p><p class="url"><code>${esc(pj)}</code> ${shareBtn(pj, `Join my table for ${c.title}: room ${fmtCode(S.room)}`)}<button data-copy="${esc(pj)}">Copy link</button></p></div>
        <div><h3>The TV</h3><div class="qr">${qrSvg(tv)}</div><p>Open this link on the TV's browser, a laptop plugged into the TV, or a cast tab. It shows the map and story but no secrets.</p><p class="url"><code>${esc(tv)}</code> <button data-copy="${esc(tv)}">Copy link</button> <a class="btn" href="${esc(tv)}" target="_blank" rel="noopener">Open TV here</a></p></div>
      </div>
      <p class="hnote">Same Wi-Fi works best. Devices connect directly to this one; a free public service only introduces them. Keep this screen open while you play: it is the table.</p>`;
  };
  dlg.addEventListener('click', linkButtons);
  $('.invite', bar).addEventListener('click', () => { drawInvite(); dlg.showModal(); });

  /* ---------------- the guide (run sheet) ---------------- */
  mountGuide($('.guide', dmSec), g);

  function mountGuide(el: HTMLElement, gd: DmGuide) {
    el.innerHTML = guideHtml(c, gd);
    el.querySelector('.tabs')?.insertAdjacentHTML('beforebegin', hintHtml('guide', 'Work down the steps and tick each one when it\'s done. <b>Show on TV</b> puts a read-aloud on the big screen.'));
    const tabs = $$<HTMLButtonElement>('[role=tab]', el);
    const showAct = (i: number) => { guideTab = i; tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; $('#p' + (j + 1), el).hidden = i !== j; }); };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => showAct(i));
      t.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const k = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length; showAct(k); tabs[k].focus(); } });
    });
    showGuideTab = showAct;
    showAct(Math.min(4, S.act - 1)); guideAct = S.act;
    el.addEventListener('click', e => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t || t.getAttribute('role') === 'tab') return;
      if (t.dataset.tick || t.classList.contains('ontv')) { hintDone('guide'); el.querySelector('[data-hint="guide"]')?.remove(); }
      if (t.dataset.tick) { toggleStep(c, S, t.dataset.tick); updateGuide(el, c, gd, S); return; }
      if (t.dataset.tab) { showAct(+t.dataset.tab - 1); dmSec.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      if (t.classList.contains('goact')) { host.dm({ t: 'act', act: +t.dataset.go! }); return; }
      if (t.classList.contains('ontv')) {
        if (S.narration?.text === t.dataset.text) host.dm({ t: 'narrate-clear' });
        else host.dm({ t: 'narrate', title: t.dataset.title || '', text: t.dataset.text! });
        return;
      }
      if (t.dataset.setup) { setupFight(+t.dataset.setup, t); return; }
      quick(t);
    });
    updateGuide(el, c, gd, S);
  }
  /**
   * One tap from the guide: the fight's monsters and the heroes go in, the stat block opens, every hero is asked
   * for initiative, and the fight starts by itself once they have all rolled (or the DM taps Start now).
   */
  let autoStart = false;
  const wantOpen = new Set<string>();
  function setupFight(i: number, b: HTMLElement) {
    if (S.encounter.list.length) { showTab('fight'); return; }           // a fight is already open: go to it
    g.encounters[i].make(playersN()).forEach(m => wantOpen.add(m.key));
    addPreset(i);
    $<HTMLButtonElement>('#encHeroes', con).click();
    if (S.encounter.list.some(x => x.kind === 'hero')) { $<HTMLButtonElement>('#encInitRoll', con).click(); autoStart = true; }
    else host.dm({ t: 'enc-start' });
    void b;
    showTab('fight');
  }
  /** Heroes who were asked for initiative, are at the table now, and haven't rolled yet. */
  const initWaiting = () => {
    const rq = S.request; if (!rq?.fightInit) return [] as Member[];
    const got = new Set(S.rolls.filter(r => r.reqId === rq.id).map(r => r.hero));
    return Object.values(S.members).filter(m => m.online && (rq.to === 'all' || rq.to.includes(m.id)) && !got.has(m.hero));
  };
  const startFight = () => { autoStart = false; host.dm({ t: 'enc-start' }); if (S.request?.fightInit) host.dm({ t: 'request-clear' }); };
  const flash = (b: HTMLElement, txt: string) => { const o = b.textContent; b.textContent = txt; b.classList.add('done'); setTimeout(() => { b.textContent = o; b.classList.remove('done'); }, 1500); };

  /** Shared handler for chip buttons in the guide and the Table, Fight and TV views. */
  function quick(t: HTMLElement) {
    if (t.dataset.spot) { const [kind, id] = t.dataset.spot.split(':'); if (kind === 'face') host.dm({ t: 'reveal', key: 'face:' + id, on: true }); if (kind === 'tower') host.dm({ t: 'reveal', key: 'tower', on: true }); host.dm({ t: 'spotlight', s: { kind: kind as any, id } }); flash(t, 'On the TV'); }
    else if (t.dataset.give) { host.dm({ t: 'reveal', key: 'item:' + t.dataset.give, on: true }); host.dm({ t: 'spotlight', s: { kind: 'item', id: t.dataset.give } }); flash(t, 'Given'); }
    else if (t.dataset.handout) { host.dm({ t: 'reveal', key: 'handout:' + t.dataset.handout, on: true }); host.dm({ t: 'spotlight', s: { kind: 'handout', id: t.dataset.handout } }); flash(t, 'On the TV'); }
    else if (t.dataset.end !== undefined) { host.dm({ t: 'ending', id: t.dataset.end || null }); if (t.dataset.end) flash(t, 'On the TV'); }
    else if (t.dataset.chal) { host.dm({ t: 'chal', on: true, s: 0, f: 0 }); flash(t, 'Started'); }
    else if (t.dataset.req) { const r = g.rolls[+t.dataset.req]; host.dm({ t: 'request', label: r.label, key: r.key, dc: r.dc, showDC: false, to: 'all' }); flash(t, 'Asked'); }
    else if (t.dataset.enc) { addPreset(+t.dataset.enc); flash(t, 'Added'); }
    else if (t.dataset.rev) { const k = t.dataset.rev; host.dm({ t: 'reveal', key: k, on: !isRevealed(c, S, k) }); }
    else if (t.dataset.spotoff !== undefined) host.dm({ t: 'spotlight', s: null });
    else if (t.dataset.monshow) { const k = t.dataset.monshow; host.dm({ t: 'spotlight', s: { kind: 'monster', id: k, name: g.monsters[k]?.name || k, src: portraitOf(k)?.src } }); flash(t, 'On the TV'); }
  }
  con.addEventListener('click', e => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return;
    if (t.closest('#spotChips, #revChips, #reqPresets, #encPresets, #encShow, #endChips')) quick(t);
  });

  /* ---------------- notes ---------------- */
  const notes = $<HTMLTextAreaElement>('#dmNotes', con), NK = `notes:${c.id}:dm`;
  notes.value = store.get(NK, '');
  let nt = 0 as unknown as ReturnType<typeof setTimeout>;
  notes.addEventListener('input', () => { clearTimeout(nt); nt = setTimeout(() => { $('.nstat', con).textContent = store.set(NK, notes.value) ? 'Saved on this device' : 'Could not save here'; }, 400); });

  /* ---------------- narration ---------------- */
  $('#narGo', con).addEventListener('click', () => { const tx = ($('#narText', con) as HTMLTextAreaElement).value.trim(); if (tx) host.dm({ t: 'narrate', title: ($('#narTitle', con) as HTMLInputElement).value.trim(), text: tx }); });
  $('#narClear', con).addEventListener('click', () => host.dm({ t: 'narrate-clear' }));
  $('#showJoin', con).addEventListener('change', e => host.dm({ t: 'show-join', on: (e.target as HTMLInputElement).checked }));
  $('#tvSound', con).addEventListener('change', e => host.dm({ t: 'tv-sound', on: (e.target as HTMLInputElement).checked }));
  $('#tvLobby', con).addEventListener('click', () => host.dm({ t: 'begin', on: false }));

  /* ---------------- roll requests ---------------- */
  $('#reqGo', con).addEventListener('click', () => {
    const key = ($('#reqKey', con) as HTMLSelectElement).value;
    const label = ($('#reqLabel', con) as HTMLInputElement).value.trim() || KEYS.find(k => k[0] === key)![1];
    const to = ($('#reqTo', con) as HTMLSelectElement).value;
    host.dm({ t: 'request', label, key, dc: num(($('#reqDc', con) as HTMLInputElement).value, 0), showDC: ($('#reqShow', con) as HTMLInputElement).checked, to: to === 'all' ? 'all' : [to] });
  });
  $('#reqClear', con).addEventListener('click', () => host.dm({ t: 'request-clear' }));

  /* ---------------- fight ---------------- */
  const playersN = () => Math.max(1, Object.keys(S.members).length);
  const lastInit = (hero: string) => S.rolls.find(r => r.hero === hero && /initiative/i.test(r.label) && Date.now() - r.at < 15 * 60000)?.total;
  /** DM-only art: the token for a monster key, and its portrait for the stat block. */
  const tokenOf = (key: string) => g.art[`monster.${key}.token`]?.src;
  const portraitOf = (key: string) => g.art[`monster.${key}.portrait`];
  /* ---- fight dice: monster attacks, saves, and the damage queue the DM applies ---- */
  let pick: { cid: string; ai: number } | null = null, pickMode: Mode = 'n';
  const monsterOf = (x: Combatant) => x.ref?.startsWith('mon:') ? g.monsters[x.ref.slice(4)] : undefined;
  const splitDice = (d: string) => { const m = d.replace(/\s+/g, '').match(/^(\d*d\d+)([+-]\d+)?$/i); return m ? { dice: m[1], plus: m[2] ? +m[2] : 0 } : { dice: d, plus: 0 }; };
  const acOf = (x: Combatant) => x.kind === 'hero' && x.ref && S.members[x.ref] ? S.members[x.ref].ac : x.ac;
  const MODES: [Mode, string][] = [['n', 'Normal'], ['a', 'Advantage'], ['d', 'Disadvantage']];
  const atkRow = (x: Combatant) => {
    const md = monsterOf(x);
    if (x.kind === 'hero' || !md?.attacks?.length || x.hp <= 0) return '';
    const list = md.attacks.map((a, j) => ({ a, j })).filter(({ a }) => x.kind === 'ally' ? !a.save : !a.heal);   // allies attack and heal; monsters attack
    const btns = list.map(({ a, j }) => `<button data-atk="${j}" aria-pressed="${pick?.cid === x.id && pick.ai === j}"${a.note ? ` title="${esc(a.note)}"` : ''}>${esc(a.name)} <small>${a.save ? `DC ${a.save.dc} ${ABN[a.save.ab].slice(0, 3)}` : `+${a.hit ?? 0}`} · ${esc(a.dice)}</small></button>`).join('');
    let pk = '';
    if (pick?.cid === x.id && md.attacks[pick.ai]) {
      const a = md.attacks[pick.ai];
      const foes = S.encounter.list.filter(t => t.id !== x.id && t.hp > 0 && (x.kind === 'ally' ? t.kind === 'monster' : t.kind !== 'monster'));
      if (a.heal) {
        const heroes = S.encounter.list.filter(t => t.kind === 'hero');
        pk = `<div class="pick"><span>Heal:</span>${heroes.map(t => `<button class="pri" data-healt="${t.id}">${esc(t.name)} <small>${t.hp}/${t.max}</small></button>`).join('') || '<em>No heroes in the fight.</em>'}${a.note ? `<p class="hint">${esc(a.note)}</p>` : ''}</div>`;
      } else if (a.save) {
        const heroes = foes.filter(t => t.kind === 'hero' && t.ref && S.members[t.ref]);
        pk = `<div class="pick"><span>Who's caught in it?</span>${heroes.map(t => `<label class="chk"><input type="checkbox" data-savet="${t.ref}" checked> ${esc(t.name)}</label>`).join('') || '<em>No heroes in the fight.</em>'}${heroes.length ? '<button class="pri" data-savego>Send the save to their phones</button>' : ''}${a.note ? `<p class="hint">${esc(a.note)}</p>` : ''}</div>`;
      } else {
        pk = `<div class="pick"><span>Roll against:</span>${foes.map(t => `<button class="pri" data-tgt="${t.id}">${esc(t.name)} <small>AC ${acOf(t)}</small></button>`).join('') || '<em>No one to attack.</em>'}<span class="amd">${MODES.map(([m, l]) => `<button data-mode="${m}" aria-pressed="${pickMode === m}">${l}</button>`).join('')}</span>${a.note ? `<p class="hint">${esc(a.note)}</p>` : ''}</div>`;
      }
    }
    return `<div class="atkrow">${btns}${pk}</div>`;
  };
  const saveMod = (target: string, ab: number) => { const c = S.encounter.list.find(x => x.id === target); const md = c && monsterOf(c); return md?.ab ? Math.floor((md.ab[ab] - 10) / 2) : 0; };
  /** "Action used · bonus action free" for whoever's turn it is. */
  const turnUse = () => { const sp = spentNow(S); return ` · action ${sp.actions >= 1 + sp.extra ? 'used' : 'free'}${sp.extra ? ` (+${sp.extra} given)` : ''} · bonus action ${sp.bonus ? 'used' : 'free'}`; };
  const drawPending = () => {
    const el = $('#encPending', con);
    if (editing(el)) return;                                    // don't wipe a number the DM is typing
    const P = S.pending || [];
    const dmg = P.filter(p => !p.save);
    el.innerHTML = P.length ? `<div class="pend"><h4>Waiting for you</h4>${hintHtml('apply', 'Nothing changes until you tap Apply. Change the number first if you need to.')}<ul>${P.map(p => p.save
      ? `<li data-pid="${p.id}"><span><b>${esc(p.targetName)}</b> makes a DC ${p.save.dc} ${ABN[p.save.ab]} save against ${esc(p.label)}: ${p.amount} damage if it fails${p.save.half ? ', half if it saves' : ''}.</span><button class="pri" data-psave>Roll the save</button><button data-pskip>Skip</button></li>`
      : `<li data-pid="${p.id}"${p.heal ? ' class="healp"' : ''}><span><b>${esc(p.targetName)}</b> ${p.heal ? 'heals' : 'takes'} <input type="number" inputmode="numeric" min="0" data-pamt value="${p.amount}" aria-label="Damage to ${esc(p.targetName)}"> from ${esc(p.label)}</span><button class="pri" data-papply>Apply</button><button data-pskip>Skip</button></li>`).join('')}</ul>${dmg.length > 1 ? '<button data-papplyall>Apply all</button>' : ''}</div>` : '';
  };
  const encPic = (x: Combatant) => {
    const t = x.kind === 'hero' ? heroToken(c, x.name) : null;
    return t ? img({ a: t, cls: 'ftok', alt: '' }) : x.art ? `<img class="ftok" src="${esc(x.art)}" alt="" width="256" height="256" decoding="async">` : '';
  };

  function addPreset(i: number) {
    const p = g.encounters[i]; const n = playersN();
    const list: Combatant[] = [];
    for (const { key, count } of p.make(n)) {
      const m = g.monsters[key];
      const hp = m.scale ? (m.scale[Math.max(3, Math.min(5, n))] ?? m.hp) : m.hp;
      const roll = (k: number) => 1 + Math.floor(Math.random() * 20) + m.init + k * 0;
      if (key === 'wolf' || key === 'goblin') {
        const init = roll(0); // a pack acts together
        for (let k = 0; k < count; k++) list.push({ id: newId(), name: count > 1 ? `${m.name} ${k + 1}` : m.name, kind: 'monster', init, hp, max: hp, ac: m.ac, ref: 'mon:' + key, art: tokenOf(key) });
      } else for (let k = 0; k < count; k++) list.push({ id: newId(), name: m.name, kind: key === 'morwen' && S.challenge.s >= S.challenge.need ? 'ally' : 'monster', init: roll(k), hp, max: hp, ac: m.ac, ref: 'mon:' + key, art: tokenOf(key) });
    }
    host.dm({ t: 'enc-add', list });
  }
  $('#encHeroes', con).addEventListener('click', () => {
    const have = new Set(S.encounter.list.map(x => x.ref));
    host.dm({ t: 'enc-add', list: Object.values(S.members).filter(m => !have.has(m.id)).map(m => ({ id: 'h-' + m.id, name: m.hero, kind: 'hero' as const, init: lastInit(m.hero) ?? 0, hp: m.hp, max: m.max, ac: m.ac, ref: m.id })) });
  });
  $('#encAdd', con).addEventListener('click', () => {
    const name = ($('#encName', con) as HTMLInputElement).value.trim() || 'Monster';
    const hp = num(($('#encHp', con) as HTMLInputElement).value, 10), ac = num(($('#encAc', con) as HTMLInputElement).value, 12);
    const init = 1 + Math.floor(Math.random() * 20) + num(($('#encInit', con) as HTMLInputElement).value, 0);
    host.dm({ t: 'enc-add', list: [{ id: newId(), name, kind: 'monster', init, hp, max: hp, ac }] });
  });
  $('#encStart', con).addEventListener('click', startFight);
  $('#encNext', con).addEventListener('click', () => { hintDone('fight'); host.dm({ t: 'enc-next', dir: 1 }); });
  $('#encPrev', con).addEventListener('click', () => host.dm({ t: 'enc-next', dir: -1 }));
  $('#encEnd', con).addEventListener('click', e => { if (armed(e.currentTarget as HTMLElement, 'End the fight', 'Tap again to end')) endFight(); });
  const endFight = () => { autoStart = false; host.dm({ t: 'enc-end' }); if (S.request?.fightInit) host.dm({ t: 'request-clear' }); showTab('table'); };
  const encList = $('#encList', con);
  encList.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    const id = b.closest<HTMLElement>('[data-cid]')!.dataset.cid!;
    if (b.dataset.pad !== undefined) { openPad({ kind: 'enc', id }); return; }
    if (b.dataset.atk !== undefined) { const j = +b.dataset.atk; pick = pick?.cid === id && pick.ai === j ? null : { cid: id, ai: j }; drawConsole(); return; }
    if (b.dataset.mode) { pickMode = b.dataset.mode as Mode; drawConsole(); return; }
    const x = S.encounter.list.find(c => c.id === id), a = x && pick ? monsterOf(x)?.attacks?.[pick.ai] : undefined;
    if (b.dataset.tgt && x && a) {
      const r = rollDice(20, pickMode, a.hit ?? 0), { dice, plus } = splitDice(a.dice), d = rollDamage([dice], plus);
      host.dm({ t: 'attack', attacker: id, target: b.dataset.tgt, name: a.name, total: r.total, nat: r.kept, how: r.how, dmg: d.normal, crit: d.crit, type: a.type });
      pickMode = 'n'; return;
    }
    if (b.dataset.healt && x && a?.heal) {
      const { dice, plus } = splitDice(a.dice), d = rollDamage([dice], plus);
      host.dm({ t: 'dm-heal', healer: id, target: b.dataset.healt, name: a.name, amount: d.normal, how: d.how });
      pick = null; drawConsole(); return;
    }
    if (b.dataset.savego !== undefined && x && a?.save) {
      const to = $$<HTMLInputElement>('[data-savet]', encList).filter(i => i.checked).map(i => i.dataset.savet!);
      if (!to.length) return;
      const { dice, plus } = splitDice(a.dice);
      host.dm({ t: 'request', label: `${a.name} (${x.name}): ${ABN[a.save.ab]} save`, key: 'save:' + a.save.ab, dc: a.save.dc, showDC: true, to, effect: { dmg: rollDamage([dice], plus).normal, half: a.save.half, type: a.type, source: `${a.name} from ${x.name}` } });
      pick = null; drawConsole(); return;
    }
    if (b.dataset.d) host.dm({ t: 'enc-hp', id, delta: +b.dataset.d });
    if (b.dataset.rm !== undefined) host.dm({ t: 'enc-remove', id });
    if (b.dataset.hide !== undefined) host.dm({ t: 'enc-hide', id, hidden: b.dataset.hide === '1' });
  });
  encList.addEventListener('change', e => {
    const i = e.target as HTMLInputElement; if (!i.dataset.init) return;
    host.dm({ t: 'enc-init', id: i.closest<HTMLElement>('[data-cid]')!.dataset.cid!, init: num(i.value, 0) });
  });

  $('#encInitRoll', con).addEventListener('click', e => {
    const to = S.encounter.list.filter(x => x.kind === 'hero' && x.ref && S.members[x.ref]).map(x => x.ref!);
    if (!to.length) { flash(e.currentTarget as HTMLElement, 'Add the heroes first'); return; }
    host.dm({ t: 'request', label: 'Initiative', key: 'init', dc: 0, showDC: false, to, fightInit: true });
    flash(e.currentTarget as HTMLElement, 'Asked');
  });
  $('#encExtra', con).addEventListener('click', e => { if (!S.encounter.on) return; host.dm({ t: 'enc-extra' }); flash(e.currentTarget as HTMLElement, 'Given'); });
  const tvFollow = $<HTMLInputElement>('#encTv', con);
  tvFollow.checked = store.get('tvFollow', true);
  tvFollow.addEventListener('change', () => { store.set('tvFollow', tvFollow.checked); lastTurn = null; draw(); });
  const pendEl = $('#encPending', con);
  pendEl.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    const amountOf = (li: Element) => num((li.querySelector('[data-pamt]') as HTMLInputElement | null)?.value ?? '', 0);
    if (b.dataset.papplyall !== undefined) {
      $$('li[data-pid]', pendEl).filter(li => li.querySelector('[data-papply]')).forEach(li => host.dm({ t: 'pending-apply', id: li.dataset.pid!, amount: amountOf(li) }));
      return;
    }
    const li = b.closest<HTMLElement>('[data-pid]'); if (!li) return;
    const id = li.dataset.pid!, p = S.pending.find(x => x.id === id); if (!p) return;
    hintDone('apply');
    if (b.dataset.pskip !== undefined) host.dm({ t: 'pending-skip', id });
    if (b.dataset.papply !== undefined) host.dm({ t: 'pending-apply', id, amount: amountOf(li) });
    if (b.dataset.psave !== undefined && p.save) { const r = rollDice(20, 'n', saveMod(p.target, p.save.ab)); host.dm({ t: 'pending-save', id, total: r.total, how: r.how }); }
  });
  pendEl.addEventListener('keydown', e => { const i = e.target as HTMLInputElement; if (e.key === 'Enter' && i.dataset.pamt !== undefined) i.closest('li')?.querySelector<HTMLButtonElement>('[data-papply]')?.click(); });

  /* ---------------- challenge ---------------- */
  $('#chOn', con).addEventListener('click', () => host.dm({ t: 'chal', on: !S.challenge.on }));
  $('#chS', con).addEventListener('click', () => host.dm({ t: 'chal', on: true, s: Math.min(S.challenge.need, S.challenge.s + 1) }));
  $('#chF', con).addEventListener('click', () => host.dm({ t: 'chal', on: true, f: Math.min(S.challenge.need, S.challenge.f + 1) }));
  $('#chReset', con).addEventListener('click', () => host.dm({ t: 'chal', s: 0, f: 0 }));

  /* ---------------- quick dice ---------------- */
  $('#qGo', con).addEventListener('click', () => {
    const r = rollExpr(($('#qExpr', con) as HTMLInputElement).value);
    if (!r) { $('#qOut', con).textContent = 'Try something like 2d6+2 or d20.'; return; }
    const secret = ($('#qSecret', con) as HTMLInputElement).checked;
    $('#qOut', con).textContent = `${r.total} (${r.how})`;
    host.dm({ t: 'dm-roll', roll: { who: dmName, hero: 'DM', label: ($('#qExpr', con) as HTMLInputElement).value, how: r.how, total: r.total, die: r.die, flair: '', secret } });
  });

  /* ---------------- party (DM controls on each card) ---------------- */
  $('.tparty', con).addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    const id = b.closest<HTMLElement>('[data-id]')?.dataset.id; if (!id) return;
    if (b.dataset.pad !== undefined) { openPad({ kind: 'member', id }); return; }
    if (b.dataset.dmhp) host.dm({ t: 'member-hp', id, delta: +b.dataset.dmhp });
    if (b.dataset.dmkick !== undefined && armed(b, 'Remove', 'Tap again')) host.dm({ t: 'kick', id });
  });

  /* ---------------- session ---------------- */
  $('#sExport', con).addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${c.id}-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href);
  });
  $('#sImport', con).addEventListener('change', async e => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    try { const s = JSON.parse(await f.text()); if (s.v !== 1 || s.campaign !== c.id) throw new Error('not a save for this adventure'); host.load(s); alert('Save loaded.'); } catch (err) { alert('Could not load that file: ' + (err as Error).message); }
  });
  $('#sRoom', con).addEventListener('click', e => { if (armed(e.currentTarget as HTMLElement, 'New room code', 'Tap again: everyone must rejoin')) host.newRoom(); });
  $('#sReset', con).addEventListener('click', e => { if (armed(e.currentTarget as HTMLElement, 'Restart the adventure', 'Tap again to restart from Act I')) host.reset(); });

  /* ---------------- drawing ---------------- */
  let hadFight: boolean | null = null;
  const drawConsole = () => {
    $('.code', bar).textContent = fmtCode(S.room);
    actSel.value = String(S.act);
    $$('.mini-acts button', bar).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.a! === S.act)));
    // spotlight chips
    const spots: string[] = [`<button data-spotoff ${!S.spotlight ? 'class="on"' : ''}>The map</button>`];
    c.faces.forEach(f => spots.push(`<button data-spot="face:${f.id}" class="${S.spotlight?.kind === 'face' && S.spotlight.id === f.id ? 'on' : ''}">${esc(f.name)}</button>`));
    c.items.forEach(it => spots.push(`<button data-give="${it.id}" class="${S.spotlight?.id === it.id ? 'on' : ''}">${esc(it.name)}</button>`));
    c.handouts.forEach(h => spots.push(`<button data-handout="${h.id}" class="${S.spotlight?.id === h.id ? 'on' : ''}">${esc(h.name)}</button>`));
    spots.push(`<button data-spot="tower:tower" class="${S.spotlight?.kind === 'tower' ? 'on' : ''}">The tower</button>`);
    $('#spotChips', con).innerHTML = spots.join('');
    const revs = [...c.faces.map(f => ['face:' + f.id, f.name]), ...c.items.map(i => ['item:' + i.id, i.name]), ...c.handouts.map(h => ['handout:' + h.id, h.name]), ['tower', 'The tower']];
    $('#revChips', con).innerHTML = revs.map(([k, n]) => `<button data-rev="${k}" class="rev${isRevealed(c, S, k) ? ' on' : ''}" aria-pressed="${isRevealed(c, S, k)}"><i></i>${esc(n)}</button>`).join('');
    ($('#showJoin', con) as HTMLInputElement).checked = S.showJoin;
    ($('#tvSound', con) as HTMLInputElement).checked = S.tvSound;
    ($('#tvLobby', con) as HTMLButtonElement).disabled = !S.begun;
    // requests
    $('#reqPresets', con).innerHTML = g.rolls.filter(r => r.act === Math.min(4, S.act)).map(r => `<button data-req="${g.rolls.indexOf(r)}">${esc(r.label)}${r.dc ? ` · DC ${r.dc}` : ''}</button>`).join('');
    const to = $('#reqTo', con) as HTMLSelectElement, keepTo = to.value;
    to.innerHTML = '<option value="all">Everyone</option>' + Object.values(S.members).map(m => `<option value="${esc(m.id)}">${esc(m.hero)}${m.name ? ` (${esc(m.name)})` : ''}</option>`).join('');
    to.value = [...to.options].some(o => o.value === keepTo) ? keepTo : 'all';
    const rq = S.request;
    if (rq) {
      const answers = S.rolls.filter(r => r.reqId === rq.id);
      const waiting = Object.values(S.members).filter(m => (rq.to === 'all' || rq.to.includes(m.id)) && !answers.some(a => a.hero === m.hero));
      const ok = answers.filter(a => a.ok).length;
      $('#reqNow', con).innerHTML = `<div class="reqnow"><b>Asking: ${esc(rq.label)}${rq.dc ? ` (DC ${rq.dc})` : ''}</b>
        <ul>${answers.map(a => `<li><span>${esc(a.hero || a.who)}</span><b>${a.total}</b>${a.ok === true ? '<strong class="pass">pass</strong>' : a.ok === false ? '<strong class="fail">fail</strong>' : ''}</li>`).join('')}${waiting.map(m => `<li class="wait"><span>${esc(m.hero)}</span><em>waiting…</em></li>`).join('')}</ul>
        ${rq.dc && answers.length ? `<p class="hint">${ok} of ${answers.length} succeeded${answers.length > 1 ? (ok * 2 >= answers.length ? ': half or more, so the group succeeds' : ': fewer than half') : ''}.</p>` : ''}</div>`;
    } else $('#reqNow', con).innerHTML = '<p class="hint">Players get a card on their phone with their bonus already worked out. Results land here and in Table rolls.</p>';
    // fight
    drawPending();
    if (pick && !S.encounter.list.some(x => x.id === pick!.cid)) pick = null;
    $('#encPresets', con).innerHTML = g.encounters.map((x, i) => `<button data-enc="${i}" class="${x.act === S.act ? 'here' : ''}">${esc(x.name)}</button>`).join('');
    const e = S.encounter;
    const waitInit = !e.on && e.list.length ? initWaiting() : [];
    $('#encWait', con).innerHTML = !e.list.length ? '' : e.on ? hintHtml('fight', 'Players attack from their phones on their turn. For a monster, tap its attack, then who it attacks. Hits wait at the top for you to Apply.') : `<p class="encwait">${waitInit.length ? `Waiting for initiative from <b>${waitInit.map(m => esc(m.hero)).join(', ')}</b>. ${autoStart ? 'The fight starts when everyone has rolled, or tap Start now.' : 'Tap Start now when you\'re ready.'}` : 'Ready. Tap <b>Start now</b> to begin: highest initiative goes first.'}</p>`;
    $('#encList', con).innerHTML = e.list.length ? `<p class="hint">${e.on ? `Round ${e.round}. ` : ''}Players and the TV see monsters as Unhurt, Hurt, Bloodied or Down, never their numbers.</p><ol class="enc">${e.list.map((x, i) => `<li data-cid="${x.id}" class="${e.on && i === e.turn ? 'now' : ''} k-${x.kind}${x.hp <= 0 ? ' out' : ''}${x.hidden ? ' hid' : ''}">
        <input data-init="1" type="number" inputmode="numeric" value="${x.init}" aria-label="Initiative for ${esc(x.name)}">
        <span class="nm">${encPic(x)}${esc(x.name)}<small>AC ${acOf(x)}${x.kind !== 'hero' ? ' · ' + healthWord(x.hp, x.max) : ''}${e.on && i === e.turn ? turnUse() : ''}</small></span>
        <button class="hp hpb" data-pad title="Type damage or healing" aria-label="${esc(x.name)}: ${x.hp}/${x.max} hit points. Type damage or healing"><b>${x.hp}</b>/${x.max}</button>
        <span class="ctl"><button data-d="-5" class="dmg" aria-label="${esc(x.name)} takes 5">−5</button><button data-d="-1" class="dmg" aria-label="${esc(x.name)} takes 1">−1</button><button data-d="1" class="heal" aria-label="${esc(x.name)} heals 1">+1</button><button data-d="5" class="heal" aria-label="${esc(x.name)} heals 5">+5</button><i class="gap"></i>${x.kind !== 'hero' ? `<button data-hide="${x.hidden ? 0 : 1}" title="Hide from players and the TV">${x.hidden ? 'Reveal' : 'Hide'}</button>` : ''}<button data-rm aria-label="Remove ${esc(x.name)} from the fight">✕</button></span>
        ${atkRow(x)}</li>`).join('')}</ol>` : '<p class="hint">No fight yet. Tap <b>Start the fight</b> on a step in the guide, or build one by hand under <b>Add to the fight</b>.</p>';
    ($('#encStart', con) as HTMLButtonElement).hidden = e.on || !e.list.length;
    ($('#encNext', con) as HTMLButtonElement).hidden = ($('#encPrev', con) as HTMLButtonElement).hidden = !e.on;
    ($('#encEnd', con) as HTMLButtonElement).hidden = !e.list.length;
    ($('#encExtra', con) as HTMLButtonElement).hidden = !e.on;
    if (hadFight !== !!e.list.length) { hadFight = !!e.list.length; $<HTMLDetailsElement>('.encadd', con).open = !hadFight; }   // open while there's nothing to run
    const keys = [...new Set(e.list.map(x => x.ref).filter(r => r?.startsWith('mon:')).map(r => r!.slice(4)))];
    const showable = keys.filter(k => portraitOf(k));
    $('#encShow', con).innerHTML = showable.length ? `<span class="hint">Show on the TV:</span>` + showable.map(k => `<button data-monshow="${k}" class="${S.spotlight?.kind === 'monster' && S.spotlight.id === k ? 'on' : ''}">${esc(g.monsters[k].name)}</button>`).join('') + (S.spotlight?.kind === 'monster' ? '<button data-spotoff class="ghost">Back to the map</button>' : '') : '';
    const open = new Set([...$$<HTMLDetailsElement>('#encBlocks details', con).filter(d => d.open).map(d => d.dataset.k), ...wantOpen]);
    if (keys.length) wantOpen.clear();
    $('#encBlocks', con).innerHTML = keys.map(k => `<details data-k="${k}"${open.has(k) ? ' open' : ''}><summary>${esc(g.monsters[k].name)} stat block</summary>${portraitOf(k) ? img({ a: portraitOf(k)!, cls: 'sbpic', lazy: true }) : ''}<div class="sb">${g.monsters[k].block}</div></details>`).join('');
    // challenge
    const ch = S.challenge;
    $('#chOn', con).textContent = ch.on ? 'Hide from the TV' : 'Show on the TV';
    $('.chal', con).innerHTML = `<div class="marks"><span>Successes</span>${Array.from({ length: ch.need }, (_, i) => `<i class="ok${i < ch.s ? ' on' : ''}"></i>`).join('')}<span>Failures</span>${Array.from({ length: ch.need }, (_, i) => `<i class="no${i < ch.f ? ' on' : ''}"></i>`).join('')}</div><p class="hint">${ch.s >= ch.need ? '<b>Morwen is convinced.</b> She shouts "No more!" and fights with the heroes.' : ch.f >= ch.need ? '<b>The talk failed.</b> Morwen attacks (cult fanatic). At 0 hit points she falls unconscious.' : 'Each player gets one attempt, DC 13.'}</p>`;
    // endings
    $('#endChips', con).innerHTML = c.endings.map(x => `<button data-end="${x.id}" class="${S.ending === x.id ? 'on' : ''}">${esc(x.name)}</button>`).join('') + (S.ending ? '<button data-end="" class="ghost">Hide the ending</button><button data-keep class="keep">Make a keepsake</button>' : '');
  };
  con.addEventListener('click', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-end=""]'); if (t) host.dm({ t: 'ending', id: null }); });
  const keepsake = async () => { const { openKeepsake } = await import('../components/keepsake'); void openKeepsake(root, c, S); };
  con.addEventListener('click', e => { if ((e.target as HTMLElement).closest('[data-keep]')) void keepsake(); });

  /** When the fight's turn moves, show that fighter on the TV (a hero's portrait, or a visible monster's picture). */
  let lastTurn: string | null = null;
  const followTurn = () => {
    const e = S.encounter, cur = e.on ? e.list[e.turn] : undefined;
    const key = cur ? `${e.round}:${e.turn}:${cur.id}` : '';
    if (key === lastTurn) return;
    const first = lastTurn === null; lastTurn = key;
    if (first || !store.get('tvFollow', true)) return;          // a reload doesn't override what the DM put up
    const turnPic = S.spotlight?.kind === 'hero' || S.spotlight?.kind === 'monster';
    if (!cur) { if (turnPic) queueMicrotask(() => host.dm({ t: 'spotlight', s: null })); return; }
    if (cur.hidden) return;                                    // a hidden monster stays a secret
    const key2 = cur.ref?.startsWith('mon:') ? cur.ref.slice(4) : '';
    const s = cur.kind === 'hero' ? { kind: 'hero' as const, id: cur.name }
      : { kind: 'monster' as const, id: key2 || cur.id, name: cur.name, src: key2 ? portraitOf(key2)?.src : undefined };
    // Straight after this redraw, not on a timer: a browser may hold timers back (a tab in the background), and a late
    // turn picture would then replace whatever the DM has put on the TV by hand in the meantime.
    queueMicrotask(() => host.dm({ t: 'spotlight', s }));
  };
  /* ---------------- the party (Table view) ---------------- */
  const partyHtml = (p: Member) => {
    const h: any = heroByName(p.hero), tok = heroToken(c, p.hero), pct = Math.max(0, Math.min(100, p.hp / Math.max(1, p.max) * 100));
    return `<article class="pm${p.hp <= 0 ? ' down' : ''}" data-id="${esc(p.id)}">
      <div class="pmh${tok ? ' withtok' : ''}"><i class="dotl${p.online ? ' on' : ''}" title="${p.online ? 'Here now' : 'Away'}"></i>${tok ? img({ a: tok, cls: 'tok', alt: '' }) : ''}<div><b>${esc(p.hero)}</b><span>${esc(h ? h.c : '')} · ${esc(p.name || 'A player')}${p.online ? '' : ' · away'}</span></div><span class="pac">AC ${p.ac}<small>Passive Perception ${p.pp}</small></span></div>
      <div class="hpbar"><i style="width:${pct}%"></i></div>
      <div class="hpctl"><button data-dmhp="-5" class="dmg" aria-label="${esc(p.hero)} takes 5">−5</button><button data-dmhp="-1" class="dmg" aria-label="${esc(p.hero)} takes 1">−1</button><button class="hpb" data-pad title="Type damage or healing" aria-label="${esc(p.hero)}: ${p.hp}/${p.max}${p.temp ? ` +${p.temp} temp` : ''} hit points. Type damage or healing"><b>${p.hp}</b>/${p.max}${p.temp ? ` <small>+${p.temp} temp</small>` : ''}</button><button data-dmhp="1" class="heal" aria-label="${esc(p.hero)} heals 1">+1</button><button data-dmhp="5" class="heal" aria-label="${esc(p.hero)} heals 5">+5</button></div>
      <div class="pmx"><span>${p.cond ? esc(p.cond) : 'No conditions'}</span><button data-dmkick class="kick">Remove</button></div>
    </article>`;
  };
  const drawParty = () => {
    const box = $('.tparty', con), ms = Object.values(S.members).sort((a, b) => a.hero.localeCompare(b.hero));
    if (box.querySelector('[data-armed]')) return;                // don't wipe a Remove that's waiting for its second tap
    box.innerHTML = ms.length ? ms.map(partyHtml).join('') : `<p class="tempty">${S.begun ? 'Nobody has a hero yet. Tap <b>Invite</b> for the QR codes.' : 'Heroes appear here as players choose them.'}</p>`;
  };

  /* ---------------- getting ready: a checklist that fills itself in, until the adventure begins ---------------- */
  const setupEl = $('#cSetup', con);
  let setupKey = '';
  const drawSetup = () => {
    setupEl.hidden = S.begun;
    if (S.begun) { setupKey = ''; return; }
    const peers = host.connected, tvs = peers.filter(p => p.role === 'tv').length, players = peers.filter(p => p.role === 'player');
    const seated = Object.values(S.members), here = Math.max(players.length, seated.filter(m => m.online).length);
    const pj = joinUrl(S.room, 'join', c.id), tvUrl = joinUrl(S.room, 'tv', c.id);
    const key = JSON.stringify([S.room, tvs, players.map(p => p.name), seated.map(m => [m.hero, m.name])]);
    if (key === setupKey) return;                                        // nothing new: leave "Copied" and the like alone
    setupKey = key;
    const step = (done: boolean, title: string, status: string, body = '') => `<li class="${done ? 'done' : ''}"><i aria-hidden="true">${done ? '✓' : ''}</i><div><b>${title}</b><span>${status}</span>${body}</div></li>`;
    const names = players.map(p => esc(p.name || 'Someone')).join(', ');
    setupEl.innerHTML = `<h3>Get the table ready</h3>
      <ol class="setupl">
        ${step(true, 'The table is open', `Room <b class="scode">${esc(fmtCode(S.room))}</b>. Keep this screen open while you play.`)}
        ${step(tvs > 0, 'Put the TV on', tvs ? 'The TV is connected and showing the lobby.' : 'Not connected yet. You can play without one.',
          tvs ? '' : `<div class="sgo"><div class="qr">${qrSvg(tvUrl)}</div><div><p>Scan this with the device that drives the TV, or open the link there.</p><div class="crow wrapr">${shareBtn(tvUrl, `The TV for ${c.title}`)}<button data-copy="${esc(tvUrl)}">Copy link</button><a class="btn" href="${esc(tvUrl)}" target="_blank" rel="noopener">Open TV here</a></div></div></div>`)}
        ${step(here > 0, 'Players join', here ? `${here} here${names ? ': ' + names : ''}.` : 'Nobody yet.',
          `<div class="sgo"><div class="qr">${qrSvg(pj)}</div><div><p>Players scan this with their phone camera${tvs ? ' (it is on the TV too)' : ''}, or open the app and type the room code.</p><div class="crow wrapr">${shareBtn(pj, `Join my table for ${c.title}: room ${fmtCode(S.room)}`)}<button data-copy="${esc(pj)}">Copy link</button></div></div></div>`)}
        ${step(seated.length > 0 && seated.length >= here, 'Heroes are chosen', seated.length ? `${seated.length} of ${Math.max(here, seated.length)}: ${seated.map(m => `${esc(m.hero)}${m.name ? ` (${esc(m.name)})` : ''}`).join(', ')}.` : 'Each player picks one on their phone.')}
      </ol>
      <div class="crow"><button class="pri" id="setupBegin">${seated.length ? 'Begin the adventure' : 'Begin anyway'}</button></div>
      <p class="hint">Begin takes the TV from the join code to the map. Latecomers can still join: <b>Invite</b> has the codes.</p>`;
  };
  setupEl.addEventListener('click', e => {
    if ((e.target as HTMLElement).closest('#setupBegin')) { host.dm({ t: 'begin', on: true }); if (!wide.matches) showTab('guide'); return; }
    void linkButtons(e);
  });

  /* ---------------- "On the TV" strip: what the table is looking at, without looking up ---------------- */
  const drawTvNow = () => {
    const sp = S.spotlight, chips: string[] = [];
    const chip = (to: Tab, txt: string, cls = '') => chips.push(`<button data-goto="${to}" class="${cls}">${txt}</button>`);
    const seated = Object.keys(S.members).length;
    if (!S.begun) chip('table', `The lobby · ${seated} ${seated === 1 ? 'hero' : 'heroes'} seated`, 'base');
    else if (S.ending) chip('tv', `Ending: ${esc(c.endings.find(x => x.id === S.ending)?.name || '')}`);
    else if (sp) {
      const name = sp.kind === 'face' ? c.faces.find(f => f.id === sp.id)?.name : sp.kind === 'item' ? c.items.find(i => i.id === sp.id)?.name
        : sp.kind === 'handout' ? c.handouts.find(h => h.id === sp.id)?.name : sp.kind === 'tower' ? 'The tower' : sp.kind === 'hero' ? `${sp.id}'s turn` : sp.kind === 'monster' ? `${sp.name || 'A monster'}` : 'The map';
      chip(sp.kind === 'hero' || sp.kind === 'monster' ? 'fight' : 'tv', esc(name || 'A picture'));
    } else chip('tv', `The map · ${S.act === 5 ? 'Dawn' : 'Act ' + ROMAN[S.act]}`, 'base');
    if (S.narration && !S.ending) chip('guide', `“${esc(S.narration.title || 'Read-aloud text')}”`);
    if (S.encounter.on) chip('fight', `Fight · round ${S.encounter.round}`);
    if (S.challenge.on) chip('tv', `Talk: ${S.challenge.s}/${S.challenge.need} for, ${S.challenge.f} against`);
    const rq = S.request;
    if (rq) {
      const asked = Object.values(S.members).filter(m => rq.to === 'all' || rq.to.includes(m.id)).length, got = new Set(S.rolls.filter(r => r.reqId === rq.id).map(r => r.hero)).size;
      chip('table', `Asking: ${esc(rq.label)} · ${got}/${asked}`, 'ask');
    }
    $('.tvnow', ck).innerHTML = chips.join('');
    $<HTMLButtonElement>('.tvclear', ck).disabled = !S.narration && !sp && !S.ending;
    $<HTMLButtonElement>('.ckbegin', ck).hidden = S.begun;
    // badges: things waiting for the DM in a view that may be out of sight
    const badge = (t: Tab, n: number) => { const b = $(`#ckt-${t} .badge`, ck); b.hidden = !n; b.textContent = n ? String(n) : ''; };
    badge('fight', S.pending.length);
    badge('table', rq && !rq.fightInit ? 1 : 0);
  };

  /* ---------------- undo: a bar button that's always there, and a short reminder after each action ---------------- */
  const toast = $('.cktoast', ck), undoBtn = $<HTMLButtonElement>('.ckundo', bar);
  let toastT = 0 as unknown as ReturnType<typeof setTimeout>, toastFor = '';
  const say = (msg: string) => { const d = document as any; if (typeof d.ariaNotify === 'function') d.ariaNotify(msg); else $('#ckSay', ck).textContent = msg; };
  const hideToast = () => { clearTimeout(toastT); try { (toast as any).hidePopover?.(); } catch { /* not open */ } toast.classList.remove('show'); };
  const armToast = (ms = 10000) => { clearTimeout(toastT); toastT = setTimeout(() => { if (toast.matches(':hover') || toast.contains(document.activeElement)) armToast(ms); else hideToast(); }, ms); };
  const showToast = (msg: string, withUndo: boolean) => {
    if (document.querySelector('dialog[open]:modal')) return;      // never behind a modal: it would be missed
    $('.msg', toast).textContent = msg;
    $<HTMLButtonElement>('.tundo', toast).hidden = !withUndo;
    toast.classList.add('show');
    try { if (!toast.matches(':popover-open')) (toast as any).showPopover?.(); } catch { /* no Popover API: the .show class places it */ }
    say(msg + (withUndo ? '. Undo is available.' : ''));
    armToast(withUndo ? 10000 : 4000);
  };
  const doUndo = () => {
    const u = host.undoable; hideToast();
    if (!u) { showToast('Too late to undo: the table has moved on.', false); return; }
    autoStart = false;
    host.undo();
    showToast(`Undone: ${u.label}`, false);
  };
  undoBtn.addEventListener('click', doUndo);
  $('.tundo', toast).addEventListener('click', doUndo);
  $('.tclose', toast).addEventListener('click', hideToast);
  const drawUndo = () => {
    const u = host.undoable;
    if (!u && document.activeElement === undoBtn) undoBtn.blur();      // a disabled button would swallow the keyboard shortcuts
    undoBtn.disabled = !u;
    undoBtn.title = u ? `Undo: ${u.label} (Z)` : 'Nothing to undo';
    const key = u ? `${u.after.rev}` : '';
    if (u && key !== toastFor) { if (u.quiet) hideToast(); else showToast(u.label, true); }
    if (!u && toastFor && !$<HTMLButtonElement>('.tundo', toast).hidden) hideToast();
    toastFor = key;
  };

  /* ---------------- number pad: type damage or healing for anyone ---------------- */
  const pad = document.createElement('dialog');
  pad.className = 'hpad'; pad.setAttribute('aria-labelledby', 'hpadT'); pad.setAttribute('closedby', 'any');
  pad.innerHTML = `<h2 id="hpadT"></h2><p class="hpnow"></p><output class="hpv" aria-live="polite" tabindex="-1" autofocus>0</output>
    <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="c" aria-label="Clear">C</button><button type="button" data-k="0">0</button><button type="button" data-k="b" aria-label="Delete">⌫</button></div>
    <div class="pgo"><button type="button" class="dmg" data-go="dmg">Damage</button><button type="button" class="heal" data-go="heal">Heal</button><button type="button" data-go="set">Set HP</button></div>
    <p class="hint">On a keyboard: type the number, then Enter for damage, H to heal, S to set.</p>
    <form method="dialog"><button>Cancel</button></form>`;
  root.appendChild(pad);
  let padFor: { kind: 'enc' | 'member'; id: string } | null = null, padV = '';
  const padWho = () => padFor && (padFor.kind === 'enc' ? S.encounter.list.find(x => x.id === padFor!.id) : S.members[padFor.id]);
  const openPad = (t: { kind: 'enc' | 'member'; id: string }) => {
    padFor = t; padV = '';
    const w = padWho(); if (!w) return;
    $('#hpadT', pad).textContent = 'hero' in w ? w.hero : w.name;
    $('.hpnow', pad).textContent = `${w.hp} of ${w.max} hit points`;
    $('.hpv', pad).textContent = '0';
    pad.showModal();
  };
  const padKey = (k: string) => {
    if (k === 'c') padV = ''; else if (k === 'b') padV = padV.slice(0, -1); else if (padV.length < 3) padV = (padV + k).replace(/^0+(?=\d)/, '');
    $('.hpv', pad).textContent = padV || '0';
  };
  const padGo = (how: string) => {
    const n = num(padV, 0), t = padFor; pad.close();
    if (!t || (how !== 'set' && !n)) return;
    const change = how === 'set' ? { hp: n } : { delta: how === 'heal' ? n : -n };
    host.dm(t.kind === 'enc' ? { t: 'enc-hp', id: t.id, ...change } : { t: 'member-hp', id: t.id, ...change });
  };
  pad.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b?.dataset.k) padKey(b.dataset.k); else if (b?.dataset.go) padGo(b.dataset.go); });
  pad.addEventListener('keydown', e => {
    if (/^\d$/.test(e.key)) padKey(e.key);
    else if (e.key === 'Backspace') padKey('b');
    else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('.pgo, form')) padGo('dmg');
    else if (e.key.toLowerCase() === 'h') padGo('heal');
    else if (e.key.toLowerCase() === 's') padGo('set');
    else return;
    e.preventDefault();
  });

  /* ---------------- search and do ("/") ---------------- */
  /** `rank`: 0 for what this moment calls for (this act, this turn), 1 the rest of the story, 2 generic rolls, 3 getting around. */
  interface Cmd { label: string; hint?: string; key?: string; rank: number; run(): void }
  const commands = (): Cmd[] => {
    const L: Cmd[] = [], e = S.encounter, here = Math.min(4, S.act);
    const add = (label: string, run: () => void, hint = '', key = '', rank = 1) => L.push({ label, run, hint, key, rank });
    const keyName = (k: string) => KEYS.find(x => x[0] === k)?.[1] || '';
    if (e.on) { add('Next turn', () => host.dm({ t: 'enc-next', dir: 1 }), 'Fight', 'N', 0); add('Back a turn', () => host.dm({ t: 'enc-next', dir: -1 }), 'Fight', 'B', 0); }
    if (!e.on && e.list.length) add('Start the fight now', startFight, 'Fight', '', 0);
    const u = host.undoable; if (u) add(`Undo: ${u.label}`, doUndo, '', 'Z', 0);
    add('Tick this step', tickStep, 'Guide', 'Space', 0);
    add('Clear the TV', clearTv, 'Back to the map', '', 0);
    if (!S.begun) add('Begin the adventure', () => host.dm({ t: 'begin', on: true }), 'The TV leaves the lobby', '', 0);
    add(S.tvSound ? 'Switch the TV\'s sound off' : 'Switch the TV\'s sound on', () => host.dm({ t: 'tv-sound', on: !S.tvSound }), 'Dice, turn chime, ambience', '', 3);
    g.acts.filter(a => a.act === here).concat(g.acts.filter(a => a.act !== here)).forEach(a => a.steps.forEach(st => (st.read || []).forEach(r => add(`Read: ${r.title}`, () => host.dm({ t: 'narrate', title: r.title, text: r.text }), `${a.tab} · on the TV`, '', a.act === here ? 0 : 1))));
    g.rolls.filter(r => r.act === here).concat(g.rolls.filter(r => r.act !== here)).forEach(r => add(`Ask: ${r.label}`, () => host.dm({ t: 'request', label: r.label, key: r.key, dc: r.dc, showDC: false, to: 'all' }), `${keyName(r.key)}${r.dc ? ' · DC ' + r.dc : ''}`, '', r.act === here ? 0 : 1));
    c.faces.forEach(f => add(`Show ${f.name}`, () => { host.dm({ t: 'reveal', key: 'face:' + f.id, on: true }); host.dm({ t: 'spotlight', s: { kind: 'face', id: f.id } }); }, 'On the TV'));
    c.items.forEach(i => add(`Give: ${i.name}`, () => { host.dm({ t: 'reveal', key: 'item:' + i.id, on: true }); host.dm({ t: 'spotlight', s: { kind: 'item', id: i.id } }); }, 'On the TV and phones'));
    c.handouts.forEach(h => add(`Show ${h.name}`, () => { host.dm({ t: 'reveal', key: 'handout:' + h.id, on: true }); host.dm({ t: 'spotlight', s: { kind: 'handout', id: h.id } }); }, 'On the TV'));
    add('Show the tower', () => { host.dm({ t: 'reveal', key: 'tower', on: true }); host.dm({ t: 'spotlight', s: { kind: 'tower', id: 'tower' } }); }, 'On the TV');
    if (!e.list.length) g.encounters.forEach((x, i) => add(`Start the fight: ${x.name}`, () => setupFight(i, $('.cksearch', bar)), 'Fight', '', x.act === S.act ? 0 : 1));
    if (e.list.length) add('End the fight', endFight, 'Fight');
    [1, 2, 3, 4, 5].forEach(a => add(a === 5 ? 'Move the party to dawn' : `Move the party to Act ${ROMAN[a]}`, () => setAct(a), 'The map'));
    Object.values(S.members).forEach(m => add(`${m.hero}: damage or heal`, () => openPad({ kind: 'member', id: m.id }), `${m.hp}/${m.max} HP`));
    e.list.filter(x => x.kind !== 'hero').forEach(x => add(`${x.name}: damage or heal`, () => openPad({ kind: 'enc', id: x.id }), `${x.hp}/${x.max} HP`));
    KEYS.filter(([k]) => k !== 'none').forEach(([k, l]) => add(`Ask everyone: ${l}`, () => host.dm({ t: 'request', label: l, key: k, dc: 0, showDC: false, to: 'all' }), 'No DC', '', 2));
    c.endings.forEach(x => add(`Show the ending: ${x.name}`, () => host.dm({ t: 'ending', id: x.id }), 'On the TV'));
    if (S.ending) add('Make a keepsake', () => void keepsake(), 'A picture of how it ended', '', 0);
    TABS.forEach(([t, l], i) => add(`Go to ${l}`, () => showTab(t), '', String(i + 1), 3));
    add('Invite players and the TV', () => $<HTMLButtonElement>('.invite', bar).click(), 'QR codes', '', 3);
    return L;
  };
  const pal = document.createElement('dialog');
  pal.className = 'ckpal'; pal.setAttribute('aria-label', 'Search and do'); pal.setAttribute('closedby', 'any');
  pal.innerHTML = `<input type="search" role="combobox" aria-expanded="true" aria-controls="ckpalList" aria-autocomplete="list" aria-label="Search and do" placeholder="Try: pip, stealth, next turn, wolves" autocomplete="off" enterkeyhint="go" autofocus>
    <ul id="ckpalList" role="listbox" aria-label="Things you can do"></ul>
    <p class="keys"><kbd>N</kbd> next turn <kbd>B</kbd> back <kbd>Space</kbd> tick the step <kbd>Z</kbd> undo <kbd>1</kbd>–<kbd>4</kbd> views <kbd>/</kbd> search</p>`;
  root.appendChild(pal);
  const palIn = $<HTMLInputElement>('input', pal), palList = $('#ckpalList', pal);
  let palCmds: Cmd[] = [], palShown: Cmd[] = [], palAt = 0;
  const drawPal = () => {
    const words = palIn.value.toLowerCase().split(/\s+/).filter(Boolean);
    // Best first: what this moment calls for, then a match in the name before a match in the small print, then earliest match.
    const score = (x: Cmd) => { const l = x.label.toLowerCase(), i = words.length ? l.indexOf(words[0]) : 0; return x.rank * 1e4 + (words.every(w => l.includes(w)) ? 0 : 5e3) + Math.max(0, i); };
    palShown = palCmds.filter(x => { const hay = (x.label + ' ' + (x.hint || '')).toLowerCase(); return words.every(w => hay.includes(w)); })
      .map((x, i) => ({ x, k: score(x) * 1e3 + i })).sort((a, b) => a.k - b.k).map(o => o.x);
    palAt = Math.min(palAt, Math.max(0, palShown.length - 1));
    palList.innerHTML = palShown.length ? palShown.map((x, i) => `<li role="option" id="ckpal-${i}" data-i="${i}" aria-selected="${i === palAt}"><span>${esc(x.label)}</span>${x.hint ? `<small>${esc(x.hint)}</small>` : ''}${x.key ? `<kbd>${esc(x.key)}</kbd>` : ''}</li>`).join('') : '<li class="none">Nothing matches. Try a name, a roll or “fight”.</li>';
    palIn.setAttribute('aria-activedescendant', palShown.length ? `ckpal-${palAt}` : '');
    palList.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  };
  function openPalette(q: string) { if (pal.open) return; palCmds = commands(); palIn.value = q; palAt = 0; drawPal(); pal.showModal(); }
  const runPal = (i: number) => { const x = palShown[i]; if (!x) return; pal.close(); x.run(); };
  palIn.addEventListener('input', () => { palAt = 0; drawPal(); });
  palIn.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (palShown.length) { palAt = (palAt + (e.key === 'ArrowDown' ? 1 : palShown.length - 1)) % palShown.length; drawPal(); } }
    else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); runPal(palAt); }
  });
  palList.addEventListener('click', e => { const li = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (li) runPal(+li.dataset.i!); });
  $('.cksearch', bar).addEventListener('click', () => openPalette(''));

  /* ---------------- keyboard ---------------- */
  function tickStep() {
    const st = $(`#p${guideTab + 1} .stepc.now`, dmSec) as HTMLElement | null; if (!st) return;
    toggleStep(c, S, st.dataset.step!);
    updateGuide($('.guide', dmSec), c, g, S);
    $(`#p${guideTab + 1} .stepc.now`, dmSec)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const onKey = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(''); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable], dialog[open], [popover]')) return;
    const k = e.key.toLowerCase();
    if (k === '/' || k === '?') openPalette('');
    else if (k === 'n' && S.encounter.on) host.dm({ t: 'enc-next', dir: 1 });
    else if (k === 'b' && S.encounter.on) host.dm({ t: 'enc-next', dir: -1 });
    else if (k === 'z') doUndo();
    else if (k === ' ' && !t.closest('button, a, summary, [role=tab]')) tickStep();
    else if (/^[1-4]$/.test(k)) showTab(TABS[+k - 1][0]);
    else return;
    e.preventDefault();
  };
  addEventListener('keydown', onKey);

  /* ---------------- live updates ---------------- */
  const draw = () => {
    S = host.state;
    followTurn();
    if (S.act !== guideAct) { guideAct = S.act; showGuideTab(Math.min(4, S.act - 1)); }
    // Everyone asked has rolled initiative: the fight starts by itself.
    if (autoStart && !S.encounter.on) {
      if (!S.request?.fightInit || !S.encounter.list.length) autoStart = false;
      else if (!initWaiting().length) { autoStart = false; queueMicrotask(() => { if (!host.state.encounter.on && host.state.encounter.list.length) startFight(); }); }
    }
    drawSetup();
    if (!editing($('.tparty', con))) drawParty();
    $('.rolls', con).innerHTML = rollsHtml(S.rolls);
    drawConsole();
    drawTvNow();
    drawUndo();
    const gEl = dmSec.querySelector<HTMLElement>('.guide'); if (gEl && gEl.querySelector('.run')) updateGuide(gEl, c, g, S);
    const online = Math.max(Object.values(S.members).filter(m => m.online).length, host.connected.filter(p => p.role === 'player').length);
    const tvs = host.connected.filter(p => p.role === 'tv').length;
    $('.tHere', bar).textContent = `${online} ${online === 1 ? 'player' : 'players'}${tvs ? ` · ${tvs} TV` : ''}`;
  };
  host.onChange(draw);
  let warnT = 0 as unknown as ReturnType<typeof setTimeout>;
  const drawStatus = () => {
    const st = host.net.status, off = st !== 'online', warn = $('.ckwarn', bar);
    $('.dotl', bar).classList.toggle('on', !off);
    $('.st', bar).textContent = host.net.detail;
    bar.classList.toggle('off', off);
    clearTimeout(warnT);
    if (!off) { warn.hidden = true; return; }
    // A moment's grace, so opening the table or a brief hiccup doesn't flash a warning.
    warnT = setTimeout(() => {
      warn.textContent = !navigator.onLine || st === 'offline'
        ? 'This device has lost the internet. Devices already at the table may keep working, but nobody can join or rejoin until it\'s back. It reconnects by itself.'
        : st === 'error' ? `The table couldn't open: ${host.net.detail}` : 'Opening the table…';
      warn.hidden = false;
    }, st === 'starting' ? 6000 : 2000);
  };
  host.onStatus(drawStatus);
  addEventListener('online', drawStatus); addEventListener('offline', drawStatus);
  draw();
  host.start();
  wakeLock(true);
  // Keep the DM's own art for offline play: the service worker caches it as it's fetched.
  setTimeout(() => Object.values(g.art).forEach(a => a && !a.src.startsWith('data:') && fetch(a.src, { priority: 'low' } as RequestInit).catch(() => {})), 4000);
  warmArt(c, 'dm');
  firstVisit('dm', TOUR, 900, VERSION.dm);
  return () => { host.stop(); wakeLock(false); removeEventListener('keydown', onKey); removeEventListener('online', drawStatus); removeEventListener('offline', drawStatus); document.body.classList.remove('dmmode', 'cockpit'); };
}
