/**
 * #/help: the manual for everyone, from docs/user-manual.md (one source for the repo and the app). Players reach it
 * from ? Help, so it must hold no spoilers; the DM's part (views/dm-manual.ts) is never imported from here.
 */
import manual from '../../docs/user-manual.md?raw';
import { markdown } from '../lib/md';
import { LANTERN } from './book';

export { manual };

/**
 * Renders one or more Markdown files as one page. The page's header takes the place of the first file's title (and
 * its id, so links to the file's top still land); later files keep theirs.
 */
export function manualView(root: HTMLElement, parts: string[], title: string, sub: string) {
  const done = parts.map(p => markdown(p)), h1 = done.map(d => d.html.match(/^<h1 id="([^"]*)">(.*?)<\/h1>/));
  const top = h1[0]?.[1] || '';
  // A later file's title is a part of its own in the contents, so the reader sees where one manual gives way to the next.
  const toc = done.flatMap((d, i) => i && h1[i] ? [{ id: h1[i]![1], text: h1[i]![2], part: true }, ...d.toc] : d.toc);
  const body = done.map((d, i) => i ? d.html : d.html.replace(/^<h1[^>]*>.*?<\/h1>/, '')).join('\n');
  root.innerHTML = `<div class="home manual">
    <header class="hhead">${LANTERN}<div><h1 id="${top}">${title}</h1><p>${sub}</p></div></header>
    <p class="mback"><a class="btn" href="#/">Back to the start</a></p>
    <nav class="mtoc" aria-label="Contents"><h2>Contents</h2><ol>${toc.map(t => `<li${'part' in t ? ' class="mpart"' : ''}><a href="#${t.id}" data-to="${t.id}">${t.text}</a></li>`).join('')}</ol></nav>
    <article class="mbody">${body}</article>
  </div>`;
  // In-page links (the contents and links in the text) scroll to a heading's id; the router's #/ hashes stay as they are.
  root.addEventListener('click', e => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-to], .mbody a[href^="#"]:not([href^="#/"])');
    if (!a) return;
    e.preventDefault();
    document.getElementById(a.dataset.to || a.getAttribute('href')!.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

export function helpView(root: HTMLElement) {
  manualView(root, [manual], 'User manual', 'Setting up a game, and what each screen does.');
}
