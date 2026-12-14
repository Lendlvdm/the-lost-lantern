/**
 * What she says to each count in the talk (#16). DM-only: imported by ./dm.ts, so it is part of the DM's chunk.
 * Her last line on each side answers the count that settles it. The lines before go in order, except a line tied to
 * something earned (Bram's message: "Bram said that?"), which is said only when that is counted, in place of the next.
 * A count past the last line says nothing new.
 */
import type { TalkVoices } from '../campaigns/types';

export function talkLine(ch: { s: number; f: number; need: number }, side: 's' | 'f' | null, tk: TalkVoices | undefined,
  gave: (id: string) => boolean, justGave?: string): string {
  if (!tk || !side) return '';
  const ls = side === 's' ? tk.success : tk.failure, n = side === 's' ? ch.s : ch.f;
  if (!ls.length || n > ch.need) return '';                                 // mid-fight failures after the talk failed: said already
  if (n === ch.need) return ls[ls.length - 1];
  if (side === 's' && justGave && tk.giftLines?.[justGave]) return tk.giftLines[justGave];
  // The lines on the way, counting only the successes that didn't come with a line of their own.
  const tied = side === 's' ? Object.keys(tk.giftLines || {}).filter(gave).length : 0;
  return ls.slice(0, -1)[n - 1 - tied] ?? '';
}
