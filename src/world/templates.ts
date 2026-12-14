/**
 * Spell and effect areas for the battle map, in one list so the rebalance can change them without touching code.
 * `size`: a cone's or line's length, a sphere's radius, a cube's side, in feet. `on`: it follows a token (an aura,
 * a reach ring). `dm`: a monster's effect, only on the DM's list. Which hero gets which is read from their sheet.
 */
import type { Tpl } from '../sync/state';
import { heroByName, classOf, EXTRA } from './rules.js';

export interface TplDef { name: string; shape: Tpl['shape']; size: number; on?: boolean; dm?: boolean }

export const TEMPLATES: TplDef[] = [
  { name: 'Burning Hands', shape: 'cone', size: 15 },
  { name: 'Thunderwave', shape: 'cube', size: 15 },
  { name: 'Entangle', shape: 'cube', size: 20 },
  { name: 'Faerie Fire', shape: 'cube', size: 20 },
  { name: 'Moonbeam', shape: 'sphere', size: 5 },
  { name: 'Sleep', shape: 'sphere', size: 20 },
  { name: 'Breath Weapon', shape: 'cone', size: 15 },
  { name: 'Fey Presence', shape: 'cube', size: 10 },
  { name: 'Ember Shard light', shape: 'sphere', size: 10, on: true },
  { name: 'Wave of Forgetting', shape: 'cone', size: 15, dm: true },
  { name: 'Reach ring', shape: 'sphere', size: 10, on: true, dm: true }
];
/** Shapes with a size typed in, for anything not on the list. */
export const GENERIC: TplDef[] = [
  { name: 'Cone', shape: 'cone', size: 15 }, { name: 'Sphere', shape: 'sphere', size: 10 },
  { name: 'Cube', shape: 'cube', size: 10 }, { name: 'Line', shape: 'line', size: 30 }
];

/** The areas on a hero's own sheet, plus the Shard's light (whoever carries it). */
export function heroTemplates(hero: string): TplDef[] {
  const h = heroByName(hero), cl = h && classOf(h);
  const text = JSON.stringify([h, cl, cl && EXTRA[cl.k]]);
  return TEMPLATES.filter(t => !t.dm && (t.on || text.includes(t.name)));
}

/* ---------------- who is caught: the shape itself, not squares (a token is caught if any part of its circle is in it) ---------------- */
type P = [number, number];
/** The shape's outline (spheres are circles and have none). */
export function outline(t: Pick<Tpl, 'shape' | 'size' | 'x' | 'y' | 'angle'>): P[] {
  const a = t.angle * Math.PI / 180, L = t.size;
  const at = (u: number, v: number): P => [t.x + u * Math.cos(a) - v * Math.sin(a), t.y + u * Math.sin(a) + v * Math.cos(a)];
  if (t.shape === 'cone') return [at(0, 0), at(L, L / 2), at(L, -L / 2)];        // as wide as it is far
  if (t.shape === 'line') return [at(0, -2.5), at(L, -2.5), at(L, 2.5), at(0, 2.5)];
  const h = L / 2;
  return [[t.x - h, t.y - h], [t.x + h, t.y - h], [t.x + h, t.y + h], [t.x - h, t.y + h]];
}
const segDist = ([px, py]: P, [ax, ay]: P, [bx, by]: P) => {
  const dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - k * dx, py - ay - k * dy);
};
const inside = ([px, py]: P, poly: P[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
/** Does the template touch a token's circle (centre cx,cy, radius r)? */
export function touches(t: Pick<Tpl, 'shape' | 'size' | 'x' | 'y' | 'angle'>, cx: number, cy: number, r: number) {
  if (t.shape === 'sphere') return Math.hypot(cx - t.x, cy - t.y) < t.size + r;
  const poly = outline(t);
  return inside([cx, cy], poly) || poly.some((p, i) => segDist([cx, cy], p, poly[(i + 1) % poly.length]) < r);
}
/** Feet between two points by the 2014 grid rule: every square counts as 5 ft, diagonals too. */
export const feet = (x1: number, y1: number, x2: number, y2: number) => Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
