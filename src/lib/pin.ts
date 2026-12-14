/**
 * The DM screen's PIN (B-2). It stops a curious player opening the DM screen on a borrowed device; it is not
 * encryption. Only a salted hash is kept, in this browser. The TV and the phones never ask for it.
 */
import { store, uid } from './store';
import { $, armed } from './dom';

const LAPSE = 12 * 3600e3;   // closed this long: ask again
type Saved = { salt: string; hash: string };

/** SHA-256 where the browser allows it (https, localhost); a plain FNV-1a hash on a LAN http address, where it doesn't. */
export async function hashPin(salt: string, pin: string) {
  const text = `${salt}:${pin}`;
  if (globalThis.crypto?.subtle) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return 's' + [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0x811c9dc5;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return 'f' + h.toString(16);
}
export const validPin = (p: string) => /^\d{4,6}$/.test(p);

/** Resolves once the DM has set or entered the PIN (at once, if it was entered on this device in the last 12 hours). */
export function pinGate(root: HTMLElement): Promise<void> {
  const seen = () => store.set('dmSeen', Date.now());
  const done = (resolve: () => void) => { seen(); setInterval(seen, 60e3); addEventListener('pagehide', seen); resolve(); };
  const saved = store.get<Saved | null>('dmPin', null);
  return new Promise(resolve => {
    if (saved && Date.now() - store.get('dmSeen', 0) < LAPSE) return done(resolve);
    const fresh = !saved;
    root.innerHTML = `<div class="home pin"><h1>${fresh ? 'Set a DM PIN' : 'DM screen locked'}</h1>
      <p>${fresh ? 'Choose 4 to 6 digits. You will need them to open the DM screen on this device, so players can\'t peek at the guide. The TV and the phones never ask for it.' : 'Enter your PIN to open the guide, Live and Tools.'}</p>
      <form class="pinf"><label>PIN <input id="pin1" type="password" inputmode="numeric" autocomplete="off" pattern="[0-9]{4,6}" maxlength="6" required></label>
      ${fresh ? '<label>Again <input id="pin2" type="password" inputmode="numeric" autocomplete="off" pattern="[0-9]{4,6}" maxlength="6" required></label>' : ''}
      <button class="pri" type="submit">${fresh ? 'Set PIN' : 'Unlock'}</button></form>
      <p class="pinmsg" role="alert"></p>
      ${fresh ? '' : '<p><button type="button" id="pinForgot">Forgot PIN</button></p>'}
      <p><a href="#/">Back to the start</a></p></div>`;
    const msg = (t: string) => { $('.pinmsg', root).textContent = t; };
    ($('#pin1', root) as HTMLInputElement).focus();
    $('.pinf', root).addEventListener('submit', async e => {
      e.preventDefault();
      const p1 = ($('#pin1', root) as HTMLInputElement).value;
      if (!validPin(p1)) return msg('Use 4 to 6 digits.');
      if (fresh) {
        if (p1 !== ($('#pin2', root) as HTMLInputElement).value) return msg('The two PINs don\'t match.');
        const salt = uid(12);
        store.set('dmPin', { salt, hash: await hashPin(salt, p1) });
        return done(resolve);
      }
      if (await hashPin(saved!.salt, p1) === saved!.hash) return done(resolve);
      msg('That PIN is not right.');
      ($('#pin1', root) as HTMLInputElement).select();
    });
    $('#pinForgot', root)?.addEventListener('click', e => {
      if (!armed(e.currentTarget as HTMLElement, 'Forgot PIN', 'Tap again to reset the PIN')) return;
      store.del('dmPin'); store.del('dmSeen'); location.reload();
    });
  });
}
