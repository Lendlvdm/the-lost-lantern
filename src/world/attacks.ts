/**
 * The heroes' attacks, worked out from their character sheets so edits to ability scores or proficiency
 * change the numbers. Taken from the hero cards (e.g. "Longsword: +5 to hit, 1d8+3 damage").
 *
 *   to hit   = ability modifier + proficiency + bonus
 *   save DC  = 8 + proficiency + ability modifier            (for spells the target saves against)
 *   damage   = dice (+ ability modifier when `mod`) + plus  (+ any extras the player ticks)
 */
export interface Extra { name: string; dice?: string; plus?: number; type?: string }
export interface AttackDef {
  name: string;
  /** Ability index (0 STR … 5 CHA) used to hit, or for the save DC, or added to healing. */
  ab: number;
  dice: string;
  type: string;
  /** Add the ability modifier to damage (or healing). */
  mod?: boolean;
  bonus?: number; plus?: number;
  /** What it costs on your turn. One action and one bonus action a turn; the DM can give an extra action. */
  cost: 'action' | 'bonus';
  /** Attack rolls one use gives (Scorching Ray: three rays). */
  per?: number;
  /** A spell the target saves against instead of an attack roll: the save's ability, and half damage on a success. */
  save?: { ab: number; half: boolean };
  /** An area spell: one damage roll, every monster caught in it saves. */
  area?: boolean;
  /** Healing instead of damage. `self`: only on yourself. `pool`: the player chooses the amount, up to this. */
  heal?: { self?: boolean; pool?: number };
  extras?: Extra[];
  note?: string;
}

export const ATTACKS: Record<string, AttackDef[]> = {
  'Maren Holt': [
    { name: 'Longsword', ab: 0, dice: '1d8', mod: true, type: 'slashing', cost: 'action' },
    { name: 'Second Wind', ab: 0, dice: '1d10', plus: 3, type: 'healing', cost: 'bonus', heal: { self: true }, note: 'Once per rest' }
  ],
  'Grug Ashfoot': [{ name: 'Greataxe', ab: 0, dice: '1d12', mod: true, type: 'slashing', cost: 'action', extras: [{ name: 'Rage', plus: 2 }] }],
  'Tess Quickfingers': [
    { name: 'Shortsword', ab: 1, dice: '1d6', mod: true, type: 'piercing', cost: 'action', extras: [{ name: 'Sneak Attack', dice: '2d6' }] },
    { name: 'Shortbow', ab: 1, dice: '1d6', mod: true, type: 'piercing', cost: 'action', extras: [{ name: 'Sneak Attack', dice: '2d6' }] }
  ],
  'Faelin Ashwood': [{ name: 'Longbow', ab: 1, dice: '1d8', mod: true, bonus: 2, type: 'piercing', cost: 'action', note: 'Archery: +2 to hit', extras: [{ name: 'Hunter\'s Mark', dice: '1d6' }] }],
  'Brother Odo': [
    { name: 'Sacred Flame', ab: 4, dice: '1d8', type: 'radiant', cost: 'action', save: { ab: 1, half: false } },
    { name: 'Spiritual Weapon', ab: 4, dice: '1d8', mod: true, type: 'force', cost: 'bonus' },
    // Disciple of Life: +2 + the spell's level (1) on top of Wisdom.
    { name: 'Healing Word', ab: 4, dice: '1d4', mod: true, plus: 3, type: 'healing', cost: 'bonus', heal: {} }
  ],
  'Seraphine Vale': [
    { name: 'Longsword', ab: 0, dice: '1d8', mod: true, type: 'slashing', cost: 'action', extras: [{ name: 'Divine Smite', dice: '2d8', type: 'radiant' }] },
    { name: 'Lay on Hands', ab: 5, dice: '', type: 'healing', cost: 'action', heal: { pool: 15 }, note: '15 hit points a day: choose how many' }
  ],
  'Pemberton Fizzlewick': [{ name: 'Fire Bolt', ab: 3, dice: '1d10', type: 'fire', cost: 'action' }],
  'Ember': [
    { name: 'Fire Bolt', ab: 5, dice: '1d10', type: 'fire', cost: 'action' },
    { name: 'Scorching Ray', ab: 5, dice: '2d6', type: 'fire', cost: 'action', per: 3, note: 'Three rays from one action: aim each one' },
    { name: 'Burning Hands', ab: 5, dice: '3d6', type: 'fire', cost: 'action', save: { ab: 1, half: true }, area: true, note: 'A 15-foot cone: pick everyone caught in it' }
  ],
  'Wren Blackthorn': [{ name: 'Eldritch Blast', ab: 5, dice: '1d10', mod: true, type: 'force', cost: 'action', extras: [{ name: 'Hex', dice: '1d6', type: 'necrotic' }] }],
  'Lark Merriweather': [
    { name: 'Vicious Mockery', ab: 5, dice: '1d4', type: 'psychic', cost: 'action', save: { ab: 4, half: false } },
    { name: 'Healing Word', ab: 5, dice: '1d4', mod: true, type: 'healing', cost: 'bonus', heal: {} }
  ],
  'Moss': [{ name: 'Moonbeam', ab: 4, dice: '2d10', type: 'radiant', cost: 'action', save: { ab: 2, half: true } }],
  'Sister Juniper': [
    { name: 'Unarmed strike', ab: 1, dice: '1d4', mod: true, type: 'bludgeoning', cost: 'action' },
    { name: 'Bonus punch', ab: 1, dice: '1d4', mod: true, type: 'bludgeoning', cost: 'bonus', note: 'Martial Arts: one more punch as a bonus action' }
  ]
};

