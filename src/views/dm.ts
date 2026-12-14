/**
 * The Dungeon Master's device: hosts the table, runs the story, and sees everything.
 * A cockpit, not a page: the run sheet on one side and one live column on the other. The live column composes
 * itself for the moment (a roll being asked, the fight, the talk, the party, every roll as it lands), so nothing
 * needed during play is behind a tab. What is used now and then (custom rolls, TV controls, notes, the save) is
 * under Tools. On a tablet or phone these are three bottom tabs: Guide, Live, Tools.
 */
import { SKILLS, ABN, heroByName } from '../world/rules.js';
import type { Campaign, DmCampaign, DmGuide } from '../campaigns/types';
import { hpFor } from '../campaigns/scale';
import { Host } from '../sync/host';
import { talkLine } from './talk-lines';
import { reach, newId, mvpView, mvpWords, healthWord, spentNow, publicView, battleView, foesLeft, giveUpCount, outcome, isRevealed, shownFor, earnedGifts, talkCounted, talkSettled, talkOpen, revealKeys, migrateReveals, type Combatant, type GameState, type Member, type RollRequest } from '../sync/state';
import { $, $$, esc, num, armed, editing } from '../lib/dom';
import { fmtCode, store } from '../lib/store';
import { qrSvg, joinUrl } from '../lib/qr';
import { rollsHtml } from './book';
import { wakeLock } from '../lib/wake';
import { rollExpr, rollDice, askDice, askDamage, realDice, type Mode } from '../lib/dice';
import { heroToken, applyArtVars, img, warmArt, warmDmCode } from '../components/art';
import { runTour, firstVisit } from '../components/tour';
import { DM as TOUR, VERSION } from './tours';
import { mountSell, kitLine } from './sell';
import { guideHtml, updateGuide, toggleStep, currentStep, markStep, markBefore, markAct, fightStep } from './guide';
import { hintHtml, hintDone } from '../components/hint';
import { mountBattle } from '../components/battle';
import { canInstall, promptInstall, onInstallChange, canShare, shareLink } from '../lib/install';
import { textSizeControl } from '../lib/textsize';
import '../styles/cockpit.css';

const KEYS: [string, string][] = [
  ['none', 'Plain d20'], ['init', 'Initiative'],
  ...ABN.map((n: string, i: number) => ['save:' + i, n + ' saving throw'] as [string, string]),
  ...ABN.map((n: string, i: number) => ['ability:' + i, n + ' check'] as [string, string]),
  ...SKILLS.map(([n]: [string, number]) => ['skill:' + n, n] as [string, string])
];
type Tab = 'guide' | 'live' | 'tools';
const TABS: [Tab, string, string][] = [
  ['guide', 'Guide', '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/>'],
  ['live', 'Live', '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20c.5-4 3-6 6-6s5.5 2 6 6M12 15c1-1 2.5-1 4-1 3 0 5.5 2 6 6"/>'],
  ['tools', 'Tools', '<path d="M14 6a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3z"/><path d="M14 6l3-3 4 4-3 3"/>']
];
const ROMAN = ['', 'I', 'II', 'III', 'IV', '☀'];

