/** The player's own device: their hero, sheet, dice and notes, kept in step with the DM's table. */
import { classOf, heroByName, IC } from '../world/rules.js';
import type { Campaign } from '../campaigns/types';
import type { PublicState } from '../sync/state';
import { Client, type ClientStatus } from '../sync/client';
import { $, esc } from '../lib/dom';
import { store, deviceId, fmtCode } from '../lib/store';
import { buildBook } from './book';
import { getSheet, putSheet, passive, bonusFor, setSheetCampaign } from '../components/handbook';
import { wakeLock } from '../lib/wake';
import { helpButton, firstVisit } from '../components/tour';
import { PLAYER, SOLO } from './tours';
import { img, heroToken } from '../components/art';

const STATUS: Record<ClientStatus, string> = {
  connecting: 'Joining the table…',
  online: 'Connected to the DM',
  offline: 'Reconnecting to the DM…',
  'no-host': 'Waiting for the DM to open the table…',
  kicked: 'The DM removed you from this table'
};

export function playerView(root: HTMLElement, c: Campaign, room: string | null) {
  setSheetCampaign(c.id);
  const me = deviceId();
  const name = store.get<string>('name', '');
  const client = room ? new Client(room, 'player', name) : null;
  let state: PublicState | null = null;
  const seenKey = `hpRev:${room}`;
  let seenRev = store.get<number>(seenKey, 0);
  const answered = new Set<string>(store.get<string[]>('answered:' + room, []));

  const sheetOf = (hero: string) => { const cl = classOf(heroByName(hero)); return cl ? { cl, s: getSheet(cl) } : null; };
  const mine = () => state?.members[me];
  const sendMe = () => {
    const m = mine(); if (!m || !client) return;
    const x = sheetOf(m.hero); if (!x) return;
    const s = x.s;
    client.send({ t: 'me', hp: s.hp, max: s.max, temp: s.temp, ac: s.ac, cond: s.cond, pp: passive(s), rev: seenRev });
  };

  const book = buildBook(root, {
    role: room ? 'player' : 'solo', campaign: c, me,
    onClaim(hero) {
      if (!client) { const x = sheetOf(hero); book.handbook.setMine(store.get<Record<string, 1>>('soloClaims:' + c.id, {})[hero] && x ? x.cl.k : ''); return; }
      const m = mine();
      if (m && m.hero === hero) { client.send({ t: 'release' }); return; }
      const x = sheetOf(hero); if (!x) return;
      const s = x.s, h: any = heroByName(hero);
      client.send({ t: 'claim', hero, name, cls: x.cl.k, hp: s.hp ?? h.hp, max: s.max ?? h.hp, temp: s.temp, ac: s.ac ?? h.ac, cond: s.cond, pp: passive(s) });
    },
    onSheet(cls) { if (mine()?.cls === cls) sendMe(); },
    onRoll(r, label, reqId) {
      client?.send({ t: 'roll', roll: { label, how: r.how, total: r.total, die: r.die, flair: r.flair, hero: '', reqId } });
      if (reqId) { answered.add(reqId); store.set('answered:' + room, [...answered].slice(-20)); drawRequest(); drawNarration(); }
    },
    onPartyEdit(field, value) {
      const m = mine(); if (!m) return;
      const x = sheetOf(m.hero); if (!x) return;
      if (field === 'hp') x.s.hp = Number(value); else x.s.cond = String(value);
      putSheet(x.cl, x.s); book.handbook.refresh(); sendMe();
    }
  });

  /* ---- floating cards: roll requests, narration, connection ---- */
  const dock = document.createElement('div');
  dock.className = 'pdock';
  dock.innerHTML = `<div class="pfight" hidden aria-live="polite"></div><div class="preq" hidden></div><div class="pnar" hidden></div>`;
  root.appendChild(dock);
  const reqEl = $('.preq', dock), narEl = $('.pnar', dock), fightEl = $('.pfight', dock);

  /** The fight as the TV shows it: turn order, tokens, health words for monsters (never their numbers). */
  let fightTurn = '';
  const drawFight = () => {
    const e = state?.encounter;
    if (!e || !e.on || !e.list.length) { fightEl.hidden = true; fightTurn = ''; return; }
    const myHero = mine()?.hero || '';
    const cur = e.list[e.turn];
    const myTurn = !!cur && cur.kind === 'hero' && cur.name === myHero;
    const pic = (x: typeof cur) => {
      const t = x.kind === 'hero' ? heroToken(c, x.name) : null;
      if (t) return img({ a: t, cls: 'ftok', alt: '' });
      if (x.art) return `<img class="ftok" src="${esc(x.art)}" alt="" width="256" height="256" decoding="async">`;
      const h: any = x.kind === 'hero' ? heroByName(x.name) : null;
      return `<svg class="ftok ic" viewBox="0 0 24 24" aria-hidden="true">${h ? IC[h.i] : ''}</svg>`;
    };
    fightEl.hidden = false;
    fightEl.classList.toggle('mine', myTurn);
    fightEl.innerHTML = `<div class="k">${myTurn ? 'Your turn!' : `Fight · round ${e.round}${cur ? ` · ${esc(cur.name)}'s turn` : ''}`}</div><ol>${e.list.map((x, i) => `<li class="${i === e.turn ? 'now' : ''} k-${x.kind}${x.status === 'Down' ? ' out' : ''}${x.kind === 'hero' && x.name === myHero ? ' me' : ''}">${pic(x)}<span>${esc(x.name)}</span><em>${x.kind === 'hero' && x.max ? `${x.hp}/${x.max} HP` : esc(x.status)}</em></li>`).join('')}</ol>`;
    // Keep whoever's turn it is in view in the strip.
    const key = `${e.round}:${e.turn}`;
    if (key !== fightTurn) {
      fightTurn = key;
      const ol = fightEl.querySelector('ol')!, now = fightEl.querySelector<HTMLElement>('li.now');
      if (now) ol.scrollLeft = now.offsetLeft - (ol.clientWidth - now.offsetWidth) / 2;
    }
  };
  const showNar = () => store.get('phoneNarration', true);
  let closedNar = store.get<string>('closedNar:' + room, '');

  const drawRequest = () => {
    const rq = state?.request, m = mine();
    const forMe = rq && m && (rq.to === 'all' || rq.to.includes(me)) && !answered.has(rq.id);
    if (!forMe) { reqEl.hidden = true; return; }
    const x = sheetOf(m.hero);
    const b = bonusFor(x ? x.s : null, rq.key);
    reqEl.hidden = false;
    reqEl.innerHTML = `<div class="k">The DM asks for a roll</div><h3>${esc(rq.label)}</h3><p>${b.label ? `${esc(b.label)}: d20 ${b.mod >= 0 ? '+' : '−'} ${Math.abs(b.mod)}` : 'd20'}${rq.dc !== null ? ` · you need ${rq.dc} or more` : ''}</p>
      <div class="preqb"><button class="go" data-roll>Roll d20 ${b.mod >= 0 ? '+' : '−'}${Math.abs(b.mod)}</button><button class="ghost" data-adv="a">Advantage</button><button class="ghost" data-adv="d">Disadvantage</button></div>`;
    reqEl.onclick = e => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return;
      book.setRollFor(rq.key, rq.label, rq.id);
      const modeBtn = root.querySelector<HTMLElement>(`.md button[data-m="${t.dataset.adv || 'n'}"]`); modeBtn?.click();
      ($('#mod', root) as HTMLInputElement).value = String(b.mod);
      book.rollNow();
      root.querySelector<HTMLElement>('.md button[data-m="n"]')?.click();
      document.getElementById('dice')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  };
  const drawNarration = () => {
    const n = state?.narration;
    const end = state?.ending ? c.endings.find(e => e.id === state!.ending) : null;
    const id = end ? 'end:' + end.id : n?.id || '';
    if (!showNar() || !id || id === closedNar) { narEl.hidden = true; return; }
    narEl.hidden = false;
    narEl.classList.toggle('mini', !reqEl.hidden || !fightEl.hidden);
    const endArt = end ? c.art['ending.' + end.id] : undefined;
    narEl.innerHTML = `<button class="nx" aria-label="Close">&times;</button>${endArt && !narEl.classList.contains('mini') ? img({ a: endArt, cls: 'endpic' }) : ''}<div class="k">${end ? 'The end' : 'The DM reads'}</div>${end ? `<h3>${esc(end.name)}</h3>` : n!.title ? `<h3>${esc(n!.title)}</h3>` : ''}<p>${end ? esc(end.text) + `<br><br><b>Rewards:</b> ${esc(c.rewards)}` : esc(n!.text)}</p>`;
    $('.nx', narEl).onclick = () => { closedNar = id; store.set('closedNar:' + room, id); narEl.hidden = true; };
  };

  /* ---- sync ---- */
  if (client) {
    client.onStatus(st => {
      const code = fmtCode(room!);
      book.setStatus(`${st === 'offline' && !client.everOnline ? 'Looking for the DM\'s table…' : STATUS[st]} · room ${code}`, client.via === 'local' ? 'Same device' : '', name ? `Playing as ${name}.` : '');
      if (st === 'kicked') { reqEl.hidden = true; narEl.hidden = false; narEl.innerHTML = `<div class="k">Removed</div><p>The DM removed you from this table. <a href="#/join/${esc(room!)}">Join again</a></p>`; }
      root.classList.toggle('offline', st !== 'online');
    });
    client.onState(s => {
      state = s;
      const m = s.members[me];
      // The DM changed our HP or conditions: copy it into the sheet on this device.
      if (m && m.hpRev > seenRev) {
        const x = sheetOf(m.hero);
        if (x) { x.s.hp = m.hp; x.s.temp = m.temp; x.s.cond = m.cond; putSheet(x.cl, x.s); book.handbook.refresh(); }
        seenRev = m.hpRev; store.set(seenKey, seenRev);
      }
      if (m && !m.name && name) client.rename(name);
      book.update(s);
      const here = Object.values(s.members).filter(x => x.online).length;
      root.querySelector('.tHere')!.textContent = `${here} ${here === 1 ? 'hero' : 'heroes'} at the table`;
      drawFight(); drawRequest(); drawNarration();
    });
    client.start();
    wakeLock(true);
  } else {
    book.setStatus('Playing on this device only', 'Just you', 'No table joined. Your sheets and notes are saved on this device. Ask your DM for a room code to play together.');
    const first = Object.keys(store.get<Record<string, 1>>('soloClaims:' + c.id, {}))[0];
    if (first) { const x = sheetOf(first); if (x) book.handbook.setMine(x.cl.k); }
  }
  const tid = room ? 'player' : 'solo', steps = room ? PLAYER : SOLO;
  helpButton($('.nav', root), tid, steps, { newTab: !!room });
  firstVisit(tid, steps);
  return () => { client?.stop(); wakeLock(false); };
}
