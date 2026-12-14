import type { MonsterDef } from './types';

/**
 * A monster's hit points for a party of `players`: its `scale` entry for that many heroes, or the nearest one when the
 * party is smaller or larger than the scale goes. Without a scale, its `hp`.
 */
export function hpFor(m: Pick<MonsterDef, 'hp' | 'scale'>, players: number): number {
  const ns = Object.keys(m.scale || {}).map(Number).filter(Number.isFinite);
  if (!ns.length) return m.hp;
  const n = Math.max(Math.min(...ns), Math.min(Math.max(...ns), Math.round(players)));
  return m.scale![n] ?? m.hp;
}
