import { describe, it, expect } from 'vitest';
import { freshState, applyIntent, applyDm, applyDmUndoable, canUndo, undoDm, publicView, restore, healthWord, type GameState } from '../../src/sync/state';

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

  it('a late arrival does not take the turn, and hiding a monster takes its picture off the TV', () => {
    let s = freshState('x', 'R');
    s = applyDm(s, { t: 'enc-add', list: [
      { id: 'a', name: 'A', kind: 'monster', init: 15, hp: 5, max: 5, ac: 10 },
      { id: 'b', name: 'B', kind: 'monster', init: 5, hp: 5, max: 5, ac: 10 }
    ] });
    s = applyDm(s, { t: 'enc-start' });
    s = applyDm(s, { t: 'enc-next' });
    expect(s.encounter.list[s.encounter.turn].id).toBe('b');
    s = applyDm(s, { t: 'enc-add', list: [{ id: 'z', name: 'Lurker', kind: 'monster', init: 10, hp: 9, max: 9, ac: 12 }] });
    expect(s.encounter.list.map(x => x.id)).toEqual(['a', 'z', 'b']);
    expect(s.encounter.list[s.encounter.turn].id).toBe('b');
    s = applyDm(s, { t: 'spotlight', s: { kind: 'monster', id: 'z', name: 'Lurker' } });
    s = applyDm(s, { t: 'narrate', title: 'T', text: 'kept' });
    s = applyDm(s, { t: 'enc-hide', id: 'b', hidden: true });
    expect(s.spotlight?.name).toBe('Lurker');
    s = applyDm(s, { t: 'enc-hide', id: 'z', hidden: true });
    expect(s.spotlight).toBeNull();
    expect(JSON.stringify(publicView(s))).not.toContain('Lurker');
  });

  describe('undo', () => {
    const fight = () => {
      let s = claim(claim(freshState('x', 'R'), 'a', 'Maren Holt', 'Sam'), 'b', 'Moss', 'Alex');
      s = applyDm(s, { t: 'enc-add', list: [
        { id: 'w', name: 'Wolf', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13 },
        { id: 'h-a', name: 'Maren Holt', kind: 'hero', init: 20, hp: s.members.a.hp, max: s.members.a.max, ac: 18, ref: 'a' }
      ] });
      return applyDm(s, { t: 'enc-start' });
    };

    it('puts back a monster\'s hit points, the turn, and an act move', () => {
      let s = fight();
      let r = applyDmUndoable(s, { t: 'enc-hp', id: 'w', delta: -7 });
      expect(r.undo?.label).toBe('Wolf took 7');
      expect(r.undo?.quiet).toBe(true);
      expect(undoDm(r.state, r.undo!).encounter.list.find(x => x.id === 'w')!.hp).toBe(11);

      r = applyDmUndoable(s, { t: 'enc-next' });
      expect(r.undo?.label).toBe('Next turn: Wolf');
      expect(undoDm(r.state, r.undo!).encounter.turn).toBe(s.encounter.turn);

      s = applyDm(s, { t: 'narrate', title: 'T', text: 'kept' });
      r = applyDmUndoable(s, { t: 'act', act: 3 });
      expect(r.state.narration).toBeNull();
      expect(r.undo?.quiet).toBeFalsy();
      const back = undoDm(r.state, r.undo!);
      expect(back.act).toBe(1);
      expect(back.narration?.text).toBe('kept');
      expect(back.rev).toBeGreaterThan(r.state.rev);                 // every screen gets the change
    });

    it('puts back a hero\'s hit points on the sheet and in the fight', () => {
      const s = fight(), full = s.members.a.hp;
      const r = applyDmUndoable(s, { t: 'member-hp', id: 'a', delta: -5 });
      expect(r.state.members.a.hp).toBe(full - 5);
      const back = undoDm(r.state, r.undo!);
      expect(back.members.a.hp).toBe(full);
      expect(back.members.a.hpRev).toBeGreaterThan(r.state.members.a.hpRev);   // the player's phone follows
      expect(back.encounter.list.find(x => x.ref === 'a')!.hp).toBe(full);
    });

    it('keeps what players did since, and refuses when they touched the same thing', () => {
      const s = fight();
      // A roll since the act move is kept.
      const r = applyDmUndoable(s, { t: 'act', act: 2 });
      const rolled = applyIntent(r.state, 'b', { t: 'roll', roll: { hero: 'Moss', label: 'Stealth', how: 'd20', total: 14, die: 20, flair: '' } }, 1);
      expect(canUndo(rolled, r.undo!)).toBe(true);
      const back = undoDm(rolled, r.undo!);
      expect(back.act).toBe(1);
      expect(back.rolls).toHaveLength(1);
      // The hero attacked after "Next turn" was undone-able: the fight has moved on, so undo does nothing.
      const n = applyDmUndoable(applyDm(s, { t: 'enc-next' }), { t: 'enc-next' });        // back to Maren's turn
      expect(n.state.encounter.list[n.state.encounter.turn].name).toBe('Maren Holt');
      const hit = applyIntent(n.state, 'a', { t: 'attack', rid: 'r1', name: 'Longsword', target: 'w', total: 19, nat: 14, how: 'd20', dmg: 6, crit: 12, type: 'slashing' }, 2);
      expect(hit.pending).toHaveLength(1);
      expect(canUndo(hit, n.undo!)).toBe(false);
      expect(undoDm(hit, n.undo!)).toBe(hit);
    });

    it('does not offer to undo things that are one tap to put right', () => {
      const s = fight();
      expect(applyDmUndoable(s, { t: 'spotlight', s: { kind: 'tower', id: 'tower' } }).undo).toBeNull();
      expect(applyDmUndoable(s, { t: 'narrate', title: '', text: 'x' }).undo).toBeNull();
      expect(applyDmUndoable(s, { t: 'act', act: 1 }).undo).toBeNull();          // nothing changed
    });
  });

  it('removing a player on their own turn passes the turn on instead of leaving it past the end', () => {
    let s = claim(claim(freshState('x', 'R'), 'a', 'Maren Holt', 'Sam'), 'b', 'Moss', 'Alex');
    s = applyDm(s, { t: 'enc-add', list: [
      { id: 'w', name: 'Wolf', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13 },
      { id: 'h-a', name: 'Maren Holt', kind: 'hero', init: 20, hp: 28, max: 28, ac: 18, ref: 'a' },
      { id: 'h-b', name: 'Moss', kind: 'hero', init: 3, hp: 24, max: 24, ac: 15, ref: 'b' }
    ] });
    s = applyDm(s, { t: 'enc-start' });
    s = applyDm(s, { t: 'enc-next' }); s = applyDm(s, { t: 'enc-next' });
    expect(s.encounter.list[s.encounter.turn].name).toBe('Moss');          // last in the order
    s = applyDm(s, { t: 'kick', id: 'b' });
    expect(s.encounter.list[s.encounter.turn]?.name).toBe('Maren Holt');   // wraps to the top, not off the end
    // A monster added now doesn't get the turn.
    s = applyDm(s, { t: 'enc-add', list: [{ id: 'z', name: 'Lurker', kind: 'monster', init: 1, hp: 9, max: 9, ac: 12 }] });
    expect(s.encounter.list[s.encounter.turn].name).toBe('Maren Holt');
    // Removing someone earlier in the order keeps the turn where it was.
    s = applyDm(s, { t: 'enc-next' });
    expect(s.encounter.list[s.encounter.turn].name).toBe('Wolf');
    s = applyDm(s, { t: 'kick', id: 'a' });
    expect(s.encounter.list[s.encounter.turn].name).toBe('Wolf');
  });

  it('starts in the lobby and leaves it when the DM begins, shows or starts something', () => {
    let s = claim(freshState('x', 'R'), 'a', 'Maren Holt', 'Sam');
    expect(s.begun).toBe(false);
    expect(publicView(s).begun).toBe(false);
    // Players choosing heroes and rolling dice doesn't end the lobby; nor does hiding things.
    s = applyIntent(s, 'a', { t: 'roll', roll: { hero: 'Maren Holt', label: '', how: 'd20', total: 9, die: 20, flair: '' } }, 1);
    s = applyDm(s, { t: 'spotlight', s: null });
    s = applyDm(s, { t: 'reveal', key: 'face:pip', on: true });
    expect(s.begun).toBe(false);
    expect(applyDm(s, { t: 'begin', on: true }).begun).toBe(true);
    expect(applyDm(s, { t: 'narrate', title: '', text: 'Lanterns of every colour' }).begun).toBe(true);
    expect(applyDm(s, { t: 'act', act: 2 }).begun).toBe(true);
    expect(applyDm(s, { t: 'spotlight', s: { kind: 'tower', id: 'tower' } }).begun).toBe(true);
    expect(applyDm(s, { t: 'request', label: 'Stealth', key: 'skill:Stealth', dc: 12, showDC: false, to: 'all' }).begun).toBe(true);
    // The DM can go back to the lobby, and switch the TV's sound on.
    const back = applyDm(applyDm(s, { t: 'begin', on: true }), { t: 'begin', on: false });
    expect(back.begun).toBe(false);
    expect(publicView(applyDm(s, { t: 'tv-sound', on: true })).tvSound).toBe(true);
    // A game saved before the lobby existed has begun if anything had happened in it.
    const old = JSON.parse(JSON.stringify(applyDm(s, { t: 'act', act: 3 }))); delete old.begun; delete old.tvSound;
    const r = restore(old, 'x', 'R');
    expect(r.begun).toBe(true);
    expect(r.tvSound).toBe(false);
    const fresh = JSON.parse(JSON.stringify(freshState('x', 'R'))); delete fresh.begun;
    expect(restore(fresh, 'x', 'R').begun).toBe(false);
  });

  it('keeps a tally for the keepsake: rolls, natural 20s and 1s, the best roll, fights', () => {
    let s = claim(claim(freshState('x', 'R'), 'a', 'Maren Holt', 'Sam'), 'b', 'Moss', 'Alex');
    const roll = (id: string, hero: string, how: string, total: number, label = 'Stealth') => { s = applyIntent(s, id, { t: 'roll', roll: { hero, label, how, total, die: 20, flair: '' } }, 1); };
    roll('a', 'Maren Holt', 'd20 rolled 20, plus 2', 22);
    roll('b', 'Moss', 'd20 rolled 1, plus 4', 5);
    roll('b', 'Moss', 'd20 rolled 12, plus 4', 16, 'Perception');
    roll('a', 'Maren Holt', '2d20 kept 20, plus 5', 25, 'Longsword to hit');
    // The DM's own rolls don't count, secret or not, and a damage die isn't a "best roll".
    s = applyDm(s, { t: 'dm-roll', roll: { who: 'DM', hero: 'DM', label: '', how: 'd20 rolled 20', total: 20, die: 20, flair: '', secret: true } });
    s = applyDm(s, { t: 'dm-roll', roll: { who: 'DM', hero: 'DM', label: '', how: 'd20 rolled 20', total: 20, die: 20, flair: '' } });
    s = applyIntent(s, 'a', { t: 'roll', roll: { hero: 'Maren Holt', label: 'd8', how: 'd8 rolled 8', total: 8, die: 8, flair: '' } }, 1);
    s = applyDm(s, { t: 'enc-add', list: [{ id: 'w', name: 'Wolf', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13 }] });
    s = applyDm(s, { t: 'enc-start' });
    expect(s.recap.rolls).toBe(5);
    expect(s.recap.nat20).toBe(2);
    expect(s.recap.nat1).toBe(1);
    expect(s.recap.fights).toBe(1);
    expect(s.recap.top).toEqual({ hero: 'Maren Holt', label: 'Longsword to hit', total: 25 });
    expect(s.recap.moments.map(m => `${m.hero}:${m.nat}`)).toEqual(['Maren Holt:20', 'Moss:1', 'Maren Holt:20']);
    expect(publicView(s).recap.nat20).toBe(2);
    // An older save without a tally gets an empty one.
    const old = JSON.parse(JSON.stringify(s)); delete old.recap;
    expect(restore(old, 'x', 'R').recap.rolls).toBe(0);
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
  /** A running fight where it's the given hero's turn (they roll highest initiative). */
  const setup = (hero = 'Maren Holt', ac = 18) => {
    let s = freshState('x', 'R');
    s = applyIntent(s, 'p1', { t: 'claim', hero, cls: 'Fighter', hp: 28, max: 28, temp: 3, ac, cond: '', pp: 11 }, 0);
    s = applyIntent(s, 'p2', { t: 'claim', hero: 'Moss', cls: 'Druid', hp: 20, max: 24, temp: 0, ac: 12, cond: '', pp: 15 }, 0);
    s = applyDm(s, { t: 'enc-add', list: [
      { id: 'w1', name: 'Wolf 1', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13, ref: 'mon:wolf' },
      { id: 'w2', name: 'Wolf 2', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13, ref: 'mon:wolf', hidden: true },
      { id: 'w3', name: 'Wolf 3', kind: 'monster', init: 11, hp: 11, max: 11, ac: 13, ref: 'mon:wolf' },
      { id: 'h-p1', name: hero, kind: 'hero', init: 20, hp: 28, max: 28, ac, ref: 'p1' },
      { id: 'h-p2', name: 'Moss', kind: 'hero', init: 2, hp: 20, max: 24, ac: 12, ref: 'p2' }
    ] });
    return applyDm(s, { t: 'enc-start' });
  };
  const atk = (o: Record<string, unknown> = {}) =>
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
    expect(applyIntent(s0, 'p1', atk({ name: 'Fire Bolt' }), 1)).toBe(s0);                          // only their own hero's attacks
    expect('pending' in publicView(s)).toBe(false);
  });

  it('only lets a player attack on their own turn, once per action', () => {
    const s0 = setup();
    expect(applyIntent(s0, 'p2', { ...atk(), name: 'Moonbeam' }, 1)).toBe(s0);                       // not Moss's turn
    const s1 = applyIntent(s0, 'p1', atk(), 1);
    expect(applyIntent(s1, 'p1', atk({ rid: 'r2' }), 2)).toBe(s1);                                   // the action is used
    expect(publicView(s1).encounter.spent).toMatchObject({ actions: 1, bonus: 0 });
    const s2 = applyIntent(applyDm(s1, { t: 'enc-extra' }), 'p1', atk({ rid: 'r2' }), 2);           // Action Surge from the DM
    expect(s2.rolls[0].id).toBe('r2');
    const next = applyDm(s1, { t: 'enc-next' });                                                    // a new turn resets nothing for Maren…
    expect(applyIntent(next, 'p1', atk({ rid: 'r3' }), 3)).toBe(next);                               // …because it isn't her turn
  });

  it('gives Scorching Ray three rays from one action, and area spells one roll for everyone caught', () => {
    let s = setup('Ember', 9);
    for (const rid of ['a', 'b', 'c']) s = applyIntent(s, 'p1', { ...atk({ rid, name: 'Scorching Ray', total: 20 }) }, 1);
    expect(s.rolls.filter(r => r.kind === 'attack')).toHaveLength(3);
    expect(applyIntent(s, 'p1', atk({ rid: 'd', name: 'Scorching Ray' }), 1)).toBe(s);
    let b = applyIntent(setup('Ember', 9), 'p1', { ...atk({ name: 'Burning Hands', dmg: 10, targets: ['w1', 'w2', 'w3'] }), save: { ab: 1, dc: 13, half: true } }, 1);
    expect(b.pending.map(p => p.target)).toEqual(['w1', 'w3']);                                      // the hidden wolf isn't caught
    expect(b.pending.every(p => p.amount === 10 && p.save?.dc === 13)).toBe(true);
    const saved = applyDm(b, { t: 'pending-save', id: b.pending[0].id, total: 15, how: 'd20 rolled 13, plus 2' });
    expect(saved.rolls[0]).toMatchObject({ kind: 'save', ok: true, label: 'Dexterity save vs Burning Hands', who: 'Wolf 1' });
    expect(saved.pending[0]).toMatchObject({ amount: 5 });
    expect(applyDm(b, { t: 'pending-apply', id: b.pending[0].id })).toBe(b);                        // can't apply before the save
  });

  it('queues healing for the DM; Second Wind only on yourself; Lay on Hands up to its pool', () => {
    const s0 = setup();
    expect(applyIntent(s0, 'p1', { t: 'heal', rid: 'h', name: 'Second Wind', target: 'h-p2', amount: 8, how: '' }, 1)).toBe(s0);
    let s = applyIntent(s0, 'p1', { t: 'heal', rid: 'h', name: 'Second Wind', target: 'h-p1', amount: 8, how: '1d10+3: rolled 5, plus 3' }, 1);
    expect(s.rolls[0]).toMatchObject({ kind: 'heal', total: 8 });
    expect(s.pending[0]).toMatchObject({ heal: true, amount: 8 });
    s = applyDm(applyDm(s0, { t: 'member-hp', id: 'p1', delta: -13 }), { t: 'enc-next', dir: 1 });   // Maren hurt; move on
    s = applyIntent(applyDm(s, { t: 'enc-next', dir: -1 }), 'p1', { t: 'heal', rid: 'h2', name: 'Second Wind', target: 'h-p1', amount: 8, how: '' }, 2);
    s = applyDm(s, { t: 'pending-apply', id: s.pending[0].id });
    expect(s.members.p1.hp).toBe(26);                                                               // 28 − (13 − 3 temp) + 8
    const pal = applyIntent(setup('Seraphine Vale'), 'p1', { t: 'heal', rid: 'l', name: 'Lay on Hands', target: 'h-p2', amount: 40, how: '' }, 1);
    expect(pal.pending[0].amount).toBe(15);
  });

  it('applies or skips queued damage; a hero\'s temporary HP goes first and the sheet hears about it', () => {
    let s = applyDm(setup(), { t: 'attack', attacker: 'w1', target: 'h-p1', name: 'Bite', total: 20, nat: 15, how: 'd20 rolled 15, plus 4', dmg: 5, crit: 9, type: 'piercing' });
    expect(s.rolls[0]).toMatchObject({ who: 'Wolf 1', ok: true });
    const rev = s.members.p1.hpRev;
    s = applyDm(s, { t: 'pending-apply', id: s.pending[0].id });
    expect(s.members.p1).toMatchObject({ hp: 26, temp: 0 });
    expect(s.members.p1.hpRev).toBe(rev + 1);
    expect(s.encounter.list.find(c => c.id === 'h-p1')!.hp).toBe(26);
    s = applyIntent(s, 'p1', atk(), 2);
    s = applyDm(s, { t: 'pending-apply', id: s.pending[0].id, amount: 4 });                        // the DM changed the number
    expect(s.encounter.list.find(c => c.id === 'w1')!.hp).toBe(7);
    s = applyDm(s, { t: 'enc-extra' });
    s = applyIntent(s, 'p1', atk({ rid: 'r9' }), 3);
    s = applyDm(s, { t: 'pending-skip', id: s.pending[0].id });
    expect(s.encounter.list.find(c => c.id === 'w1')!.hp).toBe(7);
    expect(s.pending).toHaveLength(0);
  });

  it('turns each answer to a save-against-damage request into queued damage, once per player', () => {
    let s = applyDm(setup(), { t: 'request', label: 'Wave of Forgetting', key: 'save:4', dc: 13, showDC: true, to: ['p1'], effect: { dmg: 9, half: true, type: 'psychic', source: 'Wave of Forgetting from The Pale Whisper' } });
    expect((publicView(s).request as Record<string, unknown>).effect).toBeUndefined();
    const ans = (total: number) => ({ t: 'roll' as const, roll: { hero: 'Maren Holt', label: 'Wisdom save', how: '', total, die: 20, flair: '', reqId: s.request!.id } });
    s = applyIntent(s, 'p1', ans(10), 1);
    expect(s.pending).toHaveLength(1);
    expect(s.pending[0]).toMatchObject({ target: 'h-p1', amount: 9 });
    const again = applyIntent(s, 'p1', ans(20), 2);
    expect(again.pending).toHaveLength(1);                                                          // a second answer doesn't count…
    expect(again.rolls[0].reqId).toBeUndefined();                                                   // …it's kept as an ordinary roll
  });

  it('fills the fight\'s initiative from an initiative request, keeping the turn on whoever acts', () => {
    let s = setup();
    const acting = s.encounter.list[s.encounter.turn].id;
    s = applyDm(s, { t: 'request', label: 'Initiative', key: 'init', dc: 0, showDC: false, to: ['p2'], fightInit: true });
    s = applyIntent(s, 'p2', { t: 'roll', roll: { hero: 'Moss', label: 'Initiative', how: '', total: 18, die: 20, flair: '', reqId: s.request!.id } }, 1);
    expect(s.encounter.list.find(c => c.id === 'h-p2')!.init).toBe(18);
    expect(s.encounter.list[s.encounter.turn].id).toBe(acting);
  });

  it('keeps read-aloud text when the TV follows the fight\'s turns', () => {
    let s = applyDm(setup(), { t: 'narrate', title: '', text: 'The wolves circle.' });
    s = applyDm(s, { t: 'spotlight', s: { kind: 'hero', id: 'Maren Holt' } });
    expect(s.narration?.text).toBe('The wolves circle.');
    expect(applyDm(s, { t: 'spotlight', s: { kind: 'face', id: 'pip' } }).narration).toBeNull();
  });
});
