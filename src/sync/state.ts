/**
 * The shared game state. The DM's device holds the only full copy (saved in its local storage)
 * and is the single authority: players and the TV send intents, the DM's device applies them
 * with `apply()` and sends everyone a filtered public view (`publicView()`).
 */
export type Role = 'dm' | 'player' | 'tv';

export interface Member {
  id: string; name: string; hero: string; cls: string;
  hp: number; max: number; temp: number; ac: number; cond: string;
  pp: number;           // passive perception, handy for the DM
  online: boolean; at: number;
  hpRev: number;        // bumped when the DM changes this hero's HP, so the player's sheet follows
}
export interface Roll {
  id: string; who: string; hero: string; label: string; how: string; total: number;
  die: number; flair: string; at: number; secret?: boolean; reqId?: string; dc?: number; ok?: boolean;
}
export interface Combatant {
  id: string; name: string; kind: 'hero' | 'monster' | 'ally'; init: number;
  hp: number; max: number; ac: number; ref?: string; hidden?: boolean; note?: string;
  /** Picture URL for this combatant (a monster token from the DM's art), same-origin path only. */
  art?: string;
}
export interface RollRequest {
  id: string; label: string; key: string; dc: number; showDC: boolean; to: 'all' | string[]; at: number;
}
export interface Narration { id: string; title: string; text: string; at: number }
export interface Spotlight {
  kind: 'face' | 'item' | 'handout' | 'ending' | 'map' | 'tower' | 'monster'; id: string;
  /** Monster spotlights only: its name and portrait URL (DM art, shown because the DM chose to). */
  name?: string; src?: string;
}

export interface GameState {
  v: 1; campaign: string; room: string; started: number; rev: number;
  act: number;
  reveals: Record<string, boolean>;
  narration: Narration | null;
  spotlight: Spotlight | null;
  members: Record<string, Member>;
  rolls: Roll[];
  request: RollRequest | null;
  encounter: { on: boolean; round: number; turn: number; list: Combatant[] };
  challenge: { on: boolean; s: number; f: number; label: string; need: number };
  ending: string | null;
  showJoin: boolean;
}

/** What players and the TV receive: no monster HP, no hidden monsters, no secret rolls, no hidden DCs. */
export interface PublicCombatant { id: string; name: string; kind: Combatant['kind']; init: number; status: string; ref?: string; hp?: number; max?: number; art?: string }
export type PublicState = Omit<GameState, 'encounter' | 'rolls' | 'request'> & {
  encounter: { on: boolean; round: number; turn: number; list: PublicCombatant[] };
  rolls: Roll[];
  request: (Omit<RollRequest, 'dc'> & { dc: number | null }) | null;
};

export type Intent =
  | { t: 'hello'; name: string; role: Role }
  | { t: 'name'; name: string }
  | { t: 'claim'; hero: string; name?: string; cls: string; hp: number; max: number; temp: number; ac: number; cond: string; pp: number }
  | { t: 'release' }
  | { t: 'me'; hp: number; max: number; temp: number; ac: number; cond: string; pp: number; rev: number }
  | { t: 'roll'; roll: Omit<Roll, 'id' | 'at' | 'who'> & { who?: string } }
  | { t: 'bye' };

export type DmAction =
  | { t: 'act'; act: number }
  | { t: 'reveal'; key: string; on: boolean | null }
  | { t: 'narrate'; title: string; text: string }
  | { t: 'narrate-clear' }
  | { t: 'spotlight'; s: Spotlight | null }
  | { t: 'member-hp'; id: string; delta?: number; hp?: number }
  | { t: 'member-cond'; id: string; cond: string }
  | { t: 'kick'; id: string }
  | { t: 'request'; label: string; key: string; dc: number; showDC: boolean; to: 'all' | string[] }
  | { t: 'request-clear' }
  | { t: 'rolls-clear' }
  | { t: 'enc-add'; list: Combatant[] }
  | { t: 'enc-start' }
  | { t: 'enc-end' }
  | { t: 'enc-next'; dir?: 1 | -1 }
  | { t: 'enc-hp'; id: string; delta?: number; hp?: number }
  | { t: 'enc-init'; id: string; init: number }
  | { t: 'enc-remove'; id: string }
  | { t: 'enc-hide'; id: string; hidden: boolean }
  | { t: 'chal'; on?: boolean; s?: number; f?: number; label?: string; need?: number }
  | { t: 'ending'; id: string | null }
  | { t: 'show-join'; on: boolean }
  | { t: 'dm-roll'; roll: Omit<Roll, 'id' | 'at'> };

