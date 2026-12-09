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
import { attackDef } from '../world/attacks';

export interface Roll {
  id: string; who: string; hero: string; label: string; how: string; total: number;
  die: number; flair: string; at: number; secret?: boolean; reqId?: string; dc?: number; ok?: boolean;
  /** attack: ok means it hit. save: ok means the save succeeded. */
  kind?: 'attack' | 'save' | 'heal';
}
export interface Combatant {
  id: string; name: string; kind: 'hero' | 'monster' | 'ally'; init: number;
  hp: number; max: number; ac: number; ref?: string; hidden?: boolean; note?: string;
  /** Picture URL for this combatant (a monster token from the DM's art), same-origin path only. */
  art?: string;
}
export interface RollRequest {
  id: string; label: string; key: string; dc: number; showDC: boolean; to: 'all' | string[]; at: number;
  /** A save against damage (e.g. a monster's breath): each answer queues full, half or no damage for the DM. */
  effect?: { dmg: number; half: boolean; type: string; source: string };
  /** An initiative roll for the fight: each answer sets that hero's place in the order. */
  fightInit?: boolean;
}
/** Damage waiting for the DM to apply or skip. `save` means the target still has to roll a save (the DM rolls it). */
export interface Pending {
  id: string; at: number;
  /** A combatant id, or "m:<member id>" for a hero who isn't in the fight list. */
  target: string; targetName: string; amount: number; label: string;
  save?: { ab: number; dc: number; half: boolean; spell: string };
  /** Healing: Apply adds the amount instead of taking it away. */
  heal?: boolean;
}
/** What the fighter whose turn it is has used up this turn. Only counts for the turn in `key`. */
export interface Spent { key: string; actions: number; actionName: string; actionRolls: number; bonus: number; extra: number }
/** A roll worth remembering: a hero's natural 20 or natural 1. */
export interface Moment { hero: string; who: string; label: string; total: number; nat: 20 | 1 }
export interface Recap { rolls: number; nat20: number; nat1: number; fights: number; moments: Moment[]; top: { hero: string; label: string; total: number } | null }
const freshRecap = (): Recap => ({ rolls: 0, nat20: 0, nat1: 0, fights: 0, moments: [], top: null });
export interface Narration { id: string; title: string; text: string; at: number }
export interface Spotlight {
  kind: 'face' | 'item' | 'handout' | 'ending' | 'map' | 'tower' | 'monster' | 'hero'; id: string;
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
  encounter: { on: boolean; round: number; turn: number; list: Combatant[]; spent?: Spent };
  challenge: { on: boolean; s: number; f: number; label: string; need: number };
  ending: string | null;
  showJoin: boolean;
  /** False while the table is gathering: the TV shows the lobby (a big join code and who has sat down). */
  begun: boolean;
  /** The DM has switched sound on for the TV (dice, a turn chime, quiet ambience). */
  tvSound: boolean;
  /** A running tally for the keepsake at the end: how much was rolled, and the moments worth remembering. */
  recap: Recap;
  /** DM-only: damage from attacks, waiting for the DM's Apply. Never sent to players or the TV. */
  pending: Pending[];
}

/** What players and the TV receive: no monster HP, no hidden monsters, no secret rolls, no hidden DCs. */
export interface PublicCombatant { id: string; name: string; kind: Combatant['kind']; init: number; status: string; ref?: string; hp?: number; max?: number; art?: string }
export type PublicState = Omit<GameState, 'encounter' | 'rolls' | 'request' | 'pending'> & {
  encounter: { on: boolean; round: number; turn: number; list: PublicCombatant[]; spent?: Spent };
  rolls: Roll[];
  request: (Omit<RollRequest, 'dc' | 'effect'> & { dc: number | null }) | null;
};

