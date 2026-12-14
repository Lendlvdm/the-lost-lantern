import type { Price } from '../lib/coins';
/** What a campaign provides. Each campaign is a folder under src/campaigns and stands on its own. */
export interface Act { n: string; short: string; p: number; d: string }
export interface Face { id: string; at: number; name: string; text: string; /** Vector picture, for when there is no painted one. */ svg?: string }
export interface Floor { n: number; t: string; d: string }
/** A place name on the map: where it sits (percent of the map's width and height) and `a`, the act it appears in by default. */
export interface MapLabel { id: string; t: string; x: number; y: number; a: number }
export interface Item { id: string; kind: string; name: string; text: string; note?: string }
export interface Handout { id: string; name: string; act: number; text: string }
export interface Ending { id: string; name: string; text: string }
/**
 * Everything the DM reveals as the story goes: faces, the tower's floors, items, handouts and endings, and when
 * each is shown by default. It lives in a DM-only module (a `dm-` chunk the phones never download); the DM's
 * device sends each piece in the game state once it is revealed (see `shownFor` in sync/state).
 */
export interface Secrets {
  faces: Face[]; floors: Floor[]; items: Item[]; handouts: Handout[]; endings: Ending[];
  /** Shop goods sent to the table only after a hero buys them. Services are omitted. */
  shopItems?: Item[];
  /** The map's place names. A place the party hasn't reached can be a spoiler, so they travel like the rest. */
  labels: MapLabel[];
  /** Their pictures (face.*, item.*, handout.*, ending.*, tower.*, map.tower): each travels with its thing once revealed. */
  revealArt: ArtSet;
  /** The battle map's scenes (`n`: the DM's name for it, `a`: the act it is fought in). A scene left hidden is sent to
   * the table as a bare grid, so its picture can't give away where the party is going. */
  scenes?: { id: string; n: string; a: number }[];
  /** Whether `key` ("face:pip", "item:shard", "handout:diary", "floor:2", "label:fen", "scene:door") shows at `act` before the DM overrides it. */
  defaultReveal(key: string, act: number): boolean;
}
/** A monster's attack: to hit and damage dice (e.g. "2d4+2"), or a save its targets make. */
export interface MonsterAttack { name: string; hit?: number; dice: string; type: string; save?: { ab: number; dc: number; half: boolean }; note?: string; /** Healing a hero (allies only). */ heal?: boolean; /** Used once, then it comes back on this or higher on a d6 at the start of its turn (5: "recharge 5–6"). */ recharge?: number; /** What else a failed save does, said on the hero's roll. */ fail?: string }
export interface MonsterDef {
  name: string; ac: number; hp: number; init: number; block: string; scale?: Record<number, number>;
  /** Its space on the battle map in feet: 10 for Large. 5 when left out. */
  size?: number;
  /** Ability scores (STR … CHA), for its saving throws. */
  ab?: number[];
  attacks?: MonsterAttack[];
  /** One line to keep in mind while running it (what it resists, how it behaves), shown with its attacks. */
  tip?: string;
  /** Kinds of damage it takes double from, half from, and none from ('*': every kind not named). The app does the sums. */
  weak?: string[]; resist?: string[]; immune?: string[];
  /** What changes it when a story moment happens (the Hymn is sung): see React in sync/state. */
  react?: import('../sync/state').React;
  /** Things it says in a fight, one a round, for the DM to voice (and for the TV to show under its picture). */
  taunts?: string[];
  /** The same, once it has been talked round and fights beside the heroes. */
  tauntsAlly?: string[];
  /** Another monster whose pictures it uses until it has its own (the pack leader looks like a wolf). */
  looks?: string;
  /** A weak spot the party can find (the armour's rusty joints): the DM flips it in the fight, and its AC drops to `ac`. */
  flaw?: { label: string; ac: number };
  /** Fighting beside the heroes, once a fight: every hero it can see within `range` feet is healed and anyone down gets up (Morwen's Lantern's Mercy). */
  mercy?: { name: string; dice: string; range: number; hint: string; says: string };
  /** Fighting beside the heroes, once: it throws itself in front of a blow meant for a hero (the DM's call). */
  blow?: { label: string; title: string; text: string; hint: string };
}
/**
 * The adventure's talk: how many successes win it (as many failures lose it), and what someone says as it goes for or
 * against the heroes: line n after the nth success or failure, and the last line for the one that settles it.
 */
