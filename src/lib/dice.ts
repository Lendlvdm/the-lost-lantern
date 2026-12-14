import { rand } from './store';
export type Mode = 'n' | 'a' | 'd';
/** `die` is 0 when several dice were rolled, so they never read as a natural 20 or 1, or a d20 check. */
export interface DiceResult { die: number; mode: Mode; mod: number; rolls: number[]; kept: number; total: number; how: string; flair: string; }
export const d = (n: number) => 1 + rand(n);
const sign = (m: number) => m ? (m > 0 ? `, plus ${m}` : `, minus ${-m}`) : '';
/** Real dice, a choice each device makes (DM and every player): when on, each roll asks what was rolled on the table. */
export const realDice = {
  get on() { try { return localStorage.getItem('tt.realDice') === '1'; } catch { return false; } },
  set on(v: boolean) { try { localStorage.setItem('tt.realDice', v ? '1' : ''); } catch { /* private mode: stays off */ } },
  /** A tick box that keeps the choice. */
  bind(box: HTMLInputElement) { box.checked = realDice.on; box.addEventListener('change', () => { realDice.on = box.checked; }); }
};
let dlg: HTMLDialogElement | undefined;
/**
 * Ask what was rolled at the table, in a box over the page (a number pad on phones): the number, 'app' for
 * Roll for me (and whenever real dice are off), or null for Cancel (the roll doesn't happen).
 */
export function ask(what: string, lo: number, hi: number): Promise<number | 'app' | null> {
  if (!realDice.on || typeof document === 'undefined') return Promise.resolve('app');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.className = 'realdlg';
    dlg.innerHTML = `<form method="dialog"><p class="rq"></p><input class="rn" type="number" inputmode="numeric" pattern="[0-9]*" aria-label="What you rolled"><p class="rerr" aria-live="polite"></p>
      <div class="crow"><button value="ok" class="pri">Use my roll</button><button value="app" formnovalidate>Roll for me</button><button value="cancel" formnovalidate>Cancel</button></div></form>`;
    document.body.append(dlg);
  }
  const box = dlg, input = box.querySelector<HTMLInputElement>('.rn')!, err = box.querySelector<HTMLElement>('.rerr')!;
  box.querySelector('.rq')!.textContent = what;
  input.value = ''; input.min = String(lo); input.max = String(hi); input.placeholder = `${lo} to ${hi}`; err.textContent = ''; box.returnValue = '';
  const ok = () => { const n = Number(input.value); return input.value !== '' && Number.isInteger(n) && n >= lo && n <= hi ? n : null; };
  box.querySelector('form')!.onsubmit = e => {
    if ((e.submitter as HTMLButtonElement | null)?.value !== 'ok' || ok() !== null) return;
    e.preventDefault(); err.textContent = `Type a number from ${lo} to ${hi}.`; input.focus();
  };
  // Whatever dialog is open (the battle map) stays under this one.
  box.showModal(); input.focus();
  return new Promise(res => { box.onclose = () => res(box.returnValue === 'ok' ? ok() : box.returnValue === 'app' ? 'app' : null); });
}
const modTxt = (mod: number) => mod ? ` (the app adds ${mod > 0 ? '+' : '−'}${Math.abs(mod)})` : '';
/** A roll the app makes, or one rolled at the table when real dice are on; null when the player cancels. */
export async function askDice(die: number, mode: Mode, mod: number, count = 1, what = 'Roll'): Promise<DiceResult | null> {
  const adv = die === 20 && count === 1 && mode !== 'n';
  const a = await ask(`${what}: ${count > 1 ? count : ''}d${die}${adv ? (mode === 'a' ? ' with Advantage (roll two, type the higher)' : ' with Disadvantage (roll two, type the lower)') : ''}${modTxt(mod)}.`, count, count * die);
  return a === null ? null : rollDice(die, mode, mod, count, a === 'app' ? undefined : a);
}
/** Damage the app rolls, or the dice's total typed in; null when cancelled. */
export async function askDamage(dice: string[], plus: number, what = 'Damage') {
  const sets = diceSets(dice), n = sets.reduce((t, s) => t + s.n, 0);
  const a = n ? await ask(`${what}: ${sets.map(s => `${s.n}d${s.die}`).join(' + ')}${modTxt(plus)}. Type the dice's total.`, n, sets.reduce((t, s) => t + s.n * s.die, 0)) : 'app';
  return a === null ? null : rollDamage(dice, plus, a === 'app' ? undefined : a);
}
/** Same maths and wording as the artifact's roller. */
/** `real`: what was rolled at the table, in place of the app's dice. */
export function rollDice(die: number, mode: Mode, mod: number, count = 1, real?: number): DiceResult {
  let rolls: number[], kept: number, how: string;
  const adv = die === 20 && count === 1 && mode !== 'n';
  if (real !== undefined) { kept = real; rolls = [real]; how = `${count > 1 ? count : ''}d${die} rolled ${real} at the table${adv ? (mode === 'a' ? ', with Advantage' : ', with Disadvantage') : ''}`; }
  else if (die === 20 && mode !== 'n' && count === 1) {
    const a = d(20), b = d(20); kept = mode === 'a' ? Math.max(a, b) : Math.min(a, b);
    rolls = [a, b]; how = `d20 rolled ${a} and ${b}, kept ${kept}`;
  } else {
    rolls = Array.from({ length: Math.max(1, count) }, () => d(die)); kept = rolls.reduce((s, x) => s + x, 0);
    how = count > 1 ? `${count}d${die} rolled ${rolls.join(' + ')}` : `d${die} rolled ${kept}`;
  }
  const total = kept + mod;
  how += sign(mod);
  const flair = die === 20 && count === 1 && kept === 20 ? 'Natural 20! Something amazing happens.' : die === 20 && count === 1 && kept === 1 ? 'Natural 1. Oh no.' : '';
  return { die: count > 1 ? 0 : die, mode, mod, rolls, kept, total, how, flair };
}
/**
 * Read typed dice: "2d6+3", "d20", "1d8 - 1", "3d6". One kind of die (d2 to d100) and an optional bonus up to
 * 99 either way; null for anything else. Players get at most 10 dice so the roll's wording fits the table's
 * roll list; the DM's Quick dice pass a higher `most` for big spells (an upcast 12d6).
 */