export type Intent =
  | { t: 'hello'; name: string; role: Role }
  | { t: 'name'; name: string }
  | { t: 'claim'; hero: string; name?: string; cls: string; hp: number; max: number; temp: number; ac: number; cond: string; pp: number }
  | { t: 'release' }
  | { t: 'me'; hp: number; max: number; temp: number; ac: number; cond: string; pp: number; rev: number }
  | { t: 'roll'; roll: Omit<Roll, 'id' | 'at' | 'who'> & { who?: string } }
  /** A hero attacks a monster. The phone rolls; the DM's device judges against the monster's AC. */
  | { t: 'attack'; rid: string; name: string; target: string; targets?: string[]; total: number; nat: number; how: string; dmg: number; crit: number; type: string; save?: { ab: number; dc: number; half: boolean } }
  /** A hero heals someone in the fight (or themself). The phone rolls; the DM applies it. */
  | { t: 'heal'; rid: string; name: string; target: string; amount: number; how: string }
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
  | { t: 'request'; label: string; key: string; dc: number; showDC: boolean; to: 'all' | string[]; effect?: RollRequest['effect']; fightInit?: boolean }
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
  /** Leave the lobby (or go back to it). Showing or starting anything leaves it too. */
  | { t: 'begin'; on: boolean }
  | { t: 'tv-sound'; on: boolean }
  | { t: 'dm-roll'; roll: Omit<Roll, 'id' | 'at'> }
  /** A monster (or ally) attacks: rolled on the DM's device, judged against the target's AC here. */
  | { t: 'attack'; attacker: string; target: string; name: string; total: number; nat: number; how: string; dmg: number; crit: number; type: string }
  | { t: 'pending-apply'; id: string; amount?: number }
  | { t: 'pending-skip'; id: string }
  /** The DM rolled a monster's save against a hero's spell. */
  | { t: 'pending-save'; id: string; total: number; how: string }
  /** An ally (Morwen) heals a hero: rolled on the DM's device, queued like a player's healing. */
  | { t: 'dm-heal'; healer: string; target: string; name: string; amount: number; how: string }
  /** Give whoever's turn it is one more action (Action Surge, Flurry of Blows, a reaction…). */
  | { t: 'enc-extra' };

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
    ending: null, showJoin: true, begun: false, tvSound: false, recap: freshRecap(), pending: []
  };
}

/** Bring a saved state up to date and mark everyone offline (nobody is connected yet after a reload). */
export function restore(saved: Partial<GameState> | null, campaign: string, room: string): GameState {
  const base = freshState(campaign, room);
  if (!saved || saved.v !== 1 || saved.campaign !== campaign) return base;
  const s = { ...base, ...saved, encounter: { ...base.encounter, ...saved.encounter }, challenge: { ...base.challenge, ...saved.challenge } } as GameState;
  s.recap = { ...freshRecap(), ...(saved.recap || {}) };
  // A game saved before the lobby existed: it has begun if anything has happened in it.
  if (saved.begun === undefined) s.begun = s.act > 1 || !!s.narration || !!s.spotlight || !!s.ending || s.encounter.on || s.rolls.length > 0;
  for (const m of Object.values(s.members)) m.online = false;
  return s;
}

/** A natural 20 or 1 on a d20, read from how the roll describes itself ("d20 rolled 20, plus 5", "kept 1"). */
export const natOf = (r: Roll): 20 | 1 | 0 => r.die !== 20 ? 0 : /(rolled|kept) 20\b/.test(r.how) ? 20 : /(rolled|kept) 1\b/.test(r.how) ? 1 : 0;
/** Count the rolls an action added (heroes' only, never the DM's secret ones) towards the keepsake. */
function tally(prev: GameState, next: GameState): GameState {
  if (next === prev || next.rolls === prev.rolls || !next.rolls.length) return next;
  const known = new Set(prev.rolls.map(r => r.id)), heroes = new Set(Object.values(next.members).map(m => m.hero));
  const fresh = next.rolls.filter(r => !known.has(r.id) && !r.secret && r.hero && heroes.has(r.hero));
  if (!fresh.length) return next;
  const rc: Recap = { ...next.recap, moments: next.recap.moments.slice() };
  for (const r of fresh.reverse()) {
    rc.rolls++;
    const nat = natOf(r);
    if (nat === 20) rc.nat20++; else if (nat === 1) rc.nat1++;
    if (nat) rc.moments.push({ hero: r.hero, who: r.who, label: r.label, total: r.total, nat });
    if (r.die === 20 && r.kind !== 'heal' && (!rc.top || r.total > rc.top.total)) rc.top = { hero: r.hero, label: r.label, total: r.total };
  }
  rc.moments = rc.moments.slice(-24);
  return { ...next, recap: rc };
}

