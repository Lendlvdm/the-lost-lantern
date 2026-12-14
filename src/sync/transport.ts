/**
 * How devices find each other. The DM's device is the host; players and the TV connect to it.
 *
 * - PeerJS (WebRTC): direct device-to-device links. A free public "broker" only introduces the
 *   devices; game data then flows directly between them. No server of our own is needed.
 * - BroadcastChannel: for a second window in the same browser (e.g. the TV window on the DM's
 *   laptop, cast to a TV). Works offline.
 *
 * Both give the same tiny interface (`Link`), so a WebSocket relay could be added later the same way.
 */
import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import { store, uid } from '../lib/store';

export interface Link {
  id: string;
  send(msg: unknown): void;
  close(): void;
  onMessage: (msg: any) => void;
  onClose: () => void;
}
export type Status = 'starting' | 'online' | 'offline' | 'error';

export const PEER_PREFIX = 'thornwick-ll-';

/** Broker settings: build-time env vars, overridable per device (`?peer=host:port/path` once). */
export function peerOptions(): PeerOptions {
  const q = new URLSearchParams(location.search).get('peer');
  if (q !== null) store.set('peer', q);
  const o = store.get<string>('peer', '') || (import.meta.env.VITE_PEER_SERVER as string | undefined) || '';
  const opts: PeerOptions = { debug: 0 };
  if (o) {
    const m = o.match(/^(?:(https?):\/\/)?([^:/]+)(?::(\d+))?(\/.*)?$/);
    if (m) {
      opts.host = m[2];
      opts.port = m[3] ? +m[3] : (m[1] === 'http' ? 80 : 443);
      opts.path = m[4] || '/';
      opts.secure = m[1] ? m[1] === 'https' : !/^(localhost|127\.|192\.168\.|10\.)/.test(m[2]);
    }
  }
  const ice = import.meta.env.VITE_ICE_SERVERS as string | undefined;
  if (ice) { try { opts.config = { iceServers: JSON.parse(ice) }; } catch { /* ignore bad JSON */ } }
  return opts;
}

/**
 * PeerJS's JSON channel refuses a message of 16300 bytes or more (an error that closes the link), and the game's
 * state late in an adventure can pass that. A bigger message goes in parts the other end puts back together. Each
 * part carries 5000 characters, at most 3 bytes each once encoded. An older app ignores parts it doesn't know.
 */
const BIG = 16000, PART = 5000;
export function toParts(m: unknown, id: string): unknown[] {
  const text = JSON.stringify(m);
  if (new TextEncoder().encode(text).byteLength < BIG) return [m];
  const n = Math.ceil(text.length / PART);
  return Array.from({ length: n }, (_, i) => ({ t: '~part', id, i, n, d: text.slice(i * PART, (i + 1) * PART) }));
}
/** Collects parts; returns the whole message once the last one is in (or the message itself if it isn't a part). */
export function partJoiner() {
  let id = '', got: string[] = [];
  return (d: any): { msg: unknown } | null => {
    if (!d || d.t !== '~part') return { msg: d };
    if (typeof d.d !== 'string' || !Number.isInteger(d.n) || !Number.isInteger(d.i) || !(d.n > 0 && d.n <= 400) || !(d.i >= 0 && d.i < d.n)) return null;
    if (d.id !== id) { id = d.id; got = new Array(d.n); }
    got[d.i] = d.d;
    for (let i = 0; i < d.n; i++) if (got[i] === undefined) return null;
    id = '';
    try { return { msg: JSON.parse(got.join('')) }; } catch { return null; }
  };
}

const wrapPeer = (c: DataConnection): Link => {
  let seq = 0;
  const join = partJoiner();
  const l: Link = { id: c.peer, send: m => { if (c.open) for (const p of toParts(m, `${Date.now().toString(36)}.${seq++}`)) c.send(p); }, close: () => c.close(), onMessage: () => {}, onClose: () => {} };
  c.on('data', d => { const r = join(d); if (r) l.onMessage(r.msg); });
  c.on('close', () => l.onClose());
  c.on('error', () => l.onClose());
  return l;
};

/* ---------------- host side ---------------- */

export class HostNet {
  private peer: Peer | null = null;
  private bc: BroadcastChannel | null = null;
  private bcLinks = new Map<string, Link>();
  private retry = 0 as unknown as ReturnType<typeof setTimeout>;
  private stopped = false;
  status: Status = 'starting';
  detail = '';
  constructor(private room: string, private onLink: (l: Link) => void, private onStatus: (s: Status, detail: string) => void) {}

  start() {
    this.stopped = false;
    this.startBc();
    this.startPeer();
  }
  stop() {
    this.stopped = true; clearTimeout(this.retry);
    this.peer?.destroy(); this.peer = null;
    this.bcLinks.forEach(l => l.onClose()); this.bcLinks.clear();
    this.bc?.close(); this.bc = null;
  }
  private set(s: Status, d = '') { this.status = s; this.detail = d; this.onStatus(s, d); }

