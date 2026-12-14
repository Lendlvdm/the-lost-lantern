import type { MonsterDef } from './types';

/**
 * A monster's hit points for a party of `players`: its `scale` entry for that many heroes, or else the entry for the
 * nearest party size it has (on a tie, the smaller party's). Without a scale, its `hp`.
 */
export function hpFor(m: Pick<MonsterDef, 'hp' | 'scale'>, players: number): number {
  const ns = Object.keys(m.scale || {}).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!ns.length) return m.hp;
  const n = ns.reduce((best, k) => Math.abs(k - players) < Math.abs(best - players) ? k : best);
  return m.scale![n];
}
