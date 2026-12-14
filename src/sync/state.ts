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
  /** Their hero's last moment, in the player's own words, once the ending is showing. */
  last?: string;
  /** What this hero has won along the way (a festival prize): theirs to keep, with no effect on any roll. */
  prizes?: Prize[];
  /** The money on their sheet, as their phone last told the DM's device (missing until a phone on this app has). */
  coins?: Coins;
  /** Changed each time the DM's device changes `coins` (a sale), so the player's sheet follows and an older report is ignored. */
  coinsId?: string;
}
/**
 * What the DM's device counts for each hero, by hero (so it stays with the hero if their player leaves and comes
 * back): potions of healing, and what they bought. A phone can't change it: only drinking and the DM's sales do.
 */
export interface Kit { potions: number; bought: string[] }
/** Every hero starts with one potion of healing. */
export const START_POTIONS = 1;
/** A hero's kit: what the DM's device has counted, or what every hero starts with. */
export const kitOf = (s: { kit?: Record<string, Kit> }, hero: string): Kit => s.kit?.[hero] ?? { potions: START_POTIONS, bought: [] };
/** Something a success wins. `gold` is added to the winner's own sheet by their phone. */
export interface Award { name: string; gold?: number }
export interface Prize extends Award { id: string; from: string }
import { attackDef, POTION, POTION_HEALS } from '../world/attacks';
import { coins as coinsIn, coinsText, addCoins, pay, sameCoins, type Coins, type Price } from '../lib/coins';
import { heroByName, classOf, defSheet, skB, SKILLS } from '../world/rules.js';
import { feet, ftLabel, speedOf } from '../world/templates';
import type { ArtSet, Ending, Face, Floor, Handout, Item, MapLabel, Secrets } from '../campaigns/types';

export interface Roll {
  id: string; who: string; hero: string; label: string; how: string; total: number;
  die: number; flair: string; at: number; secret?: boolean; reqId?: string; dc?: number; ok?: boolean;
  /** attack: ok means it hit. save: ok means the save succeeded. */
  kind?: 'attack' | 'save' | 'heal';
  /** Who it was aimed at (an attack or healing), by name. */
  to?: string;
  /** What came of it once it landed: hit points taken off, or given back for healing. */
  dealt?: number;
  /** Why the damage was more or less than rolled ("weak to radiant: doubled"). The table learns it by seeing it. */
  note?: string;
}
/** Something that changes a monster when a moment in the story happens (the Keeper's Hymn is sung beside the lantern). */
export interface React {
  flag: string; label: string; done: string;
  /** It loses whatever it took half damage from. */
  dropResist?: boolean;
  /** From then on it takes this at the start of each of its turns. */
  burn?: { dice: string; type: string; name: string };
  /** Read-aloud text that goes on the TV when it happens. */
  read?: { title: string; text: string };
  /** What the ending says about it: `by` with {hero} for whoever made it happen, `all` when nobody in particular did. */
  deed?: { by: string; all: string };
  /** What it says on its next turn. */
  says?: string;
  /** A card for every screen when it happens ("The Whisper unravels"). */
  beat?: { title: string; text: string };
  /** These used-up attacks come back at once. */
  recharge?: string[];
  /** It goes for whoever made it happen (the singer): named on the DM's row. */
  aim?: boolean;
  /** It switches sides and becomes this monster, fighting beside the heroes (Morwen talked round), on `ally`'s hit
   * points and Armour Class (the DM's screen fills them in from that monster's stat block). */
  becomes?: string; ally?: { hp: number; ac: number };
}
/** A count-down the whole table can see (the lantern's flame): it drops one each round until `flag` happens. */
export interface Clock { name: string; v: number; max: number; low: number; flag?: string; lit?: boolean; lowText: string; outText: string;
  /** DM-only: after this many rounds with no `flag`, the DM is given a hint to voice: `ally`'s words if that ally is fighting, else `hint`'s. */
  hintAfter?: number; hint?: { who: string; text: string }; ally?: { key: string; who: string; text: string } }
/** A cheer from a player's phone, for the TV. */
export interface Cheer { id: string; hero: string; who: string; kind: string; at: number }
export const CHEERS: [string, string][] = [['huzzah', 'Huzzah!'], ['ohno', 'Oh no!'], ['ha', 'Ha!'], ['careful', 'Careful!']];
export interface Combatant {
  id: string; name: string; kind: 'hero' | 'monster' | 'ally'; init: number;
  hp: number; max: number; ac: number; ref?: string; hidden?: boolean; note?: string;
  /** DM-only: the band's leader (Chief Grizzlenose, Old Silvereye). The rest give up once it drops. */
  lead?: boolean;
  /** A monster's or ally's conditions, as the DM typed them (a hero's are on their sheet). The table sees them. */
  cond?: string;
  /** Picture URL for this combatant (a monster token from the DM's art), same-origin path only. */
  art?: string;
  /** DM-only: its six saving-throw bonuses (STR … CHA), so its saves can be rolled without the DM. */
  sv?: number[];
  /** DM-only: how it takes each kind of damage: 0 immune, 0.5 resists, 2 weak to it. */
  mods?: Record<string, number>;
  /** DM-only: what changes it when a story moment happens, and whether that has happened. */
  react?: React; lit?: boolean;
  /** DM-only: attacks that must recharge (name → the least it needs on a d6), the ones used up, and what the last roll said. */
  rech?: Record<string, number>; used?: string[]; rechNote?: string;
  /** DM-only: the turn its start-of-turn work was last done for. */
  tk?: string;
  /** A hostile who can be talked round to the heroes' side mid-fight (Morwen): what a hero rolls, against what, and what every screen says when she turns. */
  talk?: TalkRound;
}
export interface TalkRound { label: string; key: string; dc: number; beat?: { title: string; text: string } }
export interface RollRequest {
  id: string; label: string; key: string; dc: number; showDC: boolean; to: 'all' | string[]; at: number;
  /** A save against damage (e.g. a monster's breath): each answer queues full, half or no damage for the DM. */
  effect?: { dmg: number; half: boolean; type: string; source: string; /** What else a failed save does (Disadvantage on the next attack). */ fail?: string };
  /** An initiative roll for the fight: each answer sets that hero's place in the order. */
  fightInit?: boolean;
  /** With fightInit: the fight starts by itself once everyone asked has rolled. */
  start?: boolean;
  /** Each answer counts for or against the talk (the challenge tally): a pass is a success, a miss a failure. */
  tally?: boolean;
  /** A group check: the party succeeds together if half or more pass. Otherwise each hero stands or falls alone. */
  group?: boolean;
  /** The first success makes a story moment happen (see React): the Hymn is sung. */
  flag?: string;
  /** The first success makes a friend of someone the party has met (Cinder the raven). */
  bond?: string;
  /** A choice: each player picks one of these and rolls it, against its own DC (the festival's three games). */
  options?: RollOption[];
  /** What a success wins, when the request is for one roll rather than a choice. */
  award?: Award;
}
export interface RollOption { label: string; key: string; dc: number; prize?: string; award?: Award }
/** Something that has just happened in the story, for every screen to say (a friend comes to the rescue). */
export interface Beat { id: string; title: string; text: string }
/** How the last roll request came out, for every screen: how many passed, and (for a group check) whether the party did. */
export interface Check { id: string; label: string; ok: number; n: number; group: boolean; pass: boolean; who: string[]; /** Who won what, when there were prizes. */ wins?: { hero: string; prize: string }[] }
/** Damage waiting for the DM to apply or skip. `save` means the target still has to roll a save (the DM rolls it). */
export interface Pending {
  id: string; at: number;
  /** A combatant id, or "m:<member id>" for a hero who isn't in the fight list. */
  target: string; targetName: string; amount: number; label: string;
  save?: { ab: number; dc: number; half: boolean; spell: string };
  /** Healing: Apply adds the amount instead of taking it away. */
  heal?: boolean;
  /** The roll this came from: once it lands, that roll says what it did. */
  rid?: string;
  /** Kept for the DM to look at (an Undo put it back): never applied automatically. */
  held?: boolean;
  /** Why the amount differs from what was rolled (a weakness, a resistance). */
  note?: string;
}
/** What the fighter whose turn it is has used up this turn. Only counts for the turn in `key`. */
export interface Spent { key: string; actions: number; actionName: string; actionRolls: number; bonus: number; extra: number; /** They have tried to talk a hostile round this turn (one try a turn). */ talked?: boolean }
/** A roll worth remembering: a hero's natural 20 or natural 1. */
export interface Moment { hero: string; who: string; label: string; total: number; nat: 20 | 1 }
/** A story moment the ending names: who made it happen, and its line once the monster that answers to it has said
 * what it is (React.deed), so the words reach the table only when it happens. */
export interface Deed { flag: string; by: string; text?: string }
/** The ending's lines for the deeds done (who sang the Hymn), once their words have come with the moment. */
export const deedLines = (s: { deeds?: Deed[] }) => (s.deeds || []).flatMap(d => d.text ? [d.text] : []);
/** Each player's vote (member id → the hero they chose), and whether the result is showing. */
export interface Mvp { votes: Record<string, string>; shown?: boolean }
/** What the table sees of the vote: how many have voted (and which members, so a phone knows its vote is in), never for whom, and the result once it is shown. */
export interface PublicMvp { voted: string[]; voters: number; result?: { heroes: string[]; votes: number } }
/**
 * The vote as the table sees it. Every seated hero's player has one vote, for anyone but their own hero; with fewer than
 * two heroes there is nobody to choose between, so no vote. The most votes wins; a tie gives joint MVPs.
 */
export function mvpView(s: Pick<GameState, 'members' | 'mvp' | 'ending'>): PublicMvp | undefined {
  const seated = Object.values(s.members).filter(m => m.hero), heroes = new Set(seated.map(m => m.hero));
  if (!s.ending || heroes.size < 2) return undefined;
  const votes = Object.entries(s.mvp?.votes || {}).filter(([id, h]) => s.members[id]?.hero && heroes.has(h) && s.members[id].hero !== h);
  const view: PublicMvp = { voted: votes.map(([id]) => id), voters: seated.length };
  if (!s.mvp?.shown || !votes.length) return view;
  const n = new Map<string, number>();
  for (const [, h] of votes) n.set(h, (n.get(h) || 0) + 1);
  const top = Math.max(...n.values());
  return { ...view, result: { heroes: [...n].filter(([, v]) => v === top).map(([h]) => h).sort(), votes: top } };
}
/** "Maren Holt, with 2 votes" or "Maren Holt and Moss, with 1 vote each". */
export function mvpWords(r: NonNullable<PublicMvp['result']>) {
  const names = r.heroes.length > 1 ? `${r.heroes.slice(0, -1).join(', ')} and ${r.heroes[r.heroes.length - 1]}` : r.heroes[0];
  return `${names}, with ${r.votes} ${r.votes === 1 ? 'vote' : 'votes'}${r.heroes.length > 1 ? ' each' : ''}`;
}
export interface Recap { rolls: number; nat20: number; nat1: number; fights: number; moments: Moment[]; top: { hero: string; label: string; total: number } | null }
const freshRecap = (): Recap => ({ rolls: 0, nat20: 0, nat1: 0, fights: 0, moments: [], top: null });
export interface Narration { id: string; title: string; text: string; at: number }
export interface Spotlight {
  kind: 'face' | 'item' | 'handout' | 'ending' | 'map' | 'tower' | 'monster' | 'hero'; id: string;
  /** Monster spotlights only: its name and portrait URL (DM art, shown because the DM chose to). */
  name?: string; src?: string;
}

/** `name` is the fight's name from the guide, `art` a picture for the TV when it starts (same-origin path only). */
export interface Encounter {
  on: boolean; round: number; turn: number; list: Combatant[]; spent?: Spent; name?: string; art?: string;
  /** Fights from the guide that were folded into this one before the one it is now named after. */
  also?: string[];
  /** DM-only: these monsters give up once this share of them is down (0.5: half), or once `rounds` rounds are over.
   * The fight then ends by itself. */
  giveUp?: GiveUp;
  /** A count-down for the fight, shown to everyone. */
  clock?: Clock;
}
export interface GiveUp { at: number; rounds?: number; title: string; text: string }
/** A fight that ended because the monsters still standing gave up. Every screen says so. */
export interface Yielded { id: string; names: string[]; title: string; text: string }

/* ---------------- the battle map (Part C) ---------------- */
/** A token's place, in feet from the map's top-left corner (not squares: tokens move freely). `s`: its size in feet (5, or 10 for Large). */
export interface Spot { x: number; y: number; s?: number }
/** A spell or effect area on the map. `x`,`y`: its origin (a cone's or line's tip, a sphere's or cube's centre); `angle` in degrees. */
export interface Tpl { id: string; by: string; shape: 'cone' | 'sphere' | 'cube' | 'line'; size: number; x: number; y: number; angle: number; label: string; /** It follows this token (an aura, a reach ring). */ on?: string; /** Tokens the DM has put in or taken out by hand. */ incl?: string[]; excl?: string[] }
export interface Ruler { x1: number; y1: number; x2: number; y2: number }
/** A hero's last move from their phone: when (for the throttle), from and to (for the DM's Undo), and in a fight the turn and where it began (for their speed). */
export interface HeroMove { at: number; from?: { x: number; y: number }; to?: { x: number; y: number }; turn?: string; start?: { x: number; y: number } }
export interface Battle {
  /** On the TV and the phones. */
  show: boolean;
  /** The scene's key, its picture (a same-origin path, from the DM's guide) and its size in 5-ft squares. */
  scene: string; art?: string; w: number; h: number;
  /** Hero tokens are keyed by member id, monsters by their fight-tracker id. */
  pos: Record<string, Spot>;
  tpl: Tpl[]; rulers: Ruler[];
  /** Players can't move their own heroes. */
  locked: boolean;
  /** Where the last token the DM dragged came from, for the DM's Undo last move. */
  last?: { id: string } & Spot;
  /** The DM's fog of war over each scene, packed (see packFog). */
  fog?: Record<string, string>;
  /** Each hero's last move from their phone. Never sent to the table. */
  mv?: Record<string, HeroMove>;
}
/**
 * The battle map as a screen draws it. The table's (see battleView) has the scene's picture and grid while the map is
 * on the table, the fog over it, and only the tokens the table can see. `from`: where the hero whose turn it is began
 * it, once they have moved. `last` and `undo` are on the DM's own map only.
 */
export interface BattleView {
  show: boolean; scene: string; art?: string; w: number; h: number;
  pos: Record<string, Spot>; tpl: Tpl[]; rulers: Ruler[]; locked: boolean; fog: string;
  from?: { id: string; x: number; y: number };
  last?: { id: string } & Spot;
  /** Heroes whose last move from their phone the DM can put back. */
  undo?: string[];
}
const freshBattle = (): Battle => ({ show: false, scene: 'blank', w: 24, h: 24, pos: {}, tpl: [], rulers: [], locked: false });

