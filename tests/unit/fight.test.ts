import { describe, it, expect } from 'vitest';
import { freshState, applyIntent, applyDm, applyDmUndoable, undoDm, publicView, deedLines, surrender, reach, outcome, type GameState, type Combatant } from '../../src/sync/state';
import { monsters, encounters, rolls } from '../../src/campaigns/lost-lantern/dm-tools';
import { acts, boons } from '../../src/campaigns/lost-lantern/guide';
import { hpFor } from '../../src/campaigns/scale';
import playSrc from '../../src/views/play.ts?raw';

// The fight rules the owner chose from Adam's PR #35 (issues #18 to #22, and the rest of #15).
const preset = (name: string) => encounters.find(e => e.name === name)!;
/** A monster as the DM's screen puts it in a fight (see addPreset in views/dm.ts). */
const mon = (id: string, key: string, extra: Partial<Combatant> = {}): Combatant => {
  const m = monsters[key], hp = hpFor(m, 5), into = m.react?.becomes ? monsters[m.react.becomes] : undefined;
  const mods = Object.fromEntries([...(m.immune || []).map(t => [t, 0]), ...(m.resist || []).map(t => [t, 0.5]), ...(m.weak || []).map(t => [t, 2])]);
  const rech = Object.fromEntries((m.attacks || []).filter(a => a.recharge).map(a => [a.name, a.recharge!]));
  return { id, name: m.name, kind: 'monster', init: 10, hp, max: hp, ac: m.ac, ref: 'mon:' + key, mods, rech,
    ...(m.react ? { react: into ? { ...m.react, ally: { hp: hpFor(into, 5), ac: into.ac } } : m.react } : {}), ...extra };
};
const table = () => {
  let s = freshState('lost-lantern', 'R');
  s = applyIntent(s, 'p1', { t: 'claim', hero: 'Lark Merriweather', cls: 'Bard', hp: 21, max: 21, temp: 0, ac: 14, cond: '', pp: 11 }, 0);
  s = applyIntent(s, 'p2', { t: 'claim', hero: 'Maren Holt', cls: 'Fighter', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 11 }, 0);
  return applyDm(s, { t: 'enc-add', list: [{ id: 'h-p1', name: 'Lark Merriweather', kind: 'hero', init: 20, hp: 21, max: 21, ac: 14, ref: 'p1' }, { id: 'h-p2', name: 'Maren Holt', kind: 'hero', init: 18, hp: 28, max: 28, ac: 18, ref: 'p2' }] });
};
const whisperFight = (s = table()) => applyDm(applyDm(s, { t: 'enc-add', name: 'The Pale Whisper (Morwen fought, quick)', clock: preset('The Pale Whisper (Morwen fought, quick)').clock, list: [mon('pw', 'whisper'), mon('mf', 'morwenFoe')] }), { t: 'enc-start' });
const get = (s: GameState, id: string) => s.encounter.list.find(c => c.id === id)!;

