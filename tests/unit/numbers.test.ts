import { describe, it, expect } from 'vitest';
import { freshState, applyIntent, applyDm, applyDmUndoable, undoDm, publicView, surrender, type GameState, type Combatant } from '../../src/sync/state';
import { monsters, encounters } from '../../src/campaigns/lost-lantern/dm-tools';
import { acts } from '../../src/campaigns/lost-lantern/guide';
import { lostLantern } from '../../src/campaigns/lost-lantern';
import { CAMPAIGNS } from '../../src/campaigns';
import { hpFor } from '../../src/campaigns/scale';

// The rebalanced numbers (review.md A-6, issue #15): what the fights add, and what each monster brings.
const preset = (name: string) => encounters.find(e => e.name === name)!;
const sized = (name: string, n: number) => preset(name).make(n).reduce<Record<string, number>>((o, m) => ({ ...o, [m.key]: (o[m.key] || 0) + m.count }), {});

describe('the rebalanced numbers', () => {
  it('is for 5 or 6 heroes, about 3 hours, and its acts run 40, 40, 25 and 55 minutes, then 5 for the ending', () => {
    expect(lostLantern).toMatchObject({ players: '5 or 6', length: 'About 3 hours' });
    expect(lostLantern.blurb).toMatch(/5 or 6 new heroes.*About 3 hours/);
    expect(CAMPAIGNS.find(c => c.id === 'lost-lantern')!.blurb).toMatch(/5 or 6 new heroes.*about 3 hours/);
    expect(acts.map(a => a.minutes)).toEqual([40, 40, 25, 55, 5]);
    expect(acts.reduce((t, a) => t + a.minutes, 0)).toBe(165);
  });

  it('sizes the fights for 5 and 6 heroes: 8 goblins (6 for 5) and Chief Grizzlenose; 3 or 4 wolves and Old Silvereye', () => {
    expect(sized('Goblins in the square', 5)).toEqual({ goblin: 6, boss: 1 });
    expect(sized('Goblins in the square', 6)).toEqual({ goblin: 8, boss: 1 });
    expect(sized('The silver-eyed wolves', 5)).toEqual({ wolf: 3, leader: 1 });
    expect(sized('The silver-eyed wolves', 6)).toEqual({ wolf: 4, leader: 1 });
    // A smaller table, which the app still allows, meets one wolf fewer a hero, never under 2; a bigger one no more than 4
    expect([1, 2, 3, 4, 7].map(n => sized('The silver-eyed wolves', n).wolf)).toEqual([2, 2, 2, 2, 4]);
    expect(sized('Goblins in the square', 3)).toEqual({ goblin: 3, boss: 1 });
  });

  it('gives the pack a leader: Old Silvereye, a dire wolf with 37 hit points that acts with the pack and uses its pictures', () => {
    const l = monsters.leader;
    expect(l).toMatchObject({ name: 'Old Silvereye', hp: 37, ac: 14, looks: 'wolf' });
    expect(l.attacks!.map(a => a.name)).toEqual(['Bite']);
    expect(l.block).toMatch(/<b>Hit Points<\/b> 37/);
    expect(l.block).toMatch(/Armour Class<\/b> 14/);
    expect(hpFor(l, 5)).toBe(37);
  });

  it('makes the Whisper 85 hit points for 5 heroes and 100 for 6, 15 fewer a hero below 5, with Cold Touch at 1d8+3', () => {
    const w = monsters.whisper;
    expect(hpFor(w, 5)).toBe(85);
    expect(hpFor(w, 6)).toBe(100);
    expect([4, 3, 2, 1, 7, 12].map(n => hpFor(w, n))).toEqual([70, 55, 55, 55, 100, 100]);
    const touch = w.attacks!.find(a => a.name === 'Cold Touch')!;
    expect(touch).toMatchObject({ hit: 5, dice: '1d8+3', type: 'cold' });
    // The stat blocks say the same, in the fight and in the guide
    const guideBlock = acts[3].steps.find(s => s.details)!.details!.html.split('<div class="sb">')[1];   // the Whisper's, before Morwen's two
    for (const b of [w.block, guideBlock]) {
      expect(b).toMatch(/85 for 5 players, 100 for 6 \(15 fewer for each hero under 5, down to 55\)/);
      expect(b).toMatch(/Hit: 7 \(1d8\+3\) cold/);
      expect(b).not.toMatch(/1d8\+2|\b35\b|\b65\b/);
    }
    // A monster without a scale keeps its own hit points; a scale with a gap gives the nearest size's (the smaller on a tie)
    expect(hpFor(monsters.goblin, 6)).toBe(7);
    const gappy = { hp: 50, scale: { 3: 30, 5: 60, 8: 90 } };
    expect([1, 3, 4, 5, 6, 7, 9].map(n => hpFor(gappy, n))).toEqual([30, 30, 30, 60, 60, 90, 90]);
  });

  it('gives the goblins a round limit: they surrender after 3 rounds even with none of them down', () => {
    expect(preset('Goblins in the square').surrender).toMatchObject({ at: 0.55, rounds: 3 });
    const gob = (id: string): Combatant => ({ id, name: 'Goblin ' + id, kind: 'monster', init: 9, hp: 7, max: 7, ac: 15 });
    let s: GameState = applyIntent(freshState('x', 'R'), 'p1', { t: 'claim', hero: 'Maren Holt', cls: 'Fighter', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 11 }, 0);
    s = applyDm(s, { t: 'enc-add', name: 'Goblins in the square', giveUp: preset('Goblins in the square').surrender, list: [...['g1', 'g2', 'g3', 'g4'].map(gob), { id: 'h-p1', name: 'Maren Holt', kind: 'hero', init: 20, hp: 28, max: 28, ac: 18, ref: 'p1' }] });
    s = applyDm(s, { t: 'enc-start' });
    expect(s.encounter.giveUp).toMatchObject({ rounds: 3 });
    expect('giveUp' in publicView(s).encounter).toBe(false);             // the rule stays on the DM's device
    // Five fighters a round: three full rounds pass with nobody down, and they fight on through all three
    for (let k = 0; k < 14; k++) { s = applyDm(s, { t: 'enc-next', dir: 1 }); expect(surrender(s).undo, `turn ${k}`).toBeNull(); }
    expect(s.encounter.round).toBe(3);
    s = applyDm(s, { t: 'enc-next', dir: 1 });                           // round 4 begins: they've had enough
    expect(s.encounter.round).toBe(4);
    const r = surrender(s);
    expect(r.state.encounter).toMatchObject({ on: false, list: [] });
    expect(r.state.yielded).toMatchObject({ title: 'The goblins surrender!' });
    // Undo has them fight on, into round 4 and beyond, without giving up again
    const back = undoDm(r.state, r.undo!);
    expect(back.encounter).toMatchObject({ on: true, round: 4 });
    expect(surrender(applyDm(back, { t: 'enc-next', dir: 1 })).undo).toBeNull();
    // Three of four down still ends it sooner, in round 1
    let early = applyDm(applyDm(s, { t: 'enc-end' }), { t: 'enc-add', name: 'Goblins in the square', giveUp: preset('Goblins in the square').surrender, list: ['a', 'b', 'c', 'd'].map(gob) });
    early = applyDm(early, { t: 'enc-start' });
    early = applyDm(applyDm(applyDm(early, { t: 'enc-hp', id: 'a', hp: 0 }), { t: 'enc-hp', id: 'b', hp: 0 }), { t: 'enc-hp', id: 'c', hp: 0 });
    expect(surrender(early).state.yielded).toBeTruthy();
  });

  it('counts the goblins\' rounds from their own fight, even if an emptied fight had reached round 5', () => {
    const rule = preset('Goblins in the square').surrender;
    const gob = (id: string): Combatant => ({ id, name: 'Goblin ' + id, kind: 'monster', init: 9, hp: 7, max: 7, ac: 15 });
    let s = applyDm(freshState('x', 'R'), { t: 'enc-add', name: 'The silver-eyed wolves', list: [{ id: 'w', name: 'Wolf', kind: 'monster', init: 3, hp: 11, max: 11, ac: 13 }] });
    s = applyDm(s, { t: 'enc-start' });
    for (let k = 0; k < 4; k++) s = applyDm(s, { t: 'enc-next', dir: 1 });
    expect(s.encounter).toMatchObject({ on: true, round: 5 });
    s = applyDm(s, { t: 'enc-remove', id: 'w' });                         // emptied by hand, never ended
    s = applyDm(s, { t: 'enc-add', name: 'Goblins in the square', giveUp: rule, list: ['a', 'b', 'c', 'd'].map(gob) });
    expect(s.encounter).toMatchObject({ on: false, round: 1, turn: 0, giveUp: { rounds: 3 } });
    expect(surrender(s).undo).toBeNull();                                // not before anyone has rolled initiative
    s = applyDm(s, { t: 'enc-start' });
    expect(s.encounter.round).toBe(1);
    expect(surrender(s).undo).toBeNull();
  });

  it('needs two goblins standing for the round limit: a lone one fights on, as it does under the share rule', () => {
    const gob = (id: string, hp = 7): Combatant => ({ id, name: 'Goblin ' + id, kind: 'monster', init: 9, hp, max: 7, ac: 15 });
    // Past round 3 with one goblin standing (a rule that only gives up once all are down, so the share never fires)
    let s = applyDm(freshState('x', 'R'), { t: 'enc-add', name: 'Goblins in the square', giveUp: { at: 1, rounds: 3, title: 'T', text: 'X' }, list: [gob('a'), gob('b', 0)] });
    s = applyDm(s, { t: 'enc-start' });
    for (let k = 0; k < 3; k++) s = applyDm(s, { t: 'enc-next', dir: 1 });
    expect(s.encounter.round).toBe(4);
    expect(surrender(s).undo).toBeNull();                                // one left standing: nobody to give up with
    s = applyDm(s, { t: 'enc-hp', id: 'b', hp: 7 });                     // a second one back on its feet
    expect(surrender(s).state.yielded).toMatchObject({ title: 'T' });
  });

  it('lets the DM drop the armour to AC 15 once the rusty joints are spotted, put it back, or undo it; players never see it', () => {
    const a = monsters.armour;
    expect(a.ac).toBe(18);
    expect(a.flaw).toEqual({ label: 'Rusty joints spotted', ac: 15 });
    expect(a.block).toMatch(/18 \(15 once the party spots the rusty joints\)/);
    let s = applyDm(freshState('x', 'R'), { t: 'enc-add', name: 'Animated armour at the door', list: [{ id: 'aa', name: 'Animated armour', kind: 'monster', init: 5, hp: 33, max: 33, ac: 18, ref: 'mon:armour' }] });
    const on = applyDmUndoable(s, { t: 'enc-ac', id: 'aa', ac: a.flaw!.ac });
    expect(on.state.encounter.list[0].ac).toBe(15);
    expect(on.undo!.label).toBe('Animated armour\'s Armour Class is now 15');
    expect(JSON.stringify(publicView(on.state).encounter)).not.toMatch(/"ac"|\b15\b|\b18\b/);   // the table sees the effect, not the number
    expect(undoDm(on.state, on.undo!).encounter.list[0].ac).toBe(18);                         // Undo puts it back
    s = applyDm(on.state, { t: 'enc-ac', id: 'aa', ac: a.ac });                                // and so does the switch
    expect(s.encounter.list[0].ac).toBe(18);
    expect(applyDm(s, { t: 'enc-ac', id: 'aa', ac: 18 })).toBe(s);                             // nothing to change
    // A hero's AC comes from their sheet, not from this
    const h = applyDm(s, { t: 'enc-add', list: [{ id: 'h', name: 'Maren Holt', kind: 'hero', init: 1, hp: 28, max: 28, ac: 18 }] });
    expect(applyDm(h, { t: 'enc-ac', id: 'h', ac: 5 })).toBe(h);
    // A hit judged against it: 16 misses at AC 18, hits at AC 15
    const swing = (st: GameState) => applyIntent(st, 'p1', { t: 'attack', rid: 'r1', target: 'aa', name: 'Longsword', total: 16, nat: 11, how: '11 + 5', dmg: 7, crit: 14, type: 'slashing' }, 1);
    const hero = (st: GameState) => applyIntent(st, 'p1', { t: 'claim', hero: 'Maren Holt', cls: 'Fighter', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 11 }, 0);
    const fight = (st: GameState) => applyDm(applyDm(hero(st), { t: 'enc-add', list: [{ id: 'h-p1', name: 'Maren Holt', kind: 'hero', init: 20, hp: 28, max: 28, ac: 18, ref: 'p1' }] }), { t: 'enc-start' });
    expect(swing(fight(s)).rolls[0]?.ok).toBe(false);
    expect(swing(fight(on.state)).rolls[0]?.ok).toBe(true);
  });
});
