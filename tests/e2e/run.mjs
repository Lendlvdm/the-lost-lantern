// End-to-end: a DM, two players and a TV, each in its own browser context (like separate devices),
// talking over WebRTC through a local PeerJS broker. Run: npm run build && npm run test:e2e
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 4173, PEER = 9000;
const SHOTS = fileURLToPath(new URL('./shots/', import.meta.url));
mkdirSync(SHOTS, { recursive: true });
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const procs = [];
const run = args => {
  const child = spawn(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'], windowsHide: true });
  procs.push(child);
};
const waitPort = async (port) => { for (let i = 0; i < 100; i++) { try { await fetch(`http://127.0.0.1:${port}/`); return; } catch { await new Promise(r => setTimeout(r, 200)); } } throw new Error('port ' + port + ' never opened'); };
// Both servers are direct Node children, so the same teardown works on Windows and Unix.
const cleanup = () => procs.forEach(p => { try { p.kill(); } catch { /* already gone */ } });
process.on('exit', cleanup);

process.env.E2E_PEER = `http://127.0.0.1:${PEER}`;   // vite preview adds this, and only this, to the live site's Content-Security-Policy
run([fileURLToPath(new URL('./peer-server.mjs', import.meta.url)), String(PEER), '127.0.0.1']);
const vite = join(dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
run([vite, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1']);
await waitPort(PEER); await waitPort(PORT);

const base = `http://127.0.0.1:${PORT}/?peer=http://127.0.0.1:${PEER}/ll`;
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];
// DM-only art (assets/dm.*) requested by each device, to prove players and the TV never get it early.
const dmArt = {};
const hobbArt = new Set();
const itemArt = [];
const shopArt = [];
const floorArt = [];
let step = 0;
const ok = (msg) => console.log(`  ✓ ${++step}. ${msg}`);
// Words and picture names that must not reach a phone or the TV before the DM reveals them (matched in lower case).
const SECRET = ['morwen', 'two places at supper', 'glows behind the door', 'bram watches the forest', 'face.cinder', 'face.pip', 'face.hobb', 'handout.diary', 'ending.helped', 'hobb reedly', 'fen-edge kitchen', 'door\'s still open', 'hero\'s discount', 'pip, the talking fox', 'pip the fox', 'ember shard', 'me and bram', 'polished thin'];
// waitForFunction doesn't wait for an async check (it takes the promise itself as a yes), so poll an evaluate instead.
const until = async (p, fn, arg, timeout = 30000) => { const t0 = Date.now(); while (!(await p.evaluate(fn, arg))) { if (Date.now() - t0 > timeout) throw new Error('timed out waiting for ' + String(fn).slice(0, 120)); await new Promise(r => setTimeout(r, 250)); } };
async function device(name, viewport, { tours = false } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  // The first-visit tours are modal; mark them seen unless this device is testing them.
  if (!tours) await ctx.addInitScript(() => { for (const t of ['home', 'dm', 'player', 'solo', 'tv']) localStorage.setItem('ll:tour:' + t, '99'); });
  // Phones buzz on your turn and when the DM asks for a roll: record it (headless browsers have no motor).
  await ctx.addInitScript(() => { window.__buzz = []; navigator.vibrate = p => { window.__buzz.push(p); return true; }; });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`[${name}] ${e.message}`));
  await ctx.addInitScript(() => addEventListener('securitypolicyviolation', e => console.error(`CSP blocked ${e.violatedDirective}: ${e.blockedURI || 'inline'} (${e.sourceFile || ''}:${e.lineNumber || ''})`)));
  page.on('request', r => { if (/\/assets\/dm\./.test(r.url())) (dmArt[name] = dmArt[name] || []).push(r.url().split('/').pop()); });
  page.on('request', r => { if (/\/assets\/face\.hobb\./.test(r.url())) hobbArt.add(name); });
  page.on('request', r => { const m = r.url().match(/\/assets\/item\.(drawing|badge)(?=[.-])/); if (m) itemArt.push({ name, slot: m[1] }); });
  page.on('request', r => { const m = r.url().match(/\/assets\/item\.(rope|cheese|seeds|healer|caltrops|torch|charm)(?=[.-])/); if (m) shopArt.push({ name, slot: m[1] }); });
  page.on('request', r => { const m = r.url().match(/\/assets\/tower\.floor\.(\d)(?=[.-])/); if (m) floorArt.push({ name, floor: +m[1] }); });
  page.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_|peerjs|WebSocket|Failed to load resource/i.test(m.text())) errors.push(`[${name}] ${m.text()}`); });
  return page;
}
const shot = (p, n) => p.screenshot({ path: SHOTS + n + '.png' });