describe('the Pale Whisper (#18, #15)', () => {
  it('takes half damage from everything until the Hymn, nothing from poison, and has no weakness', () => {
    const w = monsters.whisper;
    expect(w).toMatchObject({ resist: ['*'], immune: ['poison'] });
    expect(w.weak).toBeUndefined();
    expect(w.block).toMatch(/half damage from everything/);
    expect(w.block).not.toMatch(/Vulnerable/);
    expect(w.tip).toMatch(/Half damage from everything until the Hymn/);
  });
  it('hits with Cold Touch for 1d8+3 and Wave of Forgetting for 3d6, and a failed save means Disadvantage on the next attack', () => {
    const [touch, wave] = monsters.whisper.attacks!;
    expect(touch).toMatchObject({ name: 'Cold Touch', hit: 5, dice: '1d8+3' });
    expect(wave).toMatchObject({ name: 'Wave of Forgetting', dice: '3d6', save: { ab: 4, dc: 13, half: true }, recharge: 5, fail: 'Disadvantage on your next attack roll' });
    expect(monsters.whisper.block).toMatch(/10 \(3d6\) psychic, and the target has disadvantage on its next attack roll/);
    // The save goes to the phones; whoever fails is told about the Disadvantage on their own roll, whoever saves isn't
    let s = applyDm(whisperFight(), { t: 'request', label: 'Wave of Forgetting', key: 'save:4', dc: 13, showDC: true, to: ['p1', 'p2'], effect: { dmg: 10, half: true, type: 'psychic', source: 'Wave of Forgetting', fail: wave.fail } });
    const id = s.request!.id;
    s = applyIntent(s, 'p1', { t: 'roll', roll: { label: 'Wave', how: '', total: 4, die: 20, flair: '', hero: '', reqId: id } }, 5);
    s = applyIntent(s, 'p2', { t: 'roll', roll: { label: 'Wave', how: '', total: 18, die: 20, flair: '', hero: '', reqId: id } }, 6);
    const lark = s.rolls.find(r => r.hero === 'Lark Merriweather')!, maren = s.rolls.find(r => r.hero === 'Maren Holt')!;
    expect(lark.note).toBe('Disadvantage on your next attack roll');
    expect(maren.note).toBeUndefined();
    expect(outcome({ ...lark, dealt: 10 })).toBe('Failure: 10 damage (Disadvantage on your next attack roll)');
  });
  it('the Hymn: a card on every screen, the Wave ready again, its row names the singer, and the light never finishes it', () => {
    let s = applyDm(whisperFight(), { t: 'enc-used', id: 'pw', name: 'Wave of Forgetting' });
    expect(get(s, 'pw').used).toEqual(['Wave of Forgetting']);
    s = applyDm(s, { t: 'request', label: 'Sing the Hymn', key: 'skill:Performance', dc: 13, showDC: false, to: 'all', flag: 'hymn' });
    s = applyIntent(s, 'p1', { t: 'roll', roll: { label: 'Sing the Hymn', how: '', total: 17, die: 20, flair: '', hero: '', reqId: s.request!.id } }, 7);
    const pw = get(s, 'pw');
    expect(pw).toMatchObject({ lit: true, used: [], note: 'Goes for Lark Merriweather next', mods: { poison: 0 } });
    expect(s.beat).toMatchObject({ title: 'The Whisper unravels' });
    expect(publicView(s).beat).toMatchObject({ title: 'The Whisper unravels' });
    expect(JSON.stringify(publicView(s).encounter)).not.toMatch(/Goes for/);             // who it goes for is the DM's
    // The ending will name the singer; the words travel only now, never with the fight before it happens
    expect(deedLines(publicView(s))).toEqual(['Lark Merriweather sang the Keeper\'s Hymn and relit the lantern.']);
    expect(JSON.stringify(publicView(whisperFight()))).not.toMatch(/relit the lantern|Keeper/);
    // Full damage now: 9 is 9
    const hit = applyDm(s, { t: 'attack', attacker: 'h-p1', target: 'pw', name: 'Rapier', total: 20, nat: 15, how: '', dmg: 9, crit: 18, type: 'piercing' });
    expect(hit.pending[0].amount).toBe(9);
    // The light brings it to 1, never to 0
    let low = applyDm(s, { t: 'enc-hp', id: 'pw', hp: 3 });
    while (low.encounter.list[low.encounter.turn].id !== 'pw') low = applyDm(low, { t: 'enc-next' });
    low = applyDm(low, { t: 'enc-turn', id: 'pw', burn: { amount: 15, how: '2d10' } });
    expect(get(low, 'pw').hp).toBe(1);
  });
  it('leaves a monster at 0 hit points alone when the moment comes', () => {
    const s = applyDm(applyDm(whisperFight(), { t: 'enc-hp', id: 'pw', hp: 0 }), { t: 'enc-lit', flag: 'hymn', by: 'Lark Merriweather' });
    expect(get(s, 'pw').lit).toBeUndefined();
    expect(s.beat).toBeNull();
  });
  it('Undo of the Hymn takes back its card, the flame and the memory of it', () => {
    const r = applyDmUndoable(whisperFight(), { t: 'enc-lit', flag: 'hymn' });
    expect(r.state.beat).toMatchObject({ title: 'The Whisper unravels' });
    expect(r.undo!.keys).toEqual(expect.arrayContaining(['beat', 'happened']));
    const back = undoDm(r.state, r.undo!);
    expect(back.beat).toBeNull();
    expect(back.happened).toBeUndefined();
    expect(r.state.deeds).toEqual([{ flag: 'hymn', by: '', text: 'The heroes sang the Keeper\'s Hymn together and relit the lantern.' }]);
    expect(back.deeds).toBeUndefined();
    expect(get(back, 'pw').lit).toBeUndefined();
    expect(back.encounter.clock!.lit).toBeUndefined();
  });
  it('a Hymn sung before the Whisper joins still counts once it does', () => {
    // The full fight: Morwen first. The Hymn is sung while she fights; the Whisper then tears free
    let s = applyDm(applyDm(table(), { t: 'enc-add', name: 'Morwen fights (full)', list: [mon('mf', 'morwenFoe')] }), { t: 'enc-start' });
    s = applyDm(s, { t: 'enc-lit', flag: 'hymn' });
    expect(s.happened).toEqual(['hymn']);
    expect('happened' in publicView(s)).toBe(false);                                     // the DM's own memory
    const full = preset('The Whisper tears free (full)');
    s = applyDm(s, { t: 'enc-add', name: full.name, clock: full.clock, list: [mon('pw', 'whisper'), mon('w1', 'wolf'), mon('w2', 'wolf')] });
    expect(get(s, 'pw')).toMatchObject({ lit: true, mods: { poison: 0 } });
    expect(s.encounter.clock).toMatchObject({ lit: true });
    expect(s.beat).toMatchObject({ title: 'The Whisper unravels' });
  });
  it('a singer before the Whisper joins is the one the ending names once it does', () => {
    let s = applyDm(applyDm(table(), { t: 'enc-add', name: 'Morwen fights (full)', list: [mon('mf', 'morwenFoe')] }), { t: 'enc-start' });
    s = applyDm(s, { t: 'enc-lit', flag: 'hymn', by: 'Maren Holt' });
    expect(deedLines(s)).toEqual([]);                                                    // no words yet: nothing has said what it is
    const full = preset('The Whisper tears free (full)');
    s = applyDm(s, { t: 'enc-add', name: full.name, clock: full.clock, list: [mon('pw', 'whisper'), mon('w1', 'wolf'), mon('w2', 'wolf')] });
    expect(deedLines(publicView(s))).toEqual(['Maren Holt sang the Keeper\'s Hymn and relit the lantern.']);
    // …and it lasts to the end, past the next act
    expect(deedLines(applyDm(s, { t: 'act', act: 5 }))).toEqual(['Maren Holt sang the Keeper\'s Hymn and relit the lantern.']);
  });
});