export const MAX_ROLLS = 30;
const s40 = (v: unknown, n = 40) => String(v ?? '').slice(0, n);
const int = (v: unknown, d = 0, lo = -999, hi = 9999) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
let idc = 0;
export const newId = () => Date.now().toString(36) + (idc++).toString(36) + Math.random().toString(36).slice(2, 5);

export function freshState(campaign: string, room: string): GameState {
  return {
    v: 1, campaign, room, started: Date.now(), rev: 0, act: 1, reveals: {}, narration: null, spotlight: null,
    members: {}, rolls: [], request: null,
    encounter: { on: false, round: 1, turn: 0, list: [] },
    challenge: { on: false, s: 0, f: 0, label: 'Talk to Morwen', need: 2 },
    ending: null, showJoin: true
  };
}

/** Bring a saved state up to date and mark everyone offline (nobody is connected yet after a reload). */
export function restore(saved: Partial<GameState> | null, campaign: string, room: string): GameState {
  const base = freshState(campaign, room);
  if (!saved || saved.v !== 1 || saved.campaign !== campaign) return base;
  const s = { ...base, ...saved, encounter: { ...base.encounter, ...saved.encounter }, challenge: { ...base.challenge, ...saved.challenge } } as GameState;
  for (const m of Object.values(s.members)) m.online = false;
  return s;
}

const sortInit = (list: Combatant[]) => list.slice().sort((a, b) => b.init - a.init || (a.kind === 'monster' ? 1 : -1) - (b.kind === 'monster' ? 1 : -1));

/** Apply something a connected player or TV asked for. `from` is their device id. Never throws. */
export function applyIntent(s: GameState, from: string, i: Intent, now = Date.now(), heroes?: string[]): GameState {
  const m = s.members[from];
  switch (i.t) {
    case 'hello':
    case 'name': {
      if (!m) return s; // only heroes appear in the party; names are kept on claim
      return bump({ ...s, members: { ...s.members, [from]: { ...m, name: s40(i.name, 30) || m.name, online: true } } });
    }
    case 'claim': {
      const hero = s40(i.hero);
      if (!hero || (heroes && !heroes.includes(hero))) return s; // only this adventure's heroes
      if (Object.values(s.members).some(x => x.id !== from && x.hero === hero)) return s; // someone else has it
      const name = s40(i.name, 30) || m?.name || '';
      const mem: Member = {
        id: from, name, hero, cls: s40(i.cls, 20), hp: int(i.hp, 1, 0), max: int(i.max, 1, 1), temp: int(i.temp, 0, 0),
        ac: int(i.ac, 10, 0, 40), cond: s40(i.cond, 80), pp: int(i.pp, 10, 0, 40), online: true, at: now, hpRev: m?.hero === hero ? m.hpRev : 0
      };
      return bump({ ...s, members: { ...s.members, [from]: mem } });
    }
    case 'release': {
      if (!m) return s;
      const members = { ...s.members }; delete members[from];
      return bump({ ...s, members, encounter: { ...s.encounter, list: s.encounter.list.filter(c => c.ref !== from) } });
    }
    case 'me': {
      if (!m) return s;
      const stale = int(i.rev, 0) < m.hpRev; // the DM changed HP since this update was made
      const next: Member = {
        ...m, online: true, at: now, temp: stale ? m.temp : int(i.temp, 0, 0), hp: stale ? m.hp : int(i.hp, m.hp, 0),
        max: int(i.max, m.max, 1), ac: int(i.ac, m.ac, 0, 40), cond: s40(i.cond, 80), pp: int(i.pp, m.pp, 0, 40)
      };
      return bump({ ...s, members: { ...s.members, [from]: next }, encounter: syncHeroHp(s.encounter, from, next) });
    }
    case 'roll': {
      const r = i.roll;
      const roll: Roll = {
        id: newId(), at: now, who: m?.name || s40(r.who, 30) || 'Someone', hero: m?.hero || '', label: s40(r.label, 60), how: s40(r.how, 90),
        total: int(r.total, 0), die: int(r.die, 20, 1, 100), flair: s40(r.flair, 60), reqId: r.reqId ? s40(r.reqId) : undefined
      };
      if (roll.reqId && s.request && s.request.id === roll.reqId) { roll.dc = s.request.dc; roll.ok = s.request.dc > 0 ? roll.total >= s.request.dc : undefined; }
      return bump({ ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) });
    }
    case 'bye':
      return m ? bump({ ...s, members: { ...s.members, [from]: { ...m, online: false } } }) : s;
  }
  return s;
}

