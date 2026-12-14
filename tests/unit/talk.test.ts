import { describe, it, expect } from 'vitest';
import { freshState, applyIntent, applyDm, applyDmUndoable, undoDm, publicView, talkOpen, rollCap, type GameState, type Combatant } from '../../src/sync/state';
import { talkLine } from '../../src/views/talk-lines';
import { talk } from '../../src/campaigns/lost-lantern/guide';

// Talking Morwen round mid-fight from the phones (#16): the DM's device checks each try and counts it on the talk.
const claim = (s: GameState, id: string, hero: string) =>
  applyIntent(s, id, { t: 'claim', hero, name: 'P', cls: '', hp: 20, max: 20, temp: 0, ac: 14, cond: '', pp: 12 });
const r = talk.round;
const morwen = (over: Partial<Combatant> = {}): Combatant =>
  ({ id: 'mw', name: 'Morwen Vell', kind: 'monster', init: 15, hp: 33, max: 33, ac: 13, ref: 'mon:morwen', talk: { label: r.label, key: r.key, dc: r.dc, beat: r.beat }, ...over });
/** A fight with Morwen hostile, Lark (a) on her turn and Maren (b) waiting; the talk failed 3 to `s` before it. */
function fight(s0 = 0, m: Partial<Combatant> = {}) {
  let s = claim(claim(freshState('lost-lantern', 'R'), 'a', 'Lark Merriweather'), 'b', 'Maren Holt');
  s = applyDm(s, { t: 'talk', label: 'Talk to Morwen', need: 3 });
  s = applyDm(s, { t: 'chal', s: s0, f: 3 });
  s = applyDm(s, { t: 'enc-add', list: [
    { id: 'h-a', name: 'Lark Merriweather', kind: 'hero', init: 20, hp: 20, max: 20, ac: 13, ref: 'a' },
    morwen(m),
    { id: 'h-b', name: 'Maren Holt', kind: 'hero', init: 5, hp: 20, max: 20, ac: 18, ref: 'b' }
  ] });
  return applyDm(s, { t: 'enc-start' });
}
const say = (s: GameState, from: string, total: number, target = 'mw', rid = 'r' + total) => applyIntent(s, from, { t: 'talk-round', rid, target, total, how: `d20 + bonus = ${total}` });
const her = (s: GameState) => s.encounter.list.find(c => c.id === 'mw')!;

describe('talking her round mid-fight, from a phone', () => {
  it('offers it on the phones while she is hostile and the talk can still turn her', () => {
    const s = fight();
    expect(talkOpen(s)).toBe(true);
    expect(publicView(s).encounter.list.find(c => c.id === 'mw')!.talk).toEqual({ label: 'Talk her round', key: 'best:Persuasion,Insight' });
    expect(JSON.stringify(publicView(s))).not.toContain('"dc":13');                 // the DC stays on the DM's device
    // Not once she is down
    expect(publicView(applyDm(s, { t: 'enc-hp', id: 'mw', hp: 0 })).encounter.list.find(c => c.id === 'mw')!.talk).toBeUndefined();
  });

  it('counts a success on the talk and uses up the hero\'s action', () => {
    const s = say(fight(), 'a', 15);
    expect(s.challenge).toMatchObject({ s: 1, f: 3 });
    expect(s.rolls[0]).toMatchObject({ hero: 'Lark Merriweather', label: 'Talk her round: Morwen Vell', total: 15, dc: 13, ok: true });
    expect(s.encounter.spent).toMatchObject({ actions: 1, talked: true });
    expect(her(s).kind).toBe('monster');                                            // not yet: one success of three
  });

  it('counts a failure too, without ending anything', () => {
    const s = say(fight(), 'a', 8);
    expect(s.challenge).toMatchObject({ s: 0, f: 4 });
    expect(s.rolls[0].ok).toBe(false);
    expect(talkOpen(s)).toBe(true);
  });

  it('turns her into an ally when the successes reach what the talk needs, and every screen says so', () => {
    let s = fight(2);
    s = say(s, 'a', 14);
    expect(s.challenge).toMatchObject({ s: 3, f: 3 });
    expect(her(s)).toMatchObject({ kind: 'ally', hp: 33 });
    expect(her(s).talk).toBeUndefined();
    expect(s.beat).toMatchObject({ title: 'Morwen turns!' });
    expect(talkOpen(s)).toBe(false);
    expect(publicView(s).encounter.list.find(c => c.id === 'mw')).toMatchObject({ kind: 'ally' });
    expect(publicView(s).encounter.list.find(c => c.id === 'mw')!.talk).toBeUndefined();
  });

  it('turns her when an earned success left unused is counted mid-fight, and Undo puts her back', () => {
    let s = fight(2);
    s = applyDm(s, { t: 'reveal', key: 'item:message', on: true });
    const u = applyDmUndoable(s, { t: 'gift', id: 'bram' });
    expect(her(u.state).kind).toBe('ally');
    expect(u.undo).toMatchObject({ label: 'Morwen turns!' });
    const back = undoDm(u.state, u.undo!);
    expect(her(back).kind).toBe('monster');
    expect(back.challenge.s).toBe(2);
  });

  it('caps the roll at what the hero\'s sheet could make: a total of 99 does not turn her', () => {
    const cap = rollCap('Lark Merriweather', r.key);
    expect(cap).toBe(27);                                                           // a natural 20, plus Persuasion +7
    expect(rollCap('Maren Holt', r.key)).toBe(21);                                  // Insight +1
    const s = say(fight(0), 'a', 99);
    expect(s.rolls[0].total).toBe(cap);
    expect(s.challenge.s).toBe(1);                                                  // one success, never the whole talk
    expect(her(s).kind).toBe('monster');
    expect(say(fight(0), 'a', -50).rolls[0].total).toBe(-10);
  });

  describe('refuses', () => {
    it('when it is not the hero\'s turn', () => {
      const s = fight();
      expect(say(s, 'b', 15)).toBe(s);
      expect(say(s, 'zz', 15)).toBe(s);                                             // nobody at the table
    });
    it('before the fight has started', () => {
      const s = applyDm(fight(), { t: 'enc-end' });
      expect(say(s, 'a', 15)).toBe(s);
    });
    it('when the hero has used their action', () => {
      const s = applyIntent(fight(), 'a', { t: 'attack', rid: 'x', name: 'Vicious Mockery', target: 'mw', total: 0, nat: 0, how: '', dmg: 2, crit: 2, type: 'psychic', save: { ab: 4, dc: 13, half: false } });
      expect(s.encounter.spent?.actions).toBe(1);
      expect(say(s, 'a', 15)).toBe(s);
    });
    it('a second talk in the same turn, even with an extra action', () => {
      let s = say(fight(), 'a', 15);
      s = applyDm(s, { t: 'enc-extra' });
      expect(say(s, 'a', 16, 'mw', 'again')).toBe(s);
      // …but the next turn it is free again
      for (let k = 0; k < 3; k++) s = applyDm(s, { t: 'enc-next' });                // Morwen, Maren, then Lark's next round
      expect(s.encounter.list[s.encounter.turn].ref).toBe('a');
      expect(say(s, 'a', 16, 'mw', 'next').challenge.s).toBe(2);
    });
    it('when she is hidden, down, or not one who can be talked round', () => {
      expect(say(fight(0, { hidden: true }), 'a', 15).challenge.s).toBe(0);
      expect(say(fight(0, { hp: 0 }), 'a', 15).challenge.s).toBe(0);
      expect(say(fight(0, { talk: undefined }), 'a', 15).challenge.s).toBe(0);
      expect(say(fight(), 'a', 15, 'h-b').challenge.s).toBe(0);                     // a hero is no target
      expect(say(fight(), 'a', 15, 'nobody').challenge.s).toBe(0);
    });
    it('once she has turned', () => {
      const s = say(fight(2), 'a', 15);
      const t = applyDm(applyDm(s, { t: 'enc-next' }), { t: 'enc-next' });
      expect(say(t, 'b', 15, 'mw', 'late')).toBe(t);
    });
    it('once the talk was won before the fight (she fights beside them already)', () => {
      let s = fight(0, { kind: 'ally' });
      s = applyDm(s, { t: 'chal', s: 3, f: 0 });
      expect(talkOpen(s)).toBe(false);
      expect(say(s, 'a', 15)).toBe(s);
    });
  });
});

