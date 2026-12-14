import { describe, it, expect } from 'vitest';
import { freshState, applyIntent, applyDm, applyDmUndoable, canUndo, undoDm, publicView, restore, shownFor, drinkCheck, intentUndo, kitOf, outcome, type GameState, type Intent } from '../../src/sync/state';
import { pay, coinsText, coins } from '../../src/lib/coins';
import { secrets } from '../../src/campaigns/lost-lantern/dm-content';
import { shops } from '../../src/campaigns/lost-lantern/dm-shop';

const sheet = { cls: 'Fighter', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 13 };
const claim = (s: GameState, id: string, hero: string, extra: Partial<Intent & { t: 'claim' }> = {}) =>
  applyIntent(s, id, { t: 'claim', hero, name: id, ...sheet, ...extra } as Intent, 0);
/** Two heroes at the table, out of a fight. Maren has 20 gold. */
const table = () => claim(claim(freshState('lost-lantern', 'R'), 'a', 'Maren Holt', { coins: { gp: 20 } }), 'b', 'Moss', { coins: { gp: 1, sp: 2 } });
const drink = (target: string, amount = 7): Intent => ({ t: 'drink', rid: 'd1', target, amount, how: '2d4 rolled 2 and 3, plus 2' });
const hurt = (s: GameState, id: string, hp: number) => applyDm(s, { t: 'member-hp', id, delta: hp - s.members[id].hp });
/** A running fight: Maren (a) acts first, then a wolf, then Moss (b). */
const fight = (s = table()) => applyDm(applyDm(s, { t: 'enc-add', list: [
  { id: 'h-a', name: 'Maren Holt', kind: 'hero', init: 20, hp: s.members.a.hp, max: 28, ac: 18, ref: 'a' },
  { id: 'w1', name: 'Wolf', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13, ref: 'mon:wolf' },
  { id: 'h-b', name: 'Moss', kind: 'hero', init: 2, hp: s.members.b.hp, max: 28, ac: 12, ref: 'b' }
] }), { t: 'enc-start' });