export interface TalkVoices { who: string; need?: number; success: string[]; failure: string[]; /** Another voice that cuts in between attempts. */ aside?: { who: string; lines: string[] };
  /** Said instead of the next success line when this earned success is counted (Bram's message: "Bram said that?"), never otherwise. */
  giftLines?: Record<string, string>;
  /** The monster (by key) who can be talked round mid-fight from the phones, and how (see TalkRound in state.ts). */
  round?: { monster: string; label: string; key: string; dc: number; beat?: { title: string; text: string } } }
export interface EncounterPreset {
  act: number; name: string;
  /** What goes in, for this many players. `lead`: the band's leader (the rest give up when it drops). `hide`: starts hidden, a second wave the DM reveals. `ally`: it fights beside the heroes. */
  make: (players: number) => { key: string; count: number; lead?: boolean; hide?: boolean; ally?: boolean }[];
  /** A reminder for the DM while this fight is on ("Heroes get a free first turn"). */
  note?: string;
  /** These monsters give up once this share of them is down (0.5: half), or once `rounds` rounds are over: the fight
   * ends by itself and the TV says so. */
  surrender?: { at: number; rounds?: number; title: string; text: string };
  /** A count-down everyone can see, dropping one a round until the story moment `flag` happens (the lantern's flame). */
  clock?: { name: string; max: number; low: number; flag?: string; lowText: string; outText: string;
    /** After this many rounds with no `flag`, the DM is given a hint to voice: `ally`'s words if that ally is fighting, else `hint`'s. */
    hintAfter?: number; hint?: { who: string; text: string }; ally?: { key: string; who: string; text: string } };
  /** The battle map's scene for this fight (a key of DmGuide.scenes): setting the fight up puts it on the map. */
  scene?: string;
}
/**
 * A battle map scene: `w` × `h` squares of 5 ft. `img`: its painted picture; `art`: drawn SVG (in feet) for when there
 * is none. `foe` and `hero`: where tokens start, in the order they join (feet, centres). DM-only, like everything
 * that names a place before the party gets there: the DM's device sends the table only the picture and the grid.
 */
export interface BattleScene { n: string; w: number; h: number; art: string; img?: string; foe?: number[][]; hero?: number[][]; /** The act it is fought in: its picture shows on the table from then on, unless the DM says otherwise. */ act?: number }
export interface RollPreset { act: number; label: string; key: string; dc: number; /** Each answer counts on the talk's tally (a pass for, a miss against). */ tally?: boolean; /** A group check: half or more must pass. */ group?: boolean; /** The first success makes this story moment happen. */ flag?: string; /** The first success makes this friend. */ bond?: string; /** One hero does this, not the table: Ask for it asks who. */ one?: boolean; /** What a success wins: a memento for that hero, and gold if it says so. */ award?: { name: string; gold?: number } }
/** Something for sale. `text` is what the players read on the price list, `dm` what the DM needs to know. */
export interface ShopItem { id: string; name: string; price: Price; text: string; dm?: string;
  /** A potion of healing: each one sold is one more for that hero to drink. */ potion?: boolean;
  /** At most this many for each hero ("one each"). */ each?: number }
/** A place where the heroes spend money (Widow Tamsin's stall, Hobb's rooms). `button` opens it from the guide. */
export interface Shop { id: string; who: string; name: string; button: string; items: ShopItem[];
  /** Money handed to each hero to spend here, once each (the festival purse). */ purse?: { coins: Price; label: string } }
/* ---- The DM's run sheet: each act as one ordered list of steps (see views/guide.ts) ---- */
/** A button inside a step. Each one does what its console twin does. */
export type GuideAction =
  | { do: 'act'; act: number }            // move the party on the map
  | { do: 'face'; id: string }            // show a face on the TV (and reveal it)
  | { do: 'item'; id: string; label?: string }   // Bram hands over an item (`label`: when it isn't Bram's to give)
  | { do: 'shop'; id: string }            // sell from a shop's price list (Tamsin's stall, Hobb's rooms)
  | { do: 'handout'; id: string }         // show a handout
  | { do: 'tower' }                       // show the tower drawing
  | { do: 'floor'; n: number }            // the heroes reach a floor of the tower: show it, and the tower, on the TV
  | { do: 'fight'; name: string }         // set up a fight preset: monsters, heroes, initiative
  | { do: 'talk' }                        // start the talk's tracker
  | { do: 'bond'; id: string; label: string };   // the party has made a friend, who comes back at the end
