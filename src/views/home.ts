/** Start screen: pick a tale, then run it as the DM, join as a player, or set up the TV. */
import { CAMPAIGNS } from '../campaigns';
import { $, esc } from '../lib/dom';
import { store, fmtCode, cleanCode } from '../lib/store';
import { LANTERN } from './book';
import { helpButton, firstVisit } from '../components/tour';
import { HOME as TOUR, VERSION } from './tours';
import type { GameState } from '../sync/state';
import '../lib/install';
import { textSizeControl } from '../lib/textsize';

export function homeView(root: HTMLElement) {
  const last = store.get<{ room: string; campaign: string; name: string; role: string; hero?: string; col?: string } | null>('lastJoin', null);
  /* Coming back: the table you were at, or the one you were running, is one tap away. */
  const back: string[] = [];
  for (const c of CAMPAIGNS) {
    const g = store.get<GameState | null>('game:' + c.id, null);
    if (!g || g.v !== 1 || !(g.begun || Object.keys(g.members || {}).length)) continue;
    const n = Object.keys(g.members).length;
    back.push(`<a class="hback dm" href="#/dm/${esc(c.id)}"><span><b>Your table is waiting</b><small>${esc(c.title)} · room ${esc(fmtCode(g.room))} · ${g.begun ? ['', 'Act I', 'Act II', 'Act III', 'Act IV', 'Dawn'][g.act] || '' : 'in the lobby'} · ${n} ${n === 1 ? 'hero' : 'heroes'}</small></span><i class="btn pri">Continue as the DM</i></a>`);
  }
  if (last && last.room) {
    const camp = CAMPAIGNS.find(c => c.id === last.campaign), col = /^#[0-9a-f]{3,8}$/i.test(last.col || '') ? last.col : '';
    back.push(last.role === 'tv'
      ? `<a class="hback" href="#/tv/${esc(last.room)}/${esc(last.campaign)}"><span><b>This was the TV</b><small>${esc(camp?.title || '')} · room ${esc(fmtCode(last.room))}</small></span><i class="btn pri">Continue as the TV</i></a>`
      : `<a class="hback" href="#/play/${esc(last.room)}/${esc(last.campaign)}"${col ? ` style="--c:${col}"` : ''}><span><b>Welcome back${last.name ? ', ' + esc(last.name) : ''}</b><small>${last.hero ? `Continue as ${esc(last.hero)} · ` : ''}room ${esc(fmtCode(last.room))}</small></span><i class="btn pri">Continue</i></a>`);
  }
  root.innerHTML = `<div class="home">
    <header class="hhead">${LANTERN}<div><h1>Tales of Thornwick</h1><p>Short D&amp;D adventures for a Dungeon Master, players on their phones, and a TV everyone can see.</p></div></header>
    ${back.length ? `<div class="hbacks">${back.join('')}</div>` : ''}
    <div class="hgrid">
      <section class="hjoin"><h2>${back.length ? 'Join a different table' : 'Join a table'}</h2>
        <form class="joinf" autocomplete="off">
          <label>Your name<input name="name" required maxlength="30" value="${esc(store.get('name', ''))}" placeholder="e.g. Sam"></label>
          <label>Room code<input name="code" required placeholder="ABC-123" inputmode="text" autocapitalize="characters" spellcheck="false" maxlength="7"></label>
          <div class="crow"><button class="pri" name="as" value="play">Join as a player</button><button name="as" value="tv" formnovalidate>This is the TV</button></div>
        </form>
      </section>
      ${CAMPAIGNS.map(c => `<section class="hcamp"><div class="k">${esc(c.world)}</div><h2>${esc(c.title)}</h2><p>${esc(c.blurb)}</p>${c.dedication ? `<p class="dedic">${esc(c.dedication)}</p>` : ''}
        ${c.status === 'ready' ? `<div class="crow wrapr"><a class="btn pri" href="#/dm/${c.id}">Run it as the DM</a><a class="btn" href="#/solo/${c.id}">Read the handbook</a></div>` : '<p class="hint">Coming soon.</p>'}</section>`).join('')}
      <section class="hmore"><h2>More tales</h2><p>Each adventure in Thornwick stands on its own, with its own map, heroes and DM guide. New ones appear here as they are written; heroes and notes from earlier tales stay on your device.</p></section>
    </div>
    <footer class="hfoot"><span>Everything is saved on this device. Once you've joined or opened a table, the app offers to add itself to your Home Screen, and then works offline.</span><a href="#/help">User manual</a></footer>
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
  $('.hfoot', root).prepend(textSizeControl());
  helpButton($('.hhead', root), 'home', TOUR, { version: VERSION.home });
  if (!back.length) firstVisit('home', TOUR, 700, VERSION.home);       // someone coming back doesn't need showing round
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
