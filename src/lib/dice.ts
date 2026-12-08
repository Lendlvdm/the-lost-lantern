import { rand } from './store';
export type Mode = 'n' | 'a' | 'd';
export interface DiceResult { die: number; mode: Mode; mod: number; rolls: number[]; kept: number; total: number; how: string; flair: string; }
export const d = (n: number) => 1 + rand(n);
/** Same maths and wording as the artifact's roller. */
export function rollDice(die: number, mode: Mode, mod: number, count = 1): DiceResult {
  let rolls: number[], kept: number, how: string;
  if (die === 20 && mode !== 'n' && count === 1) {
    const a = d(20), b = d(20); kept = mode === 'a' ? Math.max(a, b) : Math.min(a, b);
    rolls = [a, b]; how = `d20 rolled ${a} and ${b}, kept ${kept}`;
  } else {
    rolls = Array.from({ length: Math.max(1, count) }, () => d(die)); kept = rolls.reduce((s, x) => s + x, 0);
    how = count > 1 ? `${count}d${die} rolled ${rolls.join(' + ')}` : `d${die} rolled ${kept}`;
  }
  const total = kept + mod;
  how += mod ? (mod > 0 ? `, plus ${mod}` : `, minus ${-mod}`) : '';
  const flair = die === 20 && count === 1 && kept === 20 ? 'Natural 20! Something amazing happens.' : die === 20 && count === 1 && kept === 1 ? 'Natural 1. Oh no.' : '';
  return { die, mode, mod, rolls, kept, total, how, flair };
}
/** Parse "2d6+3", "d20", "1d8 + 2" into a roll. */
export function rollExpr(expr: string) {
  const m = expr.replace(/\s+/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  if (!m) return null;
  return rollDice(+m[2], 'n', m[3] ? +m[3] : 0, m[1] ? +m[1] : 1);
}