const sortInit = (list: Combatant[]) => list.slice().sort((a, b) => b.init - a.init || (a.kind === 'monster' ? 1 : -1) - (b.kind === 'monster' ? 1 : -1));

/** Apply something a connected player or TV asked for. `from` is their device id. Never throws. */
export function applyIntent(s: GameState, from: string, i: Intent, now = Date.now(), heroes?: string[]): GameState {
  return tally(s, applyIntentInner(s, from, i, now, heroes));
}
function applyIntentInner(s: GameState, from: string, i: Intent, now = Date.now(), heroes?: string[]): GameState {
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
      // Only a player's first answer to a request counts: a re-roll is kept as an ordinary roll.
      if (roll.reqId && s.rolls.some(x => x.reqId === roll.reqId && x.who === roll.who && x.hero === roll.hero)) roll.reqId = undefined;
      const rq = roll.reqId && s.request && s.request.id === roll.reqId ? s.request : null;
      if (rq) { roll.dc = rq.dc; roll.ok = rq.dc > 0 ? roll.total >= rq.dc : undefined; }
      let next: GameState = { ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) };
      // Only the first answer from each player counts towards a fight's initiative or a save against damage.
      if (rq && m) {
        if (rq.fightInit) {
          const c = next.encounter.list.find(x => x.kind === 'hero' && x.ref === from);
          if (c) next = setInit(next, c.id, roll.total);
        }
        if (rq.effect && rq.dc > 0) {
          const amount = roll.ok ? (rq.effect.half ? Math.floor(rq.effect.dmg / 2) : 0) : rq.effect.dmg;
          const c = next.encounter.list.find(x => x.kind === 'hero' && x.ref === from);
          if (amount > 0) next = queue(next, { target: c ? c.id : 'm:' + from, targetName: m.hero || m.name, amount, label: `${rq.effect.source}${rq.effect.type ? ` (${rq.effect.type})` : ''}, ${roll.ok ? 'saved for half' : 'failed the save'}` }, now);
        }
      }
      return bump(next);
    }
    case 'attack': {
      if (!m || !m.hero || !myTurn(s, from)) return s;                // only on your own turn
      const def = attackDef(m.hero, s40(i.name, 40));
      if (!def || def.heal) return s;                                  // only this hero's own attacks
      const sp = spentNow(s); if (!canUse(sp, def)) return s;          // one action and one bonus action a turn
      const ids = def.area && Array.isArray(i.targets) ? [...new Set(i.targets.map(x => s40(x)))].slice(0, 8) : [i.target];
      const ts = ids.map(id => s.encounter.list.find(x => x.id === id)).filter((t): t is Combatant => !!t && !t.hidden && t.kind !== 'hero');
      if (!ts.length) return s;                                         // players only aim at monsters they can see
      const dmg = int(i.dmg, 0, 0, 500), name = def.name, type = s40(i.type, 20);
      let next = withSpent(s, useUp(sp, def));
      if (def.save) {
        const save = { ab: def.save.ab, dc: int(i.save?.dc, 10, 1, 30), half: def.save.half, spell: name };
        for (const t of ts) next = queue(next, { target: t.id, targetName: t.name, amount: dmg, label: `${name}${type ? ` (${type})` : ''} from ${m.hero}`, save }, now);
        return bump(next);
      }
      return bump(resolveAttack(next, { rid: s40(i.rid, 30), who: m.name, hero: m.hero, attacker: m.hero, target: ts[0], name, total: int(i.total), nat: int(i.nat, 0, 0, 20), how: s40(i.how, 90), dmg, crit: int(i.crit, 0, 0, 999), type }, now));
    }
    case 'heal': {
      if (!m || !m.hero || !myTurn(s, from)) return s;
      const def = attackDef(m.hero, s40(i.name, 40)); if (!def?.heal) return s;
      const sp = spentNow(s); if (!canUse(sp, def)) return s;
      const t = s.encounter.list.find(x => x.id === i.target);
      if (!t || t.hidden || t.kind === 'monster' || (def.heal.self && t.ref !== from)) return s;
      const amount = def.heal.pool ? int(i.amount, 0, 1, def.heal.pool) : int(i.amount, 0, 0, 100);
      const roll: Roll = { id: s40(i.rid, 30) || newId(), at: now, who: m.name, hero: m.hero, label: s40(`${def.name} → ${t.name}`, 60), how: s40(i.how, 90), total: amount, die: 0, flair: '', kind: 'heal' };
      let next = withSpent({ ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) }, useUp(sp, def));
      if (amount > 0) next = queue(next, { target: t.id, targetName: t.name, amount, label: `${def.name} from ${m.hero}`, heal: true }, now);
      return bump(next);
    }
    case 'bye':
      return m ? bump({ ...s, members: { ...s.members, [from]: { ...m, online: false } } }) : s;
  }
  return s;
}