describe('potions of healing', () => {
  it('every hero starts with one, counted on the DM\'s device', () => {
    const s = table();
    expect(kitOf(s, 'Maren Holt')).toEqual({ potions: 1, bought: [] });
    expect(publicView(s).kit).toEqual({ 'Maren Holt': { potions: 1, bought: [] }, Moss: { potions: 1, bought: [] } });
  });

  it('drinking one out of a fight heals 2d4 + 2 at once and uses the potion up', () => {
    let s = hurt(table(), 'a', 10);
    s = applyIntent(s, 'a', drink('a', 7));
    expect(s.members.a.hp).toBe(17);
    expect(s.members.a.hpRev).toBeGreaterThan(0);                        // the phone takes the DM's number
    expect(kitOf(s, 'Maren Holt').potions).toBe(0);
    expect(s.rolls[0]).toMatchObject({ kind: 'heal', label: 'Potion of healing → Maren Holt', total: 7, dealt: 7 });
    // No potion left: a second drink does nothing.
    expect(applyIntent(s, 'a', drink('a'))).toBe(s);
    expect(drinkCheck(s, 'a', 'a')).toEqual({ ok: false, why: 'none' });
  });

  it('keeps what a phone says it rolled to what a potion can heal (4 to 10)', () => {
    const s = hurt(table(), 'a', 1);
    expect(applyIntent(s, 'a', drink('a', 50)).members.a.hp).toBe(11);
    expect(applyIntent(s, 'a', drink('a', 0)).members.a.hp).toBe(5);
    expect(applyIntent(s, 'a', drink('a', NaN)).members.a.hp).toBe(5);
    expect(applyIntent(hurt(table(), 'a', 26), 'a', drink('a', 10)).members.a.hp).toBe(28);   // not past full
  });

  it('near full, says what was rolled and what actually came back (#46)', () => {
    const s0 = hurt(table(), 'a', 19), s1 = applyIntent(s0, 'a', drink('a', 10));
    expect(s1.members.a.hp).toBe(28);
    expect(s1.rolls[0]).toMatchObject({ kind: 'heal', total: 10, dealt: 9 });
    expect(outcome(s1.rolls[0])).toBe('Maren Holt heals 9 (rolled 10)');
    expect(intentUndo(s0, s1, drink('a', 10))!.label).toBe('Maren Holt drank a potion: rolled 10, healed 9');
    expect(undoDm(s1, intentUndo(s0, s1, drink('a', 10))!).members.a.hp).toBe(19);
  });

  it('can be poured into a friend at 0 hit points, but not into one who is standing', () => {
    let s = hurt(table(), 'b', 0);
    expect(drinkCheck(s, 'a', 'b')).toMatchObject({ ok: true, target: 'b' });
    s = applyIntent(s, 'a', drink('b', 6));
    expect(s.members.b.hp).toBe(6);
    expect(kitOf(s, 'Maren Holt').potions).toBe(0);
    expect(kitOf(s, 'Moss').potions).toBe(1);                            // the drinker's potion, not the friend's
    const up = hurt(table(), 'b', 5);
    expect(drinkCheck(up, 'a', 'b')).toEqual({ ok: false, why: 'target' });
    expect(applyIntent(up, 'a', drink('b'))).toBe(up);
    const t = table(); expect(applyIntent(t, 'a', drink('nobody'))).toBe(t);
  });

  it('a hero at 0 hit points can\'t drink, not even on their own death-save turn', () => {
    let s = fight(hurt(table(), 'a', 0));
    expect(s.encounter.list[s.encounter.turn].ref).toBe('a');
    expect(drinkCheck(s, 'a', 'a')).toEqual({ ok: false, why: 'down' });
    expect(applyIntent(s, 'a', drink('a'))).toBe(s);
    s = hurt(table(), 'a', 0);
    expect(applyIntent(s, 'a', drink('a'))).toBe(s);
  });

  it('in a fight: only on the drinker\'s turn, it takes their action, and the friend must be in the fight', () => {
    let s = fight(hurt(table(), 'a', 10));
    expect(drinkCheck(s, 'b', 'b')).toEqual({ ok: false, why: 'turn' });   // Moss waits for his turn
    s = applyIntent(s, 'a', drink('a', 5));
    expect(s.members.a.hp).toBe(15);
    expect(s.encounter.list.find(c => c.id === 'h-a')!.hp).toBe(15);
    expect(s.encounter.spent).toMatchObject({ actions: 1, actionName: 'Drink a potion' });
    // A second potion (bought) can't be drunk the same turn: the action is spent.
    s = { ...s, kit: { ...s.kit, 'Maren Holt': { potions: 1, bought: [] } } };
    expect(drinkCheck(s, 'a', 'a')).toEqual({ ok: false, why: 'action' });
    expect(applyIntent(s, 'a', drink('a'))).toBe(s);
    // Moss at 0 hit points but not in this fight: out of reach.
    let far = applyDm(fight(), { t: 'enc-remove', id: 'h-b' });
    far = hurt(far, 'b', 0);
    expect(drinkCheck(far, 'a', 'b')).toEqual({ ok: false, why: 'reach' });
    // The phone checks against the turn's budget the DM sent it.
    const pub = publicView(fight());
    expect(drinkCheck(pub, 'a', 'a', pub.encounter.spent)).toMatchObject({ ok: true, fight: true });
  });

  it('a player can\'t give themselves potions: the sheet and a new claim leave the count alone', () => {
    let s = applyIntent(table(), 'a', drink('a'));
    s = applyIntent(s, 'a', { t: 'me', ...sheet, rev: s.members.a.hpRev, potions: 9, kit: { potions: 9, bought: [] } } as unknown as Intent);
    expect(kitOf(s, 'Maren Holt').potions).toBe(0);
    s = applyIntent(s, 'a', { t: 'release' });
    s = claim(s, 'a', 'Maren Holt');
    expect(kitOf(s, 'Maren Holt').potions).toBe(0);                      // the count stays with the hero
  });

  it('Undo gives the potion back, with the hit points and the action', () => {
    const s0 = fight(hurt(table(), 'a', 10));
    const s1 = applyIntent(s0, 'a', drink('a', 8));
    const u = intentUndo(s0, s1, drink('a', 8))!;
    expect(u.label).toBe('Maren Holt drank a potion: rolled 8, healed 8');
    expect(canUndo(s1, u)).toBe(true);
    const back = undoDm(s1, u);
    expect(back.members.a.hp).toBe(10);
    expect(back.members.a.hpRev).toBeGreaterThan(s1.members.a.hpRev);
    expect(kitOf(back, 'Maren Holt').potions).toBe(1);
    expect(back.encounter.spent?.actions ?? 0).toBe(0);
    // Poured into a friend, the words say so; a refused drink has nothing to undo.
    const d = hurt(table(), 'b', 0);
    expect(intentUndo(d, applyIntent(d, 'a', drink('b', 4)), drink('b', 4))!.label).toBe('Maren Holt poured a potion into Moss: rolled 4, healed 4');
    expect(intentUndo(table(), table(), drink('a'))).toBeNull();
  });
});

