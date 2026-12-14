/**
 * The TV's "People you've met" panel: a row of the faces the party has met, beside the map.
 * It reads only `shown.faces`, which the DM's device fills with revealed faces alone, so it can't name anyone the
 * party hasn't met. Items, handouts and the tower have their own places (the phones' Story tab, the spotlight).
 */
import { esc } from '../lib/dom';
import type { Face } from '../campaigns/types';
import type { Shown } from '../sync/state';
import { faceAvatar } from './art';

/** The faces met so far, in the campaign's order; `first` (the one just shown) goes to the front. */
export function metFaces(sh: Shown, first = '') {
  const list = sh.faces.filter((f): f is Face => !!f);
  const i = list.findIndex(f => 'face:' + f.id === first);
  if (i > 0) list.unshift(...list.splice(i, 1));
  return list;
}

/**
 * The panel's HTML (at most `max` faces), or '' when nobody has been met. `first` is marked "Just now".
 * With more met than fit, the front one (just shown, or the first met) stays with the latest: the ones in between go.
 */
export function knownHtml(sh: Shown, first = '', max = 6) {
  const all = metFaces(sh, first), faces = all.length > max ? [all[0], ...all.slice(1 - max)] : all;
  if (!faces.length) return '';
  return `<div class="k">People you've met</div>` + faces.map(f => {
    const now = 'face:' + f.id === first;
    return `<div class="kn${now ? ' new' : ''}"><span class="av">${faceAvatar(sh.art, f)}</span><span>${esc(f.name)}${now ? '<small>Just now</small>' : ''}</span></div>`;
  }).join('');
}