export interface GameState {
  v: 1; campaign: string; room: string; started: number; rev: number;
  act: number;
  reveals: Record<string, boolean>;
  narration: Narration | null;
  spotlight: Spotlight | null;
  members: Record<string, Member>;
  rolls: Roll[];
  request: RollRequest | null;
  check: Check | null;
  /** The last fight that ended in a surrender (see `surrender`). */
  yielded: Yielded | null;
  /** The last few cheers from the players' phones. */
  cheers: Cheer[];
  /** Friends the party has made along the way ('pip', 'cinder'): they come back at the end. */
  bonds: string[];
  /** Things that can only be done once and have been ('gift:diary', 'boon:pip'). */
  used: string[];
  /** The last story beat, for every screen. */
  beat: Beat | null;
  /** DM-only: the story moments that have happened (the Hymn), so a monster that joins later still answers to them. */
  happened?: string[];
  /** What the ending names (who sang the Hymn): each story moment the first time it happens, and the hero who made it
   * happen ('' when the DM marked it with no one in particular). It lasts to the end; Undo of the DM's tap takes it back. */
  deeds?: Deed[];
  /** The vote for the evening's MVP, once the ending is on the table. Who voted for whom stays on the DM's device. */
  mvp?: Mvp;
  encounter: Encounter;
  challenge: { on: boolean; s: number; f: number; label: string; need: number };
  ending: string | null;
  showJoin: boolean;
  /** The TV's "People you've met" panel (faces the party has met) beside the map. Missing on older games: on. */
  showKnown: boolean;
  /** False while the table is gathering: the TV shows the lobby (a big join code and who has sat down). */
  begun: boolean;
  /** The DM has switched sound on for the TV (dice, a turn chime, quiet ambience). */
  tvSound: boolean;
  /** A running tally for the keepsake at the end: how much was rolled, and the moments worth remembering. */
  recap: Recap;
  /** DM-only: damage and healing waiting for the DM. Never sent to players or the TV. */
  pending: Pending[];
  /** Hits, saves and healing are worked out and applied as they are rolled. Off: each one waits for the DM's Apply. */
  auto: boolean;
  /** The battle map: its scene, the tokens' places, templates, rulers and fog. The table gets battleView's part of it. */
  battle: Battle;
  /** Potions and purchases, by hero (see Kit). Missing from a DM on an older app. */
  kit: Record<string, Kit>;
}

/**
 * What the DM has revealed, with its text: the only way faces, floors, map labels, items, handouts and endings reach
 * a phone or the TV. Lists keep the campaign's order, with null for each thing not revealed yet (the screens show
 * "Not discovered yet" there).
 */
export interface Shown {
  faces: (Face | null)[]; items: (Item | null)[]; handouts: (Handout | null)[]; ending: Ending | null;
  /** Goods bought by at least one hero; no shop names or pictures travel before a sale. */
  shopItems?: Item[];
  /**
   * Every floor once all of them are revealed, otherwise null. Phones and TVs on an older app read only this, and draw
   * the whole cut-away tower as soon as it is set, so it stays null while any floor is hidden. Read it with floorsOf.
   */
  floors: Floor[] | null;
  /** The floors revealed so far, top first; null while none is (the tower is hidden). Missing from a DM on an older app. */
  someFloors?: Floor[] | null;
  /** Some of the tower's floors are still hidden (how many isn't said). Missing from a DM on an older app. */
  moreFloors?: boolean;
  /** Where a "Not discovered yet" row goes among someFloors: before the floor at each index (the length: after the last). */
  hiddenAt?: number[];
  /** The map's place names that are revealed, and nothing about the others. Missing from a DM on an older app. */
  labels?: ShownLabel[];
  /** The pictures of what is revealed, by slot (face.pip.portrait, tower.cutaway…): nothing else's. */
  art: ArtSet;
  /** The battle map's scene is hidden: publicView sends its grid and tokens without the picture. Read by publicView
   * on the DM's device and never sent (see shownFor). */
  hideScene?: boolean;
}
/** A same-origin picture path (in dev, Vite adds ?no-inline to the DM art). */
const ART_PATH = /^\/[\w./-]+(\?no-inline)?$/;
export type ShownLabel = Omit<MapLabel, 'a'>;
export const NOTHING_SHOWN: Shown = { faces: [], items: [], handouts: [], floors: null, someFloors: null, moreFloors: false, hiddenAt: [], labels: [], ending: null, art: {} };
/** The floors revealed so far, from a DM on this app or an older one. */
export const floorsOf = (sh: Pick<Shown, 'floors' | 'someFloors'>) => sh.someFloors !== undefined ? sh.someFloors : sh.floors;
/** A DM on an older app doesn't send the map's place names (or the tower's floors one by one), or the battle map: ask them to reload. */
export const fromOlderDm = (s: { shown?: Partial<Shown>; battle?: unknown }) => !s.shown || !Array.isArray(s.shown.labels) || !s.battle;

/** What players and the TV receive: no reveal switches (only what they reveal, in `shown`), no monster HP, no hidden monsters, no secret rolls, no hidden DCs. */
export interface PublicCombatant { id: string; name: string; kind: Combatant['kind']; init: number; status: string; ref?: string; hp?: number; max?: number; art?: string; /** A monster's or ally's conditions (#45). */ cond?: string; /** A hostile who can be talked round: the action on the phones, and the roll it takes. */ talk?: { label: string; key: string }; /** Only on the DM's own battle map: a monster the table can't see. */ hidden?: boolean }
export type PublicState = Omit<GameState, 'encounter' | 'rolls' | 'request' | 'pending' | 'reveals' | 'battle' | 'happened' | 'mvp'> & {
  /** The MVP vote: who has voted, never for whom, and the result once it is shown. */
  mvp?: PublicMvp;
  /** Always empty: kept only so phones and TVs on an older app don't crash. */
  reveals: Record<string, never>;
  shown: Shown;
  encounter: { on: boolean; round: number; turn: number; list: PublicCombatant[]; spent?: Spent; name?: string; art?: string; clock?: Clock };
  rolls: Roll[];
  request: (Omit<RollRequest, 'dc' | 'effect' | 'options'> & { dc: number | null; options?: (Omit<RollOption, 'dc'> & { dc: number | null })[] }) | null;
  battle: BattleView;
};

export type Intent =
  | { t: 'hello'; name: string; role: Role }
  | { t: 'name'; name: string }
  | { t: 'claim'; hero: string; name?: string; cls: string; hp: number; max: number; temp: number; ac: number; cond: string; pp: number; coins?: Price }
  | { t: 'release' }
  /** `coins`: the money on the sheet; `cid`: the last coinsId this phone copied onto it, so an older report is ignored. */
  | { t: 'me'; hp: number; max: number; temp: number; ac: number; cond: string; pp: number; rev: number; coins?: Price; cid?: string }
  /** `rid`: an id the phone chose, so it can find its own roll again and show what came of it. */
  | { t: 'roll'; roll: Omit<Roll, 'id' | 'at' | 'who'> & { who?: string; rid?: string; /** Which of a request's options this answers. */ opt?: number } }
  /** A hero attacks a monster. The phone rolls; the DM's device judges against the monster's AC. */
  | { t: 'attack'; rid: string; name: string; target: string; targets?: string[]; total: number; nat: number; how: string; dmg: number; crit: number; type: string; save?: { ab: number; dc: number; half: boolean };
      /** Damage of another kind riding on the same hit (a Divine Smite's radiant on a longsword's slashing). */
      more?: { type: string; dmg: number; crit: number }[] }
  /** A cheer for the TV, from someone who isn't acting just now. */
  | { t: 'cheer'; kind: string }
  /** A hero heals someone in the fight (or themself). The phone rolls; the DM applies it. */
  | { t: 'heal'; rid: string; name: string; target: string; amount: number; how: string }
  /**
   * A hero drinks a potion of healing (`target` is their own member id), or pours it into a friend at 0 hit points.
   * The phone rolls; the DM's device checks everything (see `drinkCheck`) and keeps the amount to what a potion can heal.
   */
  | { t: 'drink'; rid: string; target: string; amount: number; how: string }
  /** A hero's last moment, written by their player once the ending is on the table. */
  | { t: 'epilogue'; text: string }
  /** A vote for the evening's MVP: another seated hero, while the vote is open. */
  | { t: 'mvp'; hero: string }
  /** "I'm done": a hero ends their own turn, so the DM doesn't have to. */
  | { t: 'end-turn' }
  /** A hero uses their action to talk a hostile round mid-fight (Morwen). The phone rolls; the DM's device checks it and counts it on the talk. */
  | { t: 'talk-round'; rid: string; target: string; total: number; how: string }
  /** Move my own hero on the battle map (sent on drop): a request the DM's device checks (see heroMove). */
  | { t: 'move'; x: number; y: number }
  /** Place my own template on the battle map, or clear it (null). */
  | { t: 'tpl'; tpl: Omit<Tpl, 'id' | 'by'> | null }
  | { t: 'bye' };

export type DmAction =
  | { t: 'act'; act: number }
  /**
   * Show or hide one thing, or several at once (the whole tower, everything back to the act); null: back to the act's
   * default. `label` says what it did, for Undo; `quiet` keeps it out of Undo (bringing an old save up to date).
   */
  | { t: 'reveal'; key: string | string[]; on: boolean | null; label?: string; quiet?: boolean }
  | { t: 'narrate'; title: string; text: string }
  | { t: 'narrate-clear' }
  | { t: 'spotlight'; s: Spotlight | null }
  | { t: 'member-hp'; id: string; delta?: number; hp?: number }
  | { t: 'member-cond'; id: string; cond: string }
  | { t: 'kick'; id: string }
  | { t: 'request'; label: string; key: string; dc: number; showDC: boolean; to: 'all' | string[]; effect?: RollRequest['effect']; fightInit?: boolean; start?: boolean; tally?: boolean; group?: boolean; flag?: string; bond?: string; options?: RollOption[]; award?: Award }
  /** The party has made a friend (or the DM takes it back). */
  | { t: 'bond'; id: string; on: boolean }
  /** Something the party earned earlier counts as a success in the talk, once (Bram's message, the diary, Cinder). */
  | { t: 'gift'; id: string }
  /** Open the talk afresh, named and with its tally from the campaign. */
  | { t: 'talk'; label?: string; need?: number }
  /** The party earned everything that counts in the talk (see earnedGifts): what is left of it is counted and the talk is won, with nobody rolling. */
  | { t: 'gift-all'; ids: string[] }
  /** A friend comes to the rescue, once: `revive` puts a hero at 0 hit points back on 1; `hinder` is the DM's to apply. */
  | { t: 'boon'; id: string; title: string; text: string; effect: 'revive' | 'hinder'; target?: string }
  /** An ally's healing for several heroes at once, once a fight (Morwen's Lantern's Mercy): `to` are member ids; anyone at 0 gets up. */
  | { t: 'mercy'; id: string; title: string; text: string; amount: number; to: string[] }
  | { t: 'request-clear' }
  | { t: 'rolls-clear' }
  | { t: 'enc-add'; list: Combatant[]; name?: string; art?: string; giveUp?: GiveUp; clock?: Omit<Clock, 'v' | 'lit'> }
  /** A story moment happens (the Hymn is sung): every monster that reacts to it changes, and the fight's clock stops. */
  | { t: 'enc-lit'; flag: string; /** The hero who made it happen (the singer). */ by?: string }
  /** A monster has used an attack that has to recharge. */
  | { t: 'enc-used'; id: string; name: string }
  /** The start of a monster's turn, with the dice the DM's device rolled for it: what burns it, and what recharges. */
  | { t: 'enc-turn'; id: string; burn?: { amount: number; how: string }; rech?: { name: string; die: number }[] }
  /** Move the fight's clock by hand. */
  | { t: 'clock'; delta: number }
  | { t: 'enc-start' }
  | { t: 'enc-end' }
  | { t: 'enc-next'; dir?: 1 | -1 }
  | { t: 'enc-hp'; id: string; delta?: number; hp?: number }
  | { t: 'enc-init'; id: string; init: number }
  | { t: 'enc-remove'; id: string }
  | { t: 'enc-hide'; id: string; hidden: boolean }
  /** A monster's Armour Class changes (the party has spotted the armour's rusty joints, or the DM puts it back). */
  | { t: 'enc-ac'; id: string; ac: number }
  /** A monster's or ally's conditions ("Prone, Frightened"); '' clears them. */
  | { t: 'enc-cond'; id: string; cond: string }
  | { t: 'chal'; on?: boolean; s?: number; f?: number; label?: string; need?: number }
  | { t: 'ending'; id: string | null }
  /** Show the MVP vote's result now (`on`), or take it off so the table can vote on. */
  | { t: 'mvp-show'; on: boolean }
  | { t: 'show-join'; on: boolean }
  /** Show or hide the TV's "People you've met" panel. */
  | { t: 'show-known'; on: boolean }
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
  /** An ally (someone talked round to the heroes' side) heals a hero: rolled on the DM's device, queued like a player's healing. */
  | { t: 'dm-heal'; healer: string; target: string; name: string; amount: number; how: string }
  /** Give whoever's turn it is one more action (Action Surge, Flurry of Blows, a reaction…). */
  | { t: 'enc-extra' }
  /** Work out and apply hits, saves and healing as they are rolled (on), or keep each one for the DM's Apply (off). */
  | { t: 'auto'; on: boolean }
  /** The battle map: show it, pick its scene (with its picture and grid from the DM's guide), lock the players' tokens.
   * `label` names a scene change for Undo. */
  | { t: 'battle'; show?: boolean; scene?: string; art?: string; w?: number; h?: number; locked?: boolean; label?: string }
  /** Move any token. `s`: its size. `fin`: the end of a drag (Undo last move goes back to where it started). */
  | { t: 'bmove'; id: string; x: number; y: number; s?: number; fin?: { x: number; y: number } }
  /** Put a hero back where they were before their last move from their phone. */
  | { t: 'bundo'; id: string }
  /** Add a template (or move one: same id), or clear one (`clear` with an id) or all of them (`clear` alone). */
  | { t: 'btpl'; tpl?: Tpl; clear?: boolean; id?: string }
  /** Pin a ruler for everyone, or clear the pinned ones (null). */
  | { t: 'bruler'; r: Ruler | null }
  /** The fog over a scene, packed (see packFog). `label` names a big change (fog everything, clear it) for Undo. */
  | { t: 'bfog'; scene: string; c: string; label?: string }
  /** Sell a hero something from a shop (the price is the campaign's): it comes off the money on their sheet. A potion is one more to drink. */
  | { t: 'sell'; id: string; name: string; price: Price; potion?: boolean; each?: number }
  /** Hand each hero at the table this money, once each for `key` (Tamsin's festival purse). */
  | { t: 'purse'; key: string; coins: Price };

