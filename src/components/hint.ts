/**
 * First-time hints: one line of help, shown in place the first time something happens (the DM asks for a roll,
 * it's your turn, damage is waiting) and never again once the person has done the thing. They replace the long
 * tours: the screens explain themselves at the moment it matters.
 */
import { store } from '../lib/store';

export const hintSeen = (id: string) => !!store.get('hint:' + id, false);
/** The person has done the thing: this hint is finished for good on this device. */
export const hintDone = (id: string) => { if (!hintSeen(id)) store.set('hint:' + id, true); };
/** The hint's markup, or '' once it has been seen. `text` is trusted HTML written in the code. */
export const hintHtml = (id: string, text: string) => hintSeen(id) ? '' : `<p class="hint1" data-hint="${id}"><b>Tip</b>${text}</p>`;
