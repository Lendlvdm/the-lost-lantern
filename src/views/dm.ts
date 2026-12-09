/** The Dungeon Master's device: hosts the table, runs the story, and sees everything. */
import { HEROES, SKILLS, ABN } from '../world/rules.js';
import type { Campaign, DmGuide } from '../campaigns/types';
import { Host } from '../sync/host';
import { publicView, newId, healthWord, spentNow, type Combatant, type GameState } from '../sync/state';
import { $, $$, esc, num, armed, editing } from '../lib/dom';
import { fmtCode, store } from '../lib/store';
import { qrSvg, joinUrl } from '../lib/qr';
import { buildBook, isRevealed } from './book';
import { setSheetCampaign } from '../components/handbook';
import { wakeLock } from '../lib/wake';
import { rollExpr, rollDice, rollDamage, type Mode } from '../lib/dice';
import { heroToken, img } from '../components/art';
import { helpButton, firstVisit } from '../components/tour';
import { DM as TOUR, VERSION } from './tours';

const ICON_CONSOLE = '<path d="M4 5h16v10H4z"/><path d="M8 19h8M12 15v4"/>';
const ICON_DM = '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
const KEYS: [string, string][] = [
  ['none', 'Plain d20'], ['init', 'Initiative'],
  ...ABN.map((n: string, i: number) => ['save:' + i, n + ' saving throw'] as [string, string]),
  ...ABN.map((n: string, i: number) => ['ability:' + i, n + ' check'] as [string, string]),
  ...SKILLS.map(([n]: [string, number]) => ['skill:' + n, n] as [string, string])
];

