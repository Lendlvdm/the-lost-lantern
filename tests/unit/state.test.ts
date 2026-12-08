import { describe, it, expect } from 'vitest';
import { freshState, applyIntent, applyDm, publicView, restore, healthWord, type GameState } from '../../src/sync/state';

const claim = (s: GameState, id: string, hero: string, name = 'P') =>
  applyIntent(s, id, { t: 'claim', hero, name, cls: 'Fighter', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 13 });

describe('game state', () => {
  it('lets a player claim a free hero but not one someone else has', () => {
    let s = freshState('lost-lantern', 'ABC123');
    s = claim(s, 'a', 'Maren Holt', 'Sam');
    expect(s.members.a.hero).toBe('Maren Holt');
    expect(s.members.a.name).toBe('Sam');
    const before = s;
    s = claim(s, 'b', 'Maren Holt');
    expect(s).toBe(before);
    expect(s.members.b).toBeUndefined();
  });

  it('switching hero replaces the old claim; release frees it', () => {
    let s = claim(freshState('x', 'R'), 'a', 'Maren Holt');
    s = claim(s, 'a', 'Moss');
    expect(Object.values(s.members).map(m => m.hero)).toEqual(['Moss']);
    s = applyIntent(s, 'a', { t: 'release' });
    expect(s.members.a).toBeUndefined();
  });

  it('DM damage uses temp HP first and is not overwritten by a stale player update', () => {
    let s = claim(freshState('x', 'R'), 'a', 'Maren Holt');
    s = applyIntent(s, 'a', { t: 'me', hp: 28, max: 28, temp: 3, ac: 18, cond: '', pp: 13, rev: 0 });
    s = applyDm(s, { t: 'member-hp', id: 'a', delta: -5 });
    expect(s.members.a.temp).toBe(0);
    expect(s.members.a.hp).toBe(26);
    expect(s.members.a.hpRev).toBe(1);
    // the phone sends an update made before it saw the DM's change
    s = applyIntent(s, 'a', { t: 'me', hp: 28, max: 28, temp: 3, ac: 18, cond: 'blessed', pp: 13, rev: 0 });
    expect(s.members.a.hp).toBe(26);
    expect(s.members.a.cond).toBe('blessed');
    // once it has seen rev 1, its HP counts again
    s = applyIntent(s, 'a', { t: 'me', hp: 20, max: 28, temp: 0, ac: 18, cond: '', pp: 13, rev: 1 });
    expect(s.members.a.hp).toBe(20);
  });

  it('marks request answers as success or failure against the DC', () => {
    let s = claim(freshState('x', 'R'), 'a', 'Maren Holt');
    s = applyDm(s, { t: 'request', label: 'Climb', key: 'skill:Athletics', dc: 13, showDC: false, to: 'all' });
    s = applyIntent(s, 'a', { t: 'roll', roll: { label: 'Climb', how: 'd20 rolled 9, plus 5', total: 14, die: 20, flair: '', hero: '', reqId: s.request!.id } });
    expect(s.rolls[0].ok).toBe(true);
    expect(s.rolls[0].hero).toBe('Maren Holt');
    expect(publicView(s).request!.dc).toBeNull();
  });

  it('hides monster HP, hidden monsters and secret rolls from the table', () => {
    let s = freshState('x', 'R');
    s = applyDm(s, { t: 'enc-add', list: [
      { id: 'w', name: 'Wolf', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13 },
      { id: 'z', name: 'Lurker', kind: 'monster', init: 5, hp: 9, max: 9, ac: 12, hidden: true }
    ] });
    s = applyDm(s, { t: 'enc-hp', id: 'w', delta: -7 });
    s = applyDm(s, { t: 'dm-roll', roll: { who: 'DM', hero: 'DM', label: '', how: 'd20', total: 3, die: 20, flair: '', secret: true } });
    const p = publicView(s);
    expect(p.encounter.list).toHaveLength(1);
    expect(p.encounter.list[0]).not.toHaveProperty('hp');
    expect(p.encounter.list[0].status).toBe('Bloodied');
    expect(p.rolls).toHaveLength(0);
    expect(JSON.stringify(p)).not.toContain('Lurker');
  });

  it('keeps initiative order and the current turn through changes', () => {
    let s = freshState('x', 'R');
    s = applyDm(s, { t: 'enc-add', list: [
      { id: 'a', name: 'A', kind: 'monster', init: 5, hp: 5, max: 5, ac: 10 },
      { id: 'b', name: 'B', kind: 'monster', init: 15, hp: 5, max: 5, ac: 10 },
      { id: 'c', name: 'C', kind: 'monster', init: 10, hp: 5, max: 5, ac: 10 }
    ] });
    expect(s.encounter.list.map(x => x.id)).toEqual(['b', 'c', 'a']);
    s = applyDm(s, { t: 'enc-start' });
    s = applyDm(s, { t: 'enc-next' });
    expect(s.encounter.list[s.encounter.turn].id).toBe('c');
    s = applyDm(s, { t: 'enc-init', id: 'a', init: 20 });
    expect(s.encounter.list[s.encounter.turn].id).toBe('c');
    s = applyDm(s, { t: 'enc-next' }); s = applyDm(s, { t: 'enc-next' });
    expect(s.encounter.round).toBe(2);
  });

  it('restores a save with everyone offline, and ignores saves from another adventure', () => {
    let s = claim(freshState('lost-lantern', 'R'), 'a', 'Moss');
    const r = restore(JSON.parse(JSON.stringify(s)), 'lost-lantern', 'R');
    expect(r.members.a.online).toBe(false);
    expect(restore(s, 'other', 'R').members).toEqual({});
  });

  it('describes health in words', () => {
    expect([healthWord(10, 10), healthWord(6, 10), healthWord(3, 10), healthWord(1, 10), healthWord(0, 10)])
      .toEqual(['Unhurt', 'Hurt', 'Bloodied', 'Barely standing', 'Down']);
  });
});