try {
  // DM opens the table
  const dm = await device('dm', { width: 1400, height: 900 }, { tours: true });
  // The home page's campaign card carries the dedication
  await dm.goto(base);
  await dm.waitForSelector('.hcamp');
  if ((await dm.textContent('.hcamp .dedic')) !== 'Dedicated to Alex') throw new Error('the campaign card should carry the dedication');
  await dm.goto(base + '#/dm/lost-lantern');
  await dm.waitForFunction(() => document.querySelector('.dmbar .dotl')?.classList.contains('on'), null, { timeout: 20000 });
  const code = (await dm.textContent('.dmbar .code')).replace('-', '');
  ok(`DM table open, room ${code}`);
  // The cockpit shows the guide beside one of Table, Fight or TV. Like the DM, the test taps the view a control lives in.
  const view = t => dm.locator('#ckt-' + t).click();
  const reveal = sel => dm.evaluate(sel => {
    const el = document.querySelector(sel), p = el?.closest('.ckp');
    if (p && !p.offsetParent && p.dataset.p !== 'guide') document.querySelector('#ckt-' + p.dataset.p).click();
    for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
  }, sel.split(':has-text')[0]).catch(() => {});
  for (const m of ['click', 'fill', 'selectOption']) {
    const orig = dm[m].bind(dm);
    dm[m] = async (sel, ...a) => { await reveal(sel); return orig(sel, ...a); };
  }
  // Everything about one fighter is behind their hit points: the number pad, and (rarely) hiding or removing them.
  const pad = async (row, n, how) => { await row.locator('[data-pad]').click(); for (const ch of String(n)) await dm.locator(`.hpad [data-k="${ch}"]`).click(); await dm.locator(`.hpad [data-go="${how}"]`).click(); await dm.waitForSelector('.hpad', { state: 'hidden' }); };
  const padDo = async (row, how) => { await row.locator('[data-pad]').click(); await dm.locator(`.hpad [data-go="${how}"]`).click(); if (how === 'kick') await dm.locator('.hpad [data-go="kick"]').click(); await dm.waitForSelector('.hpad', { state: 'hidden' }); };
  const fightRow = name => dm.locator('ol.enc li', { hasText: name });
  const kick = name => padDo(fightRow(name), 'kick');                      // Remove from the table, tapped twice
  /** A monster's attacks show on its turn; out of turn (a reaction) the DM opens them by tapping its name. */
  const openAtk = async row => { if (!(await row.locator('.atkrow').count())) await row.locator('.nm[data-open]').click(); };
  const heroesInFight = n => dm.waitForFunction(n => document.querySelectorAll('ol.enc li.k-hero').length === n, n);
  const toTurn = async name => { for (let i = 0; i < 14 && !new RegExp('^' + name).test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext'); if (!new RegExp('^' + name).test(await dm.textContent('ol.enc li.now .nm'))) throw new Error('the turn never reached ' + name); };

  // First visit: the tour starts on its own, steps forward, and Esc ends it for good
  await dm.waitForSelector('dialog.tour[open]', { timeout: 5000 });
  await dm.click('.tournext');
  if (!/Get the table ready/i.test(await dm.textContent('#tourTitle')) || !/2 of 3/.test(await dm.textContent('.tourk'))) throw new Error('the DM tour should be three cards, the second about getting ready');
  if ((await dm.evaluate(() => scrollY + document.querySelector('#ckLive').scrollTop)) !== 0) throw new Error('a tour should never move the page');
  await dm.keyboard.press('Escape');
  await dm.waitForSelector('dialog.tour', { state: 'detached' });
  await dm.reload();
  await dm.waitForFunction(() => document.querySelector('.dmbar .dotl')?.classList.contains('on'), null, { timeout: 20000 });
  await dm.waitForTimeout(1200);
  if (await dm.$('dialog.tour')) throw new Error('tour came back after it was skipped');
  ok('DM sees a three-card tour once, it never moves the page, and Esc skips it');
  // Getting ready: the checklist starts with the table open and everything else to do
  const setup = () => dm.$$eval('#cSetup .setupl li', l => l.map(li => (li.classList.contains('done') ? '✓ ' : '· ') + li.querySelector('b').textContent + ': ' + li.querySelector('span').textContent));
  const setup0 = await setup();
  if (setup0.length !== 4 || !/^✓ The table is open/.test(setup0[0]) || !setup0.slice(1).every(x => x.startsWith('· ')) || !(await dm.locator('#cSetup li:nth-child(2) .sgo .qr svg').isVisible())) throw new Error('setup checklist at the start: ' + setup0.join(' / '));

  // Fix the dice (crypto is where the app gets its randomness)
  const force = (p, n) => p.evaluate(n => {
    if (!window.__orig) { window.__orig = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = a => (window.__force != null && a instanceof Uint32Array && a.length === 1 ? (a[0] = window.__force, a) : window.__orig(a)); }
    window.__force = n;
  }, n);
  // Players join by link, enter a name, claim heroes
  const join = async (name, hero) => {
    const p = await device(name, { width: 400, height: 860 });
    await p.goto(`${base}#/join/${code}/lost-lantern`);
    await p.fill('input[name=name]', name);
    await p.click('button.pri');
    await p.waitForFunction(() => /Connected/.test(document.querySelector('.tStatus')?.textContent || ''), null, { timeout: 25000 });
    // Play mode: every hero is on the first screen; tap one for its card, then Play this hero.
    await p.waitForSelector('.ht');
    const fits = await p.evaluate(() => scrollY === 0 && [...document.querySelectorAll('.ht')].length === 12 && [...document.querySelectorAll('.ht')].every(t => { const r = t.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight - 58; }));
    if (!fits) throw new Error('all twelve heroes should fit on the first screen without scrolling');
    await p.click(`.ht[data-hero="${hero}"]`);
    if (!(await p.evaluate(() => { const r = document.querySelector('.herodlg[open] .claim').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }))) throw new Error('Play this hero should be on screen without scrolling');
    await p.click('.herodlg .claim');
    await p.waitForSelector('.you:not([hidden]) .youc', { timeout: 10000 });
    return p;
  };
  const sam = await join('Sam', 'Maren Holt');
  const alex = await join('Alex', 'Moss');
  ok('two players joined and each picked a hero in three taps (Join, the hero, Play this hero) with no scrolling');
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2);
  ok('DM sees both heroes in the party');
  // Each hero's row names their Passive Perception in full, for "do they notice?" without asking
  const pps = await dm.$$eval('.tparty .pm .pn span', l => l.map(x => x.textContent));
  if (pps.length !== 2 || !pps.every(t => /· Passive Perception \d+/.test(t)) || pps.some(t => /sees \d/.test(t))) throw new Error('party rows should say Passive Perception: ' + pps.join(' / '));
  await dm.locator('#cParty').screenshot({ path: SHOTS + 'dm-party.png' });
  ok('the DM\'s party rows show each hero\'s Passive Perception');
  // The guide carries moments for the heroes at this table, and only for them
  const hooks1 = await dm.$$eval('#p1 .hook:not([hidden]) b', l => l.map(b => b.textContent));
  const hooksAll = await dm.$$eval('.ckguide .hook:not([hidden])', l => [...new Set(l.map(d => d.dataset.hook))].sort());
  if (hooks1.join() !== 'Maren Holt · Sam' || hooksAll.join() !== 'Maren Holt,Moss' || !(await dm.$$eval('#p1 .hook[hidden]', l => l.length))) throw new Error('hero moments should show for Maren and Moss only: ' + JSON.stringify({ hooks1, hooksAll }));
  if (!/arm-wrestling champion/.test(await dm.textContent('#p1 .hook:not([hidden])'))) throw new Error('Maren\'s moment should be the arm-wrestling');
  // They sit under the step's buttons (so a full table never pushes the buttons down), open while there are only one or two
  const fold = await dm.evaluate(() => { const st = document.querySelector('#p4 [data-step="4.1"]'), h = st.querySelector('details.hooks'); return { after: !!(st.querySelector('.sacts').compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(st.querySelector('.rollrow').compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING), open: h.open, sum: h.querySelector('summary').textContent }; });
  if (!fold.after || !fold.open || fold.sum !== 'A moment for Maren') throw new Error('hero moments should follow the step\'s buttons and rolls: ' + JSON.stringify(fold));
  ok('the guide shows a story moment for each hero at the table (Maren\'s arm-wrestling, Moss and the wolves) with who plays them, and none for heroes nobody chose');
  // Someone else's hero can't be claimed
  await alex.click('[data-me="change"]');
  if (!/Sam/.test(await alex.textContent('.ht[data-hero="Maren Holt"].taken'))) throw new Error('Maren\'s tile should say Sam has her');
  await alex.click('.ht[data-hero="Maren Holt"]');
  if (!(await alex.isDisabled('.herodlg .claim'))) throw new Error('Maren should be locked for Alex');
  // Hero cards: spellcasters also show their spell save DC, worked out from the sheet; a fighter has none
  const stats = () => alex.$$eval('.herodlg[open] .stats > div', l => ({ text: l.map(d => d.textContent).join(' / '), oneRow: new Set(l.map(d => Math.round(d.getBoundingClientRect().top))).size === 1 }));
  const marenStats = await stats();
  await alex.keyboard.press('Escape');
  await alex.click('.ht[data-hero="Moss"]');
  const mossStats = await stats();
  await alex.keyboard.press('Escape');
  if (marenStats.text !== '18Armour / 28Hit points / +5To hit' || mossStats.text !== '15Armour / 24Hit points / +5To hit / 13Spell DC' || !mossStats.oneRow) throw new Error('hero card stats: ' + JSON.stringify({ marenStats, mossStats }));
  await alex.click('.pickback');
  await alex.waitForSelector('#playMe .mehp');
  ok('a claimed hero is locked for other players, and hero cards show a spell DC for spellcasters only (Moss 13, Maren none), all four stats on one row');

  // TV joins
  const tv = await device('tv', { width: 1600, height: 900 });
  await tv.goto(`${base}#/tv/${code}/lost-lantern`);
  await tv.waitForFunction(() => document.querySelectorAll('.tvp').length === 2, null, { timeout: 25000 });
  ok('TV shows the party');
  // The TV as a stage: no text smaller than 24px-on-a-1080p-screen, and the scene, the read-aloud band and the rail never overlap
  const tvAudit = what => tv.evaluate(what => {
    const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0' && !el.closest('[hidden]'); };
    // Sizes for a sofa: 24px on a 1080p screen for the scene, 20px for the rail beside it.
    const unit = innerHeight / 1080 * Math.min(1, (innerWidth / innerHeight) / (16 / 9)), small = [];
    const w = document.createTreeWalker(document.querySelector('.tv'), NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const el = n.parentElement; if (n.textContent.trim() && vis(el) && !el.closest('.tvfs, .tvhelp, .helpmenu, svg') && parseFloat(getComputedStyle(el).fontSize) < (el.closest('.tvside') ? 20 : 24) * unit - 0.5) small.push(n.textContent.trim().slice(0, 20)); }
    const rect = q => { const el = document.querySelector(q); return el && vis(el) ? el.getBoundingClientRect() : null; };
    const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const main = rect('.tvmain'), nar = rect('.tvnar'), side = rect('.tvside');
    const kids = [...document.querySelectorAll('.tvside > *')].filter(vis).map(el => el.getBoundingClientRect());
    const stacked = kids.some((a, i) => kids.some((b, j) => j > i && a.bottom > b.top + 1 && b.bottom > a.top + 1)) || kids.some(r => side && r.bottom > side.bottom + 1);
    const spill = main ? [...document.querySelectorAll('.tvspot:not([hidden]) > *, .tvmapbox')].filter(vis).some(el => { const r = el.getBoundingClientRect(); return r.top < main.top - 1 || r.bottom > main.bottom + 1 || r.left < main.left - 1 || r.right > main.right + 1; }) : false;
    const bad = [small.length && 'small text: ' + small.slice(0, 4).join(' | '), hit(main, nar) && 'the read-aloud covers the scene', hit(main, side) && 'the rail covers the scene', hit(nar, side) && 'the rail covers the read-aloud', stacked && 'things in the rail overlap or run off it', spill && 'the scene runs out of its area'].filter(Boolean);
    return bad.length ? `${what}: ${bad.join('; ')}` : '';
  }, what).then(bad => { if (bad) throw new Error('TV ' + bad); });
  // Before the adventure begins the TV is a lobby: a big join code, and a seat for each hero
  const lobby = await tv.evaluate(() => ({ mode: document.querySelector('.tv').dataset.mode, qr: Math.round(document.querySelector('.lj .qr svg').getBoundingClientRect().width), code: document.querySelector('.lj b').textContent, seats: [...document.querySelectorAll('.seat:not(.empty)')].map(x => x.textContent), free: document.querySelectorAll('.seat.empty').length }));
  if (lobby.mode !== 'lobby' || lobby.qr < 300 || lobby.code.replace('-', '') !== code || lobby.seats.length !== 2 || !lobby.seats.some(x => /Maren Holt\s*Sam/.test(x)) || lobby.free !== 3) throw new Error('TV lobby: ' + JSON.stringify(lobby));
  await tvAudit('lobby');
  if (!/The lobby · 2 heroes seated/.test(await dm.textContent('.tvnow'))) throw new Error('the DM\'s strip should say the TV is in the lobby');
  // The DM's checklist has ticked itself off: TV connected, two players here, two heroes chosen
  await dm.waitForFunction(() => document.querySelectorAll('#cSetup .setupl li.done').length === 4);
  const ready = await setup();
  if (!/TV is connected/.test(ready[1]) || !/2 here: Sam, Alex/.test(ready[2]) || !/2 of 2: Maren Holt \(Sam\), Moss \(Alex\)/.test(ready[3])) throw new Error('setup checklist when ready: ' + ready.join(' / '));
  if (await dm.locator('#cSetup li:nth-child(2) .sgo').isVisible() || !(await dm.locator('.ckbegin').isVisible())) throw new Error('the TV\'s QR code should go once it is connected, and Begin should be offered');
  await dm.locator('#setupBegin').click();
  await tv.waitForFunction(() => document.querySelector('.tv').dataset.mode === 'stage' && document.querySelector('.tvmapbox').getBoundingClientRect().width > 400);
  if (await dm.locator('.ckbegin').isVisible() || await dm.locator('#cSetup').isVisible()) throw new Error('Begin and the checklist should go once the adventure has begun');
  ok('the TV starts as a lobby (large QR code, room code, Maren and Moss seated, three free seats); the DM\'s checklist ticks itself off, and Begin takes the TV to the map');
  if (await tv.evaluate(() => getComputedStyle(document.querySelector('.tvspot')).display !== 'none')) throw new Error('the spotlight layer covers the TV map');
  ok('the TV map is not covered when nothing is in the spotlight');
  // People you've met: the faces met so far sit beside the map on the TV, and nothing else
  const knownOnTv = () => tv.evaluate(() => { const el = document.querySelector('.tvknown'); return el.hidden ? null : [el.querySelector('.k')?.textContent, ...[...el.querySelectorAll('.kn > span:last-child')].map(x => x.firstChild.textContent)].join(' / '); });
  // Nobody has been met as Act I begins: each face waits for the guide step where the heroes meet them.
  await tv.waitForTimeout(500);
  if (await knownOnTv() !== null || !(await dm.isChecked('#showKnown'))) throw new Error('as Act I begins the TV should list nobody yet, with the DM\'s switch on: ' + await knownOnTv());
  ok('as Act I begins the TV lists nobody the party has met yet, and the DM\'s Show known characters switch starts on');

  // ---- "Each player picks a game": one button puts the festival's five games on every phone, and each player
  // chooses their own. Sam arm-wrestles (20 + 5 against 14) and wins a free meal; Alex charms the crowd (a 20) and wins
  // a few coins, which are 3 gold on Moss's own sheet. Prizes are theirs to keep.
  // What people say and what the app does are folded on the steps the DM isn't running, and open on the one they are
  const folded = () => dm.evaluate(() => ({ games: document.querySelector('#p1 [data-step="1.3"] details.appn').open, snik: document.querySelector('#p1 [data-step="1.6"] details.saybox').open, now: document.querySelector('#p1 .stepc.now').dataset.step }));
  const fold0 = await folded();
  if (fold0.now !== '1.1' || fold0.games || fold0.snik) throw new Error('extras on steps that aren\'t current should start folded: ' + JSON.stringify(fold0));
  await dm.click('#p1 [data-pick]');
  const fold1 = await folded();
  if (fold1.now !== '1.3' || !fold1.games || fold1.snik) throw new Error('the step being run should open its extras: ' + JSON.stringify(fold1));
  for (const p of [sam, alex]) await p.waitForFunction(() => document.querySelectorAll('.preq:not([hidden]) .popts [data-opt]').length === 5);
  const games = await sam.$$eval('.preq .popts [data-opt]', l => l.map(b => b.textContent));
  if (!/Archery game/.test(games[0]) || !/Arm-wrestling.*Athletics.*\+ 5/.test(games[1]) || !/Win a free meal at the inn/.test(games[1]) || !/Pie-eating contest/.test(games[2]) || !/Old Bram's riddle/.test(games[3]) || !/Charm the crowd/.test(games[4]) || /\d+ or more/.test(games.join())) throw new Error('each game should show this hero\'s bonus and its prize, and keep its DC to the DM: ' + games.join(' | '));
  await force(sam, 19); await sam.locator('.preq [data-opt]', { hasText: 'Arm-wrestling' }).click(); await force(sam, null);
  await sam.waitForFunction(() => { const c = document.querySelector('.pres:not([hidden])'); return c && c.classList.contains('ok') && /Arm-wrestling/.test(c.textContent) && /You win a free meal at the inn\. It's under Story, What you carry/.test(c.querySelector('.win')?.textContent || ''); });
  await dm.waitForFunction(() => /Asking: Festival games/.test(document.querySelector('#reqNow')?.textContent || '') && /Maren Holt\s*Arm-wrestling/.test(document.querySelector('#reqNow li.ok')?.textContent || '') && document.querySelectorAll('#reqNow li.wait').length === 1);
  await force(alex, 19); await alex.locator('.preq [data-opt]', { hasText: 'Charm the crowd' }).click(); await force(alex, null);
  await dm.waitForFunction(() => /Result: Festival games/.test(document.querySelector('#reqNow')?.textContent || '') && /Everyone wins: Maren Holt \(Arm-wrestling\), Moss \(Charm the crowd\)/.test(document.querySelector('#reqNow .verdict')?.textContent || ''));
  if (!/Everyone wins/.test(await dm.textContent('#p1 [data-rres-pick]:not([hidden])')) || await sam.locator('.preq:not([hidden])').count()) throw new Error('the result should show under the button that asked, and the phones\' cards should close');
  ok('"each player picks a game": one button puts all five on every phone with that hero\'s bonus and the prize; Sam arm-wrestles, Alex charms the crowd, and the DM reads who played what and who won');
  // The prizes are real. The winners are named on the TV; Sam's free meal is under What you carry on Sam's phone only;
  // Alex's coins are 3 gold on Moss's own sheet; the DM sees who won what.
  await tv.waitForFunction(() => { const m = document.querySelector('.tvmoment.pass:not([hidden])'); return m && /The winners!/.test(m.textContent) && /Maren Holt: a free meal at the inn/.test(m.textContent) && /Moss: a few coins from the crowd/.test(m.textContent); }, null, { timeout: 8000 });
  if (!/You win 3 gold: it's on your sheet/.test(await alex.textContent('.pres .win'))) throw new Error('the coins should say they are gold on the sheet: ' + await alex.textContent('.pres'));
  await alex.click('.pres .nx');                                          // the result card is over the hero's banner until it is closed
  await alex.click('.youc [data-sheet]');                                 // Moss's own sheet: a druid starts with 5 gold
  await alex.waitForFunction(() => document.querySelector('.cpanel [data-f="gold"]')?.value === '8');
  await alex.click('#pt-me');
  await sam.waitForSelector('.pnew:not([hidden])');
  if (!/A free meal at the inn/.test(await sam.textContent('.pnew'))) throw new Error('a prize should be announced like anything else the hero finds: ' + await sam.textContent('.pnew'));
  await sam.click('.pnew [data-see]');
  await sam.waitForFunction(() => /A free meal at the inn/.test(document.querySelector('.gear .item.prize')?.textContent || '') && /won at Arm-wrestling/.test(document.querySelector('.gear .item.prize')?.textContent || ''));
  if (await alex.evaluate(() => /free meal/.test(document.querySelector('.gear')?.textContent || ''))) throw new Error('a prize belongs to the hero who won it, not the party');
  await sam.click('#pt-me');
  if (!/wins a free meal at the inn/.test(await dm.textContent('#reqNow')) || !/won a free meal at the inn/.test(await dm.locator('.tparty .pm', { hasText: 'Maren Holt' }).textContent())) throw new Error('the DM should see who won what: ' + await dm.textContent('#reqNow'));
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  ok('festival prizes are real: the TV names the winners, Sam\'s free meal is announced and kept under What you carry on Sam\'s phone alone, Alex\'s coins are 3 gold on Moss\'s own sheet, and the DM sees who won what');

  // ---- Tamsin's stall (#17). The DM gives everyone the festival purse and sells Maren a potion from the Sell dialog:
  // the price comes off the gold on her sheet, her phone follows, one each, and Undo puts the money and potion back.
  const rowSays = (hero, re) => until(dm, ([h, r]) => [...document.querySelectorAll('.tparty .pm')].some(x => x.textContent.includes(h) && new RegExp(r).test(x.textContent)), [hero, re]);
  const potSays = (p, n, money) => until(p, ([n, money]) => (document.querySelector('#mePot .potn')?.textContent || '').startsWith(n) && (document.querySelector('#mePot .potpurse')?.textContent || '').includes(`Money on your sheet: ${money}.`), [n, money]);
  await rowSays('Maren Holt', '1 potion · 10 gp'); await rowSays('Moss', '1 potion · 8 gp');
  await potSays(sam, '1 potion of healing', '10 gp');
  if (shopArt.some(x => ['Sam', 'Alex', 'tv'].includes(x.name))) throw new Error('shop item art was fetched before a purchase: ' + JSON.stringify(shopArt));
  if (/item\.(rope|cheese|seeds|healer|caltrops|torch|charm)(?=[.-])/.test(readFileSync(new URL('../../dist/sw.js', import.meta.url), 'utf8'))) throw new Error('shop item art is in the precache');
  await dm.click('#cParty [data-shop]');
  await dm.waitForSelector('dialog.selldlg[open]');
  if (await dm.textContent('#sellT') !== 'Widow Tamsin\'s stall') throw new Error('Sell should open on Tamsin\'s stall: ' + await dm.textContent('#sellT'));
  await dm.click('.selldlg [data-spurse]');
  await rowSays('Maren Holt', '1 potion · 25 gp'); await rowSays('Moss', '1 potion · 23 gp');
  if (!(await dm.locator('.selldlg [data-spurse]').isDisabled())) throw new Error('the festival purse is once per hero');
  await dm.locator('.selldlg [data-swho]', { hasText: 'Maren Holt' }).click();
  const potBtn = dm.locator('.selldlg [data-sbuy]', { hasText: 'Potion of healing' });
  await potBtn.click();
  await until(dm, () => /Sold Potion of healing to Maren Holt\. Maren Holt has 10 gp left and 2 potions\./.test(document.querySelector('.selldlg .sellsay')?.textContent || ''));
  if (!(await potBtn.isDisabled()) || !/One each: Maren Holt has had theirs/.test(await dm.textContent('.selldlg .sellitems'))) throw new Error('a potion from Tamsin is one each');
  await potSays(sam, '2 potions of healing', '10 gp');
  if (!/Bought: Potion of healing\./.test(await sam.textContent('#mePot .potpurse'))) throw new Error('the phone should list what was bought');
  await dm.locator('dialog.selldlg').screenshot({ path: SHOTS + 'dm-sell.png' });
  await dm.click('.selldlg [data-sundo]');
  await potSays(sam, '1 potion of healing', '25 gp');
  await rowSays('Maren Holt', '1 potion · 25 gp');
  await potBtn.click();                                                    // she buys it after all
  await potSays(sam, '2 potions of healing', '10 gp');
  // Hobb's room is 5 silver: Moss pays with a gold piece and gets 5 silver back.
  await dm.click('.selldlg [data-sshop="inn"]');
  if (await dm.textContent('#sellT') !== 'The Fen-Edge Kitchen') throw new Error('the shop buttons should switch to the inn');
  await dm.locator('.selldlg [data-swho]', { hasText: 'Moss' }).click();
  await dm.locator('.selldlg [data-sbuy]', { hasText: 'A room for the night' }).click();
  await potSays(alex, '1 potion of healing', '22 gp 5 sp');
  await alex.click('.youc [data-sheet]');
  await alex.waitForFunction(() => document.querySelector('.cpanel [data-f="gold"]')?.value === '22' && document.querySelector('.cpanel [data-f="sp"]')?.value === '5');
  await alex.click('#pt-me');
  await dm.click('.selldlg [data-sshop="stall"]');
  await dm.locator('.selldlg [data-swho]', { hasText: 'Moss' }).click();
  await dm.locator('.selldlg [data-sbuy]', { hasText: 'Bag of seeds and dried berries' }).click();
  await potSays(alex, '1 potion of healing', '22 gp 3 sp');
  await alex.click('#pt-story'); await alex.click('.ssub [data-sub="things"]');
  await alex.waitForFunction(() => [...document.querySelectorAll('.gear .item.bought img.itempic')].some(i => /item\.seeds/.test(i.src) && i.naturalWidth > 0));
  if (!/Bag of seeds and dried berries/.test(await alex.textContent('.gear .item.bought'))) throw new Error('Moss should carry the purchased seeds');
  if (/A room for the night/.test(await alex.textContent('.gear'))) throw new Error('a paid room is not carried gear');
  await sam.click('#pt-story'); await sam.click('.ssub [data-sub="things"]');
  await sam.waitForSelector('.gear .scroll');
  if (/Bag of seeds and dried berries/.test(await sam.textContent('.gear'))) throw new Error('Maren should not carry Moss’s seeds');
  // Her bought potion is counted on her sheet, not listed as carried gear.
  if (await sam.locator('.gear .item.bought').count()) throw new Error('Maren\'s bought potion should not be a carried item: ' + await sam.textContent('.gear'));
  if (!shopArt.some(x => x.name === 'Alex' && x.slot === 'seeds')) throw new Error('the seeds picture did not load on Moss’s phone');
  await shot(alex, 'phone-shop-seeds');
  await alex.click('#pt-me'); await sam.click('#pt-me');
  await dm.click('.selldlg .sellfoot .pri');
  await dm.waitForSelector('dialog.selldlg', { state: 'hidden' });
  ok('the DM sells from Tamsin\'s stall: the festival purse once each, a potion for Maren off the 25 gold on her sheet (one each, her phone shows 2 potions and 10 gp), Undo puts both back, and Hobb\'s 5-silver room gives Moss change in silver');
  ok('shop art stays off phones and the precache before purchase; Moss’s bought seeds appear with a loaded picture only in his carried items, and neither the inn room nor Maren’s bought potion is listed as gear');

  // ---- A potion drunk on a phone (#17): Maren is hurt, Sam taps Drink, and the DM's device heals 2d4 + 2 at once,
  // takes the potion and offers Undo, which gives it back.
  const rowHp = (hero, v) => until(dm, ([h, v]) => [...document.querySelectorAll('.tparty .pm')].some(x => x.textContent.includes(h) && x.querySelector('.hpb b')?.textContent === v), [hero, v]);
  const marenPm = () => dm.locator('.tparty .pm', { hasText: 'Maren Holt' });
  await pad(marenPm(), 9, 'dmg');
  await rowHp('Maren Holt', '19');
  await until(sam, () => /Out of a fight you can drink one at any time/.test(document.querySelector('#mePot .potwhy')?.textContent || '') && !document.querySelector('#mePot [data-drink=""]').disabled);
  await sam.click('#mePot [data-drink=""]');
  await until(dm, () => /Maren Holt drank a potion: rolled \d+, healed \d+/.test(document.querySelector('.cktoast .msg')?.textContent || ''));
  const [, potRoll, potHeal] = (await dm.textContent('.cktoast .msg')).match(/rolled (\d+), healed (\d+)/).map(Number);
  if (potRoll < 4 || potRoll > 10) throw new Error('a potion heals 2d4 + 2: ' + potRoll);
  // Maren's maximum is 28, so a roll of 10 brings back 9 (#46).
  if (potHeal !== Math.min(potRoll, 28 - 19)) throw new Error(`a potion rolled ${potRoll} on 19/28 should heal ${Math.min(potRoll, 9)}, not ${potHeal}`);
  await rowHp('Maren Holt', String(19 + potHeal));
  await potSays(sam, '1 potion of healing', '10 gp');
  await sam.locator('#mePot').scrollIntoViewIfNeeded();
  await sam.waitForFunction(() => document.querySelector('#mePot img[src*="/assets/item.potion-"]')?.naturalWidth > 0);
  await shot(sam, 'player-potions');
  ok('the potion picture loads on the phone’s Me tab in Act I');
  await dm.click('.cktoast .tundo');
  await rowHp('Maren Holt', '19');
  await potSays(sam, '2 potions of healing', '10 gp');
  await rowSays('Maren Holt', '2 potions · 10 gp');
  await pad(marenPm(), 9, 'heal');
  await rowHp('Maren Holt', '28');
  await sam.evaluate(() => scrollTo(0, 0));
  ok(`a potion drunk on a phone: Sam taps Drink and Maren heals ${potHeal} (rolled ${potRoll} on 2d4 + 2, up to her maximum) at once, her count drops to 1, and the DM's Undo gives back the hit points and the potion`);

  // Act I on a phone: each face, item and handout not revealed yet, and the tower, is one "Not discovered yet" block
  // with no name or picture, and their words aren't in anything the phone has downloaded.
  await sam.click('#pt-story'); await sam.click('.ssub [data-sub="faces"]');
  await sam.waitForSelector('.faces .undiscovered');
  const act1 = await sam.evaluate(() => ({
    faces: [...document.querySelectorAll('.faces > *')].map(e => e.classList.contains('undiscovered') ? `? ${e.textContent.trim()} ${e.querySelectorAll('img, svg').length}` : e.dataset.face),
    faceText: document.querySelector('.faces').textContent,
    tower: [document.querySelectorAll('#towerSec .undiscovered').length, document.querySelectorAll('#towerSec .floors li, #towerSec .tw').length, document.querySelector('#towerSec').textContent],
    things: [document.querySelectorAll('.gear .undiscovered').length, document.querySelectorAll('.handouts .undiscovered').length],
    page: document.documentElement.outerHTML
  }));
  if (act1.faces.join() !== Array(7).fill('? Not discovered yet 0').join() || /Bram|Snik|Tamsin|Pip|Hobb|Cinder|Morwen|not met/.test(act1.faceText)) throw new Error('hidden faces should each be a bare "Not discovered yet": ' + act1.faces.join(' | '));
  if (act1.tower[0] !== 1 || act1.tower[1] !== 0 || /Act III|floor|front door/i.test(act1.tower[2])) throw new Error('the hidden tower should be the placeholder alone, with no floors or hint: ' + act1.tower.join(' | '));
  if (act1.things.join() !== '6,1') throw new Error('the six items (the potion is known from the start) and the diary should be placeholders at Act I: ' + act1.things);
  if (/morwen|silhouette|two places at supper|face\.(pip|cinder)|handout\.|ending\./i.test(act1.page)) throw new Error('the phone\'s page should hold nothing the DM hasn\'t revealed');
  const leaks = await sam.evaluate(async secret => {
    const js = [...new Set(performance.getEntriesByType('resource').map(e => e.name).filter(u => /\.js(\?|$)/.test(u)))];
    const hits = [];
    for (const u of js) { const t = (await (await fetch(u)).text()).toLowerCase(); for (const m of secret) if (t.includes(m)) hits.push(`${u.split('/').pop()}: ${m}`); }
    return { n: js.length, hits };
  }, SECRET);
  if (leaks.n < 3 || leaks.hits.length) throw new Error(`the phone's code should hold no unrevealed text (${leaks.n} scripts): ${leaks.hits.join(', ')}`);
  if (['Sam', 'Alex', 'tv'].some(name => hobbArt.has(name)) || /face\.hobb\./i.test(act1.page)) throw new Error(`Hobb's pictures reached a player or the TV in Act I: ${[...hobbArt].join(', ')}`);
  if (itemArt.some(x => ['Sam', 'Alex', 'tv'].includes(x.name))) throw new Error('the drawing or badge was fetched before the DM showed it: ' + JSON.stringify(itemArt));
  await sam.click('#pt-me');
  ok(`Act I on a phone: the seven faces not met yet, the tower, six items (Bram's message, Tamsin's price list, the child's drawing and the apprentice badge among them) and the diary are each "Not discovered yet", with no name, picture or hint, and none of their words are in the ${leaks.n} scripts the phone loaded. Neither phone nor the TV fetches Hobb's pictures`);
  // …nor in anything the app downloads to keep for offline play (the service worker's precache list), apart from
  // DM-only chunks (dm-*), which phones skip. The players' manual (help-*) is in that list and is checked too.
  const precached = [...readFileSync(new URL('../../dist/sw.js', import.meta.url), 'utf8').matchAll(/url:"([^"]+)"/g)].map(m => m[1]);
  if (precached.some(u => /face\.hobb\./.test(u))) throw new Error('Hobb’s pictures are in the up-front download');
  if (precached.some(u => /item\.(drawing|badge)(?=[.-])/.test(u))) throw new Error('the drawing or badge is in the precache');
  if (precached.some(u => /tower\.floor\.\d(?=[.-])/.test(u))) throw new Error('tower floor pictures are in the precache');
  const offline = precached.filter(u => /\.(js|css|html|svg|json|webmanifest)$/.test(u) && !/^dm-/.test(u.split('/').pop()));
  const kept = offline.flatMap(u => { const t = readFileSync(new URL('../../dist/' + u, import.meta.url), 'utf8').toLowerCase(); return SECRET.filter(m => t.includes(m)).map(m => `${u}: ${m}`); });
  if (offline.length < 10 || kept.length) throw new Error(`the offline download should hold no unrevealed text (${offline.length} files): ${kept.join(', ')}`);
  ok(`none of it is in the ${offline.length} files every device keeps for offline play either`);

  // DM moves to Act II: map moves on every device
  await dm.click('.dmbar .mini-acts button[data-a="2"]');
  await sam.waitForFunction(() => document.querySelector('.navAct')?.textContent === 'Act II');
  await tv.waitForFunction(() => /Mistwood/.test(document.querySelector('.tvact h2')?.textContent || ''));
  ok('Act II reaches the player and the TV');
  // Act II, in story order: moving on brings Bram's gifts, and the people met in Act I (had the DM not shown them as it
  // happened). Pip, Hobb and the tower each wait for their own step.
  await sam.waitForSelector('.pnew:not([hidden])');
  const news = await sam.textContent('.pnew');
  if (!/Ember Shard/.test(news) || !/Old Bram/.test(news) || /Pip|Hobb|crooked tower/.test(news)) throw new Error('the phone should announce the Ember Shard and the people met in Act I, and not Pip, Hobb or the tower: ' + news);
  if ((await sam.evaluate(() => window.__buzz.length)) < 1) throw new Error('the phone should buzz when something new is found');
  await sam.click('.pnew [data-see]');
  await sam.waitForSelector('.gear .item');
  await sam.waitForSelector('.pnew', { state: 'hidden' });
  if (!(await sam.locator('.ssub [data-sub="faces"].new').count()) || await sam.locator('.ssub [data-sub="tower"].new').count()) throw new Error('Faces should be marked new until opened, and the tower not at all');
  await sam.click('.ssub [data-sub="faces"]');
  await sam.waitForSelector('.face[data-face="bram"]');
  const unmet = () => sam.locator('.faces .undiscovered').count();
  if (await unmet() !== 4) throw new Error('Pip, Hobb, Cinder and Morwen should still be "Not discovered yet": ' + await unmet());
  // The party meets Pip: the DM shows him (his step's Show button, or here the Spotlight's, which leaves the run sheet
  // where it is), which reveals him and puts him on the TV. Hobb waits for the inn.
  const tapStep = sel => dm.evaluate(sel => document.querySelector(sel).click(), sel);
  await tapStep('#spotChips [data-spot="face:pip"]');
  await sam.waitForSelector('.face[data-face="pip"]');
  if (await unmet() !== 3 || await sam.locator('.face[data-face="hobb"]').count()) throw new Error('Pip\'s step should show Pip and nobody else');
  await tapStep('#spotChips [data-spot="face:hobb"]');
  await sam.waitForFunction(() => document.querySelector('.face[data-face="hobb"] img[src*="/assets/face.hobb.portrait-"]')?.naturalWidth > 0);
  if (await unmet() !== 2) throw new Error('Cinder and Morwen should still be "Not discovered yet"');
  await sam.click('.ssub [data-sub="tower"]');
  if (!(await sam.locator('#towerSec .undiscovered').count()) || await sam.locator('#towerSec .floors li').count()) throw new Error('the tower should stay "Not discovered yet" in Act II');
  await sam.click('#pt-me');
  ok('Act II, in story order: moving on brings the Ember Shard and the people met in Act I; Pip joins only when the DM shows him on his step, then Hobb on his; Cinder, Morwen and the tower stay "Not discovered yet"');
  // On the TV, the people met so far, and nobody else; the Ember Shard, the Hymn and the tower never.
  await tapStep('#spotChips [data-spotoff]');
  await until(tv, () => /Hobb Reedly/.test(document.querySelector('.tvknown:not([hidden])')?.textContent || ''));
  const met2 = await knownOnTv();
  // Hobb, shown last, is at the front ("Just now"); then the rest in the order they were met.
  if (met2 !== 'People you\'ve met / Hobb Reedly / Old Bram / Snik / Widow Tamsin / Pip') throw new Error('in Act II the TV should list only Hobb Reedly (just shown), Old Bram, Snik, Widow Tamsin and Pip: ' + met2);
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });   // after the act's title card
  await tv.waitForFunction(() => ['tamsin', 'hobb'].every(id => document.querySelector(`.tvknown .av img[src*="/assets/face.${id}.avatar-"]`)?.naturalWidth > 0));
  await shot(tv, 'tv-known');
  await dm.click('#showKnown');
  await until(tv, () => document.querySelector('.tvknown').hidden);
  if (await dm.isChecked('#showKnown')) throw new Error('the switch should be off once tapped');
  await dm.click('#showKnown');
  await until(tv, () => !document.querySelector('.tvknown').hidden);
  await dm.locator('#cTv').screenshot({ path: SHOTS + 'dm-tv-switches.png' });
  await view('live');
  ok('Act II: the TV\'s People you\'ve met lists Old Bram, Snik, Widow Tamsin, Pip and Hobb and nothing else (no Ember Shard, Hymn or tower, nobody not met yet), and the DM\'s Show known characters switch hides it and brings it back');
  // What players can see: the DM shows a place on the map early and the tower early with its top floor hidden, and
  // Act default puts both back. Each switch says in words what it is doing; the phone and the TV follow, and get nothing else.
  const place = p => p.evaluate(() => [...document.querySelectorAll('.lbl:not(.off)')].map(l => l.dataset.l).join());
  const revSays = k => dm.evaluate(k => { const r = document.querySelector(`[data-revrow="${k}"]`); return `${r.querySelector('.revsw').getAttribute('aria-pressed')} ${r.querySelector('.revst').textContent} ${r.querySelector('.revreset').hidden ? '' : 'reset'}`.trim(); }, k);
  await until(sam, () => [...document.querySelectorAll('.lbl:not(.off)')].map(l => l.dataset.l).join() === 'thornwick,mistwood');
  if (await place(tv) !== 'thornwick,mistwood') throw new Error('in Act II the TV map should name only Thornwick and the Mistwood until the party has met the wolves and the inn: ' + await place(tv));
  if (await tv.locator('.tvmapbox .maptower image').count() || await sam.locator('.mapbox .maptower image').count()) throw new Error('the tower should not be on the map before Act III, like its floors');
  if (await revSays('label:fen') !== 'false Hidden, follows the act: from Act III') throw new Error('the Hollow Fen should say it follows the act: ' + await revSays('label:fen'));
  if (await revSays('floor:4') !== 'false Hidden, follows the act: from Act IV') throw new Error('the top floor should say it follows the act: ' + await revSays('floor:4'));
  if (floorArt.some(x => ['Sam', 'Alex', 'tv'].includes(x.name))) throw new Error('a tower floor picture was fetched before its floor was shown: ' + JSON.stringify(floorArt));
  await dm.click('[data-rev="floor:2"]');
  await sam.click('#pt-story'); await sam.click('.ssub [data-sub="tower"]');
  await sam.waitForFunction(() => [...document.querySelectorAll('#towerSec .floors img.floorpic')].some(i => /tower\.floor\.2/.test(i.src) && i.naturalWidth > 0));
  const oneFloor = await sam.evaluate(() => ({ visible: document.querySelectorAll('#towerSec .floors li:not(.hid)').length, hidden: document.querySelectorAll('#towerSec .floors li.hid').length, pictures: [...document.querySelectorAll('#towerSec .floors img.floorpic')].map(i => i.src), cut: !!document.querySelector('#towerSec img[src*="tower.cutaway"], #towerSec img[data-src*="tower.cutaway"]') }));
  if (oneFloor.visible !== 1 || oneFloor.hidden !== 2 || oneFloor.pictures.length !== 1 || oneFloor.cut || floorArt.some(x => ['Sam', 'Alex', 'tv'].includes(x.name) && x.floor !== 2)) throw new Error('one revealed floor should show only its own picture: ' + JSON.stringify({ oneFloor, floorArt }));
  await sam.locator('#towerSec .floors img.floorpic').evaluate(i => i.closest('li').scrollIntoView({ block: 'center' }));
  await shot(sam, 'phone-tower-one-floor');
  await dm.click('[data-revreset="floor:2"]');
  await sam.waitForSelector('#towerSec .undiscovered');
  await sam.click('#pt-me');
  ok('one tower floor revealed from What players can see loads only its picture on the phone; the others stay undiscovered, and no floor art is fetched early or precached');
  await dm.click('[data-rev="label:fen"]');
  await dm.click('[data-revfloors="1"]');
  await dm.click('[data-rev="floor:4"]');
  if (await revSays('label:fen') !== 'true Shown, set by you; the act would hide it reset' || await revSays('floor:4') !== 'false Hidden, set by you, same as the act reset') throw new Error('a switch the DM set should say so, with Act default: ' + await revSays('label:fen') + ' / ' + await revSays('floor:4'));
  await until(sam, () => [...document.querySelectorAll('.lbl:not(.off)')].some(l => l.dataset.l === 'fen' && l.textContent === 'The Hollow Fen') && document.querySelectorAll('#towerSec .floors li:not(.hid)').length === 3 && document.querySelectorAll('#towerSec .floors li.hid').length === 1);
  await until(tv, () => [...document.querySelectorAll('.lbl:not(.off)')].some(l => l.dataset.l === 'fen'));
  const partly = await sam.evaluate(() => ({ text: document.querySelector('#towerSec').textContent, open: !!document.querySelector('#towerSec .towerart.open'), cut: !!document.querySelector('#towerSec img[src*="tower.cutaway"], #towerSec img[data-src*="tower.cutaway"]'), top: document.querySelector('#towerSec .floors li').className }));
  if (/The top room|glows behind the door/.test(partly.text) || partly.open || partly.cut || !/Not discovered yet/.test(partly.text) || partly.top !== 'hid') throw new Error('a hidden top floor should be "Not discovered yet" above the others, with the drawing still in the mist: ' + JSON.stringify(partly));
  await dm.click('[data-revreset="label:fen"]');
  await dm.click('[data-revfloors=""]');
  if (await revSays('label:fen') !== 'false Hidden, follows the act: from Act III' || await revSays('floor:4') !== 'false Hidden, follows the act: from Act IV') throw new Error('Act default should hand each switch back to the act: ' + await revSays('label:fen') + ' / ' + await revSays('floor:4'));
  await until(sam, () => [...document.querySelectorAll('.lbl')].map(l => l.dataset.l).join() === 'thornwick,mistwood' && !document.querySelector('#towerSec .floors li') && !!document.querySelector('#towerSec .undiscovered'));
  await until(tv, () => [...document.querySelectorAll('.lbl')].map(l => l.dataset.l).join() === 'thornwick,mistwood');
  // Pip and Hobb were shown by the DM on their steps, so their switches say so.
  if (await revSays('face:pip') !== 'true Shown, set by you; the act would hide it reset') throw new Error('Pip\'s switch should say the DM showed him: ' + await revSays('face:pip'));
  await view('live');                                                     // back where the DM was
  ok('What players can see: the DM shows the Hollow Fen early and the tower with its top floor hidden, each switch says so in words with Act default beside it, the phone and the TV follow (the top floor becomes "Not discovered yet", above the rest), and Act default puts both back');

  // Read-aloud text from the DM guide to the TV
  await dm.click('#p2 .ontv');
  await tv.waitForFunction(() => /Ember Shard throws a circle/.test(document.querySelector('.tvnar')?.textContent || ''));
  await sam.waitForSelector('.pnar:not([hidden])');
  ok('"Show on TV" puts read-aloud text on the TV and phones');

  // The DM's run sheet: the button says it's on the TV, ticking a step moves "You are here" on, and Guide jumps to it
  if (!/On the TV/.test(await dm.textContent('#p2 .ontv'))) throw new Error('the read-aloud button should say it is on the TV');
  if (await dm.$eval('#p2 .stepc.now', li => li.dataset.step) !== '2.1') throw new Error('Act II should start at step 1');
  await dm.click('#p2 [data-tick="2.1"]');
  await dm.waitForFunction(() => document.querySelector('#p2 .stepc.now')?.dataset.step === '2.2' && /1\/4/.test(document.querySelector('#t2')?.textContent || ''));
  await dm.evaluate(() => scrollTo(0, 0));
  await dm.click('[data-guidenow]');
  await dm.waitForFunction(() => { const r = document.querySelector('#p2 .stepc.now')?.getBoundingClientRect(); return r && r.top >= 0 && r.top < innerHeight; });
  ok('the run sheet: ticking Act II step 1 moves "You are here" to Meet Pip, and You are here jumps to it');
  // The cockpit: the step and the live table are on screen together, and the strip says what the TV is showing
  const together = await dm.evaluate(() => {
    const inView = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
    return inView(document.querySelector('#p2 .stepc.now')) && inView(document.querySelector('.tparty .pm')) && document.documentElement.scrollHeight <= innerHeight;
  });
  if (!together) throw new Error('the current step and the party should be on screen together, with no page scroll');
  if (!/Into the Mistwood/.test(await dm.textContent('.tvnow'))) throw new Error('the On the TV strip should name the read-aloud: ' + await dm.textContent('.tvnow'));
  ok('the cockpit shows the current step beside the party with no page scrolling, and "On the TV" names the read-aloud');
  // Everyone the party meets has something to say: Pip's line goes on the TV in his name. The heroes were kind to
  // him, so the DM marks him a friend; that comes back in the last fight.
  await dm.locator('#p2 .saybox .sayl', { hasText: 'News first' }).locator('.ontv').click();
  await tv.waitForFunction(() => document.querySelector('.tvnar:not([hidden]) .k')?.textContent === 'Pip' && /News first, cheese second/.test(document.querySelector('.tvnar')?.textContent || ''));
  await dm.click('#p2 [data-bond="pip"]');
  await dm.waitForFunction(() => document.querySelector('#p2 [data-bond="pip"]').getAttribute('aria-pressed') === 'true');
  await dm.keyboard.press('/');
  await dm.waitForSelector('dialog.ckpal[open]');
  await dm.keyboard.type('into the mistwood');
  await dm.keyboard.press('Enter');
  await tv.waitForFunction(() => /Ember Shard throws a circle/.test(document.querySelector('.tvnar')?.textContent || ''));
  ok('Pip speaks: one of his lines goes on the TV under his name, and the DM marks him a friend of the party');
  await shot(tv, 'tv-narration');

  // The Me tab: a hero's own rolls are one tap, with the bonus from the sheet, and hit points are right there
  const meFits = await sam.evaluate(() => {
    const r = document.querySelector('#meAtk').getBoundingClientRect();
    const small = [...document.querySelectorAll('button, a[href], input, select, summary')].filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && !(el.matches('input[type=checkbox]') && el.closest('label')) && (b.width < 43.5 || b.height < 43.5); });
    return { atkInView: r.top < innerHeight - 58, chips: [...document.querySelectorAll('#meRoll [data-rk]')].map(b => b.textContent), small: small.length, wide: document.documentElement.scrollWidth - innerWidth };
  });
  if (!meFits.atkInView || meFits.small || meFits.wide > 0 || !meFits.chips.some(c => /Athletics\+5/.test(c)) || !meFits.chips.some(c => /Initiative\+2/.test(c))) throw new Error('Me tab: ' + JSON.stringify(meFits));
  await force(sam, 9);
  await sam.click('#meRoll [data-rk="skill:Athletics"]');
  await force(sam, null);
  await sam.waitForFunction(() => /15/.test(document.querySelector('.pres .rbig')?.textContent || '') && /Athletics/.test(document.querySelector('.pres')?.textContent || ''));
  // Every roll lands in the DM's live column, beside the guide: nothing to open
  await dm.waitForFunction(() => [...document.querySelectorAll('#cRolls .rolls li')].some(li => /Maren Holt/.test(li.textContent) && /Athletics/.test(li.textContent) && li.querySelector('.rt')?.textContent === '15'));
  if (!(await dm.locator('#cRolls').isVisible()) || !(await dm.locator('.ckguide').isVisible())) throw new Error('the rolls should be on screen beside the guide');
  await sam.click('.mehprow [data-hp="-1"]');
  await dm.waitForFunction(() => [...document.querySelectorAll('.tparty .pm')].some(x => /Maren/.test(x.textContent) && x.querySelector('.hpb b')?.textContent === '27'));
  await sam.click('.mehprow [data-hp="1"]');
  await dm.waitForFunction(() => [...document.querySelectorAll('.tparty .pm')].some(x => /Maren/.test(x.textContent) && x.querySelector('.hpb b')?.textContent === '28'));
  ok('the Me tab has hit points, the hero\'s best rolls and attacks on one screen: Athletics rolls d20 + 5 = 15 in one tap, and -1 / +1 reach the DM');
  // Armour, speed and initiative sit together under the hit points, from Maren's sheet
  const meStats = await sam.evaluate(() => { const el = document.querySelector('#playMe .mestats'), r = el.getBoundingClientRect(), hp = document.querySelector('.mehprow').getBoundingClientRect(); return { boxes: [...el.children].map(d => d.textContent), below: r.top >= hp.bottom - 1 && r.top - hp.bottom < 20, inView: r.bottom <= innerHeight - 58 }; });
  if (meStats.boxes.join(' / ') !== '18Armour / 30 ftSpeed / +2Initiative' || !meStats.below || !meStats.inView) throw new Error('Me tab stats: ' + JSON.stringify(meStats));
  ok('the Me tab shows Maren\'s Armour 18, Speed 30 ft and Initiative +2 together, just under her hit points');
  // How to play: what a turn is, open on Me until the hero's first fight
  const how = await sam.evaluate(() => { const d = document.querySelector('#playMe details.mehow'); return d && { open: d.open, text: d.textContent.replace(/\s+/g, ' ').trim(), after: !!(document.querySelector('#meAtk').compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING) }; });
  if (!how || !how.open || !how.after || !/^How to play On your turn: move up to your speed .* one action: attack, cast a spell, drink a potion, Help a friend, Dash or Dodge .* bonus action only if your sheet has one\. At 0 hit points you're unconscious, not dead: .* Nobody dies tonight: 3 failures and you're out cold until the fight ends\. .*$/.test(how.text)) throw new Error('How to play on Me: ' + JSON.stringify(how));
  await sam.locator('#playMe details.mehow').screenshot({ path: SHOTS + 'player-howto.png' });
  ok('the Me tab has How to play under the attacks, open before the first fight: move, one action, a bonus action if the sheet has one, and at 0 hit points nobody dies tonight');

  // Text size: Larger scales the whole screen without anything falling off it
  await sam.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await sam.click('.tsize [data-tz="1.3"]');
  const big = await sam.evaluate(() => { const r = document.querySelector('.ptabs').getBoundingClientRect(), h = document.querySelector('.mehpv b').getBoundingClientRect().height; return { zoom: getComputedStyle(document.querySelector('#app')).zoom, wide: Math.round(document.documentElement.scrollWidth - innerWidth), tabs: r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, h: Math.round(h) }; });
  await sam.click('.tsize [data-tz="1"]');
  const normalH = await sam.evaluate(() => { scrollTo(0, 0); return Math.round(document.querySelector('.mehpv b').getBoundingClientRect().height); });
  if (big.zoom !== '1.3' || big.wide > 0 || !big.tabs || big.h <= normalH) throw new Error('text size Larger: ' + JSON.stringify({ big, normalH }));
  ok('the text-size setting makes everything 30% larger on a phone with nothing wider than the screen and the tabs still in place');

  // The Book tab's roller: the bonus starts at 0, and typed dice like 2d6+3 roll every die and go to the table
  await sam.click('[data-ptab="book"]');
  await sam.locator('#expr').scrollIntoViewIfNeeded();
  if ((await sam.inputValue('#mod')) !== '0') throw new Error('the Book-tab bonus should start at 0');
  await sam.click('.step [data-step="-1"]');
  if ((await sam.inputValue('#mod')) !== '-1' || (await sam.textContent('#modSay')) !== 'Bonus −1') throw new Error('the − button should take the bonus below 0 and say so to a screen reader');
  await sam.fill('#expr', 'two d six');
  await sam.click('#dice .go');
  if ((await sam.getAttribute('#expr', 'aria-invalid')) !== 'true' || !/2d6\+3/.test(await sam.textContent('#exprHint'))) throw new Error('nonsense dice should be refused with an example');
  await sam.fill('#expr', '2d6+3');
  await sam.click('#dice [data-m="a"]');                                                      // advantage is for one d20 only
  await force(sam, 2); await sam.press('#expr', 'Enter'); await force(sam, null);          // every d6 shows 3
  if ((await sam.textContent('#dice .big')) !== '9' || (await sam.textContent('#dice .how')) !== '2d6 rolled 3 + 3, plus 3') throw new Error('typed roll on the phone: ' + await sam.textContent('#dice .res'));
  if ((await sam.getAttribute('#dice [data-m="n"]', 'aria-pressed')) !== 'true' || !/single d20/.test(await sam.textContent('#exprHint'))) throw new Error('advantage on 2d6 should fall back to a normal roll and say why');
  await dm.waitForFunction(() => [...document.querySelectorAll('#cRolls .rolls li')].some(li => /Maren Holt/.test(li.textContent) && /2d6 rolled 3 \+ 3, plus 3/.test(li.textContent) && li.querySelector('.rt')?.textContent === '9'));
  await sam.click('.step [data-step="1"]');
  if ((await sam.inputValue('#expr')) !== '' || (await sam.inputValue('#mod')) !== '0') throw new Error('touching the bonus should go back to the die buttons');
  ok('the Book-tab roller starts its bonus at 0 with −/+ beside it, refuses nonsense, and a typed 2d6+3 (with Advantage set back to Normal, it needs a single d20) rolls 3 + 3 + 3 = 9 on the phone and in the DM\'s roll list');
  // How many: −/+ beside it roll several of the chosen die without typing them (a d20 with Advantage stays one die)
  if ((await sam.inputValue('#cnt')) !== '1') throw new Error('How many should start at 1');
  await sam.click('#dice [data-d="6"]');
  await sam.click('[data-cnt="-1"]');
  if ((await sam.inputValue('#cnt')) !== '1') throw new Error('How many should not go below 1');
  await sam.click('[data-cnt="1"]'); await sam.click('[data-cnt="1"]');
  if ((await sam.inputValue('#cnt')) !== '3' || (await sam.textContent('#cntSay')) !== '3 dice') throw new Error('+ should add a die and say so to a screen reader');
  await sam.click('#dice [data-m="a"]');
  await force(sam, 2); await sam.click('#dice .go'); await force(sam, null);               // every d6 shows 3
  if ((await sam.textContent('#dice .big')) !== '9' || (await sam.textContent('#dice .how')) !== '3d6 rolled 3 + 3 + 3') throw new Error('3d6 from How many: ' + await sam.textContent('#dice .res'));
  if ((await sam.getAttribute('#dice [data-m="n"]', 'aria-pressed')) !== 'true' || !/single d20/.test(await sam.textContent('#exprHint'))) throw new Error('advantage on 3d6 should fall back to a normal roll and say why');
  await dm.waitForFunction(() => [...document.querySelectorAll('#cRolls .rolls li')].some(li => /Maren Holt/.test(li.textContent) && /3d6 rolled 3 \+ 3 \+ 3/.test(li.textContent) && li.querySelector('.rt')?.textContent === '9'));
  await sam.fill('#expr', 'd8');
  await sam.click('[data-cnt="-1"]'); await sam.click('[data-cnt="-1"]');
  if ((await sam.inputValue('#expr')) !== '' || (await sam.inputValue('#cnt')) !== '1') throw new Error('touching How many should go back to the die buttons');
  await sam.locator('#dice .roller').screenshot({ path: SHOTS + 'player-roller.png' });
  await sam.click('#dice [data-d="20"]');
  await sam.click('[data-ptab="me"]');
  ok('the Book-tab roller\'s How many has −/+ too: 3 of a d6 roll 3 + 3 + 3 = 9 (Advantage set back to Normal) on the phone and in the DM\'s roll list, and touching it goes back from typed dice');

  // Roll request: the DM asks from the step in the guide; players roll from the card with their sheet bonus.
  // Sneaking past the wolves is a group check: Sam rolls 20 + 2, Alex 1 + 1, so one of two pass, which is half.
  await dm.locator('#p2 .rollrow', { hasText: 'Sneak past the wolves' }).locator('[data-req]').click();
  await sam.waitForSelector('.preq:not([hidden])');
  if (!/bonus is already added/.test(await sam.textContent('.preq .hint1'))) throw new Error('the first roll request should carry a one-line tip');
  const bonusText = await sam.textContent('.preq p');
  await shot(sam, 'player-request');
  await force(sam, 19); await sam.click('.preq [data-roll]'); await force(sam, null);
  // The player sees their own roll and what came of it, in one card, whichever tab they are on
  await sam.waitForFunction(() => { const c = document.querySelector('.pres:not([hidden])'); return c && c.classList.contains('ok') && /Sneak past the wolves/.test(c.textContent) && /Success|Natural 20/.test(c.querySelector('.rv')?.textContent || ''); });
  if (!(await sam.evaluate(() => { const r = document.querySelector('.pres').getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight / 2; }))) throw new Error('the roll result should sit at the top of the phone, clear of the cards at the bottom');
  await dm.waitForFunction(() => /Asking: Sneak/.test(document.querySelector('#reqNow')?.textContent || '') && document.querySelectorAll('#reqNow li.wait').length === 1 && /1 of 1 so far/.test(document.querySelector('#reqNow .verdict')?.textContent || ''));
  await alex.waitForSelector('.preq:not([hidden])');
  await force(alex, 0); await alex.click('.preq [data-roll]'); await force(alex, null);
  await alex.waitForFunction(() => document.querySelector('.pres:not([hidden])')?.classList.contains('no') && /Failure/.test(document.querySelector('.pres .rv')?.textContent || ''));
  // The request closes by itself, and the result stays: beside the guide, and inside the step that asked
  await dm.waitForFunction(() => /Result: Sneak/.test(document.querySelector('#reqNow')?.textContent || '') && document.querySelectorAll('#reqNow li:not(.wait)').length === 2, null, { timeout: 10000 });
  const results = await dm.textContent('#reqNow');
  if (!/pass/.test(results) || !/fail/.test(results) || !/1 of 2 succeed: half or more, so the whole party succeeds/.test(results)) throw new Error('request results not judged: ' + results);
  if (!/half or more/.test(await dm.textContent('#p2 .rres:not([hidden])')) || !(await dm.locator('#cAsk').isVisible()) || !(await dm.locator('#p2 .rres:not([hidden])').isVisible())) throw new Error('the result should show in the step that asked and in Live, together');
  if (/Asking/.test(await dm.textContent('.tvnow'))) throw new Error('the request should have closed once both had rolled');
  ok(`a group check asked from its step: both players roll (${bonusText.trim()}), each phone shows its own result, the request closes itself and the DM reads "half or more, so the whole party succeeds" in the step and in Live`);
  await tv.waitForFunction(() => /The party succeeds/.test(document.querySelector('.tvmoment.pass:not([hidden])')?.textContent || ''), null, { timeout: 8000 });
  await sam.waitForFunction(() => /The party succeeds together/.test(document.querySelector('.pres:not([hidden])')?.textContent || ''), null, { timeout: 8000 });
  ok('the TV and the phones announce how the group check came out');
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  await tv.waitForSelector('.tvrolls li .rt');
  const log0 = await tv.$$eval('.tvrolls li', l => l.map(li => li.textContent));
  if (!/Alex|Moss/.test(log0[0]) || !/Fail/.test(log0[0]) || !/Pass/.test(log0[1]) || !log0.some(t => /Athletics/.test(t))) throw new Error('the TV should list every roll, newest first: ' + log0.join(' | '));
  ok('the rolls appear on the TV: every one, newest at the top');
  await tv.waitForTimeout(700);
  await tvAudit('map, read-aloud and a roll');
  if ((await tv.evaluate(() => getComputedStyle(document.querySelector('.tvroll')).position)) !== 'static') throw new Error('the last roll should have its own place in the rail');
  ok('on the TV the map, the read-aloud band and the last roll each have their own space, and nothing is smaller than 24px at 1080p');

  // ---- Something one hero does: "Ask for it" asks who, and only that player is asked ----
  await dm.locator('#p2 .rollrow', { hasText: 'Distract the wolves' }).locator('[data-req]').click();
  const who = dm.locator('#p2 .rollrow', { hasText: 'Distract the wolves' }).locator('.rwho:not([hidden])');
  if ((await who.locator('button').allTextContents()).join('|') !== 'Maren Holt|Moss|Everyone') throw new Error('Ask for it should ask who is doing it: ' + await who.textContent());
  await who.locator('button', { hasText: 'Moss' }).click();
  await alex.waitForFunction(() => /Distract the wolves/.test(document.querySelector('.preq:not([hidden])')?.textContent || ''));
  await sam.waitForTimeout(500);
  if (await sam.locator('.preq:not([hidden])').count()) throw new Error('only the hero doing it should be asked to roll');
  await force(alex, 19); await alex.click('.preq [data-roll]'); await force(alex, null);
  await dm.waitForFunction(() => /Result: Distract the wolves/.test(document.querySelector('#reqNow')?.textContent || '') && /A success\./.test(document.querySelector('#reqNow .verdict')?.textContent || '') && document.querySelectorAll('#reqNow li').length === 1);
  ok('a roll one hero makes: "Ask for it" asks who is doing it, only Moss\'s phone gets the card, and it closes when Moss has rolled');

  // DM damages Maren: her phone's sheet follows
  await pad(dm.locator('.tparty .pm', { hasText: 'Maren Holt' }), 5, 'dmg');
  await sam.waitForFunction(() => /23 \/ 28 HP/.test(document.querySelector('.youc span')?.textContent || ''));
  await sam.click('.youc [data-sheet]');
  await sam.waitForFunction(() => document.querySelector('#hpNow')?.value === '23');
  ok('DM damage updates the player\'s own character sheet');
  // Player heals on their sheet: DM and TV follow
  await sam.fill('#amt', '3');
  await sam.click('.hpctl .heal');
  await dm.waitForFunction(() => [...document.querySelectorAll('.tparty .pm')].some(x => /Maren/.test(x.textContent) && x.querySelector('.hpb b')?.textContent === '26'));
  await tv.waitForFunction(() => [...document.querySelectorAll('.tvp')].some(x => /Maren/.test(x.textContent) && /26/.test(x.textContent)));
  ok('player healing on the sheet reaches the DM and the TV');

  // Painted art: nobody but the DM has fetched DM-only art yet, and no image is broken anywhere
  if (dmArt.tv || dmArt.Sam || dmArt.Alex) throw new Error('DM art reached a player or the TV before any fight: ' + JSON.stringify(dmArt));
  for (const [n, p] of [['TV', tv], ['Sam', sam], ['DM', dm]]) {
    const bad = await p.evaluate(() => [...document.images].filter(i => i.getAttribute('src') && i.complete && i.naturalWidth === 0).map(i => i.getAttribute('src')));
    if (bad.length) throw new Error(n + ' has broken images: ' + bad.join(', '));
  }
  if (!(await tv.$('.tvwait .sceneart, .tvmapbox image[href*="map.base"]'))) throw new Error('the TV is not using the painted art');
  const keptBy = p => p.evaluate(async () => { const out = { pre: 0, prePics: 0, art: 0, dm: 0, dmCode: 0 }; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) { const u = new URL(r.url).pathname; if (u.startsWith('/assets/dm-')) out.dmCode++; if (/precache/.test(k)) { out.pre++; if (/\.(webp|png)$/.test(u) && u.startsWith('/assets/')) out.prePics++; } else { out.art++; if (u.startsWith('/assets/dm.')) out.dm++; } } return out; });
  await until(sam, async () => (await caches.keys()).some(k => k === 'art'));
  // The DM's own code (guide, stat blocks, secrets) is kept on the DM's device only, for offline play.
  await until(dm, async () => {
    const want = performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(u => /^\/assets\/dm-[^/]*\.(js|css)$/.test(u));
    if (want.length < 2 || !(await caches.has('dm-code'))) return false;
    const have = (await (await caches.open('dm-code')).keys()).map(r => new URL(r.url).pathname);
    return want.every(u => have.includes(u));
  });
  const kSam = await keptBy(sam), kTv = await keptBy(tv), kDm = await keptBy(dm);
  if (kSam.prePics || kDm.prePics || kSam.dm || kSam.pre < 20 || kSam.art < 5) throw new Error('what devices keep for offline: ' + JSON.stringify({ kSam, kDm }));
  if (kSam.dmCode || kTv.dmCode || !kDm.dmCode) throw new Error('only the DM\'s device should keep the DM\'s code: ' + JSON.stringify({ kSam, kTv, kDm }));
  ok('painted art loads everywhere; no DM-only art or DM code on phones or the TV; the up-front download has no pictures in it, and each device keeps its own');

  // Fight: one tap on the step adds the wolves (sized for 2 players: the least there are, 2, and their leader, Old Silvereye) and
  // the heroes, opens the Fight view and the stat block, and asks for initiative. It starts by itself once both phones have rolled.
  await dm.click('#p2 [data-setup]');
  await dm.waitForFunction(() => document.querySelectorAll('ol.enc li.k-monster').length === 3 && document.querySelectorAll('ol.enc li.k-hero').length === 2 && /Asking: Initiative/.test(document.querySelector('.tvnow')?.textContent || ''));
  if (!(await dm.locator('#cFight').isVisible()) || !(await dm.locator('#encBlocks details[open][data-k="wolf"] .sb').isVisible()) || !/Hit Points<\/b> 37/.test(await dm.innerHTML('#encBlocks details[open][data-k="leader"] .sb'))) throw new Error('the Fight view should open with the wolf\'s and the pack leader\'s stat blocks showing');
  if (!/Waiting for initiative from/.test(await dm.textContent('#encWait')) || await tv.locator('.tvenc li').count()) throw new Error('the fight should wait for initiative before it starts');
  for (const p of [sam, alex]) { await p.waitForFunction(() => /Initiative/.test(document.querySelector('.preq:not([hidden])')?.textContent || '')); await p.click('.preq [data-roll]'); }
  await dm.waitForSelector('ol.enc li.now');
  await tv.waitForSelector('.tvenc:not([hidden]) li');
  // The fight takes the stage as it begins: its name, over its picture
  await tv.waitForFunction(() => { const m = document.querySelector('.tvmoment.fight:not([hidden])'); return m && /silver-eyed wolves/.test(m.textContent) && /goes first/.test(m.textContent) && /wolf\.portrait/.test(m.style.getPropertyValue('--bd')); });
  // The whole fight is one line a fighter, in the same column as the party was: no tab to open
  const rowsH = await dm.$$eval('ol.enc li', l => l.filter(li => !li.classList.contains('now')).map(li => Math.round(li.getBoundingClientRect().height)));
  if (rowsH.some(h => h > 64) || await dm.locator('#cParty').isVisible() || !(await dm.locator('#p2 .stepc.now').isVisible())) throw new Error('fight rows should be one line each, with the party folded into the turn order: ' + rowsH);
  const tvEnc = await tv.textContent('.tvenc');
  if (/\b11\b\/11/.test(tvEnc)) throw new Error('monster HP leaked to TV');
  const wolves = await dm.$$eval('ol.enc li.k-monster .nn', l => l.map(n => n.textContent).join(', '));
  if (wolves !== 'Wolf 1, Wolf 2, Old Silvereye') throw new Error('expected 2 wolves and their leader for 2 players, got ' + wolves);
  if (!/^37\/37$/.test((await fightRow('Old Silvereye').locator('.hp').textContent()).trim())) throw new Error('Old Silvereye should have 37 hit points');
  if (await dm.$$eval('ol.enc li.k-monster input[data-init]', l => new Set(l.map(i => i.value)).size) !== 1) throw new Error('the pack leader should act with its pack');
  const leaderToken = fightRow('Old Silvereye').locator('img[src*="/assets/dm.monster.leader.token-"]');
  await leaderToken.evaluate(img => img.decode());
  await shot(dm, 'dm-wolves');
  ok('Start the fight on a step sets up 2 wolves and their leader, Old Silvereye (37 hit points, acting with the pack), for 2 players, and the heroes, and begins once both phones roll initiative; no monster HP on the TV');
  await Promise.all([[tv, '.tvenc'], [sam, '.pfight'], [alex, '.pfight']].map(([page, selector]) =>
    page.waitForFunction(selector => {
      const images = [...document.querySelectorAll(`${selector}:not([hidden]) li.k-monster img.ftok`)];
      const hasToken = (name, key) => images.some(i => i.closest('li').querySelector('span')?.textContent.trim() === name
        && i.src.includes(`/assets/dm.monster.${key}.token-`) && i.naturalWidth > 0);
      return hasToken('Wolf 1', 'wolf') && hasToken('Old Silvereye', 'leader');
    }, selector)
  ));
  // The TV can show the pack's portraits as well as its tokens. Phones get the tokens alone.
  if ((dmArt.tv || []).some(f => !/^dm\.monster\.(wolf|leader)\.(token|portrait)-/.test(f))) throw new Error('the TV fetched other DM art: ' + dmArt.tv);
  if ([...(dmArt.Sam || []), ...(dmArt.Alex || [])].some(f => !/^dm\.monster\.(wolf|leader)\.token-/.test(f))) throw new Error('a phone fetched other DM art: ' + JSON.stringify(dmArt));
  ok('the TV and both phones show distinct wolf and pack leader tokens, with only the TV allowed to fetch their portraits');

  // Phones show the turn order, with health words for monsters and no monster numbers
  await sam.waitForSelector('.pfight:not([hidden]) li.now');
  const strip = await sam.textContent('.pfight');
  if (!/Wolf 1/.test(strip) || !/Maren Holt/.test(strip) || !/Unhurt/.test(strip)) throw new Error('phone fight strip is missing fighters: ' + strip);
  if (/\b11\/11\b/.test(strip)) throw new Error('monster HP leaked to a phone');
  if (await sam.$$eval('.pfight li', l => l.length) !== 5) throw new Error('expected 5 fighters on the phone');
  ok('phones show the turn order with tokens and health words, never monster HP');
  await shot(sam, 'player-fight');

  // Their initiative rolls set the heroes' places, and the request is over
  await dm.waitForFunction(() => [...document.querySelectorAll('ol.enc li.k-hero input[data-init]')].every(i => +i.value > 0) && !/Asking/.test(document.querySelector('.tvnow')?.textContent || ''));
  await sam.waitForSelector('.preq', { state: 'hidden' });
  if (!/running/.test(await dm.textContent('#p2 [data-setup]'))) throw new Error('the step\'s button should say the fight is running');
  ok('the initiative rolls fill the heroes\' places in the fight, and the request closes by itself');

  // Move the turn to Maren: the TV follows the turn and shows her
  await toTurn('Maren Holt');
  await tv.waitForFunction(() => document.querySelector('.tvspot:not([hidden]) .spotcard.herocard h2')?.textContent === 'Maren Holt');
  await sam.waitForSelector('.pfight.mine');
  if (!(await sam.evaluate(() => window.__buzz.some(p => Array.isArray(p) && p.length === 3)))) throw new Error('the phone should buzz when it is your turn');
  // On your own turn the panel leaves the top of the phone free for the result card, and shows whose turn it is
  await sam.waitForTimeout(600);
  const panel = await sam.evaluate(() => { const d = document.querySelector('.pfight').getBoundingClientRect(), bar = document.querySelector('.pbar').getBoundingClientRect(), n = document.querySelector('.pfight li.now').getBoundingClientRect(), o = document.querySelector('.pfight ol').getBoundingClientRect(); return { gap: Math.round(d.top - bar.bottom), share: +(d.height / innerHeight).toFixed(2), clear: !document.querySelector('.pres:not([hidden])'), now: n.left >= o.left - 1 && n.right <= o.right + 1 }; });
  if (panel.gap < 100 || panel.share > 0.8 || !panel.clear || !panel.now) throw new Error('the turn panel should leave room at the top, start with no old roll showing, and keep the current fighter in view: ' + JSON.stringify(panel));
  ok('on Maren\'s turn the TV shows her, and her phone buzzes and says Your turn!');
  // The first-turn tip says how far she can move, from her own speed
  if (!(await sam.$('.patk'))) await sam.click('.pfight [data-atkt]');
  const tip = await sam.textContent('.patk .hint1');
  if (!/You get one action and one bonus action each turn\. Move up to 30 ft, before or after your action\./.test(tip)) throw new Error('turn tip: ' + tip);
  // …and so does the line by End my turn, which stays after the tip has gone
  const endLine = await sam.textContent('.patk .endrow span');
  if (!/Moving \(up to 30 ft\) and talking are free/.test(endLine)) throw new Error('end-of-turn line: ' + endLine);
  ok('the tip on Maren\'s first turn, and the line by End my turn, say she can move up to 30 ft');
  await tv.waitForTimeout(700);
  await tvAudit('a hero\'s turn in a fight');
  for (const [who, p] of [['the DM\'s screen', dm], ['a player\'s phone', sam], ['the TV', tv]]) {
    await p.evaluate(AXE);
    const bad = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id} ×${v.nodes.length} (${v.nodes[0].target.join(' ').slice(0, 60)})`));
    if (bad.length) throw new Error(`accessibility on ${who}: ${bad.join('; ')}`);
  }
  ok('no serious accessibility problems (contrast, names, labels, focus) on the DM\'s screen, a phone or the TV in the middle of a fight');
  // The battle map (#23). Setting up the wolves' fight put the map on their clearing, with everyone in their places.
  // Nobody at the table has its picture until the DM shows it.
  const tokAt = (p, sel) => p.evaluate(sel => { const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.querySelector(sel)?.getAttribute('transform') || ''); return m && { x: +m[1], y: +m[2] }; }, sel);
  const fetchedMap = p => p.evaluate(() => performance.getEntriesByType('resource').some(e => /\/assets\/battle\./.test(e.name)));
  if (await fetchedMap(sam) || await fetchedMap(tv)) throw new Error('a phone or the TV fetched a battle map\'s picture before the DM showed it');
  // Wolf 2 is knocked prone: the DM types it on the number pad, and the table sees it as a badge on its token (#45).
  await fightRow('Wolf 2').locator('[data-pad]').click();
  await dm.fill('.hpad #hpadCond', 'Prone');
  await dm.click('.hpad [data-go="cond"]');
  await dm.waitForSelector('.hpad', { state: 'hidden' });
  await dm.click('.ckbattle');
  await dm.waitForSelector('.bmdlg[open] .bmsvg .btok');
  if (await dm.$eval('.bmdlg .bmscene', s => s.value) !== 'clearing' || await dm.locator('.bmdlg .btok').count() !== 5) throw new Error('the fight should have put the map on the clearing with 5 tokens');
  await dm.check('.bmdlg .bmshow');
  await tv.waitForFunction(() => { const b = document.querySelector('.tvbattle:not([hidden])'); return b && /\/assets\/battle\.clearing-/.test(b.querySelector('.bmscn image')?.getAttribute('href') || '') && b.querySelectorAll('.btok').length === 5 && document.querySelector('.tvmapwrap').hidden; });
  await sam.click('[data-ptab="me"]'); await alex.click('[data-ptab="me"]');
  await sam.waitForSelector('#meBattle:not([hidden]) .btok.mine');
  const wolfBadge = p => p.evaluate(sel => { const g = [...document.querySelectorAll(sel)].find(g => g.querySelector('title')?.textContent.startsWith('Wolf 2')); return `${g?.querySelector('title').textContent}|${g?.querySelector('.cnd')?.textContent}`; }, p === tv ? '.tvbattle .btok' : '#meBattle .btok');
  for (const p of [tv, sam]) { const w = await wolfBadge(p); if (w !== 'Wolf 2 · Unhurt · Prone|Prone') throw new Error('Wolf 2\'s token should show its health word and a Prone badge, and no numbers: ' + w); }
  ok('the DM shows the battle map: the TV swaps its map for the clearing with every token, and each phone gets a Battle map card; Wolf 2, knocked prone on the DM\'s number pad, wears a Prone badge by its health word on the TV and the phones');
  // The DM hides a wolf: it goes from the TV and the phones, and stays (faded) on the DM's map
  const wolfId = await dm.$eval('.bmdlg .btok.monster', g => g.dataset.id);
  await dm.click(`.bmdlg .btok[data-id="${wolfId}"]`);
  await dm.click('.bmdlg .bmsel [data-hide="1"]');
  await dm.waitForSelector(`.bmdlg .btok.hid[data-id="${wolfId}"]`);
  await tv.waitForFunction(id => document.querySelectorAll('.tvbattle .btok').length === 4 && !document.querySelector(`.tvbattle [data-id="${id}"]`), wolfId);
  await sam.waitForFunction(id => !document.querySelector(`#meBattle [data-id="${id}"]`), wolfId);
  ok('a wolf the DM hides is on the DM\'s map only, faded; the TV and the phones have no token for it');
  // Moss can't move: it isn't his turn
  if (!/^Wait for your turn to move\./.test(await alex.textContent('#meBattle .bmtip'))) throw new Error('Moss\'s phone should say to wait for his turn: ' + await alex.textContent('#meBattle .bmtip'));
  // Maren drags her token. The attack panel is closed first so the map is clear.
  if (await sam.$('.pfight [data-atkt][aria-expanded="true"]')) await sam.click('.pfight [data-atkt]');
  const samId = await sam.$eval('#meBattle .btok.mine', g => g.dataset.id), mine = '#meBattle .btok.mine', start = await tokAt(sam, mine);
  const drag = async (dx) => {
    await sam.$eval(mine, g => g.scrollIntoView({ block: 'center' }));
    const pts = await sam.evaluate(([x, y, dx]) => { const m = document.querySelector('#meBattle .bmsvg').getScreenCTM(), at = (x, y) => { const p = new DOMPoint(x, y).matrixTransform(m); return { x: p.x, y: p.y }; }; return [at(x, y), at(x + dx, y)]; }, [start.x, start.y, dx]);
    await sam.mouse.move(pts[0].x, pts[0].y); await sam.mouse.down();
    for (let k = 1; k <= 6; k++) await sam.mouse.move(pts[0].x + (pts[1].x - pts[0].x) * k / 6, pts[0].y + (pts[1].y - pts[0].y) * k / 6);
    await sam.mouse.up();
  };
  const dir = start.x < 60 ? 1 : -1;
  // 50 ft is more than her 30: the DM's device refuses it, and her token goes back
  await drag(50 * dir);
  await sam.waitForFunction(() => /further than your speed/.test(document.querySelector('#meBattle .bmtip')?.textContent || ''), null, { timeout: 8000 });
  const back = await tokAt(sam, mine), onDm = await tokAt(dm, `.bmdlg .btok[data-id="${samId}"]`);
  if (back.x !== start.x || back.y !== start.y || onDm.x !== start.x || onDm.y !== start.y) throw new Error('a move beyond her speed should be refused: ' + JSON.stringify({ start, back, onDm }));
  ok('Maren\'s phone asks to move 50 ft: the DM\'s device refuses it, her token goes back, and the phone says why');
  // 15 ft is fine: the DM and the TV see it
  await drag(15 * dir);
  const want = Math.round((start.x + 15 * dir) * 10) / 10;
  await dm.waitForFunction(([id, x]) => (document.querySelector(`.bmdlg .btok[data-id="${id}"]`)?.getAttribute('transform') || '').startsWith(`translate(${x} `), [samId, want]);
  await tv.waitForFunction(([id, x]) => (document.querySelector(`.tvbattle .btok[data-id="${id}"]`)?.getAttribute('transform') || '').startsWith(`translate(${x} `), [samId, want]);
  await sam.waitForFunction(() => !document.querySelector('#meBattle .btok.asked'));
  if (!(await dm.$eval('.bmdlg .bmundo', b => b.disabled))) throw new Error('a player\'s move should not become the DM\'s own Undo last move');
  ok('Maren moves 15 ft from her phone: the DM\'s map and the TV follow, and the DM\'s own Undo last move is untouched');
  await dm.waitForSelector('.bmdlg .bmpm [data-bundo]');
  await dm.locator('.bmdlg').screenshot({ path: SHOTS + 'dm-battle.png' });
  await sam.setViewportSize({ width: 390, height: 844 });
  await sam.$eval('#meBattle', el => el.scrollIntoView({ block: 'start' }));
  await shot(sam, 'player-battle');
  await sam.setViewportSize({ width: 400, height: 860 });
  await shot(tv, 'tv-battle');
  // The DM puts her move back
  if (await dm.textContent('.bmdlg .bmpm [data-bundo]') !== 'Undo Maren Holt\'s move') throw new Error('the DM should have a button to undo Maren\'s move');
  await dm.click('.bmdlg .bmpm [data-bundo]');
  await sam.waitForFunction(([s]) => (document.querySelector('#meBattle .btok.mine')?.getAttribute('transform') || '').startsWith(`translate(${s.x} ${s.y})`), [start]);
  await dm.waitForSelector('.bmdlg .bmpm', { state: 'hidden' });
  ok('the DM undoes Maren\'s move with its own button, and her token is back on every screen');
  // A scene in What players can see (#43): the DM hides the clearing, and the TV and the phones keep the grid and the
  // tokens but lose its picture, while the DM's own map keeps it; Act default gives it back to Act II, which shows it.
  // A screen's battle map as "picture|grid lines|tokens" ("bare" when it has no picture).
  const bmPic = (p, sel) => p.evaluate(sel => { const b = document.querySelector(sel); return `${b?.querySelector('.bmscn image')?.getAttribute('href') || 'bare'}|${b?.querySelectorAll('.bmgrid line').length}|${b?.querySelectorAll('.btok').length}`; }, sel);
  const tvToks = (await bmPic(tv, '.tvbattle')).split('|')[2], samToks = (await bmPic(sam, '#meBattle')).split('|')[2];
  await dm.click('.bmdlg .bmclose');
  await view('tools');
  if (await revSays('scene:clearing') !== 'true Shown, follows the act: from Act II') throw new Error('the clearing should follow the act: ' + await revSays('scene:clearing'));
  await dm.click('[data-rev="scene:clearing"]');
  if (await revSays('scene:clearing') !== 'false Hidden, set by you; the act would show it reset') throw new Error('the hidden clearing should say the DM set it: ' + await revSays('scene:clearing'));
  // 24 × 24 squares: 25 lines each way
  const bareMap = async (p, sel, n) => { const t0 = Date.now(); while (await bmPic(p, sel) !== `bare|50|${n}`) { if (Date.now() - t0 > 30000) throw new Error(`${sel} should be a bare grid with ${n} tokens: ${await bmPic(p, sel)}`); await new Promise(r => setTimeout(r, 250)); } };
  await bareMap(tv, '.tvbattle:not([hidden])', tvToks);
  await bareMap(sam, '#meBattle:not([hidden])', samToks);
  if (!/^\/assets\/battle\.clearing-/.test(await bmPic(dm, '.bmdlg'))) throw new Error('the DM\'s own map should keep the clearing\'s picture: ' + await bmPic(dm, '.bmdlg'));
  await dm.click('[data-revreset="scene:clearing"]');
  if (await revSays('scene:clearing') !== 'true Shown, follows the act: from Act II') throw new Error('Act default should hand the clearing back to the act: ' + await revSays('scene:clearing'));
  await until(tv, () => /\/assets\/battle\.clearing-/.test(document.querySelector('.tvbattle .bmscn image')?.getAttribute('href') || ''));
  await until(sam, () => /\/assets\/battle\.clearing-/.test(document.querySelector('#meBattle .bmscn image')?.getAttribute('href') || ''));
  await view('live');
  await dm.click('.ckbattle');
  await dm.waitForSelector('.bmdlg[open] .bmsvg .btok');
  ok('What players can see has a switch for each battle map scene: the DM hides the clearing, the TV and Maren\'s phone keep the grid and every token but lose its picture (the DM\'s map keeps it), and Act default brings it back');
  // Back as it was for the rest of the fight: the wolf revealed, the map put away
  // (still picked from hiding it: a tap on it again would put it down)
  if (!(await dm.$('.bmdlg .bmsel:not([hidden]) [data-hide="0"]'))) await dm.click(`.bmdlg .btok[data-id="${wolfId}"]`);
  await dm.click('.bmdlg .bmsel:not([hidden]) [data-hide="0"]');
  await dm.waitForSelector(`.bmdlg .btok[data-id="${wolfId}"]:not(.hid)`);
  await dm.uncheck('.bmdlg .bmshow');
  await dm.click('.bmdlg .bmclose');
  await tv.waitForFunction(() => document.querySelector('.tvbattle').hidden && !document.querySelector('.tvmapwrap').hidden && document.querySelector('.tvspot:not([hidden]) .spotcard.herocard h2')?.textContent === 'Maren Holt');
  await sam.waitForSelector('#meBattle', { state: 'hidden' });
  ok('the DM reveals the wolf and puts the map away: the TV is back on Maren and the phones\' map card goes');
  // A player attacks from the phone: a natural 20 is a critical hit, judged against the wolf's armour and applied at once
  await force(sam, 19);
  if (!(await sam.$('.patk [data-atgt]'))) await sam.click('.pfight [data-atkt]');
  await sam.click('.patk [data-atgt]');
  await force(sam, null);
  await tv.waitForFunction(() => /Longsword → Wolf 1/.test(document.querySelector('.tvroll')?.textContent || '') && /Critical hit: 11 damage to Wolf 1/.test(document.querySelector('.tvroll')?.textContent || ''));
  await sam.waitForFunction(() => { const c = document.querySelector('.pres:not([hidden])'); return c && c.classList.contains('crit') && /Longsword → Wolf 1/.test(c.textContent) && /Critical hit: 11 damage to Wolf 1/.test(c.querySelector('.rv')?.textContent || ''); });
  await dm.waitForFunction(() => /^0\/11$/.test(document.querySelector('ol.enc li.k-monster .hp')?.textContent.trim() || ''));
  if (await dm.locator('#encPending li').count()) throw new Error('nothing should wait for the DM while hits settle themselves');
  if (!/Wolf 1 took 11: Longsword \(slashing\) from Maren Holt, critical hit/.test(await dm.textContent('#liveLast'))) throw new Error('the DM should be told what was done: ' + await dm.textContent('#liveLast'));
  if (!(await dm.$$eval('#cRolls .rolls li', l => /Critical hit: 11 damage to Wolf 1/.test(l[0].textContent)))) throw new Error('the DM\'s roll list should say what the roll did');
  await tv.waitForFunction(() => /Natural 20/.test(document.querySelector('.tvmoment.nat20:not([hidden])')?.textContent || ''));
  await tv.waitForFunction(() => /Down/.test(document.querySelector('.tvenc')?.textContent || ''));
  ok('a player\'s attack is judged against the wolf\'s armour and its damage (4 + 4 + 3 = 11 on a critical) comes off by itself; the phone, the TV and the DM\'s roll list all say so, and the TV holds a beat for the natural 20');
  // Tips show the first time only: Sam has now answered a roll request and attacked, the DM has used the run sheet
  const tips = { samRoll: await sam.evaluate(() => localStorage.getItem('ll:hint:roll')), samTurn: await sam.evaluate(() => localStorage.getItem('ll:hint:turn')), dmGuide: await dm.locator('[data-hint="guide"]').count(), samPanel: await sam.locator('.patk .hint1').count() };
  if (tips.samRoll !== 'true' || tips.samTurn !== 'true' || tips.dmGuide !== 0 || tips.samPanel !== 0) throw new Error('tips should go once the thing has been done: ' + JSON.stringify(tips));
  ok('one-line tips appear the first time (a roll request, your turn, the run sheet) and never again once it\'s done');
  // One action a turn: the Longsword is spent until her next turn
  await sam.waitForFunction(() => document.querySelector('.patk [data-asel="0"]')?.disabled && !document.querySelector('.patk [data-atgt]'));
  const swings = () => dm.$$eval('#cRolls .rolls li', l => l.filter(li => /Longsword →/.test(li.textContent)).length);
  const swung = await swings();
  await sam.evaluate(() => document.querySelector('.patk [data-asel="0"]')?.click());
  await sam.waitForTimeout(400);
  if (await swings() !== swung) throw new Error('a second attack in one turn got through');
  ok('a player gets one attack with their action each turn');

  // A monster attacks from the DM's screen: the hero's hit points drop at once, on their own sheet too.
  // Then "Change" takes it back, so the DM can set the number, and Apply lands it.
  const hpOf = async () => +((await sam.textContent('.you .youc span')).match(/(\d+) \/ \d+ HP/) || [])[1];
  const before = await hpOf();
  const wolf2 = fightRow('Wolf 2');
  await openAtk(wolf2);
  await wolf2.locator('[data-atk="0"]').click();
  await force(dm, 19);
  await dm.locator('ol.enc .pick [data-tgt]', { hasText: 'Maren Holt' }).click();
  await force(dm, null);
  await sam.waitForFunction(b => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === b - 18, before);   // a critical bite: 4d4 + 2 with every die a 4
  await sam.waitForFunction(() => { const c = document.querySelector('.pres:not([hidden])'); return c && c.classList.contains('no') && /Wolf 2's Bite hits you/.test(c.textContent) && /You take 18 damage/.test(c.textContent); });
  if (!/Maren Holt took 18: Bite/.test(await dm.textContent('#liveLast'))) throw new Error('the DM should see the bite was applied: ' + await dm.textContent('#liveLast'));
  await dm.click('#liveLast [data-change]');
  const bite0 = dm.locator('#encPending li', { hasText: 'Bite (piercing) from Wolf 2' });
  await bite0.waitFor();
  await sam.waitForFunction(b => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === b, before);
  if (await bite0.locator('[data-pamt]').inputValue() !== '18' || !/until you tap Apply/.test(await dm.textContent('#encPending .hint1'))) throw new Error('Change should hand the bite back with its number and a tip');
  await bite0.locator('[data-pamt]').fill('5');
  await bite0.locator('[data-papply]').click();
  await sam.waitForFunction(b => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === b - 5, before);
  await dm.waitForFunction(() => !document.querySelector('#encPending li'));
  if ((await dm.evaluate(() => localStorage.getItem('ll:hint:apply'))) !== 'true') throw new Error('the Apply tip should be done with once Apply has been used');
  ok('a wolf\'s critical bite takes 18 off Maren at once and her phone says so; Change takes it back, the DM makes it 5, and Apply lands that instead');

  // Healing with her bonus action: Second Wind on herself, no DM needed
  const hurt = await hpOf();
  await sam.click('.patk [data-asel="1"]');
  await sam.click('.patk [data-ahealt]');
  await sam.waitForFunction(b => { const m = (document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/); return m && +m[1] > b; }, hurt);
  await sam.waitForFunction(() => /Maren Holt heals \d+/.test(document.querySelector('.pres:not([hidden]) .rv')?.textContent || ''));
  ok('Second Wind heals Maren straight away');
  // She has used her action and her bonus action: she ends her own turn from the phone
  if (!/Done: end my turn/.test(await sam.textContent('.patk [data-aend]'))) throw new Error('with both actions used the phone should offer "Done: end my turn"');
  await sam.click('.patk [data-aend]');
  await dm.waitForFunction(() => !/^Maren Holt/.test(document.querySelector('ol.enc li.now .nm')?.textContent || ''));
  await sam.waitForFunction(() => !document.querySelector('.pfight.mine'));
  if (/^Wolf 1/.test(await dm.textContent('ol.enc li.now .nm'))) throw new Error('the turn should pass over the fallen wolf');
  ok('a player ends their own turn from the phone, and the turn passes over the wolf that is down');

  // A save attack from a monster: the Pale Whisper's Wave of Forgetting goes to both heroes' phones.
  // Dice fixed: the damage is 3d6 = 2 + 2 + 2 = 6; Maren rolls a 1 (fails, and is told her next attack has
  // Disadvantage), Moss a 20 (saves, half = 3). Each lands as it is rolled.
  const hpText = p => p.textContent('.you .youc span').then(t => +(t.match(/(\d+) \/ \d+ HP/) || [])[1]);
  await dm.click('#encPresets button:has-text("The Whisper tears free (full)")');
  const whisper = fightRow('The Pale Whisper');
  await whisper.waitFor();
  await openAtk(whisper);
  if (!/Half damage from everything until the Hymn/.test(await whisper.locator('.mtip').textContent())) throw new Error('the Whisper\'s row should remind the DM what it resists');
  await whisper.locator('[data-atk="1"]').click();                       // Wave of Forgetting
  if ((await dm.$$('ol.enc .pick [data-savet]:checked')).length !== 2) throw new Error('both heroes should be caught by default');
  await force(dm, 19);
  await dm.click('ol.enc .pick [data-savego]');
  await force(dm, null);
  const [samHp, alexHp] = [await hpText(sam), await hpText(alex)];
  for (const [p, n] of [[sam, 0], [alex, 19]]) {
    await p.waitForFunction(() => /Wave of Forgetting/.test(document.querySelector('.preq:not([hidden])')?.textContent || ''));
    if (!/13 or more/.test(await p.textContent('.preq'))) throw new Error('the save card should show DC 13');
    await force(p, n); await p.click('.preq [data-roll]'); await force(p, null);
  }
  await sam.waitForFunction(b => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === b - 6, samHp);
  await alex.waitForFunction(b => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === b - 3, alexHp);
  await sam.waitForFunction(() => /Failure: 6 damage \(Disadvantage on your next attack roll\)/.test(document.querySelector('.pres:not([hidden]) .rv')?.textContent || ''));
  await alex.waitForFunction(() => /Success: only 3 damage/.test(document.querySelector('.pres:not([hidden]) .rv')?.textContent || ''));
  const wave = await dm.$$eval('#reqNow li', l => l.map(li => li.textContent));
  if (!wave.some(t => /Maren Holt.*fail · takes 6/.test(t)) || !wave.some(t => /Moss.*pass · takes 3/.test(t)) || await dm.locator('#encPending li').count()) throw new Error('the DM should see who saved and what each took, with nothing left to apply: ' + wave.join(' | '));
  ok('the Whisper\'s Wave of Forgetting (3d6): Maren fails her save, takes 6 and is told her next attack has Disadvantage; Moss saves and takes 3, as each of them rolls');

  // A save attack from a hero: Moss casts Moonbeam on the Whisper on her turn; the DM's device rolls the Whisper's save.
  // Dice fixed: Moonbeam does 2d10 = 5 + 5 = 10 radiant, halved to 5 (it takes half of everything until the Hymn); it rolls a 1 (+2 Constitution) and fails.
  await toTurn('Moss');
  await alex.waitForSelector('.pfight.mine .patk');
  await force(alex, 4); await force(dm, 0);
  await alex.locator('.patk [data-atgt]', { hasText: 'The Pale Whisper' }).click();
  await tv.waitForFunction(() => /Constitution save vs Moonbeam/.test(document.querySelector('.tvroll')?.textContent || '') && /Failed the save: 5 damage \(it passes through cold fog: halved\)/.test(document.querySelector('.tvroll')?.textContent || ''));
  await force(alex, null); await force(dm, null);
  await dm.waitForFunction(() => /^50\/55$/.test([...document.querySelectorAll('ol.enc li')].find(li => /Pale Whisper/.test(li.textContent))?.querySelector('.hp')?.textContent.trim() || ''));   // 55 for a table of 2
  await alex.waitForFunction(() => { const c = document.querySelector('.pres:not([hidden])'); return c && /Moonbeam → The Pale Whisper/.test(c.textContent) && /The Pale Whisper: failed, 5 damage/.test(c.querySelector('.rv')?.textContent || ''); });
  ok('Moss\'s Moonbeam: the Whisper\'s save is rolled for the DM (1 + 2, a fail), the 10 radiant is halved to 5 because it takes half of everything until the Hymn, and the TV and Moss\'s phone say so');

  // The talk with Morwen counts itself: the DM asks for "Convince Morwen" (found by search), and each answer is a
  // success or a failure on the tally. It takes 3 before 3: two natural 20s are two successes, and Bram's message, one
  // tap in the talk's card, is the third. She is convinced, so she joins the fight as an ally.
  await dm.keyboard.press('/');
  await dm.waitForSelector('dialog.ckpal[open]');
  await dm.keyboard.type('convince');
  if ((await dm.textContent('.ckpal [role=option][aria-selected=true] span')) !== 'Ask: Convince Morwen') throw new Error('search for "convince" should offer the roll');
  await dm.keyboard.press('Enter');
  for (const p of [sam, alex]) { await p.waitForFunction(() => /Convince Morwen/.test(document.querySelector('.preq:not([hidden])')?.textContent || '')); await force(p, 19); await p.click('.preq [data-roll]'); await force(p, null); }
  await dm.waitForFunction(() => document.querySelectorAll('#cChal:not([hidden]) .marks i.ok.on').length === 2 && document.querySelectorAll('#cChal .marks i.ok').length === 3 && /3 successes before 3 failures/.test(document.querySelector('#cChal .hint')?.textContent || ''));
  if (!/Counted on the talk: 2 for, 0 against \(first to 3\)/.test(await dm.textContent('#reqNow .verdict')) || /Asking/.test(await dm.textContent('.tvnow'))) throw new Error('two successes should not settle the talk, and the request should close once everyone has rolled: ' + await dm.textContent('#reqNow'));
  // Bram's message only counts once the DM has shown it to the party: until then its button is greyed out.
  if (!(await dm.locator('#cChal [data-gift="bram"]').isDisabled()) || !/never shown/.test(await dm.textContent('#cChal .gifts'))) throw new Error('Bram\'s message should not count before the DM shows it: ' + await dm.textContent('#cChal .gifts'));
  // The DM shows it with its switch under What players can see (giving it from the guide would also put it on the TV
  // in place of the read-aloud).
  await view('tools');
  await dm.click('[data-rev="item:message"]');
  await view('live');
  await sam.waitForFunction(() => /Bram's message/.test(document.body.textContent || ''));
  await dm.waitForFunction(() => !document.querySelector('#cChal [data-gift="bram"]').disabled);
  await dm.click('#cChal [data-gift="bram"]');
  await dm.waitForFunction(() => document.querySelectorAll('#cChal:not([hidden]) .marks i.ok.on').length === 3 && /Morwen is convinced\./.test(document.querySelector('#cChal')?.textContent || ''));
  if (!/The talk is won/.test(await dm.textContent('#reqNow .verdict'))) throw new Error('the talk should be settled: ' + await dm.textContent('#reqNow'));
  await tv.waitForFunction(() => document.querySelectorAll('.tvchal:not([hidden]) .marks i.ok.on').length === 3 && document.querySelectorAll('.tvchal .marks i.ok').length === 3);
  ok('the talk with Morwen tallies itself from the players\' rolls, 3 before 3: two successes are not enough, Bram\'s message only counts once the DM has shown it and is then the third, she is convinced, and the TV shows the marks');
  // She answers back. The DM's own read-aloud is still on the TV, so her line waits in the talk's card for one tap.
  const line = dm.locator('#cChal .says:not(.aside)');
  if (!/Morwen Vell says/.test(await line.textContent()) || !/NO MORE/.test(await line.textContent()) || await dm.locator('#cChal .says.aside').count()) throw new Error('the talk\'s card should carry what Morwen says to the success that settles it: ' + await dm.textContent('#cChal'));
  if (!/Into the Mistwood|Ember Shard/.test(await tv.textContent('.tvnar'))) throw new Error('a voice should never push the DM\'s own read-aloud off the TV');
  await line.locator('[data-say]').click();
  await tv.waitForFunction(() => /Morwen Vell/.test(document.querySelector('.tvnar:not([hidden]) .k')?.textContent || '') && /You lied to me, shadow/.test(document.querySelector('.tvnar')?.textContent || ''));
  await line.locator('[data-say]').click();
  await tv.waitForSelector('.tvnar', { state: 'hidden' });
  ok('Morwen answers the talk: her line for the success that settles it is in the talk\'s card, one tap puts it on the TV in her name, and it never replaces the DM\'s own read-aloud by itself');

  // Morwen, hostile (22 HP, AC 12), joins the fight; one tap talks her round, and she fights on as the ally: 33 HP and AC 13.
  const hpOf2 = p => p.textContent('.you .youc span').then(t => { const m = t.match(/(\d+) \/ (\d+) HP/); return { hp: +m[1], max: +m[2] }; });
  await dm.click('#encPresets button:has-text("Morwen fights (full)")');
  const foe = dm.locator('ol.enc li.k-monster', { hasText: 'Morwen Vell' });
  await foe.waitFor();
  if (!/^22\/22$/.test((await foe.locator('.hp').textContent()).trim()) || !/AC 12/.test(await foe.locator('.nm small').textContent())) throw new Error('hostile Morwen should have 22 HP and AC 12');
  await openAtk(foe);
  await foe.locator('[data-lit="turn"]').click();
  const morwen = dm.locator('ol.enc li.k-ally', { hasText: 'Morwen Vell' });
  await morwen.waitFor();
  if (!/^33\/33$/.test((await morwen.locator('.hp').textContent()).trim()) || !/AC 13/.test(await morwen.locator('.nm small').textContent())) throw new Error('Morwen talked round should take the ally\'s 33 HP and AC 13: ' + await morwen.textContent());
  await tv.waitForFunction(() => /Morwen turns!/.test(document.querySelector('.tvmoment:not([hidden])')?.textContent || ''));
  ok('Morwen joins the fight hostile (22 HP, AC 12); "Talk her round" turns her into the ally with 33 HP and AC 13, and the TV says "Morwen turns!"');
  // Healing from the DM's side: Morwen, talked round, fights beside the heroes and heals them.
  // Dice fixed: 1d8+2 = 4 + 2 = 6, applied at once. The DM takes one back and makes it 3; a big heal stops at full HP.
  const heal = async (who, amount) => {
    await openAtk(morwen);
    await morwen.locator('[data-atk="3"]').click();                       // her Healing
    await force(dm, 19);
    await dm.locator('ol.enc .pick [data-healt]', { hasText: who }).click();
    await force(dm, null);
    await dm.waitForFunction(w => new RegExp(`${w} healed 6: Healing from Morwen Vell`).test(document.querySelector('#liveLast')?.textContent || ''), who);
    await dm.click('#liveLast [data-change]');
    const row = dm.locator('#encPending li.healp', { hasText: who });
    await row.waitFor();
    const rolled = await row.locator('[data-pamt]').inputValue();
    if (rolled !== '6') throw new Error('Morwen\'s heal should be 1d8+2 = 6, handed back as ' + rolled);
    await row.locator('[data-pamt]').fill(String(amount));
    await row.locator('[data-papply]').click();
  };
  const maren = await hpOf2(sam);
  await heal('Maren Holt', 3);
  await tv.waitForFunction(() => /Healing → Maren Holt/.test(document.querySelector('.tvroll')?.textContent || '') && /Maren Holt heals 3/.test(document.querySelector('.tvroll .pass')?.textContent || ''));
  await sam.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, Math.min(maren.max, maren.hp + 3));
  await sam.waitForFunction(() => /Morwen Vell's Healing/.test(document.querySelector('.pres:not([hidden])')?.textContent || '') && /You heal 3 hit points/.test(document.querySelector('.pres .rv')?.textContent || ''));
  const moss = await hpOf2(alex);
  await heal('Moss', 99);
  await alex.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, moss.max);
  ok(`Morwen heals as an ally: 6 lands at once, the DM takes it back and makes it 3 (Maren ${maren.hp} → ${Math.min(maren.max, maren.hp + 3)}), and a big one stops at Moss's full ${moss.max} HP`);

  // Lay on Hands: a third player joins as Seraphine Vale and heals Moss on her turn.
  // She asks for 40 but her pool is 15, and the heal can't take Moss past full; it uses her action.
  // The talk was settled a while ago and the fight goes on: its tally has left the TV's rail to make room
  await tv.waitForSelector('.tvchal', { state: 'hidden', timeout: 20000 });
  const jo = await join('Jo', 'Seraphine Vale');
  // Someone who joins mid-fight is listed under the fight with one button to bring them in
  await dm.waitForFunction(() => /Not in the fight/.test(document.querySelector('#cParty:not([hidden]) h3')?.textContent || '') && /Seraphine Vale/.test(document.querySelector('.tparty')?.textContent || ''));
  await dm.click('.tparty [data-joinf]');
  await heroesInFight(3);
  const mossRow = fightRow('Moss');
  await pad(mossRow, 5, 'dmg');
  await alex.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, moss.max - 5);
  await toTurn('Seraphine Vale');
  await jo.waitForSelector('.pfight.mine .patk');
  await jo.click('.patk [data-asel="1"]');                                  // Lay on Hands
  await jo.fill('.patk [data-layamt]', '40');
  await jo.locator('.patk [data-ahealt]', { hasText: 'Moss' }).click();
  await dm.waitForFunction(() => /Moss healed 15: Lay on Hands from Seraphine Vale/.test(document.querySelector('#liveLast')?.textContent || ''));   // held to its 15-point pool
  await jo.waitForFunction(() => document.querySelector('.patk [data-asel="0"]')?.disabled && /Action: used/.test(document.querySelector('.patk .budget')?.textContent || ''));
  await alex.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, moss.max);
  ok(`Lay on Hands: Seraphine asks for 40, the pool gives 15, it uses her action, and Moss goes from ${moss.max - 5} back to a full ${moss.max}`);
  // Jo leaves again (Remove from the table, tapped twice), so the rest of the run is the two-player table it was
  await kick('Seraphine Vale');
  await heroesInFight(2);
  if (/Seraphine/.test(await dm.textContent('ol.enc'))) throw new Error('a removed player\'s hero should leave the fight');
  await jo.context().close();

  // Healing Word: a player joins as Brother Odo and heals Maren from a distance with his bonus action.
  // Dice fixed: 1d4+6 = 4 + 6 = 10. The bonus action is spent; his action (Sacred Flame) is still free.
  const pat = await join('Pat', 'Brother Odo');
  await dm.click('#encHeroes');
  const marenRow = fightRow('Maren Holt');
  const fullMaren = await hpOf2(sam);
  await pad(marenRow, 10, 'dmg');
  await sam.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, Math.max(0, fullMaren.hp - 10));
  const hurtMaren = await hpOf2(sam);
  await toTurn('Brother Odo');
  await pat.waitForSelector('.pfight.mine .patk');
  await pat.locator('.patk [data-asel]', { hasText: 'Healing Word' }).click();
  await force(pat, 19);
  await pat.locator('.patk [data-ahealt]', { hasText: 'Maren Holt' }).click();
  await force(pat, null);
  await dm.waitForFunction(() => /Maren Holt healed 10: Healing Word from Brother Odo/.test(document.querySelector('#liveLast')?.textContent || ''));   // 1d4 + 6
  await pat.waitForFunction(() => {
    const btn = name => [...document.querySelectorAll('.patk [data-asel]')].find(b => b.textContent.includes(name));
    const budget = document.querySelector('.patk .budget')?.textContent || '';
    return /Bonus action: used/.test(budget) && /Action: free/.test(budget) && btn('Healing Word')?.disabled && btn('Spiritual Weapon')?.disabled && !btn('Sacred Flame')?.disabled;
  });
  await tv.waitForFunction(() => /Healing Word → Maren Holt/.test(document.querySelector('.tvroll')?.textContent || ''));
  const healed = Math.min(hurtMaren.max, hurtMaren.hp + 10);
  await sam.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, healed);
  ok(`Healing Word: Brother Odo heals Maren for 10 with his bonus action (${hurtMaren.hp} → ${healed}), and his action is still free`);
  await kick('Brother Odo');
  await heroesInFight(2);
  await pat.context().close();

  // Burning Hands: a player joins as Ember and catches two wolves in the cone with one cast.
  // Dice fixed: 3d6 = 2 + 2 + 2 = 6, rolled once for both. Wolf 2 fails its DC 13 Dexterity save (takes 6);
  // Wolf 3, which came with the Whisper, saves (takes half, 3). It uses Ember's action, so Fire Bolt is greyed out.
  // From here to Vicious Mockery the DM has switched the automatic settling off, to check each one: everything
  // waits under Live for Roll the save, Apply or Skip.
  await dm.click('#encAuto');
  if (await dm.isChecked('#encAuto')) throw new Error('the switch should be off');
  const em = await join('Em', 'Ember');
  await dm.click('#encHeroes');
  const fighterRow = name => dm.locator('ol.enc li').filter({ has: dm.locator('.nm', { hasText: new RegExp(`^${name}AC`) }) });
  const hpTextOf = async name => (await fighterRow(name).locator('.hp').textContent()).trim();
  if (await hpTextOf('Wolf 2') !== '11/11' || await hpTextOf('Wolf 3') !== '11/11') throw new Error('both wolves should start unhurt');
  await toTurn('Ember');
  await em.waitForSelector('.pfight.mine .patk');
  await em.locator('.patk [data-asel]', { hasText: 'Burning Hands' }).click();
  await em.locator('.patk [data-aarea]').filter({ hasText: /^Wolf 2$/ }).click();
  await em.locator('.patk [data-aarea]').filter({ hasText: /^Wolf 3$/ }).click();
  if (!/Cast Burning Hands on 2/.test(await em.textContent('.patk [data-acast]'))) throw new Error('two wolves should be caught');
  await force(em, 19);
  await em.click('.patk [data-acast]');
  await force(em, null);
  const saveRow = name => dm.locator('#encPending li', { hasText: `${name} makes a DC 13 Dexterity save against Burning Hands` });
  await saveRow('Wolf 2').waitFor(); await saveRow('Wolf 3').waitFor();
  for (const n of ['Wolf 2', 'Wolf 3']) if (!/6 damage if it fails, half if it saves/.test(await saveRow(n).textContent())) throw new Error(`${n} should face the same 6 damage`);
  await em.waitForFunction(() => /Action: used/.test(document.querySelector('.patk .budget')?.textContent || '') && [...document.querySelectorAll('.patk [data-asel]')].find(b => b.textContent.includes('Fire Bolt'))?.disabled);
  await force(dm, 0); await saveRow('Wolf 2').locator('[data-psave]').click();
  await force(dm, 19); await saveRow('Wolf 3').locator('[data-psave]').click(); await force(dm, null);
  await tv.waitForFunction(() => /Dexterity save vs Burning Hands/.test(document.querySelector('.tvroll')?.textContent || ''));
  const dmgRow = (name, n) => dm.locator('#encPending li').filter({ has: dm.locator('b', { hasText: new RegExp(`^${name}$`) }) }).filter({ hasText: 'Burning Hands' });
  await dmgRow('Wolf 2').locator('[data-papply]').waitFor(); await dmgRow('Wolf 3').locator('[data-papply]').waitFor();
  const bhOwed = [await dmgRow('Wolf 2').locator('[data-pamt]').inputValue(), await dmgRow('Wolf 3').locator('[data-pamt]').inputValue()];
  if (bhOwed.join(',') !== '6,3') throw new Error('Burning Hands should queue 6 (failed) and 3 (saved), got ' + bhOwed);
  await dmgRow('Wolf 2').locator('[data-papply]').click();
  await dmgRow('Wolf 3').locator('[data-papply]').click();
  await dm.waitForFunction(() => {
    const hp = n => [...document.querySelectorAll('ol.enc li')].find(li => new RegExp(`^${n}AC`).test(li.querySelector('.nm')?.textContent || ''))?.querySelector('.hp')?.textContent.trim();
    return hp('Wolf 2') === '5/11' && hp('Wolf 3') === '8/11';
  });
  await em.waitForFunction(() => { const t = document.querySelector('.pres:not([hidden]) .rv')?.textContent || ''; return /Wolf 2: failed, 6 damage/.test(t) && /Wolf 3: saved, 3 damage/.test(t); });
  ok('Burning Hands, checked by hand: one cast catches two wolves, one damage roll of 6, the DM rolls each save, Wolf 2 fails (11 → 5) and the other saves for half (11 → 8); Ember\'s phone lists both');
  await kick('Ember');
  await heroesInFight(2);
  await em.context().close();

  // Scorching Ray: Ember rejoins and fires three rays from one action at the Pale Whisper.
  // Dice fixed: each ray rolls 15 + 5 = 20 to hit (AC 13, not a critical) and 2d6 = 3 + 3 = 6, halved to 3 until the Hymn.
  const em2 = await join('Em', 'Ember');
  await dm.click('#encHeroes');
  const whisperHp = async () => (await fighterRow('The Pale Whisper').locator('.hp').textContent()).trim();
  if (await whisperHp() !== '50/55') throw new Error('the Whisper should be at 50/55 after Moonbeam, is ' + await whisperHp());
  await toTurn('Ember');
  await em2.waitForSelector('.pfight.mine .patk');
  await em2.locator('.patk [data-asel]', { hasText: 'Scorching Ray' }).click();
  const rays = () => dm.locator('#encPending li', { hasText: 'Scorching Ray (fire) from Ember' }).count();
  const budget = () => em2.textContent('.patk .budget');
  const disabled = name => em2.evaluate(n => [...document.querySelectorAll('.patk [data-asel]')].find(b => b.textContent.includes(n))?.disabled, name);
  for (const [n, left] of [[1, '2 more Scorching Ray'], [2, '1 more Scorching Ray'], [3, 'Action: used']]) {
    await force(em2, 14);
    await em2.locator('.patk [data-atgt]', { hasText: 'The Pale Whisper' }).click();
    await force(em2, null);
    await dm.waitForFunction(k => [...document.querySelectorAll('#encPending li')].filter(li => /Scorching Ray \(fire\) from Ember/.test(li.textContent)).length === k, n);
    await em2.waitForFunction(t => (document.querySelector('.patk .budget')?.textContent || '').includes(t), left);
    if (!(await disabled('Fire Bolt'))) throw new Error('Fire Bolt should be greyed out once the rays have the action');
    if ((await disabled('Scorching Ray')) !== (n === 3)) throw new Error(`after ray ${n}, Scorching Ray should be ${n === 3 ? 'greyed out' : 'available'}`);
  }
  await tv.waitForFunction(() => /Scorching Ray → The Pale Whisper/.test(document.querySelector('.tvroll')?.textContent || '') && /Hit!/.test(document.querySelector('.tvroll')?.textContent || ''));
  const amounts = await dm.$$eval('#encPending li', l => l.filter(li => /Scorching Ray/.test(li.textContent)).map(li => li.querySelector('[data-pamt]').value));
  if (amounts.join(',') !== '3,3,3' || await rays() !== 3) throw new Error('three rays of 6, each halved to 3, should be queued, got ' + amounts);
  if (await whisperHp() !== '50/55') throw new Error('the rays changed HP before the DM applied them');
  await dm.click('#encPending [data-papplyall]');
  await dm.waitForFunction(() => !document.querySelector('#encPending li'));
  if (await whisperHp() !== '41/55') throw new Error('three rays of 3 should take the Whisper from 50 to 41, is ' + await whisperHp());
  ok('Scorching Ray: three rays from one action, each rolled to hit and halved by the Whisper; a fourth is greyed out, and Apply all takes it from 50 to 41');
  // The DM finishes it off by hand, so the rest of this fight goes on without it
  await pad(fighterRow('The Pale Whisper'), 41, 'dmg');
  await tv.waitForFunction(() => [...document.querySelectorAll('.tvenc li')].some(li => /Pale Whisper/.test(li.textContent) && /Down/.test(li.textContent)));
  await kick('Ember');
  await heroesInFight(2);
  await em2.context().close();

  // Vicious Mockery: a player joins as Lark and mocks Wolf 2. It's a DC 13 Wisdom save with no damage on a save.
  // Dice fixed: 1d4 = 4 on a failure; the wolf rolls 20 + 1 and saves, so nothing happens to it.
  // It's Lark's action, so Healing Word (a bonus action) stays free.
  const lark = await join('Lou', 'Lark Merriweather');
  await dm.click('#encHeroes');
  const wolf2Hp = async () => (await fighterRow('Wolf 2').locator('.hp').textContent()).trim();
  const wolf2Before = await wolf2Hp();
  await toTurn('Lark Merriweather');
  await lark.waitForSelector('.pfight.mine .patk');
  await lark.locator('.patk [data-asel]', { hasText: 'Vicious Mockery' }).click();
  if (await lark.$('.patk [data-amode]')) throw new Error('a save spell has no attack roll, so no advantage buttons');
  if (!/DC 13 Wisdom save/.test(await lark.textContent('.patk'))) throw new Error('Vicious Mockery should show a DC 13 Wisdom save');
  await force(lark, 19);
  await lark.locator('.patk [data-atgt]', { hasText: /^Wolf 2$/ }).click();
  await force(lark, null);
  const mock = dm.locator('#encPending li', { hasText: 'Wolf 2 makes a DC 13 Wisdom save against Vicious Mockery' });
  await mock.waitFor();
  if (!/4 damage if it fails\./.test(await mock.textContent())) throw new Error('Vicious Mockery should face 4 damage, nothing on a save');
  await lark.waitForFunction(() => {
    const btn = n => [...document.querySelectorAll('.patk [data-asel]')].find(b => b.textContent.includes(n));
    const budget = document.querySelector('.patk .budget')?.textContent || '';
    return /Action: used/.test(budget) && /Bonus action: free/.test(budget) && btn('Vicious Mockery')?.disabled && !btn('Healing Word')?.disabled;
  });
  await force(dm, 19);
  await mock.locator('[data-psave]').click();
  await force(dm, null);
  await tv.waitForFunction(() => /Wisdom save vs Vicious Mockery/.test(document.querySelector('.tvroll')?.textContent || '') && /Saved/.test(document.querySelector('.tvroll')?.textContent || ''));
  await dm.waitForFunction(() => ![...document.querySelectorAll('#encPending li')].some(li => /Vicious Mockery/.test(li.textContent)));
  if (await wolf2Hp() !== wolf2Before) throw new Error('a saved Vicious Mockery should do nothing');
  ok(`Vicious Mockery: Wolf 2 saves, so the row simply goes and its HP stays ${wolf2Before}; Lark's action is used, Healing Word still free`);
  await kick('Lark Merriweather');
  await heroesInFight(2);
  await dm.click('#encAuto');                                              // back to settling by itself
  if (!(await dm.isChecked('#encAuto'))) throw new Error('the switch should be back on');
  await lark.context().close();

  // ---- Hidden monsters: off the TV and phones, not a target, and their turn isn't shown ----
  await dm.fill('#encName', 'Lurker'); await dm.fill('#encHp', '9'); await dm.fill('#encAc', '12'); await dm.fill('#encInit', '3');
  await dm.click('#encAdd');
  const lurker = fightRow('Lurker');
  await lurker.waitFor();
  await padDo(lurker, 'hide');
  await dm.waitForSelector('ol.enc li.hid');
  await tv.waitForFunction(() => !/Lurker/.test(document.querySelector('.tvenc')?.textContent || ''));
  await sam.waitForFunction(() => !/Lurker/.test(document.querySelector('.pfight')?.textContent || ''));
  await alex.waitForFunction(() => !/Lurker/.test(document.querySelector('.pfight')?.textContent || ''));
  await toTurn('Lurker');
  await tv.waitForTimeout(700);
  // What's actually showing: the spotlight layer if it's up, and the fight list (hidden layers keep their old text)
  const tvSees = await tv.evaluate(() => [...document.querySelectorAll('.tvspot, .tvenc, .tvnar')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.textContent).join(' | '));
  if (/Lurker/.test(tvSees)) throw new Error('the TV showed the hidden monster\'s turn: ' + tvSees.replace(/\s+/g, ' ').slice(0, 600));
  await toTurn('Maren Holt');
  await sam.waitForSelector('.pfight.mine .patk');
  await sam.locator('.patk [data-asel]', { hasText: 'Longsword' }).click();     // her phone remembers Second Wind from earlier
  await sam.waitForSelector('.patk [data-atgt]');
  const aims = await sam.$$eval('.patk [data-atgt]', b => b.map(x => x.textContent));
  if (aims.some(t => /Lurker/.test(t)) || !aims.some(t => /^Wolf 2$/.test(t))) throw new Error('phone targets wrong: ' + aims.join(', '));
  ok('a hidden monster stays off the TV and phones, can\'t be aimed at, and the TV skips its turn');

  // ---- Re-rolls don't count: a player answers a roll request, then answers it again ----
  await dm.fill('#reqLabel', 'Listen at the door');
  await dm.selectOption('#reqKey', 'skill:Perception');
  await dm.fill('#reqDc', '13');
  await dm.click('#reqGo');
  await sam.waitForSelector('.preq:not([hidden]) [data-roll]');
  await force(sam, 0); await sam.click('.preq [data-roll]'); await force(sam, null);           // a natural 1: fails
  await dm.waitForFunction(() => /Maren Holt/.test(document.querySelector('#reqNow')?.textContent || ''));
  const firstAnswer = await dm.$eval('#reqNow li', li => li.textContent);
  // The same player answers again (as if from a fresh device): the card comes back after clearing what the phone remembers
  await sam.evaluate(room => localStorage.removeItem('ll:answered:' + room), code);
  await sam.reload();
  await sam.waitForSelector('.preq:not([hidden]) [data-roll]', { timeout: 25000 });
  await force(sam, 19); await sam.click('.preq [data-roll]'); await force(sam, null);          // a natural 20: would pass
  await dm.waitForFunction(() => [...document.querySelectorAll('#cRolls .rolls li')].filter(li => /Maren Holt/.test(li.textContent) && /Listen at the door/.test(li.textContent)).length >= 2);
  const answers = await dm.$$eval('#reqNow li', l => l.map(li => li.textContent));
  if (answers.filter(t => /Maren Holt/.test(t)).length !== 1 || answers.find(t => /Maren Holt/.test(t)) !== firstAnswer || !/fail/.test(firstAnswer)) throw new Error('only the first answer should count: ' + answers.join(' | '));
  // Moss never answers: the DM stops asking from the card itself, and what came in stays as the result
  await dm.click('#reqNow [data-rdone]');
  await sam.waitForSelector('.preq', { state: 'hidden' });
  await alex.waitForSelector('.preq', { state: 'hidden' });
  await dm.waitForFunction(() => !document.querySelector('#cAsk:not([hidden])') && !/Asking/.test(document.querySelector('.tvnow')?.textContent || ''));
  ok('a second answer to the same roll request shows as an ordinary roll and doesn\'t change the result');

  // ---- Misses and advantage: Maren rolls with advantage and gets two 1s; nothing happens to the wolf ----
  await sam.waitForSelector('.pfight.mine .patk [data-amode="a"]');
  const fighterHp = async name => (await fighterRow(name).locator('.hp').textContent()).trim();
  const wolf2Was = await fighterHp('Wolf 2');
  await sam.click('.patk [data-amode="a"]');
  await force(sam, 0);
  await sam.locator('.patk [data-atgt]', { hasText: /^Wolf 2$/ }).click();
  await force(sam, null);
  await tv.waitForFunction(() => { const t = document.querySelector('.tvroll')?.textContent || ''; return /Longsword → Wolf 2/.test(t) && /rolled 1 and 1, kept 1/.test(t) && /Miss/.test(t); });
  await sam.waitForFunction(() => document.querySelector('.pres:not([hidden])')?.classList.contains('no') && /^Miss$/.test(document.querySelector('.pres .rv')?.textContent || ''));
  if (await fighterHp('Wolf 2') !== wolf2Was || await dm.locator('#encPending li').count()) throw new Error('a miss should change nothing');
  // A wolf bites Maren with disadvantage: both dice 20, a critical. It lands; the DM takes it back and skips it.
  const marenBefore = await hpOf2(sam);
  await openAtk(fighterRow('Wolf 2'));
  await fighterRow('Wolf 2').locator('[data-atk="0"]').click();
  await dm.click('ol.enc .pick [data-mode="d"]');
  await force(dm, 19);
  await dm.locator('ol.enc .pick [data-tgt]', { hasText: 'Maren Holt' }).click();
  await force(dm, null);
  await tv.waitForFunction(() => /rolled 20 and 20, kept 20/.test(document.querySelector('.tvroll')?.textContent || ''));
  await sam.waitForFunction(b => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === Math.max(0, b - 18), marenBefore.hp);
  await dm.keyboard.press('z');                                           // Undo does what Change does
  const bite = dm.locator('#encPending li', { hasText: 'Bite (piercing) from Wolf 2, critical hit' });
  await bite.waitFor();
  await bite.locator('[data-pskip]').click();
  await dm.waitForFunction(() => ![...document.querySelectorAll('#encPending li')].some(li => /Bite \(piercing\) from Wolf 2/.test(li.textContent)));
  await sam.waitForFunction(b => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === b, marenBefore.hp);
  ok('misses and advantage: two 1s with advantage miss and change nothing; a critical bite with disadvantage lands, Z takes it back, the DM skips it and Maren\'s HP is as it was');

  // ---- Extras and an extra action: Tess's Sneak Attack adds 2d6; a second swing needs the DM's extra action ----
  // Dice fixed: d20 15 + 5 = 20 hits; each d6 rolls 3, so 1d6+3 = 6 and with Sneak Attack 1d6+2d6+3 = 12.
  const tess = await join('Ty', 'Tess Quickfingers');
  await dm.click('#encHeroes');
  await toTurn('Tess Quickfingers');
  await tess.waitForSelector('.pfight.mine .patk');
  await tess.locator('.patk [data-asel]', { hasText: 'Shortsword' }).click();
  await tess.locator('.patk [data-aext]', { hasText: 'Sneak Attack' }).click();
  await force(tess, 14);
  await tess.locator('.patk [data-atgt]', { hasText: /^Wolf 3$/ }).click();
  await force(tess, null);
  await dm.waitForFunction(() => /Wolf 3 took 12: Shortsword \(piercing\) from Tess Quickfingers/.test(document.querySelector('#liveLast')?.textContent || ''));   // 1d6 + 2d6 + 3
  await tess.waitForFunction(() => [...document.querySelectorAll('.patk [data-asel]')].every(b => b.disabled) && !document.querySelector('.patk [data-atgt]'));
  await dm.click('#encExtra');
  await tess.waitForFunction(() => /Action ×2: free/.test(document.querySelector('.patk .budget')?.textContent || '') && !document.querySelector('.patk [data-asel]')?.disabled);
  await tess.locator('.patk [data-asel]', { hasText: 'Shortsword' }).click();
  await force(tess, 14);
  await tess.locator('.patk [data-atgt]', { hasText: /^Wolf 2$/ }).click();
  await force(tess, null);
  // Wolf 2 is the fourth of the seven monsters down, so the rest of the pack flees and the fight ends by itself.
  // The DM's Undo brings it back with that rule off, for the steps that follow.
  await dm.waitForFunction(() => /The wolves flee! The fight is over/.test(document.querySelector('.cktoast .msg')?.textContent || ''));
  if (!(await dm.$$eval('#cRolls .rolls li', l => l.some(li => /Tess Quickfingers/.test(li.textContent) && /Hit: 6 damage to Wolf 2/.test(li.textContent))))) throw new Error('Tess\'s second swing should hit Wolf 2 for 6: ' + await dm.textContent('#cRolls .rolls'));
  await tv.waitForFunction(() => /The wolves flee!/.test(document.querySelector('.tvmoment.pass:not([hidden])')?.textContent || ''));
  await dm.click('.cktoast .tundo');
  await dm.waitForFunction(() => !!document.querySelector('ol.enc li.now') && !document.querySelector('.encyield'));
  await tv.waitForFunction(() => [...document.querySelectorAll('.tvenc li')].filter(li => /^\d*Wolf [23]$/.test((li.querySelector('span')?.textContent || '').trim()) && /Down/.test(li.textContent)).length === 2);
  ok('extras and an extra action: Sneak Attack makes Tess\'s hit 12 instead of 6, and the DM\'s extra action lets her swing again; with half the monsters down the wolves flee, and Undo has them fight on');
  await kick('Tess Quickfingers');
  await heroesInFight(2);
  await tess.context().close();

  // The DM puts each wolf's portrait on the TV.
  for (const key of ['wolf', 'leader']) {
    await dm.click(`#encShow [data-monshow="${key}"]`);
    await tv.waitForFunction(key => {
      const i = document.querySelector('.tvspot:not([hidden]) .spotcard.monster img');
      return i?.src.includes(`/assets/dm.monster.${key}.portrait-`) && i.naturalWidth > 0;
    }, key);
  }
  if ([...(dmArt.Sam || []), ...(dmArt.Alex || [])].some(f => /portrait/.test(f))) throw new Error('a phone fetched a monster portrait');
  ok('"Show on TV" puts the wolf and pack leader portraits on the TV, and only there');
  await shot(tv, 'tv-monster');
  await dm.click('#encShow [data-spotoff]');
  await tv.waitForFunction(() => getComputedStyle(document.querySelector('.tvspot')).display === 'none');
  await pad(fightRow('Morwen Vell'), 1, 'dmg');
  await tv.waitForFunction(() => /Hurt/.test([...document.querySelectorAll('.tvenc li')].find(li => /Morwen Vell/.test(li.textContent))?.textContent || ''));
  ok('a wound shows as a health word on the TV, never a number');
  await shot(tv, 'tv-fight');
  await shot(dm, 'dm-console');

  // ---- The cockpit's quick controls: number pad, undo, keyboard, search, and the phone layout ----
  await view('live');
  const cid = await dm.locator('ol.enc li.k-hero:not(.out)').first().getAttribute('data-cid');
  const padRow = dm.locator(`ol.enc li[data-cid="${cid}"]`);
  const padHp = async () => +(await padRow.locator('.hp b').textContent());
  const hpWas = await padHp();
  await padRow.locator('[data-pad]').click();
  await dm.locator('.hpad [data-k="1"]').click();
  await dm.locator('.hpad [data-go="dmg"]').click();
  await dm.waitForFunction(([id, n]) => +document.querySelector(`ol.enc li[data-cid="${id}"] .hp b`).textContent === n, [cid, hpWas - 1]);
  if (await dm.isDisabled('.ckundo')) throw new Error('Undo should light up after a change');
  await dm.keyboard.press('z');
  await dm.waitForFunction(([id, n]) => +document.querySelector(`ol.enc li[data-cid="${id}"] .hp b`).textContent === n, [cid, hpWas]);
  ok(`the number pad takes 1 off a hero (${hpWas} → ${hpWas - 1}), and Z puts it back`);
  const turnWas = await dm.textContent('ol.enc li.now .nm');
  await dm.keyboard.press('n');
  await dm.waitForFunction(b => document.querySelector('ol.enc li.now .nm').textContent !== b, turnWas);
  await dm.locator('.ckundo').click();
  await dm.waitForFunction(b => document.querySelector('ol.enc li.now .nm').textContent === b, turnWas);
  ok('N moves to the next turn, and the Undo button brings the turn back');
  await dm.keyboard.press('/');
  await dm.waitForSelector('dialog.ckpal[open]');
  await dm.keyboard.type('tower');
  if ((await dm.textContent('.ckpal [role=option][aria-selected=true] span')) !== 'Show the tower') throw new Error('search for "tower" should offer Show the tower first');
  await dm.keyboard.press('Enter');
  // On a failure here, say what each screen was showing
  const towerState = async what => new Error(`${what}: DM strip "${await dm.textContent('.tvnow')}", search open ${await dm.locator('dialog.ckpal[open]').count()}, TV spotlight ${await tv.evaluate(() => getComputedStyle(document.querySelector('.tvspot')).display + ' "' + document.querySelector('.tvspot').textContent.trim().slice(0, 60) + '"')}`);
  await dm.waitForFunction(() => /The tower/.test(document.querySelector('.tvnow').textContent), null, { timeout: 8000 }).catch(async () => { throw await towerState('the strip should say The tower'); });
  await tv.waitForFunction(() => getComputedStyle(document.querySelector('.tvspot')).display !== 'none' && !document.querySelector('.tvspot .herocard, .tvspot .monster'), null, { timeout: 8000 }).catch(async () => { throw await towerState('the TV should show the tower'); });
  await dm.locator('.tvclear').click();
  await tv.waitForFunction(() => getComputedStyle(document.querySelector('.tvspot')).display === 'none', null, { timeout: 8000 }).catch(async () => { throw await towerState('Clear the TV should take the tower off'); });
  ok('"/" opens search: "tower" + Enter puts the tower on the TV, the strip says so, and Clear the TV takes it off');
  await dm.setViewportSize({ width: 390, height: 844 });
  const phone = () => dm.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const small = [...document.querySelectorAll('button, a[href], input, select, summary')].filter(vis).filter(el => !(el.matches('input[type=checkbox]') && el.closest('label')))
      .filter(el => { const r = el.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map(el => (el.id || el.className || el.tagName) + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height));
    return { tabs: [...document.querySelectorAll('.cktabs [role=tab]')].filter(vis).length, panels: [...document.querySelectorAll('.ckp')].filter(vis).map(p => p.dataset.p), overflow: document.documentElement.scrollWidth - innerWidth, small };
  });
  for (const t of ['live', 'tools', 'guide']) {
    await view(t);
    const ph = await phone();
    if (ph.tabs !== 3 || ph.panels.join() !== t || ph.overflow > 0 || ph.small.length) throw new Error(`phone layout, ${t} view: ` + JSON.stringify(ph));
  }
  // On a phone the whole fight still fits one view: the turn order, whose turn, and Next turn
  await view('live');
  const fits = await dm.evaluate(() => { const r = el => { const b = el?.getBoundingClientRect(); return b ? [Math.round(b.top), Math.round(b.bottom)] : null; }; return { now: r(document.querySelector('ol.enc li.now')), next: r(document.querySelector('#encNext')), h: innerHeight, rows: document.querySelectorAll('ol.enc li').length }; });
  const inView = b => !!b && b[0] >= 0 && b[1] <= fits.h;
  if (!inView(fits.now) || !inView(fits.next)) throw new Error('on a phone the current turn and Next turn should be on screen together: ' + JSON.stringify(fits));
  await dm.setViewportSize({ width: 1400, height: 900 });
  ok('on a phone-sized screen the DM gets three bottom tabs (Guide, Live, Tools), one view at a time, nothing wider than the screen, every control at least 44px, and the fight on one screen');

  // ---- The fight is won: the DM is told, ends it in one tap, and its step ticks itself off ----
  await view('live');
  // The Lurker and Wolf 4 first: once Old Silvereye drops, any wolf still standing flees, so he goes last and the fight is won.
  for (const [name, hp] of [['Lurker', 9], ['Wolf 4', 11], ['Old Silvereye', 37]]) await pad(fightRow(name), hp, 'dmg');
  await dm.waitForSelector('#encWon:not([hidden])');
  if (!/Every monster is down/.test(await dm.textContent('#encWait')) || await dm.locator('#encEnd').isVisible()) throw new Error('with every monster down the DM should be offered one button to end the fight');
  await dm.click('#encWon');
  await dm.waitForFunction(() => !document.querySelector('ol.enc') && document.querySelector('#cFight').classList.contains('idle') && document.querySelectorAll('.tparty .pm').length === 2);
  await tv.waitForFunction(() => /Victory/.test(document.querySelector('.tvmoment.pass:not([hidden])')?.textContent || ''));
  if (!(await dm.$$eval('.stepc.done', l => l.map(x => x.dataset.step))).includes('2.3')) throw new Error('ending the wolves\' fight should tick its step');
  ok('when every monster is down the DM gets "The fight is won: end it"; one tap ends it, the party list comes back, the wolves\' step ticks itself off and the TV cheers');

  // ---- Monsters that give up: when Chief Grizzlenose drops the rest surrender, and the fight ends by itself ----
  // A third player joins. For 3 players there are 2 goblins, and a second wave the DM reveals: 1 more and their chief
  // (#48). They give up once 3 of the 4 are down, or as soon as the chief drops.
  const jo2 = await join('Jo', 'Seraphine Vale');
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 3);
  await dm.keyboard.press('/');
  await dm.waitForSelector('dialog.ckpal[open]');
  await dm.keyboard.type('goblins');
  if ((await dm.textContent('.ckpal [role=option][aria-selected=true] span')) !== 'Start the fight: Goblins in the square') throw new Error('search for "goblins" should offer their fight');
  await dm.keyboard.press('Enter');
  for (const p of [sam, alex, jo2]) { await p.waitForFunction(() => /Initiative/.test(document.querySelector('.preq:not([hidden])')?.textContent || '')); await p.click('.preq [data-roll]'); }
  await dm.waitForFunction(() => !!document.querySelector('ol.enc li.now') && document.querySelectorAll('ol.enc li.k-monster').length === 4);
  if (!/They give up once 3 are down \(0 so far\), or when round 3 is over/.test(await dm.textContent('.encyield'))) throw new Error('the DM should be told when these monsters give up: ' + await dm.textContent('#encList'));
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  // The second wave waits off the table until the DM reveals it
  await tv.waitForFunction(() => /Goblin 1/.test(document.querySelector('.tvenc')?.textContent || ''));
  const gobTv = await tv.textContent('.tvenc');
  if (!/Goblin 1/.test(gobTv) || /Grizzlenose|Goblin 3/.test(gobTv)) throw new Error('the TV should show only the first wave of goblins: ' + gobTv);
  await pad(fightRow('Goblin 1'), 7, 'dmg');
  if (!/They give up once 3 are down \(1 so far\)/.test(await dm.textContent('.encyield'))) throw new Error('one goblin down should not end the fight: ' + await dm.textContent('#encList'));
  await pad(fightRow('Chief Grizzlenose'), 21, 'dmg');
  await dm.waitForFunction(() => !document.querySelector('ol.enc') && document.querySelector('#cFight').classList.contains('idle'));
  await tv.waitForFunction(() => { const m = document.querySelector('.tvmoment.pass:not([hidden])'); return m && /The goblins surrender!/.test(m.textContent) && /beg for mercy/.test(m.textContent); });
  if (await tv.locator('.tvenc').isVisible()) throw new Error('the turn order should leave the TV when the fight ends');
  await sam.waitForFunction(() => !document.querySelector('.pfight:not([hidden])') && /The goblins surrender!/.test(document.querySelector('.pres:not([hidden]) .rv')?.textContent || ''), null, { timeout: 8000 });
  if (!/The goblins surrender! The fight is over/.test(await dm.textContent('.cktoast .msg')) || !(await dm.locator('.cktoast .tundo').isVisible())) throw new Error('the DM should be told, with an Undo: ' + await dm.textContent('.cktoast'));
  if (!(await dm.$$eval('.stepc.done', l => l.map(x => x.dataset.step))).includes('1.5')) throw new Error('the goblins\' step should tick itself when they surrender');
  ok('the goblins\' second wave and their chief start off the table; when Chief Grizzlenose drops the rest surrender: the fight ends by itself, the TV and the phones say "The goblins surrender!", and the goblins\' step ticks itself off');
  // The DM would rather they fought on: Undo brings the fight back, and this time it runs to the last goblin
  await dm.click('.cktoast .tundo');
  await dm.waitForFunction(() => document.querySelectorAll('ol.enc li.k-monster:not(.out)').length === 2 && !!document.querySelector('ol.enc li.now') && !document.querySelector('.encyield'));
  await sam.waitForSelector('.pfight:not([hidden])');
  await pad(fightRow('Goblin 2'), 7, 'dmg');
  await pad(fightRow('Goblin 3'), 7, 'dmg');
  await dm.waitForSelector('#encWon:not([hidden])');
  await dm.click('#encWon');
  await dm.waitForFunction(() => !document.querySelector('ol.enc'));
  await tv.waitForFunction(() => /Victory/.test(document.querySelector('.tvmoment.pass:not([hidden])')?.textContent || ''));
  ok('Undo brings the goblins\' fight back for a DM who wants them to fight on; they don\'t give up twice, and the fight ends as a win');
  await padDo(dm.locator('.tparty .pm', { hasText: 'Seraphine Vale' }), 'kick');
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2);
  await jo2.context().close();
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });

  // ---- "On to Act III" moves the party, not just the page ----
  await dm.click('#p2 .nextact [data-tab]');
  await tv.waitForFunction(() => /Hollow Fen/.test(document.querySelector('.tvmoment.act:not([hidden])')?.textContent || ''));
  await sam.waitForFunction(() => document.querySelector('.pact')?.textContent === 'Act III' || document.querySelector('.navAct')?.textContent === 'Act III');
  const moved = await dm.evaluate(() => ({ act: document.querySelector('.mini-acts [aria-pressed=true]')?.dataset.a, tab: document.querySelector('.ckguide [role=tab][aria-selected=true]')?.id, done2: document.querySelector('#t2').classList.contains('complete'), p3: !document.querySelector('#p3').hidden }));
  if (moved.act !== '3' || moved.tab !== 't3' || !moved.done2 || !moved.p3) throw new Error('On to Act III should move the party and open Act III: ' + JSON.stringify(moved));
  if (!/Moved the party to Act III/.test(await dm.textContent('.cktoast .msg'))) throw new Error('moving the act should be undoable from the reminder');
  ok('"On to Act III" ticks Act II off, moves the party on every screen, opens Act III\'s run sheet, and can be undone');

  // ---- The tower, floor by floor as the heroes climb: Act III alone shows none; each step's button adds its floor ----
  const towerRows = () => sam.evaluate(() => [...document.querySelectorAll('#towerSec .floors li')].map(li => li.classList.contains('hid') ? '?' : li.querySelector('b').textContent).join(''));
  // (Search showed the whole tower earlier: put every floor back to the act first.)
  await dm.evaluate(() => document.querySelector('[data-revfloors=""]').click());
  await until(sam, () => !document.querySelector('#towerSec .floors li') && !!document.querySelector('#towerSec .undiscovered'));
  await dm.evaluate(() => document.querySelector('#p3 [data-floor="1"]').click());
  await until(sam, () => [...document.querySelectorAll('#towerSec .floors li')].map(li => li.classList.contains('hid') ? '?' : li.querySelector('b').textContent).join('') === '?1');
  await tv.waitForFunction(() => /The front door/.test(document.querySelector('.tvspot .spotcard.tower')?.textContent || '') && !/living rooms/i.test(document.querySelector('.tvspot').textContent));
  await dm.waitForFunction(() => document.querySelector('.ckundo')?.title === 'Undo: Showed floor 1 (Z)', null, { timeout: 8000 }).catch(async () => { throw new Error('showing a floor should be undoable: ' + await dm.getAttribute('.ckundo', 'title')); });
  const climbed = await sam.evaluate(() => ({ text: document.querySelector('#towerSec').textContent, cut: !!document.querySelector('#towerSec img[src*="tower.cutaway"], #towerSec img[data-src*="tower.cutaway"]') }));
  if (/living rooms|The top room|winding stairs|feathers/i.test(climbed.text) || climbed.cut) throw new Error('floors not reached yet should stay hidden, with the drawing in the mist: ' + JSON.stringify(climbed) + ' ' + await towerRows());
  // The later floors wait for their own steps (tapping them here would tick off the door's step, which the fight below uses)
  const floorBtns = await dm.evaluate(() => [...document.querySelectorAll('#p3 [data-floor]')].map(b => b.closest('.step, li, details')?.querySelector('h3, h4, summary, .sth')?.textContent.trim().slice(0, 20) + ' > ' + b.textContent));
  if (floorBtns.length !== 4 || !/Show floor 2 on the TV: The living rooms/.test(floorBtns[1]) || !/Show floor 4 on the TV: The top room/.test(floorBtns[3])) throw new Error('each floor should have its button in its own step: ' + JSON.stringify(floorBtns));
  await dm.locator('.tvclear').click();
  ok('Act III shows the tower floor by floor: with every floor back to the act, nothing in Act III alone, the front door from the Arrive step (on the TV, and undoable), with the other floors and the drawing still hidden, each waiting for its own step\'s button');

  // ---- A fight left open never blocks the next one (this hid the Pale Whisper) ----
  // The armour's fight is fought and won but never ended. Moving on to Act IV clears it away, and the Whisper's
  // button starts the Whisper's fight.
  const rollInit = async () => { for (const p of [sam, alex]) { await p.waitForFunction(() => /Initiative/.test(document.querySelector('.preq:not([hidden])')?.textContent || '')); await p.click('.preq [data-roll]'); } };
  await dm.click('#p3 [data-setup]');
  await rollInit();
  await dm.waitForSelector('ol.enc li.now');
  // The party spots the rusty joints: one switch drops the armour's AC from 18 to 15 on the DM's screen only; it flips back
  const armourAc = () => fightRow('Animated armour').locator('.nm small').textContent().then(t => (t.match(/AC (\d+)/) || [])[1]);
  const joints = dm.locator('#encList [data-flaw]');
  if (await armourAc() !== '18' || await joints.getAttribute('aria-pressed') !== 'false' || !/Rusty joints spotted/.test(await joints.textContent())) throw new Error('the armour should start at AC 18 with the switch off');
  // What the TV and Sam's phone show for the armour: its name, initiative and a health word, never its AC
  const tableRows = async () => {
    await tv.waitForFunction(() => [...document.querySelectorAll('.tvenc li')].some(li => /Animated armour/.test(li.textContent)));
    await sam.waitForFunction(() => [...document.querySelectorAll('.pfight li')].some(li => /Animated armour/.test(li.textContent)));
    return Promise.all([[tv, '.tvenc li'], [sam, '.pfight li']].map(([p, sel]) => p.$$eval(sel, l => l.find(li => /Animated armour/.test(li.textContent))?.innerHTML || '')));
  };
  const seen = await tableRows();
  await joints.click();
  await dm.waitForFunction(() => /AC 15/.test([...document.querySelectorAll('ol.enc li.k-monster')].find(li => /Animated armour/.test(li.textContent))?.querySelector('.nm small')?.textContent || '') && document.querySelector('#encList [data-flaw]')?.getAttribute('aria-pressed') === 'true');
  if (!/Armour Class is now 15/.test(await dm.textContent('.cktoast .msg'))) throw new Error('the switch should be undoable from the reminder: ' + await dm.textContent('.cktoast'));
  await tv.waitForTimeout(500);
  const seenAfter = await tableRows();
  if (seenAfter.join() !== seen.join() || seen.some(r => /\bAC\b|Armour Class/.test(r))) throw new Error('a monster\'s AC should never reach the table: ' + JSON.stringify([seen, seenAfter]));
  await dm.locator('#encList [data-flaw]').click();
  await dm.waitForFunction(() => /AC 18/.test([...document.querySelectorAll('ol.enc li.k-monster')].find(li => /Animated armour/.test(li.textContent))?.querySelector('.nm small')?.textContent || '') && document.querySelector('#encList [data-flaw]')?.getAttribute('aria-pressed') === 'false');
  ok('"Rusty joints spotted" drops the armour from AC 18 to 15 on the DM\'s screen, with an Undo, and back again; the TV and the phones never see the number');
  // The door has two flying swords too (#48): all three must fall for the fight to be won.
  for (const [name, hp] of [['Animated armour', 33], ['Flying sword 1', 17], ['Flying sword 2', 17]]) await pad(fightRow(name), hp, 'dmg');
  await dm.waitForSelector('#encWon:not([hidden])');
  // Each keepsake stays off both phones and the TV until its own button in Morwen's rooms is used.
  if (itemArt.some(x => ['Sam', 'Alex', 'tv'].includes(x.name))) throw new Error('Morwen room art was fetched before either item was shown: ' + JSON.stringify(itemArt));
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  await dm.click('#p3 [data-give="drawing"]');
  await sam.click('#pt-story'); await sam.click('.ssub [data-sub="things"]');
  await alex.click('#pt-story'); await alex.click('.ssub [data-sub="things"]');
  await sam.waitForFunction(() => [...document.querySelectorAll('.gear img.itempic')].some(i => /item\.drawing/.test(i.src) && i.naturalWidth > 0));
  await tv.waitForFunction(() => { const i = document.querySelector('.tvspot:not([hidden]) .spotscroll img.itempic'); return !!i && /item\.drawing/.test(i.src) && i.naturalWidth > 0; });
  if (!itemArt.some(x => x.name === 'Sam' && x.slot === 'drawing') || !itemArt.some(x => x.name === 'tv' && x.slot === 'drawing')) throw new Error('the drawing did not load on both phone and TV: ' + JSON.stringify(itemArt));
  if (itemArt.some(x => ['Sam', 'Alex', 'tv'].includes(x.name) && x.slot === 'badge')) throw new Error('the badge was fetched before its own button: ' + JSON.stringify(itemArt));
  await alex.locator('.gear img.itempic[src*="item.drawing"]').evaluate(i => i.closest('.scroll').scrollIntoView({ block: 'center' }));
  await tv.waitForTimeout(700);
  await shot(alex, 'phone-item-drawing'); await shot(tv, 'tv-item-drawing');
  await dm.click('#p3 [data-give="badge"]');
  await sam.waitForFunction(() => [...document.querySelectorAll('.gear img.itempic')].some(i => /item\.badge/.test(i.src) && i.naturalWidth > 0));
  await tv.waitForFunction(() => { const i = document.querySelector('.tvspot:not([hidden]) .spotscroll img.itempic'); return !!i && /item\.badge/.test(i.src) && i.naturalWidth > 0; });
  if (!itemArt.some(x => x.name === 'Sam' && x.slot === 'badge') || !itemArt.some(x => x.name === 'tv' && x.slot === 'badge')) throw new Error('the badge did not load on both phone and TV: ' + JSON.stringify(itemArt));
  await alex.locator('.gear img.itempic[src*="item.badge"]').evaluate(i => i.closest('.scroll').scrollIntoView({ block: 'center' }));
  await tv.waitForTimeout(700);
  await shot(alex, 'phone-item-badge'); await shot(tv, 'tv-item-badge');
  await sam.click('#pt-me'); await alex.click('#pt-me');
  ok('Morwen’s rooms: neither item is fetched early or precached; each own Show button loads its picture on the phone’s Story tab and the TV');

  await dm.click('#p3 .nextact [data-tab]');
  await dm.waitForFunction(() => document.querySelector('.mini-acts [aria-pressed=true]')?.dataset.a === '4' && !document.querySelector('ol.enc'));
  const fightBtns = await dm.$$eval('#p4 [data-setup]', l => l.map(b => b.textContent));
  if (fightBtns.join('|') !== 'Start the fight: The Pale Whisper (Morwen helped)|Start the fight: The Pale Whisper (Morwen fought, quick)|Start the fight: Morwen fights (full)|Start the fight: The Whisper tears free (full)') throw new Error('each fight\'s button should speak for its own fight: ' + fightBtns.join('|'));
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  // In Act IV the talk is not won before the fight: the DM starts the Full fight (Morwen first), the phones try to talk
  // her round mid-fight, she falls, and again nobody ends her fight. Then the talk fails, and its card offers a Quick or
  // a Full fight. (The tally is reset first: she was talked round earlier in this run. Reset frees Bram's message,
  // counted then, to be counted again.) The Whisper's button still starts the Whisper's fight.
  await dm.click('#chReset');
  // What the party earned on the way is in the talk's card: Bram's message (shown earlier); the diary and Cinder only if they got them
  const gifts = await dm.$$eval('#cChal .gifts button', l => l.map(b => `${b.disabled ? 'x' : 'o'} ${b.textContent}`));
  if (!/^o \+ They give Bram's message/.test(gifts[0]) || !/^x They never found her diary/.test(gifts[1]) || !/^x Cinder was never won over/.test(gifts[2])) throw new Error('the talk should show what was earned and what was missed: ' + gifts.join(' | '));
  await dm.click('#cChal [data-gift="bram"]');
  await dm.waitForFunction(() => document.querySelectorAll('#cChal .marks i.ok.on').length === 1 && document.querySelector('#cChal [data-gift="bram"]').disabled && /✓/.test(document.querySelector('#cChal [data-gift="bram"]').textContent));
  await tv.waitForFunction(() => /Morwen Vell/.test(document.querySelector('.tvnar:not([hidden]) .k')?.textContent || '') && /Bram said that\? He… he kept my place\?/.test(document.querySelector('.tvnar')?.textContent || ''));
  ok('the talk shows what the party earned on the way: Bram\'s message counts as a success in one tap and Morwen answers it on the TV ("Bram said that?"); the diary they never found and the raven they never won over are shown as missed');
  await dm.locator('#p4 [data-setup]', { hasText: 'Morwen fights (full)' }).click();
  await rollInit();
  await dm.waitForSelector('ol.enc li.now');
  if (!(await dm.locator('ol.enc li.k-monster', { hasText: 'Morwen Vell' }).count()) || /Pale Whisper/.test(await dm.textContent('ol.enc'))) throw new Error('with the talk not won, the Full fight should be Morwen alone, against the heroes');
  // Mid-fight the phones talk her round, on the same tally. On Maren's turn Sam's phone offers "Talk her round" as her
  // action (no DC shown). Dice fixed: a natural 1 is a failure on the tally and uses her one try this turn.
  const talkMarks = () => dm.evaluate(() => [...document.querySelectorAll('#cChal .marks i.on')].map(i => i.classList.contains('ok') ? 's' : 'f').join(''));
  await toTurn('Maren Holt');
  await sam.waitForSelector('.pfight.mine [data-atalk]');
  const offer = await sam.textContent('.pfight.mine .talk');
  if (!/Talk her round/.test(offer) || !/Morwen Vell/.test(offer) || /\bDC\b|13/.test(offer)) throw new Error('Sam\'s phone should offer to talk Morwen round, with no DC: ' + offer);
  await force(sam, 0); await sam.click('.pfight.mine [data-atalk]'); await force(sam, null);
  await dm.waitForFunction(() => document.querySelectorAll('#cChal .marks i.no.on').length === 1);
  await sam.waitForSelector('.pfight.mine [data-atalk]', { state: 'detached' });
  if (await talkMarks() !== 'sf') throw new Error('the failed talk should count against, beside Bram\'s message: ' + await talkMarks());
  ok('mid-fight, on Maren\'s turn Sam\'s phone offers "Talk her round" as her action with no DC; a natural 1 counts as a failure on the talk\'s tally and her one try this turn is gone');
  // Moss's natural 20 is a success: 2 for, 1 against. Two successes don't turn her, so she fights on and falls.
  await toTurn('Moss');
  await alex.waitForSelector('.pfight.mine [data-atalk]');
  await force(alex, 19); await alex.click('.pfight.mine [data-atalk]'); await force(alex, null);
  await dm.waitForFunction(() => document.querySelectorAll('#cChal .marks i.ok.on').length === 2);
  if (await talkMarks() !== 'ssf' || !(await dm.locator('ol.enc li.k-monster', { hasText: 'Morwen Vell' }).count())) throw new Error('Moss\'s success should count, and two should not turn her: ' + await talkMarks());
  ok('on Moss\'s turn Alex\'s phone talks to her too: a natural 20 is a success on the same tally (2 for, 1 against), and two successes are not enough to turn her');
  await pad(fightRow('Morwen Vell'), 33, 'dmg');
  await dm.waitForSelector('#encWon:not([hidden])');
  await sam.waitForFunction(() => !document.querySelector('[data-atalk]'));
  // The talk fails: its card offers a Quick fight (Morwen and the Whisper together) or a Full one (Morwen first)
  if (await dm.locator('#cChal [data-fightq]').count()) throw new Error('the Quick or Full choice should wait for the talk to fail');
  await dm.click('#chF'); await dm.waitForFunction(() => document.querySelectorAll('#cChal .marks i.no.on').length === 2);
  await dm.click('#chF'); await dm.waitForFunction(() => document.querySelectorAll('#cChal .marks i.no.on').length === 3);
  await dm.waitForFunction(() => /The talk failed/.test(document.querySelector('#cChal .hint')?.textContent || '') && document.querySelectorAll('#cChal [data-fightq]').length === 2);
  const choice = await dm.$$eval('#cChal [data-fightq]', l => l.map(b => b.textContent));
  if (!/^Quick: one fight/.test(choice[0]) || !/^Full: two fights/.test(choice[1]) || !/never dies/.test(await dm.textContent('#cChal .hint'))) throw new Error('the failed talk should offer Quick and Full fights: ' + choice.join(' | '));
  ok('the talk fails: its card says Morwen never dies and offers "Quick: one fight" or "Full: two fights"');
  const whisperBtn = dm.locator('#p4 .stepc[data-step="4.5"] [data-setup]');
  if ((await whisperBtn.textContent()) !== 'Start the fight: The Whisper tears free (full)') throw new Error('a finished fight should not take over the Whisper\'s button: ' + await whisperBtn.textContent());
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  await whisperBtn.click();
  await dm.waitForFunction(() => /The Pale Whisper/.test(document.querySelector('ol.enc')?.textContent || '') && !/Morwen/.test(document.querySelector('ol.enc')?.textContent || '') && /Waiting for initiative/.test(document.querySelector('#encWait')?.textContent || ''));
  await tv.waitForFunction(() => /Victory/.test(document.querySelector('.tvmoment.pass:not([hidden])')?.textContent || ''));   // Morwen's fight gets its card as it is cleared away
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  // The TV's cards take turns. The last initiative roll is a natural 20, which starts the fight in the same moment:
  // the dice card is shown, steps aside, and the fight's own card then has its full time. Neither is lost.
  await tv.evaluate(() => { window.__cards = []; let t0 = 0, k = ''; const el = document.querySelector('.tvmoment'), kind = () => el.className.replace('tvmoment ', ''); new MutationObserver(() => { const now = performance.now(); if (el.hidden) { if (t0) window.__cards.push([k, Math.round(now - t0)]); t0 = 0; } else if (!t0) { t0 = now; k = kind(); } else if (kind() !== k) { window.__cards.push([k, Math.round(now - t0)]); t0 = now; k = kind(); } }).observe(el, { attributes: true, childList: true }); });
  // Sam's roll is fixed too: a natural 1 or 20 of its own would put a dice card in first.
  await sam.waitForFunction(() => /Initiative/.test(document.querySelector('.preq:not([hidden])')?.textContent || '')); await force(sam, 9); await sam.click('.preq [data-roll]'); await force(sam, null);
  await alex.waitForFunction(() => /Initiative/.test(document.querySelector('.preq:not([hidden])')?.textContent || '')); await force(alex, 19); await alex.click('.preq [data-roll]'); await force(alex, null);
  await dm.waitForFunction(() => !!document.querySelector('ol.enc li.now') && /The Whisper tears free \(full\) · round 1/.test(document.querySelector('.encname')?.textContent || ''));
  await tv.waitForFunction(() => { const m = document.querySelector('.tvmoment.fight:not([hidden])'); return m && /The Whisper tears free/.test(m.textContent) && /whisper\.portrait/.test(m.style.getPropertyValue('--bd')); });
  await tv.waitForFunction(() => window.__cards.some(c => c[0] === 'fight'), null, { timeout: 10000 });
  const cards = await tv.evaluate(() => window.__cards);
  const nat = cards.findIndex(c => c[0] === 'nat20'), ft = cards.findIndex(c => c[0] === 'fight');
  if (nat < 0 || ft < nat || cards[nat][1] > 1600 || cards[ft][1] < 3800) throw new Error('the natural 20 should show briefly, then the fight\'s card for its full time: ' + JSON.stringify(cards));
  ok(`the TV's cards take turns: a natural 20 on the last initiative roll shows for ${(cards[nat][1] / 1000).toFixed(1)}s, then "Fight! The Whisper tears free" has its full ${(cards[ft][1] / 1000).toFixed(1)}s`);
  await toTurn('The Pale Whisper');
  await tv.waitForFunction(() => { const i = document.querySelector('.tvspot:not([hidden]) .spotcard.monster img'); return !!i && /dm\.monster\.whisper\.portrait/.test(i.src) && i.naturalWidth > 0; }, null, { timeout: 10000 });
  if (!/The fight is running/.test(await whisperBtn.textContent())) throw new Error('the Whisper\'s step should say its fight is running');
  // ---- The last fight runs itself: it speaks, the flame counts down, the Hymn turns it ----
  await tv.waitForFunction(() => /The Pale Whisper/.test(document.querySelector('.tvnar:not([hidden]) .k')?.textContent || ''));
  const said = (await tv.textContent('.tvnar p')).trim();
  if (!(await dm.locator('ol.enc li.now .says q').textContent()).includes(said.slice(0, 20))) throw new Error('the Whisper\'s row should carry the line the TV is showing: ' + said);
  const flames = () => tv.evaluate(() => ({ on: document.querySelectorAll('.tvclock:not([hidden]) .flames i.on').length, all: document.querySelectorAll('.tvclock .flames i').length, lit: !!document.querySelector('.tvclock .flames.lit') }));
  const f0 = await flames();
  if (f0.all !== 5 || f0.on < 3 || f0.lit || !/Hearthlantern's flame/.test(await dm.textContent('#encClock')) || !/Hearthlantern's flame: \d of 5/.test(await sam.textContent('.pfight .pflame'))) throw new Error('the flame should show on the TV, the DM\'s fight and the phones: ' + JSON.stringify(f0));
  ok(`the last fight speaks and counts down: the Whisper's line ("${said.slice(0, 40)}…") is under its picture on the TV and in its row, and the Hearthlantern's flame (${f0.on} of 5 left) shows on the TV, the DM's screen and the phones`);
  // A player who isn't acting cheers, and it lands on the TV
  await alex.click('.pcheer [data-cheer="huzzah"]');
  await tv.waitForFunction(() => { const c = document.querySelector('.tvcheers .cheer'); return c && /Huzzah!/.test(c.textContent) && /Moss/.test(c.textContent); });
  await tv.waitForSelector('.tvcheers .cheer', { state: 'detached', timeout: 8000 });
  ok('between turns a player taps Huzzah! and it rises on the TV with their hero\'s name');
  // Friends made on the way: Pip was befriended in Act II, so he can drag a fallen hero clear, once. Cinder never was.
  const boons = dm.locator('#encBoons');
  if (!/No help from Cinder this time/.test(await boons.textContent()) || !(await boons.locator('[data-boon="pip"]').isDisabled()) || !/when a hero is down/.test(await boons.textContent())) throw new Error('the fight should offer Pip (once someone is down) and say Cinder isn\'t there: ' + await boons.textContent());
  await pad(fightRow('Maren Holt'), 99, 'dmg');
  await tv.waitForFunction(() => /Maren Holt falls/.test(document.querySelector('.tvmoment.failm:not([hidden])')?.textContent || ''));
  await boons.locator('[data-boon="pip"]').click();
  await sam.waitForFunction(() => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === 1);
  await tv.waitForFunction(() => { const m = document.querySelector('.tvmoment.pass:not([hidden])'); return m && /Pip to the rescue!/.test(m.textContent) && /hauls Maren Holt back into the light/.test(m.textContent); });
  await sam.waitForFunction(() => /Pip to the rescue!/.test(document.querySelector('.pres:not([hidden]) .rv')?.textContent || ''));
  if (!(await boons.locator('[data-boon="pip"]').isDisabled()) || !/✓/.test(await boons.locator('[data-boon="pip"]').textContent())) throw new Error('Pip helps once only');
  await pad(fightRow('Maren Holt'), 20, 'heal');
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  ok('a friend made in Act II comes back in the last fight: Maren falls, Pip drags her clear (0 to 1 hit point) and every screen says so, once; the raven the party never won over stays away');
  // Wave of Forgetting is used up until it recharges; the Hymn is sung (the DM's one button), and the Whisper unravels:
  // the Wave is ready again at once. Its next turn begins with dice fixed at 5: 2d10 = 10 radiant from the light, in full.
  const pw = fightRow('The Pale Whisper');
  await pw.locator('[data-atk="1"]').click();
  await dm.click('ol.enc .pick [data-savego]');
  for (const p of [sam, alex]) { await p.waitForFunction(() => /Wave of Forgetting/.test(document.querySelector('.preq:not([hidden])')?.textContent || '')); await p.click('.preq [data-roll]'); }
  await dm.waitForFunction(() => /recharging: needs 5\+/.test(document.querySelector('ol.enc li.now [data-atk="1"]')?.textContent || '') && !/Asking/.test(document.querySelector('.tvnow')?.textContent || ''));
  await pw.locator('[data-lit="hymn"]').click();
  await tv.waitForFunction(() => /The lantern blazes!/.test(document.querySelector('.tvmoment.nat20:not([hidden])')?.textContent || ''));
  if (!(await flames()).lit || !/Blazing/.test(await dm.textContent('#encClock')) || !/Lit by the Hymn/.test(await pw.locator('.lit').textContent()) || !/The flame leaps up/.test(await tv.textContent('.tvnar'))) throw new Error('the Hymn should light the flame, mark the Whisper and put its read-aloud on the TV');
  await dm.waitForFunction(() => !/recharging/.test(document.querySelector('ol.enc li.now [data-atk="1"]')?.textContent || 'recharging'));
  await tv.waitForFunction(() => /The Whisper unravels/.test(document.querySelector('.tvmoment:not([hidden])')?.textContent || ''), null, { timeout: 15000 });
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  await force(dm, 4);
  await dm.click('#encNext');
  await toTurn('The Pale Whisper');
  await force(dm, null);
  await dm.waitForFunction(() => /^45\/55$/.test([...document.querySelectorAll('ol.enc li')].find(li => /Pale Whisper/.test(li.textContent))?.querySelector('.hp')?.textContent.trim() || ''));
  const lightRoll = await dm.$$eval('#cRolls .rolls li', l => l.map(li => li.textContent).find(t => /The lantern's light/.test(t)) || '');
  if (!/Hit: 10 damage to The Pale Whisper/.test(lightRoll) || /doubled|halved/.test(lightRoll) || /recharging/.test(await pw.locator('[data-atk="1"]').textContent())) throw new Error('the start of its turn should burn it for 10 in full, with the Wave still ready: ' + lightRoll + ' | ' + await pw.locator('.atkrow').textContent());
  await tv.waitForFunction(() => /NOT THAT SONG/.test(document.querySelector('.tvnar:not([hidden])')?.textContent || ''));
  ok('the Hymn in one tap: the TV says the lantern blazes and the Whisper unravels, the flame stops counting down and the Wave of Forgetting is ready at once; at the start of the Whisper\'s next turn the light burns it for 10 in full, and it cries "NOT THAT SONG"');
  if (!(await dm.$$eval('.stepc.done', l => l.map(x => x.dataset.step))).includes('4.3')) throw new Error('starting the Whisper\'s fight should tick the steps before it, Morwen\'s fight among them');
  // While it is being fought, starting another fight (here by search) adds to it rather than replacing it
  await dm.keyboard.press('/');
  await dm.waitForSelector('dialog.ckpal[open]');
  await dm.keyboard.type('goblins');
  if (!/join the fight that's running/.test(await dm.textContent('.ckpal [role=option][aria-selected=true]'))) throw new Error('search should say the goblins would join the running fight');
  await dm.keyboard.press('Enter');
  await dm.waitForFunction(() => /Goblin/.test(document.querySelector('ol.enc')?.textContent || '') && /The Pale Whisper/.test(document.querySelector('ol.enc')?.textContent || '') && !!document.querySelector('ol.enc li.now'));
  if ((await pw.locator('.hp').textContent()).trim() !== '45/55') throw new Error('fighters joining mid-turn must not start the Whisper\'s turn again (the light would burn it twice): ' + await pw.locator('.hp').textContent());
  ok('a fight left open never blocks the next: moving to Act IV clears the armour\'s finished fight, Morwen\'s finished fight gives way to "Start the fight: The Pale Whisper", the TV shows the Whisper as its fight begins and on its turn, and a second fight started while one is running joins it');
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  await shot(tv, 'tv-whisper');
  await shot(dm, 'dm-whisper');
  await dm.click('#encEnd'); await dm.click('#encEnd');
  await dm.waitForFunction(() => !document.querySelector('ol.enc'));

  // Morwen's fight again, with the talk where it was (2 for, and 3 against since it failed): one more success from a phone turns her. Dice fixed:
  // Maren's natural 20 is the third success, and she fights beside the heroes from then on.
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  await dm.click('#t4'); await dm.click('#p4 [data-tick="4.3"]');          // her step is done: open it again
  await dm.locator('#p4 [data-setup]', { hasText: 'Morwen fights (full)' }).click();
  await rollInit();
  await dm.waitForSelector('ol.enc li.now');
  if (!(await dm.locator('ol.enc li.k-monster', { hasText: 'Morwen Vell' }).count()) || await talkMarks() !== 'ssfff') throw new Error('Morwen should fight again with the talk where it was: ' + await talkMarks());
  await toTurn('Maren Holt');
  await sam.waitForSelector('.pfight.mine [data-atalk]');
  await force(sam, 19); await sam.click('.pfight.mine [data-atalk]'); await force(sam, null);
  await dm.waitForFunction(() => document.querySelectorAll('#cChal .marks i.ok.on').length === 3 && /Morwen Vell/.test(document.querySelector('ol.enc li.k-ally')?.textContent || '') && !document.querySelector('ol.enc li.k-monster'));
  await tv.waitForFunction(() => /Morwen turns!/.test(document.querySelector('.tvmoment.pass:not([hidden])')?.textContent || ''));
  await sam.waitForFunction(() => !document.querySelector('[data-atalk]'));
  await shot(tv, 'tv-morwen-turns');
  await shot(dm, 'dm-morwen-turns');
  ok('Maren talks her round from Sam\'s phone (a natural 20, the third success): Morwen turns and fights beside the heroes, the TV shows "Morwen turns!", and no phone offers the talk any more');
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  await dm.click('#encEnd'); await dm.click('#encEnd');
  await dm.waitForFunction(() => !document.querySelector('ol.enc'));

  // Spotlight Morwen's diary, then an ending
  await dm.click('#spotChips button:has-text("Morwen\'s diary")');
  await tv.waitForFunction(() => /two places at supper/.test(document.querySelector('.tvspot')?.textContent || ''));
  await sam.click('#pt-story'); await sam.click('.ssub [data-sub="things"]');
  await sam.waitForSelector('.handouts .handout');
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 15000 });
  await tvAudit('a handout');
  ok('a new act gets a title card on the TV; Morwen\'s diary is shown on the TV and unlocked on phones');
  await shot(tv, 'tv-handout');
  // Morwen is met when the talk begins in Act IV: at the table, that step's Show button reveals her. Here the DM's switch does.
  await tapStep('[data-rev="face:morwen"]');
  await dm.click('#spotChips [data-spotoff]');
  await tv.waitForFunction(() => getComputedStyle(document.querySelector('.tvspot')).display === 'none' && !!document.querySelector('.tvknown:not([hidden])'));
  const met4 = await knownOnTv();
  // Seven met and room for six: Old Bram, who sent them, stays with the latest, and Snik goes.
  if (met4 !== 'People you\'ve met / Old Bram / Widow Tamsin / Pip / Hobb Reedly / Cinder / Morwen Vell') throw new Error('back on the map the TV should list the people met, and not the diary: ' + met4);
  ok('"The map" takes the TV back to the map, with People you\'ve met beside it: only people, so not the diary');
  await shot(tv, 'tv-seen');
  // With everything earned on the way the talk can be won with no roll. The diary is found now; once Cinder is won over
  // too, the talk (started afresh) opens as usual and offers one tap to settle it: no phone is asked to roll, the TV
  // shows three marks, the DM is told why, the talk's roll can't be asked for again, and Undo takes it back to be
  // played out. (Cinder's step is done, so it is opened for the tap and ticked again after.)
  const cinder = async () => { await dm.click('#t3'); await dm.click('#p3 [data-tick="3.4"]'); await dm.click('#p3 [data-bond="cinder"]'); await dm.click('#p3 [data-tick="3.4"]'); };
  const palette = async (q, want) => {
    await dm.keyboard.press('/');
    await dm.waitForSelector('dialog.ckpal[open]');
    await dm.keyboard.type(q);
    if ((await dm.textContent('.ckpal [role=option][aria-selected=true] span')) !== want) throw new Error(`search for "${q}" should offer ${want}`);
    await dm.keyboard.press('Enter');
  };
  await cinder();
  await dm.waitForFunction(() => document.querySelector('#p3 [data-bond="cinder"]').getAttribute('aria-pressed') === 'true');
  await palette('start the talk', 'Start the talk with Morwen');
  await dm.waitForFunction(() => !document.querySelectorAll('#cChal:not([hidden]) .marks i.on').length && document.querySelectorAll('#cChal [data-gift]:not(:disabled)').length === 3 && !!document.querySelector('#cChal [data-giftall]'));
  if ((await dm.textContent('#cChal [data-giftall]')) !== 'All three earned: Morwen is convinced') throw new Error('the talk should open as usual and offer the win: ' + await dm.textContent('#cChal'));
  await dm.locator('#cChal').scrollIntoViewIfNeeded();
  await shot(dm, 'dm-talk-offer');
  await dm.click('#cChal [data-giftall]');
  await dm.waitForFunction(() => document.querySelectorAll('#cChal .marks i.ok.on').length === 3 && /Morwen is convinced without a roll\. They earned all three/.test(document.querySelector('#cChal .hint')?.textContent || '') && document.querySelectorAll('#cChal [data-gift]:disabled').length === 3 && !document.querySelector('#cChal [data-giftall]') && document.querySelector('#chS').disabled && document.querySelector('#chF').disabled);
  await tv.waitForFunction(() => document.querySelectorAll('.tvchal:not([hidden]) .marks i.ok.on').length === 3 && !document.querySelectorAll('.tvchal .marks i.no.on').length);
  if (!/The talk is won without a roll/.test(await dm.textContent('.cktoast .msg')) || await sam.locator('.preq:not([hidden])').count() || /Asking/.test(await dm.textContent('.tvnow'))) throw new Error('the talk should be won with nobody asked to roll, and the DM told so: ' + await dm.textContent('.cktoast'));
  ok('Bram\'s message, the diary and Cinder all earned: the talk opens as usual, and one tap convinces Morwen with no roll; the TV shows three successes, the DM\'s card says why, and + Success and + Failure are greyed out');
  await dm.locator('#cChal').scrollIntoViewIfNeeded();
  await shot(dm, 'dm-talk-won');
  await shot(tv, 'tv-talk-won');
  await palette('convince', 'Ask: Convince Morwen');
  await dm.waitForFunction(() => /The talk is settled: nobody needs to roll/.test(document.querySelector('.cktoast .msg')?.textContent || ''));
  await sam.waitForTimeout(500);
  if (await sam.locator('.preq:not([hidden])').count() || /Asking/.test(await dm.textContent('.tvnow'))) throw new Error('a settled talk\'s roll should not go to the phones');
  ok('once the talk is settled its roll is not asked for: the DM is told why and no phone is asked');
  await dm.click('.ckundo');
  await dm.waitForFunction(() => !document.querySelectorAll('#cChal .marks i.ok.on').length && !!document.querySelector('#cChal [data-giftall]') && !document.querySelector('#chS').disabled);
  await tv.waitForFunction(() => !/NO MORE/.test(document.querySelector('.tvnar:not([hidden])')?.textContent || ''));
  await dm.click('#cChal [data-gift="diary"]');
  await dm.waitForFunction(() => document.querySelectorAll('#cChal .marks i.ok.on').length === 1);
  await cinder();
  await dm.waitForFunction(() => document.querySelector('#p3 [data-bond="cinder"]').getAttribute('aria-pressed') === 'false');
  ok('Undo puts the talk back to be played out (the diary is then one success of its own) and takes Morwen\'s answer off the TV; the raven goes back to never having been won over');
  await dm.click('#endChips button:has-text("Morwen helped")');
  await tv.waitForFunction(() => /carries the lantern home/.test(document.querySelector('.tvspot')?.textContent || ''));
  await tv.waitForTimeout(700);
  await tvAudit('the ending');
  if (!/rolls · \d+ natural/.test(await tv.textContent('.spotcard.ending .tally'))) throw new Error('the TV\'s ending should carry the table\'s tally');
  if ((await tv.textContent('.spotcard.ending .dedic')) !== 'Dedicated to Alex') throw new Error('the TV\'s last screen should carry the dedication');
  // The DM marked the Hymn with one tap, nobody in particular singing: the ending says the heroes sang it together
  const sang = 'The heroes sang the Keeper\'s Hymn together and relit the lantern.';
  if ((await tv.textContent('.spotcard.ending .deed')) !== sang) throw new Error('the TV\'s ending should say who sang the Hymn: ' + await tv.textContent('.spotcard.ending'));
  await sam.waitForFunction(t => document.querySelector('.pnar .deed')?.textContent === t, sang);
  ok('ending shown on the TV, and the TV and the phones say the heroes sang the Hymn together');
  // The keepsake: a picture of how it ended, made on the phone
  await sam.click('#pt-me');
  await sam.waitForSelector('.pnar [data-keep]');
  // One last moment: Sam writes what Maren does as the story ends. It goes on the TV, to the DM, and into the keepsake.
  if (!/what does Maren Holt do as the story ends/.test(await sam.textContent('.pnar .lastf label'))) throw new Error('the ending card should ask for the hero\'s last moment');
  await sam.fill('.pnar #lastIn', 'She lets the miller\'s lad win, just this once.');
  await sam.click('.pnar .lastf .go');
  await tv.waitForFunction(() => /Maren Holt/.test(document.querySelector('.spotcard.ending .lasts')?.textContent || '') && /lets the miller's lad win/.test(document.querySelector('.spotcard.ending .lasts')?.textContent || ''));
  await dm.waitForFunction(() => /lets the miller's lad win/.test(document.querySelector('#cEndNow')?.textContent || '') && /Still to come: Moss/.test(document.querySelector('#cEndNow')?.textContent || ''));
  await sam.waitForFunction(() => /Change it/.test(document.querySelector('.pnar .lastf .go')?.textContent || ''));
  await tvAudit('the ending with a last moment');
  ok('one last moment: Sam writes what Maren does as the story ends, and it appears on the TV\'s ending and on the DM\'s screen, which says whose is still to come');
  // ---- The MVP vote: each player votes on their phone for anyone but their own hero; the count shows, never who for whom ----
  const tvMvp = () => tv.evaluate(() => document.querySelector('.spotcard.ending .mvp')?.textContent || '');
  await tv.waitForFunction(() => /0 of 2 have voted/.test(document.querySelector('.spotcard.ending .mvp.open')?.textContent || ''));
  const samChoices = await sam.$$eval('.pnar [data-mvp]', b => b.map(x => x.dataset.mvp));
  if (samChoices.join() !== 'Moss') throw new Error('Sam should be offered every hero but Maren: ' + samChoices);
  await sam.click('.pnar [data-mvp="Moss"]');
  await tv.waitForFunction(() => /1 of 2 have voted/.test(document.querySelector('.spotcard.ending .mvp')?.textContent || ''));
  await sam.waitForFunction(() => document.querySelector('.pnar [data-mvp="Moss"]')?.getAttribute('aria-pressed') === 'true' && /Your vote is in/.test(document.querySelector('.pnar .mvpv')?.textContent || ''));
  if (/Moss/.test(await tvMvp())) throw new Error('the TV should not say who anyone voted for: ' + await tvMvp());
  // The DM shows it early, then opens it again for Alex
  await dm.click('#cEndNow [data-mvpshow="1"]');
  await tv.waitForFunction(() => /MVPMoss, with 1 vote$/.test(document.querySelector('.spotcard.ending .mvp')?.textContent || ''));
  await dm.waitForFunction(() => document.querySelector('.ckundo')?.title === 'Undo: Showed the MVP (Z)');
  await dm.click('#cEndNow [data-mvpshow="0"]');
  await tv.waitForFunction(() => /1 of 2 have voted/.test(document.querySelector('.spotcard.ending .mvp.open')?.textContent || ''));
  await alex.click('#pt-me');
  await alex.waitForSelector('.pnar [data-mvp="Maren Holt"]');
  await alex.click('.pnar [data-mvp="Maren Holt"]');
  // The last vote in shows it by itself: one each, so joint MVPs, on the TV, both phones and the DM's screen
  const both = 'Maren Holt and Moss, with 1 vote each';
  await tv.waitForFunction(t => document.querySelector('.spotcard.ending .mvp:not(.open)')?.textContent === 'MVP' + t, both);
  for (const p of [sam, alex]) await p.waitForFunction(t => document.querySelector('.pnar .mvpwin')?.textContent === t, both);
  await dm.waitForFunction(t => document.querySelector('#cEndNow .mvpd b')?.textContent === t, both);
  await shot(tv, 'tv-ending-mvp');
  ok('the MVP vote: each phone offers every hero but the player\'s own, the TV counts votes without naming any, the DM can show it early and open it again, and the last vote in shows joint MVPs everywhere');
  await sam.click('.pnar [data-keep]');
  await sam.waitForSelector('.keeppic');
  // The picture itself, saved full size to look at
  writeFileSync(SHOTS + 'keepsake.png', Buffer.from((await sam.evaluate(async () => { const i = document.querySelector('.keeppic'); await i.decode(); const cv = document.createElement('canvas'); cv.width = i.naturalWidth; cv.height = i.naturalHeight; cv.getContext('2d').drawImage(i, 0, 0); return cv.toDataURL('image/png'); })).split(',')[1], 'base64'));
  const keep = await sam.evaluate(async () => { const i = document.querySelector('.keeppic'); await i.decode(); return { w: i.naturalWidth, h: i.naturalHeight, alt: i.alt, save: document.querySelector('.keepdlg a[download]')?.getAttribute('download') }; });
  if (keep.w !== 1080 || keep.h !== 1350 || !/Morwen helped/.test(keep.alt) || !/Maren Holt \(Sam\)/.test(keep.alt) || !/natural 20/.test(keep.alt) || !/Maren Holt: She lets the miller's lad win/.test(keep.alt) || !/Maren Holt won a free meal at the inn/.test(keep.alt) || !keep.alt.includes('The heroes sang the Keeper\'s Hymn together') || !keep.alt.includes('MVP: Maren Holt and Moss, with 1 vote each') || keep.save !== 'lost-lantern-keepsake.png') throw new Error('keepsake: ' + JSON.stringify(keep));
  await sam.keyboard.press('Escape');
  if (!(await dm.locator('#endChips [data-keep]').count())) throw new Error('the DM should be offered the keepsake too');
  ok(`the keepsake is a 1080×1350 picture of the ending, the heroes and their players, and the table's tally ("${keep.alt.split('. ').slice(2, 3)}")`);
  // Sound is the DM's switch; the TV needs one tap before a browser lets it play
  await dm.click('#tvSound');
  await tv.waitForSelector('.tvsnd:not([hidden])');
  await tv.locator('.tvsnd').click();
  await tv.waitForSelector('.tvsnd', { state: 'hidden' });
  await dm.click('#tvSound');
  ok('the DM switches the TV\'s sound on; the TV asks for one tap, then plays');
  await shot(tv, 'tv-ending');
  await dm.click('#endChips [data-end=""]');
  await tv.waitForFunction(() => getComputedStyle(document.querySelector('.tvspot')).display === 'none');
  ok('"Hide the ending" takes it off the TV');

  // A player reloads: same hero, same sheet
  await sam.reload();
  await sam.waitForSelector('.you:not([hidden]) .youc', { timeout: 25000 });
  if (await sam.evaluate(() => document.querySelector('#playMe details.mehow').open)) throw new Error('How to play should be folded away once the hero has been in a fight');
  ok('a player who reloads gets their hero back, with How to play folded away now they have fought');
  // Coming back through the start screen: the table is one tap away
  const samHome = await sam.context().newPage();
  await samHome.goto(base + '#/');
  await samHome.waitForSelector('.hback');
  const wb = await samHome.textContent('.hback'), wbHref = await samHome.getAttribute('.hback', 'href');
  if (!/Welcome back, Sam/.test(wb) || !/Continue as Maren Holt/.test(wb) || !wbHref.includes(`/play/${code}/lost-lantern`) || await samHome.$('dialog.tour')) throw new Error('start screen for a returning player: ' + wb + ' -> ' + wbHref);
  await samHome.close();
  const dmHome = await dm.context().newPage();
  await dmHome.goto(base + '#/');
  await dmHome.waitForSelector('.hback.dm');
  const wd = await dmHome.textContent('.hback.dm');
  if (!/Your table is waiting/.test(wd) || !wd.includes(code.slice(0, 3)) || !/2 heroes/.test(wd)) throw new Error('start screen for a returning DM: ' + wd);
  await dmHome.close();
  ok('the start screen says "Welcome back, Sam: continue as Maren Holt", and offers the DM their table');
  // The manuals: ? Help on a phone opens the one with no spoilers; only the DM screen links to the DM's part, which is
  // its own chunk under assets/dm-* (the files the service worker keeps off phones).
  if (await sam.getAttribute('#helpmenu a', 'href') !== '#/help' || await dm.getAttribute('#ckMenu a[href^="#/help"]', 'href') !== '#/help/dm') throw new Error('? Help should open #/help, and the DM screen #/help/dm');
  const samHelp = await sam.context().newPage(), helpJs = [];
  samHelp.on('request', r => { if (/\/assets\/.*\.js$/.test(r.url())) helpJs.push(r.url().split('/').pop()); });
  await samHelp.goto(base + '#/help');
  await samHelp.waitForSelector('.mbody h2');
  const helpText = await samHelp.textContent('.manual');
  if (!/Playing \(players\)/.test(helpText) || /Whisper|radiant|Hymn|Morwen|diary|Cinder|surrender|\bPip\b|wol(f|ves)/i.test(helpText) || await samHelp.$('a[href*="help/dm"]') || helpJs.some(f => f.startsWith('dm'))) throw new Error('the players\' manual should hold no spoilers and load nothing of the DM\'s: ' + helpJs.join(' '));
  await samHelp.close();
  // The tours are in the code every device downloads, so the DM's tour must not name the adventure's people or fights either.
  const shared = readdirSync(new URL('../../dist/assets/', import.meta.url)).filter(f => f.endsWith('.js') && !f.startsWith('dm'));
  const leak = shared.filter(f => /"pip" shows Pip|"wolves" starts the fight/.test(readFileSync(new URL('../../dist/assets/' + f, import.meta.url), 'utf8')));
  if (leak.length) throw new Error('the DM tour names the adventure in files phones download: ' + leak.join(' '));
  const dmHelp = await dm.context().newPage(), dmHelpJs = [];
  dmHelp.on('request', r => { if (/\/assets\/.*\.js$/.test(r.url())) dmHelpJs.push(r.url().split('/').pop()); });
  await dmHelp.goto(base + '#/help/dm');
  await dmHelp.waitForSelector('#the-last-fight-dm');
  if (!/Pale Whisper/.test(await dmHelp.textContent('.mbody')) || !(await dmHelp.$('#playing-players')) || !dmHelpJs.some(f => /^dm-manual-/.test(f))) throw new Error('the DM manual should hold the DM\'s part and then everyone\'s, from a dm-manual chunk: ' + dmHelpJs.join(' '));
  // A link written for GitHub (user-manual.md#on-the-tv) lands on the same page here.
  await dmHelp.click('.mbody a[href="#on-the-tv"] >> nth=0');
  await dmHelp.waitForFunction(() => Math.abs(document.getElementById('on-the-tv').getBoundingClientRect().top) < 40);
  await dmHelp.close();
  ok('? Help shows players the manual with no spoilers; the DM screen opens the DM manual, its own dm- chunk');
  // The DM reloads: game state survives, players reconnect
  await dm.reload();
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2, null, { timeout: 20000 });
  if (!(await dm.isChecked('#encAuto'))) throw new Error('the automatic settling should still be on after a reload');
  await alex.waitForFunction(() => /Connected/.test(document.querySelector('.tStatus')?.textContent || ''), null, { timeout: 40000 });
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .dotl.on').length === 2, null, { timeout: 40000 });
  if (!(await dm.$$eval('.stepc.done', l => l.map(x => x.dataset.step))).includes('2.1')) throw new Error('the run sheet\'s ticks should survive a reload');
  ok('the DM reloads; the game is restored and players reconnect on their own');

  await shot(sam, 'player-phone');
  await shot(dm, 'dm-top');

  // At the table with no internet: the DM's screen opens from what the DM's device kept. A player's device, which
  // never kept the DM's code, can't open it (and proves the network really is off).
  const peek = await sam.context().newPage();
  await dm.context().setOffline(true); await sam.context().setOffline(true);
  await peek.goto(`${base}#/dm/lost-lantern`);
  await peek.waitForSelector('#app h1', { timeout: 20000 });
  if (!/Something went wrong/.test(await peek.textContent('#app')) || await peek.$('.stepc')) throw new Error('a player\'s device should not be able to open the DM\'s screen offline');
  await dm.reload();
  await dm.waitForFunction(() => document.querySelectorAll('.stepc').length > 10 || /Something went wrong/.test(document.body.textContent || ''), null, { timeout: 20000 });
  if (await dm.$('.home h1') || !(await dm.$$('.stepc')).length) throw new Error('the DM\'s screen should open offline: ' + (await dm.textContent('#app')).slice(0, 200));
  await dm.context().setOffline(false); await sam.context().setOffline(false); await peek.close();
  ok('offline, the DM\'s screen still opens with its guide on the DM\'s device, and not on a player\'s');
  if (errors.length) { console.log('\nPage errors:\n' + errors.join('\n')); process.exitCode = 1; }
  else console.log(`\nAll ${step} checks passed. Screenshots in tests/e2e/shots/`);
} catch (e) {
  console.error('\nFAILED at step', step + 1, ':', e.message);
  if (errors.length) console.log('Page errors:\n' + errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  cleanup();
}