export function dmView(root: HTMLElement, c: Campaign, g: DmGuide) {
  setSheetCampaign(c.id);
  const host = new Host(c.id, c.heroes);
  const me = 'dm';
  let S: GameState = host.state;
  let showGuideTab: (i: number) => void = () => {};
  let guideAct = 0;
  const dmName = 'The DM';

  const book = buildBook(root, {
    role: 'dm', campaign: c, me,
    onClaim() { /* the DM doesn't claim heroes */ },
    onSheet() { /* the DM's own reference sheets stay local */ },
    onRoll(r, label) {
      const secret = !!($('#secret', root) as HTMLInputElement | null)?.checked;
      host.dm({ t: 'dm-roll', roll: { who: dmName, hero: 'DM', label, how: r.how, total: r.total, die: r.die, flair: r.flair, secret } });
    },
    onAct(a) { host.dm({ t: 'act', act: a }); },
    extraNav: [{ href: '#console', label: 'DM console', icon: ICON_CONSOLE }, { href: '#dm', label: 'DM guide', icon: ICON_DM }]
  });
  document.body.classList.add('dmmode');

  /* ---------------- DM bar ---------------- */
  const bar = document.createElement('div');
  bar.className = 'dmbar';
  bar.innerHTML = `<div class="room"><span class="k">Room</span><b class="code"></b><i class="dotl"></i><span class="st"></span></div>
    <div class="acts mini-acts" role="group" aria-label="Move the party">${[1, 2, 3, 4, 5].map(a => `<button data-a="${a}" aria-pressed="false"${a === 5 ? ' aria-label="Dawn"' : ''}>${['', 'I', 'II', 'III', 'IV', '☀'][a]}</button>`).join('')}</div>
    <div class="btns"><button class="invite">Invite players</button><button class="tvclear" title="Hide read-aloud text and spotlight; show the map">Clear the TV</button><a class="btn ghost" href="#console">Console</a></div>`;
  book.main.prepend(bar);
  $$<HTMLButtonElement>('.mini-acts button', bar).forEach(b => b.addEventListener('click', () => host.dm({ t: 'act', act: +b.dataset.a! })));
  $('.tvclear', bar).addEventListener('click', () => { host.dm({ t: 'narrate-clear' }); host.dm({ t: 'spotlight', s: null }); if (S.ending) host.dm({ t: 'ending', id: null }); });

  /* ---------------- invite dialog ---------------- */
  const dlg = document.createElement('dialog');
  dlg.className = 'invitedlg';
  root.appendChild(dlg);
  const drawInvite = () => {
    const pj = joinUrl(S.room, 'join', c.id), tv = joinUrl(S.room, 'tv', c.id);
    dlg.innerHTML = `<form method="dialog"><button class="nx" aria-label="Close">&times;</button></form>
      <h2>Invite your table</h2>
      <div class="invgrid">
        <div><h3>Players</h3><div class="qr">${qrSvg(pj)}</div><p>Scan with a phone camera, or open the app and enter the room code <b>${fmtCode(S.room)}</b>.</p><p class="url"><code>${esc(pj)}</code> <button data-copy="${esc(pj)}">Copy link</button></p></div>
        <div><h3>The TV</h3><div class="qr">${qrSvg(tv)}</div><p>Open this link on the TV's browser, a laptop plugged into the TV, or a cast tab. It shows the map and story but no secrets.</p><p class="url"><code>${esc(tv)}</code> <button data-copy="${esc(tv)}">Copy link</button> <a class="btn" href="${esc(tv)}" target="_blank" rel="noopener">Open TV here</a></p></div>
      </div>
      <p class="hnote">Same Wi-Fi works best. Devices connect directly to this one; a free public service only introduces them. Keep this screen open while you play: it is the table.</p>`;
  };
  dlg.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-copy]'); if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy!); b.textContent = 'Copied'; } catch { b.textContent = 'Copy failed'; }
  });
  $('.invite', bar).addEventListener('click', () => { drawInvite(); dlg.showModal(); });

  /* ---------------- console section ---------------- */
  const con = document.createElement('section');
  con.className = 'band console'; con.id = 'console';
  con.innerHTML = `<div class="wrap">
    <h2>DM console</h2>
    <p class="lede">Everything you change here appears on the TV and on players' phones straight away. Players never see this section.</p>
    <div class="cgrid">
      <div class="cbox" id="cTv"><h3>Show on the TV</h3>
        <label class="fld">Read-aloud text<textarea id="narText" rows="3" placeholder="Type, or use the Show on TV buttons in the DM guide"></textarea></label>
        <div class="crow"><input id="narTitle" placeholder="Heading (optional)"><button class="pri" id="narGo">Show on TV</button><button id="narClear">Hide text</button></div>
        <h4>Spotlight</h4><div class="chips" id="spotChips"></div>
        <h4>What players can see</h4><p class="hint">Faces, items and handouts unlock with the act. Tap to show or hide one early; the dot shows if players see it now.</p><div class="chips" id="revChips"></div>
        <label class="chk"><input type="checkbox" id="showJoin"> Show the join code on the TV</label>
      </div>
      <div class="cbox" id="cReq"><h3>Ask for a roll</h3>
        <div class="chips" id="reqPresets"></div>
        <div class="crow wrapr"><input id="reqLabel" placeholder="What for?"><select id="reqKey">${KEYS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select><label class="dc">DC <input id="reqDc" type="number" inputmode="numeric" value="13" min="0" max="30"></label></div>
        <div class="crow wrapr"><select id="reqTo"><option value="all">Everyone</option></select><label class="chk"><input type="checkbox" id="reqShow"> Tell players the DC</label><button class="pri" id="reqGo">Ask</button><button id="reqClear">Stop asking</button></div>
        <div id="reqNow"></div>
      </div>
      <div class="cbox wide" id="cFight"><h3>Fight</h3>
        <div class="chips" id="encPresets"></div>
        <div id="encPending" aria-live="polite"></div>
        <div class="crow wrapr"><button id="encHeroes">Add the heroes</button><button id="encInitRoll" title="Ask every hero in the fight to roll initiative on their phone">Roll initiative</button><input id="encName" placeholder="Monster name" style="width:150px"><input id="encHp" type="number" inputmode="numeric" placeholder="HP" style="width:70px"><input id="encAc" type="number" inputmode="numeric" placeholder="AC" style="width:70px"><input id="encInit" type="number" inputmode="numeric" placeholder="Init +" style="width:80px"><button id="encAdd">Add</button></div>
        <div id="encList"></div>
        <div class="chips" id="encShow"></div>
        <div class="crow"><button class="pri" id="encStart">Start the fight</button><button id="encPrev">◀ Back</button><button class="pri" id="encNext">Next turn ▶</button><button id="encEnd">End the fight</button><button id="encExtra" title="Action Surge, Flurry of Blows, a reaction: one more action this turn">Give an extra action</button><label class="chk"><input type="checkbox" id="encTv"> TV follows the turn</label></div>
        <div id="encBlocks"></div>
      </div>
      <div class="cbox" id="cChal"><h3>Talk to Morwen</h3>
        <p class="hint">${esc('2 successes before 2 failures. Bram\'s message, quoting her diary, or Cinder landing on her shoulder count as automatic successes.')}</p>
        <div class="chal"></div>
        <div class="crow"><button id="chOn"></button><button id="chS">+ Success</button><button id="chF">+ Failure</button><button id="chReset">Reset</button></div>
      </div>
      <div class="cbox" id="cEnd"><h3>Ending</h3><p class="hint">Pick the ending that matches what happened. It shows on the TV and every phone.</p><div class="chips" id="endChips"></div></div>
      <div class="cbox" id="cQuick"><h3>Quick dice</h3><div class="crow"><input id="qExpr" value="2d6+2" style="width:110px" aria-label="Dice, e.g. 2d6+2"><label class="chk"><input type="checkbox" id="qSecret" checked> Secret</label><button class="pri" id="qGo">Roll</button></div><p id="qOut" class="hint"></p></div>
      <div class="cbox" id="cSess"><h3>This session</h3>
        <p class="hint">The game is saved on this device as you play. Export it to move it to another device or keep a copy.</p>
        <div class="crow wrapr"><button id="sExport">Export save</button><label class="btn">Import save<input type="file" id="sImport" accept="application/json" hidden></label><button id="sRoom">New room code</button><button id="sReset" class="danger">Restart the adventure</button></div>
      </div>
    </div></div>`;
  book.insertAfter('table', con);

  /* ---------------- DM guide section ---------------- */
  const dmSec = document.createElement('section');
  dmSec.className = 'band'; dmSec.id = 'dm'; dmSec.style.background = '#0c1916';
  dmSec.innerHTML = `<div class="wrap"><h2>Dungeon Master's guide</h2><p class="lede">Everything you need to run each act, step by step. Use <b>Show on TV</b> beside any read-aloud text to put it on the big screen. Total running time: about 2 hours.</p><div class="guide">Loading the guide…</div></div>`;
  $('#dice', root).after(dmSec);
  mountGuide($('.guide', dmSec), g);

  function mountGuide(el: HTMLElement, gd: DmGuide) {
    el.innerHTML = gd.secretHtml + `<div class="tabs" role="tablist" aria-label="Acts">${['Act I', 'Act II', 'Act III', 'Act IV', 'Ending'].map((t, i) => `<button role="tab" id="t${i + 1}" aria-controls="p${i + 1}" aria-selected="${i === 0}">${t}</button>`).join('')}</div>` + gd.panels.join('');
    const tabs = $$<HTMLButtonElement>('[role=tab]', el);
    const showTab = (i: number) => tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; $('#p' + (j + 1), el).hidden = i !== j; });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => showTab(i));
      t.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const k = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length; showTab(k); tabs[k].focus(); } });
    });
    showGuideTab = showTab;
    showTab(Math.min(4, S.act - 1)); guideAct = S.act;
    // "Show on TV" beside every read-aloud block
    $$('.ra', el).forEach(q => {
      const b = document.createElement('button'); b.className = 'ontv'; b.textContent = 'Show on TV';
      b.dataset.text = q.textContent!.trim(); q.after(b);
    });
    // per-act quick buttons: who and what appears in this act
    gd.panels.forEach((_, i) => {
      const a = i + 1, panel = $('#p' + a, el);
      const chips: string[] = [];
      c.faces.filter(f => f.at === a).forEach(f => chips.push(`<button data-spot="face:${f.id}">Show ${esc(f.name)}</button>`));
      if (a === 1) c.items.forEach(it => chips.push(`<button data-give="${it.id}">Bram gives: ${esc(it.name)}</button>`));
      c.handouts.filter(h => h.act === a).forEach(h => chips.push(`<button data-handout="${h.id}">Show ${esc(h.name)}</button>`));
      if (a === 3) chips.push('<button data-spot="tower:tower">Show the tower</button>');
      if (a === 4) chips.push('<button data-chal="1">Start the talk with Morwen</button>');
      if (a === 5) c.endings.forEach(e => chips.push(`<button data-end="${e.id}">Ending: ${esc(e.name)}</button>`));
      const rolls = g.rolls.filter(r => r.act === a);
      if (rolls.length) chips.push(...rolls.map(r => `<button data-req="${g.rolls.indexOf(r)}">Ask: ${esc(r.label)}</button>`));
      const encs = g.encounters.filter(x => x.act === a);
      if (encs.length) chips.push(...encs.map(x => `<button data-enc="${g.encounters.indexOf(x)}">Fight: ${esc(x.name)}</button>`));
      const div = document.createElement('div'); div.className = 'guidechips';
      div.innerHTML = `<h4>At the table</h4><div class="chips">${chips.join('')}</div>`;
      $('.phead', panel).after(div);
    });
    el.addEventListener('click', e => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return;
      if (t.classList.contains('goact')) { host.dm({ t: 'act', act: +t.dataset.go! }); flash(t, 'Moved'); }
      else if (t.classList.contains('ontv')) { host.dm({ t: 'narrate', title: '', text: t.dataset.text! }); flash(t, 'On the TV'); }
      else quick(t);
    });
  }
  const flash = (b: HTMLElement, txt: string) => { const o = b.textContent; b.textContent = txt; b.classList.add('done'); setTimeout(() => { b.textContent = o; b.classList.remove('done'); }, 1500); };

  /** Shared handler for chip buttons in the guide and the console. */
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

  /* ---------------- narration ---------------- */
  $('#narGo', con).addEventListener('click', () => { const tx = ($('#narText', con) as HTMLTextAreaElement).value.trim(); if (tx) host.dm({ t: 'narrate', title: ($('#narTitle', con) as HTMLInputElement).value.trim(), text: tx }); });
  $('#narClear', con).addEventListener('click', () => host.dm({ t: 'narrate-clear' }));
  $('#showJoin', con).addEventListener('change', e => host.dm({ t: 'show-join', on: (e.target as HTMLInputElement).checked }));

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
    el.innerHTML = P.length ? `<div class="pend"><h4>Waiting for you</h4><ul>${P.map(p => p.save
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
  $('#encStart', con).addEventListener('click', () => host.dm({ t: 'enc-start' }));
  $('#encNext', con).addEventListener('click', () => host.dm({ t: 'enc-next', dir: 1 }));
  $('#encPrev', con).addEventListener('click', () => host.dm({ t: 'enc-next', dir: -1 }));
  $('#encEnd', con).addEventListener('click', e => { if (armed(e.currentTarget as HTMLElement, 'End the fight', 'Tap again to end')) host.dm({ t: 'enc-end' }); });
  const encList = $('#encList', con);
  encList.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    const id = b.closest<HTMLElement>('[data-cid]')!.dataset.cid!;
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
    if (b.dataset.d) { const amt = num(($(`[data-cid="${id}"] .amt`, encList) as HTMLInputElement).value, 1); host.dm({ t: 'enc-hp', id, delta: +b.dataset.d * amt }); }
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
  $('.tparty', root).addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    const id = b.closest<HTMLElement>('[data-id]')?.dataset.id; if (!id) return;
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
  const drawConsole = () => {
    $('.code', bar).textContent = fmtCode(S.room);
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
    $('#encList', con).innerHTML = e.list.length ? `<p class="hint">${e.on ? `Round ${e.round}. ` : 'Not started. '}Highest initiative goes first. Players and the TV see monsters as Unhurt, Hurt, Bloodied or Down, never their numbers.</p><ol class="enc">${e.list.map((x, i) => `<li data-cid="${x.id}" class="${e.on && i === e.turn ? 'now' : ''} k-${x.kind}${x.hp <= 0 ? ' out' : ''}${x.hidden ? ' hid' : ''}">
        <input data-init="1" type="number" inputmode="numeric" value="${x.init}" aria-label="Initiative">
        ${atkRow(x)}<span class="nm">${encPic(x)}${esc(x.name)}<small>AC ${x.ac}${x.kind !== 'hero' ? ' · ' + healthWord(x.hp, x.max) : ''}${e.on && i === e.turn ? turnUse() : ''}</small></span>
        <span class="hp"><b>${x.hp}</b>/${x.max}</span>
        <span class="ctl"><button data-d="-1" class="dmg">−</button><input class="amt" type="number" inputmode="numeric" value="${x.kind === 'hero' ? 5 : 5}" aria-label="Amount"><button data-d="1" class="heal">+</button>${x.kind !== 'hero' ? `<button data-hide="${x.hidden ? 0 : 1}" title="Hide from players">${x.hidden ? 'Reveal' : 'Hide'}</button>` : ''}<button data-rm>✕</button></span></li>`).join('')}</ol>` : '<p class="hint">Add a fight from the buttons above (sized for your party) or add monsters by hand, then add the heroes. Heroes\' initiative is taken from their latest Initiative roll.</p>';
    ($('#encStart', con) as HTMLButtonElement).hidden = e.on || !e.list.length;
    ($('#encNext', con) as HTMLButtonElement).hidden = ($('#encPrev', con) as HTMLButtonElement).hidden = ($('#encEnd', con) as HTMLButtonElement).hidden = !e.list.length;
    const keys = [...new Set(e.list.map(x => x.ref).filter(r => r?.startsWith('mon:')).map(r => r!.slice(4)))];
    const showable = keys.filter(k => portraitOf(k));
    $('#encShow', con).innerHTML = showable.length ? `<span class="hint">Show on the TV:</span>` + showable.map(k => `<button data-monshow="${k}" class="${S.spotlight?.kind === 'monster' && S.spotlight.id === k ? 'on' : ''}">${esc(g.monsters[k].name)}</button>`).join('') + (S.spotlight?.kind === 'monster' ? '<button data-spotoff class="ghost">Back to the map</button>' : '') : '';
    const open = new Set($$<HTMLDetailsElement>('#encBlocks details', con).filter(d => d.open).map(d => d.dataset.k));
    $('#encBlocks', con).innerHTML = keys.map(k => `<details data-k="${k}"${open.has(k) ? ' open' : ''}><summary>${esc(g.monsters[k].name)} stat block</summary>${portraitOf(k) ? img({ a: portraitOf(k)!, cls: 'sbpic', lazy: true }) : ''}<div class="sb">${g.monsters[k].block}</div></details>`).join('');
    // challenge
    const ch = S.challenge;
    $('#chOn', con).textContent = ch.on ? 'Hide from the TV' : 'Show on the TV';
    $('.chal', con).innerHTML = `<div class="marks"><span>Successes</span>${Array.from({ length: ch.need }, (_, i) => `<i class="ok${i < ch.s ? ' on' : ''}"></i>`).join('')}<span>Failures</span>${Array.from({ length: ch.need }, (_, i) => `<i class="no${i < ch.f ? ' on' : ''}"></i>`).join('')}</div><p class="hint">${ch.s >= ch.need ? '<b>Morwen is convinced.</b> She shouts "No more!" and fights with the heroes.' : ch.f >= ch.need ? '<b>The talk failed.</b> Morwen attacks (cult fanatic). At 0 hit points she falls unconscious.' : 'Each player gets one attempt, DC 13.'}</p>`;
    // endings
    $('#endChips', con).innerHTML = c.endings.map(x => `<button data-end="${x.id}" class="${S.ending === x.id ? 'on' : ''}">${esc(x.name)}</button>`).join('') + (S.ending ? '<button data-end="" class="ghost">Hide the ending</button>' : '');
  };
  con.addEventListener('click', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-end=""]'); if (t) host.dm({ t: 'ending', id: null }); });

  /** When the fight's turn moves, show that fighter on the TV (a hero's portrait, or a visible monster's picture). */
  let lastTurn: string | null = null;
  const followTurn = () => {
    const e = S.encounter, cur = e.on ? e.list[e.turn] : undefined;
    const key = cur ? `${e.round}:${e.turn}:${cur.id}` : '';
    if (key === lastTurn) return;
    const first = lastTurn === null; lastTurn = key;
    if (first || !store.get('tvFollow', true)) return;          // a reload doesn't override what the DM put up
    const turnPic = S.spotlight?.kind === 'hero' || S.spotlight?.kind === 'monster';
    if (!cur) { if (turnPic) setTimeout(() => host.dm({ t: 'spotlight', s: null })); return; }
    if (cur.hidden) return;                                    // a hidden monster stays a secret
    const key2 = cur.ref?.startsWith('mon:') ? cur.ref.slice(4) : '';
    const s = cur.kind === 'hero' ? { kind: 'hero' as const, id: cur.name }
      : { kind: 'monster' as const, id: key2 || cur.id, name: cur.name, src: key2 ? portraitOf(key2)?.src : undefined };
    setTimeout(() => host.dm({ t: 'spotlight', s }));
  };
  const draw = () => {
    S = host.state;
    followTurn();
    if (S.act !== guideAct) { guideAct = S.act; showGuideTab(Math.min(4, S.act - 1)); }
    book.update({ ...publicView(S), rolls: S.rolls });
    drawConsole();
    const online = Object.values(S.members).filter(m => m.online).length;
    const tvs = host.connected.filter(p => p.role === 'tv').length;
    root.querySelector('.tHere')!.textContent = `${online} ${online === 1 ? 'player' : 'players'} here${tvs ? `, ${tvs} TV` : ''}`;
  };
  host.onChange(draw);
  host.onStatus((st, d) => {
    const dot = $('.dotl', bar); dot.classList.toggle('on', st === 'online');
    $('.st', bar).textContent = d;
    book.setStatus(`${st === 'online' ? 'Table open' : 'Opening the table'} · room ${fmtCode(S.room)}`, '', 'You are the Dungeon Master. You move the party on the map, see every roll, and run the story from the console and guide below.');
  });
  draw();
  host.start();
  wakeLock(true);
  // Keep the DM's own art for offline play: the service worker caches it as it's fetched.
  setTimeout(() => Object.values(g.art).forEach(a => a && fetch(a.src, { priority: 'low' } as RequestInit).catch(() => {})), 4000);
  helpButton($('.nav', root), 'dm', TOUR, { newTab: true, version: VERSION.dm });
  firstVisit('dm', TOUR, 900, VERSION.dm);
  void HEROES;
  return () => { host.stop(); wakeLock(false); document.body.classList.remove('dmmode'); };
}