export const MAX_ROLLS = 30;
const s40 = (v: unknown, n = 40) => String(v ?? '').slice(0, n);
const int = (v: unknown, d = 0, lo = -999, hi = 9999) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
let idc = 0;
export const newId = () => Date.now().toString(36) + (idc++).toString(36) + Math.random().toString(36).slice(2, 5);

export function freshState(campaign: string, room: string): GameState {
  return {
    v: 1, campaign, room, started: Date.now(), rev: 0, act: 1, reveals: {}, narration: null, spotlight: null,
    members: {}, rolls: [], request: null, check: null, yielded: null, cheers: [], bonds: [], used: [], beat: null,
    encounter: { on: false, round: 1, turn: 0, list: [] },
    challenge: { on: false, s: 0, f: 0, label: 'The talk', need: 3 },   // the DM's screen names it and sets its tally from its guide
    ending: null, showJoin: true, showKnown: true, begun: false, tvSound: false, recap: freshRecap(), pending: [], auto: true, kit: {}, battle: freshBattle()
  };
}

/** Bring a saved state up to date and mark everyone offline (nobody is connected yet after a reload). */
export function restore(saved: Partial<GameState> | null, campaign: string, room: string): GameState {
  const base = freshState(campaign, room);
  if (!saved || saved.v !== 1 || saved.campaign !== campaign) return base;
  const s = { ...base, ...saved, encounter: { ...base.encounter, ...saved.encounter }, challenge: { ...base.challenge, ...saved.challenge } } as GameState;
  s.recap = { ...freshRecap(), ...(saved.recap || {}) };
  s.battle = restoreBattle(saved.battle);
  // A game saved before the lobby existed: it has begun if anything has happened in it.
  if (saved.begun === undefined) s.begun = s.act > 1 || !!s.narration || !!s.spotlight || !!s.ending || s.encounter.on || s.rolls.length > 0;
  for (const m of Object.values(s.members)) m.online = false;
  // Potions are counted on the DM's device since #17: a game saved before then gives each hero the potion they start with.
  s.kit = Object.fromEntries(Object.entries(saved.kit || {}).map(([h, k]) => [h, { potions: Math.max(0, Math.round(Number(k?.potions)) || 0), bought: Array.isArray(k?.bought) ? k.bought.map(String) : [] }]));
  for (const m of Object.values(s.members)) if (m.hero && !s.kit[m.hero]) s.kit[m.hero] = kitOf({}, m.hero);
  // A talk that isn't on goes back to its plain name (older games saved it with who it is with).
  if (!s.challenge.on) s.challenge = { ...s.challenge, label: base.challenge.label };
  // A talk with nothing counted yet takes today's tally (older games saved 2 before 2), and what the party earned is
  // free to count (an older Reset kept it spent); one under way keeps the tally it began with.
  if (!talkCounted(s.challenge)) {
    s.challenge = { ...s.challenge, need: base.challenge.need };
    if ((s.used || []).some(k => k.startsWith('gift:'))) s.used = s.used.filter(k => !k.startsWith('gift:'));
  }
  return s;
}

/** Something has been counted on the talk, for or against. */
export const talkCounted = (ch: GameState['challenge']) => ch.s > 0 || ch.f > 0;
/** The talk is settled, either way. */
export const talkSettled = (ch: GameState['challenge']) => ch.s >= ch.need || ch.f >= ch.need;
/** Once the talk is settled, its roll is no longer asked for. */
const talkAsked = (s: GameState) => s.request?.tally && !talkOpen(s) ? closeRequest(s) : s;
/** What the party has earned on the way that counts in the talk (the campaign's list): a friend made, or something found. */
export function earnedGifts(sec: Secrets, s: Pick<GameState, 'act' | 'reveals' | 'bonds'>, gifts: { id: string; needs?: string }[]): string[] {
  return gifts.filter(x => !x.needs || (x.needs.startsWith('bond:') ? (s.bonds || []).includes(x.needs.slice(5)) : isRevealed(sec, s, x.needs))).map(x => x.id);
}

/* ---- talking a hostile round mid-fight (#16): any hero, from their phone, on their turn ---- */
/** Who can be talked round now: a hostile in the fight who can switch sides, still standing and in view. */
export const talkTarget = (s: Pick<GameState, 'encounter'>) => s.encounter.list.find(c => c.kind === 'monster' && !!c.talk && c.hp > 0 && !c.hidden);
/**
 * Is the talk open? Until it is settled; and once it has failed, for as long as she is still fighting the heroes:
 * then each try mid-fight counts on the same tally, and she turns when the successes reach what it needs.
 */
export const talkOpen = (s: Pick<GameState, 'challenge' | 'encounter'>) => !talkSettled(s.challenge) || (s.challenge.s < s.challenge.need && !!talkTarget(s));
/** One answer counted on the talk. */
const countTalk = (s: GameState, ok: boolean): GameState => {
  const ch = s.challenge;
  return { ...s, challenge: { ...ch, on: true, s: ch.s + (ok ? 1 : 0), f: Math.min(99, ch.f + (ok ? 0 : 1)) } };
};
/**
 * She turns: the hostile who could be talked round fights beside the heroes from now on, and every screen says so.
 * A hostile Morwen becomes the ally Morwen (her block, Lantern's Mercy and the Blow), on the ally's hit points and AC
 * less what she has taken: the same whether a phone, an earned gift or the DM turns her (see lit).
 */
export function turnMorwen(s: GameState): GameState {
  const t = talkTarget(s); if (!t) return s;
  const { talk: tr, ...rest } = t, beat = tr?.beat ?? rest.react?.beat;
  const list = s.encounter.list.map(c => c.id === t.id ? (rest.react?.becomes ? lit(rest, '') : { ...rest, kind: 'ally' as const }) : c);
  return { ...s, encounter: { ...s.encounter, list }, ...(beat ? { beat: { id: newId(), title: s40(beat.title, 60), text: s40(beat.text, 200) } } : {}) };
}
/** Whatever counted the talk's last success (a phone, an earned gift, the DM's +) turns her if she is still fighting. */
function turned(prev: GameState, next: GameState): GameState {
  const ch = next.challenge;
  return next !== prev && ch !== prev.challenge && ch.s >= ch.need && talkTarget(next) ? turnMorwen(next) : next;
}
/** The most a hero's own sheet can roll for this ('best:Persuasion,Insight', 'skill:Insight'): a natural 20 plus the bonus. */
export function rollCap(hero: string, key: string): number {
  const h = heroByName(hero), c = h && classOf(h); if (!c) return 20;
  const st = defSheet(c), [kind, arg = ''] = key.split(':');
  const skill = (n: string) => skB(st, n, SKILLS.find(([x]) => x === n)?.[1] ?? 0);
  const names = kind === 'best' ? arg.split(',') : kind === 'skill' ? [arg] : [];
  return 20 + (names.length ? Math.max(...names.map(skill)) : 0);
}
/** A hero tries to talk her round: their turn, their action unused, one try a turn, and a total their sheet could roll. */
function talkRound(s: GameState, from: string, i: Extract<Intent, { t: 'talk-round' }>, now: number): GameState {
  const m = s.members[from];
  if (!m || !m.hero || !myTurn(s, from)) return s;
  const t = talkTarget(s);
  if (!t?.talk || t.id !== i.target || !talkOpen(s)) return s;            // visible, standing, still hostile, and the talk not settled
  const sp = spentNow(s), def = { name: t.talk.label, cost: 'action' as const };
  if (sp.talked || !canUse(sp, def)) return s;
  const total = int(i.total, 0, -10, rollCap(m.hero, t.talk.key)), ok = total >= t.talk.dc;
  const roll: Roll = { id: freeId(s, i.rid), at: now, who: m.name, hero: m.hero, label: s40(`${t.talk.label}: ${t.name}`, 60), how: s40(i.how, 90), total, die: 20, flair: '', dc: t.talk.dc, ok };
  const next = withSpent({ ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) }, { ...useUp(sp, def), talked: true });
  return bump(talkAsked(countTalk(next, ok)));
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
  return tally(s, turned(s, applyIntentInner(s, from, i, now, heroes)));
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
        ac: int(i.ac, 10, 0, 40), cond: s40(i.cond, 80), pp: int(i.pp, 10, 0, 40), online: true, at: now, hpRev: m?.hero === hero ? m.hpRev : 0,
        ...(m?.hero === hero && m.prizes ? { prizes: m.prizes } : {}),     // the same hero keeps what they won
        ...(i.coins ? { coins: coinsIn(i.coins) } : {})
      };
      return bump({ ...s, members: { ...s.members, [from]: mem } });
    }
    case 'release': {
      if (!m) return s;
      const members = { ...s.members }; delete members[from];
      // Their hero leaves the fight; the turn stays with whoever had it (or passes on, if it was theirs), as with 'kick'.
      const idx = s.encounter.list.findIndex(c => c.ref === from);
      const list = s.encounter.list.filter(c => c.ref !== from);
      let turn = s.encounter.turn; if (idx >= 0 && idx < turn) turn--; if (turn >= list.length) turn = 0;
      return bump({ ...s, members, encounter: { ...s.encounter, list, turn } });
    }
    case 'me': {
      if (!m) return s;
      const stale = int(i.rev, 0) < m.hpRev; // the DM changed HP since this update was made
      const next: Member = {
        ...m, online: true, at: now, temp: stale ? m.temp : int(i.temp, 0, 0), hp: stale ? m.hp : int(i.hp, m.hp, 0),
        max: int(i.max, m.max, 1), ac: int(i.ac, m.ac, 0, 40), cond: s40(i.cond, 80), pp: int(i.pp, m.pp, 0, 40),
        // The money on the sheet, unless the DM has changed it since this phone last copied it (as with HP above).
        ...(i.coins && (!m.coinsId || s40(i.cid) === m.coinsId) ? { coins: coinsIn(i.coins) } : {})
      };
      return bump({ ...s, members: { ...s.members, [from]: next }, encounter: syncHeroHp(s.encounter, from, next) });
    }
    case 'roll': {
      const r = i.roll;
      const rid = s40(r.rid, 30);
      const roll: Roll = {
        id: rid && !s.rolls.some(x => x.id === rid) ? rid : newId(), at: now, who: m?.name || s40(r.who, 30) || 'Someone', hero: m?.hero || '', label: s40(r.label, 60), how: s40(r.how, 90),
        total: int(r.total, 0), die: int(r.die, 20, 1, 100), flair: s40(r.flair, 60), reqId: r.reqId ? s40(r.reqId) : undefined
      };
      // Only a player's first answer to a request counts: a re-roll is kept as an ordinary roll.
      if (roll.reqId && s.rolls.some(x => x.reqId === roll.reqId && x.who === roll.who && x.hero === roll.hero)) roll.reqId = undefined;
      let rq = roll.reqId && s.request && s.request.id === roll.reqId ? s.request : null;
      // A request that offers a choice is answered by picking one of its options: that option names the roll and sets its DC.
      const opt = rq?.options ? rq.options[int(r.opt, -1, -1, 20)] : undefined;
      if (rq?.options && !opt) { rq = null; roll.reqId = undefined; }
      if (rq) { const dc = opt ? opt.dc : rq.dc; roll.dc = dc; roll.ok = dc > 0 ? roll.total >= dc : undefined; if (opt) roll.label = s40(opt.label, 60); }
      let next: GameState = { ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) };
      // A prize for a success: it goes to the hero who won it, once.
      const aw = rq && m && roll.ok === true ? (opt ? opt.award : rq.award) : undefined;
      if (aw && rq && m) {
        const pid = `${rq.id}:${opt ? rq.options!.indexOf(opt) : 'x'}`;
        if (!(m.prizes || []).some(p => p.id === pid)) next = { ...next, members: { ...next.members, [from]: { ...next.members[from], prizes: [...(m.prizes || []), { id: pid, name: aw.name, ...(aw.gold ? { gold: aw.gold } : {}), from: roll.label || rq.label }].slice(-12) } } };
      }
      // Only the first answer from each player counts towards a fight's initiative or a save against damage.
      if (rq && m) {
        if (rq.fightInit) {
          const c = next.encounter.list.find(x => x.kind === 'hero' && x.ref === from);
          if (c) next = setInit(next, c.id, roll.total);
        }
        if (rq.effect && rq.dc > 0) {
          const amount = roll.ok ? (rq.effect.half ? Math.floor(rq.effect.dmg / 2) : 0) : rq.effect.dmg;
          // A failed save can do more than damage (Wave of Forgetting: Disadvantage on the next attack): the roll says so.
          if (roll.ok === false && rq.effect.fail) next = { ...next, rolls: next.rolls.map(r => r.id === roll.id ? { ...r, note: s40(rq!.effect!.fail, 90) } : r) };
          const c = next.encounter.list.find(x => x.kind === 'hero' && x.ref === from);
          if (amount > 0) next = queue(next, { target: c ? c.id : 'm:' + from, targetName: m.hero || m.name, amount, rid: roll.id, label: `${rq.effect.source}${rq.effect.type ? ` (${rq.effect.type})` : ''}, ${roll.ok ? 'saved for half' : 'failed the save'}` }, now);
          else next = noted(next, roll.id, 0);
        }
        // A friend made on a success (Cinder won over): remembered for the end of the story.
        if (rq.bond && roll.ok === true && !(next.bonds || []).includes(rq.bond)) next = { ...next, bonds: [...(next.bonds || []), rq.bond] };
        // A story moment that waits on one success (the Hymn is sung): it happens the moment someone passes.
        if (rq.flag && roll.ok === true) next = light(next, rq.flag, now, roll.hero);
        // The talk: each answer is a success or a failure on the tally, while it is open (see talkOpen).
        if (rq.tally && roll.ok !== undefined && talkOpen(next)) next = countTalk(next, roll.ok);
      }
      return bump(rq ? finishRequest(next) : next);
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
        // Each target's save, when it is rolled, takes an id the caster's phone can find again.
        const base = s40(i.rid, 24);
        ts.forEach((t, k) => { const y = typed(t, dmg, type); next = queue(next, { target: t.id, targetName: t.name, amount: y.amount, label: `${name}${type ? ` (${type})` : ''} from ${m.hero}${y.note ? `, ${y.note}` : ''}`, save, ...(y.note ? { note: y.note } : {}), ...(base ? { rid: `${base}:${k}` } : {}) }, now); });
        return bump(next);
      }
      const more = (Array.isArray(i.more) ? i.more : []).slice(0, 3).map(p => ({ type: s40(p?.type, 20), dmg: int(p?.dmg, 0, 0, 500), crit: int(p?.crit, 0, 0, 999) }));
      return bump(resolveAttack(next, { rid: freeId(s, i.rid), who: m.name, hero: m.hero, attacker: m.hero, target: ts[0], name, total: int(i.total), nat: int(i.nat, 0, 0, 20), how: s40(i.how, 90), dmg, crit: int(i.crit, 0, 0, 999), type, more }, now));
    }
    case 'cheer': {
      const kind = s40(i.kind, 12);
      if (!m || !m.hero || !CHEERS.some(c => c[0] === kind)) return s;
      if ((s.cheers || []).some(c => c.hero === m.hero && now - c.at < 1500)) return s;      // one at a time
      return bump({ ...s, cheers: [...(s.cheers || []), { id: newId(), hero: m.hero, who: m.name, kind, at: now }].slice(-8) });
    }
    case 'heal': {
      if (!m || !m.hero || !myTurn(s, from)) return s;
      const def = attackDef(m.hero, s40(i.name, 40)); if (!def?.heal) return s;
      const sp = spentNow(s); if (!canUse(sp, def)) return s;
      const t = s.encounter.list.find(x => x.id === i.target);
      if (!t || t.hidden || t.kind === 'monster' || (def.heal.self && t.ref !== from)) return s;
      const amount = def.heal.pool ? int(i.amount, 0, 1, def.heal.pool) : int(i.amount, 0, 0, 100);
      const roll: Roll = { id: freeId(s, i.rid), at: now, who: m.name, hero: m.hero, label: s40(`${def.name} → ${t.name}`, 60), how: s40(i.how, 90), total: amount, die: 0, flair: '', kind: 'heal', to: t.name };
      let next = withSpent({ ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) }, useUp(sp, def));
      if (amount > 0) next = queue(next, { target: t.id, targetName: t.name, amount, label: `${def.name} from ${m.hero}`, heal: true, rid: roll.id }, now);
      return bump(next);
    }
    case 'drink': {
      const ck = drinkCheck(s, from, s40(i.target));
      if (!ck.ok) return s;
      const t = s.members[ck.target], k = kitOf(s, m.hero);
      // The phone rolls 2d4 + 2; the DM's device keeps it to what a potion can heal.
      const amount = int(i.amount, POTION_HEALS.lo, POTION_HEALS.lo, POTION_HEALS.hi);
      const roll: Roll = { id: freeId(s, i.rid), at: now, who: m.name, hero: m.hero, label: s40(`Potion of healing → ${t.hero}`, 60), how: s40(i.how, 90), total: amount, die: 0, flair: '', kind: 'heal', to: t.hero, dealt: amount };
      let next: GameState = { ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS), kit: { ...s.kit, [m.hero]: { ...k, potions: k.potions - 1 } } };
      if (ck.fight) next = withSpent(next, useUp(spentNow(s), POTION));
      next = applyDm(next, { t: 'member-hp', id: t.id, delta: amount }, now);
      // Hit points stop at the hero's maximum, so what came back can be less than the roll (#46).
      const healed = Math.max(0, next.members[t.id].hp - t.hp);
      return healed === amount ? next : { ...next, rolls: next.rolls.map(r => r.id === roll.id ? { ...r, dealt: healed } : r) };
    }
    case 'end-turn':
      return myTurn(s, from) ? nextTurn(s, 1) : s;
    case 'talk-round': return talkRound(s, from, i, now);
    case 'move': return heroMove(s, from, i, now);
    case 'tpl': return heroTpl(s, from, i);
    case 'epilogue': {
      if (!m || !s.ending) return s;                                    // only once the ending is on the table
      const last = String(i.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
      return last === (m.last || '') ? s : bump({ ...s, members: { ...s.members, [from]: { ...m, last } } });
    }
    case 'mvp': {
      // Once the ending is on the table, until the result is shown; never for their own hero.
      const hero = s40(i.hero, 60);
      if (!m?.hero || !s.ending || s.mvp?.shown || hero === m.hero || !Object.values(s.members).some(x => x.hero === hero)) return s;
      if (s.mvp?.votes[from] === hero) return s;
      const votes = { ...(s.mvp?.votes || {}), [from]: hero };
      // The last vote in shows the result by itself; the DM can show it sooner.
      const all = Object.values(s.members).filter(x => x.hero).every(x => votes[x.id] && votes[x.id] !== x.hero);
      return bump({ ...s, mvp: { votes, ...(all ? { shown: true } : {}) } });
    }
    case 'bye':
      return m ? bump({ ...s, members: { ...s.members, [from]: { ...m, online: false } } }) : s;
  }
  return s;
}

