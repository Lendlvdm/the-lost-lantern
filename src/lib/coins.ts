/** Money as a character sheet keeps it: gold, silver and copper pieces. 10 copper make a silver, 10 silver a gold. */
export interface Coins { gp: number; sp: number; cp: number }
/** A price, or a sum of money handed out: any of the three coins (left out: none). */
export type Price = Partial<Coins>;

const n = (v: unknown) => { const x = Math.floor(Number(v)); return Number.isFinite(x) ? Math.max(0, Math.min(99999, x)) : 0; };
/** Whole, non-negative coins, whatever came in. */
export const coins = (c: unknown): Coins => { const o = (c && typeof c === 'object' ? c : {}) as Price; return { gp: n(o.gp), sp: n(o.sp), cp: n(o.cp) }; };
export const inCopper = (c: Price) => n(c.gp) * 100 + n(c.sp) * 10 + n(c.cp);
export const sameCoins = (a?: Price, b?: Price) => !!a && !!b && n(a.gp) === n(b.gp) && n(a.sp) === n(b.sp) && n(a.cp) === n(b.cp);
export const addCoins = (a: Price, b: Price): Coins => ({ gp: n(a.gp) + n(b.gp), sp: n(a.sp) + n(b.sp), cp: n(a.cp) + n(b.cp) });

const NAMES: [keyof Coins, string, string][] = [['gp', 'gp', 'gold'], ['sp', 'sp', 'silver'], ['cp', 'cp', 'copper']];
/** "15 gp", "1 gp 5 sp", or in words ("15 gold"). "nothing" for no money at all. */
export const coinsText = (c: Price, words = false) =>
  NAMES.filter(([k]) => n(c[k])).map(([k, s, w]) => `${n(c[k])} ${words ? w : s}`).join(' ') || 'nothing';

/**
 * Pay `price` out of `purse` the way it's done at a stall: copper first, then silver, then gold, and any change comes
 * back in silver and copper. Null if there isn't enough.
 */
export function pay(purse: Price, price: Price): Coins | null {
  const p = coins(purse);
  let owe = inCopper(price);
  if (inCopper(p) < owe) return null;
  const c = Math.min(p.cp, owe); p.cp -= c; owe -= c;
  const s = Math.min(p.sp, Math.ceil(owe / 10)); p.sp -= s; owe -= s * 10;
  if (owe > 0) { const g = Math.ceil(owe / 100); p.gp -= g; owe -= g * 100; }
  const change = -owe;
  return { gp: p.gp, sp: p.sp + Math.floor(change / 10), cp: p.cp + change % 10 };
}
