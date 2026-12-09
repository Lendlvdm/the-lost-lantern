// End-to-end: a DM, two players and a TV, each in its own browser context (like separate devices),
// talking over WebRTC through a local PeerJS broker. Run: npm run build && npm run test:e2e
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 4173, PEER = 9000;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const procs = [];
const run = (cmd, args) => { const p = spawn(cmd, args, { stdio: 'pipe', detached: true }); procs.push(p); return p; };
const waitPort = async (port) => { for (let i = 0; i < 100; i++) { try { await fetch(`http://127.0.0.1:${port}/`); return; } catch { await new Promise(r => setTimeout(r, 200)); } } throw new Error('port ' + port + ' never opened'); };
// kill whole process groups: npx starts vite as a child that would otherwise outlive the test
const cleanup = () => procs.forEach(p => { try { process.kill(-p.pid); } catch { /* already gone */ } });
process.on('exit', cleanup);

process.env.E2E_PEER = `http://127.0.0.1:${PEER}`;   // vite preview adds this, and only this, to the live site's Content-Security-Policy
run('node', [new URL('./peer-server.mjs', import.meta.url).pathname, String(PEER), '127.0.0.1']);
run('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1']);
await waitPort(PEER); await waitPort(PORT);

const base = `http://127.0.0.1:${PORT}/?peer=http://127.0.0.1:${PEER}/ll`;
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
const errors = [];
// DM-only art (assets/dm.*) requested by each device, to prove players and the TV never get it early.
const dmArt = {};
let step = 0;
const ok = (msg) => console.log(`  ✓ ${++step}. ${msg}`);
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
  page.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_|peerjs|WebSocket|Failed to load resource/i.test(m.text())) errors.push(`[${name}] ${m.text()}`); });
  return page;
}
const shot = (p, n) => p.screenshot({ path: SHOTS + n + '.png' });

