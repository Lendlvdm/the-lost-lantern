/**
 * #/help/dm: the DM manual (docs/dm-manual.md), then the manual for everyone, on one page. It gives the adventure
 * away, so only the DM screen links here, and the file name keeps the chunk under assets/dm-*, which the service
 * worker never stores on phones.
 */
import dmManual from '../../docs/dm-manual.md?raw';
import { manual, manualView } from './help';

/** Both files are on this page, so their links to each other (written for GitHub) become links within it. */
export const joinLinks = (md: string) => md
  .replace(/\]\((?:user|dm)-manual\.md#([^)\s]+)\)/g, '](#$1)')
  .replace(/\]\(user-manual\.md\)/g, '](#how-to-use-tales-of-thornwick)')
  .replace(/\]\(dm-manual\.md\)/g, '](#the-dm-manual)');

export function dmManualView(root: HTMLElement) {
  manualView(root, [joinLinks(dmManual), joinLinks(manual)], 'DM manual', 'Running the game, the guide and fights, then the part for everyone.');
}
