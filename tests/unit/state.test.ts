import { describe, it, expect } from 'vitest';
import { freshState, applyIntent, applyDm, applyDmUndoable, canUndo, undoDm, publicView, restore, healthWord, settle, surrender, giveUpCount, turnWork, outcome, earnedGifts, type GameState, type Roll, type Combatant } from '../../src/sync/state';
import { secrets } from '../../src/campaigns/lost-lantern/dm-content';
import { gifts, talk } from '../../src/campaigns/lost-lantern/guide';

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
    let s = claim(claim(freshState('x', 'R'), 'a', 'Maren Holt'), 'b', 'Moss');
    s = applyDm(s, { t: 'request', label: 'Climb', key: 'skill:Athletics', dc: 13, showDC: false, to: 'all' });
    s = applyIntent(s, 'a', { t: 'roll', roll: { label: 'Climb', how: 'd20 rolled 9, plus 5', total: 14, die: 20, flair: '', hero: '', reqId: s.request!.id } });
    expect(s.rolls[0].ok).toBe(true);
    expect(s.rolls[0].hero).toBe('Maren Holt');
    expect(publicView(s).request!.dc).toBeNull();                       // Moss hasn't rolled: still asking, DC still hidden
  });

  it('closes a roll request once everyone at the table has answered, and keeps what it came to', () => {
    const ask = (group: boolean) => {
      let s = ['a', 'b', 'c', 'd'].reduce((x, id, i) => claim(x, id, ['Maren Holt', 'Moss', 'Ember', 'Brother Odo'][i]), freshState('x', 'R'));
      s = applyIntent(s, 'd', { t: 'bye' });                             // Odo's phone is asleep: nobody waits for him
      s = applyDm(s, { t: 'request', label: 'Sneak', key: 'skill:Stealth', dc: 12, showDC: false, to: 'all', group });
      const id = s.request!.id;
      [15, 12, 4].forEach((total, i) => { s = applyIntent(s, 'abc'[i], { t: 'roll', roll: { label: 'Sneak', how: '', total, die: 20, flair: '', hero: '', reqId: id } }); if (i < 2) expect(s.request).not.toBeNull(); });
      return s;
    };
    const g = ask(true);
    expect(g.request).toBeNull();
    expect(g.check).toMatchObject({ label: 'Sneak', ok: 2, n: 3, group: true, pass: true, who: ['Maren Holt', 'Moss'] });
    expect(publicView(g).check!.pass).toBe(true);                        // the TV and the phones can say so too
    expect(ask(false).check).toMatchObject({ ok: 2, n: 3, group: false, pass: false });   // not a group check: each on their own
    // Stopping early judges what has come in; a request nobody answered leaves no result behind
    let s = claim(claim(freshState('x', 'R'), 'a', 'Maren Holt'), 'b', 'Moss');
    s = applyDm(s, { t: 'request', label: 'Climb', key: 'skill:Athletics', dc: 13, showDC: false, to: 'all', group: true });
    expect(applyDm(s, { t: 'request-clear' }).check).toBeNull();
    s = applyIntent(s, 'a', { t: 'roll', roll: { label: 'Climb', how: '', total: 5, die: 20, flair: '', hero: '', reqId: s.request!.id } });
    expect(applyDm(s, { t: 'request-clear' }).check).toMatchObject({ ok: 0, n: 1, pass: false });
  });

  it('lets each player pick one of a request\'s options and judges it against that option\'s own DC', () => {
    let s = ['a', 'b', 'c'].reduce((x, id, i) => claim(x, id, ['Maren Holt', 'Moss', 'Ember'][i]), freshState('x', 'R'));
    const options = [{ label: 'Archery game', key: 'ability:1', dc: 13, prize: 'Win a silver arrow pin', award: { name: 'A silver arrow pin' } }, { label: 'Arm-wrestling', key: 'skill:Athletics', dc: 14, award: { name: 'A free meal at the inn' } }, { label: 'Charm the crowd', key: 'skill:Performance', dc: 12, award: { name: 'A few coins from the crowd', gold: 3 } }];
    s = applyDm(s, { t: 'request', label: 'Festival games', key: 'ability:1', dc: 0, showDC: false, to: 'all', options });
    const pub = publicView(s).request!;
    expect(pub.options!.map(o => o.label)).toEqual(['Archery game', 'Arm-wrestling', 'Charm the crowd']);
    expect(pub.options!.every(o => o.dc === null)).toBe(true);           // the DCs stay with the DM
    expect(pub.options![0].prize).toBe('Win a silver arrow pin');
    const id = s.request!.id, play = (who: string, opt: number | undefined, total: number) => applyIntent(s, who, { t: 'roll', roll: { label: 'whatever the phone says', how: '', total, die: 20, flair: '', hero: '', reqId: id, opt } });
    s = play('a', 1, 14);                                                // Maren arm-wrestles: 14 against 14
    expect(s.rolls[0]).toMatchObject({ label: 'Arm-wrestling', dc: 14, ok: true });
    s = play('b', 2, 11);                                                // Moss charms the crowd: 11 against 12
    expect(s.rolls[0]).toMatchObject({ label: 'Charm the crowd', dc: 12, ok: false });
    const stray = play('c', undefined, 20);                              // no choice made: an ordinary roll, still asked
    expect(stray.rolls[0].reqId).toBeUndefined();
    expect(stray.request).not.toBeNull();
    s = play('c', 0, 13);
    expect(s.request).toBeNull();                                        // everyone has played
    expect(s.check).toMatchObject({ label: 'Festival games', ok: 2, n: 3, group: false, who: ['Maren Holt', 'Ember'] });
    // The winners keep what they won; the one who lost has nothing; the TV can name them
    expect(s.members.a.prizes).toEqual([{ id: `${id}:1`, name: 'A free meal at the inn', from: 'Arm-wrestling' }]);
    expect(s.members.b.prizes).toBeUndefined();
    expect(s.members.c.prizes![0]).toMatchObject({ name: 'A silver arrow pin', from: 'Archery game' });
    expect(publicView(s).check!.wins).toEqual([{ hero: 'Maren Holt', prize: 'A free meal at the inn' }, { hero: 'Ember', prize: 'A silver arrow pin' }]);
    // Coins come with gold for the winner's sheet; a prize is kept if the same hero is claimed again, and lost with the hero
    let g = claim(freshState('x', 'R'), 'a', 'Lark Merriweather');
    g = applyDm(g, { t: 'request', label: 'Charm the crowd', key: 'skill:Performance', dc: 12, showDC: false, to: ['a'], award: { name: 'A few coins from the crowd', gold: 3 } });
    g = applyIntent(g, 'a', { t: 'roll', roll: { label: '', how: '', total: 19, die: 20, flair: '', hero: '', reqId: g.request!.id } });
    expect(g.members.a.prizes).toEqual([{ id: expect.stringMatching(/:x$/), name: 'A few coins from the crowd', gold: 3, from: 'Charm the crowd' }]);
    expect(claim(g, 'a', 'Lark Merriweather').members.a.prizes).toHaveLength(1);
    expect(claim(g, 'a', 'Moss').members.a.prizes).toBeUndefined();
    // One hero does it: only they are asked, and their answer closes it
    let one = claim(claim(freshState('x', 'R'), 'a', 'Maren Holt'), 'b', 'Moss');
    one = applyDm(one, { t: 'request', label: 'Distract the wolves', key: 'skill:Animal Handling', dc: 13, showDC: false, to: ['b'] });
    one = applyIntent(one, 'b', { t: 'roll', roll: { label: '', how: '', total: 15, die: 20, flair: '', hero: '', reqId: one.request!.id } });
    expect(one.request).toBeNull();
    expect(one.check).toMatchObject({ ok: 1, n: 1 });
  });

  it('counts each answer on the talk when the request says so, and stops asking once it is settled (3 before 3)', () => {
    const four = () => ['a', 'b', 'c', 'd'].reduce((x, id, i) => claim(x, id, ['Maren Holt', 'Moss', 'Ember', 'Brother Odo'][i]), freshState('x', 'R'));
    expect(freshState('x', 'R').challenge.need).toBe(3);
    expect(talk.need).toBe(3);                                           // and the campaign says so too
    let s = applyDm(four(), { t: 'request', label: 'Convince Morwen', key: 'skill:Persuasion', dc: 13, showDC: false, to: 'all', tally: true });
    const id = s.request!.id, say = (who: string, total: number) => applyIntent(s, who, { t: 'roll', roll: { label: 'Convince Morwen', how: '', total, die: 20, flair: '', hero: '', reqId: id } });
    s = say('a', 8);
    expect(s.challenge).toMatchObject({ on: true, s: 0, f: 1 });
    s = say('b', 15);
    s = say('c', 19);
    expect(s.challenge).toMatchObject({ s: 2, f: 1 });
    expect(s.request).not.toBeNull();                                    // two successes are no longer enough
    s = say('d', 13);
    expect(s.challenge).toMatchObject({ s: 3, f: 1 });
    expect(s.request).toBeNull();                                        // three successes: Morwen is convinced
    // settled before everyone has spoken: the last player isn't waited for
    let t = applyDm(four(), { t: 'request', label: 'Convince Morwen', key: 'skill:Persuasion', dc: 13, showDC: false, to: 'all', tally: true });
    const tid = t.request!.id, miss = (who: string) => { t = applyIntent(t, who, { t: 'roll', roll: { label: 'Convince Morwen', how: '', total: 3, die: 20, flair: '', hero: '', reqId: tid } }); };
    miss('a'); miss('b');
    expect(t.challenge.f).toBe(2);
    expect(t.request).not.toBeNull();
    miss('c');
    expect(t.challenge.f).toBe(3);
    expect(t.request).toBeNull();
    // A further failure, or a gift, counts for nothing once it is settled
    expect(applyDm(t, { t: 'gift', id: 'bram' })).toBe(t);
  });

  describe('the talk with Morwen', () => {
    // The party at the talk: who is there, what they found and who they won over. Bram's message counts only once the
    // DM has shown it (#16): these parties were given it, unless `message` is false.
    const party = (diary: boolean, cinder: boolean, message = true) => {
      let s = ['a', 'b'].reduce((x, id, i) => claim(x, id, ['Maren Holt', 'Moss'][i]), freshState('lost-lantern', 'R'));
      s = applyDm(s, { t: 'act', act: 4 });
      if (message) s = applyDm(s, { t: 'reveal', key: 'item:message', on: true });
      if (diary) s = applyDm(s, { t: 'reveal', key: 'handout:diary', on: true });
      if (cinder) s = applyDm(s, { t: 'bond', id: 'cinder', on: true });
      return s;
    };
    const open = (s: GameState) => applyDm(s, { t: 'talk', label: 'Talk to Morwen', need: talk.need });
    const ask = (s: GameState) => applyDm(s, { t: 'request', label: 'Convince Morwen', key: 'skill:Persuasion', dc: 13, showDC: false, to: 'all', tally: true });

    it('opens as usual with all three earned, and one tap wins it without a roll', () => {
      const s = open(party(true, true));
      expect(earnedGifts(secrets, s, gifts)).toEqual(['bram', 'diary', 'cinder']);
      expect(s.challenge).toMatchObject({ on: true, s: 0, f: 0, need: 3, label: 'Talk to Morwen' });   // nothing counted by itself
      const r = applyDmUndoable(s, { t: 'gift-all', ids: earnedGifts(secrets, s, gifts) });
      expect(r.state.challenge).toMatchObject({ on: true, s: 3, f: 0 });
      expect(r.state.request).toBeNull();                                // nobody was asked to roll
      expect(r.state.used).toEqual(expect.arrayContaining(['gift:bram', 'gift:diary', 'gift:cinder']));
      expect(r.undo).toMatchObject({ label: 'The talk is won without a roll' });
      expect(r.undo!.quiet).toBeFalsy();                                 // the DM is told why
      expect(publicView(r.state).challenge).toMatchObject({ on: true, s: 3, f: 0, need: 3 });   // the TV sees the usual win
      expect(applyDm(r.state, { t: 'gift', id: 'bram' })).toBe(r.state);
      // Undo, and the DM can play it out instead: the talk is open with nothing counted, each gift one tap again
      const back = undoDm(r.state, r.undo!);
      expect(back.challenge).toMatchObject({ on: true, s: 0, f: 0 });
      expect(back.used.filter(k => k.startsWith('gift:'))).toEqual([]);
      expect(applyDm(back, { t: 'gift', id: 'diary' }).challenge.s).toBe(1);
    });

    it('counts two earned things as two successes, and still needs a roll for the third', () => {
      const s = party(false, true);
      expect(earnedGifts(secrets, s, gifts)).toEqual(['bram', 'cinder']);
      let t = open(s);
      t = applyDm(t, { t: 'gift', id: 'bram' });
      t = applyDm(t, { t: 'gift', id: 'cinder' });
      expect(t.challenge).toMatchObject({ s: 2, f: 0 });
      expect(t.challenge.s).toBeLessThan(t.challenge.need);             // not settled yet
      expect(applyDm(t, { t: 'gift', id: 'cinder' })).toBe(t);          // each counts once
      // Starting again (Reset) frees them to be counted again
      const reset = applyDmUndoable(t, { t: 'chal', s: 0, f: 0 });
      expect(reset.state.challenge).toMatchObject({ s: 0, f: 0 });
      expect(reset.state.used.filter(k => k.startsWith('gift:'))).toEqual([]);
      expect(undoDm(reset.state, reset.undo!).used).toEqual(t.used);    // and Undo puts them back as counted
    });

    it('asks for no roll once the talk is settled, and closes one still being asked as it settles', () => {
      // A roll is out; the earned things settle it, and the phones stop being asked
      let s = ask(open(party(true, true)));
      expect(s.request?.tally).toBe(true);
      s = applyDm(s, { t: 'gift-all', ids: ['bram', 'diary', 'cinder'] });
      expect(s.request).toBeNull();
      expect(ask(s)).toBe(s);                                            // and it can't be asked for again
      // The same when the last earned thing settles it, or the DM's own + Success or + Failure does
      let t = ask(applyDm(applyDm(open(party(false, true)), { t: 'gift', id: 'bram' }), { t: 'chal', s: 2 }));
      t = applyDm(t, { t: 'gift', id: 'cinder' });
      expect(t.challenge.s).toBe(3);
      expect(t.request).toBeNull();
      const lost = applyDm(ask(applyDm(open(party(false, false)), { t: 'chal', f: 2 })), { t: 'chal', f: 3 });
      expect(lost.request).toBeNull();
      expect(ask(lost)).toBe(lost);
      // Any other roll can still be asked for
      expect(applyDm(lost, { t: 'request', label: 'Sing the Hymn', key: 'skill:Performance', dc: 13, showDC: false, to: 'all' }).request).not.toBeNull();
    });

    it('lets the DM undo the first success after the talk opens', () => {
      // A reload in between: the saved talk loses its name, which the DM's screen gives back as the table opens.
      let s = restore(JSON.parse(JSON.stringify(party(false, false))), 'lost-lantern', 'R');
      s = applyDm(s, { t: 'chal', label: 'Talk to Morwen' });
      s = open(s);
      const gift = applyDmUndoable(s, { t: 'gift', id: 'bram' });
      expect(gift.state.challenge.s).toBe(1);
      expect(canUndo(gift.state, gift.undo!)).toBe(true);
      const back = undoDm(gift.state, gift.undo!);
      expect(back.challenge).toMatchObject({ on: true, s: 0, f: 0, label: 'Talk to Morwen', need: 3 });
      expect(back.used).not.toContain('gift:bram');
      // The DM's own + Success, named as each action that starts the talk is
      const plus = applyDmUndoable(s, { t: 'chal', on: true, s: 1, label: 'Talk to Morwen' });
      expect(canUndo(plus.state, plus.undo!)).toBe(true);
      expect(undoDm(plus.state, plus.undo!).challenge.s).toBe(0);
    });

    it('brings an older saved game up to 3 before 3, unless something is already counted', () => {
      const old = (ch: Partial<GameState['challenge']>, used: string[] = []) => JSON.parse(JSON.stringify({ ...freshState('lost-lantern', 'R'), used, challenge: { on: false, s: 0, f: 0, label: 'The talk', need: 2, ...ch } }));
      expect(restore(old({}), 'lost-lantern', 'R').challenge.need).toBe(3);
      expect(restore(old({ on: true }), 'lost-lantern', 'R').challenge.need).toBe(3);              // showing, but nothing counted
      expect(restore(old({ s: 1 }), 'lost-lantern', 'R').challenge.need).toBe(2);                  // hidden, but counting
      expect(restore(old({ on: true, f: 1 }), 'lost-lantern', 'R').challenge.need).toBe(2);
      expect(restore(old({ on: true, s: 2 }), 'lost-lantern', 'R').challenge).toMatchObject({ s: 2, need: 2 });   // won under the old tally: still won
      // An older Reset kept what was counted spent; with nothing counted it is free again (other things done once stay done)
      expect(restore(old({ on: true }, ['gift:bram', 'boon:pip']), 'lost-lantern', 'R').used).toEqual(['boon:pip']);
      expect(restore(old({ s: 1 }, ['gift:bram']), 'lost-lantern', 'R').used).toEqual(['gift:bram']);
    });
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

  it('a player who leaves their hero mid-fight keeps the turn with whoever had it', () => {
    let s = claim(claim(freshState('x', 'R'), 'a', 'Maren Holt', 'Sam'), 'b', 'Moss', 'Alex');
    s = applyDm(s, { t: 'enc-add', list: [
      { id: 'h-a', name: 'Maren Holt', kind: 'hero', init: 20, hp: 28, max: 28, ac: 18, ref: 'a' },
      { id: 'w', name: 'Wolf', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13 },
      { id: 'h-b', name: 'Moss', kind: 'hero', init: 3, hp: 24, max: 24, ac: 15, ref: 'b' }
    ] });
    s = applyDm(applyDm(s, { t: 'enc-start' }), { t: 'enc-next' });
    expect(s.encounter.list[s.encounter.turn].name).toBe('Wolf');
    s = applyIntent(s, 'a', { t: 'release' });                              // Sam lets Maren go: she was before the wolf
    expect(s.encounter.list[s.encounter.turn].name).toBe('Wolf');
  });

  it('while a hidden monster has the turn, the table sees nobody\'s turn, not the first fighter\'s', () => {
    let s = claim(claim(freshState('x', 'R'), 'a', 'Maren Holt', 'Sam'), 'b', 'Moss', 'Alex');
    s = applyDm(s, { t: 'enc-add', list: [
      { id: 'h-a', name: 'Maren Holt', kind: 'hero', init: 20, hp: 28, max: 28, ac: 18, ref: 'a' },
      { id: 'g', name: 'Goblin 3', kind: 'monster', init: 10, hp: 7, max: 7, ac: 15, hidden: true },
      { id: 'h-b', name: 'Moss', kind: 'hero', init: 3, hp: 24, max: 24, ac: 15, ref: 'b' }
    ] });
    s = applyDm(s, { t: 'enc-start' });
    expect(publicView(s).encounter.turn).toBe(0);                           // Maren's turn
    s = applyIntent(s, 'a', { t: 'end-turn' });                             // she ends it: the hidden goblin is next
    expect(s.encounter.list[s.encounter.turn].name).toBe('Goblin 3');
    const p = publicView(s);
    expect(p.encounter.turn).toBe(-1);
    expect(p.encounter.list[p.encounter.turn]).toBeUndefined();             // no hero is told it is their turn
    s = applyDm(s, { t: 'enc-next' });
    expect(publicView(s).encounter.list[publicView(s).encounter.turn].name).toBe('Moss');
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

describe('the TV\'s "People you\'ve met" panel', () => {
  it('is on for a new game and for a game saved before it had a switch', () => {
    expect(freshState('x', 'R').showKnown).toBe(true);
    const { showKnown: _, ...old } = freshState('x', 'R');
    expect(restore(old, 'x', 'R').showKnown).toBe(true);
    expect(restore({ ...freshState('x', 'R'), showKnown: false }, 'x', 'R').showKnown).toBe(false);
  });
  it('is switched on and off by the DM, and the switch goes to the TV', () => {
    const s = freshState('x', 'R');
    const off = applyDm(s, { t: 'show-known', on: false });
    expect(off.showKnown).toBe(false);
    expect(off.rev).toBeGreaterThan(s.rev);
    expect(publicView(off).showKnown).toBe(false);
    expect(applyDm(s, { t: 'show-known', on: true })).toBe(s);                 // already on: nothing changes
    expect(applyDm(off, { t: 'show-known', on: true }).showKnown).toBe(true);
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
    const rq = s.request!.id;
    const ans = (total: number) => ({ t: 'roll' as const, roll: { hero: 'Maren Holt', label: 'Wisdom save', how: '', total, die: 20, flair: '', reqId: rq } });
    s = applyIntent(s, 'p1', ans(10), 1);
    expect(s.pending).toHaveLength(1);
    expect(s.pending[0]).toMatchObject({ target: 'h-p1', amount: 9 });
    expect(s.request).toBeNull();                                                                   // she was the only one asked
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

  /** A d20 that always comes up `n`, for the saves the DM's device rolls. */
  const die = (n: number) => (mod: number) => ({ total: n + mod, how: `d20 rolled ${n}${mod ? `, plus ${mod}` : ''}` });

  it('settles a hit by itself: the damage comes off, the roll says so, and one Undo hands it back to the DM', () => {
    const hit = applyIntent(setup(), 'p1', atk({ total: 15 }), 1);
    expect(hit.pending).toHaveLength(1);                                 // the rules alone only queue it…
    const r = settle(hit, die(10), 2);                                   // …the DM's device settles it
    expect(r.state.pending).toHaveLength(0);
    expect(r.state.encounter.list.find(c => c.id === 'w1')!.hp).toBe(4);
    expect(r.state.rolls[0]).toMatchObject({ id: 'r1', ok: true, to: 'Wolf 1', dealt: 7 });
    expect(outcome(r.state.rolls[0])).toBe('Hit: 7 damage to Wolf 1');
    expect(r.undo).toMatchObject({ auto: true, label: 'Wolf 1 took 7: Longsword (slashing) from Maren Holt' });
    const back = undoDm(r.state, r.undo!);
    expect(back.encounter.list.find(c => c.id === 'w1')!.hp).toBe(11);
    expect(back.pending).toHaveLength(1);
    expect(back.pending[0].held).toBe(true);
    expect(back.rolls[0].dealt).toBeUndefined();
    expect(settle(back, die(10), 3).state).toBe(back);                   // handed back means the DM decides: not applied again
    const changed = applyDm(back, { t: 'pending-apply', id: back.pending[0].id, amount: 3 });
    expect(changed.encounter.list.find(c => c.id === 'w1')!.hp).toBe(8);
    expect(changed.rolls[0].dealt).toBe(3);
    // A miss queues nothing, so there is nothing to settle; with the switch off everything waits
    const miss = applyIntent(setup(), 'p1', atk({ total: 9 }), 1);
    expect(settle(miss, die(10)).state).toBe(miss);
    expect(outcome(miss.rolls[0])).toBe('Miss');
    const manual = applyDm(hit, { t: 'auto', on: false });
    expect(settle(manual, die(10)).state).toBe(manual);
  });

  it('rolls a monster\'s save for the DM with its own bonus, and applies full, half or nothing', () => {
    const cast = (n: number, sv?: number[]) => {
      let s = setup('Ember', 12);
      if (sv) s = { ...s, encounter: { ...s.encounter, list: s.encounter.list.map(c => c.id === 'w1' ? { ...c, sv } : c) } };
      s = applyIntent(s, 'p1', atk({ name: 'Burning Hands', target: 'w1', targets: ['w1', 'w3'], total: 0, nat: 0, how: '', dmg: 9, crit: 9, type: 'fire', save: { ab: 1, dc: 13, half: true } }), 1);
      return settle(s, die(n), 2).state;
    };
    const fail = cast(5);
    expect(fail.pending).toHaveLength(0);
    expect(fail.encounter.list.filter(c => c.id === 'w1' || c.id === 'w3').map(c => c.hp)).toEqual([2, 2]);
    const saves = fail.rolls.filter(r => r.kind === 'save');
    expect(saves.map(r => r.id).sort()).toEqual(['r1:0', 'r1:1']);       // the caster's phone can find them
    expect(saves[0]).toMatchObject({ ok: false, dealt: 9, dc: 13 });
    expect(outcome(saves[0])).toBe('Failed the save: 9 damage');
    // Wolf 1 has +2 Dexterity: an 11 on the die is 13, a save for half; Wolf 3 without a bonus fails
    const mixed = cast(11, [1, 2, 1, -4, 1, -2]);
    expect(mixed.encounter.list.find(c => c.id === 'w1')!.hp).toBe(7);
    expect(mixed.encounter.list.find(c => c.id === 'w3')!.hp).toBe(2);
    expect(outcome(mixed.rolls.find(r => r.id === 'r1:0')!)).toBe('Saved: half damage, 4');
    expect(publicView(mixed).encounter.list.every(c => !('sv' in c))).toBe(true);
  });

  it('settles healing and a save against a monster\'s breath the same way', () => {
    let s = setup();
    s = applyDm(s, { t: 'member-hp', id: 'p1', delta: -10 });            // 3 temp + 7 hit points
    s = applyIntent(s, 'p1', { t: 'heal', rid: 'h1', name: 'Second Wind', target: 'h-p1', amount: 5, how: '1d10 + 3' }, 1);
    let r = settle(s, die(10));
    expect(r.state.members.p1.hp).toBe(26);
    expect(outcome(r.state.rolls[0])).toBe('Maren Holt heals 5');
    s = applyDm(r.state, { t: 'request', label: 'Wave', key: 'save:4', dc: 13, showDC: true, to: ['p2'], effect: { dmg: 9, half: true, type: 'psychic', source: 'Wave of Forgetting' } });
    s = applyIntent(s, 'p2', { t: 'roll', roll: { hero: '', label: 'Wisdom save', how: '', total: 14, die: 20, flair: '', reqId: s.request!.id, rid: 'mine' } }, 2);
    r = settle(s, die(10));
    expect(r.state.members.p2.hp).toBe(16);
    expect(r.state.rolls[0]).toMatchObject({ id: 'mine', ok: true, dealt: 4 });
    expect(outcome(r.state.rolls[0])).toBe('Success: only 4 damage');
  });

  it('moves past fallen monsters, lets a hero end their own turn, and only their own', () => {
    let s = setup();                                                     // Maren 20, Wolf 1 12, (Wolf 2 hidden) 12, Wolf 3 11, Moss 2
    s = applyDm(s, { t: 'enc-hp', id: 'w1', hp: 0 });
    s = applyDm(s, { t: 'enc-hp', id: 'w2', hp: 0 });
    expect(applyIntent(s, 'p2', { t: 'end-turn' })).toBe(s);             // it isn't Moss's turn
    s = applyIntent(s, 'p1', { t: 'end-turn' });
    expect(s.encounter.list[s.encounter.turn].id).toBe('w3');            // both fallen wolves are passed over
    s = applyDm(s, { t: 'enc-next' });
    expect(s.encounter.list[s.encounter.turn].id).toBe('h-p2');
    s = applyDm(s, { t: 'member-hp', id: 'p1', hp: 0 });                 // a hero at 0 still gets their turn (death saves)
    s = applyDm(s, { t: 'enc-next' });
    expect(s.encounter).toMatchObject({ round: 2 });
    expect(s.encounter.list[s.encounter.turn].id).toBe('h-p1');
    s = applyDm(s, { t: 'enc-next', dir: -1 });
    expect(s.encounter.list[s.encounter.turn].id).toBe('h-p2');
  });

  it('starts the fight by itself when the last hero has rolled initiative', () => {
    let s = freshState('x', 'R');
    s = applyIntent(s, 'p1', { t: 'claim', hero: 'Maren Holt', cls: 'Fighter', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 11 }, 0);
    s = applyIntent(s, 'p2', { t: 'claim', hero: 'Moss', cls: 'Druid', hp: 24, max: 24, temp: 0, ac: 12, cond: '', pp: 15 }, 0);
    s = applyDm(s, { t: 'enc-add', name: 'The Pale Whisper', art: '/assets/dm.monster.whisper.portrait-DXKBOGDX.webp', list: [
      { id: 'pw', name: 'The Pale Whisper', kind: 'monster', init: 14, hp: 50, max: 50, ac: 13 },
      { id: 'h-p1', name: 'Maren Holt', kind: 'hero', init: 0, hp: 28, max: 28, ac: 18, ref: 'p1' },
      { id: 'h-p2', name: 'Moss', kind: 'hero', init: 0, hp: 24, max: 24, ac: 12, ref: 'p2' }] });
    s = applyDm(s, { t: 'request', label: 'Initiative', key: 'init', dc: 0, showDC: false, to: ['p1', 'p2'], fightInit: true, start: true });
    const id = s.request!.id;
    s = applyIntent(s, 'p1', { t: 'roll', roll: { hero: '', label: 'Initiative', how: '', total: 9, die: 20, flair: '', reqId: id } }, 1);
    expect(s.encounter.on).toBe(false);
    s = applyIntent(s, 'p2', { t: 'roll', roll: { hero: '', label: 'Initiative', how: '', total: 17, die: 20, flair: '', reqId: id } }, 2);
    expect(s.encounter).toMatchObject({ on: true, round: 1, turn: 0, name: 'The Pale Whisper' });
    expect(s.encounter.list.map(c => c.id)).toEqual(['h-p2', 'pw', 'h-p1']);
    expect(s.request).toBeNull();
    expect(s.check).toBeNull();                                          // initiative isn't a check to pass or fail
    expect(s.recap.fights).toBe(1);
    expect(publicView(s).encounter).toMatchObject({ name: 'The Pale Whisper', art: '/assets/dm.monster.whisper.portrait-DXKBOGDX.webp' });
    expect(applyDm(freshState('x', 'R'), { t: 'enc-add', name: 'X', art: 'https://elsewhere.example/x.png', list: [] }).encounter.art).toBeUndefined();
  });

  it('clears a finished fight away when the story moves on, but never one still being fought', () => {
    const live = applyDm(setup(), { t: 'act', act: 3 });
    expect(live.encounter.list).toHaveLength(5);                         // wolves still standing: it stays
    let s = setup();
    for (const id of ['w1', 'w2', 'w3']) s = applyDm(s, { t: 'enc-hp', id, hp: 0 });
    const r = applyDmUndoable(s, { t: 'act', act: 3 });
    expect(r.state.encounter).toMatchObject({ on: false, list: [] });
    expect(undoDm(r.state, r.undo!).encounter.list).toHaveLength(5);     // and Undo brings it back with the act
  });

  it('ends a fight by itself when half the goblins are down and the rest give up; Undo has them fight on', () => {
    const rule = { at: 0.5, title: 'The goblins surrender!', text: 'They throw down their scimitars and beg for mercy.' };
    const gob = (id: string) => ({ id, name: 'Goblin ' + id, kind: 'monster' as const, init: 9, hp: 7, max: 7, ac: 15 });
    const fight = (n: number) => {
      let s = freshState('x', 'R');
      s = applyIntent(s, 'p1', { t: 'claim', hero: 'Maren Holt', cls: 'Fighter', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 11 }, 0);
      s = applyDm(s, { t: 'enc-add', name: 'Goblins in the square', giveUp: rule, list: [...Array.from({ length: n }, (_, i) => gob('g' + (i + 1))), { id: 'h-p1', name: 'Maren Holt', kind: 'hero', init: 20, hp: 28, max: 28, ac: 18, ref: 'p1' }] });
      return applyDm(s, { t: 'enc-start' });
    };
    let s = fight(3);                                                    // half of three, rounded up: two must fall
    expect(giveUpCount(s.encounter)).toEqual({ need: 2, down: 0 });
    expect(surrender(s).state).toBe(s);
    s = applyDm(s, { t: 'enc-hp', id: 'g1', hp: 0 });
    expect(surrender(s).undo).toBeNull();                                // one down: they fight on
    s = applyDm(s, { t: 'enc-hp', id: 'g2', hp: 0 });
    const r = surrender(s);
    expect(r.state.encounter).toMatchObject({ on: false, list: [] });
    expect(r.state.yielded).toMatchObject({ names: ['Goblins in the square'], title: 'The goblins surrender!' });
    expect(publicView(r.state).yielded!.text).toMatch(/beg for mercy/);  // the TV and the phones are told
    expect(r.undo!.label).toBe('The goblins surrender! The fight is over');
    // The DM would rather they fought on: the fight comes back as it was, and they don't give up a second time
    const back = undoDm(r.state, r.undo!);
    expect(back.encounter.on).toBe(true);
    expect(back.encounter.list.filter(c => c.kind === 'monster' && c.hp > 0).map(c => c.id)).toEqual(['g3']);
    expect(back.yielded).toBeNull();
    expect(surrender(back).state).toBe(back);
    // All of them falling is a fight won, not a surrender; a lone goblin has nobody left to give up
    let all = fight(2);
    for (const id of ['g1', 'g2']) all = applyDm(all, { t: 'enc-hp', id, hp: 0 });
    expect(surrender(all).undo).toBeNull();
    expect(giveUpCount(fight(1).encounter)).toBeNull();
    // The rule goes with the fight it came with: it isn't picked up by a fight already under way, and it is dropped
    // when another fight is folded in. It never reaches the players' screens.
    expect('giveUp' in publicView(fight(3)).encounter).toBe(false);
    expect(applyDm(fight(3), { t: 'enc-add', name: 'The silver-eyed wolves', list: [{ id: 'w', name: 'Wolf', kind: 'monster', init: 3, hp: 11, max: 11, ac: 13 }] }).encounter.giveUp).toBeUndefined();
    const later = applyDm(applyDm(freshState('x', 'R'), { t: 'enc-add', list: [gob('a')] }), { t: 'enc-add', giveUp: rule, list: [gob('b')] });
    expect(later.encounter.giveUp).toBeUndefined();
  });

  /** The last fight: the Whisper (half damage from everything but poison, which does nothing, until the Hymn), two heroes, and the flame. */
  const lastFight = () => {
    const whisper: Combatant = { id: 'pw', name: 'The Pale Whisper', kind: 'monster', init: 12, hp: 50, max: 50, ac: 13, sv: [0, 3, 2, 2, 1, 3],
      mods: { '*': 0.5, poison: 0 }, rech: { 'Wave of Forgetting': 5 },
      react: { flag: 'hymn', label: 'The Hymn is sung', done: '', dropResist: true, burn: { dice: '2d10', type: 'radiant', name: 'The lantern\'s light' }, read: { title: 'The lantern blazes', text: 'The flame leaps up.' }, says: 'NOT THAT SONG.',
        beat: { title: 'The Whisper unravels', text: 'It tears at the seams.' }, recharge: ['Wave of Forgetting'], aim: true } };
    let s = freshState('x', 'R');
    s = applyIntent(s, 'p1', { t: 'claim', hero: 'Seraphine Vale', cls: 'Paladin', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 11 }, 0);
    s = applyIntent(s, 'p2', { t: 'claim', hero: 'Wren Blackthorn', cls: 'Warlock', hp: 21, max: 21, temp: 0, ac: 13, cond: '', pp: 11 }, 0);
    s = applyDm(s, { t: 'enc-add', name: 'The Pale Whisper', clock: { name: 'The flame', max: 5, low: 2, flag: 'hymn', lowText: 'It gutters.', outText: 'A single spark.' }, list: [whisper,
      { id: 'h-p1', name: 'Seraphine Vale', kind: 'hero', init: 20, hp: 28, max: 28, ac: 18, ref: 'p1' }, { id: 'h-p2', name: 'Wren Blackthorn', kind: 'hero', init: 15, hp: 21, max: 21, ac: 13, ref: 'p2' }] });
    return applyDm(s, { t: 'enc-start' });
  };
  const hpOf = (s: GameState, id = 'pw') => s.encounter.list.find(c => c.id === id)!.hp;

  it('weighs each kind of damage in a hit: double for a weakness, half for a resistance, none for an immunity', () => {
    // Until the Hymn the Whisper takes half of everything (#18): Seraphine's longsword (slashing 7) with a Divine Smite
    // (radiant 9) is 3 + 4, each part rounded down, and radiant is no longer doubled
    let s = applyIntent(lastFight(), 'p1', { t: 'attack', rid: 'a1', name: 'Longsword', target: 'pw', total: 18, nat: 13, how: '', dmg: 7, crit: 14, type: 'slashing', more: [{ type: 'radiant', dmg: 9, crit: 18 }] }, 1);
    expect(s.pending[0]).toMatchObject({ amount: 3 + 4 });
    s = settle(s, die(10)).state;
    expect(hpOf(s)).toBe(43);
    expect(outcome(s.rolls[0])).toBe('Hit: 7 damage to The Pale Whisper (it passes through cold fog: halved)');
    // Wren's Eldritch Blast (force 8) with Hex (necrotic 5): 4 + 2; and a 1 still halves to nothing
    s = applyDm(s, { t: 'enc-next' }); s = applyDm(s, { t: 'enc-turn', id: 'pw' });
    while (s.encounter.list[s.encounter.turn].id !== 'h-p2') s = applyDm(s, { t: 'enc-next' });
    s = applyIntent(s, 'p2', { t: 'attack', rid: 'a2', name: 'Eldritch Blast', target: 'pw', total: 18, nat: 12, how: '', dmg: 8, crit: 16, type: 'force', more: [{ type: 'necrotic', dmg: 5, crit: 10 }] }, 2);
    expect(s.pending[0].amount).toBe(4 + 2);
    expect(s.rolls[0].note).toBe('it passes through cold fog: halved');
    // Poison is named on its own: nothing, even though everything else is halved
    const poison = applyDm(lastFight(), { t: 'attack', attacker: 'h-p1', target: 'pw', name: 'Poisoned dagger', total: 20, nat: 15, how: '', dmg: 9, crit: 18, type: 'poison' });
    const p = settle(poison, die(2)).state;
    expect(p.rolls[0]).toMatchObject({ dealt: 0, note: 'immune to poison' });
    expect(hpOf(p)).toBe(50);
    // A weakness still doubles, for a monster that has one
    let w = applyDm(freshState('x', 'R'), { t: 'enc-add', list: [{ id: 'wt', name: 'Wight', kind: 'monster', init: 1, hp: 40, max: 40, ac: 12, mods: { radiant: 2 } }] });
    w = applyIntent(w, 'p1', { t: 'claim', hero: 'Seraphine Vale', cls: 'Paladin', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 11 }, 0);
    w = applyDm(applyDm(w, { t: 'enc-add', list: [{ id: 'h-p1', name: 'Seraphine Vale', kind: 'hero', init: 20, hp: 28, max: 28, ac: 18, ref: 'p1' }] }), { t: 'enc-start' });
    w = settle(applyIntent(w, 'p1', { t: 'attack', rid: 'b1', name: 'Longsword', target: 'wt', total: 18, nat: 13, how: '', dmg: 7, crit: 14, type: 'slashing', more: [{ type: 'radiant', dmg: 9, crit: 18 }] }, 1), die(10)).state;
    expect(outcome(w.rolls[0])).toBe('Hit: 25 damage to Wight (weak to radiant: doubled)');
    // An immunity: the hit lands and does nothing, and the roll says why. Heroes have no such thing.
    let a = applyDm(freshState('x', 'R'), { t: 'enc-add', list: [{ id: 'arm', name: 'Animated armour', kind: 'monster', init: 1, hp: 33, max: 33, ac: 18, mods: { psychic: 0, poison: 0 } }] });
    a = applyIntent(a, 'p1', { t: 'claim', hero: 'Lark Merriweather', cls: 'Bard', hp: 21, max: 21, temp: 0, ac: 14, cond: '', pp: 11 }, 0);
    a = applyDm(applyDm(a, { t: 'enc-add', list: [{ id: 'h-p1', name: 'Lark Merriweather', kind: 'hero', init: 20, hp: 21, max: 21, ac: 14, ref: 'p1' }] }), { t: 'enc-start' });
    a = applyIntent(a, 'p1', { t: 'attack', rid: 'vm', name: 'Vicious Mockery', target: 'arm', total: 0, nat: 0, how: '', dmg: 4, crit: 4, type: 'psychic', save: { ab: 4, dc: 13, half: false } }, 1);
    a = settle(a, die(2)).state;
    expect(hpOf(a, 'arm')).toBe(33);
    expect(a.rolls[0]).toMatchObject({ ok: false, dealt: 0, note: 'immune to psychic' });
    expect(publicView(s).encounter.list.every(c => !('mods' in c) && !('react' in c))).toBe(true);   // the table learns it by seeing it happen
  });

  it('the Hymn: the first hero to pass lights the lantern, the Whisper loses its resistances, and the light burns it each turn', () => {
    let s = applyDm(lastFight(), { t: 'request', label: 'Sing the Hymn', key: 'skill:Performance', dc: 13, showDC: false, to: 'all', flag: 'hymn' });
    const id = s.request!.id, sing = (who: string, total: number) => applyIntent(s, who, { t: 'roll', roll: { label: 'Sing the Hymn', how: '', total, die: 20, flair: '', hero: '', reqId: id } }, 5);
    s = sing('p1', 9);
    expect(s.encounter.list[1].lit).toBeUndefined();
    expect(s.request).not.toBeNull();
    s = sing('p2', 15);
    const pw = s.encounter.list.find(c => c.id === 'pw')!;
    expect(pw.lit).toBe(true);
    expect(pw.mods).toEqual({ poison: 0 });                               // half from everything is gone; still nothing from poison
    expect(pw.note).toBe('Goes for Wren Blackthorn next');               // it turns on the singer, on the DM's row only
    expect(s.beat).toMatchObject({ title: 'The Whisper unravels' });     // every screen is told
    expect(s.encounter.clock).toMatchObject({ lit: true, v: 5 });
    expect(s.narration).toMatchObject({ title: 'The lantern blazes' });
    expect(s.request).toBeNull();                                        // nobody else needs to roll
    // At the start of its turn the DM's device rolls 2d10 for the light: radiant, in full now
    while (s.encounter.list[s.encounter.turn].id !== 'pw') s = applyDm(s, { t: 'enc-next' });
    expect(turnWork(s)).toMatchObject({ id: 'pw', burn: { dice: '2d10' }, rech: [] });
    s = applyDm(s, { t: 'enc-turn', id: 'pw', burn: { amount: 11, how: '2d10: rolled 4, 7' } });
    expect(hpOf(s)).toBe(50 - 11);
    expect(s.rolls[0]).toMatchObject({ who: 'The lantern\'s light', dealt: 11 });
    expect(s.rolls[0].note).toBeUndefined();
    expect(turnWork(s)).toBeNull();                                      // once a turn, however often the screen redraws
    // The light can bring it to its knees but never finishes it: that is left for a hero
    let low = applyDm(s, { t: 'enc-hp', id: 'pw', hp: 9 });
    for (let i = 0; i < 3; i++) low = applyDm(low, { t: 'enc-next' });
    low = applyDm(low, { t: 'enc-turn', id: 'pw', burn: { amount: 13, how: '2d10: rolled 6, 7' } });
    expect(hpOf(low)).toBe(1);
    expect(low.rolls[0]).toMatchObject({ dealt: 8, note: 'it clings on: one blow will finish it' });
    // …and however the order shifts: wolves leaping in mid-turn re-sort the list, and it is still the same turn
    const joined = applyDm(s, { t: 'enc-add', list: [{ id: 'w9', name: 'Wolf', kind: 'monster', init: 30, hp: 11, max: 11, ac: 13 }] });
    expect(joined.encounter.list[joined.encounter.turn].id).toBe('pw');
    expect(turnWork(joined)).toBeNull();
    // The DM can also just say it has happened; Undo takes it back
    const r = applyDmUndoable(lastFight(), { t: 'enc-lit', flag: 'hymn' });
    expect(r.state.encounter.list.find(c => c.id === 'pw')!.lit).toBe(true);
    expect(undoDm(r.state, r.undo!).encounter.list.find(c => c.id === 'pw')!.lit).toBeUndefined();
  });

  it('recharges a used-up attack on its number or higher, rolled once at the start of its turn', () => {
    let s = lastFight();
    while (s.encounter.list[s.encounter.turn].id !== 'pw') s = applyDm(s, { t: 'enc-next' });
    s = applyDm(s, { t: 'enc-turn', id: 'pw' });                         // its turn begins: nothing to roll yet
    s = applyDm(s, { t: 'enc-used', id: 'pw', name: 'Wave of Forgetting' });
    expect(s.encounter.list.find(c => c.id === 'pw')!.used).toEqual(['Wave of Forgetting']);
    expect(turnWork(s)).toBeNull();                                      // not in the turn it was used
    for (let i = 0; i < 3; i++) s = applyDm(s, { t: 'enc-next' });       // round the table, back to the Whisper
    expect(turnWork(s)).toMatchObject({ id: 'pw', rech: ['Wave of Forgetting'] });
    const low = applyDm(s, { t: 'enc-turn', id: 'pw', rech: [{ name: 'Wave of Forgetting', die: 4 }] }).encounter.list.find(c => c.id === 'pw')!;
    expect(low.used).toEqual(['Wave of Forgetting']);
    expect(low.rechNote).toMatch(/rolled 4, still recharging/);
    const high = applyDm(s, { t: 'enc-turn', id: 'pw', rech: [{ name: 'Wave of Forgetting', die: 5 }] }).encounter.list.find(c => c.id === 'pw')!;
    expect(high.used).toEqual([]);
    expect(high.rechNote).toMatch(/rolled 5, ready again/);
  });

  it('counts the fight\'s clock down a round at a time until the Hymn, and lets the DM move it', () => {
    let s = lastFight();
    expect(publicView(s).encounter.clock).toMatchObject({ v: 5, max: 5, low: 2 });   // the TV shows it
    for (let i = 0; i < 3; i++) s = applyDm(s, { t: 'enc-next' });       // three fighters: one round
    expect(s.encounter).toMatchObject({ round: 2 });
    expect(s.encounter.clock!.v).toBe(4);
    s = applyDm(s, { t: 'enc-next', dir: -1 });                          // stepping back over the round gives it back
    expect(s.encounter.clock!.v).toBe(5);
    for (let i = 0; i < 18; i++) s = applyDm(s, { t: 'enc-next' });
    expect(s.encounter.clock!.v).toBe(0);                                // it stops at nothing
    s = applyDm(s, { t: 'clock', delta: 2 });
    expect(s.encounter.clock!.v).toBe(2);
    s = applyDm(s, { t: 'enc-lit', flag: 'hymn' });
    for (let i = 0; i < 6; i++) s = applyDm(s, { t: 'enc-next' });
    expect(s.encounter.clock).toMatchObject({ lit: true, v: 5 });        // blazing: it counts down no more
  });

  it('takes a cheer from a player with a hero, one at a time, and only the cheers it knows', () => {
    let s = lastFight();
    s = applyIntent(s, 'p2', { t: 'cheer', kind: 'huzzah' }, 1000);
    expect(s.cheers).toHaveLength(1);
    expect(publicView(s).cheers[0]).toMatchObject({ hero: 'Wren Blackthorn', kind: 'huzzah' });
    expect(applyIntent(s, 'p2', { t: 'cheer', kind: 'ha' }, 1500)).toBe(s);          // too soon after the last
    expect(applyIntent(s, 'p2', { t: 'cheer', kind: '<b>boo</b>' }, 9000)).toBe(s);  // not one of the cheers
    expect(applyIntent(s, 'nobody', { t: 'cheer', kind: 'ha' }, 9000)).toBe(s);      // no hero, no cheer
    for (let i = 0; i < 12; i++) s = applyIntent(s, i % 2 ? 'p1' : 'p2', { t: 'cheer', kind: 'ha' }, 10000 + i * 2000);
    expect(s.cheers).toHaveLength(8);                                    // only the last few are kept
  });

  it('remembers the friends the party made, and lets each help once at the end', () => {
    let s = lastFight();
    // Cinder is won over by the first hero to pass the roll; Pip by the DM's say-so
    s = applyDm(s, { t: 'request', label: 'Win over Cinder', key: 'skill:Animal Handling', dc: 12, showDC: false, to: 'all', bond: 'cinder' });
    const id = s.request!.id;
    s = applyIntent(s, 'p1', { t: 'roll', roll: { label: 'Win over Cinder', how: '', total: 6, die: 20, flair: '', hero: '', reqId: id } }, 1);
    expect(s.bonds).toEqual([]);
    s = applyIntent(s, 'p2', { t: 'roll', roll: { label: 'Win over Cinder', how: '', total: 14, die: 20, flair: '', hero: '', reqId: id } }, 2);
    expect(s.bonds).toEqual(['cinder']);
    s = applyDm(s, { t: 'bond', id: 'pip', on: true });
    expect(s.bonds).toEqual(['cinder', 'pip']);
    expect(publicView(s).bonds).toEqual([]);                 // a friend is named to phones only once their face is revealed (reveal.test.ts)
    expect(applyDm(s, { t: 'bond', id: 'pip', on: false }).bonds).toEqual(['cinder']);
    // In the talk each thing they earned is one success, once
    let t = applyDm(s, { t: 'gift', id: 'diary' });
    expect(t.challenge).toMatchObject({ on: true, s: 1 });
    expect(applyDm(t, { t: 'gift', id: 'diary' })).toBe(t);
    t = applyDm(t, { t: 'gift', id: 'cinder' });
    expect(t.challenge.s).toBe(2);
    t = applyDm(t, { t: 'gift', id: 'bram' });
    expect(t.challenge.s).toBe(3);                                       // all three: the talk is won
    // Pip drags a fallen hero clear: nothing to do while everyone stands, then once, and Undo takes it back
    const pip = { t: 'boon' as const, id: 'pip', title: 'Pip to the rescue!', text: 'The fox hauls Wren clear.', effect: 'revive' as const };
    expect(applyDm(s, pip)).toBe(s);
    s = applyDm(s, { t: 'member-hp', id: 'p2', hp: 0 });
    const r = applyDmUndoable(s, pip);
    expect(r.state.members.p2.hp).toBe(1);
    expect(r.state.encounter.list.find(c => c.ref === 'p2')!.hp).toBe(1);
    expect(r.state.beat).toMatchObject({ title: 'Pip to the rescue!' });
    expect(applyDm(applyDm(r.state, { t: 'member-hp', id: 'p2', hp: 0 }), pip).members.p2.hp).toBe(0);   // only once
    const back = undoDm(r.state, r.undo!);
    expect(back.members.p2.hp).toBe(0);
    expect(back.used).toEqual([]);
  });

  it('takes each hero\'s last moment from their player once the ending is showing', () => {
    let s = lastFight();
    const say = (text: string) => applyIntent(s, 'p1', { t: 'epilogue', text }, 9);
    expect(say('Too early.')).toBe(s);                                   // no ending yet
    s = applyDm(s, { t: 'ending', id: 'helped' });
    s = say('  She hangs up her\n sword   and opens a bakery.  ');
    expect(s.members.p1.last).toBe('She hangs up her sword and opens a bakery.');
    expect(publicView(s).members.p1.last).toBe('She hangs up her sword and opens a bakery.');
    expect(say('x'.repeat(400)).members.p1.last).toHaveLength(140);
    expect(applyIntent(s, 'stranger', { t: 'epilogue', text: 'Hello' }, 9)).toBe(s);
  });

  it('says what came of a roll in a few words', () => {
    const r = (o: Partial<Roll>): Roll => ({ id: 'x', who: 'W', hero: '', label: '', how: '', total: 10, die: 20, flair: '', at: 0, ...o });
    expect(outcome(r({}))).toBe('');
    expect(outcome(r({ ok: true }))).toBe('Success');
    expect(outcome(r({ ok: false, dealt: 8 }))).toBe('Failure: 8 damage');
    expect(outcome(r({ kind: 'attack', ok: true }))).toBe('Hit!');
    expect(outcome(r({ kind: 'attack', ok: true, flair: 'Critical hit!', dealt: 12, to: 'Wolf' }))).toBe('Critical hit: 12 damage to Wolf');
    expect(outcome(r({ kind: 'save', ok: true, dealt: 0 }))).toBe('Saved: no damage');
    expect(outcome(r({ kind: 'heal', total: 6, to: 'Moss' }))).toBe('Moss will heal 6');
  });

  it('keeps read-aloud text when the TV follows the fight\'s turns', () => {
    let s = applyDm(setup(), { t: 'narrate', title: '', text: 'The wolves circle.' });
    s = applyDm(s, { t: 'spotlight', s: { kind: 'hero', id: 'Maren Holt' } });
    expect(s.narration?.text).toBe('The wolves circle.');
    expect(applyDm(s, { t: 'spotlight', s: { kind: 'face', id: 'pip' } }).narration).toBeNull();
  });
});
