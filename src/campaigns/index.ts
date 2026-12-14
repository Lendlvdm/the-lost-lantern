/**
 * Every campaign set in the world of Thornwick. Each one is self-contained (its own story, map, DM guide
 * and saved game), so it can be played on its own; `order` and `follows` say where it sits in the larger tale.
 * To add one, copy src/campaigns/lost-lantern, change the content, and list it here. See docs/new-campaign.md.
 */
import type { Campaign, CampaignCard } from './types';

export const CAMPAIGNS: CampaignCard[] = [
  { id: 'lost-lantern', title: 'The Lost Lantern', world: 'Thornwick and the Mistwood', dedication: 'Dedicated to Alex', blurb: 'The Hearthlantern has been stolen and the Grey Mist is coming. A one-shot for 5 or 6 new heroes at level 3, about 3 hours.', status: 'ready', order: 1 }
];

const LOADERS: Record<string, () => Promise<Campaign>> = {
  'lost-lantern': () => import('./lost-lantern').then(m => m.lostLantern)
};

export const loadCampaign = (id: string) => (LOADERS[id] || LOADERS['lost-lantern'])();
export const DEFAULT_CAMPAIGN = 'lost-lantern';
