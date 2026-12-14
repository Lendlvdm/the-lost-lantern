import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseDice, rollExpr, type DiceResult } from '../../src/lib/dice';
import { freshState, applyIntent, type GameState } from '../../src/sync/state';

// Every die comes up as `n` (crypto is where the app gets its randomness): the die shows n % sides + 1.
const fix = (n: number) => vi.spyOn(crypto, 'getRandomValues').mockImplementation(a => { (a as Uint32Array)[0] = n; return a; });
afterEach(() => vi.restoreAllMocks());

describe('typed dice', () => {
  it('reads how many, the die and the bonus', () => {
    expect(parseDice('2d6+3')).toEqual({ n: 2, die: 6, mod: 3 });
    expect(parseDice('d20')).toEqual({ n: 1, die: 20, mod: 0 });
    expect(parseDice('1d8 - 1')).toEqual({ n: 1, die: 8, mod: -1 });
    expect(parseDice('3d6')).toEqual({ n: 3, die: 6, mod: 0 });
    expect(parseDice(' D12+0 ')).toEqual({ n: 1, die: 12, mod: 0 });
    expect(parseDice('d8−1')).toEqual({ n: 1, die: 8, mod: -1 });       // a typographic minus, as some keyboards type it
  });
  it('rejects anything that is not one kind of die and a bonus', () => {
    for (const junk of ['', ' ', 'abc', '2d', 'd', '6', '+3', '2d6+', '2d6++3', '2d6+3+1', '2d6+1d4', '2x6', 'd6d6', '-d6', '1.5d6', '2d6*2', 'd20 adv'])
      expect(parseDice(junk), JSON.stringify(junk)).toBeNull();
  });
  it('keeps to dice a table can roll', () => {
    expect(parseDice('0d6')).toBeNull();
    expect(parseDice('d0')).toBeNull();
    expect(parseDice('d1')).toBeNull();
    expect(parseDice('11d6')).toBeNull();
    expect(parseDice('d1000')).toBeNull();
    expect(parseDice('d6+100')).toBeNull();
    expect(parseDice('10d100-99')).toEqual({ n: 10, die: 100, mod: -99 });
  });
  it('rolls each die and adds the bonus', () => {
    fix(3);                                                               // every d6 shows 4
    const r = rollExpr('2d6+3')!;
    expect(r.rolls).toEqual([4, 4]);
    expect(r.total).toBe(11);
    expect(r.how).toBe('2d6 rolled 4 + 4, plus 3');
    expect(rollExpr('d8 - 1')!.how).toBe('d8 rolled 4, minus 1');
    expect(rollExpr('nonsense')).toBeNull();
  });
  it('rolls a typed d20 with advantage, but never several dice', () => {
    fix(14);
    expect(rollExpr('d20+2', 'a')!.how).toBe('d20 rolled 15 and 15, kept 15, plus 2');
    expect(rollExpr('3d6', 'a')!.rolls).toHaveLength(3);
  });
  it('lets the DM\'s Quick dice roll more dice than a player can', () => {
    expect(parseDice('12d6')).toBeNull();
    expect(parseDice('12d6', 40)).toEqual({ n: 12, die: 6, mod: 0 });
    expect(parseDice('40d6+5', 40)).toEqual({ n: 40, die: 6, mod: 5 });
    expect(parseDice('41d6', 40)).toBeNull();
    expect(rollExpr('12d6', 'n', 40)!.rolls).toHaveLength(12);
  });
  it('never counts several d20s as a natural 20 or 1, or as the table\'s best roll', () => {
    // A phone sends a typed roll the way any roll from the Book tab goes (player.ts onRoll).
    const send = (s: GameState, r: DiceResult) => applyIntent(s, 'a', { t: 'roll', roll: { label: '', how: r.how, total: r.total, die: r.die, flair: r.flair, hero: '' } });
    let s = applyIntent(freshState('x', 'R'), 'a', { t: 'claim', hero: 'Maren Holt', name: 'P', cls: 'Fighter', hp: 28, max: 28, temp: 0, ac: 18, cond: '', pp: 13 });
    fix(19);                                                              // every d20 shows 20
    s = send(s, rollExpr('3d20+2')!);
    fix(0);                                                               // every d20 shows 1
    const two = rollExpr('2d20')!;
    expect(two.die).toBe(0);                                              // sent as die 0, like damage rolls
    s = send(s, two);
    expect(s.rolls[0].die).not.toBe(20);
    expect(s.recap).toMatchObject({ rolls: 2, nat20: 0, nat1: 0, top: null });
    expect(s.rolls.every(r => !r.flair)).toBe(true);
    fix(19);
    s = send(s, rollExpr('d20+2')!);                                     // one d20 still counts
    expect(s.recap).toMatchObject({ rolls: 3, nat20: 1, top: { hero: 'Maren Holt', label: '', total: 22 } });
  });
});

describe('real dice', () => {
  it('uses the number rolled at the table and adds the bonus; with real dice off, the app rolls', async () => {
    const { rollDice, rollDamage, askDice } = await import('../../src/lib/dice');
    const r = rollDice(20, 'a', 4, 1, 20);
    expect([r.kept, r.total, r.flair !== '', /rolled 20 at the table, with Advantage, plus 4/.test(r.how)]).toEqual([20, 24, true, true]);
    expect(rollDamage(['1d6'], 2, 5)).toMatchObject({ normal: 7, crit: 12 });   // a crit counts the dice twice
    const app = await askDice(20, 'n', 0);                                       // no page here, so real dice are off
    expect(app!.kept).toBeGreaterThanOrEqual(1);
  });
});