/** What `drinkCheck` needs: the DM's game, or the public view a phone has. */
type DrinkState = { members: Record<string, Pick<Member, 'id' | 'hero' | 'hp'>>; kit?: Record<string, Kit>; encounter: { on: boolean; round: number; turn: number; spent?: Spent; list: { id: string; kind: Combatant['kind']; ref?: string; hidden?: boolean }[] } };
/** Why a potion can't be drunk: none left, the drinker is at 0, not a friend at 0, out of reach, not their turn, action used. */
export type DrinkNo = 'none' | 'down' | 'target' | 'reach' | 'turn' | 'action';
/**
 * The potion rule, checked by the DM's device on every 'drink' (and used by the phone to offer only what will work):
 * - the drinker has a potion and isn't at 0 hit points (an unconscious hero can't drink, so never on their own
 *   death-save turn: a friend pours it in);
 * - it goes into the drinker, or into another hero at 0 hit points;
 * - in a fight (either of them is in it), both must be in it, it must be the drinker's turn, and it takes their action.
 *   The app has no map, so "within reach" means in the same fight; the DM judges the 5 feet and can Undo. Out of a
 *   fight it can be drunk at any time.
 */
export function drinkCheck(s: DrinkState, from: string, target: string, /** A phone passes the turn's budget as the DM sent it. */ spent?: Spent): { ok: true; target: string; fight: boolean } | { ok: false; why: DrinkNo } {
  const m = s.members[from], t = s.members[target];
  if (!m?.hero) return { ok: false, why: 'target' };
  if (kitOf(s, m.hero).potions < 1) return { ok: false, why: 'none' };
  if (m.hp <= 0) return { ok: false, why: 'down' };
  if (!t?.hero || (t.id !== m.id && t.hp > 0)) return { ok: false, why: 'target' };
  const e = s.encounter, inFight = (id: string) => e.on && e.list.some(c => c.kind === 'hero' && c.ref === id && !c.hidden);
  const fight = inFight(m.id) || inFight(t.id);
  if (fight) {
    if (!inFight(m.id) || !inFight(t.id)) return { ok: false, why: 'reach' };
    const cur = e.list[e.turn];
    if (!cur || cur.kind !== 'hero' || cur.ref !== m.id) return { ok: false, why: 'turn' };
    if (!canUse(spent ?? spentNow(s), POTION)) return { ok: false, why: 'action' };
  }
  return { ok: true, target: t.id, fight };
}

const syncHeroHp = (e: GameState['encounter'], ref: string, m: Member) =>
  e.list.some(c => c.ref === ref) ? { ...e, list: e.list.map(c => c.ref === ref ? { ...c, hp: m.hp, max: m.max, ac: m.ac } : c) } : e;

function bump(s: GameState): GameState { return { ...s, rev: s.rev + 1 }; }
/** The id a phone asked for, unless a roll already has it. */
const freeId = (s: GameState, rid: unknown) => { const id = s40(rid, 30); return id && !s.rolls.some(x => x.id === id) ? id : newId(); };
/** Write down on a roll what came of it. */
const noted = (s: GameState, rid: string | undefined, dealt: number | undefined): GameState =>
  rid && s.rolls.some(r => r.id === rid) ? { ...s, rolls: s.rolls.map(r => r.id === rid ? { ...r, dealt } : r) } : s;
/**
 * Damage of one kind against one target: nothing if it is immune, half if it resists, double if it is weak to it.
 * '*' is every kind it doesn't name (the Whisper: half from everything until the Hymn, but still nothing from poison).
 */
function typed(t: Combatant | undefined, amount: number, type: string): { amount: number; note: string } {
  const own = t?.mods?.[String(type).toLowerCase()], m = own ?? t?.mods?.['*'];
  if (m === undefined || m === 1 || amount <= 0) return { amount, note: '' };
  if (own === undefined && m > 0 && m < 1) return { amount: Math.floor(amount * m), note: 'it passes through cold fog: halved' };
  return m <= 0 ? { amount: 0, note: `immune to ${type}` } : m < 1 ? { amount: Math.floor(amount * m), note: `resists ${type}: halved` } : { amount: Math.round(amount * m), note: `weak to ${type}: doubled` };
}
/** What a story moment does to one fighter that answers to it: lit (the Hymn), or talked round to the heroes' side. */
function lit(c: Combatant, by: string): Combatant {
  const r = c.react!;
  // Talked round: it fights beside the heroes now, as the monster it becomes, on that one's hit points and AC (less what it has taken).
  if (r.becomes) return { ...c, kind: 'ally', ref: 'mon:' + r.becomes, react: undefined, talk: undefined, note: undefined,
    ...(r.ally ? { hp: Math.max(1, r.ally.hp - (c.max - c.hp)), max: r.ally.hp, ac: r.ally.ac } : {}) };
  return { ...c, lit: true,
    mods: r.dropResist && c.mods ? Object.fromEntries(Object.entries(c.mods).filter(([, v]) => !(v > 0 && v < 1))) : c.mods,
    ...(r.recharge && c.used ? { used: c.used.filter(u => !r.recharge!.includes(u)), rechNote: '' } : {}),
    ...(r.aim && by ? { note: `Goes for ${s40(by, 30)} next` } : {}) };
}
/** Does this fighter answer to `flag` now? Not once it has, and not while it is down. */
const answers = (c: Combatant, flag: string) => c.react?.flag === flag && !c.lit && c.hp > 0;
/**
 * A story moment happens: monsters that react to it change, the fight's clock stops at full, its read-aloud and its
 * card go up. It is remembered, so a monster that joins the fight later (the Whisper tearing free) answers to it too.
 */
function light(s: GameState, flag: string, now: number, by = ''): GameState {
  const e = s.encounter, hit = e.list.filter(c => answers(c, flag));
  const clock = e.clock && e.clock.flag === flag && !e.clock.lit ? { ...e.clock, lit: true, v: e.clock.max } : e.clock;
  const happened = (s.happened || []).includes(flag) ? s.happened : [...(s.happened || []), flag].slice(-10);
  // Who did it, for the ending: the first to make it happen. Its words come from the monster that answers to it, so a
  // Hymn sung before the Whisper tore free gets them when it joins, still naming that singer.
  const w = hit.find(c => c.react?.deed)?.react?.deed, old = (s.deeds || []).find(d => d.flag === flag), who = old ? old.by : s40(by);
  const text = w ? s40(who ? w.by.replace('{hero}', who) : w.all, 200) : old?.text;
  const deeds = old && old.text === text ? s.deeds : [...(s.deeds || []).filter(d => d.flag !== flag), { flag, by: who, ...(text ? { text } : {}) }].slice(-10);
  if (!hit.length && clock === e.clock && happened === s.happened && deeds === s.deeds) return s;
  const list = e.list.map(c => answers(c, flag) ? lit(c, by) : c);
  const read = hit.find(c => c.react?.read)?.react?.read, beat = hit.find(c => c.react?.beat)?.react?.beat;
  return { ...s, happened, deeds, encounter: { ...e, list, clock }, narration: read ? { id: newId(), title: s40(read.title, 80), text: String(read.text).slice(0, 2000), at: now } : s.narration,
    beat: beat ? { id: newId(), title: s40(beat.title, 60), text: s40(beat.text, 200) } : s.beat };
}
/** Has it fallen? Monsters and allies at 0 hit points are out of the fight; a hero at 0 still takes their turn. */
const fallen = (c: Combatant) => c.kind !== 'hero' && c.hp <= 0;
/** Are there monsters still standing? */
export const foesLeft = (e: Pick<Encounter, 'list'>) => e.list.some(c => c.kind === 'monster' && c.hp > 0);

/** Start the fight: highest initiative first. */
function startFight(s: GameState): GameState {
  const list = sortInit(s.encounter.list);
  return { ...s, begun: true, recap: { ...s.recap, fights: s.recap.fights + 1 }, encounter: { ...s.encounter, on: true, round: 1, turn: 0, list, spent: undefined } };
}
/** Move the turn on (or back), passing over monsters that have fallen. */
function nextTurn(s: GameState, dir: 1 | -1): GameState {
  const list = s.encounter.list, n = list.length; if (!n) return s;
  let { turn, round } = s.encounter;
  for (let k = 0; k < n; k++) {
    turn += dir;
    if (turn >= n) { turn = 0; round++; } else if (turn < 0) { turn = n - 1; round = Math.max(1, round - 1); }
    if (!fallen(list[turn])) break;
  }
  // The fight's clock drops one for each round that ends (and comes back if the DM steps back over a round).
  const c = s.encounter.clock, clock = c && !c.lit && round !== s.encounter.round ? { ...c, v: Math.max(0, Math.min(c.max, c.v - (round - s.encounter.round))) } : c;
  return bump({ ...s, encounter: { ...s.encounter, turn, round, clock } });
}
/**
 * A roll request is over once everyone asked (and at the table) has answered, or the talk it feeds is settled.
 * An initiative request that was sent with `start` begins the fight as it closes.
 */
function finishRequest(s: GameState): GameState {
  const rq = s.request; if (!rq) return s;
  const got = new Set(s.rolls.filter(r => r.reqId === rq.id).map(r => r.hero));
  const waiting = Object.values(s.members).some(m => m.online && (rq.to === 'all' || rq.to.includes(m.id)) && !got.has(m.hero));
  const settled = (!!rq.tally && !talkOpen(s))
    || (!!rq.flag && s.rolls.some(r => r.reqId === rq.id && r.ok === true));
  if (waiting && !settled) return s;
  const next = closeRequest(s);
  return rq.fightInit && rq.start && next.encounter.list.length && !next.encounter.on ? startFight(next) : next;
}
/** Take the request off the table, keeping what it came to (when it had a DC and anyone answered). */
function closeRequest(s: GameState): GameState {
  const rq = s.request; if (!rq) return s;
  const ans = s.rolls.filter(r => r.reqId === rq.id), n = ans.length, ok = ans.filter(r => r.ok).length;
  if (!n || !(rq.dc || rq.options?.some(o => o.dc > 0)) || rq.fightInit) return { ...s, request: null };
  const group = !!rq.group;
  const wins = ans.filter(r => r.ok).map(r => ({ hero: r.hero || r.who, prize: (rq.options ? rq.options.find(o => o.label === r.label)?.award : rq.award)?.name || '' })).filter(w => w.prize).reverse();
  return { ...s, request: null, check: { id: rq.id, label: rq.label, ok, n, group, pass: group ? ok * 2 >= n : ok === n, who: ans.filter(r => r.ok).map(r => r.hero || r.who).reverse(), ...(wins.length ? { wins } : {}) } };
}