describe('selling from the stall and the inn', () => {
  const stall = shops.find(s => s.id === 'stall')!, inn = shops.find(s => s.id === 'inn')!;
  const item = (id: string) => stall.items.find(i => i.id === id)!;
  const sell = (s: GameState, id: string, it: { name: string; price: object; potion?: boolean; each?: number }) =>
    applyDmUndoable(s, { t: 'sell', id, name: it.name, price: it.price, potion: it.potion, each: it.each });

  it('takes the price in the campaign file off the hero\'s sheet, and a potion adds to their count', () => {
    const pot = item('potion');
    expect(pot.price).toEqual({ gp: 15 });
    const r = sell(table(), 'a', pot);
    expect(r.state.members.a.coins).toEqual({ gp: 5, sp: 0, cp: 0 });
    expect(r.state.members.a.coinsId).toBeTruthy();                      // the phone copies the new sum
    expect(kitOf(r.state, 'Maren Holt')).toEqual({ potions: 2, bought: ['Potion of healing'] });
    expect(r.undo!.label).toBe('Sold Potion of healing to Maren Holt for 15 gp');
    // One potion each from Tamsin.
    expect(sell(r.state, 'a', pot).state).toBe(r.state);
  });

  it('refuses a sale the hero can\'t pay for, or when the DM doesn\'t know their money', () => {
    const s = table();
    expect(sell(s, 'b', item('potion')).state).toBe(s);                   // Moss has 1 gp 2 sp
    const blind = claim(freshState('x', 'R'), 'a', 'Maren Holt');        // an older phone: no money sent
    expect(sell(blind, 'a', item('rope')).state).toBe(blind);
    expect(sell(s, 'nobody', item('rope')).state).toBe(s);
  });

  it('gives change in silver and copper, and sells the inn room for 5 sp', () => {
    expect(inn.items[0].price).toEqual({ sp: 5 });
    const r = sell(table(), 'a', inn.items[0]);
    expect(r.state.members.a.coins).toEqual({ gp: 19, sp: 5, cp: 0 });
    const torch = sell(table(), 'b', item('torch')).state;
    expect(torch.members.b.coins).toEqual({ gp: 1, sp: 1, cp: 9 });
  });

  it('Undo puts the money and the potion back', () => {
    const s = table(), r = sell(s, 'a', item('potion'));
    const back = undoDm(r.state, r.undo!);
    expect(back.members.a.coins).toEqual(s.members.a.coins);
    expect(back.members.a.coinsId).not.toBe(r.state.members.a.coinsId);
    expect(kitOf(back, 'Maren Holt')).toEqual({ potions: 1, bought: [] });
    // Too late once the money has changed again.
    const later = applyIntent(r.state, 'a', { t: 'me', ...sheet, rev: 0, coins: { gp: 3 }, cid: r.state.members.a.coinsId });
    expect(canUndo(later, r.undo!)).toBe(false);
  });

  it('the festival purse goes to each hero once, and can be undone', () => {
    const r = applyDmUndoable(table(), { t: 'purse', key: 'stall', coins: stall.purse!.coins });
    expect(r.state.members.a.coins).toEqual({ gp: 35, sp: 0, cp: 0 });
    expect(r.state.members.b.coins).toEqual({ gp: 16, sp: 2, cp: 0 });
    expect(r.undo!.label).toBe('Gave 2 heroes 15 gold');
    expect(applyDm(r.state, { t: 'purse', key: 'stall', coins: { gp: 15 } })).toBe(r.state);
    const back = undoDm(r.state, r.undo!);
    expect(back.members.a.coins).toEqual({ gp: 20, sp: 0, cp: 0 });
    expect(applyDm(back, { t: 'purse', key: 'stall', coins: { gp: 15 } }).members.a.coins!.gp).toBe(35);
  });

  it('ignores a phone\'s money report made before it saw the DM\'s change', () => {
    let s = sell(table(), 'a', item('rope')).state;
    const cid = s.members.a.coinsId!;
    s = applyIntent(s, 'a', { t: 'me', ...sheet, rev: 0, coins: { gp: 20 }, cid: 'old' });
    expect(s.members.a.coins!.gp).toBe(19);
    s = applyIntent(s, 'a', { t: 'me', ...sheet, rev: 0, coins: { gp: 12 }, cid });
    expect(s.members.a.coins!.gp).toBe(12);                               // the player spent some themselves
  });
});