/** One row of an act's roll table, shown in the step it belongs to. `ask` names the roll preset to send. */
export interface GuideRoll { moment: string; roll: string; dc: string; what: string; ask?: string; note?: string }
export interface GuideStep {
  title: string;
  min?: number;
  /** A branch of the step before it ("If they succeed…"): indented, no number of its own. */
  sub?: boolean;
  /** What to do, as HTML. Read-alouds are named in <i>…</i> so the DM can find them. */
  text: string;
  /** A choice for every player: each picks one of these rolls (by `ask` name) and makes it. */
  pick?: { label: string; button: string; asks: string[] };
  /** Things someone in this step says, for the DM to voice: each can go on the TV in their name. */
  says?: { who: string; lines: string[] }[];
  /** A moment that belongs to one hero. The DM sees it only when that hero is at the table. */
  hooks?: { hero: string; text: string }[];
  read?: { title: string; text: string }[];
  actions?: GuideAction[];
  rolls?: GuideRoll[];
  notes?: { warn?: boolean; html: string }[];
  /** What the app does for the DM in this step (not from the handbook), as HTML. */
  app?: string[];
  /** A stat block to keep at hand, folded away. */
  details?: { summary: string; html: string };
  /** The endings, each with its text and a button to show it. */
  endings?: boolean;
}
export interface ActGuide {
  act: number; tab: string; title: string; minutes: number;
  goal: string;
  steps: GuideStep[];
  /** What comes next, and the act its button opens. */
  next?: { text: string; tab: number; label: string };
}
export interface DmGuide { secretHtml: string; /** The running order: each part's length and when it should be done by (minutes from the start). */ clock?: { part: string; min: number; by: number; what: string }[]; acts: ActGuide[]; monsters: Record<string, MonsterDef>; encounters: EncounterPreset[]; rolls: RollPreset[]; /** The voices for the adventure's talk (the challenge tally). */ talk?: TalkVoices;
  /** What the party may have earned earlier that counts as a success in the talk, once each. `needs` is a friend ("bond:cinder") or something found ("handout:diary"). */
  gifts?: { id: string; label: string; needs?: string; lacking?: string }[];
  /** Found on the way, worth Advantage on one attempt in the talk rather than a success (her apprentice badge). `needs` as for gifts. */
  edges?: { id: string; label: string; needs: string }[];
  /** Friends who come to the rescue once in a named fight, if the party made them. */
  boons?: { id: string; bond: string; who: string; fight: string; label: string; title: string; text: string; effect: 'revive' | 'hinder'; hint: string; lacking: string }[]; /** DM-only art (monsters), by slot. */ art: ArtSet;
  /** Where the heroes can spend money, with the prices: the DM sells from these (see views/sell.ts). */
  shops?: Shop[];
  /** Faces, floors, items, handouts and endings, with their text. */ secrets: Secrets;
  /** The battle map's scenes, by key, and the monsters' areas (a breath, a reach) for the DM's template list. */
  scenes?: Record<string, BattleScene>; templates?: import('../world/templates').TplDef[] }

/** One painted asset from an art pack (see docs/asset-pack/). Coordinates are in the slot's frame units. */
export interface ArtAsset {
  src: string; w: number; h: number; alt: string;
  /** public: always; on-reveal: only once the DM reveals it; dm: never in player or TV code. */
  vis: 'public' | 'on-reveal' | 'dm';
  z?: number;
  frame?: { w: number; h: number };
  anchor?: { x: number; y: number; origin: 'bottom-center' | 'center' | 'top-left'; w: number };
  anim?: { preset: 'drift' | 'flicker' | 'pulse' | 'float' | 'sway' | 'parallax' | 'blink'; [k: string]: unknown };
  textBox?: { x: number; y: number; w: number; h: number };
}
/** Art by slot name (e.g. "face.bram.portrait"). A missing slot means the vector art stays. */
export type ArtSet = Partial<Record<string, ArtAsset>>;

export interface Campaign {
  id: string; title: string; world: string; tagline: string; blurb: string;
  /** A line of credit ("Dedicated to Alex"): on the campaign card and the TV's last screen. */
  dedication?: string;
  players: string; length: string; level: number;
  acts: (Act | null)[];                 // 1-based; the last one is the epilogue (e.g. Dawn)
  sceneSvg: string; mapSvg: string; towerSvg: string; shardSvg: string;
  decorateScene(root: ParentNode): void;
  decorateMap(root: ParentNode): void;
  heroes: string[];
  rewards: string;
  dmGuide: () => Promise<DmGuide>;
  /** The revealable content, for the solo handbook only (it has no DM to send it). Players and the TV never load it. */
  secrets: () => Promise<Secrets>;
  /** Painted art from art packs, by slot: public art only. Art of revealable things is in Secrets.revealArt. */
  art: ArtSet;
}

/** The campaign as the DM's screen holds it: the public part and everything it can reveal. */
export type DmCampaign = Campaign & Secrets;

export interface CampaignCard { id: string; title: string; world: string; blurb: string; dedication?: string; status: 'ready' | 'soon'; order: number; follows?: string }
