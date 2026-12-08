/** What a campaign provides. Each campaign is a folder under src/campaigns and stands on its own. */
export interface Act { n: string; short: string; p: number; d: string }
export interface Face { id: string; at: number; name: string; text: string; svg: string }
export interface Item { id: string; kind: string; name: string; text: string; note?: string }
export interface Handout { id: string; name: string; act: number; text: string }
export interface Ending { id: string; name: string; text: string }
export interface MonsterDef { name: string; ac: number; hp: number; init: number; block: string; scale?: Record<number, number> }
export interface EncounterPreset { act: number; name: string; make: (players: number) => { key: string; count: number }[] }
export interface RollPreset { act: number; label: string; key: string; dc: number }
export interface DmGuide { secretHtml: string; panels: string[] }

export interface Campaign {
  id: string; title: string; world: string; tagline: string; blurb: string;
  players: string; length: string; level: number;
  acts: (Act | null)[];                 // 1-based; the last one is the epilogue (e.g. Dawn)
  labels: { t: string; x: number; y: number; a: number }[];
  sceneSvg: string; mapSvg: string; towerSvg: string; shardSvg: string;
  faces: Face[]; floors: { n: number; t: string; d: string }[];
  decorateScene(root: ParentNode): void;
  decorateMap(root: ParentNode): void;
  heroes: string[];
  items: Item[]; handouts: Handout[]; endings: Ending[]; rewards: string;
  defaultReveal(key: string, act: number): boolean;
  monsters: Record<string, MonsterDef>;
  encounters: EncounterPreset[];
  rolls: RollPreset[];
  dmGuide: () => Promise<DmGuide>;
}

export interface CampaignCard { id: string; title: string; world: string; blurb: string; status: 'ready' | 'soon'; order: number; follows?: string }