describe('the flame (#19)', () => {
  it('counts down without making the Whisper bolder, and hints after round 2, on the DM\'s device only', () => {
    const k = preset('The Whisper tears free (full)').clock!;
    expect(k).toMatchObject({ max: 5, flag: 'hymn', hintAfter: 2, ally: { key: 'morwen', text: 'The Hymn! Bram used to sing it!' } });
    expect(k.outText).not.toMatch(/bold|Advantage/i);
    const s = whisperFight();
    expect(s.encounter.clock).toMatchObject({ hintAfter: 2, hint: { who: 'The flame, in Bram\'s voice' }, ally: { who: 'Morwen Vell' } });
    const pub = publicView(s).encounter.clock!;
    expect(pub).toMatchObject({ name: k.name, v: 5, max: 5 });
    expect(Object.keys(pub)).not.toEqual(expect.arrayContaining(['hint']));
    expect('hint' in pub || 'ally' in pub || 'hintAfter' in pub).toBe(false);
  });
});

describe('Morwen (#20, #21)', () => {
  it('as a foe has 22 HP and AC 12, never dies, and can be talked round', () => {
    expect(monsters.morwenFoe).toMatchObject({ hp: 22, ac: 12, react: { flag: 'turn', becomes: 'morwen' } });
    expect(monsters.morwenFoe.block).toMatch(/She never dies/);
    expect(monsters.morwen).toMatchObject({ hp: 33, ac: 13, mercy: { name: 'Lantern\'s Mercy', dice: '2d8+2', range: 30 }, blow: { label: 'Morwen takes a blow' } });
    // The DM's roll counts on the talk, like the phones' Talk her round (#49): at 3 successes she turns
    expect(rolls.find(r => r.label === 'Talk her round mid-fight')).toMatchObject({ tally: true, dc: 13 });
  });
  it('turned by the talk (a phone, a gift or the DM\'s +), she gets the ally\'s block, hit points and AC all the same', () => {
    const talk = { label: 'Talk her round', key: 'best:Persuasion,Insight', dc: 13 };
    let s = applyDm(table(), { t: 'chal', on: true, s: 0, f: 3, need: 3 });              // the talk failed
    s = applyDm(applyDm(s, { t: 'enc-add', list: [mon('pw', 'whisper'), { ...mon('mf', 'morwenFoe'), talk }] }), { t: 'enc-start' });
    s = applyDm(s, { t: 'enc-hp', id: 'mf', hp: 18 });                                   // 4 taken
    s = applyDm(s, { t: 'chal', s: 3 });
    expect(get(s, 'mf')).toMatchObject({ kind: 'ally', ref: 'mon:morwen', hp: 29, max: 33, ac: 13 });
    expect(get(s, 'mf').talk).toBeUndefined();
    expect(monsters.morwen).toMatchObject({ mercy: { range: 30 }, blow: {} });              // her row's Mercy and Blow come from mon:morwen
    expect(s.beat).toMatchObject({ title: 'Morwen turns!' });
  });
  it('talked round mid-fight, she takes the ally\'s 33 HP and AC 13, less what she has taken, and every screen is told', () => {
    let s = applyDm(whisperFight(), { t: 'enc-hp', id: 'mf', hp: 12 });            // 10 taken
    s = applyDm(s, { t: 'request', label: 'Talk her round mid-fight', key: 'best:Persuasion,Insight', dc: 13, showDC: false, to: ['p2'], flag: 'turn' });
    s = applyIntent(s, 'p2', { t: 'roll', roll: { label: 'Talk her round', how: '', total: 15, die: 20, flair: '', hero: '', reqId: s.request!.id } }, 9);
    const m = get(s, 'mf');
    expect(m).toMatchObject({ kind: 'ally', ref: 'mon:morwen', hp: 23, max: 33, ac: 13 });
    expect(m.react).toBeUndefined();
    expect(s.beat).toMatchObject({ title: 'Morwen turns!' });
    expect(get(s, 'pw').lit).toBeUndefined();                                        // the Whisper doesn't answer to it
    // Undo (from the DM's tap) takes her back, and the card with her
    const r = applyDmUndoable(whisperFight(), { t: 'enc-lit', flag: 'turn' });
    expect(get(r.state, 'mf')).toMatchObject({ kind: 'ally', hp: 33, max: 33, ac: 13 });
    const back = undoDm(r.state, r.undo!);
    expect(get(back, 'mf')).toMatchObject({ kind: 'monster', hp: 22, ac: 12 });
    expect(back.beat).toBeNull();
  });
  it('Lantern\'s Mercy heals the heroes it reaches, gets anyone at 0 up, once, and one Undo takes it all back', () => {
    let s = applyDm(table(), { t: 'enc-add', list: [mon('mo', 'morwen', { kind: 'ally' })] });
    s = applyDm(applyDm(s, { t: 'member-hp', id: 'p1', hp: 0 }), { t: 'member-hp', id: 'p2', hp: 10 });
    const r = applyDmUndoable(s, { t: 'mercy', id: 'mo', title: 'Lantern\'s Mercy', text: 'Not today.', amount: 9, to: ['p1'] });
    expect(r.state.members.p1.hp).toBe(9);                                           // up from 0
    expect(r.state.members.p2.hp).toBe(10);                                          // out of reach: left alone
    expect(get(r.state, 'h-p1').hp).toBe(9);
    expect(r.state.beat).toMatchObject({ title: 'Lantern\'s Mercy' });
    expect(applyDm(r.state, { t: 'mercy', id: 'mo', title: 'x', text: 'x', amount: 9, to: ['p2'] })).toBe(r.state);   // once a fight
    const both = applyDm(s, { t: 'mercy', id: 'mo', title: 'L', text: 'T', amount: 30, to: ['p1', 'p2'] });
    expect([both.members.p1.hp, both.members.p2.hp]).toEqual([21, 28]);             // never past full
    const back = undoDm(r.state, r.undo!);
    expect([back.members.p1.hp, back.members.p2.hp]).toEqual([0, 10]);
    expect(back.used).not.toContain('boon:mercy:mo');
    expect(back.beat).toBeNull();
  });
  it('works out who is within 30 ft from the battle map when it is on, and leaves it to the DM otherwise', () => {
    const s = applyDm(table(), { t: 'enc-add', list: [mon('mo', 'morwen', { kind: 'ally' })] });
    expect(reach(s, 'mo')).toEqual({ 'h-p1': null, 'h-p2': null });                   // the map isn't on the table yet
    const map = (show: boolean, pos: Record<string, { x: number; y: number }>) => ({ ...s, battle: { show, pos } }) as GameState;
    expect(reach(map(true, { mo: { x: 0, y: 0 }, p1: { x: 20, y: 15 }, p2: { x: 40, y: 0 } }), 'mo')).toEqual({ 'h-p1': 20, 'h-p2': 40 });   // the map's grid rule: diagonals count 5 ft
    expect(reach(map(true, { mo: { x: 0, y: 0 }, p1: { x: 20, y: 15 } }), 'mo')).toEqual({ 'h-p1': 20, 'h-p2': null });   // Maren has no place
    expect(reach(map(false, { mo: { x: 0, y: 0 }, p1: { x: 20, y: 15 } }), 'mo')).toEqual({ 'h-p1': null, 'h-p2': null }); // map not on
    expect(reach(map(true, { p1: { x: 20, y: 15 } }), 'mo')).toEqual({ 'h-p1': null, 'h-p2': null });                      // she has no place
  });
});