describe('what Morwen says to each count', () => {
  const ch = (s: number, f = 0) => ({ s, f, need: 3 });
  const none = () => false, bram = (id: string) => id === 'bram';
  it('says "Bram said that?" only when Bram\'s message is counted', () => {
    // No message: the first success has her first line, the second nothing new, the third her last
    expect(talkLine(ch(1), 's', talk, none)).toBe(talk.success[0]);
    expect(talkLine(ch(2), 's', talk, none)).toBe('');
    expect(talkLine(ch(3), 's', talk, none)).toBe(talk.success[1]);
    expect([1, 2, 3].map(n => talkLine(ch(n), 's', talk, none))).not.toContain(talk.giftLines.bram);
    // The message counted second: her answer to it, in place of the next
    expect(talkLine(ch(2), 's', talk, bram, 'bram')).toBe('Bram said that? He… he kept my place?');
    // …or first, and her first line follows on the next success
    expect(talkLine(ch(1), 's', talk, bram, 'bram')).toBe(talk.giftLines.bram);
    expect(talkLine(ch(2), 's', talk, bram)).toBe(talk.success[0]);
    // A message that settles the talk gets her last line, as any settling count does
    expect(talkLine(ch(3), 's', talk, bram, 'bram')).toBe(talk.success[1]);
  });
  it('answers each failure in order, the third with her last, and says nothing new mid-fight', () => {
    expect([1, 2, 3].map(n => talkLine(ch(0, n), 'f', talk, none))).toEqual(talk.failure);
    expect(talkLine(ch(0, 4), 'f', talk, none)).toBe('');
    expect(talkLine(ch(1, 2), null, talk, none)).toBe('');                          // a count taken back
  });
});

describe('Bram\'s message in the talk', () => {
  it('counts as earned only once the DM has shown it', async () => {
    const { earnedGifts } = await import('../../src/sync/state');
    const { secrets } = await import('../../src/campaigns/lost-lantern/dm-content');
    const { gifts } = await import('../../src/campaigns/lost-lantern/guide');
    let s = applyDm(freshState('lost-lantern', 'R'), { t: 'act', act: 4 });
    expect(earnedGifts(secrets, s, gifts)).toEqual([]);                             // not by itself, whatever the act
    s = applyDm(s, { t: 'reveal', key: 'item:message', on: true });                 // The quest: Show Bram's message
    expect(earnedGifts(secrets, s, gifts)).toEqual(['bram']);
  });
});