export function parseDice(expr: string, most = 10) {
  const m = expr.replace(/\s+/g, '').replace(/[−–]/g, '-').match(/^(\d{0,2})d(\d{1,3})([+-]\d{1,2})?$/i);
  if (!m) return null;
  const n = m[1] ? +m[1] : 1, die = +m[2], mod = m[3] ? +m[3] : 0;
  return n >= 1 && n <= most && die >= 2 && die <= 100 ? { n, die, mod } : null;
}
/** Roll typed dice (see parseDice). Advantage only applies to a single d20. */
export function rollExpr(expr: string, mode: Mode = 'n', most = 10) {
  const p = parseDice(expr, most);
  return p ? rollDice(p.die, mode, p.mod, p.n) : null;
}

/**
 * Damage for an attack: the dice (plus any extra dice), plus a flat bonus. Also rolls the extra dice a
 * critical hit adds (every die again), so the caller has both totals and picks one once the hit is known.
 */
function diceSets(dice: string[]) {
  const parse = (x: string) => { const m = x.replace(/\s+/g, '').match(/^(\d*)d(\d+)$/i); return m ? { n: m[1] ? +m[1] : 1, die: +m[2] } : null; };
  return dice.map(parse).filter(Boolean) as { n: number; die: number }[];
}
/** `real`: the dice's total rolled at the table. */
export function rollDamage(dice: string[], plus: number, real?: number) {
  const sets = diceSets(dice);
  const rollSet = () => sets.map(s => Array.from({ length: s.n }, () => d(s.die)));
  const sum = (r: number[][]) => r.flat().reduce((t, x) => t + x, 0);
  const expr = sets.map(s => `${s.n}d${s.die}`).join(' + ') + (plus ? (plus > 0 ? ` + ${plus}` : ` − ${-plus}`) : '');
  // A critical hit with real dice counts the dice twice (one roll, not a second handful).
  if (real !== undefined) return { normal: Math.max(0, real + plus), crit: Math.max(0, 2 * real + plus), expr, how: `${expr}: rolled ${real} at the table${sign(plus)}` };
  const a = rollSet(), b = rollSet();
  const normal = Math.max(0, sum(a) + plus), crit = Math.max(0, sum(a) + sum(b) + plus);
  return { normal, crit, expr, how: `${expr}: rolled ${a.flat().join(', ')}${sign(plus)}` };
}
