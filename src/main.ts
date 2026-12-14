import '@fontsource/im-fell-english/400.css';
import '@fontsource/im-fell-english/400-italic.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import './styles/artifact.css';
import './styles/app.css';
import { registerSW } from 'virtual:pwa-register';
import { loadCampaign, DEFAULT_CAMPAIGN } from './campaigns';
import { cleanCode, store } from './lib/store';
import { homeView, joinView } from './views/home';
import { applyTextSize } from './lib/textsize';
import { pinGate } from './lib/pin';

const app = document.getElementById('app')!;
applyTextSize();

/** #/ · #/help · #/help/dm · #/dm/<campaign> · #/join/<code>/<campaign> · #/play/<code>/<campaign> · #/tv/<code>/<campaign> · #/solo/<campaign> */
async function route() {
  const [, view = '', a = '', b = ''] = location.hash.split('/');
  document.body.className = '';
  window.scrollTo(0, 0);
  try {
    if (view === 'dm' || (view === 'help' && a === 'dm')) await pinGate(app);   // the DM's side only: the TV and phones never ask
    if (view === 'dm') {
      const c = await loadCampaign(a || DEFAULT_CAMPAIGN);
      const { dmView } = await import('./views/dm');
      document.title = `${c.title} · DM`;
      dmView(app, c, await c.dmGuide());
    } else if (view === 'join' && a) {
      joinView(app, cleanCode(a), b || DEFAULT_CAMPAIGN);
    } else if (view === 'play' && a) {
      const code = cleanCode(a);
      if (!store.get('name', '')) { location.replace(`#/join/${code}/${b}`); return; }
      const c = await loadCampaign(b || DEFAULT_CAMPAIGN);
      store.set('lastJoin', { room: code, campaign: c.id, name: store.get('name', ''), role: 'player' });
      const { playerView } = await import('./views/player');
      document.title = c.title;
      playerView(app, c, code);
    } else if (view === 'tv' && a) {
      const code = cleanCode(a);
      const c = await loadCampaign(b || DEFAULT_CAMPAIGN);
      store.set('lastJoin', { room: code, campaign: c.id, name: '', role: 'tv' });
      const { tvView } = await import('./views/tv');
      document.title = `${c.title} · TV`;
      tvView(app, c, code);
    } else if (view === 'help' && a === 'dm') {
      // The DM's part gives the adventure away: its own chunk (assets/dm-*), only ever linked from the DM screen.
      const { dmManualView } = await import('./views/dm-manual');
      document.title = 'DM manual · Tales of Thornwick';
      dmManualView(app);
    } else if (view === 'help') {
      const { helpView } = await import('./views/help');
      document.title = 'User manual · Tales of Thornwick';
      helpView(app);
    } else if (view === 'solo') {
      const c = await loadCampaign(a || DEFAULT_CAMPAIGN);
      const { playerView } = await import('./views/player');
      document.title = c.title;
      // With no DM to reveal things, the handbook reveals them by its own act. Only this screen loads them.
      playerView(app, c, null, await c.secrets());
    } else {
      document.title = 'Tales of Thornwick';
      homeView(app);
    }
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="home"><h1>Something went wrong</h1><p>${String((e as Error).message || e)}</p><p><a href="#/">Back to the start</a></p></div>`;
  }
}
// Each screen sets up a lot of live state; a clean page load per screen keeps it simple and leak-free.
addEventListener('hashchange', () => { if (location.hash.startsWith('#/') || location.hash === '') location.reload(); });
route();

const updateSW = registerSW({
  onNeedRefresh() {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = 'A new version is ready. <button>Update</button>';
    t.querySelector('button')!.onclick = () => updateSW(true);
    document.body.appendChild(t);
  }
});