/** Put damage in the DM's queue (newest last, at most 30). */
function queue(s: GameState, p: Omit<Pending, 'id' | 'at'>, now: number): GameState {
  return { ...s, pending: [...(s.pending || []), { ...p, id: newId(), at: now }].slice(-30) };
}

/** A combatant's Armour Class: a hero's comes from their sheet. */
const acOf = (s: GameState, c: Combatant) => c.kind === 'hero' && c.ref && s.members[c.ref] ? s.members[c.ref].ac : c.ac;

/** Judge an attack roll: a natural 20 always hits (and is a critical), a natural 1 always misses. */
function resolveAttack(s: GameState, x: { rid?: string; who: string; hero: string; attacker: string; target: Combatant; name: string; total: number; nat: number; how: string; dmg: number; crit: number; type: string; more?: { type: string; dmg: number; crit: number }[] }, now: number): GameState {
  const crit = x.nat === 20, hit = crit || (x.nat !== 1 && x.total >= acOf(s, x.target));
  const roll: Roll = {
    id: x.rid || newId(), at: now, who: x.who, hero: x.hero, label: s40(`${x.name} → ${x.target.name}`, 60), how: x.how, total: x.total, die: 20,
    flair: crit ? 'Critical hit!' : x.nat === 1 ? 'Natural 1. Oh no.' : '', ok: hit, kind: 'attack', to: x.target.name
  };
  // Each kind of damage in the hit is weighed against what the target shrugs off or is weak to.
  const parts = [{ type: x.type, n: crit ? x.crit : x.dmg }, ...(x.more || []).map(p => ({ type: p.type, n: crit ? p.crit : p.dmg }))].map(p => typed(x.target, p.n, p.type));
  const amount = parts.reduce((t, p) => t + p.amount, 0), notes = [...new Set(parts.map(p => p.note).filter(Boolean))].join(', ');
  if (hit && notes) roll.note = notes;
  if (hit && amount <= 0 && notes) roll.dealt = 0;
  let next: GameState = { ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) };
  if (hit && amount > 0) next = queue(next, { target: x.target.id, targetName: x.target.name, amount, rid: roll.id, label: `${x.name}${x.type ? ` (${x.type})` : ''} from ${x.attacker}${crit ? ', critical hit' : ''}${notes ? `, ${notes}` : ''}` }, now);
  return next;
}

/* ---- the turn's budget: one action (more if the DM gives one) and one bonus action ---- */
type TurnOf = { encounter: { round: number; turn: number; list: { id: string }[]; spent?: Spent } };
export const turnKey = (s: TurnOf) => { const c = s.encounter.list[s.encounter.turn]; return c ? `${s.encounter.round}:${s.encounter.turn}:${c.id}` : ''; };
export const spentNow = (s: TurnOf): Spent => s.encounter.spent?.key === turnKey(s) ? s.encounter.spent : { key: turnKey(s), actions: 0, actionName: '', actionRolls: 0, bonus: 0, extra: 0 };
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
/** A prize as the DM's device was given it, made safe. */
const award = (a: Award | undefined): Award | null => a && s40(a.name, 60) ? { name: s40(a.name, 60), ...(int(a.gold, 0, 0, 999) ? { gold: int(a.gold, 0, 0, 999) } : {}) } : null;

/** Apply something the DM did on their own device. The first thing shown or started also takes the TV out of the lobby. */
export function applyDm(s: GameState, a: DmAction, now = Date.now()): GameState {
  const n = tally(s, turned(s, applyDmInner(s, a, now)));
  const starts = a.t === 'narrate' || a.t === 'act' || a.t === 'enc-start' || a.t === 'request' || (a.t === 'spotlight' && !!a.s) || (a.t === 'ending' && !!a.id);
  return n !== s && !n.begun && starts ? { ...n, begun: true } : n;
}
function applyDmInner(s: GameState, a: DmAction, now = Date.now()): GameState {
  switch (a.t) {
    case 'act': {
      const act = int(a.act, 1, 1, 5); if (act === s.act) return s;
      // A fight that is over (nothing left standing) is cleared away as the story moves on.
      const over = s.encounter.list.length > 0 && !foesLeft(s.encounter);
      // The story moments of one act (the Hymn, Morwen talked round) don't carry into another.
      return bump({ ...s, act, narration: null, spotlight: null, happened: undefined, ...(over ? { encounter: { on: false, round: 1, turn: 0, list: [] }, pending: [], request: s.request?.fightInit ? null : s.request } : {}) });
    }
    case 'reveal': {
      const reveals = { ...s.reveals };
      let changed = false;
      for (const k of ([] as unknown[]).concat(a.key)) {
        if (typeof k !== 'string' || (a.on === null ? !(k in reveals) : reveals[k] === !!a.on)) continue;
        if (a.on === null) delete reveals[k]; else reveals[k] = !!a.on;
        changed = true;
      }
      return changed ? bump({ ...s, reveals }) : s;
    }
    case 'narrate': return bump({ ...s, narration: { id: newId(), title: s40(a.title, 80), text: String(a.text).slice(0, 2000), at: now } });
    case 'narrate-clear': return bump({ ...s, narration: null });
    case 'spotlight': {
      const sp = a.s && a.s.kind === 'monster'
        ? { kind: 'monster' as const, id: s40(a.s.id), name: s40(a.s.name, 60), ...(a.s.src && ART_PATH.test(a.s.src) ? { src: a.s.src } : {}) }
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
    case 'request': if (a.tally && !talkOpen(s)) return s;                // the talk is settled: nobody rolls for it now
      return bump({ ...s, request: {
      id: newId(), label: s40(a.label, 80), key: s40(a.key, 40), dc: int(a.dc, 0, 0, 40), showDC: !!a.showDC, to: a.to, at: now,
      ...(a.effect ? { effect: { dmg: int(a.effect.dmg, 0, 0, 500), half: !!a.effect.half, type: s40(a.effect.type, 20), source: s40(a.effect.source, 60), ...(a.effect.fail ? { fail: s40(a.effect.fail, 90) } : {}) } } : {}),
      ...(a.fightInit ? { fightInit: true } : {}), ...(a.fightInit && a.start ? { start: true } : {}), ...(a.tally ? { tally: true } : {}), ...(a.group ? { group: true } : {}), ...(a.flag ? { flag: s40(a.flag, 20) } : {}), ...(a.bond ? { bond: s40(a.bond, 20) } : {}),
      ...(Array.isArray(a.options) && a.options.length > 1 ? { options: a.options.slice(0, 6).map(o => ({ label: s40(o.label, 60), key: s40(o.key, 40), dc: int(o.dc, 0, 0, 40), ...(o.prize ? { prize: s40(o.prize, 80) } : {}), ...(award(o.award) ? { award: award(o.award)! } : {}) })) } : {}),
      ...(award(a.award) ? { award: award(a.award)! } : {})
    } });
    case 'bond': {
      const id = s40(a.id, 20), has = (s.bonds || []).includes(id);
      if (!id || has === !!a.on) return s;
      return bump({ ...s, bonds: a.on ? [...(s.bonds || []), id] : s.bonds.filter(b => b !== id) });
    }
    case 'gift': {
      const key = 'gift:' + s40(a.id, 20), ch = s.challenge;
      if ((s.used || []).includes(key) || !talkOpen(s)) return s;
      return bump(talkAsked({ ...s, used: [...(s.used || []), key], challenge: { ...ch, on: true, s: ch.s + 1 } }));
    }
    case 'gift-all': {
      const ch = s.challenge, keys = [...new Set((a.ids || []).map(x => 'gift:' + s40(x, 20)))].filter(k => !(s.used || []).includes(k));
      if (!keys.length || !talkOpen(s)) return s;
      return bump(talkAsked({ ...s, used: [...(s.used || []), ...keys], challenge: { ...ch, on: true, s: Math.max(ch.need, ch.s) } }));
    }
    case 'talk': {
      // Starting again frees what was counted before.
      const need = int(a.need ?? s.challenge.need, 3, 1, 9);
      return bump({ ...s, used: (s.used || []).filter(k => !k.startsWith('gift:')), challenge: { on: true, s: 0, f: 0, label: a.label ? s40(a.label) : s.challenge.label, need } });
    }
    case 'boon': {
      const key = 'boon:' + s40(a.id, 40);
      if ((s.used || []).includes(key)) return s;
      let n: GameState = { ...s, used: [...(s.used || []), key], beat: { id: newId(), title: s40(a.title, 60), text: s40(a.text, 160) } };
      if (a.effect === 'revive') {
        const who = a.target && s.members[a.target]?.hp <= 0 ? a.target : Object.values(s.members).find(m => m.hp <= 0)?.id;
        if (!who) return s;                                              // nobody is down: keep it for when someone is
        n = applyDm(n, { t: 'member-hp', id: who, hp: 1 }, now);
      }
      return bump(n);
    }
    case 'mercy': {
      const key = 'boon:mercy:' + s40(a.id, 30), amount = int(a.amount, 0, 0, 100);
      const to = (Array.isArray(a.to) ? a.to : []).filter(id => s.members[id]);
      if ((s.used || []).includes(key) || !to.length || amount <= 0) return s;
      let n: GameState = { ...s, used: [...(s.used || []), key], beat: { id: newId(), title: s40(a.title, 60), text: s40(a.text, 160) } };
      for (const id of to) n = applyDm(n, { t: 'member-hp', id, delta: amount }, now);
      return bump(n);
    }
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
      const roll: Roll = { id: newId(), at: now, who: h.name, hero: '', label: s40(`${a.name} → ${t.name}`, 60), how: s40(a.how, 90), total: amount, die: 0, flair: '', kind: 'heal', to: t.name };
      const next = { ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS) };
      return bump(amount > 0 ? queue(next, { target: t.id, targetName: t.name, amount, label: `${s40(a.name, 40)} from ${h.name}`, heal: true, rid: roll.id }, now) : next);
    }
    case 'pending-skip': return bump({ ...s, pending: s.pending.filter(p => p.id !== a.id) });
    case 'pending-apply': {
      const p = s.pending.find(x => x.id === a.id); if (!p || p.save) return s;
      const amount = int(a.amount ?? p.amount, 0, 0, 999);
      const rest = noted({ ...s, pending: s.pending.filter(x => x.id !== a.id) }, p.rid, amount);
      if (!amount) return bump(rest);
      const delta = p.heal ? amount : -amount;
      if (p.target.startsWith('m:')) return applyDm(rest, { t: 'member-hp', id: p.target.slice(2), delta });
      return s.encounter.list.some(x => x.id === p.target) ? applyDm(rest, { t: 'enc-hp', id: p.target, delta }) : bump(rest);
    }
    case 'pending-save': {
      const p = s.pending.find(x => x.id === a.id); if (!p || !p.save) return s;
      const total = int(a.total), saved = total >= p.save.dc;
      const roll: Roll = { id: p.rid ? freeId(s, p.rid) : newId(), at: now, who: p.targetName, hero: '', label: s40(`${ABILITY[p.save.ab]} save vs ${p.save.spell}`, 60), how: s40(a.how, 90), total, die: 20, flair: '', dc: p.save.dc, ok: saved, kind: 'save', ...(p.note ? { note: p.note } : {}) };
      const amount = saved ? (p.save.half ? Math.floor(p.amount / 2) : 0) : p.amount;
      if (!amount) roll.dealt = 0;
      const pending = s.pending.flatMap(x => x.id !== p.id ? [x] : amount > 0 ? [{ ...x, amount, save: undefined, rid: roll.id, label: `${x.label}, ${saved ? 'saved for half' : 'failed the save'}` }] : []);
      return bump({ ...s, rolls: [roll, ...s.rolls].slice(0, MAX_ROLLS), pending });
    }
    case 'request-clear': return s.request ? bump(closeRequest(s)) : s;
    case 'rolls-clear': return bump({ ...s, rolls: [] });
    case 'dm-roll': return bump({ ...s, rolls: [{ ...a.roll, id: newId(), at: now }, ...s.rolls].slice(0, MAX_ROLLS) });
    case 'enc-add': {
      const have = new Set(s.encounter.list.map(c => c.id));
      const list = sortInit([...s.encounter.list, ...a.list.filter(c => !have.has(c.id))]);
      // A late arrival slots into the order without taking the turn from whoever has it.
      const cur = s.encounter.on ? s.encounter.list[s.encounter.turn]?.id : undefined;
      const turn = cur ? Math.max(0, list.findIndex(x => x.id === cur)) : s.encounter.turn;
      const art = a.art && ART_PATH.test(a.art) ? a.art : s.encounter.art;
      const name = a.name ? s40(a.name, 60) : s.encounter.name, was = s.encounter.name;
      const joined = !!was && name !== was && s.encounter.list.length > 0;
      const also = joined ? [...(s.encounter.also || []), was!].slice(-6) : s.encounter.also;
      // A surrender rule belongs to the fight it came with: it is set when that fight is the whole fight, and dropped
      // if another fight is folded in (half of which monsters would no longer be clear).
      const g = a.giveUp, fresh = !s.encounter.list.length && g && g.at > 0 && g.at <= 1 ? { at: Number(g.at), ...(g.rounds ? { rounds: int(g.rounds, 3, 1, 20) } : {}), title: s40(g.title, 60), text: s40(g.text, 160) } : undefined;
      const giveUp = joined ? undefined : s.encounter.list.length ? s.encounter.giveUp : fresh;
      // A clock comes with the fight that brings it (the Whisper's), even when that fight joins one already running.
      const k = a.clock, clock = k && k.max > 0 && !s.encounter.clock?.lit
        ? { name: s40(k.name, 40), v: int(k.max, 5, 1, 12), max: int(k.max, 5, 1, 12), low: int(k.low, 2, 0, 12), flag: k.flag ? s40(k.flag, 20) : undefined, lowText: s40(k.lowText, 120), outText: s40(k.outText, 120),
          ...(k.hintAfter ? { hintAfter: int(k.hintAfter, 2, 1, 12) } : {}), ...(k.hint ? { hint: { who: s40(k.hint.who, 40), text: s40(k.hint.text, 160) } } : {}), ...(k.ally ? { ally: { key: s40(k.ally.key), who: s40(k.ally.who, 40), text: s40(k.ally.text, 160) } } : {}) } : s.encounter.clock;
      // Fighters added to an empty list are a new fight: its rounds count from 1 (a surrender "after 3 rounds" must not
      // read the round a fight emptied by hand had reached).
      const anew = !s.encounter.list.length ? { on: false, round: 1, turn: 0, spent: undefined } : { turn };
      const added = bump({ ...s, encounter: { ...s.encounter, ...anew, list, name, art, giveUp, ...(clock ? { clock } : {}), ...(also ? { also } : {}) } });
      // A moment that has already happened (the Hymn sung before the Whisper tore free) holds for whoever joins now.
      return (s.happened || []).reduce((n, f) => a.list.some(c => answers(c, f)) || n.encounter.clock?.flag === f ? light(n, f, now) : n, added);
    }
    case 'enc-start': return s.encounter.list.length ? bump(startFight(s)) : s;
    case 'enc-end': return bump({ ...s, encounter: { on: false, round: 1, turn: 0, list: [] } });
    case 'enc-next': return nextTurn(s, a.dir ?? 1);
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
    case 'enc-ac': {
      const c = s.encounter.list.find(x => x.id === a.id), ac = int(a.ac, 10, 0, 40);
      if (!c || c.kind === 'hero' || c.ac === ac) return s;                // a hero's comes from their sheet
      return bump({ ...s, encounter: { ...s.encounter, list: s.encounter.list.map(x => x.id === a.id ? { ...x, ac } : x) } });
    }
    case 'enc-cond': {
      const c = s.encounter.list.find(x => x.id === a.id), cond = s40(a.cond, 80);
      if (!c || c.kind === 'hero' || (c.cond || '') === cond) return s;  // a hero's are on their sheet
      return bump({ ...s, encounter: { ...s.encounter, list: s.encounter.list.map(x => x.id === a.id ? { ...x, cond } : x) } });
    }
    case 'chal': {
      const challenge = { ...s.challenge, ...Object.fromEntries(Object.entries(a).filter(([k, v]) => k !== 't' && v !== undefined)) };
      // Back to nothing counted: what the party earned can be counted again.
      const free = !challenge.s && !challenge.f && (s.used || []).some(k => k.startsWith('gift:'));
      return bump(talkAsked({ ...s, challenge, ...(free ? { used: s.used.filter(k => !k.startsWith('gift:')) } : {}) }));
    }
    case 'ending': return bump({ ...s, ending: a.id, act: a.id ? 5 : s.act, narration: a.id ? null : s.narration, spotlight: a.id ? null : s.spotlight });
    case 'mvp-show': return !!s.mvp?.shown === a.on ? s : bump({ ...s, mvp: { votes: s.mvp?.votes || {}, ...(a.on ? { shown: true } : {}) } });
    case 'show-join': return bump({ ...s, showJoin: a.on });
    case 'show-known': return !!a.on === s.showKnown ? s : bump({ ...s, showKnown: !!a.on });
    case 'begin': return a.on === s.begun ? s : bump({ ...s, begun: a.on });
    case 'tv-sound': return a.on === s.tvSound ? s : bump({ ...s, tvSound: a.on });
    case 'auto': return a.on === s.auto ? s : bump({ ...s, auto: a.on });
    case 'enc-lit': { const n = light(s, s40(a.flag, 20), now, a.by); return n === s ? s : bump(n); }
    case 'enc-used': {
      const c = s.encounter.list.find(x => x.id === a.id), name = s40(a.name, 40);
      if (!c || !c.rech?.[name] || c.used?.includes(name)) return s;
      return bump({ ...s, encounter: { ...s.encounter, list: s.encounter.list.map(x => x.id === a.id ? { ...x, used: [...(x.used || []), name], rechNote: '' } : x) } });
    }
    case 'enc-turn': {
      const c = s.encounter.list.find(x => x.id === a.id); if (!c) return s;
      let n: Combatant = { ...c, tk: startKey(s, c) }, rolls = s.rolls;
      // What recharges: a d6 for each used-up attack, back on its number or higher.
      const notes: string[] = [];
      for (const r of a.rech || []) {
        const need = c.rech?.[r.name]; if (!need || !n.used?.includes(r.name)) continue;
        const die = int(r.die, 1, 1, 6), back = die >= need;
        if (back) n = { ...n, used: n.used.filter(u => u !== r.name) };
        notes.push(`${r.name}: rolled ${die}, ${back ? 'ready again' : `still recharging (needs ${need}+)`}`);
      }
      if (notes.length) n.rechNote = notes.join(' · ');
      // What burns it: the light it can't bear, weighed like any other damage.
      const b = c.lit && c.react?.burn && a.burn ? c.react.burn : null;
      if (b && a.burn) {
        const y = typed(c, int(a.burn.amount, 0, 0, 500), b.type);
        // It can bring a monster to its knees but not finish it: the last blow belongs to a hero.
        n.hp = Math.max(Math.min(1, c.hp), c.hp - y.amount);
        const dealt = c.hp - n.hp, note = [y.note, dealt < y.amount ? 'it clings on: one blow will finish it' : ''].filter(Boolean).join('; ');
        rolls = [{ id: newId(), at: now, who: b.name, hero: '', label: s40(`burns ${c.name}`, 60), how: s40(a.burn.how, 90), total: int(a.burn.amount, 0, 0, 500), die: 0, flair: '', kind: 'attack' as const, ok: true, to: c.name, dealt, ...(note ? { note } : {}) }, ...rolls].slice(0, MAX_ROLLS);
      }
      return bump({ ...s, rolls, encounter: { ...s.encounter, list: s.encounter.list.map(x => x.id === a.id ? n : x) } });
    }
    case 'battle': case 'bmove': case 'bundo': case 'btpl': case 'bruler': case 'bfog': return battleDm(s, a);
    case 'sell': {
      // The DM's own price from the campaign; the DM's device checks the hero can pay, and takes it off their sheet.
      const m = s.members[a.id], name = s40(a.name, 60), each = int(a.each, 0, 0, 99);
      if (!m?.hero || !m.coins || !name) return s;                     // a phone that hasn't said what money it has
      const k = kitOf(s, m.hero);
      if (each && k.bought.filter(b => b === name).length >= each) return s;
      const left = pay(m.coins, coinsIn(a.price)); if (!left) return s;
      return bump({ ...s, members: { ...s.members, [a.id]: { ...m, coins: left, coinsId: newId() } },
        kit: { ...s.kit, [m.hero]: { potions: k.potions + (a.potion ? 1 : 0), bought: [...k.bought, name].slice(-30) } } });
    }
    case 'purse': {
      const key = 'purse:' + s40(a.key, 20), add = coinsIn(a.coins);
      let members = s.members, used = s.used || [];
      for (const m of Object.values(s.members)) {
        const k = `${key}:${m.hero}`;
        if (!m.hero || !m.coins || used.includes(k)) continue;
        members = { ...members, [m.id]: { ...m, coins: addCoins(m.coins, add), coinsId: newId() } }; used = [...used, k];
      }
      return members === s.members ? s : bump({ ...s, members, used });
    }
    case 'clock': {
      const c = s.encounter.clock; if (!c || c.lit) return s;
      const v = Math.max(0, Math.min(c.max, c.v + int(a.delta, 0, -12, 12)));
      return v === c.v ? s : bump({ ...s, encounter: { ...s.encounter, clock: { ...c, v } } });
    }
  }
  return s;
}

