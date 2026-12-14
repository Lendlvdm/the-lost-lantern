import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseDice, rollExpr } from '../../src/lib/dice';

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
});
