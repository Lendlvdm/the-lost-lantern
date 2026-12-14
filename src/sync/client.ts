/** Runs on player phones and the TV: keeps a live link to the DM's device and reconnects on its own. */
import { deviceId, store } from '../lib/store';
import { connectToHost, type Link } from './transport';
import { NOTHING_SHOWN, fromOlderDm, type BattleView, type Intent, type PublicState, type Role } from './state';

/** The battle map from a DM's device older than it: none on the table. */
const NO_BATTLE: BattleView = { show: false, scene: '', w: 24, h: 24, pos: {}, tpl: [], rulers: [], locked: false, fog: '' };
/** A table saved, or sent by a DM's device, from before revealed content (or the battle map) travelled in the state. */
export const filled = (s: PublicState | null) => {
  if (!s) return s;
  const n = s.shown ? (s.shown.art ? s : { ...s, shown: { ...s.shown, art: {} } }) : { ...s, shown: NOTHING_SHOWN };
  return n.battle ? n : { ...n, battle: NO_BATTLE };
};

/** A notice for when the DM's app is too old to send what it reveals (see Client.dmOutdated). Hidden to start with. */
export function outdatedNotice(root: HTMLElement) {
  const p = document.createElement('p');
  p.className = 'dmold'; p.setAttribute('role', 'status'); p.hidden = true;
  p.textContent = 'The DM\'s app needs updating: ask the DM to reload it.';
  root.appendChild(p);
  return p;
}

export type ClientStatus = 'connecting' | 'online' | 'no-host' | 'offline' | 'kicked';

export class Client {
  state: PublicState | null;
  status: ClientStatus = 'connecting';
  via: 'local' | 'peer' | '' = '';
  /** Has this device reached the DM at least once since it opened? */
  everOnline = false;
  /** The DM's app is older than this one: it doesn't send what it reveals, so nothing revealed can show here. */
  dmOutdated = false;
  readonly id = deviceId();
  private link: Link | null = null;
  private subs = new Set<(s: PublicState) => void>();
  private statusSubs = new Set<(s: ClientStatus) => void>();
  private queue: Intent[] = [];
  private tries = 0;
  private lastSeen = 0;
  private watch = 0 as unknown as ReturnType<typeof setInterval>;
  private retryT = 0 as unknown as ReturnType<typeof setTimeout>;
  private stopped = false;

  constructor(public room: string, public role: Role, public name: string) {
    this.state = filled(store.get<PublicState | null>('last:' + room, null)); // show the last known table while reconnecting
  }

  start() {
    this.stopped = false;
    this.connect();
    this.watch = setInterval(() => {
      if (this.link && Date.now() - this.lastSeen > 16000) { this.link.close(); this.lost(); }
    }, 4000);
    document.addEventListener('visibilitychange', this.onVis);
    addEventListener('online', this.onVis);
  }
  stop() {
    this.stopped = true; clearInterval(this.watch); clearTimeout(this.retryT);
    document.removeEventListener('visibilitychange', this.onVis);
    removeEventListener('online', this.onVis);
    this.link?.close(); this.link = null;
  }
  private onVis = () => { if (document.visibilityState === 'visible' && !this.link && !this.stopped && this.status !== 'kicked') { clearTimeout(this.retryT); this.tries = 0; this.connect(); } };

  onState(f: (s: PublicState) => void) { this.subs.add(f); if (this.state) f(this.state); return () => this.subs.delete(f); }
  onStatus(f: (s: ClientStatus) => void) { this.statusSubs.add(f); f(this.status); return () => this.statusSubs.delete(f); }
  private setStatus(s: ClientStatus) { this.status = s; this.statusSubs.forEach(f => f(s)); }

  send(i: Intent) {
    if (this.link && this.status === 'online') { this.link.send({ t: 'intent', i }); return; }
    if (i.t === 'me') this.queue = this.queue.filter(q => q.t !== 'me'); // only the newest sheet update matters
    this.queue.push(i);
    if (this.queue.length > 40) this.queue.shift();
  }
  rename(name: string) { this.name = name; this.send({ t: 'name', name }); }

  private async connect() {
    if (this.stopped) return;
    this.setStatus(this.tries ? 'offline' : 'connecting');
    try {
      const { link, via } = await connectToHost(this.room);
      if (this.stopped) { link.close(); return; }
      this.link = link; this.via = via; this.lastSeen = Date.now();
      link.onClose = () => { if (this.link === link) this.lost(); };
      link.onMessage = (m: any) => {
        this.lastSeen = Date.now();
        if (!m || typeof m !== 'object') return;
        if (m.t === 'ping') { link.send({ t: 'pong' }); return; }
        if (m.t === 'kicked') { this.setStatus('kicked'); this.stop(); return; }
        if ((m.t === 'state' || m.t === 'welcome') && m.s) {
          this.dmOutdated = fromOlderDm(m.s as PublicState);
          this.state = filled(m.s as PublicState);
          store.set('last:' + this.room, this.state);
          if (m.t === 'welcome') {
            this.tries = 0; this.everOnline = true; this.setStatus('online');
            const q = this.queue; this.queue = [];
            q.forEach(i => link.send({ t: 'intent', i }));
          }
          this.subs.forEach(f => f(this.state!));
        }
      };
      link.send({ t: 'hello', id: this.id, name: this.name, role: this.role });
    } catch (e) {
      this.setStatus((e as Error).message === 'no-host' ? 'no-host' : 'offline');
      this.retry();
    }
  }
  private lost() { this.link = null; if (!this.stopped && this.status !== 'kicked') { this.setStatus('offline'); this.retry(); } }
  private retry() {
    clearTimeout(this.retryT);
    const wait = Math.min(15000, 1500 * 2 ** Math.min(this.tries++, 4));
    this.retryT = setTimeout(() => this.connect(), wait);
  }
}