/* ---------------- the battle map ---------------- */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** Fog as a short string: one character for six squares, row after row ('1' squares covered); '' for no fog at all. */
export function packFog(bits: string): string {
  if (!bits.includes('1')) return '';
  let out = '';
  for (let i = 0; i < bits.length; i += 6) { let v = 0; for (let k = 0; k < 6; k++) v = v * 2 + (bits[i + k] === '1' ? 1 : 0); out += B64[v]; }
  return out.replace(/A+$/, '');                                     // trailing clear squares go without saying
}
/** The fog's squares again, as `n` characters of '0' (clear) and '1' (covered). */
export const fogBits = (fog: string, n: number) => [...fog].map(ch => Math.max(0, B64.indexOf(ch)).toString(2).padStart(6, '0')).join('').padEnd(n, '0').slice(0, n);
/** Is this spot (in feet) under the fog? */
export function fogged(b: Pick<BattleView, 'fog' | 'w' | 'h'>, x: number, y: number) {
  const c = Math.floor(x / 5), r = Math.floor(y / 5);
  if (!b.fog || c < 0 || r < 0 || c >= b.w || r >= b.h) return false;
  const i = r * b.w + c, v = B64.indexOf(b.fog[Math.floor(i / 6)] ?? 'A');
  return v > 0 && ((v >> (5 - i % 6)) & 1) === 1;
}
/** A distance in feet on the battle map, to a tenth. */
const ft = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Math.max(-50, Math.min(500, n)) * 10) / 10 : 0; };
const onMap = (v: unknown, squares: number) => Math.max(0, Math.min(squares * 5, ft(v)));
const SHAPES = ['cone', 'sphere', 'cube', 'line'];
const ids = (v: unknown, ok: (id: string) => boolean) => (Array.isArray(v) ? v : []).slice(0, 20).map(x => s40(x)).filter(ok);
function cleanTpl(t: Tpl, ok: (id: string) => boolean = () => true): Tpl | null {
  if (!t || !SHAPES.includes(t.shape)) return null;
  const on = t.on ? s40(t.on) : '', incl = ids(t.incl, ok), excl = ids(t.excl, ok);
  return { id: s40(t.id, 50), by: s40(t.by), shape: t.shape, size: int(t.size, 15, 5, 120), x: ft(t.x), y: ft(t.y), angle: int(t.angle, 0, -360, 360), label: s40(t.label, 60),
    ...(on && ok(on) ? { on } : {}), ...(incl.length ? { incl } : {}), ...(excl.length ? { excl } : {}) };
}
const sameSpot = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05;
/** The tokens the table can see on the map: every hero with a place, and each fighter the DM hasn't hidden that isn't in the fog. */
function seenOnMap(s: GameState): Set<string> {
  const b = s.battle, fog = { fog: b.fog?.[b.scene] || '', w: b.w, h: b.h }, out = new Set<string>();
  for (const m of Object.values(s.members)) if (m.hero && b.pos[m.id]) out.add(m.id);
  for (const c of s.encounter.list) { const p = b.pos[c.id]; if (p && c.kind !== 'hero' && !c.hidden && !fogged(fog, p.x, p.y)) out.add(c.id); }
  return out;
}
/**
 * The battle map for a screen. The table's: nothing while the DM keeps it to themselves (not even which scene, so a
 * picture of the tower can't be fetched early); then the scene's picture, its grid and fog, and only the tokens the
 * table can see, with templates that name nothing else. The DM's own (`dm`): everything, with what Undo can put back.
 */
export function battleView(s: GameState, dm = false, hideScene = false): BattleView {
  const b = s.battle, fog = b.fog?.[b.scene] || '';
  if (!dm && !b.show) return { show: false, scene: '', w: b.w, h: b.h, pos: {}, tpl: [], rulers: [], locked: b.locked, fog: '' };
  // A scene the DM has hidden (or whose act hasn't come) is a bare grid on the table: no picture, no address, no key.
  const bare = !dm && hideScene;
  const seen = dm ? null : seenOnMap(s), ok = (id: string) => !seen || seen.has(id);
  const pos = seen ? Object.fromEntries(Object.entries(b.pos).filter(([k]) => seen.has(k))) : b.pos;
  const tpl = seen ? b.tpl.filter(t => !t.on || ok(t.on)).map(({ incl, excl, ...t }) => {
    const i = (incl || []).filter(ok), e = (excl || []).filter(ok);
    return { ...t, ...(i.length ? { incl: i } : {}), ...(e.length ? { excl: e } : {}) };
  }) : b.tpl;
  const cur = s.encounter.on ? s.encounter.list[s.encounter.turn] : undefined, who = cur?.kind === 'hero' ? cur.ref || '' : '', mv = who ? b.mv?.[who] : undefined;
  const from = mv?.start && mv.turn === turnKey(s) && ok(who) ? { id: who, ...mv.start } : undefined;
  return {
    show: b.show, scene: bare ? '' : b.scene, ...(b.art && !bare ? { art: b.art } : {}), w: b.w, h: b.h, pos, tpl, rulers: b.rulers, locked: b.locked, fog, ...(from ? { from } : {}),
    ...(dm ? { ...(b.last ? { last: b.last } : {}), undo: Object.entries(b.mv || {}).filter(([id, m]) => m.from && m.to && b.pos[id] && sameSpot(b.pos[id], m.to)).map(([id]) => id) } : {})
  };
}
type MoveCtx = { members: Record<string, Pick<Member, 'hero' | 'hp'>>; battle: Pick<BattleView, 'show' | 'locked'>; encounter: { on: boolean; turn: number; list: Pick<PublicCombatant, 'kind' | 'ref'>[] } };
/** Is this hero in the fight that is running? */
const inFight = (s: MoveCtx, id: string) => s.encounter.on && s.encounter.list.some(c => c.kind === 'hero' && c.ref === id);
/**
 * Why a hero can't move on the battle map just now ('' if they can). The DM's device checks every move from a phone
 * with this (and their speed, see heroMove); the phone says it before anything is sent.
 */
export function moveBlock(s: MoveCtx, id: string): string {
  const m = s.members[id], cur = s.encounter.list[s.encounter.turn];
  if (!m?.hero) return 'Choose a hero first.';
  if (!s.battle?.show) return 'The battle map isn\'t on the table.';
  if (s.battle.locked) return 'The DM has locked the map for now.';
  if (m.hp <= 0) return 'At 0 hit points you can\'t move.';
  if (inFight(s, id) && !(cur?.kind === 'hero' && cur.ref === id)) return 'Wait for your turn to move.';
  return '';
}
/** Two moves from one phone at least this far apart (like a cheer): a phone can't flood the table. */
export const MOVE_GAP = 750;
/**
 * A player moves their own hero: only while the map is on the table and unlocked, not at 0 hit points, and in a fight
 * only on their turn and within their speed of where the turn began. The DM's Undo last move is left alone; the
 * DM can put this move back with `bundo`.
 */
