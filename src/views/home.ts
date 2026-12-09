/** Start screen: pick a tale, then run it as the DM, join as a player, or set up the TV. */
import { CAMPAIGNS } from '../campaigns';
import { $, esc } from '../lib/dom';
import { store, fmtCode, cleanCode } from '../lib/store';
import { LANTERN } from './book';
import { helpButton, firstVisit } from '../components/tour';
import { HOME as TOUR } from './tours';

export function homeView(root: HTMLElement) {
  const last = store.get<{ room: string; campaign: string; name: string; role: string } | null>('lastJoin', null);
  root.innerHTML = `<div class="home">
    <header class="hhead">${LANTERN}<div><h1>Tales of Thornwick</h1><p>Short D&amp;D adventures for a Dungeon Master, players on their phones, and a TV everyone can see.</p></div></header>
    <div class="hgrid">
      <section class="hjoin"><h2>Join a table</h2>
        <form class="joinf" autocomplete="off">
          <label>Your name<input name="name" required maxlength="30" value="${esc(store.get('name', ''))}" placeholder="e.g. Sam"></label>
          <label>Room code<input name="code" required placeholder="ABC-123" inputmode="text" autocapitalize="characters" spellcheck="false" maxlength="7"></label>
          <div class="crow"><button class="pri" name="as" value="play">Join as a player</button><button name="as" value="tv" formnovalidate>This is the TV</button></div>
        </form>
        ${last ? `<p class="hint">Last time: <a href="#/${last.role === 'tv' ? 'tv' : 'play'}/${esc(last.room)}/${esc(last.campaign)}">rejoin room ${esc(fmtCode(last.room))}${last.role === 'tv' ? ' as the TV' : last.name ? ' as ' + esc(last.name) : ''}</a></p>` : ''}
      </section>
      ${CAMPAIGNS.map(c => `<section class="hcamp"><div class="k">${esc(c.world)}</div><h2>${esc(c.title)}</h2><p>${esc(c.blurb)}</p>
        ${c.status === 'ready' ? `<div class="crow wrapr"><a class="btn pri" href="#/dm/${c.id}">Run it as the DM</a><a class="btn" href="#/solo/${c.id}">Read the handbook</a></div>` : '<p class="hint">Coming soon.</p>'}</section>`).join('')}
      <section class="hmore"><h2>More tales</h2><p>Each adventure in Thornwick stands on its own, with its own map, heroes and DM guide. New ones appear here as they are written; heroes and notes from earlier tales stay on your device.</p></section>
    </div>
    <footer class="hfoot"><button class="install" hidden>Install the app</button><span>Everything is saved on this device. Works offline once installed.</span><a href="#/help">User manual</a></footer>
  </div>`;
  const f = $<HTMLFormElement>('.joinf', root);
  f.addEventListener('submit', e => {
    e.preventDefault();
    const as = ((e as SubmitEvent).submitter as HTMLButtonElement | null)?.value || 'play';
    const code = cleanCode((f.elements.namedItem('code') as HTMLInputElement).value);
    const name = (f.elements.namedItem('name') as HTMLInputElement).value.trim();
    if (code.length !== 6) { (f.elements.namedItem('code') as HTMLInputElement).setCustomValidity('Room codes have 6 letters and numbers'); f.reportValidity(); return; }
    if (as === 'play' && !name) { f.reportValidity(); return; }
    if (name) store.set('name', name);
    location.hash = `#/${as}/${code}`;
  });
  (f.elements.namedItem('code') as HTMLInputElement).addEventListener('input', e => (e.target as HTMLInputElement).setCustomValidity(''));
  setupInstall($('.install', root));
  helpButton($('.hhead', root), 'home', TOUR);
  firstVisit('home', TOUR);
}

let deferred: any = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; document.querySelectorAll<HTMLElement>('.install').forEach(b => b.hidden = false); });
export function setupInstall(b: HTMLElement) {
  if (deferred) b.hidden = false;
  b.addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; b.hidden = true; });
}

/** #/join/CODE: the QR code lands here. Ask for a name, then go to the player screen. */
export function joinView(root: HTMLElement, code: string, campaign: string) {
  root.innerHTML = `<div class="home"><header class="hhead">${LANTERN}<div><h1>Join the table</h1><p>Room <b>${esc(fmtCode(code))}</b></p></div></header>
    <section class="hjoin solo"><form class="joinf"><label>Your name<input name="name" required maxlength="30" autofocus value="${esc(store.get('name', ''))}" placeholder="e.g. Sam"></label>
    <div class="crow"><button class="pri">Join as a player</button><a class="btn" href="#/tv/${esc(code)}/${esc(campaign)}">This is the TV</a></div></form>
    <p class="hint">Your hero, character sheet and notes stay on this phone.</p></section></div>`;
  const f = $<HTMLFormElement>('.joinf', root);
  f.addEventListener('submit', e => {
    e.preventDefault();
    const name = (f.elements.namedItem('name') as HTMLInputElement).value.trim(); if (!name) return;
    store.set('name', name);
    location.hash = `#/play/${code}/${campaign}`;
  });
}