const syncHeroHp = (e: GameState['encounter'], ref: string, m: Member) =>
  e.list.some(c => c.ref === ref) ? { ...e, list: e.list.map(c => c.ref === ref ? { ...c, hp: m.hp, max: m.max, ac: m.ac } : c) } : e;

function bump(s: GameState): GameState { return { ...s, rev: s.rev + 1 }; }

/** Apply something the DM did on their own device. */
export function applyDm(s: GameState, a: DmAction, now = Date.now()): GameState {
  switch (a.t) {
    case 'act': { const act = int(a.act, 1, 1, 5); return act === s.act ? s : bump({ ...s, act, narration: null, spotlight: null }); }
    case 'reveal': {
      const reveals = { ...s.reveals };
      if (a.on === null) delete reveals[a.key]; else reveals[a.key] = a.on;
      return bump({ ...s, reveals });
    }
    case 'narrate': return bump({ ...s, narration: { id: newId(), title: s40(a.title, 80), text: String(a.text).slice(0, 2000), at: now } });
    case 'narrate-clear': return bump({ ...s, narration: null });
    case 'spotlight': {
      const sp = a.s && a.s.kind === 'monster'
        ? { kind: 'monster' as const, id: s40(a.s.id), name: s40(a.s.name, 60), ...(a.s.src && /^\/[\w./-]+$/.test(a.s.src) ? { src: a.s.src } : {}) }
        : a.s;
      return bump({ ...s, spotlight: sp, narration: sp ? null : s.narration });
    }
    case 'member-hp': {
      const m = s.members[a.id]; if (!m) return s;
      let hp = a.hp ?? m.hp, temp = m.temp;
      if (a.delta !== undefined) {
        if (a.delta < 0) { let dmg = -a.delta; const t = Math.min(temp, dmg); temp -= t; dmg -= t; hp = m.hp - dmg; } else hp = m.hp + a.delta;
      }
      const next = { ...m, hp: Math.max(0, Math.min(m.max, Math.round(hp))), temp, hpRev: m.hpRev + 1 };
      return bump({ ...s, members: { ...s.members, [a.id]: next }, encounter: syncHeroHp(s.encounter, a.id, next) });
    }
    case 'member-cond': {
      const m = s.members[a.id]; if (!m) return s;
      return bump({ ...s, members: { ...s.members, [a.id]: { ...m, cond: s40(a.cond, 80), hpRev: m.hpRev + 1 } } });
    }
    case 'kick': {
      const members = { ...s.members }; delete members[a.id];
      return bump({ ...s, members, encounter: { ...s.encounter, list: s.encounter.list.filter(c => c.ref !== a.id) } });
    }
    case 'request': return bump({ ...s, request: { id: newId(), label: s40(a.label, 80), key: s40(a.key, 40), dc: int(a.dc, 0, 0, 40), showDC: !!a.showDC, to: a.to, at: now } });
    case 'request-clear': return bump({ ...s, request: null });
    case 'rolls-clear': return bump({ ...s, rolls: [] });
    case 'dm-roll': return bump({ ...s, rolls: [{ ...a.roll, id: newId(), at: now }, ...s.rolls].slice(0, MAX_ROLLS) });
    case 'enc-add': {
      const have = new Set(s.encounter.list.map(c => c.id));
      const list = sortInit([...s.encounter.list, ...a.list.filter(c => !have.has(c.id))]);
      return bump({ ...s, encounter: { ...s.encounter, list } });
    }
    case 'enc-start': return bump({ ...s, encounter: { ...s.encounter, on: true, round: 1, turn: 0, list: sortInit(s.encounter.list) } });
    case 'enc-end': return bump({ ...s, encounter: { on: false, round: 1, turn: 0, list: [] } });
    case 'enc-next': {
      const n = s.encounter.list.length; if (!n) return s;
      let { turn, round } = s.encounter; const dir = a.dir ?? 1;
      turn += dir;
      if (turn >= n) { turn = 0; round++; } else if (turn < 0) { turn = n - 1; round = Math.max(1, round - 1); }
      return bump({ ...s, encounter: { ...s.encounter, turn, round } });
    }
    case 'enc-hp': {
      const c = s.encounter.list.find(x => x.id === a.id); if (!c) return s;
      if (c.kind === 'hero' && c.ref) return applyDm(s, { t: 'member-hp', id: c.ref, delta: a.delta, hp: a.hp });
      const hp = Math.max(0, Math.min(c.max, a.hp ?? c.hp + (a.delta ?? 0)));
      return bump({ ...s, encounter: { ...s.encounter, list: s.encounter.list.map(x => x.id === a.id ? { ...x, hp } : x) } });
    }
    case 'enc-init': {
      const cur = s.encounter.list[s.encounter.turn]?.id;
      const list = sortInit(s.encounter.list.map(x => x.id === a.id ? { ...x, init: int(a.init, 0, -10, 50) } : x));
      return bump({ ...s, encounter: { ...s.encounter, list, turn: Math.max(0, list.findIndex(x => x.id === cur)) } });
    }
    case 'enc-remove': {
      const idx = s.encounter.list.findIndex(x => x.id === a.id); if (idx < 0) return s;
      const list = s.encounter.list.filter(x => x.id !== a.id);
      let turn = s.encounter.turn; if (idx < turn) turn--; if (turn >= list.length) turn = 0;
      return bump({ ...s, encounter: { ...s.encounter, list, turn } });
    }
    case 'enc-hide': return bump({ ...s, encounter: { ...s.encounter, list: s.encounter.list.map(x => x.id === a.id ? { ...x, hidden: a.hidden } : x) } });
    case 'chal': return bump({ ...s, challenge: { ...s.challenge, ...Object.fromEntries(Object.entries(a).filter(([k, v]) => k !== 't' && v !== undefined)) } });
    case 'ending': return bump({ ...s, ending: a.id, act: a.id ? 5 : s.act, narration: a.id ? null : s.narration, spotlight: a.id ? null : s.spotlight });
    case 'show-join': return bump({ ...s, showJoin: a.on });
  }
  return s;
}

/** Words the table sees instead of a monster's exact hit points. */
export function healthWord(hp: number, max: number) {
  if (hp <= 0) return 'Down';
  const p = hp / Math.max(1, max);
  return p >= 1 ? 'Unhurt' : p > 0.5 ? 'Hurt' : p > 0.25 ? 'Bloodied' : 'Barely standing';
}

export function publicView(s: GameState): PublicState {
  const visible = s.encounter.list.filter(c => !c.hidden);
  const cur = s.encounter.list[s.encounter.turn];
  const turn = Math.max(0, visible.findIndex(c => c.id === cur?.id));
  return {
    ...s,
    encounter: {
      on: s.encounter.on, round: s.encounter.round, turn,
      list: visible.map(c => ({
        id: c.id, name: c.name, kind: c.kind, init: c.init, ref: c.ref,
        status: healthWord(c.hp, c.max),
        ...(c.art && /^\/[\w./-]+$/.test(c.art) ? { art: c.art } : {}),
        ...(c.kind === 'hero' ? { hp: c.hp, max: c.max } : {})
      }))
    },
    rolls: s.rolls.filter(r => !r.secret),
    request: s.request ? { ...s.request, dc: s.request.showDC ? s.request.dc : null } : null
  };
}