export function dmView(root: HTMLElement, campaign: Campaign, g: DmGuide) {
  // The DM's screen holds everything it can reveal; the phones and the TV get each piece once it is revealed.
  const c: DmCampaign = { ...campaign, ...g.secrets };
  const host = new Host(c.id, c.heroes, s => shownFor(c, s));
  // The talk is named from the guide as the table opens, before anything can be undone. The DM's device keeps the
  // name; the phones and the TV get it only while the talk is on (see publicView).
  const talkName = g.talk ? `Talk to ${g.talk.who.split(' ')[0]}` : '', talkNeed = g.talk?.need;
  // Its tally comes from the guide too, unless something is already counted (that talk keeps the tally it began with).
  const setNeed = talkNeed && !talkCounted(host.state.challenge) && host.state.challenge.need !== talkNeed ? { need: talkNeed } : {};
  if (talkName && host.state.challenge.label !== talkName || 'need' in setNeed) host.dm({ t: 'chal', ...(talkName ? { label: talkName } : {}), ...setNeed });
  const talk = talkName ? { label: talkName } : {};               // and again in each action that starts it (after a reset)
  // A game saved with one switch for the whole tower gets one per floor (on opening, and on loading a save).
  const upgrade = () => { for (const a of migrateReveals(c, host.state)) host.dm(a); };
  upgrade();
  const RK = revealKeys(c);
  let S: GameState = host.state;
  let showGuideTab: (i: number) => void = () => {};
  /** The roll request on the table, or the last one, kept so its result stays in view after everyone has answered. */
  let ask: RollRequest | null = null;
  let guideAct = 0, guideTab = 0;
  const dmName = 'The DM';
  applyArtVars(c);
  document.body.classList.add('dmmode', 'cockpit');

  /* ---------------- the cockpit ---------------- */
  root.innerHTML = `<div class="ck" data-tab="guide" data-side="live">
  <header class="ckbar dmbar">
    <div class="room"><span class="k">Room</span><b class="code"></b><i class="dotl"></i><span class="st"></span><span class="tHere"></span></div>
    <div class="acts mini-acts" role="group" aria-label="Move the party">${[1, 2, 3, 4, 5].map(a => `<button data-a="${a}" aria-pressed="false" aria-label="${a === 5 ? 'Dawn' : 'Act ' + ROMAN[a]}" title="Move the party to ${a === 5 ? 'dawn' : 'Act ' + ROMAN[a]}">${ROMAN[a]}</button>`).join('')}</div>
    <select class="actsel" aria-label="Move the party">${[1, 2, 3, 4, 5].map(a => `<option value="${a}">${a === 5 ? 'Dawn' : 'Act ' + ROMAN[a]}</option>`).join('')}</select>
    <p class="ckwarn" role="status" hidden></p>
    <div class="btns">
      <button class="cksearch" title="Search and do (press /)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/></svg><span>Search</span><kbd>/</kbd></button>
      <button class="ckbattle" title="The battle map: tokens, fog, rulers and spell templates">Battle map</button>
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

  <section class="ckp" id="ckLive" data-p="live" role="tabpanel" aria-labelledby="ckt-live">
    <div class="cbox setup" id="cSetup" hidden></div>
    <div id="liveLast" aria-live="polite"></div>
    <div id="encPending" aria-live="polite"></div>
    <div class="cbox now" id="cAsk" hidden><div id="reqNow"></div></div>
    <div class="cbox" id="cFight"><h3>Fight<small class="encname"></small></h3>
      <div id="encWait"></div>
      <div id="encClock" hidden></div>
      <div id="encBoons" hidden></div>
      <div id="encList"></div>
      <div class="fightbar"><button id="encPrev" title="Back a turn (B)">◀ Back</button><button class="pri" id="encStart">Start now</button><button class="pri" id="encNext" title="Next turn (N)">Next turn ▶</button><button class="pri" id="encWon" hidden>The fight is won: end it</button></div>
      <div class="chips" id="encShow"></div>
      <label class="chk realdice"><input type="checkbox" id="encReal"> I roll real dice: the app asks what I rolled</label>
      <div class="crow wrapr encopts"><button id="encExtra" title="Action Surge, Flurry of Blows, a reaction: one more action this turn">Give an extra action</button><button id="encEnd">End the fight</button><label class="chk"><input type="checkbox" id="encTv"> TV follows the turn</label><label class="chk" title="What a monster says this round goes on the TV under its picture, and on the phones"><input type="checkbox" id="encVoice"> and says what the monsters say</label></div>
      <div id="encBlocks"></div>
      <details class="encadd"><summary>Add to the fight</summary>
        <div class="chips" id="encPresets"></div>
        <div class="crow wrapr"><button id="encHeroes">Add the heroes</button><button id="encInitRoll" title="Ask every hero in the fight to roll initiative on their phone">Roll initiative</button></div>
        <div class="crow wrapr"><input id="encName" placeholder="Monster name" aria-label="Monster name"><input id="encHp" type="number" inputmode="numeric" placeholder="HP" aria-label="Hit points" style="max-width:80px"><input id="encAc" type="number" inputmode="numeric" placeholder="AC" aria-label="Armour class" style="max-width:80px"><input id="encInit" type="number" inputmode="numeric" placeholder="Init +" aria-label="Initiative bonus" style="max-width:90px"><button id="encAdd">Add</button></div>
      </details>
    </div>
    <div class="cbox" id="cChal" hidden><h3>Talk to Morwen</h3>
      <div class="chal"></div>
      <div class="crow wrapr"><button id="chS">+ Success</button><button id="chF">+ Failure</button><button id="chReset">Reset</button><button id="chOn"></button></div>
    </div>
    <div class="cbox" id="cEndNow" hidden></div>
    <div class="cbox" id="cParty"><div class="cbh"><h3>The party</h3>${g.shops?.length ? '<button type="button" data-shop="" aria-haspopup="dialog" title="Sell from a price list: the money comes off the hero\'s sheet">Sell…</button>' : ''}</div><div class="tparty"></div></div>
    <div class="cbox" id="cRolls"><div class="cbh"><h3>Rolls</h3><button type="button" id="askMore" title="Ask for any roll, with any DC">Ask for a roll…</button></div><ul class="rolls" aria-live="polite" tabindex="0" aria-label="Rolls, newest first"></ul></div>
  </section>

  <section class="ckp" id="ckTools" data-p="tools" role="tabpanel" aria-labelledby="ckt-tools">
    <div class="cbox" id="cReq"><h3>Ask for a roll</h3>
      <div class="chips" id="reqPresets"></div>
      <div class="crow wrapr"><input id="reqLabel" placeholder="What for?" aria-label="What the roll is for"><select id="reqKey" aria-label="Which roll">${KEYS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select><label class="dc">DC <input id="reqDc" type="number" inputmode="numeric" value="13" min="0" max="30"></label></div>
      <div class="crow wrapr"><select id="reqTo" aria-label="Who rolls"><option value="all">Everyone</option></select><label class="chk"><input type="checkbox" id="reqShow"> Tell players the DC</label><label class="chk" title="The party passes together if half or more of them do"><input type="checkbox" id="reqGroup"> Group check</label><button class="pri" id="reqGo">Ask</button><button id="reqClear">Stop asking</button></div>
      <p class="hint">Players get a card on their phone with their bonus already worked out. Answers show under Live as they come in, judged against the DC.</p>
    </div>
    <div class="cbox" id="cTv"><h3>Show on the TV</h3>
      <h4>Spotlight</h4><div class="chips" id="spotChips"></div>
      <label class="fld">Read-aloud text<textarea id="narText" rows="3" placeholder="Type, or use the Show on TV buttons in the guide"></textarea></label>
      <div class="crow"><input id="narTitle" placeholder="Heading (optional)" aria-label="Heading"><button class="pri" id="narGo">Show on TV</button><button id="narClear">Hide text</button></div>
      <label class="chk"><input type="checkbox" id="showJoin"> Show the join code on the TV</label>
      <label class="chk"><input type="checkbox" id="showKnown"> Show known characters on the TV: the people the party has met, beside the map</label>
      <label class="chk"><input type="checkbox" id="tvSound"> Sound on the TV: dice, a turn chime and quiet ambience</label>
      <p class="hint">The TV only makes sound after someone has tapped it once. It asks when it needs to.</p>
      <div class="crow"><button id="tvLobby">Back to the lobby</button></div>
    </div>
    <div class="cbox" id="cRev"><h3 tabindex="-1">What players can see</h3>
      <p class="hint">Each thing shows on the phones and the TV from its act. Tap one to show or hide it now; <b>Act default</b> gives it back to the act.</p>
      <div class="crow wrapr"><button type="button" id="revAll">Everything back to the act</button><span class="hint revn"></span></div>
      <div class="revgs"></div>
    </div>
    <div class="cbox" id="cAuto"><h3>Dice that settle themselves</h3>
      <label class="chk"><input type="checkbox" id="encAuto"> Work out hits, saves and healing, and apply them, as they are rolled</label>
      <p class="hint">On: a hit comes off hit points at once, a monster's save is rolled for you, and healing lands. <b>Change</b> (or Undo) hands the last one back to you. Off: each one waits under Live for you to Apply, change or Skip.</p>
    </div>
    <div class="cbox" id="cEnd"><h3>Ending</h3><p class="hint">Pick the ending that matches what happened. It shows on the TV and every phone.</p><div class="chips" id="endChips"></div></div>
    <div class="cbox" id="cQuick"><h3>Quick dice</h3><div class="crow"><input id="qExpr" value="2d6+2" style="width:110px" aria-label="Dice, e.g. 2d6+2"><label class="chk"><input type="checkbox" id="qSecret" checked> Secret</label><button class="pri" id="qGo">Roll</button></div><p id="qOut" class="hint"></p></div>
    <div class="cbox" id="cNotes"><h3><label for="dmNotes">Notes</label></h3><textarea id="dmNotes" rows="4" placeholder="Who said what, things to remember..."></textarea><p class="hint nstat">Saved on this device</p></div>
    <div class="cbox" id="cSess"><h3>This session</h3>
      <p class="hint">The game is saved on this device as you play. Export it to move it to another device or keep a copy.</p>
      <div class="crow wrapr"><button id="sExport">Export save</button><label class="btn">Import save<input type="file" id="sImport" accept="application/json" hidden></label><button id="sRoom">New room code</button><button id="sReset" class="danger">Restart the adventure</button></div>
    </div>
  </section>

  <div id="ckMenu" class="helpmenu" popover>
    <button type="button" data-m="invite">Invite players and the TV</button>
    <button type="button" data-m="install" hidden>Add to Home Screen</button>
    <a href="#/solo/${esc(c.id)}" target="_blank" rel="noopener">Player handbook</a>
    <a href="#/help/dm" target="_blank" rel="noopener">DM manual</a>
    <button type="button" data-m="tour">Show me around</button>
    <button type="button" data-m="keys">Keyboard shortcuts</button>
    <a href="#/" data-m="leave">Leave the table</a>
  </div>
  <dialog class="bmdlg" aria-label="Battle map"><div class="bmhead"><h3>Battle map</h3><button type="button" class="bmclose">Close</button></div><div class="bmhost"></div></dialog>
  <div class="cktoasts" role="region" aria-label="Notifications"><div class="cktoast" popover="manual"><span class="msg"></span><button type="button" class="tundo">Undo</button><button type="button" class="tclose" aria-label="Close">&times;</button></div></div>
  <p class="sronly">Announcements</p><div class="sronly" id="ckSay" aria-live="polite"></div>
</div>`;
  const ck = $('.ck', root), con = ck, bar = $('.ckbar', ck), dmSec = $('#dm', ck);

  /* ---------------- views: two panes on a wide screen, bottom tabs on a narrow one ---------------- */
  const wide = matchMedia('(min-width: 1000px)');
  let tab: Tab = S.begun ? 'guide' : 'live', side: Exclude<Tab, 'guide'> = 'live';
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
  /**
   * Keep whose turn it is in view: a big fight (6 heroes, 4 wolves and their leader) is taller than a phone. Done when
   * the DM opens Live or moves the turn, never when a player's roll or damage opens Live, so it never pulls the page
   * from under the DM. The redraw is synchronous: `bringTurn` is used up by it, or dropped if the turn didn't move.
   */
  let bringTurn = false;
  const showTurn = () => { const li = con.querySelector<HTMLElement>('ol.enc li.now'); if (li?.offsetParent) li.scrollIntoView({ block: 'nearest' }); };
  const moveTurn = (dir: 1 | -1) => { bringTurn = true; host.dm({ t: 'enc-next', dir }); bringTurn = false; };
  /** The DM picks a tab themselves (not `needLive`): Live comes up at whose turn it is. */
  const pickTab = (t: Tab) => { showTab(t); if (t === 'live') showTurn(); };
  tabBtns.forEach((b, i) => {
    b.addEventListener('click', () => pickTab(b.dataset.tab as Tab));
    b.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const vis = tabBtns.filter(x => x.offsetParent), k = (vis.indexOf(b) + (e.key === 'ArrowRight' ? 1 : vis.length - 1)) % vis.length;
      vis[k].focus(); vis[k].click(); void i;
    });
  });
  wide.addEventListener('change', paintTabs);
  paintTabs();
  /** Something under Live wants the DM: leave Tools for it. (The guide is never taken away: it shows results in place.) */
  const needLive = () => { if ((wide.matches ? side : tab) === 'tools') showTab('live'); };
  /** Open Live (on a narrow screen) and bring one of its boxes into view. */
  const toLive = (sel?: string) => { showTab('live'); if (sel) $(sel, ck)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  $('[data-guidenow]', ck).addEventListener('click', () => toStep());

  /* ---------------- top bar ---------------- */
  const setAct = (a: number) => host.dm({ t: 'act', act: a });
  $$<HTMLButtonElement>('.mini-acts button', bar).forEach(b => b.addEventListener('click', () => setAct(+b.dataset.a!)));
  const actSel = $<HTMLSelectElement>('.actsel', bar);
  actSel.addEventListener('change', () => setAct(+actSel.value));
  const clearTv = () => { host.dm({ t: 'narrate-clear' }); host.dm({ t: 'spotlight', s: null }); if (S.ending) host.dm({ t: 'ending', id: null }); };
  $('.tvclear', ck).addEventListener('click', clearTv);
  $('.ckbegin', ck).addEventListener('click', () => { host.dm({ t: 'begin', on: true }); if (!wide.matches) showTab('guide'); });
  $('#askMore', ck).addEventListener('click', () => { showTab('tools'); $('#cReq', ck).scrollIntoView({ block: 'start' }); $<HTMLInputElement>('#reqLabel', ck).focus({ preventScroll: true }); });
  $('.tvnow', ck).addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-goto]'); if (b) pickTab(b.dataset.goto as Tab); });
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
      if (t.dataset.tick) { toggleStep(c, S, t.dataset.tick); updateGuide(el, c, gd, S, askView()); return; }
      if (t.dataset.tab) {
        // The act is done: tick it off, move the party on (the map, the TV and every phone follow), and open the next run sheet.
        const to = +t.dataset.tab, from = +t.closest<HTMLElement>('.panel')!.id.slice(1);
        markAct(c, S, gd, from);
        if (to <= 4) host.dm({ t: 'act', act: to });                  // the ending isn't an act to move to: picking one shows dawn
        showAct(to - 1); updateGuide(el, c, gd, S, askView());
        dmSec.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (t.dataset.rdone !== undefined) { if (S.request) host.dm({ t: 'request-clear' }); else { ask = null; draw(); } return; }
      // Using a step means the ones before it are behind you: "You are here" follows the DM.
      const step = t.closest<HTMLElement>('.stepc')?.dataset.step;
      if (step) markBefore(c, S, step);
      if (t.classList.contains('goact')) { host.dm({ t: 'act', act: +t.dataset.go! }); updateGuide(el, c, gd, S, askView()); return; }
      if (t.classList.contains('ontv')) {
        if (S.narration?.text === t.dataset.text) host.dm({ t: 'narrate-clear' });
        else host.dm({ t: 'narrate', title: t.dataset.title || '', text: t.dataset.text! });
        return;
      }
      if (t.dataset.setup) { setupFight(+t.dataset.setup); return; }
      if (t.dataset.pick) { askPick(t.dataset.pick); return; }
      if (t.dataset.who) { askPreset(+t.dataset.k!, t.dataset.who === 'all' ? 'all' : [t.dataset.who]); t.parentElement!.hidden = true; return; }
      if (t.dataset.req && gd.rolls[+t.dataset.req]?.one && !S.request) { askWho(t, +t.dataset.req); return; }
      quick(t);
      updateGuide(el, c, gd, S, askView());
    });
    updateGuide(el, c, gd, S, askView());
  }
  /**
   * One tap from the guide: the fight's monsters and the heroes go in, the stat block opens and every hero is asked
   * for initiative. The fight starts by itself once they have all rolled (or the DM taps Start now).
   * A fight left over from earlier is cleared away first; if one is still going, the newcomers join it.
   */
  const wantOpen = new Set<string>();
  function setupFight(i: number) {
    const p = g.encounters[i], e = S.encounter;
    if (e.list.length && (e.name === p.name || e.also?.includes(p.name))) { toLive('#cFight'); return; }   // this very fight is open: go to it
    const joining = e.on && foesLeft(e);
    if (e.list.length && !joining) endFight(false);
    p.make(playersN()).forEach(m => wantOpen.add(m.key));
    if (!joining) sceneFor(p.scene);
    addPreset(i, true);
    if (joining) { showToast(`${p.name}: they join the fight that's running.`, false); toLive('#cFight'); return; }
    addHeroes();
    const to = S.encounter.list.filter(x => x.kind === 'hero' && x.ref && S.members[x.ref]).map(x => x.ref!);
    if (to.length) host.dm({ t: 'request', label: 'Initiative', key: 'init', dc: 0, showDC: false, to, fightInit: true, start: true });
    else host.dm({ t: 'enc-start' });
    toLive('#cFight');
  }
  /** Heroes who were asked for initiative, are at the table now, and haven't rolled yet. */
  const initWaiting = () => {
    const rq = S.request; if (!rq?.fightInit) return [] as Member[];
    const got = new Set(S.rolls.filter(r => r.reqId === rq.id).map(r => r.hero));
    return Object.values(S.members).filter(m => m.online && (rq.to === 'all' || rq.to.includes(m.id)) && !got.has(m.hero));
  };
  const startFight = () => { host.dm({ t: 'enc-start' }); if (S.request?.fightInit) host.dm({ t: 'request-clear' }); };
  const flash = (b: HTMLElement, txt: string) => { const o = b.textContent; b.textContent = txt; b.classList.add('done'); setTimeout(() => { b.textContent = o; b.classList.remove('done'); }, 1500); };
  /** The party has earned everything that counts in the talk (Bram's message, the diary, Cinder): those ids, else none. */
  const allEarned = () => { const gs = g.gifts || [], got = earnedGifts(c, S, gs); return gs.length && got.length === gs.length ? got : []; };
  /** Open the talk afresh, named and with its tally from the guide. */
  const openTalk = () => host.dm({ t: 'talk', ...talk, ...(talkNeed ? { need: talkNeed } : {}) });
  /** Ask the table for one of the guide's rolls. Once the talk is settled, nobody rolls for it. */
  const askPreset = (k: number, to: 'all' | string[] = 'all') => { const r = g.rolls[k]; if (r?.tally && !talkOpen(S)) { showToast('The talk is settled: nobody needs to roll for it. Reset it in Live to run it again.', false); return; } if (r) host.dm({ t: 'request', label: r.label, key: r.key, dc: r.dc, showDC: false, to, tally: r.tally, group: r.group && to === 'all', flag: r.flag, bond: r.bond, award: r.award }); };
  /** A step that lets every player choose: all its rolls go to every phone, and each player picks one to make. */
  const askPick = (stepId: string) => {
    const [act, n] = stepId.split('.').map(Number), st = g.acts.find(a => a.act === act)?.steps[n - 1], p = st?.pick; if (!st || !p) return;
    const options = p.asks.flatMap(name => { const r = g.rolls.find(x => x.act === act && x.label === name), row = (st.rolls || []).find(x => x.ask === name); return r ? [{ label: r.label, key: r.key, dc: r.dc, prize: row?.what, award: r.award }] : []; });
    if (options.length > 1) host.dm({ t: 'request', label: p.label, key: options[0].key, dc: 0, showDC: false, to: 'all', options });
  };
  /** "Ask for it" on something one hero does (distract the wolves, sing the Hymn): who is doing it? */
  const askWho = (t: HTMLElement, k: number) => {
    const box = t.parentElement!.querySelector<HTMLElement>('.rwho'), ms = Object.values(S.members).sort((a, b) => a.hero.localeCompare(b.hero));
    if (!box || ms.length < 2) { askPreset(k); return; }                  // nobody to choose between
    if (!box.hidden) { box.hidden = true; return; }
    box.innerHTML = `<span>Who is doing it?</span>${ms.map(m => `<button type="button" data-who="${esc(m.id)}" data-k="${k}">${esc(m.hero)}</button>`).join('')}<button type="button" data-who="all" data-k="${k}" class="ghost">Everyone</button>`;
    box.hidden = false;
  };

  /* ---------------- what players can see: one switch per thing, each following its act until the DM sets it ---------------- */
  const floorName = (n: number) => `Floor ${n}: ${c.floors.find(f => f.n === n)?.t ?? ''}`;
  const revName = (k: string) => {
    const [kind, id] = k.split(':');
    return kind === 'face' ? c.faces.find(f => f.id === id)?.name : kind === 'item' ? c.items.find(i => i.id === id)?.name
      : kind === 'handout' ? c.handouts.find(h => h.id === id)?.name : kind === 'floor' ? floorName(+id)
      : kind === 'scene' ? c.scenes?.find(x => x.id === id)?.n : c.labels.find(l => l.id === id)?.t;
  };
  /** How Undo names a switch: "floor 4", "the Hollow Fen", "Pip". */
  const undoName = (k: string) => k.startsWith('floor:') ? `floor ${k.slice(6)}` : (revName(k) ?? k).replace(/^The /, 'the ');
  const revId = (k: string) => 'rv-' + k.replace(/[^\w-]/g, '-');
  /** When the act shows it by itself ("from Act II"), so the DM knows what Act default will do. */
  const fromAct = (k: string) => {
    const a = [1, 2, 3, 4, 5].find(n => c.defaultReveal(k, n));
    return !a ? 'you show it when they find it' : `follows the act: ${a === 1 ? 'from the start' : `from ${c.acts[a]?.short ?? 'Act ' + ROMAN[a]}`}`;
  };
  function revPanel() {
    const row = (k: string) => `<li class="revr" data-revrow="${esc(k)}"><button type="button" class="revsw" data-rev="${esc(k)}" aria-pressed="false" aria-describedby="${revId(k)}"><i aria-hidden="true"></i><span>${esc(revName(k))}</span></button><span class="revst" id="${revId(k)}"></span><button type="button" class="revreset" data-revreset="${esc(k)}" aria-label="Act default for ${esc(revName(k))}" hidden>Act default</button></li>`;
    const group = (title: string, keys: string[], extra = '') => keys.length ? `<section class="revg" aria-label="${esc(title)}"><h4>${esc(title)}</h4>${extra}<ul class="revl">${keys.map(row).join('')}</ul></section>` : '';
    // The whole tower is a shortcut that sets every floor: each floor's own switch is the only thing stored.
    const tower = `<div class="crow wrapr revtower" role="group" aria-label="Every floor of the tower at once"><button type="button" data-revfloors="1">Show every floor</button><button type="button" data-revfloors="0">Hide every floor</button><button type="button" data-revfloors="">Every floor back to the act</button></div>`;
    return group('Faces', RK.faces) + group('Items', RK.items) + group('Handouts', RK.handouts)
      + group('The tower, floor by floor', [...RK.floors].sort((a, b) => +a.split(':')[1] - +b.split(':')[1]), tower) + group('Places on the map', RK.labels)
      // Hidden, a scene is a bare grid on the TV and the phones; this screen keeps its picture.
      + group('Scenes', RK.scenes);
  }
  $('#cRev .revgs', con).innerHTML = revPanel();
  function drawRev() {
    const box = $('#cRev', con), set = Object.keys(S.reveals).length;
    for (const row of $$<HTMLElement>('[data-revrow]', box)) {
      const k = row.dataset.revrow!, on = isRevealed(c, S, k), mine = typeof S.reveals[k] === 'boolean', act = c.defaultReveal(k, S.act);
      row.classList.toggle('on', on); row.classList.toggle('mine', mine);
      $('.revsw', row).setAttribute('aria-pressed', String(on));
      // In words, not only the dot's colour: shown or hidden, and whether that is the act's doing or the DM's.
      const st = `<b>${on ? 'Shown' : 'Hidden'}</b><span class="sronly">,</span> <small>${mine ? (on === act ? 'set by you, same as the act' : `set by you; the act would ${act ? 'show' : 'hide'} it`) : fromAct(k)}</small>`;
      const el = $('.revst', row); if (el.innerHTML !== st) el.innerHTML = st;
      const rs = $<HTMLButtonElement>('.revreset', row);
      if (!mine && rs === document.activeElement) $<HTMLButtonElement>('.revsw', row).focus();      // it is about to go: keep the DM's place
      rs.hidden = !mine;
    }
    const all = $<HTMLButtonElement>('#revAll', box);
    if (!set && all === document.activeElement) $('h3', box).focus();                         // it is about to be disabled
    all.disabled = !set;
    $('.revn', box).textContent = set ? `${set} set by you` : 'Everything follows the act';
  }
  function revClick(t: HTMLElement) {
    if (t.dataset.rev) { const k = t.dataset.rev, on = !isRevealed(c, S, k); host.dm({ t: 'reveal', key: k, on, label: `${on ? 'Showed' : 'Hid'} ${undoName(k)}` }); }
    else if (t.dataset.revreset) host.dm({ t: 'reveal', key: t.dataset.revreset, on: null, label: `Act default for ${undoName(t.dataset.revreset)}` });
    else if (t.dataset.revfloors !== undefined) { const on = t.dataset.revfloors === '' ? null : t.dataset.revfloors === '1'; host.dm({ t: 'reveal', key: RK.floors, on, label: on === null ? 'Put every floor back to the act' : `${on ? 'Showed' : 'Hid'} every floor` }); }
    else if (t.id === 'revAll' && armed(t, 'Everything back to the act', 'Tap again: everything back to the act')) host.dm({ t: 'reveal', key: Object.keys(S.reveals), on: null, label: 'Put every switch back to the act' });
  }
  /** "Show the tower": every floor, unless the DM has already chosen which floors the party knows. */
  const showTower = () => { if (!RK.floors.some(k => isRevealed(c, S, k))) host.dm({ t: 'reveal', key: RK.floors, on: true, label: 'Showed every floor' }); };
  /** Show one face, item or handout (the buttons that also put it on the TV). */
  const revealOn = (k: string) => host.dm({ t: 'reveal', key: k, on: true, label: `Showed ${undoName(k)}` });

  /** Shared handler for chip buttons in the guide and in Live and Tools. */
  function quick(t: HTMLElement) {
    if (t.dataset.spot) { const [kind, id] = t.dataset.spot.split(':'); if (kind === 'face') revealOn('face:' + id); if (kind === 'tower') showTower(); host.dm({ t: 'spotlight', s: { kind: kind as any, id } }); flash(t, 'On the TV'); }
    // A floor the heroes have climbed to: it joins the floors already shown, and the tower goes on the TV.
    else if (t.dataset.floor) { const k = 'floor:' + t.dataset.floor; if (!isRevealed(c, S, k)) revealOn(k); host.dm({ t: 'spotlight', s: { kind: 'tower', id: 'tower' } }); flash(t, 'On the TV'); }
    else if (t.dataset.give) { revealOn('item:' + t.dataset.give); host.dm({ t: 'spotlight', s: { kind: 'item', id: t.dataset.give } }); flash(t, 'Given'); }
    else if (t.dataset.handout) { revealOn('handout:' + t.dataset.handout); host.dm({ t: 'spotlight', s: { kind: 'handout', id: t.dataset.handout } }); flash(t, 'On the TV'); }
    else if (t.dataset.end !== undefined) { host.dm({ t: 'ending', id: t.dataset.end || null }); if (t.dataset.end) flash(t, 'On the TV'); }
    else if (t.dataset.chal) { openTalk(); flash(t, 'Started'); }
    else if (t.dataset.bond) host.dm({ t: 'bond', id: t.dataset.bond, on: !(S.bonds || []).includes(t.dataset.bond) });
    else if (t.dataset.req) { const to = t.closest('#reqPresets') ? ($('#reqTo', con) as HTMLSelectElement).value : 'all'; askPreset(+t.dataset.req, to === 'all' ? 'all' : [to]); needLive(); }
    else if (t.dataset.enc) { addPreset(+t.dataset.enc, !S.encounter.list.length); flash(t, 'Added'); }
    else if (t.dataset.spotoff !== undefined) host.dm({ t: 'spotlight', s: null });
    else if (t.dataset.shop !== undefined) sell?.open(t.dataset.shop);
    else if (t.dataset.monshow) { const k = t.dataset.monshow; host.dm({ t: 'spotlight', s: { kind: 'monster', id: k, name: g.monsters[k]?.name || k, src: portraitOf(k)?.src } }); flash(t, 'On the TV'); }
  }
  con.addEventListener('click', e => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return;
    if (t.closest('#spotChips, #reqPresets, #encPresets, #encShow, #endChips, #cParty .cbh')) quick(t);
    else if (t.closest('#cRev')) revClick(t);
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
  $('#showKnown', con).addEventListener('change', e => host.dm({ t: 'show-known', on: (e.target as HTMLInputElement).checked }));
  $('#tvSound', con).addEventListener('change', e => host.dm({ t: 'tv-sound', on: (e.target as HTMLInputElement).checked }));
  $('#tvLobby', con).addEventListener('click', () => host.dm({ t: 'begin', on: false }));

  /* ---------------- roll requests ---------------- */
  $('#reqGo', con).addEventListener('click', () => {
    const key = ($('#reqKey', con) as HTMLSelectElement).value;
    const label = ($('#reqLabel', con) as HTMLInputElement).value.trim() || KEYS.find(k => k[0] === key)![1];
    const to = ($('#reqTo', con) as HTMLSelectElement).value;
    host.dm({ t: 'request', label, key, dc: num(($('#reqDc', con) as HTMLInputElement).value, 0), showDC: ($('#reqShow', con) as HTMLInputElement).checked, to: to === 'all' ? 'all' : [to], group: to === 'all' && ($('#reqGroup', con) as HTMLInputElement).checked });
    needLive();
  });
  $('#reqClear', con).addEventListener('click', () => host.dm({ t: 'request-clear' }));

  /* ---------------- fight ---------------- */
  const playersN = () => Math.max(1, Object.keys(S.members).length);
  const lastInit = (hero: string) => S.rolls.find(r => r.hero === hero && /initiative/i.test(r.label) && Date.now() - r.at < 15 * 60000)?.total;
  /** DM-only art: the token for a monster key, and its portrait for the stat block (another monster's, if it borrows them). */
  const looksOf = (key: string) => g.art[`monster.${key}.portrait`] || g.art[`monster.${key}.token`] ? key : g.monsters[key]?.looks || key;
  const tokenOf = (key: string) => g.art[`monster.${looksOf(key)}.token`]?.src;
  const portraitOf = (key: string) => g.art[`monster.${looksOf(key)}.portrait`];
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
    const btns = list.map(({ a, j }) => { const spent = !!x.used?.includes(a.name); return `<button data-atk="${j}" class="${spent ? 'spent' : ''}" aria-pressed="${pick?.cid === x.id && pick.ai === j}"${a.note ? ` title="${esc(a.note)}"` : ''}>${esc(a.name)} <small>${spent ? `recharging: needs ${a.recharge}+ on a d6` : `${a.save ? `DC ${a.save.dc} ${ABN[a.save.ab].slice(0, 3)}` : `+${a.hit ?? 0}`} · ${esc(a.dice)}${a.recharge ? ' · recharges' : ''}`}</small></button>`; }).join('');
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
        pk = `<div class="pick">${hindered && x.kind === 'monster' ? '<p class="hint dark"><b>A friend is in its face.</b> This attack is rolled with Disadvantage.</p>' : ''}<span>Roll against:</span>${foes.map(t => `<button class="pri" data-tgt="${t.id}">${esc(t.name)} <small>AC ${acOf(t)}</small></button>`).join('') || '<em>No one to attack.</em>'}<span class="amd">${MODES.map(([m, l]) => `<button data-mode="${m}" aria-pressed="${pickMode === m}">${l}</button>`).join('')}</span>${a.note ? `<p class="hint">${esc(a.note)}</p>` : ''}</div>`;
      }
    }
    // The story moment that changes it (the Hymn), who it goes for now, an ally's once-only help, and what the last recharge roll said.
    const rc = x.react, ally = x.kind === 'ally', fx = (k: string) => (S.used || []).includes(`boon:${k}:${x.id}`);
    const more = (rc ? (x.lit ? `<p class="hint lit"><b>${esc(rc.label)}.</b> ${esc(rc.done)}</p>` : `<button type="button" class="react" data-lit="${esc(rc.flag)}" title="${esc(rc.done)}">${esc(rc.label)}</button>`) : '')
      + (x.note ? `<p class="hint mtip dark"><b>${esc(x.note)}.</b></p>` : '')
      + (ally && md.mercy ? `<button type="button" class="react" data-mercy aria-expanded="${mercyFor === x.id}"${fx('mercy') ? ' disabled' : ''} title="${esc(md.mercy.hint)}">${fx('mercy') ? '✓ ' : ''}${esc(md.mercy.name)} <small>${esc(md.mercy.dice)}, heroes within ${md.mercy.range} ft</small></button>` : '')
      + (ally && md.mercy && mercyFor === x.id && !fx('mercy') ? mercyPick(x, md.mercy.range) : '')
      + (ally && md.blow ? `<button type="button" class="react" data-blow${fx('blow') ? ' disabled' : ''} title="${esc(md.blow.hint)}">${fx('blow') ? '✓ ' : ''}${esc(md.blow.label)}</button>` : '')
      + (x.rechNote ? `<p class="hint mtip rech">${esc(x.rechNote)}</p>` : '');
    return `<div class="atkrow">${btns}${pk}${more}${md.tip && !pk ? `<p class="hint mtip">${esc(md.tip)}</p>` : ''}</div>`;
  };
  /** The ally whose Lantern's Mercy is being aimed: the DM ticks who it reaches. */
  let mercyFor = '';
  /**
   * Who Lantern's Mercy reaches: with the battle map on and both in place, the heroes within its range; anyone the map
   * can't place is the DM's call (ticked, to untick). One tap then heals them all, and one Undo takes it all back.
   */
  const mercyPick = (x: Combatant, range: number) => {
    const far = reach(S, x.id), heroes = S.encounter.list.filter(t => t.kind === 'hero' && t.ref && S.members[t.ref]);
    const rows = heroes.map(t => { const ft = far[t.id] ?? null;
      return `<label class="chk"><input type="checkbox" data-mercyt="${esc(t.ref!)}"${ft === null || ft <= range ? ' checked' : ''}> ${esc(t.name)} <small>${ft === null ? 'not on the map: your call' : `${ft} ft${ft > range ? ', too far' : ''}`}</small></label>`; }).join('');
    return `<div class="pick mercy"><span>Who does it reach? Every hero she can see within ${range} ft.</span>${rows || '<em>No heroes in the fight.</em>'}${rows ? '<button class="pri" data-mercygo>Cast it</button>' : ''}</div>`;
  };
  /** A switch for each weak spot the party can find (the armour's rusty joints): on, its AC drops; off, it goes back. */
  const flawHtml = (list: Combatant[]) => list.filter(x => x.kind === 'monster' && x.hp > 0 && monsterOf(x)?.flaw).map(x => {
    const md = monsterOf(x)!, f = md.flaw!, on = x.ac === f.ac, who = list.filter(y => y.ref === x.ref).length > 1 ? `${x.name}: ` : '';
    return `<p class="hint encflaw" data-cid="${x.id}"><button type="button" data-flaw aria-pressed="${on}">${esc(who + f.label)}</button><span>${on ? `Its AC is ${f.ac}. Tap again to put it back to ${md.ac}.` : `Tap when the party spots them: its AC drops from ${md.ac} to ${f.ac}.`} Players never see the number.</span></p>`;
  }).join('');
  /** Monsters whose attacks the DM has opened out of turn (a reaction, an opportunity attack). */
  const openRows = new Set<string>();

  /* ---- voices: what a monster says this round, and what Morwen says as the talk turns ---- */
  const voicesOn = () => store.get('tvVoices', true);
  /** The last line this screen put on the TV by itself (so it can take it down again, and never touches the DM's own text). */
  let voiced = '';
  const speak = (who: string, text: string) => { voiced = text; host.dm({ t: 'narrate', title: who, text }); };
  const hush = () => { if (voiced && S.narration?.text === voiced) host.dm({ t: 'narrate-clear' }); voiced = ''; };
  /** Free to speak: nothing of the DM's own is on the TV's read-aloud band. */
  const quiet = () => !S.narration || S.narration.text === voiced || S.encounter.list.some(c => c.lit && c.react?.read?.text === S.narration!.text);   // the Hymn's own read-aloud gives way to the answer to it
  /** A failed talk: Quick (one fight) or Full (two fights), picked by how the evening is running. */
  const failChoice = () => {
    const at = (name: string) => g.encounters.findIndex(x => x.name === name);
    return `<div class="crow wrapr talkfail"><span class="hint">Pick by the clock: Quick if you are running late.</span><button type="button" class="pri" data-fightq="${at('The Pale Whisper (Morwen fought, quick)')}">Quick: one fight <small>about 40 min</small></button><button type="button" data-fightq="${at('Morwen fights (full)')}">Full: two fights <small>about 60 min</small></button></div>`;
  };
  /** The guide's reminder for the fight that is on ("Heroes get a free first turn"). */
  const fightNote = (name?: string) => { const n = name && g.encounters.find(x => x.name === name)?.note; return n ? `<p class="hint encnote">${esc(n)}</p>` : ''; };
  /** No Hymn after a couple of rounds: a hint to voice (an ally's, if that ally fights beside them; else the flame's). */
  const clockHint = (e: GameState['encounter']) => {
    const k = e.clock; if (!k || k.lit || !k.hint || !e.on || e.round <= (k.hintAfter || 2)) return '';
    const al = k.ally && e.list.some(x => x.kind === 'ally' && x.ref === 'mon:' + k.ally!.key && x.hp > 0), h = al ? k.ally! : k.hint;
    return saysHtml(`Hint: ${h.who}`, h.text, 'hint');
  };
  const tauntFor = (x: Combatant) => {
    const md = monsterOf(x), list = x.kind === 'ally' ? md?.tauntsAlly : md?.taunts;
    if (x.kind === 'hero' || x.hp <= 0) return '';
    if (x.lit && x.react?.says && !litSaid.has(x.id)) return x.react.says;   // its first turn after the story moment (the Hymn)
    return list?.length ? list[(Math.max(1, S.encounter.round) - 1) % list.length] : '';
  };
  /** Monsters that have had the turn in which they answer the story moment. */
  const litSaid = new Set<string>();
  const saysHtml = (label: string, text: string, key: string, cls = '') => `<div class="says ${cls}"><div><span class="k2">${esc(label)}</span><q>${esc(text)}</q></div><button type="button" data-say="${key}" class="${S.narration?.text === text ? 'on' : ''}" data-text="${esc(text)}">${S.narration?.text === text ? 'On the TV · hide' : 'Show on TV'}</button></div>`;
  /** A "Show on TV" button beside a line somebody says: puts it on the read-aloud band, or takes it down. */
  const sayButton = (b: HTMLElement, who: string) => { const text = b.dataset.text!; if (S.narration?.text === text) host.dm({ t: 'narrate-clear' }); else speak(who, text); };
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
      : `<li data-pid="${p.id}"${p.heal ? ' class="healp"' : ''}><span><b>${esc(p.targetName)}</b> ${p.heal ? 'heals' : 'takes'} <input type="number" inputmode="numeric" min="0" data-pamt value="${p.amount}" aria-label="${p.heal ? 'Healing for' : 'Damage to'} ${esc(p.targetName)}"> from ${esc(p.label)}</span><button class="pri" data-papply>Apply</button><button data-pskip>Skip</button></li>`).join('')}</ul>${dmg.length > 1 ? '<button data-papplyall>Apply all</button>' : ''}</div>` : '';
    // What was last applied by itself, with a way to take it back and change it.
    const u = host.undoable;
    $('#liveLast', con).innerHTML = u?.auto ? `<p class="lastauto"><span><b>Done for you</b>${esc(u.label)}</span><button type="button" data-change title="Take it back and set the number yourself (Z)">Change</button></p>` : '';
  };
  const encPic = (x: Combatant) => {
    const t = x.kind === 'hero' ? heroToken(c, x.name) : null;
    return t ? img({ a: t, cls: 'ftok', alt: '' }) : x.art ? `<img class="ftok" src="${esc(x.art)}" alt="" width="256" height="256" decoding="async">` : '';
  };

  /** A monster's six saving-throw bonuses, from its ability scores. */
  const savesOf = (key: string) => g.monsters[key]?.ab?.map(a => Math.floor((a - 10) / 2));
  /** The one who can be talked round mid-fight (Morwen): the phones offer it on each hero's turn while she is hostile. */
  const talkRoundFor = (key: string) => { const r = g.talk?.round; return r && r.monster === key ? { talk: { label: r.label, key: r.key, dc: r.dc, ...(r.beat ? { beat: r.beat } : {}) } } : {}; };
  /** Put a preset's monsters into the fight. `named`: this is the fight (its name and picture go with it). */
  function addPreset(i: number, named = false) {
    const p = g.encounters[i]; const n = playersN();
    const list: Combatant[] = [], packs: Record<string, number> = {};
    const made = p.make(n);
    for (const { key, count, lead, hide, ally } of made) {
      const m = g.monsters[key];
      const hp = hpFor(m, n);
      const roll = () => rollDice(20, 'n', m.init).total;
      const mods = Object.fromEntries([...(m.immune || []).map(t => [t, 0]), ...(m.resist || []).map(t => [t, 0.5]), ...(m.weak || []).map(t => [t, 2])]);
      const rech = Object.fromEntries((m.attacks || []).filter(a => a.recharge).map(a => [a.name, a.recharge!]));
      // Talked round mid-fight, it fights on as the monster it becomes, with that one's hit points and AC (Morwen's 33 and 13).
      const into = m.react?.becomes ? g.monsters[m.react.becomes] : undefined;
      const react = m.react && into ? { ...m.react, ally: { hp: hpFor(into, n), ac: into.ac } } : m.react;
      const base = { hp, max: hp, ac: m.ac, ref: 'mon:' + key, art: tokenOf(key), sv: savesOf(key), ...(Object.keys(mods).length ? { mods } : {}), ...(react ? { react } : {}), ...(Object.keys(rech).length ? { rech } : {}), ...talkRoundFor(key) };
      // Don't reuse a name that's already in the fight ("Wolf 1" from earlier): number on from there.
      const taken = (name: string) => S.encounter.list.some(x => x.name === name) || list.some(x => x.name === name);
      // A second wave of the same monster (the goblins' reinforcements) numbers on from the first: "Goblin 3", not "Goblin".
      const alone = made.filter(o => o.key === key).length === 1;
      const nameFor = (k: number) => { if (count === 1 && alone && !taken(m.name)) return m.name; let q = k + 1; while (taken(`${m.name} ${q}`)) q++; return `${m.name} ${q}`; };
      const pack = m.looks || key;
      if (pack === 'wolf' || pack === 'goblin') {
        const init = packs[pack] ??= roll(); // a pack acts together, its leader with it
        for (let k = 0; k < count; k++) list.push({ id: newId(), name: nameFor(k), kind: 'monster', init, ...base, ...(lead ? { lead: true } : {}), ...(hide ? { hidden: true } : {}) });
      } else for (let k = 0; k < count; k++) list.push({ id: newId(), name: nameFor(k), kind: ally || (key === 'morwen' && S.challenge.s >= S.challenge.need) ? 'ally' : 'monster', init: roll(), ...base, ...(hide ? { hidden: true } : {}) });
    }
    host.dm({ t: 'enc-add', list, ...(named ? { name: p.name, art: portraitOf(made[0]?.key)?.src, giveUp: p.surrender, clock: p.clock } : {}) });
  }
  const addHeroes = () => {
    const have = new Set(S.encounter.list.map(x => x.ref));
    host.dm({ t: 'enc-add', list: Object.values(S.members).filter(m => !have.has(m.id)).map(m => ({ id: 'h-' + m.id, name: m.hero, kind: 'hero' as const, init: lastInit(m.hero) ?? 0, hp: m.hp, max: m.max, ac: m.ac, ref: m.id })) });
  };
  $('#encHeroes', con).addEventListener('click', addHeroes);
  $('#encAdd', con).addEventListener('click', () => {
    const name = ($('#encName', con) as HTMLInputElement).value.trim() || 'Monster';
    const hp = num(($('#encHp', con) as HTMLInputElement).value, 10), ac = num(($('#encAc', con) as HTMLInputElement).value, 12);
    const init = 1 + Math.floor(Math.random() * 20) + num(($('#encInit', con) as HTMLInputElement).value, 0);
    host.dm({ t: 'enc-add', list: [{ id: newId(), name, kind: 'monster', init, hp, max: hp, ac }] });
  });
  realDice.bind($<HTMLInputElement>('#encReal', con));
  $('#encStart', con).addEventListener('click', startFight);
  $('#encNext', con).addEventListener('click', () => { hintDone('fight'); moveTurn(1); });
  $('#encPrev', con).addEventListener('click', () => moveTurn(-1));
  $('#encEnd', con).addEventListener('click', e => { if (armed(e.currentTarget as HTMLElement, 'End the fight', 'Tap again to end')) endFight(); });
  $('#encWon', con).addEventListener('click', () => endFight());
  /** Cinder is in a monster's eyes: its next attack is rolled with Disadvantage. */
  let hindered = false;
  $('#encBoons', con).addEventListener('click', e => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-boon]'), b = btn && (g.boons || []).find(x => x.id === btn.dataset.boon); if (!b || btn!.disabled) return;
    const down = Object.values(S.members).find(m => m.hp <= 0);
    host.dm({ t: 'boon', id: b.id, title: b.title, text: down && b.effect === 'revive' ? b.text.replace('a fallen hero', down.hero) : b.text, effect: b.effect, target: down?.id });
    if (b.effect === 'hinder') { hindered = true; drawConsole(); }
  });
  $('#encClock', con).addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-clock]'); if (b) host.dm({ t: 'clock', delta: +b.dataset.clock! });
    const say = (e.target as HTMLElement).closest<HTMLElement>('[data-say]'); if (say) sayButton(say, say.closest('.says')?.querySelector('.k2')?.textContent?.replace(/^Hint: /, '') || '');
  });
  /** End the fight. `done` (the usual way): its step in the guide is ticked off, since the fight is behind the party. */
  function endFight(done = true) {
    if (done) for (const name of [S.encounter.name, ...(S.encounter.also || [])]) { const step = name ? fightStep(g, name) : ''; if (step) markStep(c, S, step); }
    openRows.clear();
    host.dm({ t: 'enc-end' }); if (S.request?.fightInit) host.dm({ t: 'request-clear' });
  }
  const encList = $('#encList', con);
  encList.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    const id = b.closest<HTMLElement>('[data-cid]')!.dataset.cid!;
    if (b.dataset.pad !== undefined) { openPad({ kind: 'enc', id }); return; }
    if (b.dataset.say) { sayButton(b, S.encounter.list.find(c => c.id === id)?.name || ''); return; }
    if (b.dataset.open !== undefined) { openRows.has(id) ? openRows.delete(id) : openRows.add(id); if (pick?.cid === id) pick = null; drawConsole(); return; }
    if (b.dataset.lit) { host.dm({ t: 'enc-lit', flag: b.dataset.lit }); return; }
    const me = S.encounter.list.find(c => c.id === id), mdef = me && monsterOf(me);
    // Morwen's Lantern's Mercy: once a fight, the heroes it reaches heal, and anyone down gets up. One action, one Undo.
    if (b.dataset.mercy !== undefined && mdef?.mercy) { mercyFor = mercyFor === id ? '' : id; drawConsole(); return; }
    if (b.dataset.mercygo !== undefined && me && mdef?.mercy) {
      const to = $$<HTMLInputElement>('[data-mercyt]', encList).filter(i => i.checked).map(i => i.dataset.mercyt!);
      if (!to.length) return;
      const { dice, plus } = splitDice(mdef.mercy.dice), d = await askDamage([dice], plus, `${me.name}: ${mdef.mercy.name}`); if (!d) return;
      host.dm({ t: 'mercy', id, title: mdef.mercy.name, text: `"${mdef.mercy.says}" ${to.length === 1 ? S.members[to[0]]?.hero || 'A hero' : `${to.length} heroes`} near ${me.name} heal ${d.normal}.`, amount: d.normal, to });
      mercyFor = ''; return;
    }
    if (b.dataset.blow !== undefined && me && mdef?.blow) { host.dm({ t: 'boon', id: `blow:${id}`, title: mdef.blow.title, text: mdef.blow.text, effect: 'hinder' }); showToast(mdef.blow.hint, false); return; }
    if (b.dataset.flaw !== undefined) {
      const x = S.encounter.list.find(c => c.id === id), md = x && monsterOf(x);
      if (x && md?.flaw) host.dm({ t: 'enc-ac', id, ac: x.ac === md.flaw.ac ? md.ac : md.flaw.ac });
      return;
    }
    if (b.dataset.atk !== undefined) {
      const j = +b.dataset.atk; pick = pick?.cid === id && pick.ai === j ? null : { cid: id, ai: j };
      drawConsole(); return;
    }
    if (b.dataset.mode) { pickMode = b.dataset.mode as Mode; drawConsole(); return; }
    const x = S.encounter.list.find(c => c.id === id), a = x && pick ? monsterOf(x)?.attacks?.[pick.ai] : undefined;
    if (b.dataset.tgt && x && a) {
      const mode: Mode = hindered && x.kind === 'monster' ? 'd' : pickMode;   // a friend in its face spoils one attack
      if (hindered && x.kind === 'monster') hindered = false;
      // With real dice, damage is only asked for when the attack can hit (a natural 1 or a total under the AC misses).
      const r = await askDice(20, mode, a.hit ?? 0, 1, `${x.name}: ${a.name} to hit`); if (!r) return;
      const { dice, plus } = splitDice(a.dice), t = S.encounter.list.find(c => c.id === b.dataset.tgt);
      const miss = realDice.on && r.kept !== 20 && (r.kept === 1 || (!!t && r.total < (acOf(t) ?? 0)));
      const d = miss ? { normal: 0, crit: 0 } : await askDamage([dice], plus, `${x.name}: ${a.name} damage${r.kept === 20 ? ' (a natural 20: the app doubles the dice)' : ''}`); if (!d) return;
      host.dm({ t: 'attack', attacker: id, target: b.dataset.tgt, name: a.name, total: r.total, nat: r.kept, how: r.how, dmg: d.normal, crit: d.crit, type: a.type });
      pickMode = 'n'; return;
    }
    if (b.dataset.healt && x && a?.heal) {
      const { dice, plus } = splitDice(a.dice), d = await askDamage([dice], plus, `${x.name}: ${a.name}`); if (!d) return;
      host.dm({ t: 'dm-heal', healer: id, target: b.dataset.healt, name: a.name, amount: d.normal, how: d.how });
      pick = null; drawConsole(); return;
    }
    if (b.dataset.savego !== undefined && x && a?.save) {
      const to = $$<HTMLInputElement>('[data-savet]', encList).filter(i => i.checked).map(i => i.dataset.savet!);
      if (!to.length) return;
      const { dice, plus } = splitDice(a.dice), dmg = await askDamage([dice], plus, `${x.name}: ${a.name} damage (each who fails takes it)`); if (!dmg) return;
      host.dm({ t: 'request', label: `${a.name} (${x.name}): ${ABN[a.save.ab]} save`, key: 'save:' + a.save.ab, dc: a.save.dc, showDC: true, to, effect: { dmg: dmg.normal, half: a.save.half, type: a.type, source: `${a.name} from ${x.name}`, ...(a.fail ? { fail: a.fail } : {}) } });
      if (a.recharge) host.dm({ t: 'enc-used', id, name: a.name });
      pick = null; drawConsole(); return;
    }
  });
  encList.addEventListener('change', e => {
    const i = e.target as HTMLInputElement; if (!i.dataset.init) return;
    host.dm({ t: 'enc-init', id: i.closest<HTMLElement>('[data-cid]')!.dataset.cid!, init: num(i.value, 0) });
  });

  $('#encInitRoll', con).addEventListener('click', e => {
    const to = S.encounter.list.filter(x => x.kind === 'hero' && x.ref && S.members[x.ref]).map(x => x.ref!);
    if (!to.length) { flash(e.currentTarget as HTMLElement, 'Add the heroes first'); return; }
    host.dm({ t: 'request', label: 'Initiative', key: 'init', dc: 0, showDC: false, to, fightInit: true, start: !S.encounter.on });
    flash(e.currentTarget as HTMLElement, 'Asked');
  });
  $('#encExtra', con).addEventListener('click', e => { if (!S.encounter.on) return; host.dm({ t: 'enc-extra' }); flash(e.currentTarget as HTMLElement, 'Given'); });
  const tvFollow = $<HTMLInputElement>('#encTv', con);
  tvFollow.checked = store.get('tvFollow', true);
  tvFollow.addEventListener('change', () => { store.set('tvFollow', tvFollow.checked); lastTurn = null; draw(); });
  const tvVoice = $<HTMLInputElement>('#encVoice', con);
  tvVoice.checked = voicesOn();
  tvVoice.addEventListener('change', () => { store.set('tvVoices', tvVoice.checked); if (!tvVoice.checked) hush(); });
  $('#encAuto', con).addEventListener('change', e => host.dm({ t: 'auto', on: (e.target as HTMLInputElement).checked }));
  $('#liveLast', con).addEventListener('click', e => { if ((e.target as HTMLElement).closest('[data-change]')) doUndo(true); });
  const pendEl = $('#encPending', con);
  pendEl.addEventListener('click', async e => {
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
    if (b.dataset.psave !== undefined && p.save) { const r = await askDice(20, 'n', saveMod(p.target, p.save.ab), 1, `${p.targetName || 'The target'}: ${ABN[p.save.ab]} save`); if (r) host.dm({ t: 'pending-save', id, total: r.total, how: r.how }); }
  });
  pendEl.addEventListener('keydown', e => { const i = e.target as HTMLInputElement; if (e.key === 'Enter' && i.dataset.pamt !== undefined) i.closest('li')?.querySelector<HTMLButtonElement>('[data-papply]')?.click(); });

  /* ---------------- challenge ---------------- */
  $('#chOn', con).addEventListener('click', () => { if (!S.challenge.on && !talkCounted(S.challenge)) openTalk(); else host.dm({ t: 'chal', on: !S.challenge.on, ...talk }); });
  // Once it is settled either way, neither side can be added to (Undo and Reset still can).
  $('#chS', con).addEventListener('click', () => { if (talkOpen(S)) host.dm({ t: 'chal', on: true, s: S.challenge.s + 1, ...talk }); });
  $('#chF', con).addEventListener('click', () => { if (talkOpen(S)) host.dm({ t: 'chal', on: true, f: S.challenge.f + 1, ...talk }); });
  $('#chReset', con).addEventListener('click', () => host.dm({ t: 'chal', s: 0, f: 0 }));
  $('#cChal', con).addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-say]'); if (b && g.talk) sayButton(b, b.dataset.say === 'aside' ? g.talk.aside?.who || '' : g.talk.who);
    const gift = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-gift]'); if (gift && !gift.disabled) host.dm({ t: 'gift', id: gift.dataset.gift! });
    const all = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-giftall]'); if (all && !all.disabled) host.dm({ t: 'gift-all', ids: allEarned() });
    const q = (e.target as HTMLElement).closest<HTMLElement>('[data-fightq]'); if (q && +q.dataset.fightq! >= 0) setupFight(+q.dataset.fightq!);
  });

  /* ---------------- quick dice ---------------- */
  $('#qGo', con).addEventListener('click', () => {
    const r = rollExpr(($('#qExpr', con) as HTMLInputElement).value, 'n', 40);
    if (!r) { $('#qOut', con).textContent = 'Try something like 2d6+2 or d20: up to 40 dice, d2 to d100, a bonus up to 99.'; return; }
    const secret = ($('#qSecret', con) as HTMLInputElement).checked;
    $('#qOut', con).textContent = `${r.total} (${r.how})`;
    host.dm({ t: 'dm-roll', roll: { who: dmName, hero: 'DM', label: ($('#qExpr', con) as HTMLInputElement).value, how: r.how, total: r.total, die: r.die, flair: '', secret } });
  });

  /* ---------------- party: one line a hero; the number opens the pad ---------------- */
  $('.tparty', con).addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    if (b.dataset.joinf !== undefined) { addHeroes(); return; }
    const id = b.closest<HTMLElement>('[data-id]')?.dataset.id; if (!id) return;
    if (b.dataset.pad !== undefined) openPad({ kind: 'member', id });
  });

  /* ---------------- session ---------------- */
  $('#sExport', con).addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${c.id}-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href);
  });
  $('#sImport', con).addEventListener('change', async e => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    try { const s = JSON.parse(await f.text()); if (s.v !== 1 || s.campaign !== c.id) throw new Error('not a save for this adventure'); host.load(s); upgrade(); alert('Save loaded.'); } catch (err) { alert('Could not load that file: ' + (err as Error).message); }
  });
  $('#sRoom', con).addEventListener('click', e => { if (armed(e.currentTarget as HTMLElement, 'New room code', 'Tap again: everyone must rejoin')) host.newRoom(); });
  $('#sReset', con).addEventListener('click', e => { if (armed(e.currentTarget as HTMLElement, 'Restart the adventure', 'Tap again to restart from Act I')) host.reset(); });

  /* ---------------- a roll being asked: who has answered, and what it comes to ---------------- */
  /** The answers so far and what they add up to, as HTML for Live and (shorter) for the step that asked. */
  function askView(): { label: string; html: string; active: boolean } | null {
    const rq = ask; if (!rq || rq.fightInit) return null;
    const active = S.request?.id === rq.id;
    const answers = S.rolls.filter(r => r.reqId === rq.id).reverse();
    const waiting = active ? Object.values(S.members).filter(m => (rq.to === 'all' || rq.to.includes(m.id)) && !answers.some(a => a.hero === m.hero)) : [];
    const ok = answers.filter(a => a.ok).length, n = answers.length;
    const prizeOf = (a: typeof answers[number]) => (rq.options ? rq.options.find(o => o.label === a.label)?.award : rq.award)?.name;
    const took = (a: typeof answers[number]) => rq.effect ? (a.dealt ? ` · takes ${a.dealt}` : a.dealt === 0 ? ' · no damage' : '') : a.ok && prizeOf(a) ? ` · wins ${esc(prizeOf(a)!.replace(/^A /, 'a '))}` : '';
    const rows = answers.map(a => `<li class="${a.ok === true ? 'ok' : a.ok === false ? 'no' : ''}"><span>${esc(a.hero || a.who)}${rq.options ? `<small>${esc(a.label)}</small>` : ''}</span><b>${a.total}</b>${a.ok === true ? `<strong class="pass">pass${took(a)}</strong>` : a.ok === false ? `<strong class="fail">fail${took(a)}</strong>` : ''}</li>`).join('')
      + waiting.map(m => `<li class="wait"><span>${esc(m.hero)}</span><em>${m.online ? 'rolling…' : 'away'}</em></li>`).join('');
    let verdict = '';
    if (rq.tally) {
      const ch = S.challenge;
      verdict = ch.s >= ch.need ? 'The talk is won: Morwen is convinced.' : ch.f >= ch.need ? 'The talk has failed.' : `Counted on the talk: ${ch.s} for, ${ch.f} against (first to ${ch.need}).`;
    } else if (rq.options && n) {
      const wins = answers.filter(a => a.ok).map(a => `${esc(a.hero || a.who)} (${esc(a.label)})`);
      verdict = waiting.length ? `${ok} of ${n} have won so far.` : wins.length ? `${wins.length === n && n > 1 ? 'Everyone wins' : `${wins.length} of ${n} win`}: ${wins.join(', ')}.` : 'Nobody wins this time.';
    } else if (rq.dc && n) {
      const names = answers.filter(a => a.ok).map(a => esc(a.hero || a.who)).join(', ');
      verdict = waiting.length ? `${ok} of ${n} so far${rq.group ? ' (a group check: half or more must pass)' : ''}.`
        : rq.group ? `${ok} of ${n} succeed: ${ok * 2 >= n ? 'half or more, so the whole party succeeds.' : 'fewer than half, so the party fails.'}`
        : n === 1 ? (ok ? 'A success.' : 'A failure.') : ok === n ? 'Everyone succeeds.' : ok ? `${ok} of ${n} succeed: ${names}.` : 'Nobody succeeds.';
    } else if (!rq.dc && n && !waiting.length) verdict = 'No DC: you decide what the numbers mean.';
    const done = !waiting.length && n > 0;
    const good = rq.tally ? (S.challenge.s >= S.challenge.need ? true : S.challenge.f >= S.challenge.need ? false : null) : rq.options ? (done && ok ? true : null) : rq.dc && done ? (rq.group ? ok * 2 >= n : ok === n ? true : ok === 0 ? false : null) : null;
    const html = `<div class="reqnow${active ? '' : ' over'}"><div class="rqh"><b>${active ? 'Asking' : 'Result'}: ${esc(rq.label)}</b>${rq.dc ? `<span>DC ${rq.dc}</span>` : rq.options ? '<span>each picks one</span>' : ''}<button type="button" data-rdone>${active ? 'Stop asking' : 'Close'}</button></div>
      <ul>${rows || '<li class="wait"><span>Nobody has a hero to roll with yet.</span></li>'}</ul>
      ${verdict ? `<p class="verdict${done && good === true ? ' ok' : done && good === false ? ' no' : ''}">${verdict}</p>` : ''}</div>`;
    return { label: rq.label, html, active };
  }
  $('#cAsk', con).addEventListener('click', e => { if (!(e.target as HTMLElement).closest('[data-rdone]')) return; if (S.request && S.request.id === ask?.id) host.dm({ t: 'request-clear' }); ask = null; draw(); });

  /* ---------------- drawing ---------------- */
  let hadFight: boolean | null = null, idle: boolean | null = null;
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
    drawRev();
    ($('#showJoin', con) as HTMLInputElement).checked = S.showJoin;
    ($('#showKnown', con) as HTMLInputElement).checked = S.showKnown;
    ($('#tvSound', con) as HTMLInputElement).checked = S.tvSound;
    ($('#tvLobby', con) as HTMLButtonElement).disabled = !S.begun;
    // requests
    $('#reqPresets', con).innerHTML = g.rolls.filter(r => r.act === Math.min(4, S.act)).map(r => `<button data-req="${g.rolls.indexOf(r)}">${esc(r.label)}${r.dc ? ` · DC ${r.dc}` : ''}</button>`).join('');
    const to = $('#reqTo', con) as HTMLSelectElement, keepTo = to.value;
    to.innerHTML = '<option value="all">Everyone</option>' + Object.values(S.members).map(m => `<option value="${esc(m.id)}">${esc(m.hero)}${m.name ? ` (${esc(m.name)})` : ''}</option>`).join('');
    to.value = [...to.options].some(o => o.value === keepTo) ? keepTo : 'all';
    const av = askView();
    $('#cAsk', con).hidden = !av;
    $('#reqNow', con).innerHTML = av?.html || '';
    // fight
    drawPending();
    if (pick && !S.encounter.list.some(x => x.id === pick!.cid)) pick = null;
    $('#encPresets', con).innerHTML = g.encounters.map((x, i) => `<button data-enc="${i}" class="${x.act === S.act ? 'here' : ''}">${esc(x.name)}</button>`).join('');
    const e = S.encounter, fightBox = $('#cFight', con);
    // With no fight on, the Fight box is one quiet line at the bottom of Live; with one, it sits above the party.
    if (idle !== !e.list.length) { idle = !e.list.length; fightBox.classList.toggle('idle', idle); if (idle) $('#ckLive', con).append(fightBox); else $('#cChal', con).before(fightBox); }
    $('.encname', con).textContent = e.list.length ? ` · ${e.name || 'your own'}${e.on ? ` · round ${e.round}` : ''}` : '';
    const waitInit = !e.on && e.list.length ? initWaiting() : [];
    const won = e.on && e.list.some(x => x.kind === 'monster') && !foesLeft(e);
    $('#encWait', con).innerHTML = !e.list.length ? '' : won ? '<p class="encwait won">Every monster is down. End the fight when the table has caught its breath.</p>'
      : e.on ? hintHtml('fight', 'Players attack from their phones on their turn and can end it themselves. For a monster, tap its attack, then who it attacks. Hits and healing are applied for you.')
      : `<p class="encwait">${waitInit.length ? `Waiting for initiative from <b>${waitInit.map(m => esc(m.hero)).join(', ')}</b>. ${S.request?.start ? 'The fight starts when everyone has rolled, or tap Start now.' : 'Tap Start now when you\'re ready.'}` : 'Ready. Tap <b>Start now</b> to begin: highest initiative goes first.'}</p>`;
    $('#encList', con).innerHTML = e.list.length ? `<ol class="enc">${e.list.map((x, i) => {
      const now = e.on && i === e.turn, mon = x.kind !== 'hero', open = mon && x.hp > 0 && (now || openRows.has(x.id)), can = mon && x.hp > 0 && !!monsterOf(x)?.attacks?.length;
      const inner = `${encPic(x)}<span class="nn">${esc(x.name)}</span><small>AC ${acOf(x)}${mon ? ' · ' + healthWord(x.hp, x.max) : ''}${x.cond ? ` · <em>${esc(x.cond)}</em>` : ''}${x.hidden ? ' · hidden' : ''}${now && !mon ? turnUse() : ''}</small>`;
      return `<li data-cid="${x.id}" class="${now ? 'now' : ''} k-${x.kind}${x.hp <= 0 ? ' out' : ''}${x.hidden ? ' hid' : ''}">
        <input data-init="1" type="number" inputmode="numeric" value="${x.init}" aria-label="Initiative for ${esc(x.name)}">
        ${can && !now ? `<button type="button" class="nm" data-open aria-expanded="${open}" title="Its attacks, out of turn">${inner}</button>` : `<span class="nm">${inner}</span>`}
        <button class="hp hpb" data-pad title="Damage, healing${mon ? ', conditions, hide' : ''} or remove" aria-label="${esc(x.name)}: ${x.hp}/${x.max} hit points. Damage, healing or remove"><b>${x.hp}</b>/${x.max}</button>
        ${open ? atkRow(x) : ''}${open && tauntFor(x) ? saysHtml('It says', tauntFor(x), 'taunt') : ''}</li>`;
    }).join('')}</ol>${flawHtml(e.list)}${(() => { const y = giveUpCount(e), r = e.giveUp?.rounds; return y && y.need > y.down ? `<p class="hint encyield"><b>They give up</b> once ${y.need} ${y.need === 1 ? 'is' : 'are'} down (${y.down} so far)${r ? `, or when round ${r} is over` : ''}: the fight ends by itself and the TV says so.</p>` : ''; })()}<p class="hint encsee">Players and the TV see monsters as Unhurt, Hurt, Bloodied or Down, never their numbers.</p>` : '<p class="hint">No fight on. <b>Start the fight</b> on a step in the guide sets one up in one tap.</p>';
    if (bringTurn) { bringTurn = false; showTurn(); }
    const ckEl = $('#encClock', con), k = e.clock;
    ckEl.hidden = !e.list.length || (!k && !fightNote(e.name));
    if (!k) ckEl.innerHTML = fightNote(e.name);
    if (k) ckEl.innerHTML = `${fightNote(e.name)}<div class="clock${k.lit ? ' lit' : k.v <= 0 ? ' out' : k.v <= k.low ? ' low' : ''}"><span class="ckn">${esc(k.name)}</span><span class="pips" role="img" aria-label="${k.lit ? 'blazing' : `${k.v} of ${k.max}`}">${Array.from({ length: k.max }, (_, i) => `<i class="${i < k.v ? 'on' : ''}"></i>`).join('')}</span><span class="ckt">${k.lit ? 'Blazing: the Hymn is sung' : k.v <= 0 ? esc(k.outText) : k.v <= k.low ? esc(k.lowText) : 'One goes out each round.'}</span>${k.lit ? '' : '<span class="ckb"><button type="button" data-clock="-1" aria-label="One less">−</button><button type="button" data-clock="1" aria-label="One more">+</button></span>'}</div>${clockHint(e)}`;
    const fights = [e.name, ...(e.also || [])], mine = e.on ? (g.boons || []).filter(b => fights.includes(b.fight)).filter((b, i, l) => l.findIndex(y => y.id === b.id) === i) : [];   // once each, even with two of its fights folded together
    const down = Object.values(S.members).find(m => m.hp <= 0);
    $('#encBoons', con).hidden = !mine.length;
    const friends = mine.filter(b => (S.bonds || []).includes(b.bond)), absent = mine.filter(b => !friends.includes(b)).map(b => b.who);
    $('#encBoons', con).innerHTML = mine.length ? `<div class="boons">${friends.length ? '<span class="k2">Friends made on the way</span>' : ''}${friends.map(b => {
      const used = (S.used || []).includes('boon:' + b.id), can = !used && (b.effect !== 'revive' || !!down);
      return `<button type="button" data-boon="${esc(b.id)}" class="${used ? 'used' : ''}"${can ? '' : ' disabled'} title="${esc(b.hint)}">${used ? '✓ ' : ''}${esc(b.label)}<small>${esc(used ? 'done' : b.effect === 'revive' && !down ? 'when a hero is down' : b.hint)}</small></button>`;
    }).join('')}${absent.length ? `<p class="hint lack" title="${esc(mine.filter(b => absent.includes(b.who)).map(b => b.lacking).join(' '))}">No help from ${esc(absent.join(' or '))} this time: the party never made ${absent.length > 1 ? 'friends of them' : 'a friend there'}.</p>` : ''}</div>` : '';
    ($('#encStart', con) as HTMLButtonElement).hidden = e.on || !e.list.length;
    ($('#encNext', con) as HTMLButtonElement).hidden = ($('#encPrev', con) as HTMLButtonElement).hidden = !e.on;
    $('#encNext', con).classList.toggle('pri', !won);
    ($('#encWon', con) as HTMLButtonElement).hidden = !won;
    ($('#encEnd', con) as HTMLButtonElement).hidden = !e.list.length || won;
    ($('#encExtra', con) as HTMLButtonElement).hidden = !e.on;
    $('.encopts', con).hidden = !e.list.length;
    ($('#encAuto', con) as HTMLInputElement).checked = S.auto;
    if (hadFight !== !!e.list.length) { hadFight = !!e.list.length; $<HTMLDetailsElement>('.encadd', con).open = false; }
    $('.encadd summary', con).textContent = e.list.length ? 'Add to the fight' : 'Build a fight by hand';
    // Only monsters this build knows: a game saved by a newer one may hold a monster it doesn't (it then has no block).
    const keys = [...new Set(e.list.map(x => x.ref).filter(r => r?.startsWith('mon:')).map(r => r!.slice(4)))].filter(k => g.monsters[k]);
    const showable = keys.filter(k => portraitOf(k));
    $('#encShow', con).innerHTML = showable.length ? `<span class="hint">Show on the TV:</span>` + showable.map(k => `<button data-monshow="${k}" class="${S.spotlight?.kind === 'monster' && S.spotlight.id === k ? 'on' : ''}">${esc(g.monsters[k].name)}</button>`).join('') + (S.spotlight?.kind === 'monster' ? '<button data-spotoff class="ghost">Back to the map</button>' : '') : '';
    const open = new Set([...$$<HTMLDetailsElement>('#encBlocks details', con).filter(d => d.open).map(d => d.dataset.k), ...wantOpen]);
    if (keys.length) wantOpen.clear();
    $('#encBlocks', con).innerHTML = keys.map(k => `<details data-k="${k}"${open.has(k) ? ' open' : ''}><summary>${esc(g.monsters[k].name)} stat block</summary>${portraitOf(k) ? img({ a: portraitOf(k)!, cls: 'sbpic', lazy: true }) : ''}<div class="sb">${g.monsters[k].block}</div></details>`).join('');
    // the talk: in Live while it is on, and through the act it belongs to
    const ch = S.challenge;
    $('#cChal', con).hidden = !(ch.on || (S.act === 4 && !S.ending));
    $('#chOn', con).textContent = ch.on ? 'Hide from the TV' : 'Show on the TV';
    const tk = g.talk, tried = ch.s + ch.f, settled = !talkOpen(S), midFight = talkSettled(ch) && !settled;
    ($('#chS', con) as HTMLButtonElement).disabled = ($('#chF', con) as HTMLButtonElement).disabled = settled;
    const talkSays = (tk && talkNow ? saysHtml(`${tk.who} says`, talkNow, 'main') : '') + (tk?.aside && !settled ? saysHtml(`${tk.aside.who} whispers`, tk.aside.lines[tried % tk.aside.lines.length], 'aside', 'aside') : '');
    const got = earnedGifts(c, S, g.gifts || []), usedAll = !!g.gifts?.length && g.gifts.every(x => (S.used || []).includes('gift:' + x.id));
    const noRoll = usedAll && ch.s >= ch.need && !ch.f;              // won on what they earned alone: nobody rolled
    // Everything earned: one tap wins the talk with nobody rolling (the DM's call, so it can still be played out).
    const winAll = !settled && !midFight && allEarned().length ? `<button type="button" data-giftall class="pri">All three earned: Morwen is convinced</button>` : '';
    // Found on the way and worth Advantage on one attempt (her apprentice badge): a reminder, once they have it.
    const edges = (g.edges || []).filter(x => isRevealed(c, S, x.needs)).map(x => `<span class="edge">${esc(x.label)}</span>`).join('');
    const earned = (g.gifts || []).map(x => { const used = (S.used || []).includes('gift:' + x.id), ok = got.includes(x.id); return `<button type="button" data-gift="${esc(x.id)}" class="${used ? 'used' : ok ? '' : 'lack'}"${used || !ok || settled ? ' disabled' : ''}>${used ? '✓ ' : ok ? '+ ' : ''}${esc(ok ? x.label : x.lacking || x.label)}</button>`; }).join('');
    $('.chal', con).innerHTML = `${talkSays}${earned ? `<div class="gifts"><span class="k2">${noRoll ? 'Earned on the way: all three, so nobody had to roll' : 'Earned on the way: each is a success, once'}</span>${earned}${winAll}${edges}</div>` : ''}<div class="marks"><span>Successes</span>${Array.from({ length: ch.need }, (_, i) => `<i class="ok${i < ch.s ? ' on' : ''}"></i>`).join('')}<span>Failures</span>${Array.from({ length: ch.need }, (_, i) => `<i class="no${i < ch.f ? ' on' : ''}"></i>`).join('')}</div><p class="hint">${ch.s >= ch.need ? `<b>Morwen is convinced${noRoll ? ' without a roll' : ''}.</b> ${noRoll ? 'They earned all three: Bram\'s message, her diary and Cinder. ' : ''}She shouts "No more!" and fights with the heroes.` : midFight ? `<b>The talk failed, but she can still be talked round.</b> On their turn any hero can use their action for <b>${esc(tk?.round?.label || 'Talk her round')}</b> on their phone (DC ${tk?.round?.dc ?? 13}). Each success counts here, and so does anything earned and not yet used: at ${ch.need} successes she turns and fights beside the heroes.` : ch.f >= ch.need ? '<b>The talk failed.</b> Morwen fights them. She never dies: at 0 hit points she falls unconscious and stable. Any hero can still talk her round with their action.' : `${ch.need} successes before ${ch.need} failures. Each player gets one attempt, DC 13: <b>Ask for it</b> on the step counts the answers here. Bram\'s message, quoting her diary or Cinder on her shoulder are automatic successes. All three together win it without a roll.`}</p>${ch.f >= ch.need && ch.s < ch.need && !midFight ? failChoice() : ''}`;
    // the ending that is showing
    const end = S.ending ? c.endings.find(x => x.id === S.ending) : null;
    $('#cEndNow', con).hidden = !end;
    const lasts = Object.values(S.members).filter(m => m.last), waiting = Object.values(S.members).filter(m => !m.last && m.online);
    const v = mvpView(S);
    const mvp = !v ? '' : v.result
      ? `<div class="mvpd"><span class="k2">MVP</span><p><b>${esc(mvpWords(v.result))}</b></p><button type="button" class="ghost" data-mvpshow="0">Open the vote again</button></div>`
      : `<div class="mvpd"><span class="k2">MVP vote</span><p class="hint">Each player votes on their phone, for anyone but their own hero. ${v.voted.length} of ${v.voters} ${v.voters === 1 ? 'has' : 'have'} voted. The MVP is shown when everyone has${v.voted.length ? ', or now' : ''}.</p>${v.voted.length ? '<button type="button" data-mvpshow="1">Show the MVP now</button>' : ''}</div>`;
    $('#cEndNow', con).innerHTML = end ? `<h3>The ending is on the TV</h3><p><b>${esc(end.name)}.</b> ${esc(end.text)}</p>${mvp}
      <div class="lasts"><span class="k2">One last moment</span>${lasts.map(m => `<p><b>${esc(m.hero)}</b> ${esc(m.last)}</p>`).join('')}<p class="hint">${waiting.length ? `Each player can write their hero's last moment on their phone. Still to come: ${waiting.map(m => esc(m.hero)).join(', ')}.` : lasts.length ? 'Everyone has had their say. They are on the TV and in the keepsake.' : 'Each player can write their hero\'s last moment on their phone.'}</p></div><div class="crow wrapr"><button data-keep class="keep pri">Make a keepsake</button><button data-end="">Hide the ending</button></div>` : '';
    // endings
    $('#endChips', con).innerHTML = c.endings.map(x => `<button data-end="${x.id}" class="${S.ending === x.id ? 'on' : ''}">${esc(x.name)}</button>`).join('') + (S.ending ? '<button data-end="" class="ghost">Hide the ending</button><button data-keep class="keep">Make a keepsake</button>' : '');
  };
  con.addEventListener('click', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-end=""]'); if (t) host.dm({ t: 'ending', id: null }); });
  con.addEventListener('click', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-mvpshow]'); if (t) host.dm({ t: 'mvp-show', on: t.dataset.mvpshow === '1' }); });
  const keepsake = async () => { const { openKeepsake } = await import('../components/keepsake'); void openKeepsake(root, c, host.view); };
  con.addEventListener('click', e => { if ((e.target as HTMLElement).closest('[data-keep]')) void keepsake(); });

  /**
   * When the fight's turn moves, show that fighter on the TV (a hero's portrait, or a visible monster's picture), and
   * put what a monster says this round under it. Each kind of monster speaks once a round, not once a goblin.
   */
  let lastTurn: string | null = null, lastCur = '', lastCurLit = false;
  const spoke = new Set<string>();
  const followTurn = () => {
    const e = S.encounter, cur = e.on ? e.list[e.turn] : undefined;
    const key = cur ? `${e.round}:${e.turn}:${cur.id}` : '';
    if (key === lastTurn) return;
    const first = lastTurn === null; lastTurn = key;
    if (lastCurLit) litSaid.add(lastCur);                                // it has had its say about the Hymn
    lastCur = cur?.id || ''; lastCurLit = !!cur?.lit && !!cur.react?.says && !litSaid.has(cur.id);   // lit before this turn began
    if (first) return;                                                   // a reload doesn't override what the DM put up
    if (!e.on) { spoke.clear(); litSaid.clear(); }
    const follow = store.get('tvFollow', true), turnPic = S.spotlight?.kind === 'hero' || S.spotlight?.kind === 'monster';
    const key2 = cur?.ref?.startsWith('mon:') ? cur.ref.slice(4) : '';
    const pic = !cur || cur.hidden ? null : cur.kind === 'hero' ? { kind: 'hero' as const, id: cur.name }
      : { kind: 'monster' as const, id: key2 || cur.id, name: cur.name, src: key2 ? portraitOf(key2)?.src : undefined };
    const line = cur && !cur.hidden && voicesOn() ? tauntFor(cur) : '', said = `${e.round}:${cur?.ref || cur?.id}:${cur?.kind}:${line === cur?.react?.says}`;
    // Straight after this redraw, not on a timer: a browser may hold timers back (a tab in the background), and a late
    // turn picture would then replace whatever the DM has put on the TV by hand in the meantime.
    queueMicrotask(() => {
      hush();                                                            // last turn's line comes down with the turn
      if (follow) { if (!cur) { if (turnPic) host.dm({ t: 'spotlight', s: null }); } else if (pic) host.dm({ t: 'spotlight', s: pic }); }
      if (line && cur && !spoke.has(said) && quiet()) { spoke.add(said); speak(cur.name, line); }
    });
  };
  /** The talk: when a success or a failure is counted, what Morwen says to it. */
  let talkWas = { s: S.challenge.s, f: S.challenge.f, used: S.used || [] }, talkNow = '';
  const followTalk = () => {
    const ch = S.challenge, tk = g.talk, used = S.used || [], was = talkWas;
    talkWas = { s: ch.s, f: ch.f, used };
    if (ch.s === was.s && ch.f === was.f) return;
    // Which earned success was counted just now, if it has a line of its own (Bram's message).
    const gave = (id: string) => used.includes('gift:' + id), justGave = Object.keys(tk?.giftLines || {}).find(id => gave(id) && !was.used.includes('gift:' + id));
    const up = talkLine(ch, ch.s > was.s ? 's' : ch.f > was.f ? 'f' : null, tk, gave, justGave);
    // A count taken back (Undo, Reset) takes her answer to it off the TV.
    if (ch.s < was.s || ch.f < was.f) queueMicrotask(() => { if (tk && S.narration?.title === tk.who) hush(); });
    talkNow = up;
    if (up && tk && voicesOn()) queueMicrotask(() => { if (quiet()) speak(tk.who, up); });
  };

  /* ---------------- selling: Tamsin's stall and Hobb's rooms (the money comes off the hero's sheet) ---------------- */
  const sell = g.shops?.length ? mountSell(root, g.shops, host, () => doUndo()) : null;

  /* ---------------- the party: one line a hero ---------------- */
  const partyHtml = (p: Member) => {
    const tok = heroToken(c, p.hero), pct = Math.max(0, Math.min(100, p.hp / Math.max(1, p.max) * 100));
    return `<article class="pm prow${p.hp <= 0 ? ' down' : ''}${p.online ? '' : ' away'}" data-id="${esc(p.id)}">
      <i class="dotl${p.online ? ' on' : ''}" title="${p.online ? 'Here now' : 'Away'}"></i>${tok ? img({ a: tok, cls: 'tok', alt: '' }) : '<span class="tok"></span>'}
      <div class="pn"><b>${esc(p.hero)}</b><span>${esc(p.name || 'A player')}${p.online ? '' : ' · away'} · AC ${p.ac} · Passive Perception ${p.pp}${p.cond ? ` · <em>${esc(p.cond)}</em>` : ''}${kitLine(S, p)}${p.prizes?.length ? ` · <i class="won" title="${esc(p.prizes.map(x => x.name).join(', '))}">won ${p.prizes.length === 1 ? esc(p.prizes[0].name.replace(/^A /, 'a ')) : `${p.prizes.length} prizes`}</i>` : ''}</span></div>
      <button class="hpb" data-pad title="Damage, healing or remove" aria-label="${esc(p.hero)}: ${p.hp}/${p.max}${p.temp ? ` +${p.temp} temp` : ''} hit points. Damage, healing or remove"><b>${p.hp}</b>/${p.max}${p.temp ? ` <small>+${p.temp}</small>` : ''}</button>
      <div class="hpbar"><i style="width:${pct}%"></i></div>
    </article>`;
  };
  const drawParty = () => {
    const box = $('.tparty', con), all = Object.values(S.members).sort((a, b) => a.hero.localeCompare(b.hero));
    // In a fight the heroes are in the turn order above, so only those who aren't in it are listed here.
    const inFight = new Set(S.encounter.list.map(x => x.ref)), fight = S.encounter.list.length > 0;
    const ms = fight ? all.filter(m => !inFight.has(m.id)) : all;
    $('#cParty', con).hidden = fight && !ms.length;
    $('#cParty h3', con).textContent = fight ? 'Not in the fight' : 'The party';
    box.innerHTML = (ms.length ? ms.map(partyHtml).join('') : `<p class="tempty">${S.begun ? 'Nobody has a hero yet. Tap <b>Invite</b> for the QR codes.' : 'Heroes appear here as players choose them.'}</p>`)
      + (fight && ms.length ? '<div class="crow"><button type="button" data-joinf>Add them to the fight</button></div>' : '');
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
    if (!S.begun) chip('live', `The lobby · ${seated} ${seated === 1 ? 'hero' : 'heroes'} seated`, 'base');
    else if (S.ending) chip('live', `Ending: ${esc(c.endings.find(x => x.id === S.ending)?.name || '')}`);
    else if (sp) {
      const name = sp.kind === 'face' ? c.faces.find(f => f.id === sp.id)?.name : sp.kind === 'item' ? c.items.find(i => i.id === sp.id)?.name
        : sp.kind === 'handout' ? c.handouts.find(h => h.id === sp.id)?.name : sp.kind === 'tower' ? 'The tower' : sp.kind === 'hero' ? `${sp.id}'s turn` : sp.kind === 'monster' ? `${sp.name || 'A monster'}` : 'The map';
      chip(sp.kind === 'hero' || sp.kind === 'monster' ? 'live' : 'tools', esc(name || 'A picture'));
    } else chip('tools', `The map · ${S.act === 5 ? 'Dawn' : 'Act ' + ROMAN[S.act]}`, 'base');
    if (S.narration && !S.ending) chip('guide', `“${esc(S.narration.title || 'Read-aloud text')}”`);
    if (S.encounter.on) chip('live', `Fight · round ${S.encounter.round}`);
    if (S.challenge.on) chip('live', `Talk: ${S.challenge.s}/${S.challenge.need} for, ${S.challenge.f} against`);
    const rq = S.request;
    if (rq) {
      const asked = Object.values(S.members).filter(m => rq.to === 'all' || rq.to.includes(m.id)).length, got = new Set(S.rolls.filter(r => r.reqId === rq.id).map(r => r.hero)).size;
      chip('live', `Asking: ${esc(rq.label)} · ${got}/${asked}`, 'ask');
    }
    $('.tvnow', ck).innerHTML = chips.join('');
    $<HTMLButtonElement>('.tvclear', ck).disabled = !S.narration && !sp && !S.ending;
    $<HTMLButtonElement>('.ckbegin', ck).hidden = S.begun;
    // badges: things waiting for the DM in a view that may be out of sight
    const badge = (t: Tab, n: number) => { const b = $(`#ckt-${t} .badge`, ck); b.hidden = !n; b.textContent = n ? String(n) : ''; };
    badge('live', S.pending.length + (rq ? 1 : 0));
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
  /** Undo the last thing. If it was applied by itself, it comes back as a row for the DM to change, apply or skip. */
  const doUndo = (_change?: unknown) => {
    const u = host.undoable; hideToast();
    if (!u) { showToast('Too late to undo: the table has moved on.', false); return; }
    host.undo();
    showToast(u.auto ? 'Taken back. It\'s waiting at the top of Live: change the number, then Apply, or Skip.' : `Undone: ${u.label}`, false);
    if (u.auto) toLive('#encPending');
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
    <div class="pmore"></div>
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
    // The rarer things you do to one fighter live here too, so the lists stay one line each.
    $('.pmore', pad).innerHTML = 'hero' in w ? '<button type="button" class="danger" data-go="kick">Remove from the table</button>'
      : `${w.kind !== 'hero' ? `<span class="pcond"><label for="hpadCond">Conditions the table sees</label><input id="hpadCond" type="text" maxlength="80" value="${esc(w.cond || '')}" placeholder="Prone, Frightened"><button type="button" data-go="cond">Set</button></span><button type="button" data-go="hide">${w.hidden ? 'Reveal to players and the TV' : 'Hide from players and the TV'}</button>` : ''}<button type="button" class="danger" data-go="rm">Remove from the fight</button>${w.kind === 'hero' && w.ref && S.members[w.ref] ? '<button type="button" class="danger" data-go="kick">Remove from the table</button>' : ''}`;
    pad.showModal();
  };
  const padKey = (k: string) => {
    if (k === 'c') padV = ''; else if (k === 'b') padV = padV.slice(0, -1); else if (padV.length < 3) padV = (padV + k).replace(/^0+(?=\d)/, '');
    $('.hpv', pad).textContent = padV || '0';
  };
  const padGo = (how: string, b?: HTMLElement) => {
    const n = num(padV, 0), t = padFor;
    if (how === 'kick' && b && !armed(b, 'Remove from the table', 'Tap again to remove')) return;
    pad.close();
    if (!t) return;
    if (how === 'kick') { const id = t.kind === 'member' ? t.id : S.encounter.list.find(x => x.id === t.id)?.ref; if (id) host.dm({ t: 'kick', id }); return; }
    if (how === 'rm') { if (t.kind === 'enc') host.dm({ t: 'enc-remove', id: t.id }); return; }
    if (how === 'cond') { if (t.kind === 'enc') host.dm({ t: 'enc-cond', id: t.id, cond: $<HTMLInputElement>('#hpadCond', pad).value.trim() }); return; }
    if (how === 'hide') { const w = t.kind === 'enc' && S.encounter.list.find(x => x.id === t.id); if (w) host.dm({ t: 'enc-hide', id: t.id, hidden: !w.hidden }); return; }
    if (how !== 'set' && !n) return;
    const change = how === 'set' ? { hp: n } : { delta: how === 'heal' ? n : -n };
    host.dm(t.kind === 'enc' ? { t: 'enc-hp', id: t.id, ...change } : { t: 'member-hp', id: t.id, ...change });
  };
  pad.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b?.dataset.k) padKey(b.dataset.k); else if (b?.dataset.go) padGo(b.dataset.go, b); });
  pad.addEventListener('keydown', e => {
    // Typing a condition isn't typing a number (Enter sets it).
    if ((e.target as HTMLElement).matches('input')) { if (e.key === 'Enter') { e.preventDefault(); padGo('cond'); } return; }
    if (/^\d$/.test(e.key)) padKey(e.key);
    else if (e.key === 'Backspace') padKey('b');
    else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('.pgo, .pmore, form')) padGo('dmg');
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
    if (e.on) { add('Next turn', () => moveTurn(1), 'Fight', 'N', 0); add('Back a turn', () => moveTurn(-1), 'Fight', 'B', 0); }
    if (!e.on && e.list.length) add('Start the fight now', startFight, 'Fight', '', 0);
    const u = host.undoable; if (u) add(`Undo: ${u.label}`, () => doUndo(), '', 'Z', 0);
    add('Tick this step', tickStep, 'Guide', 'Space', 0);
    add('Clear the TV', clearTv, 'Back to the map', '', 0);
    if (!S.begun) add('Begin the adventure', () => host.dm({ t: 'begin', on: true }), 'The TV leaves the lobby', '', 0);
    add(S.showKnown ? 'Hide known characters on the TV' : 'Show known characters on the TV', () => host.dm({ t: 'show-known', on: !S.showKnown }), 'The people the party has met', '', 3);
    add(S.tvSound ? 'Switch the TV\'s sound off' : 'Switch the TV\'s sound on', () => host.dm({ t: 'tv-sound', on: !S.tvSound }), 'Dice, turn chime, ambience', '', 3);
    g.acts.filter(a => a.act === here).concat(g.acts.filter(a => a.act !== here)).forEach(a => a.steps.forEach(st => (st.read || []).forEach(r => add(`Read: ${r.title}`, () => host.dm({ t: 'narrate', title: r.title, text: r.text }), `${a.tab} · on the TV`, '', a.act === here ? 0 : 1))));
    g.rolls.filter(r => r.act === here).concat(g.rolls.filter(r => r.act !== here)).forEach(r => add(`Ask: ${r.label}`, () => { askPreset(g.rolls.indexOf(r)); needLive(); }, `${keyName(r.key)}${r.dc ? ' · DC ' + r.dc : ''}`, '', r.act === here ? 0 : 1));
    [...new Map(e.list.filter(x => x.react && !x.lit).map(x => [x.react!.flag, x.react!])).values()].forEach(r => add(r.label, () => host.dm({ t: 'enc-lit', flag: r.flag }), r.done, '', 0));
    add('Start the talk with Morwen', () => { openTalk(); toLive('#cChal'); }, 'The tally shows on the TV', '', here === 4 ? 0 : 1);
    add(S.auto ? 'Check every hit myself before it lands' : 'Apply hits and healing for me', () => host.dm({ t: 'auto', on: !S.auto }), S.auto ? 'Each one waits for your Apply' : 'As they are rolled', '', 3);
    c.faces.forEach(f => add(`Show ${f.name}`, () => { revealOn('face:' + f.id); host.dm({ t: 'spotlight', s: { kind: 'face', id: f.id } }); }, 'On the TV'));
    c.items.forEach(i => add(`Give: ${i.name}`, () => { revealOn('item:' + i.id); host.dm({ t: 'spotlight', s: { kind: 'item', id: i.id } }); }, 'On the TV and phones'));
    c.handouts.forEach(h => add(`Show ${h.name}`, () => { revealOn('handout:' + h.id); host.dm({ t: 'spotlight', s: { kind: 'handout', id: h.id } }); }, 'On the TV'));
    (g.shops || []).forEach(sh => add(sh.button, () => sell?.open(sh.id), `${sh.who}: the money comes off the hero's sheet`));
    add('Show the tower', () => { showTower(); host.dm({ t: 'spotlight', s: { kind: 'tower', id: 'tower' } }); }, 'On the TV');
    g.encounters.filter(x => !e.list.length || (x.name !== e.name && !e.also?.includes(x.name))).forEach(x => add(`Start the fight: ${x.name}`, () => setupFight(g.encounters.indexOf(x)), e.on && foesLeft(e) ? 'They join the fight that\'s running' : 'Fight', '', x.act === S.act ? 0 : 1));
    if (e.list.length) add('End the fight', () => endFight(), 'Fight', '', e.on && !foesLeft(e) ? 0 : 1);
    [1, 2, 3, 4, 5].forEach(a => add(a === 5 ? 'Move the party to dawn' : `Move the party to Act ${ROMAN[a]}`, () => setAct(a), 'The map'));
    Object.values(S.members).forEach(m => add(`${m.hero}: damage or heal`, () => openPad({ kind: 'member', id: m.id }), `${m.hp}/${m.max} HP`));
    e.list.filter(x => x.kind !== 'hero').forEach(x => add(`${x.name}: damage or heal`, () => openPad({ kind: 'enc', id: x.id }), `${x.hp}/${x.max} HP`));
    KEYS.filter(([k]) => k !== 'none').forEach(([k, l]) => add(`Ask everyone: ${l}`, () => host.dm({ t: 'request', label: l, key: k, dc: 0, showDC: false, to: 'all' }), 'No DC', '', 2));
    c.endings.forEach(x => add(`Show the ending: ${x.name}`, () => host.dm({ t: 'ending', id: x.id }), 'On the TV'));
    if (S.ending) add('Make a keepsake', () => void keepsake(), 'A picture of how it ended', '', 0);
    TABS.forEach(([t, l], i) => add(`Go to ${l}`, () => pickTab(t), '', String(i + 1), 3));
    add('Invite players and the TV', () => $<HTMLButtonElement>('.invite', bar).click(), 'QR codes', '', 3);
    return L;
  };
  const pal = document.createElement('dialog');
  pal.className = 'ckpal'; pal.setAttribute('aria-label', 'Search and do'); pal.setAttribute('closedby', 'any');
  pal.innerHTML = `<input type="search" role="combobox" aria-expanded="true" aria-controls="ckpalList" aria-autocomplete="list" aria-label="Search and do" placeholder="Try: pip, stealth, next turn, wolves" autocomplete="off" enterkeyhint="go" autofocus>
    <ul id="ckpalList" role="listbox" aria-label="Things you can do"></ul>
    <p class="keys"><kbd>N</kbd> next turn <kbd>B</kbd> back <kbd>Space</kbd> tick the step <kbd>Z</kbd> undo <kbd>1</kbd>–<kbd>3</kbd> views <kbd>/</kbd> search</p>`;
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
    updateGuide($('.guide', dmSec), c, g, S, askView());
    $(`#p${guideTab + 1} .stepc.now`, dmSec)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const onKey = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(''); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable], dialog[open], [popover]')) return;
    const k = e.key.toLowerCase();
    if (k === '/' || k === '?') openPalette('');
    else if (k === 'n' && S.encounter.on) moveTurn(1);
    else if (k === 'b' && S.encounter.on) moveTurn(-1);
    else if (k === 'z') doUndo();
    else if (k === 'e' && S.encounter.on && !foesLeft(S.encounter)) endFight();
    else if (k === ' ' && !t.closest('button, a, summary, [role=tab]')) tickStep();
    else if (/^[1-3]$/.test(k)) pickTab(TABS[+k - 1][0]);
    else return;
    e.preventDefault();
  };
  addEventListener('keydown', onKey);

  /* ---------------- the battle map: full screen over the cockpit, and kept up with the game while closed ---------------- */
  const bmDlg = $<HTMLDialogElement>('.bmdlg', root);
  const bm = mountBattle($('.bmhost', bmDlg), { role: 'dm', dm: a => host.dm(a), sizeOf: ref => (ref?.startsWith('mon:') && g.monsters[ref.slice(4)]?.size) || 5, scenes: g.scenes, dmTemplates: g.templates });
  // While the map is open, the Fight panel itself moves into its side panel (same buttons, same handlers), and back on close.
  const fightBox = $('#cFight', con), fightHome = document.createComment('fight'), bmFight = document.createElement('details');
  fightBox.before(fightHome);
  bmFight.className = 'bmfight'; bmFight.open = true; bmFight.innerHTML = '<summary>Fight controls</summary>';
  $('.bm', bmDlg).prepend(bmFight);
  bmDlg.addEventListener('close', () => fightHome.after(fightBox));
  $('.ckbattle', bar).addEventListener('click', () => { bmFight.append(fightBox); bmDlg.showModal(); bm.fit(); });
  $('.bmclose', bmDlg).addEventListener('click', () => bmDlg.close());
  /** A fight's scene goes on the map as the fight is set up (Undo puts the old one back, with everyone where they stood). */
  function sceneFor(key?: string) {
    const sc = key && g.scenes?.[key];
    if (sc && S.battle.scene !== key) host.dm({ t: 'battle', scene: key, art: sc.img || '', w: sc.w, h: sc.h, label: `Moved the battle map to ${sc.n}` });
  }
  // The scene's picture changes address with each new build of the app: the table gets this build's.
  { const sc = g.scenes?.[S.battle.scene]; if (sc && (S.battle.art || '') !== (sc.img || '')) host.dm({ t: 'battle', art: sc.img || '', w: sc.w, h: sc.h }); }
  /** The DM's map has every monster, hidden ones too (dimmed), and the real turn. */
  const drawBattle = () => {
    const pv = publicView(S);
    bm.update({ ...pv, battle: battleView(S, true), encounter: { ...pv.encounter, turn: S.encounter.turn, list: S.encounter.list.map(x => ({ id: x.id, name: x.name, kind: x.kind, init: x.init, ref: x.ref, status: x.hidden ? 'Hidden' : healthWord(x.hp, x.max), ...(x.art ? { art: x.art } : {}), ...(x.hidden ? { hidden: true } : {}) })) } });
  };

  /* ---------------- live updates ---------------- */
  let pendingSeen = S.pending.length, drawn = false;
  const yieldSeen = new Set<string>();
  const draw = () => {
    S = host.state;
    followTurn();
    followTalk();
    if (S.act !== guideAct) { guideAct = S.act; showGuideTab(Math.min(4, S.act - 1)); }
    // Keep the last roll request in view after it has closed, until the next one (or the DM closes it).
    if (S.request) { if (S.request.id !== ask?.id && !S.request.fightInit) needLive(); ask = S.request; }
    else if (ask && S.rolls.length === 0) ask = null;
    if (S.pending.length > pendingSeen) needLive();
    pendingSeen = S.pending.length;
    // A fight that ended in a surrender is behind the party like any other: its step is ticked.
    if (S.yielded && !yieldSeen.has(S.yielded.id)) { if (drawn) { for (const name of S.yielded.names) { const step = fightStep(g, name); if (step) markStep(c, S, step); } openRows.clear(); } yieldSeen.add(S.yielded.id); }
    drawn = true;
    drawSetup();
    drawParty();
    $('.rolls', con).innerHTML = rollsHtml(S.rolls);
    drawConsole();
    drawTvNow();
    drawUndo();
    drawBattle();
    sell?.update();
    const gEl = dmSec.querySelector<HTMLElement>('.guide'); if (gEl && gEl.querySelector('.run')) updateGuide(gEl, c, g, S, askView());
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
  warmDmCode();
  firstVisit('dm', TOUR, 900, VERSION.dm);
  return () => { host.stop(); wakeLock(false); removeEventListener('keydown', onKey); removeEventListener('online', drawStatus); removeEventListener('offline', drawStatus); document.body.classList.remove('dmmode', 'cockpit'); };
}