describe('the last fight, whichever way the talk went (#21)', () => {
  it('has a fight for Morwen helping, and a Quick and a Full one for the talk failing, with 3 wolves in all', () => {
    const make = (name: string) => preset(name).make(5);
    expect(make('The Pale Whisper (Morwen helped)')).toEqual([{ key: 'whisper', count: 1 }, { key: 'wolf', count: 2 }, { key: 'morwen', count: 1, ally: true }]);
    expect(make('The Pale Whisper (Morwen fought, quick)')).toEqual([{ key: 'whisper', count: 1 }, { key: 'morwenFoe', count: 1 }]);
    expect(make('Morwen fights (full)')).toEqual([{ key: 'morwenFoe', count: 1 }]);
    expect(make('The Whisper tears free (full)')).toEqual([{ key: 'whisper', count: 1 }, { key: 'wolf', count: 2 }]);
    expect(encounters.filter(e => e.act === 4).map(e => e.name)).toHaveLength(4);
    expect(encounters.some(e => e.name === 'The Pale Whisper' || /if the talk fails/.test(e.name))).toBe(false);
    // The guide's step offers both, and the talk card's Quick and Full buttons point at real fights (views/dm.ts)
    const fail = acts[3].steps.find(s => /If they fail/.test(s.title))!;
    expect(fail.actions).toEqual([{ do: 'fight', name: 'The Pale Whisper (Morwen fought, quick)' }, { do: 'fight', name: 'Morwen fights (full)' }]);
  });
  it('lets each friend help once in any of the Whisper\'s fights (#22)', () => {
    for (const f of ['The Pale Whisper (Morwen helped)', 'The Pale Whisper (Morwen fought, quick)', 'The Whisper tears free (full)'])
      expect(boons.filter(b => b.fight === f).map(b => b.id), f).toEqual(['cinder', 'pip']);
    expect(acts[3].steps.map(s => s.title)).toEqual(expect.arrayContaining(['Friends to the rescue', 'The Whisper unravels', 'Too hard or too easy?']));
    expect(acts[3].steps.some(s => (s.notes || []).some(n => n.warn && /Running late\?/.test(n.html)))).toBe(true);
  });
});

