import { describe, it, expect } from 'vitest';
import { freshState, applyIntent, applyDm, applyDmUndoable, undoDm, publicView, mvpWords, type GameState, type Intent } from '../../src/sync/state';
import { keepsakeText } from '../../src/components/keepsake';
import { lostLantern } from '../../src/campaigns/lost-lantern';

const sheet = { cls: 'Fighter', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 13 };
const claim = (s: GameState, id: string, hero: string) =>
  applyIntent(applyIntent(s, id, { t: 'hello', name: id.toUpperCase(), role: 'player' }), id, { t: 'claim', hero, ...sheet } as Intent);
/** Three heroes at the table, and the ending on it. */
const ended = () => applyDm(claim(claim(claim(freshState('lost-lantern', 'R'), 'a', 'Maren Holt'), 'b', 'Moss'), 'c', 'Ember'), { t: 'ending', id: 'helped' });
const vote = (s: GameState, from: string, hero: string) => applyIntent(s, from, { t: 'mvp', hero });

describe('the MVP vote', () => {
  it('opens with the ending, one vote each, never for your own hero, and says how many have voted but never for whom', () => {
    expect(publicView(claim(claim(freshState('lost-lantern', 'R'), 'a', 'Maren Holt'), 'b', 'Moss')).mvp).toBeUndefined();   // no ending yet
    let s = ended();
    expect(publicView(s).mvp).toEqual({ voted: [], voters: 3 });
    expect(vote(s, 'a', 'Maren Holt')).toBe(s);                                          // not for your own hero
    expect(vote(s, 'a', 'Grug Ashfoot')).toBe(s);                                        // nor a hero nobody plays
    s = vote(s, 'a', 'Moss');
    s = vote(s, 'a', 'Ember');                                                           // a change of mind
    s = vote(s, 'b', 'Ember');
    const pub = publicView(s);
    expect(pub.mvp).toEqual({ voted: ['a', 'b'], voters: 3 });
    expect(JSON.stringify(pub)).not.toContain('votes');                                  // the ballot stays on the DM's device
  });
  it('shows the result when the last vote is in, and a tie gives joint MVPs', () => {
    let s = vote(vote(ended(), 'a', 'Moss'), 'b', 'Maren Holt');
    expect(publicView(s).mvp!.result).toBeUndefined();
    s = vote(s, 'c', 'Moss');
    expect(publicView(s).mvp!.result).toEqual({ heroes: ['Moss'], votes: 2 });
    expect(vote(s, 'c', 'Maren Holt')).toBe(s);                                          // closed once shown
    const tie = vote(vote(vote(ended(), 'a', 'Moss'), 'b', 'Ember'), 'c', 'Maren Holt');
    expect(publicView(tie).mvp!.result).toEqual({ heroes: ['Ember', 'Maren Holt', 'Moss'], votes: 1 });
    expect(mvpWords(publicView(tie).mvp!.result!)).toBe('Ember, Maren Holt and Moss, with 1 vote each');
    expect(mvpWords({ heroes: ['Moss'], votes: 2 })).toBe('Moss, with 2 votes');
  });
  it('the DM can show it early, and open it again (each undoable)', () => {
    let s = vote(ended(), 'a', 'Moss');
    const r = applyDmUndoable(s, { t: 'mvp-show', on: true });
    expect(r.undo!.label).toBe('Showed the MVP');
    expect(publicView(r.state).mvp!.result).toEqual({ heroes: ['Moss'], votes: 1 });
    expect(publicView(undoDm(r.state, r.undo!)).mvp!.result).toBeUndefined();
    s = applyDm(r.state, { t: 'mvp-show', on: false });
    expect(publicView(s).mvp!.result).toBeUndefined();
    s = vote(s, 'b', 'Ember');                                                           // the vote goes on, and the earlier vote still counts
    expect(publicView(s).mvp).toEqual({ voted: ['a', 'b'], voters: 3 });
  });
  it('needs two heroes to choose between', () => {
    const solo = applyDm(claim(freshState('lost-lantern', 'R'), 'a', 'Maren Holt'), { t: 'ending', id: 'helped' });
    expect(publicView(solo).mvp).toBeUndefined();
  });
  it('goes into the keepsake once it is shown', () => {
    const s = vote(vote(vote(ended(), 'a', 'Moss'), 'b', 'Maren Holt'), 'c', 'Moss');
    expect(keepsakeText(lostLantern, publicView(s))).toContain('MVP: Moss, with 2 votes');
    expect(keepsakeText(lostLantern, publicView(vote(ended(), 'a', 'Moss')))).not.toContain('MVP');
  });
});
