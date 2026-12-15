/** The player's own device: their hero, sheet, dice and notes, kept in step with the DM's table. */
import { classOf, heroByName, IC } from '../world/rules.js';
import type { Campaign, Secrets } from '../campaigns/types';
import type { PublicState } from '../sync/state';
import { Client, outdatedNotice, type ClientStatus } from '../sync/client';
import { $, esc, num, editing } from '../lib/dom';
import { store, deviceId, fmtCode } from '../lib/store';
import { buildBook } from './book';
import { getSheet, putSheet, passive, bonusFor, setSheetCampaign } from '../components/handbook';
import { wakeLock } from '../lib/wake';
import { helpButton, firstVisit } from '../components/tour';
import { PLAYER, SOLO, VERSION } from './tours';
import { img, heroToken, warmArt } from '../components/art';
import { heroAttacks, POTION, ABN as ABILITY } from '../world/attacks';
import { askDice, askDamage, type Mode } from '../lib/dice';
import { canUse, CHEERS, deedLines, drinkCheck, kitOf, mvpWords, type DrinkNo } from '../sync/state';
import { coinsText } from '../lib/coins';
import { mountPlay, type Play } from './play';
import { mountBattle, caughtBy } from '../components/battle';
import { hintHtml, hintDone } from '../components/hint';

const STATUS: Record<ClientStatus, string> = {
  connecting: 'Joining the table…',
  online: 'Connected to the DM',
  offline: 'Reconnecting to the DM…',
  'no-host': 'Waiting for the DM to open the table…',
  kicked: 'The DM removed you from this table'
};