describe('the pack (#15)', () => {
  it('has a leader, and the rest flee as soon as it drops', () => {
    const p = preset('The silver-eyed wolves');
    expect(p.make(5)).toEqual([{ key: 'wolf', count: 3 }, { key: 'leader', count: 1, lead: true }]);
    expect(p.surrender).toMatchObject({ at: 0.5, title: 'The wolves flee!' });
    const wolf = (id: string, lead = false) => mon(id, lead ? 'leader' : 'wolf', lead ? { lead: true } : {});
    let s = applyDm(freshState('lost-lantern', 'R'), { t: 'enc-add', name: p.name, giveUp: p.surrender, list: [wolf('w1'), wolf('w2'), wolf('w3'), wolf('pl', true)] });
    s = applyDm(s, { t: 'enc-start' });
    expect(JSON.stringify(publicView(s))).not.toMatch(/"lead"/);                   // who leads isn't sent to the table
    expect(surrender(applyDm(s, { t: 'enc-hp', id: 'w1', hp: 0 })).undo).toBeNull();   // one of four down: they fight on
    const r = surrender(applyDm(s, { t: 'enc-hp', id: 'pl', hp: 0 }));                // the leader drops: they run
    expect(r.state.yielded).toMatchObject({ title: 'The wolves flee!' });
    expect(r.state.encounter.list).toEqual([]);
  });
});

describe('nobody dies tonight', () => {
  it('says so in How to play on Me, and the 0 hit points rule', () => {
    const how = playSrc.slice(playSrc.indexOf('mehow'), playSrc.indexOf('</details>', playSrc.indexOf('mehow')));
    expect(how).toMatch(/<b>At 0 hit points<\/b> you're unconscious, not dead/);
    expect(how).toMatch(/Nobody dies tonight: 3 failures and you're out cold until the fight ends/);
    const all = JSON.stringify(acts);
    expect(all).toMatch(/Nobody dies tonight/);
    expect(all).not.toMatch(/about to die/);
  });
});