function heroMove(s: GameState, from: string, i: { x: number; y: number }, now: number): GameState {
  const b = s.battle, p = b.pos[from], last = b.mv?.[from];
  if (!p || moveBlock(s, from) || (last && now - last.at < MOVE_GAP)) return s;
  const x = onMap(i.x, b.w), y = onMap(i.y, b.h), turn = inFight(s, from) ? turnKey(s) : '';
  const start = turn ? (last?.turn === turn && last.start ? last.start : { x: p.x, y: p.y }) : undefined;
  if (start && ftLabel(feet(start.x, start.y, x, y)) > speedOf(s.members[from].hero)) return s;
  const mv: HeroMove = { at: now, from: { x: p.x, y: p.y }, to: { x, y }, ...(turn ? { turn, start } : {}) };
  return bump({ ...s, battle: { ...b, pos: { ...b.pos, [from]: { ...p, x, y } }, mv: { ...b.mv, [from]: mv } } });
}
/** A player's own template: one each, only while the map is on the table, naming only tokens the table can see. */
function heroTpl(s: GameState, from: string, i: { tpl: Omit<Tpl, 'id' | 'by'> | null }): GameState {
  const m = s.members[from], b = s.battle;
  if (!m?.hero || !b.show) return s;
  const rest = b.tpl.filter(t => t.by !== from), seen = seenOnMap(s);
  const t = i.tpl && cleanTpl({ ...i.tpl, id: 'p:' + from, by: from, label: `${m.hero}: ${s40(i.tpl.label, 30)}` }, id => seen.has(id));
  if (!t && rest.length === b.tpl.length) return s;
  return bump({ ...s, battle: { ...b, tpl: t ? [...rest, t].slice(-20) : rest } });
}
/** What the DM does on the battle map. */
function battleDm(s: GameState, a: Extract<DmAction, { t: 'battle' | 'bmove' | 'bundo' | 'btpl' | 'bruler' | 'bfog' }>): GameState {
  const b = s.battle;
  const put = (n: Battle) => bump({ ...s, battle: n });
  switch (a.t) {
    case 'battle': {
      // A new scene is a new battlefield: everyone goes back to its starting places, and old templates and rulers go.
      const scene = a.scene !== undefined ? s40(a.scene, 20) : b.scene, fresh = scene !== b.scene;
      const { last: _l, mv: _m, art: _a, ...keep } = b;
      const art = a.art !== undefined ? a.art : fresh ? undefined : b.art;
      const n: Battle = {
        ...(fresh ? { ...keep, pos: {}, tpl: [], rulers: [] } : b), scene,
        ...(art && ART_PATH.test(art) ? { art } : {}),
        ...(a.w !== undefined ? { w: int(a.w, 24, 4, 40) } : {}), ...(a.h !== undefined ? { h: int(a.h, 24, 4, 40) } : {}),
        ...(a.show !== undefined ? { show: !!a.show } : {}), ...(a.locked !== undefined ? { locked: !!a.locked } : {})
      };
      if (!art) delete n.art;
      return (Object.keys(n) as (keyof Battle)[]).every(k => n[k] === b[k]) && Object.keys(b).length === Object.keys(n).length ? s : put(n);
    }
    case 'bmove': {
      // Only tokens there are: the heroes at the table and the fighters in the fight.
      const id = s40(a.id), p = b.pos[id];
      if (!s.members[id]?.hero && !s.encounter.list.some(c => c.id === id && c.kind !== 'hero')) return s;
      const size = a.s ?? p?.s, spot: Spot = { x: onMap(a.x, b.w), y: onMap(a.y, b.h), ...(size ? { s: int(size, 5, 5, 20) } : {}) };
      return put({ ...b, pos: { ...b.pos, [id]: spot }, ...(a.fin ? { last: { id, x: ft(a.fin.x), y: ft(a.fin.y), ...(spot.s ? { s: spot.s } : {}) } } : {}) });
    }
    case 'bundo': {
      const id = s40(a.id), m = b.mv?.[id], p = b.pos[id];
      if (!m?.from || !m.to || !p || !sameSpot(p, m.to)) return s;
      const { from: back, to: _t, ...rest } = m;
      return put({ ...b, pos: { ...b.pos, [id]: { ...p, x: back.x, y: back.y } }, mv: { ...b.mv, [id]: rest } });
    }
    case 'btpl': {
      const t = a.tpl && cleanTpl(a.tpl);
      const tpl = a.clear ? (a.id ? b.tpl.filter(x => x.id !== a.id) : []) : t ? [...b.tpl.filter(x => x.id !== t.id), t].slice(-20) : b.tpl;
      return tpl.length === b.tpl.length && tpl.every((x, k) => x === b.tpl[k]) ? s : put({ ...b, tpl });
    }
    case 'bruler': return put({ ...b, rulers: a.r ? [...b.rulers, { x1: ft(a.r.x1), y1: ft(a.r.y1), x2: ft(a.r.x2), y2: ft(a.r.y2) }].slice(-10) : [] });
    case 'bfog': {
      const c = String(a.c ?? '');
      if (!/^[A-Za-z0-9_-]{0,300}$/.test(c)) return s;
      const k = s40(a.scene, 20), packed = c.replace(/A+$/, ''), fog = { ...b.fog };
      if ((fog[k] || '') === packed) return s;
      if (packed) fog[k] = packed; else delete fog[k];
      return put({ ...b, fog });
    }
  }
}
/** A game saved before the battle map, or by an earlier build of it (its fog was '0'/'1' squares), brought up to date. */
function restoreBattle(saved: unknown): Battle {
  const base = freshBattle();
  if (!saved || typeof saved !== 'object') return base;
  const b = { ...base, ...saved } as Battle;
  const fog = Object.entries((b.fog || {}) as Record<string, unknown>).map(([k, v]) => [k, typeof v === 'string' ? v : typeof (v as { c?: unknown })?.c === 'string' ? packFog((v as { c: string }).c) : ''] as const);
  return { ...b, fog: Object.fromEntries(fog.filter(([, v]) => v)), pos: b.pos || {}, tpl: Array.isArray(b.tpl) ? b.tpl : [], rulers: Array.isArray(b.rulers) ? b.rulers : [] };
}

/** Words the table sees instead of a monster's exact hit points. */
export function healthWord(hp: number, max: number) {
  if (hp <= 0) return 'Down';
  const p = hp / Math.max(1, max);
  return p >= 1 ? 'Unhurt' : p > 0.5 ? 'Hurt' : p > 0.25 ? 'Bloodied' : 'Barely standing';
}

type RevealState = Pick<GameState, 'act' | 'reveals'>;
/** Whether `key` is showing: the DM's switch if they have touched it, otherwise the act's default. */
export const isRevealed = (sec: Secrets, s: RevealState, key: string) => s.reveals[key] ?? sec.defaultReveal(key, s.act);
/** Every switch the DM can flip, by key: the faces, items, handouts, each floor of the tower, each place on the map and each battle map scene. */
export const revealKeys = (sec: Secrets) => ({
  faces: sec.faces.map(f => 'face:' + f.id), items: sec.items.map(i => 'item:' + i.id), handouts: sec.handouts.map(h => 'handout:' + h.id),
  floors: sec.floors.map(f => 'floor:' + f.n), labels: sec.labels.map(l => 'label:' + l.id), scenes: (sec.scenes || []).map(x => 'scene:' + x.id)
});
/**
 * Games saved before each floor had its own switch kept one for the whole tower ("tower"). Its value becomes the
 * switch of each floor the DM hadn't set, and the old key goes, so there is one switch per floor and no other.
 */
export function migrateReveals(sec: Secrets, s: GameState): DmAction[] {
  const old = s.reveals.tower;
  if (typeof old !== 'boolean') return [];
  // An app that wrote "tower" knew nothing of floors, so the old switch is the DM's latest word on every floor.
  return [{ t: 'reveal', key: revealKeys(sec).floors, on: old, quiet: true }, { t: 'reveal', key: 'tower', on: null, quiet: true }];
}

/** The revealed content for a game, built on the DM's device (or by the solo handbook from its own act). */
export function shownFor(sec: Secrets, s: RevealState & { ending?: string | null; battle?: Pick<Battle, 'scene'>; kit?: Record<string, Kit> }): Shown {
  const on = (key: string) => isRevealed(sec, s, key);
  const A = sec.revealArt, art: ArtSet = {};
  /** Its pictures go too: the slot `base` and anything under it (face.pip → face.pip.portrait, face.pip.avatar). */
  const take = (base: string) => { for (const k of Object.keys(A)) if (k === base || k.startsWith(base + '.')) art[k] = A[k]; return true; };
  const ending = s.ending ? sec.endings.find(e => e.id === s.ending) ?? null : null;
  const bought = new Set(Object.values(s.kit || {}).flatMap(k => k.bought));
  const shopItems = (sec.shopItems || []).filter(i => bought.has(i.name));
  for (const item of shopItems) take('item.' + item.id);
  // The floors revealed (top first), and where the hidden ones sit among them, without saying how many there are.
  const fl: Floor[] = [], hiddenAt: number[] = [];
  let gap = false;
  for (const f of sec.floors) {
    if (!on('floor:' + f.n)) { gap = true; continue; }
    if (gap) { hiddenAt.push(fl.length); gap = false; }
    fl.push(f);
    take('tower.floor.' + f.n);
  }
  if (gap && fl.length) hiddenAt.push(fl.length);
  const whole = fl.length > 0 && fl.length === sec.floors.length;
  if (whole) take('tower');
  const sh: Shown = {
    // The vector face only travels when there is no painted one to show instead.
    faces: sec.faces.map(f => on('face:' + f.id) && take('face.' + f.id) ? (A[`face.${f.id}.portrait`] && A[`face.${f.id}.avatar`] ? (({ svg: _, ...rest }) => rest)(f) : f) : null),
    items: sec.items.map(i => on('item:' + i.id) && take('item.' + i.id) ? i : null),
    shopItems,
    handouts: sec.handouts.map(h => on('handout:' + h.id) && take('handout.' + h.id) ? h : null),
    // A floor travels once it is revealed. The tower on the map comes with the first; the cut-away picture shows
    // every floor, so it waits for the last, and so does `floors`, which older apps draw the whole cut-away from.
    floors: whole ? fl : null,
    someFloors: fl.length && take('map.tower') ? fl : null,
    moreFloors: fl.length > 0 && !whole,
    hiddenAt: fl.length ? hiddenAt : [],
    labels: sec.labels.filter(l => on('label:' + l.id)).map(({ a: _, ...l }) => l),
    ending: ending && take('ending.' + ending.id) ? ending : null,
    art,
    // Only the adventure's own scenes have a switch: the blank grid has no picture to hide.
    ...(s.battle && sec.scenes?.some(x => x.id === s.battle!.scene) && !on('scene:' + s.battle.scene) ? { hideScene: true } : {})
  };
  return sh;
}

/** The flame as the table sees it: the hint for the DM to voice, and the ally who would say it, stay on the DM's device. */
const publicClock = ({ hint: _h, ally: _a, hintAfter: _n, ...k }: Clock): Clock => k;
/** `show` adds what the DM has revealed (see shownFor); without it, nothing is. */
export function publicView(s: GameState, show: (s: GameState) => Shown = () => NOTHING_SHOWN): PublicState {
  const visible = s.encounter.list.filter(c => !c.hidden);
  const cur = s.encounter.list[s.encounter.turn];
  // While a hidden fighter has the turn (a second wave the DM hasn't revealed), the table sees nobody's turn: pointing
  // at the first fighter instead made the order look as if it had started again, and offered that hero their turn.
  const turn = cur?.hidden ? -1 : Math.max(0, visible.findIndex(c => c.id === cur?.id));
  // The DM's damage queue and reveal switches never leave the DM's device ("face:morwen": false would name her).
  const { pending: _dmOnly, reveals: _switches, happened: _happened, mvp: _votes, ...shared } = s;
  // Whether the battle map's scene is hidden stays here: it shapes `battle`, and the table needn't know it.
  const { hideScene, ...sh } = show(s), canTalk = talkOpen(s);
  // A face, item, handout, ending or the tower stays named in the spotlight, or as a friend, only while it is revealed.
  const seen = (kind: string, id: string) =>
    kind === 'tower' ? !!floorsOf(sh) : kind === 'ending' ? sh.ending?.id === id : (kind === 'face' ? sh.faces : kind === 'item' ? sh.items : kind === 'handout' ? sh.handouts : null)?.some(x => x?.id === id) ?? true;
  return {
    ...shared,
    // Phones and TVs still running an older app read `reveals`, and crash without it; empty, it names nothing.
    reveals: {},
    shown: sh,
    mvp: mvpView(s),
    spotlight: s.spotlight && !seen(s.spotlight.kind, s.spotlight.id) ? null : s.spotlight,
    bonds: (s.bonds || []).filter(id => seen('face', id)),
    // What was counted in the talk would name what the party earned (the diary, the raven) before it is revealed, and
    // nothing on a phone or the TV reads it.
    used: (s.used || []).filter(k => !k.startsWith('gift:')),
    // The talk's name says who it is with, so it goes out only once the talk is on.
    challenge: s.challenge.on ? s.challenge : { ...s.challenge, label: 'The talk' },
    // Each seated hero's potions and purchases, filled in for those the DM's device hasn't counted yet.
    kit: Object.fromEntries(Object.values(s.members).filter(m => m.hero).map(m => [m.hero, kitOf(s, m.hero)])),
    encounter: {
      on: s.encounter.on, round: s.encounter.round, turn, spent: spentNow(s),
      ...(s.encounter.name ? { name: s.encounter.name } : {}), ...(s.encounter.art ? { art: s.encounter.art } : {}), ...(s.encounter.clock ? { clock: publicClock(s.encounter.clock) } : {}),
      list: visible.map(c => ({
        id: c.id, name: c.name, kind: c.kind, init: c.init, ref: c.ref,
        status: healthWord(c.hp, c.max),
        ...(c.art && ART_PATH.test(c.art) ? { art: c.art } : {}),
        ...(c.kind === 'hero' ? { hp: c.hp, max: c.max } : c.cond ? { cond: c.cond } : {}),
        ...(c.kind === 'monster' && c.talk && c.hp > 0 && canTalk ? { talk: { label: c.talk.label, key: c.talk.key } } : {})
      }))
    },
    rolls: s.rolls.filter(r => !r.secret),
    battle: battleView(s, false, hideScene),
    request: s.request ? (({ effect: _dmg, options, ...r }) => ({ ...r, dc: r.showDC ? r.dc : null, ...(options ? { options: options.map(o => ({ ...o, dc: r.showDC ? o.dc : null })) } : {}) }))(s.request) : null
  };
}

/* ---------------- undo (the DM's last action) ---------------- */
/** The parts of the game an action changes. Undo puts back only these, so nothing a player did since is lost. */
export type UndoKey = 'reveals' | 'act' | 'narration' | 'spotlight' | 'ending' | 'encounter' | 'pending' | 'challenge' | 'hp' | 'yielded' | 'used' | 'beat' | 'bonds' | 'kit' | 'coins'
  /** The battle map's scene and what a scene change wipes (the tokens' places, templates, rulers); the fog. */
  | 'scene' | 'fog' | 'happened' | 'deeds' | 'mvp';
/** `quiet`: a frequent, small change (a turn, a few hit points): Undo is offered without a reminder popping up. */
export interface Undo { label: string; keys: UndoKey[]; quiet?: boolean; before: GameState; after: GameState; /** Applied by itself (see settle): undoing it hands the damage back to the DM to change or skip. */ auto?: boolean }

