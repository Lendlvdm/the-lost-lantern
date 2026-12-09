/**
 * A text-size setting for this device: Normal, Large or Larger. The app's styles are in pixels, so the setting
 * scales the whole screen (CSS `zoom` on the app root) and the layouts reflow as they would on a smaller screen.
 * The browser's own zoom still works on top of it. The TV is sized by the screen it's on and ignores this.
 */
import { store } from './store';

const SIZES: [number, string][] = [[1, 'Normal'], [1.15, 'Large'], [1.3, 'Larger']];
const current = () => { const v = Number(store.get('textSize', 1)); return SIZES.some(s => s[0] === v) ? v : 1; };

export function applyTextSize() { document.documentElement.style.setProperty('--tz', String(current())); }

/** Three buttons, the current one pressed. */
export function textSizeControl(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'tsize'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Text size');
  const draw = () => { el.innerHTML = `<span>Text size</span>` + SIZES.map(([z, l], i) => `<button type="button" data-tz="${z}" aria-pressed="${z === current()}" aria-label="${l} text" style="font-size:${14 + i * 3}px">A</button>`).join(''); };
  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tz]'); if (!b) return;
    store.set('textSize', Number(b.dataset.tz)); applyTextSize(); draw();
  });
  draw();
  return el;
}