try {
  // DM opens the table
  const dm = await device('dm', { width: 1400, height: 900 }, { tours: true });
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
  const kick = async card => { await view('table'); for (let i = 0; i < 2; i++) await card.locator('[data-dmkick]').click(); await view('fight'); };   // Remove, tapped twice

  // First visit: the tour starts on its own, steps forward, and Esc ends it for good
  await dm.waitForSelector('dialog.tour[open]', { timeout: 5000 });
  await dm.click('.tournext');
  if (!/Get the table ready/i.test(await dm.textContent('#tourTitle')) || !/2 of 3/.test(await dm.textContent('.tourk'))) throw new Error('the DM tour should be three cards, the second about getting ready');
  if ((await dm.evaluate(() => scrollY + document.querySelector('#ckTable').scrollTop)) !== 0) throw new Error('a tour should never move the page');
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
  // Someone else's hero can't be claimed
  await alex.click('[data-me="change"]');
  if (!/Sam/.test(await alex.textContent('.ht[data-hero="Maren Holt"].taken'))) throw new Error('Maren\'s tile should say Sam has her');
  await alex.click('.ht[data-hero="Maren Holt"]');
  if (!(await alex.isDisabled('.herodlg .claim'))) throw new Error('Maren should be locked for Alex');
  await alex.keyboard.press('Escape');
  await alex.click('.pickback');
  await alex.waitForSelector('#playMe .mehp');
  ok('a claimed hero is locked for other players');

  // TV joins
  const tv = await device('tv', { width: 1600, height: 900 });
  await tv.goto(`${base}#/tv/${code}/lost-lantern`);
  await tv.waitForFunction(() => document.querySelectorAll('.tvp').length === 2, null, { timeout: 25000 });
  ok('TV shows the party');
  // The TV as a stage: no text smaller than 24px-on-a-1080p-screen, and the scene, the read-aloud band and the rail never overlap
  const tvAudit = what => tv.evaluate(what => {
    const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0' && !el.closest('[hidden]'); };
    const need = innerHeight * 24 / 1080 * Math.min(1, (innerWidth / innerHeight) / (16 / 9)) - 0.5, small = [];
    const w = document.createTreeWalker(document.querySelector('.tv'), NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const el = n.parentElement; if (n.textContent.trim() && vis(el) && !el.closest('.tvfs, .tvhelp, .helpmenu, svg') && parseFloat(getComputedStyle(el).fontSize) < need) small.push(n.textContent.trim().slice(0, 20)); }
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

  // DM moves to Act II: map moves on every device
  await dm.click('.dmbar .mini-acts button[data-a="2"]');
  await sam.waitForFunction(() => document.querySelector('.navAct')?.textContent === 'Act II');
  await tv.waitForFunction(() => /Mistwood/.test(document.querySelector('.tvact h2')?.textContent || ''));
  ok('Act II reaches the player and the TV');
  // Items unlock in Act II; Pip is revealed
  await sam.waitForSelector('.pnew:not([hidden])');
  const news = await sam.textContent('.pnew');
  if (!/Pip/.test(news) || !/Ember Shard/.test(news) || (await sam.textContent('#pt-story .badge')) !== '3') throw new Error('the phone should announce Pip, the Ember Shard and the Hymn: ' + news);
  if ((await sam.evaluate(() => window.__buzz.length)) < 1) throw new Error('the phone should buzz when something new is found');
  await sam.click('.pnew [data-see]');
  await sam.waitForSelector('.gear .item');
  await sam.waitForSelector('.pnew', { state: 'hidden' });
  if (!(await sam.locator('.ssub [data-sub="faces"].new').count()) || (await sam.textContent('#pt-story .badge')) !== '1') throw new Error('Faces should still be marked new until it is opened');
  await sam.click('.ssub [data-sub="faces"]');
  await sam.waitForSelector('.face[data-face="pip"]:not(.locked)');
  if (await sam.locator('#pt-story .badge').isVisible()) throw new Error('nothing should be marked new once it has been looked at');
  await sam.click('#pt-me');
  ok('Act II unlocks the Ember Shard and Pip: the phone says "New", See them opens What you carry, and Faces stays marked until it is opened');

  // Read-aloud text from the DM guide to the TV
  await dm.click('#p2 .ontv');
  await tv.waitForFunction(() => /Ember Shard throws a circle/.test(document.querySelector('.tvnar')?.textContent || ''));
  await sam.waitForSelector('.pnar:not([hidden])');
  ok('"Show on TV" puts read-aloud text on the TV and phones');

  // The DM's run sheet: the button says it's on the TV, ticking a step moves "You are here" on, and Guide jumps to it
  if (!/On the TV/.test(await dm.textContent('#p2 .ontv'))) throw new Error('the read-aloud button should say it is on the TV');
  if (await dm.$eval('#p2 .stepc.now', li => li.dataset.step) !== '2.1') throw new Error('Act II should start at step 1');
  await dm.click('#p2 [data-tick="2.1"]');
  await dm.waitForFunction(() => document.querySelector('#p2 .stepc.now')?.dataset.step === '2.2' && /1\/3/.test(document.querySelector('#t2')?.textContent || ''));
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
  await view('table');
  await dm.waitForFunction(() => [...document.querySelectorAll('.rolls li')].some(li => /Maren Holt/.test(li.textContent) && /Athletics/.test(li.textContent) && li.querySelector('.rt')?.textContent === '15'));
  await sam.click('.mehprow [data-hp="-1"]');
  await dm.waitForFunction(() => [...document.querySelectorAll('.tparty .pm')].some(x => /Maren/.test(x.textContent) && x.querySelector('.hpb b')?.textContent === '27'));
  await sam.click('.mehprow [data-hp="1"]');
  await dm.waitForFunction(() => [...document.querySelectorAll('.tparty .pm')].some(x => /Maren/.test(x.textContent) && x.querySelector('.hpb b')?.textContent === '28'));
  ok('the Me tab has hit points, the hero\'s best rolls and attacks on one screen: Athletics rolls d20 + 5 = 15 in one tap, and -1 / +1 reach the DM');

  // Text size: Larger scales the whole screen without anything falling off it
  await sam.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await sam.click('.tsize [data-tz="1.3"]');
  const big = await sam.evaluate(() => { const r = document.querySelector('.ptabs').getBoundingClientRect(), h = document.querySelector('.mehpv b').getBoundingClientRect().height; return { zoom: getComputedStyle(document.querySelector('#app')).zoom, wide: Math.round(document.documentElement.scrollWidth - innerWidth), tabs: r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, h: Math.round(h) }; });
  await sam.click('.tsize [data-tz="1"]');
  const normalH = await sam.evaluate(() => { scrollTo(0, 0); return Math.round(document.querySelector('.mehpv b').getBoundingClientRect().height); });
  if (big.zoom !== '1.3' || big.wide > 0 || !big.tabs || big.h <= normalH) throw new Error('text size Larger: ' + JSON.stringify({ big, normalH }));
  ok('the text-size setting makes everything 30% larger on a phone with nothing wider than the screen and the tabs still in place');

  // Roll request: DM asks, players roll from the card with their sheet bonus
  await dm.click('#reqPresets button:has-text("Sneak past the wolves")');
  await sam.waitForSelector('.preq:not([hidden])');
  if (!/bonus is already added/.test(await sam.textContent('.preq .hint1'))) throw new Error('the first roll request should carry a one-line tip');
  const bonusText = await sam.textContent('.preq p');
  await shot(sam, 'player-request');
  await sam.click('.preq [data-roll]');
  await alex.waitForSelector('.preq:not([hidden])');
  await alex.click('.preq [data-roll]');
  await dm.waitForFunction(() => document.querySelectorAll('#reqNow li:not(.wait)').length === 2, null, { timeout: 10000 });
  const results = await dm.textContent('#reqNow');
  if (!/pass|fail/.test(results)) throw new Error('request results not judged: ' + results);
  ok(`roll request answered by both players (${bonusText.trim()}) and judged against DC 12`);
  await tv.waitForSelector('.tvrolls li .rt');
  ok('the rolls appear on the TV');
  await tv.waitForTimeout(700);
  await tvAudit('map, read-aloud and a roll');
  if ((await tv.evaluate(() => getComputedStyle(document.querySelector('.tvroll')).position)) !== 'static') throw new Error('the last roll should have its own place in the rail');
  ok('on the TV the map, the read-aloud band and the last roll each have their own space, and nothing is smaller than 24px at 1080p');

  // DM damages Maren: her phone's sheet follows
  await dm.click('.tparty .pm:has-text("Maren Holt") [data-dmhp="-5"]');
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
  const keptBy = p => p.evaluate(async () => { const out = { pre: 0, prePics: 0, art: 0, dm: 0 }; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) { const u = new URL(r.url).pathname; if (/precache/.test(k)) { out.pre++; if (/\.(webp|png)$/.test(u) && u.startsWith('/assets/')) out.prePics++; } else { out.art++; if (u.startsWith('/assets/dm.')) out.dm++; } } return out; });
  await sam.waitForFunction(async () => (await caches.keys()).some(k => k === 'art'), null, { timeout: 30000 });
  const kSam = await keptBy(sam), kDm = await keptBy(dm);
  if (kSam.prePics || kDm.prePics || kSam.dm || kSam.pre < 20 || kSam.art < 5) throw new Error('what devices keep for offline: ' + JSON.stringify({ kSam, kDm }));
  ok('painted art loads everywhere; no DM-only art on phones or the TV; the up-front download has no pictures in it, and each device keeps its own');

  // Fight: one tap on the step adds the wolves (sized for 2 players) and the heroes, opens the Fight view and the stat
  // block, and asks for initiative. It starts by itself once both phones have rolled.
  await dm.click('#p2 [data-setup]');
  await dm.waitForFunction(() => document.querySelectorAll('ol.enc li.k-monster').length === 2 && document.querySelectorAll('ol.enc li.k-hero').length === 2 && /Asking: Initiative/.test(document.querySelector('#reqNow')?.textContent || ''));
  if (!(await dm.locator('#cFight').isVisible()) || !(await dm.locator('#encBlocks details[open] .sb').isVisible())) throw new Error('the Fight view should open with the wolf\'s stat block showing');
  if (!/Waiting for initiative from/.test(await dm.textContent('#encWait')) || await tv.locator('.tvenc li').count()) throw new Error('the fight should wait for initiative before it starts');
  for (const p of [sam, alex]) { await p.waitForFunction(() => /Initiative/.test(document.querySelector('.preq:not([hidden])')?.textContent || '')); await p.click('.preq [data-roll]'); }
  await dm.waitForSelector('ol.enc li.now');
  await tv.waitForSelector('.tvenc:not([hidden]) li');
  const tvEnc = await tv.textContent('.tvenc');
  if (/\b11\b\/11/.test(tvEnc)) throw new Error('monster HP leaked to TV');
  const wolves = await dm.$$eval('ol.enc li.k-monster', l => l.length);
  if (wolves !== 2) throw new Error('expected 2 wolves for 2 players, got ' + wolves);
  ok('Start the fight on a step sets up 2 wolves (sized for 2 players) and the heroes, and begins once both phones roll initiative; no monster HP on the TV');
  await tv.waitForFunction(() => [...document.querySelectorAll('.tvenc img.ftok')].some(i => /dm\.monster\.wolf\.token/.test(i.src) && i.naturalWidth > 0));
  // The TV follows the turn, so it may show a wolf's picture as well as its token, but nothing else of the DM's art.
  if ((dmArt.tv || []).some(f => !/wolf\.(token|portrait)/.test(f))) throw new Error('the TV fetched other DM art: ' + dmArt.tv);
  if ([...(dmArt.Sam || []), ...(dmArt.Alex || [])].some(f => !/wolf\.token/.test(f))) throw new Error('a phone fetched other DM art: ' + JSON.stringify(dmArt));
  ok('the TV shows the wolves\' token (and picture, on their turn) once they are in the fight, and nothing else of the DM\'s art');

  // Phones show the turn order, with health words for monsters and no monster numbers
  await sam.waitForSelector('.pfight:not([hidden]) li.now');
  const strip = await sam.textContent('.pfight');
  if (!/Wolf 1/.test(strip) || !/Maren Holt/.test(strip) || !/Unhurt/.test(strip)) throw new Error('phone fight strip is missing fighters: ' + strip);
  if (/\b11\/11\b/.test(strip)) throw new Error('monster HP leaked to a phone');
  if (await sam.$$eval('.pfight li', l => l.length) !== 4) throw new Error('expected 4 fighters on the phone');
  ok('phones show the turn order with tokens and health words, never monster HP');
  await shot(sam, 'player-fight');

  // Their initiative rolls set the heroes' places, and the request is over
  await dm.waitForFunction(() => [...document.querySelectorAll('ol.enc li.k-hero input[data-init]')].every(i => +i.value > 0) && !/Asking/.test(document.querySelector('#reqNow')?.textContent || ''));
  await sam.waitForSelector('.preq', { state: 'hidden' });
  if (!/running/.test(await dm.textContent('#p2 [data-setup]'))) throw new Error('the step\'s button should say the fight is running');
  ok('the initiative rolls fill the heroes\' places in the fight, and the request closes by itself');

  // Move the turn to Maren: the TV follows the turn and shows her
  for (let i = 0; i < 6 && !/Maren Holt/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
  await tv.waitForFunction(() => document.querySelector('.tvspot:not([hidden]) .spotcard.herocard h2')?.textContent === 'Maren Holt');
  await sam.waitForSelector('.pfight.mine');
  if (!(await sam.evaluate(() => window.__buzz.some(p => Array.isArray(p) && p.length === 3)))) throw new Error('the phone should buzz when it is your turn');
  ok('on Maren\'s turn the TV shows her, and her phone buzzes and says Your turn!');
  await tv.waitForTimeout(700);
  await tvAudit('a hero\'s turn in a fight');
  for (const [who, p] of [['the DM\'s screen', dm], ['a player\'s phone', sam], ['the TV', tv]]) {
    await p.evaluate(AXE);
    const bad = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id} ×${v.nodes.length} (${v.nodes[0].target.join(' ').slice(0, 60)})`));
    if (bad.length) throw new Error(`accessibility on ${who}: ${bad.join('; ')}`);
  }
  ok('no serious accessibility problems (contrast, names, labels, focus) on the DM\'s screen, a phone or the TV in the middle of a fight');
  // A player attacks from the phone: a natural 20 is a critical hit; the damage waits for the DM
  await force(sam, 19);
  if (!(await sam.$('.patk [data-atgt]'))) await sam.click('.pfight [data-atkt]');
  await sam.click('.patk [data-atgt]');
  await force(sam, null);
  await tv.waitForFunction(() => /Longsword → Wolf 1/.test(document.querySelector('.tvroll')?.textContent || '') && /Hit!/.test(document.querySelector('.tvroll')?.textContent || ''));
  await sam.waitForFunction(() => /Critical hit!/.test(document.querySelector('.patk .res')?.textContent || ''));
  await dm.waitForSelector('#encPending li [data-papply]');
  const owed = await dm.$eval('#encPending li [data-pamt]', i => +i.value);
  if (owed !== 11) throw new Error('critical longsword should do 4+4+3 = 11, queued ' + owed);
  if (!/^11\/11$/.test((await dm.textContent('ol.enc li.k-monster .hp')).trim())) throw new Error('damage applied before the DM said so');
  await tv.waitForFunction(() => /Natural 20/.test(document.querySelector('.tvmoment.nat20:not([hidden])')?.textContent || ''));
  await dm.click('#encPending [data-papply]');
  await tv.waitForFunction(() => /Down/.test(document.querySelector('.tvenc')?.textContent || ''));
  ok('a player\'s attack is judged against the wolf\'s armour, the TV holds a beat for the natural 20, and the DM applies the damage');
  // Tips show the first time only: Sam has now answered a roll request and attacked, the DM has ticked a step and applied damage
  const tips = { samRoll: await sam.evaluate(() => localStorage.getItem('ll:hint:roll')), samTurn: await sam.evaluate(() => localStorage.getItem('ll:hint:turn')), dmGuide: await dm.locator('[data-hint="guide"]').count(), dmApply: await dm.evaluate(() => localStorage.getItem('ll:hint:apply')), samPanel: await sam.locator('.patk .hint1').count() };
  if (tips.samRoll !== 'true' || tips.samTurn !== 'true' || tips.dmGuide !== 0 || tips.dmApply !== 'true' || tips.samPanel !== 0) throw new Error('tips should go once the thing has been done: ' + JSON.stringify(tips));
  ok('one-line tips appear the first time (a roll request, your turn, damage to apply, the run sheet) and never again once it\'s done');
  // One action a turn: the Longsword is spent until her next turn
  await sam.waitForFunction(() => document.querySelector('.patk [data-asel="0"]')?.disabled && !document.querySelector('.patk [data-atgt]'));
  const rolled = await dm.$$eval('#encPending li', l => l.length);
  await sam.evaluate(() => document.querySelector('.patk [data-asel="0"]')?.click());
  await sam.waitForTimeout(400);
  if (await dm.$$eval('#encPending li', l => l.length) !== rolled) throw new Error('a second attack in one turn got through');
  ok('a player gets one attack with their action each turn');

  // A monster attacks from the DM's screen; the damage reaches the player's own sheet once applied
  const hpOf = async () => +((await sam.textContent('.you .youc span')).match(/(\d+) \/ \d+ HP/) || [])[1];
  const before = await hpOf();
  await force(dm, 19);
  await dm.click('ol.enc li.k-monster:not(.out) [data-atk="0"]');
  await dm.click('ol.enc .pick [data-tgt^="h-"]');
  await force(dm, null);
  await dm.waitForSelector('#encPending li [data-papply]');
  const target = await dm.textContent('#encPending li b');
  await dm.click('#encPending [data-papply]');
  if (target === 'Maren Holt') {
    await sam.waitForFunction(b => { const m = (document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/); return m && +m[1] < b; }, before);
  }
  ok(`a wolf bites ${target}; the DM applies it and the hero\'s HP drops`);

  // Healing with her bonus action: Second Wind on herself, applied by the DM
  const hurt = await hpOf();
  await sam.click('.patk [data-asel="1"]');
  await sam.click('.patk [data-ahealt]');
  await dm.waitForSelector('#encPending li.healp [data-papply]');
  await dm.click('#encPending li.healp [data-papply]');
  await sam.waitForFunction(b => { const m = (document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/); return m && +m[1] > b; }, hurt);
  ok('Second Wind heals Maren once the DM applies it');

  // A save attack from a monster: the Pale Whisper's Wave of Forgetting goes to both heroes' phones.
  // Dice fixed: the damage is 2d8 = 4 + 4 = 8; Maren rolls a 1 (fails), Moss a 20 (saves, half = 4).
  const hpText = p => p.textContent('.you .youc span').then(t => +(t.match(/(\d+) \/ \d+ HP/) || [])[1]);
  await dm.click('#encPresets button:has-text("The Pale Whisper")');
  const whisper = dm.locator('ol.enc li', { hasText: 'The Pale Whisper' });
  await whisper.waitFor();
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
  await dm.waitForFunction(() => document.querySelectorAll('#encPending li [data-papply]').length >= 2);
  const queued = await dm.$$eval('#encPending li', l => l.map(li => `${li.querySelector('b')?.textContent}:${li.querySelector('[data-pamt]')?.value}:${/failed/.test(li.textContent) ? 'failed' : /half/.test(li.textContent) ? 'half' : '?'}`));
  if (!queued.includes('Maren Holt:8:failed') || !queued.includes('Moss:4:half')) throw new Error('save damage queued wrong: ' + queued.join(', '));
  await dm.click('#encPending [data-papplyall]');
  await sam.waitForFunction(b => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === b - 8, samHp);
  await alex.waitForFunction(b => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === b - 4, alexHp);
  ok('the Whisper\'s Wave of Forgetting: Maren fails her save and takes 8, Moss saves and takes 4');

  // A save attack from a hero: Moss casts Moonbeam on the Whisper on her turn; the DM rolls the Whisper's save.
  // Dice fixed: Moonbeam does 2d10 = 10 + 10 = 20; the Whisper rolls a 1 (+2 Constitution) and fails.
  for (let i = 0; i < 8 && !/Moss/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
  await alex.waitForSelector('.pfight.mine .patk');
  await force(alex, 19);
  await alex.locator('.patk [data-atgt]', { hasText: 'The Pale Whisper' }).click();
  await force(alex, null);
  await dm.waitForSelector('#encPending li [data-psave]');
  if (!/DC 13 Constitution save against Moonbeam/.test(await dm.textContent('#encPending'))) throw new Error('Moonbeam should ask for a DC 13 Constitution save');
  await force(dm, 0);
  await dm.click('#encPending [data-psave]');
  await force(dm, null);
  await tv.waitForFunction(() => /Constitution save vs Moonbeam/.test(document.querySelector('.tvroll')?.textContent || '') && /Failed/.test(document.querySelector('.tvroll')?.textContent || ''));
  await dm.waitForFunction(() => [...document.querySelectorAll('#encPending li')].some(li => /Pale Whisper/.test(li.textContent) && li.querySelector('[data-pamt]')?.value === '20'));
  await dm.locator('#encPending li', { hasText: 'The Pale Whisper' }).locator('[data-papply]').click();
  await dm.waitForFunction(() => /^15\/35$/.test([...document.querySelectorAll('ol.enc li')].find(li => /Pale Whisper/.test(li.textContent))?.querySelector('.hp')?.textContent.trim() || ''));
  ok('Moss\'s Moonbeam: the DM rolls the Whisper\'s save, it fails, and takes the full 20 once applied');

  // Healing from the DM's side: Morwen, talked round, fights beside the heroes and heals them.
  // Dice fixed: 1d8+2 = 4 + 2 = 6. The DM lowers one heal to 3 before applying it, and a big heal stops at full HP.
  const hpOf2 = p => p.textContent('.you .youc span').then(t => { const m = t.match(/(\d+) \/ (\d+) HP/); return { hp: +m[1], max: +m[2] }; });
  await dm.click('#chS'); await dm.click('#chS');                          // two successes: Morwen is convinced
  await dm.click('#encPresets button:has-text("Morwen")');
  const morwen = dm.locator('ol.enc li.k-ally', { hasText: 'Morwen Vell' });
  await morwen.waitFor();
  const heal = async (who, amount) => {
    await morwen.locator('[data-atk="3"]').click();                       // her Healing
    await force(dm, 19);
    await dm.locator('ol.enc .pick [data-healt]', { hasText: who }).click();
    await force(dm, null);
    const row = dm.locator('#encPending li.healp', { hasText: who });
    await row.waitFor();
    const rolled = await row.locator('[data-pamt]').inputValue();
    if (rolled !== '6') throw new Error('Morwen\'s heal should be 1d8+2 = 6, queued ' + rolled);
    await row.locator('[data-pamt]').fill(String(amount));
    await row.locator('[data-papply]').click();
  };
  const maren = await hpOf2(sam);
  await heal('Maren Holt', 3);
  await tv.waitForFunction(() => /Healing → Maren Holt/.test(document.querySelector('.tvroll')?.textContent || '') && /Healing/.test(document.querySelector('.tvroll .pass')?.textContent || ''));
  await sam.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, Math.min(maren.max, maren.hp + 3));
  const moss = await hpOf2(alex);
  await heal('Moss', 99);
  await alex.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, moss.max);
  ok(`Morwen heals as an ally: the DM trims one heal to 3 (Maren ${maren.hp} → ${Math.min(maren.max, maren.hp + 3)}) and a big one stops at Moss's full ${moss.max} HP`);

  // Lay on Hands: a third player joins as Seraphine Vale and heals Moss on her turn.
  // She asks for 40 but her pool is 15, and the heal can't take Moss past full; it uses her action.
  const jo = await join('Jo', 'Seraphine Vale');
  await dm.click('#encHeroes');
  const mossRow = dm.locator('ol.enc li', { hasText: 'Moss' });
  await mossRow.locator('[data-d="-5"]').click();
  await alex.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, moss.max - 5);
  for (let i = 0; i < 10 && !/Seraphine Vale/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
  await jo.waitForSelector('.pfight.mine .patk');
  await jo.click('.patk [data-asel="1"]');                                  // Lay on Hands
  await jo.fill('.patk [data-layamt]', '40');
  await jo.locator('.patk [data-ahealt]', { hasText: 'Moss' }).click();
  const loh = dm.locator('#encPending li.healp', { hasText: 'Lay on Hands from Seraphine Vale' });
  await loh.waitFor();
  if (await loh.locator('[data-pamt]').inputValue() !== '15') throw new Error('Lay on Hands should be held to its 15-point pool');
  await jo.waitForFunction(() => document.querySelector('.patk [data-asel="0"]')?.disabled && /Action: used/.test(document.querySelector('.patk .budget')?.textContent || ''));
  await loh.locator('[data-papply]').click();
  await alex.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, moss.max);
  ok(`Lay on Hands: Seraphine asks for 40, the pool gives 15, it uses her action, and Moss goes from ${moss.max - 5} back to a full ${moss.max}`);
  // Jo leaves again (Remove, tapped twice), so the rest of the run is the two-player table it was
  const joCard = dm.locator('.tparty .pm', { hasText: 'Seraphine Vale' });
  await kick(joCard);
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2 && ![...document.querySelectorAll('ol.enc li')].some(li => /Seraphine/.test(li.textContent)));
  await jo.context().close();

  // Healing Word: a player joins as Brother Odo and heals Maren from a distance with his bonus action.
  // Dice fixed: 1d4+6 = 4 + 6 = 10. The bonus action is spent; his action (Sacred Flame) is still free.
  const pat = await join('Pat', 'Brother Odo');
  await dm.click('#encHeroes');
  const marenRow = dm.locator('ol.enc li', { hasText: 'Maren Holt' });
  const fullMaren = await hpOf2(sam);
  await marenRow.locator('[data-d="-5"]').click(); await marenRow.locator('[data-d="-5"]').click();
  await sam.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, Math.max(0, fullMaren.hp - 10));
  const hurtMaren = await hpOf2(sam);
  for (let i = 0; i < 10 && !/Brother Odo/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
  await pat.waitForSelector('.pfight.mine .patk');
  await pat.locator('.patk [data-asel]', { hasText: 'Healing Word' }).click();
  await force(pat, 19);
  await pat.locator('.patk [data-ahealt]', { hasText: 'Maren Holt' }).click();
  await force(pat, null);
  const hw = dm.locator('#encPending li.healp', { hasText: 'Healing Word from Brother Odo' });
  await hw.waitFor();
  if (await hw.locator('[data-pamt]').inputValue() !== '10') throw new Error('Healing Word should be 1d4+6 = 10');
  await pat.waitForFunction(() => {
    const btn = name => [...document.querySelectorAll('.patk [data-asel]')].find(b => b.textContent.includes(name));
    const budget = document.querySelector('.patk .budget')?.textContent || '';
    return /Bonus action: used/.test(budget) && /Action: free/.test(budget) && btn('Healing Word')?.disabled && btn('Spiritual Weapon')?.disabled && !btn('Sacred Flame')?.disabled;
  });
  await tv.waitForFunction(() => /Healing Word → Maren Holt/.test(document.querySelector('.tvroll')?.textContent || ''));
  await hw.locator('[data-papply]').click();
  const healed = Math.min(hurtMaren.max, hurtMaren.hp + 10);
  await sam.waitForFunction(x => +((document.querySelector('.you .youc span')?.textContent || '').match(/(\d+) \/ \d+ HP/) || [])[1] === x, healed);
  ok(`Healing Word: Brother Odo heals Maren for 10 with his bonus action (${hurtMaren.hp} → ${healed}), and his action is still free`);
  const patCard = dm.locator('.tparty .pm', { hasText: 'Brother Odo' });
  await kick(patCard);
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2 && ![...document.querySelectorAll('ol.enc li')].some(li => /Brother Odo/.test(li.textContent)));
  await pat.context().close();

  // Burning Hands: a player joins as Ember and catches two wolves in the cone with one cast.
  // Dice fixed: 3d6 = 2 + 2 + 2 = 6, rolled once for both. Wolf 2 fails its DC 13 Dexterity save (takes 6);
  // the Whisper's wolf saves (takes half, 3). It uses Ember's action, so Fire Bolt is greyed out.
  const em = await join('Em', 'Ember');
  await dm.click('#encHeroes');
  const fighterRow = name => dm.locator('ol.enc li').filter({ has: dm.locator('.nm', { hasText: new RegExp(`^${name}AC`) }) });
  const hpTextOf = async name => (await fighterRow(name).locator('.hp').textContent()).trim();
  if (await hpTextOf('Wolf 2') !== '11/11' || await hpTextOf('Wolf') !== '11/11') throw new Error('both wolves should start unhurt');
  for (let i = 0; i < 12 && !/^Ember/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
  await em.waitForSelector('.pfight.mine .patk');
  await em.locator('.patk [data-asel]', { hasText: 'Burning Hands' }).click();
  await em.locator('.patk [data-aarea]').filter({ hasText: /^Wolf 2$/ }).click();
  await em.locator('.patk [data-aarea]').filter({ hasText: /^Wolf$/ }).click();
  if (!/Cast Burning Hands on 2/.test(await em.textContent('.patk [data-acast]'))) throw new Error('two wolves should be caught');
  await force(em, 19);
  await em.click('.patk [data-acast]');
  await force(em, null);
  const saveRow = name => dm.locator('#encPending li', { hasText: `${name} makes a DC 13 Dexterity save against Burning Hands` });
  await saveRow('Wolf 2').waitFor(); await saveRow('Wolf').waitFor();
  for (const n of ['Wolf 2', 'Wolf']) if (!/6 damage if it fails, half if it saves/.test(await saveRow(n).textContent())) throw new Error(`${n} should face the same 6 damage`);
  await em.waitForFunction(() => /Action: used/.test(document.querySelector('.patk .budget')?.textContent || '') && [...document.querySelectorAll('.patk [data-asel]')].find(b => b.textContent.includes('Fire Bolt'))?.disabled);
  await force(dm, 0); await saveRow('Wolf 2').locator('[data-psave]').click();
  await force(dm, 19); await saveRow('Wolf').locator('[data-psave]').click(); await force(dm, null);
  await tv.waitForFunction(() => /Dexterity save vs Burning Hands/.test(document.querySelector('.tvroll')?.textContent || ''));
  const dmgRow = (name, n) => dm.locator('#encPending li').filter({ has: dm.locator('b', { hasText: new RegExp(`^${name}$`) }) }).filter({ hasText: 'Burning Hands' });
  await dmgRow('Wolf 2').locator('[data-papply]').waitFor(); await dmgRow('Wolf').locator('[data-papply]').waitFor();
  const bhOwed = [await dmgRow('Wolf 2').locator('[data-pamt]').inputValue(), await dmgRow('Wolf').locator('[data-pamt]').inputValue()];
  if (bhOwed.join(',') !== '6,3') throw new Error('Burning Hands should queue 6 (failed) and 3 (saved), got ' + bhOwed);
  await dmgRow('Wolf 2').locator('[data-papply]').click();
  await dmgRow('Wolf').locator('[data-papply]').click();
  await dm.waitForFunction(() => {
    const hp = n => [...document.querySelectorAll('ol.enc li')].find(li => new RegExp(`^${n}AC`).test(li.querySelector('.nm')?.textContent || ''))?.querySelector('.hp')?.textContent.trim();
    return hp('Wolf 2') === '5/11' && hp('Wolf') === '8/11';
  });
  ok('Burning Hands: one cast catches two wolves, one damage roll of 6, Wolf 2 fails (11 → 5) and the other saves for half (11 → 8)');
  const emCard = dm.locator('.tparty .pm', { hasText: 'Ember' });
  await kick(emCard);
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2 && ![...document.querySelectorAll('ol.enc li')].some(li => /^Ember/.test(li.querySelector('.nm')?.textContent || '')));
  await em.context().close();

  // Scorching Ray: Ember rejoins and fires three rays from one action at the Pale Whisper.
  // Dice fixed: each ray rolls 15 + 5 = 20 to hit (AC 13, not a critical) and 2d6 = 3 + 3 = 6.
  const em2 = await join('Em', 'Ember');
  await dm.click('#encHeroes');
  const whisperHp = async () => (await fighterRow('The Pale Whisper').locator('.hp').textContent()).trim();
  if (await whisperHp() !== '15/35') throw new Error('the Whisper should be at 15/35 after Moonbeam, is ' + await whisperHp());
  for (let i = 0; i < 12 && !/^Ember/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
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
  if (amounts.join(',') !== '6,6,6' || await rays() !== 3) throw new Error('three rays of 6 should be queued, got ' + amounts);
  if (await whisperHp() !== '15/35') throw new Error('the rays changed HP before the DM applied them');
  await dm.click('#encPending [data-papplyall]');
  await tv.waitForFunction(() => [...document.querySelectorAll('.tvenc li')].some(li => /Pale Whisper/.test(li.textContent) && /Down/.test(li.textContent)));
  if (await whisperHp() !== '0/35') throw new Error('three rays of 6 should take the Whisper from 15 to 0');
  ok('Scorching Ray: three rays from one action, each rolled to hit; a fourth is greyed out, and Apply all takes the Whisper from 15 to 0');
  const em2Card = dm.locator('.tparty .pm', { hasText: 'Ember' });
  await kick(em2Card);
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2 && ![...document.querySelectorAll('ol.enc li')].some(li => /^Ember/.test(li.querySelector('.nm')?.textContent || '')));
  await em2.context().close();

  // Vicious Mockery: a player joins as Lark and mocks Wolf 2. It's a DC 13 Wisdom save with no damage on a save.
  // Dice fixed: 1d4 = 4 on a failure; the wolf rolls 20 + 1 and saves, so nothing happens to it.
  // It's Lark's action, so Healing Word (a bonus action) stays free.
  const lark = await join('Lou', 'Lark Merriweather');
  await dm.click('#encHeroes');
  const wolf2Hp = async () => (await fighterRow('Wolf 2').locator('.hp').textContent()).trim();
  const wolf2Before = await wolf2Hp();
  for (let i = 0; i < 12 && !/^Lark Merriweather/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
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
  const larkCard = dm.locator('.tparty .pm', { hasText: 'Lark Merriweather' });
  await kick(larkCard);
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2 && ![...document.querySelectorAll('ol.enc li')].some(li => /^Lark/.test(li.querySelector('.nm')?.textContent || '')));
  await lark.context().close();

  // ---- Hidden monsters: off the TV and phones, not a target, and their turn isn't shown ----
  await dm.fill('#encName', 'Lurker'); await dm.fill('#encHp', '9'); await dm.fill('#encAc', '12'); await dm.fill('#encInit', '3');
  await dm.click('#encAdd');
  const lurker = dm.locator('ol.enc li', { hasText: 'Lurker' });
  await lurker.waitFor();
  await lurker.locator('[data-hide="1"]').click();
  await dm.waitForSelector('ol.enc li.hid');
  await tv.waitForFunction(() => !/Lurker/.test(document.querySelector('.tvenc')?.textContent || ''));
  await sam.waitForFunction(() => !/Lurker/.test(document.querySelector('.pfight')?.textContent || ''));
  await alex.waitForFunction(() => !/Lurker/.test(document.querySelector('.pfight')?.textContent || ''));
  for (let i = 0; i < 12 && !/Lurker/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
  if (!/Lurker/.test(await dm.textContent('ol.enc li.now .nm'))) throw new Error('the turn should reach the hidden monster');
  await tv.waitForTimeout(700);
  // What's actually showing: the spotlight layer if it's up, and the fight list (hidden layers keep their old text)
  const tvSees = await tv.evaluate(() => [...document.querySelectorAll('.tvspot, .tvenc, .tvnar')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.textContent).join(' | '));
  if (/Lurker/.test(tvSees)) throw new Error('the TV showed the hidden monster\'s turn: ' + tvSees.replace(/\s+/g, ' ').slice(0, 600));
  for (let i = 0; i < 12 && !/Maren Holt/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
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
  await dm.waitForFunction(() => [...document.querySelectorAll('.rolls li')].filter(li => /Maren Holt/.test(li.textContent) && /Listen at the door/.test(li.textContent)).length >= 2);
  const answers = await dm.$$eval('#reqNow li', l => l.map(li => li.textContent));
  if (answers.filter(t => /Maren Holt/.test(t)).length !== 1 || answers.find(t => /Maren Holt/.test(t)) !== firstAnswer || !/fail/.test(firstAnswer)) throw new Error('only the first answer should count: ' + answers.join(' | '));
  await dm.click('#reqClear');
  ok('a second answer to the same roll request shows as an ordinary roll and doesn\'t change the result');

  // ---- Misses and advantage: Maren rolls with advantage and gets two 1s; nothing is queued ----
  await sam.waitForSelector('.pfight.mine .patk [data-amode="a"]');
  const queuedBefore = await dm.$$eval('#encPending li', l => l.length);
  await sam.click('.patk [data-amode="a"]');
  await force(sam, 0);
  await sam.locator('.patk [data-atgt]', { hasText: /^Wolf 2$/ }).click();
  await force(sam, null);
  await tv.waitForFunction(() => { const t = document.querySelector('.tvroll')?.textContent || ''; return /Longsword → Wolf 2/.test(t) && /rolled 1 and 1, kept 1/.test(t) && /Miss/.test(t); });
  await sam.waitForFunction(() => /Miss\./.test(document.querySelector('.patk .res')?.textContent || ''));
  if (await dm.$$eval('#encPending li', l => l.length) !== queuedBefore) throw new Error('a miss should queue nothing');
  // A wolf bites Maren with disadvantage: both dice 20, a critical; the DM skips it
  const marenBefore = await hpOf2(sam);
  await view('fight');
  await fighterRow('Wolf 2').locator('[data-atk="0"]').click();
  await dm.click('ol.enc .pick [data-mode="d"]');
  await force(dm, 19);
  await dm.locator('ol.enc .pick [data-tgt]', { hasText: 'Maren Holt' }).click();
  await force(dm, null);
  await tv.waitForFunction(() => /rolled 20 and 20, kept 20/.test(document.querySelector('.tvroll')?.textContent || ''));
  const bite = dm.locator('#encPending li', { hasText: 'Bite (piercing) from Wolf 2, critical hit' });
  await bite.waitFor();
  await bite.locator('[data-pskip]').click();
  await dm.waitForFunction(() => ![...document.querySelectorAll('#encPending li')].some(li => /Bite \(piercing\) from Wolf 2/.test(li.textContent)));
  await sam.waitForTimeout(500);
  if ((await hpOf2(sam)).hp !== marenBefore.hp) throw new Error('a skipped hit should change nothing');
  ok('misses and advantage: two 1s with advantage miss and queue nothing; a critical bite with disadvantage is skipped and Maren\'s HP is unchanged');

  // ---- Extras and an extra action: Tess's Sneak Attack adds 2d6; a second swing needs the DM's extra action ----
  // Dice fixed: d20 15 + 5 = 20 hits; each d6 rolls 3, so 1d6+3 = 6 and with Sneak Attack 1d6+2d6+3 = 12.
  const tess = await join('Ty', 'Tess Quickfingers');
  await dm.click('#encHeroes');
  for (let i = 0; i < 12 && !/^Tess Quickfingers/.test(await dm.textContent('ol.enc li.now .nm')); i++) await dm.click('#encNext');
  await tess.waitForSelector('.pfight.mine .patk');
  await tess.locator('.patk [data-asel]', { hasText: 'Shortsword' }).click();
  await tess.locator('.patk [data-aext]', { hasText: 'Sneak Attack' }).click();
  await force(tess, 14);
  await tess.locator('.patk [data-atgt]', { hasText: /^Wolf$/ }).click();
  await force(tess, null);
  const sneak = dm.locator('#encPending li', { hasText: 'Shortsword (piercing) from Tess Quickfingers' });
  await sneak.waitFor();
  if (await sneak.locator('[data-pamt]').inputValue() !== '12') throw new Error('Shortsword with Sneak Attack should be 1d6+2d6+3 = 12');
  await tess.waitForFunction(() => [...document.querySelectorAll('.patk [data-asel]')].every(b => b.disabled) && !document.querySelector('.patk [data-atgt]'));
  await dm.click('#encExtra');
  await tess.waitForFunction(() => /Action ×2: free/.test(document.querySelector('.patk .budget')?.textContent || '') && !document.querySelector('.patk [data-asel]')?.disabled);
  await tess.locator('.patk [data-asel]', { hasText: 'Shortsword' }).click();
  await force(tess, 14);
  await tess.locator('.patk [data-atgt]', { hasText: /^Wolf 2$/ }).click();
  await force(tess, null);
  await dm.waitForFunction(() => [...document.querySelectorAll('#encPending li')].filter(li => /Shortsword \(piercing\) from Tess/.test(li.textContent)).length === 2);
  const tessHits = await dm.$$eval('#encPending li', l => l.filter(li => /from Tess/.test(li.textContent)).map(li => `${li.querySelector('b').textContent}:${li.querySelector('[data-pamt]').value}`));
  if (tessHits.join(',') !== 'Wolf:12,Wolf 2:6') throw new Error('expected Wolf:12 and Wolf 2:6, got ' + tessHits);
  await dm.click('#encPending [data-papplyall]');
  await tv.waitForFunction(() => [...document.querySelectorAll('.tvenc li')].filter(li => /^\d*Wolf( 2)?$/.test((li.querySelector('span')?.textContent || '').trim()) && /Down/.test(li.textContent)).length === 2);
  ok('extras and an extra action: Sneak Attack makes Tess\'s hit 12 instead of 6, and the DM\'s extra action lets her swing again');
  const tessCard = dm.locator('.tparty .pm', { hasText: 'Tess Quickfingers' });
  await kick(tessCard);
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2);
  await tess.context().close();

  // The DM puts the wolf's portrait on the TV; only the TV fetches it
  await dm.click('#encShow [data-monshow="wolf"]');
  await tv.waitForFunction(() => { const i = document.querySelector('.tvspot:not([hidden]) .spotcard.monster img'); return !!i && /dm\.monster\.wolf\.portrait/.test(i.src) && i.naturalWidth > 0; });
  if ([...(dmArt.Sam || []), ...(dmArt.Alex || [])].some(f => /portrait/.test(f))) throw new Error('a phone fetched a monster portrait');
  ok('"Show on TV" puts the wolf\'s portrait on the TV, and only there');
  await shot(tv, 'tv-monster');
  await dm.click('#encShow [data-spotoff]');
  await tv.waitForFunction(() => getComputedStyle(document.querySelector('.tvspot')).display === 'none');
  await dm.click('ol.enc li.k-monster [data-d="-1"]');
  await tv.waitForFunction(() => /Hurt|Bloodied|Down/.test(document.querySelector('.tvenc')?.textContent || ''));
  ok('wounding a wolf shows as a health word on the TV');
  await shot(tv, 'tv-fight');
  await shot(dm, 'dm-console');

  // ---- The cockpit's quick controls: number pad, undo, keyboard, search, and the phone layout ----
  await view('fight');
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
  for (const t of ['fight', 'table', 'tv', 'guide']) {
    await view(t);
    const ph = await phone();
    if (ph.tabs !== 4 || ph.panels.join() !== t || ph.overflow > 0 || ph.small.length) throw new Error(`phone layout, ${t} view: ` + JSON.stringify(ph));
  }
  await dm.setViewportSize({ width: 1400, height: 900 });
  ok('on a phone-sized screen the DM gets four bottom tabs, one view at a time, nothing wider than the screen, and every control at least 44px');

  // Spotlight Morwen's diary, then an ending
  await dm.click('.dmbar .mini-acts button[data-a="3"]');
  await tv.waitForFunction(() => /Hollow Fen/.test(document.querySelector('.tvmoment.act:not([hidden])')?.textContent || ''));
  await dm.click('#spotChips button:has-text("Morwen\'s diary")');
  await tv.waitForFunction(() => /two places at supper/.test(document.querySelector('.tvspot')?.textContent || ''));
  await sam.click('#pt-story'); await sam.click('.ssub [data-sub="things"]');
  await sam.waitForSelector('.handouts .handout');
  await tv.waitForFunction(() => document.querySelector('.tvmoment').hidden, null, { timeout: 8000 });
  await tvAudit('a handout');
  ok('a new act gets a title card on the TV; Morwen\'s diary is shown on the TV and unlocked on phones');
  await shot(tv, 'tv-handout');
  await dm.click('#spotChips [data-spotoff]');
  await tv.waitForFunction(() => getComputedStyle(document.querySelector('.tvspot')).display === 'none' && /Morwen's diary\s*Just now/.test(document.querySelector('.tvknown:not([hidden])')?.textContent || ''));
  ok('"The map" takes the TV back to the map, with the diary first in "The party has seen"');
  await shot(tv, 'tv-seen');
  await dm.click('#endChips button:has-text("Morwen helped")');
  await tv.waitForFunction(() => /carries the lantern home/.test(document.querySelector('.tvspot')?.textContent || ''));
  await tv.waitForTimeout(700);
  await tvAudit('the ending');
  if (!/rolls · \d+ natural/.test(await tv.textContent('.spotcard.ending .tally'))) throw new Error('the TV\'s ending should carry the table\'s tally');
  ok('ending shown on the TV');
  // The keepsake: a picture of how it ended, made on the phone
  await sam.click('#pt-me');
  await sam.waitForSelector('.pnar [data-keep]');
  await sam.click('.pnar [data-keep]');
  await sam.waitForSelector('.keeppic');
  const keep = await sam.evaluate(async () => { const i = document.querySelector('.keeppic'); await i.decode(); return { w: i.naturalWidth, h: i.naturalHeight, alt: i.alt, save: document.querySelector('.keepdlg a[download]')?.getAttribute('download') }; });
  if (keep.w !== 1080 || keep.h !== 1350 || !/Morwen helped/.test(keep.alt) || !/Maren Holt \(Sam\)/.test(keep.alt) || !/natural 20/.test(keep.alt) || keep.save !== 'lost-lantern-keepsake.png') throw new Error('keepsake: ' + JSON.stringify(keep));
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
  ok('a player who reloads gets their hero back');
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
  // The DM reloads: game state survives, players reconnect
  await dm.reload();
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .pm').length === 2, null, { timeout: 20000 });
  await alex.waitForFunction(() => /Connected/.test(document.querySelector('.tStatus')?.textContent || ''), null, { timeout: 40000 });
  await dm.waitForFunction(() => document.querySelectorAll('.tparty .dotl.on').length === 2, null, { timeout: 40000 });
  if (!(await dm.$$eval('.stepc.done', l => l.map(x => x.dataset.step))).includes('2.1')) throw new Error('the run sheet\'s ticks should survive a reload');
  ok('the DM reloads; the game is restored and players reconnect on their own');

  await shot(sam, 'player-phone');
  await shot(dm, 'dm-top');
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
