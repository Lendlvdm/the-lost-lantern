export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
export const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as T[];
export const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const num = (v: unknown, d: number) => { const n = parseInt(String(v), 10); return isNaN(n) ? d : n; };
export const debounce = <A extends unknown[]>(fn: (...a: A) => void, ms: number) => {
  let t = 0 as unknown as ReturnType<typeof setTimeout>;
  return (...a: A) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};
/** Two-tap confirm for destructive buttons, as in the artifact ("Tap again to reset"). */
export const armed = (b: HTMLElement, label: string, again = 'Tap again to confirm') => {
  if (b.dataset.armed) { delete b.dataset.armed; b.textContent = label; return true; }
  b.dataset.armed = '1'; b.textContent = again;
  setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = label; } }, 3000);
  return false;
};
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** True while the user is typing in a field inside `el` (so a live redraw shouldn't replace it). */
export const editing = (el: Element) => { const a = document.activeElement; return !!a && el.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