const syncHeroHp = (e: GameState['encounter'], ref: string, m: Member) =>
  e.list.some(c => c.ref === ref) ? { ...e, list: e.list.map(c => c.ref === ref ? { ...c, hp: m.hp, max: m.max, ac: m.ac } : c) } : e;

function bump(s: GameState): GameState { return { ...s, rev: s.rev + 1 }; }

/** Put damage in the DM's queue (newest last, at most 30). */
function queue(s: GameState, p: Omit<Pending, 'id' | 'at'>, now: number): GameState {
  return { ...s, pending: [...(s.pending || []), { ...p, id: newId(), at: now }].slice(-30) };
}

/** A combatant's Armour Class: a hero's comes from their sheet. */
const acOf = (s: GameState, c: Combatant) => c.kind === 'hero' && c.ref && s.members[c.ref] ? s.members[c.ref].ac : c.ac;

/** Judge an attack roll: a natural 20 always hits (and is a critical), a natural 1 always misses. */
function resolveAttack(s: GameState, x: { rid?: string; who: string; hero: string; attacker: string; target: Combatant; name: string; total: number; nat: number; how: string; dmg: number; crit: number; type: string }, now: number): GameState {
  const crit = x.nat === 20, hit = crit || (x.nat !== 1 && x.total >= acOf(s, x.target));
  const roll: Roll = {
    id: x.rid || newId(), at: now, who: x.who, hero: x.hero, label: s40(`${x.name} → ${x.target.name}`, 60), how: x.how, total: x.total, die: 20,
    flair: crit ? 'Critical hit!' : x.nat === 1 ? 'Natural 1. Oh no.' : '', ok: hit, kind: 'attack'
  };
  let next: GameState = { ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) };
  const amount = crit ? x.crit : x.dmg;
  if (hit && amount > 0) next = queue(next, { target: x.target.id, targetName: x.target.name, amount, label: `${x.name}${x.type ? ` (${x.type})` : ''} from ${x.attacker}${crit ? ', critical hit' : ''}` }, now);
  return next;
}

/* ---- the turn's budget: one action (more if the DM gives one) and one bonus action ---- */
export const turnKey = (s: Pick<GameState, 'encounter'>) => { const c = s.encounter.list[s.encounter.turn]; return c ? `${s.encounter.round}:${s.encounter.turn}:${c.id}` : ''; };
export const spentNow = (s: Pick<GameState, 'encounter'>): Spent => s.encounter.spent?.key === turnKey(s) ? s.encounter.spent : { key: turnKey(s), actions: 0, actionName: '', actionRolls: 0, bonus: 0, extra: 0 };
/** Can this be used now? A use of an action allows `per` rolls of the same thing (Scorching Ray's three rays). */
export function canUse(sp: Spent, def: { name: string; cost: 'action' | 'bonus'; per?: number }) {
  if (def.cost === 'bonus') return sp.bonus < 1;
  return (sp.actionName === def.name && sp.actionRolls < (def.per || 1)) || sp.actions < 1 + sp.extra;
}
export function useUp(sp: Spent, def: { name: string; cost: 'action' | 'bonus'; per?: number }): Spent {
  if (def.cost === 'bonus') return { ...sp, bonus: sp.bonus + 1 };
  if (sp.actionName === def.name && sp.actionRolls < (def.per || 1)) return { ...sp, actionRolls: sp.actionRolls + 1 };
  return { ...sp, actions: sp.actions + 1, actionName: def.name, actionRolls: 1 };
}
const withSpent = (s: GameState, sp: Spent): GameState => ({ ...s, encounter: { ...s.encounter, spent: sp } });
/** Is it this player's hero's turn in a running fight? */
const myTurn = (s: GameState, from: string) => { const c = s.encounter.list[s.encounter.turn]; return s.encounter.on && !!c && c.kind === 'hero' && c.ref === from; };