const hpOf = (s: GameState) => Object.values(s.members).map(m => `${m.id}:${m.hp}:${m.temp}`).sort().join('|');
const coinsOf = (s: GameState) => Object.values(s.members).map(m => `${m.id}:${m.coins ? coinsText(m.coins) : '?'}`).sort().join('|');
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
    case 'act': u = { label: `Moved the party to ${ACTS[state.act] || 'a new act'}`, keys: ['act', 'narration', 'spotlight', 'encounter', 'pending', 'happened'] }; break;
    case 'ending': if (a.id) u = { label: 'Showed the ending', keys: ['ending', 'act', 'narration', 'spotlight'] }; break;
    case 'mvp-show': u = { label: a.on ? 'Showed the MVP' : 'Opened the MVP vote again', keys: ['mvp'] }; break;
    case 'enc-start': u = { label: 'Started the fight', keys: ['encounter'], quiet: true }; break;
    case 'enc-next': u = { label: a.dir === -1 ? 'Went back a turn' : `Next turn: ${state.encounter.list[state.encounter.turn]?.name || ''}`, keys: ['encounter'], quiet: true }; break;
    case 'enc-end': u = { label: 'Ended the fight', keys: ['encounter', 'pending'] }; break;
    case 'enc-remove': u = { label: `Removed ${nameOf(a.id)} from the fight`, keys: ['encounter', 'pending'] }; break;
    case 'enc-hp': case 'member-hp': u = { label: hpWords(a.id), keys: ['encounter', 'hp'], quiet: true }; break;
    case 'pending-apply': { const p = s.pending.find(x => x.id === a.id); u = { label: p ? `${p.heal ? 'Healed' : 'Applied damage to'} ${p.targetName}` : 'Applied', keys: ['pending', 'encounter', 'hp'], quiet: true }; break; }
    case 'pending-skip': u = { label: 'Skipped it', keys: ['pending'], quiet: true }; break;
    case 'enc-lit': u = { label: 'The moment happened', keys: ['encounter', 'narration', 'beat', 'happened', 'deeds'] }; break;
    case 'gift': u = { label: 'Counted it as a success in the talk', keys: ['challenge', 'used'], quiet: true }; break;
    case 'boon': u = { label: state.beat?.title || 'A friend helped', keys: ['used', 'beat', 'hp', 'encounter'] }; break;
    case 'mercy': u = { label: state.beat?.title || 'Healed them', keys: ['used', 'beat', 'hp', 'encounter'] }; break;
    case 'bond': u = { label: a.on ? 'Made a friend' : 'Took the friendship back', keys: ['bonds'], quiet: true }; break;
    case 'clock': u = { label: 'Changed the count-down', keys: ['encounter'], quiet: true }; break;
    case 'enc-cond': u = { label: `${nameOf(a.id)}: ${state.encounter.list.find(c => c.id === a.id)?.cond || 'no conditions'}`, keys: ['encounter'], quiet: true }; break;
    case 'enc-ac': u = { label: `${nameOf(a.id)}'s Armour Class is now ${state.encounter.list.find(c => c.id === a.id)?.ac}`, keys: ['encounter'] }; break;
    case 'chal': if (a.s !== undefined || a.f !== undefined) u = { label: 'Changed the talk\'s tally', keys: state.used !== s.used ? ['challenge', 'used'] : ['challenge'], quiet: true }; break;
    case 'talk': u = { label: 'Started the talk', keys: ['challenge', 'used'], quiet: true }; break;
    case 'gift-all': u = { label: 'The talk is won without a roll', keys: ['challenge', 'used'] }; break;
    // One switch is a small change; several at once (everything back to the act) gets the reminder that Undo is there.
    case 'reveal': if (!a.quiet) u = { label: s40(a.label, 80) || 'Changed what players can see', keys: ['reveals'], quiet: !Array.isArray(a.key) || a.key.length < 2 }; break;
    // A new scene wipes where everyone stood (setting up a fight does it too): Undo brings the old scene back as it was.
    case 'battle': if (state.battle.scene !== s.battle.scene) u = { label: s40(a.label, 80) || 'Changed the battle map\'s scene', keys: ['scene'], quiet: true }; break;
    case 'bfog': u = { label: s40(a.label, 80) || 'Changed the fog', keys: ['fog'], quiet: !a.label }; break;
    case 'sell': u = { label: `Sold ${s40(a.name, 60)} to ${nameOf(a.id)} for ${coinsText(coinsIn(a.price))}`, keys: ['coins', 'kit'] }; break;
    case 'purse': { const n = Object.values(state.members).filter(m => !sameCoins(m.coins, s.members[m.id]?.coins)).length; u = { label: `Gave ${n === 1 ? 'one hero' : `${n} heroes`} ${coinsText(coinsIn(a.coins), true)}`, keys: ['coins', 'used'] }; break; }
  }
  // A count that turned her round (see turned): Undo puts her back on the other side too.
  if (u && u.keys.includes('challenge') && state.encounter !== s.encounter) u = { ...u, label: state.beat?.title || u.label, keys: [...new Set<UndoKey>([...u.keys, 'encounter', 'beat'])], quiet: false };
  return { state, undo: u ? { ...u, before: s, after: state } : null };
}

/** How to undo what a player did, for the few things the DM may want to take back: a potion drunk (it comes back). */
export function intentUndo(before: GameState, after: GameState, i: Intent): Undo | null {
  if (after === before || i.t !== 'drink') return null;
  const r = after.rolls[0];
  if (!r || r.kind !== 'heal' || before.rolls[0]?.id === r.id) return null;
  const who = r.hero === r.to ? `${r.hero} drank a potion` : `${r.hero} poured a potion into ${r.to}`;
  return { label: `${who}: rolled ${r.total}, healed ${r.dealt ?? r.total}`, keys: ['hp', 'encounter', 'kit'], before, after };
}

/** True while nobody else has touched what the undo would put back. */
export function canUndo(now: GameState, u: Undo) {
  return now.started === u.after.started && u.keys.every(k => k === 'hp' ? hpOf(now) === hpOf(u.after) : k === 'coins' ? coinsOf(now) === coinsOf(u.after)
    // The tokens placed on the new scene since (the DM's map does that by itself) don't stand in the way.
    : k === 'scene' ? now.battle.scene === u.after.battle.scene : k === 'fog' ? now.battle.fog === u.after.battle.fog : now[k] === u.after[k]);
}

/** Put back what the action changed. Returns the same state if it's too late. */
export function undoDm(now: GameState, u: Undo): GameState {
  if (!canUndo(now, u)) return now;
  const next = { ...now } as GameState;
  for (const k of u.keys) {
    if (k === 'hp') {
      const members = { ...next.members };
      for (const m of Object.values(next.members)) {
        const b = u.before.members[m.id];
        if (b && (b.hp !== m.hp || b.temp !== m.temp)) members[m.id] = { ...m, hp: b.hp, temp: b.temp, hpRev: m.hpRev + 1 };   // the player's sheet follows
      }
      next.members = members;
    } else if (k === 'coins') {
      // The money goes back on each sheet it came off (a new coinsId, so the phone copies it).
      const members = { ...next.members };
      for (const m of Object.values(next.members)) {
        const b = u.before.members[m.id];
        if (b && !sameCoins(b.coins, m.coins)) members[m.id] = { ...m, coins: b.coins, coinsId: newId() };
      }
      next.members = members;
    } else if (k === 'pending') {
      // Whatever comes back is the DM's to deal with: it isn't applied by itself a second time.
      const here = new Set(now.pending.map(p => p.id));
      next.pending = u.before.pending.map(p => here.has(p.id) ? p : { ...p, held: true });
      const back = new Set(next.pending.filter(p => p.held && p.rid).map(p => p.rid));
      if (back.size) next.rolls = next.rolls.map(r => back.has(r.id) && r.dealt !== undefined ? { ...r, dealt: undefined } : r);
    } else if (k === 'scene') {
      const { show: _s, locked: _l, fog: _f, ...was } = u.before.battle;
      next.battle = { show: next.battle.show, locked: next.battle.locked, ...(next.battle.fog ? { fog: next.battle.fog } : {}), ...was };
    } else if (k === 'fog') next.battle = { ...next.battle, fog: u.before.battle.fog };
    else (next as any)[k] = u.before[k];
  }
  return bump(next);
}

/* ---------------- hits, saves and healing that settle themselves ---------------- */
/** How the DM's device rolls a d20 (kept out of here so the rules stay the same on every run of a test). */
export type D20 = (mod: number) => { total: number; how: string };

/**
 * With `auto` on, deal with everything that is waiting: a monster's save against a hero's spell is rolled, then
 * damage and healing are applied. Returns the new state and how to undo the applying (not the dice), so one Undo
 * hands the numbers back to the DM. Things an Undo already handed back (`held`) are left alone.
 */
export function settle(s: GameState, d20: D20, now = Date.now()): { state: GameState; undo: Undo | null } {
  if (!s.auto || !s.pending.some(p => !p.held)) return { state: s, undo: null };
  let n = s;
  // First the dice: every save that is still to be rolled.
  for (const p of s.pending) {
    if (p.held || !p.save) continue;
    const r = d20(n.encounter.list.find(c => c.id === p.target)?.sv?.[p.save.ab] ?? 0);
    n = applyDm(n, { t: 'pending-save', id: p.id, total: r.total, how: r.how }, now);
  }
  // Then what they come to.
  const before = n, done: string[] = [];
  for (const p of before.pending) {
    if (p.held || p.save) continue;
    const next = applyDm(n, { t: 'pending-apply', id: p.id }, now);
    if (next !== n) done.push(`${p.targetName} ${p.heal ? 'healed' : 'took'} ${p.amount}: ${p.label}`);
    n = next;
  }
  if (!done.length) return { state: n, undo: null };
  return { state: n, undo: { label: done.length === 1 ? done[0] : `${done.length} results applied (${done.map(d => d.split(':')[0]).join(', ')})`, keys: ['pending', 'encounter', 'hp'], quiet: true, auto: true, before, after: n } };
}

/** One start-of-turn a round for each fighter, whatever happens to the order meanwhile (someone joining re-sorts it). */
const startKey = (s: GameState, c: Combatant) => `${s.encounter.round}:${c.id}`;
/**
 * What the start of the current fighter's turn calls for, if it hasn't been done for this turn: the light that burns
 * a monster the Hymn has lit, and a recharge roll for each attack it has used up. The DM's device rolls the dice and
 * sends them back as `enc-turn`.
 */
export function turnWork(s: GameState): { id: string; burn?: { dice: string }; rech: string[] } | null {
  const c = s.encounter.on ? s.encounter.list[s.encounter.turn] : undefined;
  if (!c || c.kind === 'hero' || c.hp <= 0 || c.tk === startKey(s, c)) return null;
  // Always answered once a turn, even with nothing to roll, so an attack used up this turn isn't re-rolled in it.
  const burn = c.lit && c.react?.burn ? { dice: c.react.burn.dice } : undefined, rech = (c.used || []).filter(n => c.rech?.[n]);
  return { id: c.id, burn, rech };
}

/** How many of a fight's monsters must be down before the rest give up, and how many are. Null if it has no such rule. */
export function giveUpCount(e: Encounter): { need: number; down: number } | null {
  const mons = e.list.filter(c => c.kind === 'monster');
  if (!e.giveUp || mons.length < 2) return null;                         // a lone monster has nobody left to give up
  return { need: Math.ceil(mons.length * e.giveUp.at), down: mons.filter(c => c.hp <= 0).length };
}

/**
 * Some monsters give up rather than fight to the last (the goblins: "when 2 are down, or after 3 rounds, the rest
 * surrender"). Once enough of them are down, or the rounds are over, and some are still standing, the fight ends by
 * itself and every screen is told. Undo brings the fight back with the rule switched off, so the DM can have them fight on.
 */
export function surrender(s: GameState): { state: GameState; undo: Undo | null } {
  const e = s.encounter, g = e.on ? e.giveUp : undefined, n = g ? giveUpCount(e) : null;
  // The round limit, like the share, needs a group: a lone monster left standing has nobody to give up with.
  const late = !!g?.rounds && e.round > g.rounds && e.list.filter(c => c.kind === 'monster' && c.hp > 0).length >= 2;
  // The band's leader has dropped: the rest give up, however many are left.
  const led = e.list.some(c => c.lead && c.kind === 'monster' && c.hp <= 0);
  if (!g || !foesLeft(e) || (!late && !led && (!n || n.down < n.need))) return { state: s, undo: null };
  const before: GameState = { ...s, encounter: { ...e, giveUp: undefined } };
  const after = bump({
    ...s, encounter: { on: false, round: 1, turn: 0, list: [] }, pending: [], request: s.request?.fightInit ? null : s.request,
    yielded: { id: newId(), names: [e.name, ...(e.also || [])].filter((x): x is string => !!x), title: g.title, text: g.text }
  });
  return { state: after, undo: { label: `${g.title} The fight is over`, keys: ['encounter', 'pending', 'yielded'], before, after } };
}

/**
 * How far each hero in the fight is from `from` on the battle map, in feet: null where the map can't tell (it isn't
 * showing, or one of them has no place on it). Heroes' places are keyed by member id, everyone else's by fight id.
 * Read with care: the map's state may not be there at all (a game saved before it).
 */
export function reach(s: GameState, from: string): Record<string, number | null> {
  const b = s.battle as Battle | undefined;
  const at = (c: Combatant | undefined) => { const p = b?.show && b.pos && c ? b.pos[c.id] ?? (c.ref ? b.pos[c.ref] : undefined) : undefined; return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : undefined; };
  const me = at(s.encounter.list.find(c => c.id === from));
  // Measured as the map measures it (the grid rule, to the nearest 5 ft), so the DM sees the same number on both.
  return Object.fromEntries(s.encounter.list.filter(c => c.kind === 'hero').map(c => { const p = at(c); return [c.id, me && p ? ftLabel(feet(me.x, me.y, p.x, p.y)) : null]; }));
}

/** What came of a roll, in a few words, for whoever is looking at it. '' if there is nothing to add to the number. */
export function outcome(r: Roll): string {
  const n = r.dealt;
  const why = r.note ? ` (${r.note})` : '';
  if (r.kind === 'attack') return r.ok ? `${r.flair === 'Critical hit!' ? 'Critical hit' : 'Hit'}${n !== undefined ? `: ${n} damage${r.to ? ` to ${r.to}` : ''}${why}` : '!'}` : 'Miss';
  if (r.kind === 'heal') return `${r.to || 'They'} ${n !== undefined ? 'heals' : 'will heal'} ${n ?? r.total}${n !== undefined && n < r.total ? ` (rolled ${r.total})` : ''}`;
  if (r.kind === 'save') return r.ok ? (n ? `Saved: half damage, ${n}${why}` : `Saved: no damage${n === 0 && r.note?.startsWith('immune') ? why : ''}`) : `Failed the save${n !== undefined ? `: ${n} damage${why}` : ''}`;
  if (r.ok === true) return n ? `Success: only ${n} damage` : 'Success';
  if (r.ok === false) return n !== undefined ? `Failure: ${n} damage${why}` : `Failure${why}`;
  return '';
}