describe('money', () => {
  it('pays copper first, then silver, then gold, with change', () => {
    expect(pay({ gp: 20 }, { gp: 15 })).toEqual({ gp: 5, sp: 0, cp: 0 });
    expect(pay({ gp: 2, sp: 3 }, { sp: 5 })).toEqual({ gp: 1, sp: 8, cp: 0 });
    expect(pay({ sp: 10 }, { cp: 5 })).toEqual({ gp: 0, sp: 9, cp: 5 });
    expect(pay({ gp: 1, sp: 3, cp: 4 }, { gp: 15 })).toBeNull();
    expect(pay({ cp: 3 }, { cp: 3 })).toEqual({ gp: 0, sp: 0, cp: 0 });
  });
  it('reads and writes sums plainly', () => {
    expect(coinsText({ gp: 1, sp: 5 })).toBe('1 gp 5 sp');
    expect(coinsText({ gp: 15 }, true)).toBe('15 gold');
    expect(coinsText({})).toBe('nothing');
    expect(coins({ gp: -3, sp: 2.7, cp: 'x' })).toEqual({ gp: 0, sp: 2, cp: 0 });
  });
});

describe('older saves and the public view', () => {
  it('sends a shop item and its art only after a purchase, while leaving an inn room out of carried gear', () => {
    const view = (x: GameState) => publicView(x, y => shownFor(secrets, y));
    const before = view(table());
    expect(before.shown.shopItems).toEqual([]);
    expect(before.shown.art['item.rope']).toBeUndefined();
    const rope = shops[0].items.find(i => i.id === 'rope')!;
    const sold = applyDm(table(), { t: 'sell', id: 'a', name: rope.name, price: rope.price });
    const after = view(sold);
    expect(after.shown.shopItems).toEqual([{ id: 'rope', kind: 'Bought at Tamsin’s stall', name: rope.name, text: rope.text }]);
    expect(after.shown.art['item.rope']?.src).toContain('item.rope');
    expect(after.kit['Maren Holt'].bought).toEqual(['Rope (50 ft)']);
    expect(after.kit.Moss.bought).toEqual([]);
    const room = shops[1].items[0];
    const stayed = view(applyDm(sold, { t: 'sell', id: 'b', name: room.name, price: room.price }));
    expect(stayed.shown.shopItems?.map(i => i.id)).toEqual(['rope']);
  });
  it('leaves a bought potion out of carried gear, since it is counted on the sheet and goes when drunk', () => {
    const potion = shops[0].items.find(i => i.potion)!;
    const sold = applyDm(table(), { t: 'sell', id: 'a', name: potion.name, price: potion.price, potion: true });
    expect(sold.kit['Maren Holt'].bought).toEqual([potion.name]);
    expect(publicView(sold, y => shownFor(secrets, y)).shown.shopItems).toEqual([]);
  });
  it('a save from before potions gives every seated hero one, and keeps a counted kit', () => {
    const old = JSON.parse(JSON.stringify(table())) as Partial<GameState>;
    delete old.kit;
    const s = restore(old, 'lost-lantern', 'R');
    expect(s.kit).toEqual({ 'Maren Holt': { potions: 1, bought: [] }, Moss: { potions: 1, bought: [] } });
    const kept = restore({ ...old, kit: { Moss: { potions: 0, bought: ['Torch'] } } }, 'lost-lantern', 'R');
    expect(kept.kit.Moss).toEqual({ potions: 0, bought: ['Torch'] });
    expect(kept.kit['Maren Holt'].potions).toBe(1);
    const bad = restore({ ...old, kit: { Moss: { potions: 'lots', bought: 'x' } } } as unknown as Partial<GameState>, 'lost-lantern', 'R');
    expect(bad.kit.Moss).toEqual({ potions: 0, bought: [] });
  });

  it('sends only seated heroes\' kits, and nothing of Tamsin\'s list or Bram\'s message until the DM shows them', () => {
    let s = applyIntent(table(), 'b', { t: 'release' });
    s = { ...s, kit: { ...s.kit, Ember: { potions: 3, bought: [] } } };
    const view = (x: GameState) => publicView(x, y => shownFor(secrets, y));
    expect(Object.keys(view(s).kit)).toEqual(['Maren Holt']);
    const pub = JSON.stringify(view(s));
    for (const it of shops.flatMap(sh => sh.items).filter(i => i.id !== 'potion')) expect(pub, it.name).not.toContain(it.name);
    for (const word of ['Hobb', 'Fen-Edge', 'festival purse', 'Bram\'s message']) expect(pub, word).not.toContain(word);
    for (const id of ['stall', 'message']) expect(pub).not.toContain(secrets.items.find(i => i.id === id)!.name);
    const shown = view(applyDm(applyDm(s, { t: 'reveal', key: 'item:stall', on: true }), { t: 'reveal', key: 'item:message', on: true }));
    expect(shown.shown.items.map(i => i?.id ?? null)).toEqual([null, null, 'potion', 'message', 'stall', null, null]);
  });
});
