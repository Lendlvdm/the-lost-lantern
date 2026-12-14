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
/**
 * Read typed dice: "2d6+3", "d20", "1d8 - 1", "3d6". One kind of die and an optional bonus; null for anything
 * else. Capped at 10 dice of up to d100 so the roll's wording fits the table's roll list.
 */
export function parseDice(expr: string) {
  const m = expr.replace(/\s+/g, '').replace(/[−–]/g, '-').match(/^(\d{0,2})d(\d{1,3})([+-]\d{1,2})?$/i);
  if (!m) return null;
  const n = m[1] ? +m[1] : 1, die = +m[2], mod = m[3] ? +m[3] : 0;
  return n >= 1 && n <= 10 && die >= 2 && die <= 100 ? { n, die, mod } : null;
}
/** Roll typed dice (see parseDice). Advantage only applies to a single d20. */
export function rollExpr(expr: string, mode: Mode = 'n') {
  const p = parseDice(expr);
  return p ? rollDice(p.die, mode, p.mod, p.n) : null;
}

/**
 * Damage for an attack: the dice (plus any extra dice), plus a flat bonus. Also rolls the extra dice a
 * critical hit adds (every die again), so the caller has both totals and picks one once the hit is known.
 */
export function rollDamage(dice: string[], plus: number) {
  const parse = (x: string) => { const m = x.replace(/\s+/g, '').match(/^(\d*)d(\d+)$/i); return m ? { n: m[1] ? +m[1] : 1, die: +m[2] } : null; };
  const sets = dice.map(parse).filter(Boolean) as { n: number; die: number }[];
  const rollSet = () => sets.map(s => Array.from({ length: s.n }, () => d(s.die)));
  const a = rollSet(), b = rollSet();
  const sum = (r: number[][]) => r.flat().reduce((t, x) => t + x, 0);
  const normal = Math.max(0, sum(a) + plus), crit = Math.max(0, sum(a) + sum(b) + plus);
  const expr = sets.map(s => `${s.n}d${s.die}`).join(' + ') + (plus ? (plus > 0 ? ` + ${plus}` : ` − ${-plus}`) : '');
  return { normal, crit, expr, how: `${expr}: rolled ${a.flat().join(', ')}${plus ? (plus > 0 ? `, plus ${plus}` : `, minus ${-plus}`) : ''}` };
}
