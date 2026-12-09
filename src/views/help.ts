/** #/help: the user manual, from docs/user-manual.md (one source for the repo and the app). */
import manual from '../../docs/user-manual.md?raw';
import { markdown } from '../lib/md';
import { LANTERN } from './book';

export function helpView(root: HTMLElement) {
  const { html, toc } = markdown(manual);
  const body = html.replace(/^<h1[^>]*>.*?<\/h1>/, '');
  root.innerHTML = `<div class="home manual">
    <header class="hhead">${LANTERN}<div><h1>User manual</h1><p>Setting up a game, and what each screen does.</p></div></header>
    <p class="mback"><a class="btn" href="#/">Back to the start</a></p>
    <nav class="mtoc" aria-label="Contents"><h2>Contents</h2><ol>${toc.map(t => `<li><a href="#${t.id}" data-to="${t.id}">${t.text}</a></li>`).join('')}</ol></nav>
    <article class="mbody">${body}</article>
  </div>`;
  // In-page links use ids, not the router's #/ hashes.
  root.querySelectorAll<HTMLAnchorElement>('[data-to]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    document.getElementById(a.dataset.to!)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
}