/**
 * Every hero starts with one Potion of Healing (more at the stall): it takes the action, on yourself or a friend at 0.
 * It isn't one of the attacks above: the DM's device counts each hero's potions, so it is drunk with its own intent
 * ('drink'), never as healing a phone could send as often as it liked.
 */
export const POTION: AttackDef = { name: 'Drink a potion', ab: 0, dice: '2d4', plus: 2, type: 'healing', cost: 'action', heal: {}, note: 'Potion of Healing: drink it, or pour it into a friend at 0 hit points' };
/** The least and the most a potion can heal (2d4 + 2: 4 to 10). */
export const POTION_HEALS = (() => { const [k, d] = POTION.dice.split('d').map(Number); return { lo: k + (POTION.plus || 0), hi: k * d + (POTION.plus || 0) }; })();
/** Look up a hero's attack by name (the DM's device uses this to check what a phone sends). */
export const attackDef = (hero: string, name: string) => (ATTACKS[hero] || []).find(a => a.name === name);

export const abMod = (score: number) => Math.floor((score - 10) / 2);
export const ABN = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];

export interface Attack extends AttackDef { hit: number; dc: number; dmgPlus: number; label: string }

/** One hero's attacks with today's numbers from their sheet. */
export function heroAttacks(hero: string, sheet: { ab: number[]; prof: number } | null): Attack[] {
  if (!sheet) return [];
  return (ATTACKS[hero] || []).map(a => {
    const m = abMod(sheet.ab[a.ab] ?? 10), prof = Number(sheet.prof) || 2;
    const hit = m + prof + (a.bonus || 0), dc = 8 + prof + m;
    const dmgPlus = (a.mod ? m : 0) + (a.plus || 0);
    const dmg = a.dice + (dmgPlus ? (dmgPlus > 0 ? '+' : '') + dmgPlus : '');
    const label = a.heal ? (a.heal.pool ? `${a.name} · up to ${a.heal.pool}` : `${a.name} · heals ${dmg}`)
      : a.save ? `${a.name} · DC ${dc} ${ABN[a.save.ab].slice(0, 3)} · ${dmg}` : `${a.name} ${hit >= 0 ? '+' : ''}${hit} · ${dmg}${a.per ? ` ×${a.per}` : ''}`;
    return { ...a, hit, dc, dmgPlus, label };
  });
}