/** Change a combatant's initiative and re-sort, keeping the turn on whoever's acting. */
function setInit(s: GameState, id: string, init: number): GameState {
  const cur = s.encounter.list[s.encounter.turn]?.id;
  const list = sortInit(s.encounter.list.map(x => x.id === id ? { ...x, init: int(init, 0, -10, 50) } : x));
  return { ...s, encounter: { ...s.encounter, list, turn: Math.max(0, list.findIndex(x => x.id === cur)) } };
}

const ABILITY = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];

/** Apply something the DM did on their own device. The first thing shown or started also takes the TV out of the lobby. */
export function applyDm(s: GameState, a: DmAction, now = Date.now()): GameState {
  let n = tally(s, applyDmInner(s, a, now));
  if (a.t === 'enc-start' && n !== s) n = { ...n, recap: { ...n.recap, fights: n.recap.fights + 1 } };
  const starts = a.t === 'narrate' || a.t === 'act' || a.t === 'enc-start' || a.t === 'request' || (a.t === 'spotlight' && !!a.s) || (a.t === 'ending' && !!a.id);
  return n !== s && !n.begun && starts ? { ...n, begun: true } : n;
}
function applyDmInner(s: GameState, a: DmAction, now = Date.now()): GameState {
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
        : a.s && a.s.kind === 'hero' ? { kind: 'hero' as const, id: s40(a.s.id, 40) }
        : a.s;
      // Pictures that follow the fight's turns leave the read-aloud text where it is.
      return bump({ ...s, spotlight: sp, narration: sp && sp.kind !== 'hero' && sp.kind !== 'monster' ? null : s.narration });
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
      // Their hero leaves the fight too; the turn stays with whoever had it (or passes on, if it was theirs).
      const idx = s.encounter.list.findIndex(c => c.ref === a.id);
      const list = s.encounter.list.filter(c => c.ref !== a.id);
      let turn = s.encounter.turn; if (idx >= 0 && idx < turn) turn--; if (turn >= list.length) turn = 0;
      return bump({ ...s, members, encounter: { ...s.encounter, list, turn } });
    }
    case 'request': return bump({ ...s, request: {
      id: newId(), label: s40(a.label, 80), key: s40(a.key, 40), dc: int(a.dc, 0, 0, 40), showDC: !!a.showDC, to: a.to, at: now,
      ...(a.effect ? { effect: { dmg: int(a.effect.dmg, 0, 0, 500), half: !!a.effect.half, type: s40(a.effect.type, 20), source: s40(a.effect.source, 60) } } : {}),
      ...(a.fightInit ? { fightInit: true } : {})
    } });
    case 'attack': {
      const att = s.encounter.list.find(x => x.id === a.attacker), t = s.encounter.list.find(x => x.id === a.target);
      if (!att || !t) return s;
      return bump(resolveAttack(s, { who: att.name, hero: '', attacker: att.name, target: t, name: s40(a.name, 40), total: int(a.total), nat: int(a.nat, 0, 0, 20), how: s40(a.how, 90), dmg: int(a.dmg, 0, 0, 500), crit: int(a.crit, 0, 0, 999), type: s40(a.type, 20) }, now));
    }
    case 'enc-extra': { if (!s.encounter.list.length) return s; const sp = spentNow(s); return bump(withSpent(s, { ...sp, extra: sp.extra + 1 })); }
    case 'dm-heal': {
      const h = s.encounter.list.find(x => x.id === a.healer), t = s.encounter.list.find(x => x.id === a.target);
      if (!h || !t) return s;
      const amount = int(a.amount, 0, 0, 100);
      const roll: Roll = { id: newId(), at: now, who: h.name, hero: '', label: s40(`${a.name} → ${t.name}`, 60), how: s40(a.how, 90), total: amount, die: 0, flair: '', kind: 'heal' };
      const next = { ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) };
      return bump(amount > 0 ? queue(next, { target: t.id, targetName: t.name, amount, label: `${s40(a.name, 40)} from ${h.name}`, heal: true }, now) : next);
    }
    case 'pending-skip': return bump({ ...s, pending: s.pending.filter(p => p.id !== a.id) });
    case 'pending-apply': {
      const p = s.pending.find(x => x.id === a.id); if (!p || p.save) return s;
      const amount = int(a.amount ?? p.amount, 0, 0, 999);
      const rest = { ...s, pending: s.pending.filter(x => x.id !== a.id) };
      if (!amount) return bump(rest);
      const delta = p.heal ? amount : -amount;
      if (p.target.startsWith('m:')) return applyDm(rest, { t: 'member-hp', id: p.target.slice(2), delta });
      return s.encounter.list.some(x => x.id === p.target) ? applyDm(rest, { t: 'enc-hp', id: p.target, delta }) : bump(rest);
    }
    case 'pending-save': {
      const p = s.pending.find(x => x.id === a.id); if (!p || !p.save) return s;
      const total = int(a.total), saved = total >= p.save.dc;
      const roll: Roll = { id: newId(), at: now, who: p.targetName, hero: '', label: s40(`${ABILITY[p.save.ab]} save vs ${p.save.spell}`, 60), how: s40(a.how, 90), total, die: 20, flair: '', dc: p.save.dc, ok: saved, kind: 'save' };
      const amount = saved ? (p.save.half ? Math.floor(p.amount / 2) : 0) : p.amount;
      const pending = s.pending.flatMap(x => x.id !== p.id ? [x] : amount > 0 ? [{ ...x, amount, save: undefined, label: `${x.label}, ${saved ? 'saved for half' : 'failed the save'}` }] : []);
      return bump({ ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS), pending });
    }
    case 'request-clear': return bump({ ...s, request: null });
    case 'rolls-clear': return bump({ ...s, rolls: [] });
    case 'dm-roll': return bump({ ...s, rolls: [{ ...a.roll, id: newId(), at: now }, ...s.rolls].slice(0, MAX_ROLLS) });
    case 'enc-add': {
      const have = new Set(s.encounter.list.map(c => c.id));
      const list = sortInit([...s.encounter.list, ...a.list.filter(c => !have.has(c.id))]);
      // A late arrival slots into the order without taking the turn from whoever has it.
      const cur = s.encounter.on ? s.encounter.list[s.encounter.turn]?.id : undefined;
      const turn = cur ? Math.max(0, list.findIndex(x => x.id === cur)) : s.encounter.turn;
      return bump({ ...s, encounter: { ...s.encounter, list, turn } });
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
    case 'enc-hide': {
      const c = s.encounter.list.find(x => x.id === a.id); if (!c) return s;
      // Hiding a monster also takes its picture off the TV, if its turn put it there.
      const shown = a.hidden && s.spotlight?.kind === 'monster' && s.spotlight.name === c.name;
      return bump({ ...s, spotlight: shown ? null : s.spotlight, encounter: { ...s.encounter, list: s.encounter.list.map(x => x.id === a.id ? { ...x, hidden: a.hidden } : x) } });
    }
    case 'chal': return bump({ ...s, challenge: { ...s.challenge, ...Object.fromEntries(Object.entries(a).filter(([k, v]) => k !== 't' && v !== undefined)) } });
    case 'ending': return bump({ ...s, ending: a.id, act: a.id ? 5 : s.act, narration: a.id ? null : s.narration, spotlight: a.id ? null : s.spotlight });
    case 'show-join': return bump({ ...s, showJoin: a.on });
    case 'begin': return a.on === s.begun ? s : bump({ ...s, begun: a.on });
    case 'tv-sound': return a.on === s.tvSound ? s : bump({ ...s, tvSound: a.on });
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
  const { pending: _dmOnly, ...shared } = s;   // the DM's damage queue never leaves the DM's device
  return {
    ...shared,
    encounter: {
      on: s.encounter.on, round: s.encounter.round, turn, spent: spentNow(s),
      list: visible.map(c => ({
        id: c.id, name: c.name, kind: c.kind, init: c.init, ref: c.ref,
        status: healthWord(c.hp, c.max),
        ...(c.art && /^\/[\w./-]+$/.test(c.art) ? { art: c.art } : {}),
        ...(c.kind === 'hero' ? { hp: c.hp, max: c.max } : {})
      }))
    },
    rolls: s.rolls.filter(r => !r.secret),
    request: s.request ? (({ effect: _dmg, ...r }) => ({ ...r, dc: r.showDC ? r.dc : null }))(s.request) : null
  };
}