describe('what the TV shows', () => {
  it('a new act, a spotlight or an ending clears old read-aloud text', () => {
    let s = applyDm(freshState('x', 'R'), { t: 'narrate', title: '', text: 'Once upon a time' });
    expect(applyDm(s, { t: 'act', act: 2 }).narration).toBeNull();
    expect(applyDm(s, { t: 'act', act: 1 })).toBe(s); // same act: nothing changes
    expect(applyDm(s, { t: 'spotlight', s: { kind: 'face', id: 'pip' } }).narration).toBeNull();
    s = applyDm(s, { t: 'ending', id: 'helped' });
    expect(s.narration).toBeNull();
    expect(s.act).toBe(5);
  });
});

describe('input from phones', () => {
  it('only accepts heroes from this adventure and trims long text', () => {
    const s0 = freshState('x', 'R');
    const bad = applyIntent(s0, 'a', { t: 'claim', hero: '<img src=x>', cls: 'Fighter', hp: 1, max: 1, temp: 0, ac: 1, cond: '', pp: 1 }, 0, ['Moss']);
    expect(bad).toBe(s0);
    let s = applyIntent(s0, 'a', { t: 'claim', hero: 'Moss', name: 'x'.repeat(500), cls: 'Druid', hp: 1e9, max: 24, temp: -5, ac: 99, cond: 'c'.repeat(500), pp: 15 }, 0, ['Moss']);
    expect(s.members.a.name.length).toBeLessThanOrEqual(30);
    expect(s.members.a.cond.length).toBeLessThanOrEqual(80);
    expect(s.members.a.temp).toBe(0);
    expect(s.members.a.ac).toBe(40);
    s = applyIntent(s, 'b', { t: 'release' });
    expect(Object.keys(s.members)).toEqual(['a']);
  });
});