  private startBc() {
    if (!('BroadcastChannel' in window)) return;
    const bc = this.bc = new BroadcastChannel('ll-' + this.room);
    bc.onmessage = e => {
      const { from, to, kind, msg } = e.data || {};
      if (to !== 'host' || !from) return;
      if (kind === 'open') {
        this.bcLinks.get(from)?.onClose();
        const l: Link = { id: from, send: m => bc.postMessage({ from: 'host', to: from, kind: 'msg', msg: m }), close: () => { bc.postMessage({ from: 'host', to: from, kind: 'close' }); this.bcLinks.delete(from); }, onMessage: () => {}, onClose: () => {} };
        this.bcLinks.set(from, l);
        bc.postMessage({ from: 'host', to: from, kind: 'ack' });
        this.onLink(l);
      } else if (kind === 'msg') this.bcLinks.get(from)?.onMessage(msg);
      else if (kind === 'close') { const l = this.bcLinks.get(from); this.bcLinks.delete(from); l?.onClose(); }
    };
  }

  private startPeer() {
    if (this.stopped) return;
    this.set('starting', 'Opening the table…');
    let peer: Peer;
    try { peer = new Peer(PEER_PREFIX + this.room, peerOptions()); } catch (e) { this.set('error', String(e)); return; }
    this.peer = peer;
    peer.on('open', () => this.set('online', 'Players can join'));
    peer.on('connection', c => {
      c.on('open', () => this.onLink(wrapPeer(c)));
    });
    peer.on('disconnected', () => {
      if (this.stopped || peer.destroyed) return;
      this.set('offline', 'Lost the broker, reconnecting…');
      setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 1500);
    });
    peer.on('error', (err: any) => {
      const type = err?.type || '';
      if (type === 'unavailable-id') {
        // Usually our own previous tab still holds the code for a few seconds after a reload.
        this.set('offline', 'Waiting for the room code to free up…');
        peer.destroy(); this.retry = setTimeout(() => this.startPeer(), 4000);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(type)) {
        this.set('offline', 'Can\'t reach the internet broker. Same-device windows still work.');
        peer.destroy(); this.retry = setTimeout(() => this.startPeer(), 6000);
      } else if (type === 'browser-incompatible') {
        this.set('error', 'This browser can\'t host a table.');
      }
    });
  }
}

/* ---------------- client side ---------------- */

/** Connect to the DM's device. Tries the same browser first, then WebRTC. Resolves with a Link or rejects. */
export async function connectToHost(room: string): Promise<{ link: Link; via: 'local' | 'peer'; peer?: Peer }> {
  const local = await tryBc(room);
  if (local) return { link: local, via: 'local' };
  return new Promise((resolve, reject) => {
    const peer = new Peer(PEER_PREFIX + room + '-' + uid(8), peerOptions());
    let done = false;
    const fail = (why: string) => { if (done) return; done = true; peer.destroy(); reject(new Error(why)); };
    const timer = setTimeout(() => fail('timeout'), 15000);
    peer.on('error', (err: any) => fail(err?.type === 'peer-unavailable' ? 'no-host' : (err?.type || 'error')));
    peer.on('open', () => {
      const c = peer.connect(PEER_PREFIX + room, { reliable: true, serialization: 'json' });
      c.on('open', () => {
        if (done) return; done = true; clearTimeout(timer);
        const l = wrapPeer(c);
        const close = l.close; l.close = () => { close(); peer.destroy(); };
        resolve({ link: l, via: 'peer', peer });
      });
      c.on('error', () => fail('error'));
    });
  });
}

function tryBc(room: string): Promise<Link | null> {
  if (!('BroadcastChannel' in window)) return Promise.resolve(null);
  return new Promise(resolve => {
    const me = uid(10);
    const bc = new BroadcastChannel('ll-' + room);
    let link: Link | null = null;
    const t = setTimeout(() => { if (!link) { bc.close(); resolve(null); } }, 400);
    bc.onmessage = e => {
      const { from, to, kind, msg } = e.data || {};
      if (from !== 'host' || to !== me) return;
      if (kind === 'ack' && !link) {
        clearTimeout(t);
        link = { id: 'host', send: m => bc.postMessage({ from: me, to: 'host', kind: 'msg', msg: m }), close: () => { try { bc.postMessage({ from: me, to: 'host', kind: 'close' }); } catch { /* closed */ } bc.close(); }, onMessage: () => {}, onClose: () => {} };
        resolve(link);
      } else if (kind === 'msg') link?.onMessage(msg);
      else if (kind === 'close') { link?.onClose(); bc.close(); }
    };
    bc.postMessage({ from: me, to: 'host', kind: 'open' });
    addEventListener('pagehide', () => { if (link) link.close(); }, { once: true });
  });
}
