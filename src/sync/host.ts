/** Runs on the DM's device: owns the game, saves it on this device, and keeps every screen in step. */
import { store, roomCode } from '../lib/store';
import { HostNet, type Link, type Status } from './transport';
import { applyDm, applyDmUndoable, applyIntent, intentUndo, canUndo, publicView, restore, settle, surrender, turnWork, undoDm, type DmAction, type GameState, type Intent, type Role, type Shown, type Undo } from './state';
import { rollDice, rollDamage, d } from '../lib/dice';

interface Peer { link: Link; device: string; role: Role; name: string; seen: number }

export class Host {
  state: GameState;
  net: HostNet;
  private peers = new Map<Link, Peer>();
  private subs = new Set<(s: GameState) => void>();
  private statusSubs = new Set<(s: Status, d: string) => void>();
  private sendT = 0 as unknown as ReturnType<typeof setTimeout>;
  private saveT = 0 as unknown as ReturnType<typeof setTimeout>;
  private beat = 0 as unknown as ReturnType<typeof setInterval>;

  /** `show` gives what the DM has revealed, with its text: the only revealable content phones and the TV get. */
  constructor(public campaign: string, private heroes?: string[], private show?: (s: GameState) => Shown) {
    let room = store.get<string>('room:' + campaign, '');
    if (!room) { room = roomCode(); store.set('room:' + campaign, room); }
    this.state = restore(store.get<GameState | null>('game:' + campaign, null), campaign, room);
    this.state.room = room;
    this.net = this.makeNet();
  }
  private makeNet() { return new HostNet(this.state.room, l => this.accept(l), (s, d) => this.statusSubs.forEach(f => f(s, d))); }

  start() {
    this.net.start();
    clearInterval(this.beat);
    this.beat = setInterval(() => {
      const now = Date.now();
      this.peers.forEach((p, l) => { if (now - p.seen > 20000) { l.close(); this.drop(l); } else l.send({ t: 'ping' }); });
    }, 5000);
    addEventListener('pagehide', () => this.save(true));
  }
  stop() { clearInterval(this.beat); this.peers.forEach((_, l) => l.close()); this.peers.clear(); this.net.stop(); }

  get room() { return this.state.room; }
  /** The game as the phones and the TV see it. */
  get view() { return publicView(this.state, this.show); }
  get connected() { return [...this.peers.values()]; }
  onChange(f: (s: GameState) => void) { this.subs.add(f); return () => this.subs.delete(f); }
  onStatus(f: (s: Status, d: string) => void) { this.statusSubs.add(f); f(this.net.status, this.net.detail); return () => this.statusSubs.delete(f); }

  /** The DM's last undoable action, while it can still be undone. */
  private last: Undo | null = null;
  get undoable() { return this.last && canUndo(this.state, this.last) ? this.last : null; }

  dm(a: DmAction) {
    const prev = this.state;
    const r = applyDmUndoable(this.state, a);
    this.state = r.state;
    if (r.undo) this.last = r.undo;
    // What the start of a turn brings belongs to moving the turn: one Undo takes both back.
    if (this.turnStart() && r.undo) this.last = { ...r.undo, after: this.state };
    this.settle();
    if (a.t === 'kick') this.peers.forEach((p, l) => { if (p.device === a.id) l.send({ t: 'kicked' }); });
    if (this.state !== prev) this.changed();
  }
  /** The start of a monster's turn: the light that burns it once the Hymn is sung, and a d6 for each attack recharging. */
  private turnStart() {
    const w = turnWork(this.state); if (!w) return false;
    const b = w.burn ? rollDamage([w.burn.dice], 0) : null;
    this.state = applyDm(this.state, { t: 'enc-turn', id: w.id, ...(b ? { burn: { amount: b.normal, how: b.how } } : {}), rech: w.rech.map(name => ({ name, die: d(6) })) });
    return true;
  }
  /** Hits, saves and healing settle themselves as they are rolled (while the DM has that switched on). */
  private settle() {
    const r = settle(this.state, mod => rollDice(20, 'n', mod));
    this.state = r.state;
    if (r.undo) this.last = r.undo;
    // …and a fight whose monsters give up ends itself when enough of them are down.
    const y = surrender(this.state);
    if (y.undo) { this.state = y.state; this.last = y.undo; }
  }
  /** Put back what the last action changed. False if a player has changed the same thing since. */
  undo() {
    const u = this.undoable; this.last = null;
    if (!u) return false;
    this.state = undoDm(this.state, u);
    this.changed();
    return true;
  }

  /** New room code: everyone has to join again. */
  newRoom() {
    this.stop();
    const room = roomCode(); store.set('room:' + this.campaign, room);
    this.state = { ...this.state, room, members: Object.fromEntries(Object.entries(this.state.members).map(([k, m]) => [k, { ...m, online: false }])) };
    this.net = this.makeNet(); this.start(); this.changed();
  }
  /** Start the adventure again from Act I with an empty party. Keeps the room code. */
  reset() { this.last = null; this.state = restore(null, this.campaign, this.state.room); this.changed(); }
  load(s: GameState) { this.last = null; this.state = restore({ ...s, room: this.state.room }, this.campaign, this.state.room); this.changed(); }

  private changed() {
    this.subs.forEach(f => f(this.state));
    clearTimeout(this.sendT); this.sendT = setTimeout(() => this.broadcast(), 30);
    clearTimeout(this.saveT); this.saveT = setTimeout(() => this.save(), 300);
  }
  private save(now = false) { if (now) clearTimeout(this.saveT); store.set('game:' + this.campaign, this.state); }
  private broadcast() {
    const msg = { t: 'state', s: this.view };
    this.peers.forEach((p, l) => { if (p.device) l.send(msg); });
  }

  private accept(link: Link) {
    const p: Peer = { link, device: '', role: 'player', name: '', seen: Date.now() };
    this.peers.set(link, p);
    link.onClose = () => this.drop(link);
    link.onMessage = (m: any) => {
      p.seen = Date.now();
      if (!m || typeof m !== 'object') return;
      if (m.t === 'pong') return;
      if (m.t === 'hello') {
        const device = String(m.id || '').slice(0, 40); if (!device) return;
        // One live link per device: a reload replaces the old one.
        this.peers.forEach((q, l) => { if (l !== link && q.device === device) { this.peers.delete(l); l.close(); } });
        p.device = device; p.role = m.role === 'tv' ? 'tv' : 'player'; p.name = String(m.name || '').slice(0, 30);
        link.send({ t: 'welcome', s: this.view });
        this.intent(device, { t: 'hello', name: p.name, role: p.role });
        this.subs.forEach(f => f(this.state)); // connection list changed
        return;
      }
      if (m.t === 'intent' && p.device && p.role === 'player' && m.i && typeof m.i.t === 'string') this.intent(p.device, m.i as Intent);
    };
  }
  private intent(device: string, i: Intent) {
    const prev = this.state;
    this.state = applyIntent(this.state, device, i, Date.now(), this.heroes);
    // A potion drunk lands at once, so the DM is offered Undo for it (which gives the potion back).
    const u = intentUndo(prev, this.state, i); if (u) this.last = u;
    if (this.state !== prev) { this.turnStart(); this.settle(); }
    if (this.state !== prev) this.changed();
  }
  private drop(link: Link) {
    const p = this.peers.get(link); if (!p) return;
    this.peers.delete(link);
    if (p.device && ![...this.peers.values()].some(q => q.device === p.device)) this.intent(p.device, { t: 'bye' });
    this.subs.forEach(f => f(this.state));
  }
}
