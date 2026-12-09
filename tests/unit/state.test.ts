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

describe('fight dice', () => {
  const setup = () => {
    let s = freshState('x', 'R');
    s = applyIntent(s, 'p1', { t: 'claim', hero: 'Maren Holt', cls: 'Fighter', hp: 28, max: 28, temp: 3, ac: 18, cond: '', pp: 11 }, 0);
    s = applyDm(s, { t: 'enc-add', list: [
      { id: 'w1', name: 'Wolf 1', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13, ref: 'mon:wolf' },
      { id: 'w2', name: 'Wolf 2', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13, ref: 'mon:wolf', hidden: true },
      { id: 'h-p1', name: 'Maren Holt', kind: 'hero', init: 5, hp: 28, max: 28, ac: 18, ref: 'p1' }
    ] });
    return s;
  };
  const atk = (o: Partial<{ total: number; nat: number; dmg: number; crit: number; target: string }> = {}) =>
    ({ t: 'attack' as const, rid: 'r1', name: 'Longsword', target: 'w1', total: 13, nat: 8, how: 'd20 rolled 8, plus 5', dmg: 7, crit: 12, type: 'slashing', ...o });

  it('judges a hero attack against the monster\'s AC and queues the damage for the DM', () => {
    const s0 = setup();
    let s = applyIntent(s0, 'p1', atk(), 1);
    expect(s.rolls[0]).toMatchObject({ id: 'r1', kind: 'attack', ok: true, label: 'Longsword → Wolf 1' });
    expect(s.pending).toHaveLength(1);
    expect(s.pending[0]).toMatchObject({ target: 'w1', amount: 7 });
    expect(s.encounter.list.find(c => c.id === 'w1')!.hp).toBe(11);          // nothing changes until the DM applies
    expect(applyIntent(s0, 'p1', atk({ total: 12 }), 1).pending).toHaveLength(0);                 // 12 < AC 13
    expect(applyIntent(s0, 'p1', atk({ total: 30, nat: 1 }), 1).rolls[0].ok).toBe(false);          // a natural 1 misses
    s = applyIntent(s0, 'p1', atk({ total: 5, nat: 20 }), 1);                                       // a natural 20 hits, critically
    expect(s.rolls[0].flair).toBe('Critical hit!');
    expect(s.pending[0].amount).toBe(12);
    expect(applyIntent(s0, 'p1', atk({ target: 'w2' }), 1)).toBe(s0);                               // hidden monsters can't be targeted
    expect(applyIntent(s0, 'zz', atk(), 1)).toBe(s0);                                               // only players with a hero
    expect('pending' in publicView(s)).toBe(false);
  });

  it('applies or skips queued damage; a hero\'s temporary HP goes first and the sheet hears about it', () => {
    let s = applyDm(setup(), { t: 'attack', attacker: 'w1', target: 'h-p1', name: 'Bite', total: 20, nat: 15, how: 'd20 rolled 15, plus 4', dmg: 5, crit: 9, type: 'piercing' });
    expect(s.rolls[0]).toMatchObject({ who: 'Wolf 1', ok: true });
    const rev = s.members.p1.hpRev;
    s = applyDm(s, { t: 'pending-apply', id: s.pending[0].id });
    expect(s.members.p1).toMatchObject({ hp: 26, temp: 0 });
    expect(s.members.p1.hpRev).toBe(rev + 1);
    expect(s.encounter.list.find(c => c.id === 'h-p1')!.hp).toBe(26);
    expect(s.pending).toHaveLength(0);
    s = applyIntent(s, 'p1', atk(), 2);
    s = applyDm(s, { t: 'pending-apply', id: s.pending[0].id, amount: 4 });                        // the DM changed the number
    expect(s.encounter.list.find(c => c.id === 'w1')!.hp).toBe(7);
    s = applyIntent(s, 'p1', atk(), 3);
    s = applyDm(s, { t: 'pending-skip', id: s.pending[0].id });
    expect(s.encounter.list.find(c => c.id === 'w1')!.hp).toBe(7);
    expect(s.pending).toHaveLength(0);
  });

  it('has the DM roll a monster\'s save against a hero\'s spell', () => {
    const spell = { ...atk({ dmg: 10 }), name: 'Burning Hands', save: { ab: 1, dc: 13, half: true } };
    let s = applyIntent(setup(), 'p1', spell, 1);
    expect(s.pending[0].save).toMatchObject({ dc: 13, spell: 'Burning Hands' });
    expect(applyDm(s, { t: 'pending-apply', id: s.pending[0].id })).toBe(s);                         // can't apply before the save
    const saved = applyDm(s, { t: 'pending-save', id: s.pending[0].id, total: 15, how: 'd20 rolled 13, plus 2' });
    expect(saved.rolls[0]).toMatchObject({ kind: 'save', ok: true, label: 'Dexterity save vs Burning Hands', who: 'Wolf 1' });
    expect(saved.pending[0]).toMatchObject({ amount: 5 });
    expect(saved.pending[0].save).toBeUndefined();
    expect(applyDm(s, { t: 'pending-save', id: s.pending[0].id, total: 5, how: '' }).pending[0].amount).toBe(10);
    s = applyIntent(setup(), 'p1', { ...spell, save: { ab: 1, dc: 13, half: false } }, 1);
    expect(applyDm(s, { t: 'pending-save', id: s.pending[0].id, total: 15, how: '' }).pending).toHaveLength(0);
  });

  it('turns each answer to a save-against-damage request into queued damage, once per player', () => {
    let s = applyDm(setup(), { t: 'request', label: 'Wave of Forgetting', key: 'save:4', dc: 13, showDC: true, to: ['p1'], effect: { dmg: 9, half: true, type: 'psychic', source: 'Wave of Forgetting from The Pale Whisper' } });
    expect((publicView(s).request as Record<string, unknown>).effect).toBeUndefined();
    const ans = (total: number) => ({ t: 'roll' as const, roll: { hero: 'Maren Holt', label: 'Wisdom save', how: '', total, die: 20, flair: '', reqId: s.request!.id } });
    s = applyIntent(s, 'p1', ans(10), 1);
    expect(s.pending).toHaveLength(1);
    expect(s.pending[0]).toMatchObject({ target: 'h-p1', amount: 9 });
    expect(applyIntent(s, 'p1', ans(20), 2).pending).toHaveLength(1);                                 // a second answer doesn't count
  });

  it('fills the fight\'s initiative from an initiative request, keeping the turn on whoever acts', () => {
    let s = applyDm(setup(), { t: 'enc-start' });
    const acting = s.encounter.list[s.encounter.turn].id;
    s = applyDm(s, { t: 'request', label: 'Initiative', key: 'init', dc: 0, showDC: false, to: ['p1'], fightInit: true });
    s = applyIntent(s, 'p1', { t: 'roll', roll: { hero: 'Maren Holt', label: 'Initiative', how: '', total: 18, die: 20, flair: '', reqId: s.request!.id } }, 1);
    expect(s.encounter.list[0]).toMatchObject({ id: 'h-p1', init: 18 });
    expect(s.encounter.list[s.encounter.turn].id).toBe(acting);
  });
});