/* ---------------- undo (the DM's last action) ---------------- */
/** The parts of the game an action changes. Undo puts back only these, so nothing a player did since is lost. */
export type UndoKey = 'act' | 'narration' | 'spotlight' | 'ending' | 'encounter' | 'pending' | 'challenge' | 'hp';
/** `quiet`: a frequent, small change (a turn, a few hit points): Undo is offered without a reminder popping up. */
export interface Undo { label: string; keys: UndoKey[]; quiet?: boolean; before: GameState; after: GameState }

const hpOf = (s: GameState) => Object.values(s.members).map(m => `${m.id}:${m.hp}:${m.temp}`).sort().join('|');
const ACTS = ['', 'Act I', 'Act II', 'Act III', 'Act IV', 'Dawn'];

/** Apply a DM action and say how to undo it. `undo` is null when nothing changed or the action isn't one to undo. */
export function applyDmUndoable(s: GameState, a: DmAction): { state: GameState; undo: Undo | null } {
  const state = applyDm(s, a);
  if (state === s) return { state, undo: null };
  const nameOf = (id: string) => s.encounter.list.find(c => c.id === id)?.name || s.members[id]?.hero || 'them';
  const hpWords = (id: string) => {
    const b = s.encounter.list.find(c => c.id === id) || s.members[id], n = state.encounter.list.find(c => c.id === id) || state.members[id];
    if (!b || !n || b.hp === n.hp) return 'Hit points changed';
    return `${nameOf(id)} ${n.hp < b.hp ? 'took' : 'healed'} ${Math.abs(n.hp - b.hp)}`;
  };
  let u: { label: string; keys: UndoKey[]; quiet?: boolean } | null = null;
  switch (a.t) {
    case 'act': u = { label: `Moved the party to ${ACTS[state.act] || 'a new act'}`, keys: ['act', 'narration', 'spotlight'] }; break;
    case 'ending': if (a.id) u = { label: 'Showed the ending', keys: ['ending', 'act', 'narration', 'spotlight'] }; break;
    case 'enc-start': u = { label: 'Started the fight', keys: ['encounter'], quiet: true }; break;
    case 'enc-next': u = { label: a.dir === -1 ? 'Went back a turn' : `Next turn: ${state.encounter.list[state.encounter.turn]?.name || ''}`, keys: ['encounter'], quiet: true }; break;
    case 'enc-end': u = { label: 'Ended the fight', keys: ['encounter', 'pending'] }; break;
    case 'enc-remove': u = { label: `Removed ${nameOf(a.id)} from the fight`, keys: ['encounter', 'pending'] }; break;
    case 'enc-hp': case 'member-hp': u = { label: hpWords(a.id), keys: ['encounter', 'hp'], quiet: true }; break;
    case 'pending-apply': { const p = s.pending.find(x => x.id === a.id); u = { label: p ? `${p.heal ? 'Healed' : 'Applied damage to'} ${p.targetName}` : 'Applied', keys: ['pending', 'encounter', 'hp'], quiet: true }; break; }
    case 'pending-skip': u = { label: 'Skipped it', keys: ['pending'], quiet: true }; break;
    case 'chal': if (a.s !== undefined || a.f !== undefined) u = { label: 'Changed the talk\'s tally', keys: ['challenge'], quiet: true }; break;
  }
  return { state, undo: u ? { ...u, before: s, after: state } : null };
}

/** True while nobody else has touched what the undo would put back. */
export function canUndo(now: GameState, u: Undo) {
  return now.started === u.after.started && u.keys.every(k => k === 'hp' ? hpOf(now) === hpOf(u.after) : now[k] === u.after[k]);
}

/** Put back what the action changed. Returns the same state if it's too late. */
export function undoDm(now: GameState, u: Undo): GameState {
  if (!canUndo(now, u)) return now;
  const next = { ...now } as GameState;
  for (const k of u.keys) {
    if (k === 'hp') {
      const members = { ...now.members };
      for (const m of Object.values(now.members)) {
        const b = u.before.members[m.id];
        if (b && (b.hp !== m.hp || b.temp !== m.temp)) members[m.id] = { ...m, hp: b.hp, temp: b.temp, hpRev: m.hpRev + 1 };   // the player's sheet follows
      }
      next.members = members;
    } else (next as any)[k] = u.before[k];
  }
  return bump(next);
}