/** `secrets`: the solo handbook only (no room), which has no DM to send what is revealed. */
export function playerView(root: HTMLElement, c: Campaign, room: string | null, secrets?: Secrets) {
  setSheetCampaign(c.id);
  const me = deviceId();
  const name = store.get<string>('name', '');
  const client = room ? new Client(room, 'player', name) : null;
  let state: PublicState | null = null;
  const seenKey = `hpRev:${room}`;
  let seenRev = store.get<number>(seenKey, 0);
  // The last change the DM made to this hero's money (a sale) that has been copied onto the sheet here.
  const coinsKey = `coinsId:${room}`;
  let seenCoins = store.get<string>(coinsKey, '');
  const answered = new Set<string>(store.get<string[]>('answered:' + room, []));
  let savedHero = '', toldCoins = false;

  const sheetOf = (hero: string) => { const cl = classOf(heroByName(hero)); return cl ? { cl, s: getSheet(cl) } : null; };
  const mine = () => state?.members[me];
  const sendMe = () => {
    const m = mine(); if (!m || !client) return;
    const x = sheetOf(m.hero); if (!x) return;
    const s = x.s;
    client.send({ t: 'me', hp: s.hp, max: s.max, temp: s.temp, ac: s.ac, cond: s.cond, pp: passive(s), rev: seenRev, coins: purseOf(s), cid: seenCoins });
  };
  /** The money on a sheet, for the DM's device (which sells against it). */
  const purseOf = (s: { gold: number; sp?: number; cp?: number }) => ({ gp: Number(s.gold) || 0, sp: Number(s.sp) || 0, cp: Number(s.cp) || 0 });

  const book = buildBook(root, {
    role: room ? 'player' : 'solo', campaign: c, me, play: !!room, secrets: room ? undefined : secrets,
    onClaim(hero) {
      if (!client) { const x = sheetOf(hero); book.handbook.setMine(store.get<Record<string, 1>>('soloClaims:' + c.id, {})[hero] && x ? x.cl.k : ''); return; }
      const m = mine();
      if (m && m.hero === hero) { client.send({ t: 'release' }); return; }
      const x = sheetOf(hero); if (!x) return;
      const s = x.s, h: any = heroByName(hero);
      client.send({ t: 'claim', hero, name, cls: x.cl.k, hp: s.hp ?? h.hp, max: s.max ?? h.hp, temp: s.temp, ac: s.ac ?? h.ac, cond: s.cond, pp: passive(s), coins: purseOf(s) });
    },
    onSheet(cls) { if (mine()?.cls === cls) { sendMe(); drawPotions(); } },
    onRoll(r, label, reqId) {
      const rid = play?.rid(), pk = reqId && picked?.req === reqId ? picked : null;
      client?.send({ t: 'roll', roll: { label, how: r.how, total: r.total, die: r.die, flair: r.flair, hero: '', reqId, rid, ...(pk && pk.i >= 0 ? { opt: pk.i } : {}) } });
      if (rid) play?.rolled({ rid, big: String(r.total), label, how: r.how, ...(pk?.win ? { win: pk.win } : {}) });
      picked = null;
      if (reqId) { answered.add(reqId); store.set('answered:' + room, [...answered].slice(-20)); drawRequest(); drawNarration(); }
    },
    onPartyEdit(field, value) { editMine(field, value); }
  });
  function editMine(field: 'hp' | 'cond', value: string | number) {
    const m = mine(); if (!m) return;
    const x = sheetOf(m.hero); if (!x) return;
    if (field === 'hp') x.s.hp = Number(value); else x.s.cond = String(value);
    putSheet(x.cl, x.s); book.handbook.refresh(); sendMe();
    play?.update(state!);
  }

  /* ---- floating cards: roll requests, narration, connection ---- */
  const dock = document.createElement('div');
  dock.className = 'pdock';
  dock.innerHTML = `<div class="pfight" hidden aria-live="polite"></div><div class="preq" hidden></div><div class="pnar" hidden></div>`;
  root.appendChild(dock);
  const reqEl = $('.preq', dock), narEl = $('.pnar', dock), fightEl = $('.pfight', dock);

  /* ---- play mode: four tabs with your hero on one screen (only at a table; the handbook on its own stays a book) ---- */
  const play: Play | null = room ? mountPlay(root, c, book, dock, {
    me, room,
    state: () => state,
    sheet: sheetOf,
    attacks: hero => heroAttacks(hero, sheetOf(hero)?.s ?? null),
    setHp: hp => editMine('hp', hp),
    sendRoll: (label, how, total, die, rid) => client?.send({ t: 'roll', roll: { label, how, total, die, flair: '', hero: '', rid } })
  }) : null;
  if (play) $('.you', root).addEventListener('click', e => {
    if (!(e.target as HTMLElement).closest('[data-sheet]')) return;
    play.go('book');
    requestAnimationFrame(() => root.querySelector('.cpanel .sheet')?.scrollIntoView({ block: 'start' }));
  });

  /* ---- potions of healing: counted on the DM's device, drunk here with a tap and checked there (drinkCheck) ---- */
  const potCard = play ? Object.assign(document.createElement('div'), { className: 'mecard', id: 'mePot', hidden: true }) : null;
  if (potCard) {
    potCard.innerHTML = '<h3>Potions and money</h3><div class="potrow"><p class="potn"></p><button type="button" class="go" data-drink="">Drink</button></div><div class="potfr"></div><p class="hint potwhy" role="status"></p><p class="potpurse"></p>';
    $('#meAtk', root).after(potCard);                                     // after the attacks: they stay on the first screen
    potCard.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-drink]'); if (b && !b.disabled) drink(b.dataset.drink || me); });
  }
  const DRINK_NO: Record<DrinkNo, string> = {
    none: 'No potions left.', down: 'You can\'t drink at 0 hit points. A friend can pour one into you on their turn.', target: '',
    reach: 'In a fight, a potion only goes into a friend who is in it too.', turn: 'In a fight you drink on your turn: it takes your action.', action: 'Your action is used this turn.'
  };
  /** The DM's device checks the same rule: this only offers what it will accept. */
  const drinkable = (target: string) => state?.kit ? drinkCheck(state, me, target, state.encounter.spent) : { ok: false as const, why: 'none' as DrinkNo };
  /** Friends at 0 hit points a potion can be poured into now. */
  const fallenFriends = () => state ? Object.values(state.members).filter(x => x.id !== me && x.hero && x.hp <= 0 && drinkable(x.id).ok) : [];
  const potionsLeft = () => { const m = mine(); return m && state?.kit ? kitOf(state, m.hero).potions : 0; };
  async function drink(target: string) {
    const t = state?.members[target], ck = drinkable(target); if (!client || !t || !ck.ok) return;
    const d = await askDamage([POTION.dice], POTION.plus || 0, 'Potion of healing'); if (!d) return;
    const rid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    client.send({ t: 'drink', rid, target, amount: d.normal, how: d.how });
    play?.rolled({ rid, big: `+${d.normal}`, label: `Potion of healing → ${t.hero}`, how: d.how });
    if (ck.fight) hintDone('turn');                                     // the turn tip is about fights: one drunk outside doesn't count
  }
  function drawPotions() {
    if (!potCard) return;
    const m = mine(), x = m && sheetOf(m.hero);
    potCard.hidden = !m || !state?.kit;                                 // a DM on an older app doesn't count potions
    if (!m || potCard.hidden) return;
    const k = kitOf(state!, m.hero), ck = drinkable(me), fr = fallenFriends();
    const art = state?.shown?.art['item.potion'];
    $('.potn', potCard).innerHTML = `${art ? img({ a: art, cls: 'potimg', alt: '' }) : ''}<b>${k.potions}</b> <span>${k.potions === 1 ? 'potion' : 'potions'} of healing <small>Each heals 2d4 + 2</small></span>`;
    $<HTMLButtonElement>('[data-drink=""]', potCard).disabled = !ck.ok;
    $('.potfr', potCard).innerHTML = fr.map(f => `<button type="button" class="go heal" data-drink="${esc(f.id)}">Pour one into ${esc(f.hero)}</button>`).join('');
    $('.potwhy', potCard).textContent = !ck.ok ? DRINK_NO[ck.why] : ck.fight ? 'It takes your action.' : 'Out of a fight you can drink one at any time.';
    $('.potpurse', potCard).textContent = [x ? `Money on your sheet: ${coinsText(purseOf(x.s))}.` : '', k.bought.length ? `Bought: ${k.bought.join(', ')}.` : ''].filter(Boolean).join(' ');
  }
  /** A potion on your turn, in the fight panel: for you, or poured into a fallen friend. */
  const potionRow = () => {
    const n = potionsLeft(), ck = drinkable(me), fr = fallenFriends();
    if (!n || (!ck.ok && !fr.length)) return '';
    return `<div class="row tg potr"><span>Potion (${n} left):</span>${ck.ok ? '<button class="go heal" data-drink="">Drink one</button>' : ''}${fr.map(f => `<button class="go heal" data-drink="${esc(f.id)}">Pour into ${esc(f.hero)}</button>`).join('')}</div>`;
  };

  /** Your attacks, worked out from your sheet, and the monsters you can see to aim them at. */
  const myAttacks = (hero: string) => heroAttacks(hero, sheetOf(hero)?.s ?? null);
  const areaPick = new Set<string>();
  // The battle map, on the Me tab while the DM shows it: ask to move your own hero, measure, place your spell's area.
  const bmCard = play ? Object.assign(document.createElement('div'), { className: 'mecard', id: 'meBattle', hidden: true, innerHTML: '<h3>Battle map</h3><div class="bmhost"></div>' }) : null;
  if (bmCard) $('#meRoll', root).before(bmCard);
  const bmap = bmCard && client ? mountBattle($('.bmhost', bmCard), { role: 'player', me, send: i => client.send(i) }) : null;
  /** Where the template that last filled in an area spell's targets stood, so moving it fills them in again. */
  let areaFrom = '';
  let layAmount = 5;
  type Fighter = PublicState['encounter']['list'][number];
  /** The tip on your first turn, a line at a time (so the potion and 0 hit points lines can join once decided), with your own speed from your sheet. */
  const turnTip = (spd?: number) => [
    'Pick an attack, then tap who to aim at.',
    'You get one action and one bonus action each turn.',
    Number(spd) > 0 ? `Move up to ${Number(spd)} ft, before or after your action.` : '',
    potionsLeft() ? 'Drinking a potion takes your action.' : ''
  ].filter(Boolean).join(' ');
  /** A hostile you can talk round instead of attacking (Morwen): it takes your action, one try a turn. */
  const talkRow = (list: Fighter[], sp: Parameters<typeof canUse>[0]) => {
    const ts = list.filter(x => x.talk && x.status !== 'Down');
    return ts.length && !sp.talked && sp.actions < 1 + sp.extra ? `<div class="row tg talk"><span>Or use your action:</span>${ts.map(t => `<button class="go" data-atalk="${t.id}">${esc(t.talk!.label)} <small>${esc(t.name)}</small></button>`).join('')}</div>` : '';
  };
  /** Your attacks and healing, worked out from your sheet, with this turn's used-up actions greyed out. */
  const attackPanel = (hero: string, list: Fighter[], myTurn: boolean) => {
    const atks = myAttacks(hero);
    if (!atks.length) return `<div class="patk"><p class="hint">${esc(hero)} has no attack rolls. Use Roll the dice for spells and tricks, and the DM applies the result.</p></div>`;
    if (!myTurn) return `<div class="patk"><p class="hint">You can attack and heal on your turn. Reacting out of turn? Ask the DM.</p></div>`;
    const sp = state?.encounter.spent ?? { key: '', actions: 0, actionName: '', actionRolls: 0, bonus: 0, extra: 0 };
    if (atkSel >= atks.length || !canUse(sp, atks[atkSel])) { const k = atks.findIndex(x => canUse(sp, x)); if (k >= 0) atkSel = k; }
    const a = atks[atkSel], usable = canUse(sp, a);
    const rays = sp.actionName && sp.actions >= 1 + sp.extra ? atks.find(x => x.name === sp.actionName && (x.per || 1) > sp.actionRolls) : undefined;
    const budget = `<p class="budget"><span class="${sp.actions >= 1 + sp.extra && !rays ? 'used' : ''}">Action${sp.extra ? ` ×${1 + sp.extra}` : ''}: ${sp.actions >= 1 + sp.extra && !rays ? 'used' : rays ? `${(rays.per || 1) - sp.actionRolls} more ${esc(rays.name)}` : 'free'}</span><span class="${sp.bonus ? 'used' : ''}">Bonus action: ${sp.bonus ? 'used' : 'free'}</span></p>`;
    const spent = sp.actions >= 1 + sp.extra && !rays && !!sp.bonus, acted = sp.actions > 0 || sp.bonus > 0;
    let aim = '';
    if (!usable) aim = `<p class="hint">${a.cost === 'bonus' ? 'Your bonus action is used this turn.' : 'Your action is used this turn.'}</p>`;
    else if (a.heal) {
      const me = list.find(x => x.kind === 'hero' && x.name === hero);
      const friends = a.heal.self ? (me ? [me] : []) : list.filter(x => x.kind !== 'monster');
      aim = `${a.heal.pool ? `<div class="row"><label class="amt">Hit points <input type="number" inputmode="numeric" min="1" max="${a.heal.pool}" data-layamt value="${Math.min(layAmount, a.heal.pool)}"></label></div>` : ''}
        <div class="row tg"><span>Heal:</span>${friends.map(t => `<button class="go heal" data-ahealt="${t.id}">${esc(t.name)}${t.kind === 'hero' && t.max ? ` <small>${t.hp}/${t.max}</small>` : ''}</button>`).join('') || '<em>No one to heal.</em>'}</div>`;
    } else {
      const foes = list.filter(x => x.kind === 'monster' && x.status !== 'Down');
      for (const id of [...areaPick]) if (!foes.some(f => f.id === id)) areaPick.delete(id);
      // This spell's template on the battle map fills in who is caught (still changeable by hand).
      const tp = a.area && state?.battle.show ? state.battle.tpl.find(x => x.by === me && x.label.endsWith(a.name)) : undefined, tk = tp ? `${tp.x},${tp.y},${tp.angle}` : '';
      if (tp && tk !== areaFrom) { areaFrom = tk; areaPick.clear(); for (const id of caughtBy(state!, tp)) if (foes.some(f => f.id === id)) areaPick.add(id); }
      aim = a.area
        ? `<div class="row tg"><span>Caught in it:</span>${foes.map(t => `<button data-aarea="${t.id}" aria-pressed="${areaPick.has(t.id)}">${esc(t.name)}</button>`).join('') || '<em>No monsters to aim at.</em>'}</div>${foes.length ? `<div class="row"><button class="go" data-acast ${areaPick.size ? '' : 'disabled'}>Cast ${esc(a.name)}${areaPick.size ? ` on ${areaPick.size}` : ''}</button></div>` : ''}`
        : `<div class="row amd"><span>${a.save ? 'Cast at' : 'Roll to hit'}:</span>${a.save ? '' : ([['a', 'Advantage'], ['d', 'Disadvantage']] as [Mode, string][]).map(([m, l]) => `<button data-amode="${m}" aria-pressed="${atkMode === m}">${l}</button>`).join('')}</div>
           <div class="row tg">${foes.map(t => `<button class="go" data-atgt="${t.id}">${esc(t.name)}</button>`).join('') || '<em>No monsters to aim at.</em>'}</div>`;
    }
    return `<div class="patk">
      ${hintHtml('turn', turnTip(sheetOf(hero)?.s.spd))}
      ${budget}
      <div class="row">${atks.map((x, i) => `<button data-asel="${i}" aria-pressed="${i === atkSel}" ${canUse(sp, x) ? '' : 'disabled'}>${esc(x.label)}${x.cost === 'bonus' ? ' <small>bonus</small>' : ''}</button>`).join('')}</div>
      ${a.note ? `<p class="hint">${esc(a.note)}</p>` : ''}
      ${usable && a.extras?.length ? `<div class="row">${a.extras.map(x => `<button data-aext="${esc(x.name)}" aria-pressed="${atkExtras.has(x.name)}">+ ${esc(x.name)} ${x.dice ? esc(x.dice) : '+' + x.plus}</button>`).join('')}</div>` : ''}
      ${usable && a.save ? `<p class="hint">The target makes a DC ${a.dc} ${ABILITY[a.save.ab]} save${a.save.half ? ' (half damage if it saves)' : ''}. The DM rolls it.</p>` : ''}
      ${aim}
      ${talkRow(list, sp)}
      ${potionRow()}
      <div class="row endrow"><button data-aend class="${acted ? 'go' : ''}">${spent ? 'Done: end my turn' : acted ? 'End my turn' : 'Skip my turn'}</button><span>${spent ? 'You have used your action and bonus action.' : `Moving${Number(sheetOf(hero)?.s.spd) > 0 ? ` (up to ${Number(sheetOf(hero)!.s.spd)} ft)` : ''} and talking are free: say them out loud.`}</span></div>
    </div>`;
  };
  fightEl.addEventListener('input', ev => { const i = ev.target as HTMLInputElement; if (i.dataset.layamt !== undefined) layAmount = Math.max(1, num(i.value, 1)); });
  fightEl.addEventListener('click', async ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled || !client) return;
    const hero = mine()?.hero || ''; if (!hero) return;
    if (b.dataset.atkt !== undefined) { atkOpen = !atkOpen; drawFight(); return; }
    if (b.dataset.cheer) { client.send({ t: 'cheer', kind: b.dataset.cheer }); b.classList.add('sent'); navigator.vibrate?.(30); setTimeout(() => b.classList.remove('sent'), 900); return; }
    if (b.dataset.aend !== undefined) { client.send({ t: 'end-turn' }); hintDone('turn'); return; }
    if (b.dataset.asel) { atkSel = +b.dataset.asel; atkExtras.clear(); areaPick.clear(); drawFight(); return; }
    if (b.dataset.aext) { const n = b.dataset.aext; atkExtras.has(n) ? atkExtras.delete(n) : atkExtras.add(n); drawFight(); return; }
    if (b.dataset.amode) { atkMode = atkMode === b.dataset.amode ? 'n' : b.dataset.amode as Mode; drawFight(); return; }   // tap again for a plain roll
    if (b.dataset.aarea) { const id = b.dataset.aarea; areaPick.has(id) ? areaPick.delete(id) : areaPick.add(id); drawFight(); return; }
    if (b.dataset.atalk) {
      const t = state?.encounter.list.find(x => x.id === b.dataset.atalk), talk = t?.talk; if (!t || !talk) return;
      const bo = bonusFor(sheetOf(hero)?.s ?? null, talk.key), rid = 't' + Date.now().toString(36);
      // Real dice ask what was rolled at the table, like every other roll (#48); Cancel sends nothing.
      void askDice(20, 'n', bo.mod, 1, talk.label).then(r => {
        if (!r) return;
        client.send({ t: 'talk-round', rid, target: t.id, total: r.total, how: r.how });
        play?.rolled({ rid, big: String(r.total), label: `${talk.label} (${bo.label})`, how: r.how });
        hintDone('turn'); drawFight();
      });
      return;
    }
    if (b.dataset.drink !== undefined) { drink(b.dataset.drink || me); return; }
    const a = myAttacks(hero)[atkSel]; if (!a) return;
    const rid = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const ex = (a.extras || []).filter(x => atkExtras.has(x.name));
    // An extra of another kind of damage (a Divine Smite's radiant on a longsword) is rolled apart, so a monster that
    // resists one and is weak to the other takes the right amount of each.
    const other = ex.filter(x => x.type && x.type !== a.type), same = ex.filter(x => !other.includes(x));
    // An attack roll comes first, so someone rolling real dice rolls to hit, then damage.
    const hitRoll = b.dataset.atgt && !a.save && !a.heal ? await askDice(20, atkMode, a.hit, 1, `${a.name} to hit`) : null;
    if (b.dataset.atgt && !a.save && !a.heal && !hitRoll) return;
    const dmgWhat = `${a.name}${a.heal ? '' : ' damage'}${hitRoll ? (hitRoll.kept === 20 ? ' (a natural 20: the app doubles the dice)' : ' (counts if it hits)') : ''}`;
    const d = await askDamage([a.dice, ...same.filter(x => x.dice).map(x => x.dice!)].filter(Boolean), a.dmgPlus + same.reduce((t, x) => t + (x.plus || 0), 0), dmgWhat); if (!d) return;
    const more: { type: string; dmg: number; crit: number }[] = [];
    for (const x of other) { const r = await askDamage(x.dice ? [x.dice] : [], x.plus || 0, `${x.name} (${x.type})`); if (!r) return; more.push({ type: x.type!, dmg: r.normal, crit: r.crit }); }
    const all = { normal: d.normal + more.reduce((t, p) => t + p.dmg, 0), crit: d.crit + more.reduce((t, p) => t + p.crit, 0) };
    if (b.dataset.ahealt && a.heal) {
      const target = state?.encounter.list.find(x => x.id === b.dataset.ahealt); if (!target) return;
      const amount = a.heal.pool ? Math.min(a.heal.pool, Math.max(1, layAmount)) : d.normal;
      client.send({ t: 'heal', rid, name: a.name, target: target.id, amount, how: a.heal.pool ? `${amount} chosen` : d.how });
      play?.rolled({ rid, big: `+${amount}`, label: `${a.name} → ${target.name}`, how: a.heal.pool ? `${amount} from your pool of ${a.heal.pool}` : d.how });
    } else if (b.dataset.acast !== undefined && a.area && a.save && areaPick.size) {
      const ids = [...areaPick];
      client.send({ t: 'attack', rid, name: a.name, target: ids[0], targets: ids, total: 0, nat: 0, how: '', dmg: d.normal, crit: d.normal, type: a.type, save: { ab: a.save.ab, dc: a.dc, half: a.save.half } });
      play?.rolled({ rid, big: String(d.normal), label: `${a.name} catches ${ids.length}`, how: `${d.normal} ${a.type} damage · each makes a DC ${a.dc} ${ABILITY[a.save.ab]} save${a.save.half ? ' for half' : ''}`, note: 'Rolling their saves…' });
      areaPick.clear();
    } else if (b.dataset.atgt) {
      const target = state?.encounter.list.find(x => x.id === b.dataset.atgt); if (!target) return;
      if (a.save) {
        client.send({ t: 'attack', rid, name: a.name, target: target.id, total: 0, nat: 0, how: '', dmg: d.normal, crit: d.normal, type: a.type, save: { ab: a.save.ab, dc: a.dc, half: a.save.half } });
        play?.rolled({ rid, big: String(d.normal), label: `${a.name} → ${target.name}`, how: `${d.normal} ${a.type} damage · it makes a DC ${a.dc} ${ABILITY[a.save.ab]} save${a.save.half ? ' for half' : ''}`, note: 'Rolling its save…' });
      } else {
        const r = hitRoll!;
        client.send({ t: 'attack', rid, name: a.name, target: target.id, total: r.total, nat: r.kept, how: r.how, dmg: d.normal, crit: d.crit, type: a.type, ...(more.length ? { more } : {}) });
        play?.rolled({ rid, big: String(r.total), label: `${a.name} → ${target.name}`, how: r.how, note: r.kept === 20 ? `A natural 20: ${all.crit} damage if it lands.` : `If it hits: ${all.normal} damage.` });
        atkMode = 'n';
      }
    } else return;
    hintDone('turn');
    atkExtras.clear(); drawFight();
  });

  /** The fight as the TV shows it: turn order, tokens, health words for monsters (never their numbers). */
  let fightTurn = '', stripAt = 0;
  // The attack panel: open on your turn (or when you tap Attack), remembering your choices between redraws.
  let atkOpen = false, atkSel = 0, atkMode: Mode = 'n', lastMine = false;
  const atkExtras = new Set<string>();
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
    if (myTurn !== lastMine) { atkOpen = myTurn; lastMine = myTurn; if (myTurn) { play?.alert('turn'); play?.clearResult(); } }   // your turn starts with a clear screen
    // A roll the DM is asking for comes first: the attacks fold away until it is answered.
    const asked = !reqEl.hidden, showAtk = atkOpen && !asked;
    dock.classList.toggle('acting', myTurn && showAtk);
    const meIn = !!myHero && e.list.some(x => x.kind === 'hero' && x.name === myHero && x.status !== 'Down');
    const ck = e.clock, flame = ck ? `<span class="pflame${ck.lit ? ' lit' : ck.v <= ck.low ? ' low' : ''}" title="${esc(ck.name)}">${ck.lit ? 'The lantern blazes' : `${esc(ck.name)}: ${ck.v} of ${ck.max}`}</span>` : '';
    // Between your turns there is something to do: a cheer that lands on the TV for everyone.
    const cheer = !myTurn && meIn ? `<div class="pcheer" role="group" aria-label="Cheer on the TV">${CHEERS.map(([k, l]) => `<button type="button" data-cheer="${k}">${l}</button>`).join('')}</div>` : '';
    fightEl.innerHTML = `<div class="fh"><div class="k">${myTurn ? 'Your turn!' : `Fight · round ${e.round}${cur ? ` · ${esc(cur.name)}'s turn` : ''}`}</div>${flame}${meIn ? `<button class="atkt" data-atkt aria-expanded="${showAtk}">${showAtk ? 'Close' : 'Attack'}</button>` : ''}</div><ol tabindex="0" aria-label="Turn order">${e.list.map((x, i) => `<li class="${i === e.turn ? 'now' : ''} k-${x.kind}${x.status === 'Down' ? ' out' : ''}${x.kind === 'hero' && x.name === myHero ? ' me' : ''}">${pic(x)}<span>${esc(x.name)}</span><em>${x.kind === 'hero' && x.max ? `${x.hp}/${x.max} HP` : esc(x.status)}</em></li>`).join('')}</ol>${cheer}${meIn && showAtk ? attackPanel(myHero, e.list, myTurn) : ''}`;
    // Keep whoever's turn it is in view in the strip. The strip is redrawn with every update, so it is put back
    // where it was first; it only glides when the turn itself has moved.
    const key = `${e.round}:${e.turn}`;
    const ol = fightEl.querySelector('ol')!, now = fightEl.querySelector<HTMLElement>('li.now');
    ol.style.scrollBehavior = 'auto'; ol.scrollLeft = stripAt;
    if (now) {
      if (key !== fightTurn) ol.style.scrollBehavior = '';
      ol.scrollLeft = stripAt = Math.max(0, now.offsetLeft - ol.offsetLeft - (ol.clientWidth - now.offsetWidth) / 2);
    }
    fightTurn = key;
  };
  const showNar = () => store.get('phoneNarration', true);
  let closedNar = store.get<string>('closedNar:' + room, '');

  let askedId = '';
  /** The option just chosen from a request that offers a choice (which game), until its roll has been sent. */
  let picked: { req: string; i: number; win?: string } | null = null;
  /** What a prize means for the winner, in a line for their result card. */
  const winLine = (a?: { name: string; gold?: number }) => !a ? '' : a.gold ? `You win ${a.gold} gold: it's on your sheet.` : `You win ${a.name.replace(/^A /, 'a ')}. It's under Story, What you carry.`;
  const drawRequest = () => {
    const rq = state?.request, m = mine();
    const forMe = rq && m && (rq.to === 'all' || rq.to.includes(me)) && !answered.has(rq.id);
    if (!forMe) { reqEl.hidden = true; return; }
    if (rq.id !== askedId) { askedId = rq.id; play?.alert('ask'); }
    const x = sheetOf(m.hero);
    reqEl.hidden = false;
    if (rq.options) {
      // A choice: each option with this hero's own bonus for it. Tapping one rolls it.
      const opts = rq.options.map(o => ({ o, b: bonusFor(x ? x.s : null, o.key) }));
      reqEl.innerHTML = `<div class="k">The DM asks you to choose</div><h3>${esc(rq.label)}</h3><p>Pick one and it rolls. Your bonus is already added. Only your first roll counts.</p>
        <div class="popts">${opts.map(({ o, b }, i) => `<button class="go" data-opt="${i}"><b>${esc(o.label)}</b><span>${b.label ? `${esc(b.label)}: ` : ''}d20 ${b.mod >= 0 ? '+' : '−'} ${Math.abs(b.mod)}${o.dc !== null ? ` · ${o.dc} or more` : ''}</span>${o.prize ? `<em>${esc(o.prize)}</em>` : ''}</button>`).join('')}</div>`;
      reqEl.onclick = e => {
        const t = (e.target as HTMLElement).closest<HTMLElement>('[data-opt]'); if (!t) return;
        const { o, b } = opts[+t.dataset.opt!];
        picked = { req: rq.id, i: +t.dataset.opt!, win: winLine(o.award) || o.prize };
        book.rollWith(20, b.mod, 'n', o.label, rq.id);
      };
      return;
    }
    const b = bonusFor(x ? x.s : null, rq.key);
    reqEl.innerHTML = `<div class="k">The DM asks for a roll</div><h3>${esc(rq.label)}</h3><p>${b.label ? `${esc(b.label)}: d20 ${b.mod >= 0 ? '+' : '−'} ${Math.abs(b.mod)}` : 'd20'}${rq.dc !== null ? ` · you need ${rq.dc} or more` : ''}</p>
      ${hintHtml('roll', 'Tap Roll: your bonus is already added. Only your first roll counts.')}
      <div class="preqb"><button class="go" data-roll>Roll d20 ${b.mod >= 0 ? '+' : '−'}${Math.abs(b.mod)}</button><button class="ghost" data-adv="a">Advantage</button><button class="ghost" data-adv="d">Disadvantage</button></div>`;
    reqEl.onclick = e => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return;
      hintDone('roll');
      picked = rq.award ? { req: rq.id, i: -1, win: winLine(rq.award) } : null;
      book.rollWith(20, b.mod, (t.dataset.adv as Mode) || 'n', rq.label, rq.id);
    };
  };
  /** The MVP vote on the ending card: a button for each other hero until the result is shown, then the result. */
  const mvpKey = 'mvp:' + room;
  const mvpHtml = () => {
    const v = state?.mvp; if (!v) return '';
    if (v.result) return `<div class="mvpv won"><span class="k2">MVP</span><p class="mvpwin">${esc(mvpWords(v.result))}</p></div>`;
    const my = mine(), voted = v.voted.includes(me), pick = voted ? store.get<string>(mvpKey, '') : '';
    const others = my?.hero ? [...new Set(Object.values(state!.members).filter(m => m.hero && m.hero !== my.hero).map(m => m.hero))].sort() : [];
    const count = `${v.voted.length} of ${v.voters} ${v.voters === 1 ? 'has' : 'have'} voted.`;
    return `<div class="mvpv"><span class="k2">Vote for the MVP</span>${others.length ? `<p>Who made tonight? Your vote is secret.</p><div class="mvpb">${others.map(h => `<button type="button" data-mvp="${esc(h)}" aria-pressed="${pick === h}">${esc(h)}</button>`).join('')}</div>` : ''}<p class="hint" role="status">${voted ? 'Your vote is in. You can change it until the MVP is shown. ' : ''}${count}</p></div>`;
  };
  const drawNarration = () => {
    if (editing(narEl)) return;                                         // someone is writing their hero's last moment
    const n = state?.narration;
    const end = state?.shown.ending;
    const id = end ? 'end:' + end.id : n?.id || '';
    if (!showNar() || !id || id === closedNar) { narEl.hidden = true; return; }
    narEl.hidden = false;
    narEl.classList.toggle('mini', !end && (!reqEl.hidden || !fightEl.hidden));   // the ending is never tucked away
    const endArt = end ? state!.shown.art['ending.' + end.id] : undefined;
    narEl.innerHTML = `<button class="nx" aria-label="Close">&times;</button>${endArt && !narEl.classList.contains('mini') ? img({ a: endArt, cls: 'endpic' }) : ''}<div class="k">${end ? 'The end' : 'The DM reads'}</div>${end ? `<h3>${esc(end.name)}</h3>` : n!.title ? `<h3>${esc(n!.title)}</h3>` : ''}<p>${end ? esc(end.text) + deedLines(state!).map(t => `<br><br><i class="deed">${esc(t)}</i>`).join('') + `<br><br><b>Rewards:</b> ${esc(c.rewards)}` : esc(n!.text)}</p>${end && !narEl.classList.contains('mini') ? `${mine() ? `<form class="lastf"><label for="lastIn">One last moment: what does ${esc(mine()!.hero)} do as the story ends?</label><textarea id="lastIn" rows="2" maxlength="140" placeholder="A sentence is plenty.">${esc(mine()!.last || '')}</textarea><button class="go">${mine()!.last ? 'Change it' : 'Add it to the ending'}</button><span class="lasts" role="status">${mine()!.last ? 'It is on the TV, and in the keepsake.' : ''}</span></form>` : ''}${mvpHtml()}<button type="button" class="keepbtn" data-keep>Make a keepsake</button>` : ''}`;
    narEl.querySelector('.lastf')?.addEventListener('submit', ev => {
      ev.preventDefault();
      const ta = narEl.querySelector<HTMLTextAreaElement>('#lastIn')!;
      client?.send({ t: 'epilogue', text: ta.value });
      ta.blur();                                                         // so the card redraws when the table answers
    });
    narEl.querySelectorAll<HTMLElement>('[data-mvp]').forEach(b => b.addEventListener('click', () => {
      store.set(mvpKey, b.dataset.mvp!);
      narEl.querySelectorAll<HTMLElement>('[data-mvp]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      client?.send({ t: 'mvp', hero: b.dataset.mvp! });
    }));
    narEl.querySelector('[data-keep]')?.addEventListener('click', async () => { const { openKeepsake } = await import('../components/keepsake'); if (state) void openKeepsake(root, c, state); });
    $('.nx', narEl).onclick = () => { closedNar = id; store.set('closedNar:' + room, id); narEl.hidden = true; };
  };

  /* ---- sync ---- */
  if (client) {
    client.onStatus(st => {
      const code = fmtCode(room!);
      book.setStatus(`${st === 'offline' && !client.everOnline ? 'Looking for the DM\'s table…' : STATUS[st]} · room ${code}`, client.via === 'local' ? 'Same device' : '', name ? `Playing as ${name}.` : '');
      if (st === 'kicked') { reqEl.hidden = true; narEl.hidden = false; narEl.innerHTML = `<div class="k">Removed</div><p>The DM removed you from this table. <a href="#/join/${esc(room!)}">Join again</a></p>`; }
      root.classList.toggle('offline', st !== 'online');
      const why = !navigator.onLine ? 'This phone is offline. Check the Wi-Fi.'
        : st === 'no-host' ? `The DM hasn't opened room ${code} yet. Check the code with them: this connects by itself when they do.`
        : st === 'offline' && client.everOnline ? 'Lost touch with the DM\'s screen: it may be asleep or closed. Your hero is safe, and this reconnects by itself.'
        : st === 'offline' ? `Can't find room ${code}. Check the code with the DM.` : '';
      play?.setStatus(st === 'online', st === 'offline' && !client.everOnline ? 'Looking for the DM\'s table…' : STATUS[st], why);
    });
    const old = outdatedNotice(root);
    client.onState(s => {
      state = s;
      old.hidden = !client.dmOutdated;
      const m = s.members[me];
      // The DM changed our HP or conditions: copy it into the sheet on this device.
      if (m && m.hpRev > seenRev) {
        const x = sheetOf(m.hero);
        if (x) {
          if ((Number(x.s.hp) || 0) <= 0 && m.hp > 0) { x.s.dss = 0; x.s.dsf = 0; }   // back on their feet (a potion poured in): the death saves start again
          x.s.hp = m.hp; x.s.temp = m.temp; x.s.cond = m.cond; putSheet(x.cl, x.s); book.handbook.refresh();
        }
        seenRev = m.hpRev; store.set(seenKey, seenRev);
      }
      // The DM sold this hero something (or took a sale back): copy the money onto the sheet here.
      if (m?.coins && m.coinsId && m.coinsId !== seenCoins) {
        const x = sheetOf(m.hero);
        if (x) { x.s.gold = m.coins.gp; x.s.sp = m.coins.sp; x.s.cp = m.coins.cp; putSheet(x.cl, x.s); book.handbook.refresh(); }
        seenCoins = m.coinsId; store.set(coinsKey, seenCoins);
      }
      // Gold won as a prize goes onto this hero's own sheet, once (the sheet lives on this phone).
      if (m?.prizes?.length) {
        const got = new Set(store.get<string[]>('prizes:' + room, [])), fresh = m.prizes.filter(p => !got.has(p.id));
        if (fresh.length) {
          const gold = fresh.reduce((t, p) => t + (p.gold || 0), 0), x = gold ? sheetOf(m.hero) : null;
          if (x) { x.s.gold = (Number(x.s.gold) || 0) + gold; putSheet(x.cl, x.s); book.handbook.refresh(); sendMe(); }
          store.set('prizes:' + room, [...got, ...fresh.map(p => p.id)].slice(-40));
        }
      }
      // A DM that counts money but hasn't heard this sheet's (the hero was claimed on an older app): say it, once.
      if (m && s.kit && !m.coins && !toldCoins) { toldCoins = true; sendMe(); }
      if (m && !m.name && name) client.rename(name);
      if (m && m.hero !== savedHero) { savedHero = m.hero; store.set('lastJoin', { room, campaign: c.id, name, role: 'player', hero: m.hero, col: (heroByName(m.hero) as any)?.col || '' }); }
      book.update(s);
      play?.update(s);
      if (bmCard && bmap) { bmCard.hidden = !s.battle.show; if (s.battle.show) bmap.update(s); }
      const here = Object.values(s.members).filter(x => x.online).length;
      root.querySelector('.tHere')!.textContent = `${here} ${here === 1 ? 'hero' : 'heroes'} at the table`;
      drawRequest(); drawFight(); drawNarration(); drawPotions();         // the request first: the fight panel makes room for it
    });
    client.start();
    wakeLock(true);
  } else {
    book.setStatus('Playing on this device only', 'Just you', 'No table joined. Your sheets and notes are saved on this device. Ask your DM for a room code to play together.');
    const first = Object.keys(store.get<Record<string, 1>>('soloClaims:' + c.id, {}))[0];
    if (first) { const x = sheetOf(first); if (x) book.handbook.setMine(x.cl.k); }
  }
  warmArt(c, room ? 'player' : 'solo');
  const tid = room ? 'player' : 'solo', steps = room ? PLAYER : SOLO;
  helpButton(play ? play.bar : $('.nav', root), tid, steps, { newTab: !!room, version: room ? VERSION.player : VERSION.solo });
  firstVisit(tid, steps, 700, room ? VERSION.player : VERSION.solo);
  return () => { client?.stop(); wakeLock(false); };
}
