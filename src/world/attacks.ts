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
  /** Ability index (0 STR … 5 CHA) used to hit, or for the save DC. */
  ab: number;
  dice: string;
  type: string;
  /** Add the ability modifier to damage. */
  mod?: boolean;
  bonus?: number; plus?: number;
  /** A spell the target saves against instead of an attack roll: the save's ability, and half damage on a success. */
  save?: { ab: number; half: boolean };
  extras?: Extra[];
  note?: string;
}

export const ATTACKS: Record<string, AttackDef[]> = {
  'Maren Holt': [{ name: 'Longsword', ab: 0, dice: '1d8', mod: true, type: 'slashing' }],
  'Grug Ashfoot': [{ name: 'Greataxe', ab: 0, dice: '1d12', mod: true, type: 'slashing', extras: [{ name: 'Rage', plus: 2 }] }],
  'Tess Quickfingers': [
    { name: 'Shortsword', ab: 1, dice: '1d6', mod: true, type: 'piercing', extras: [{ name: 'Sneak Attack', dice: '2d6' }] },
    { name: 'Shortbow', ab: 1, dice: '1d6', mod: true, type: 'piercing', extras: [{ name: 'Sneak Attack', dice: '2d6' }] }
  ],
  'Faelin Ashwood': [{ name: 'Longbow', ab: 1, dice: '1d8', mod: true, bonus: 2, type: 'piercing', note: 'Archery: +2 to hit', extras: [{ name: 'Hunter\'s Mark', dice: '1d6' }] }],
  'Brother Odo': [
    { name: 'Spiritual Weapon', ab: 4, dice: '1d8', mod: true, type: 'force' },
    { name: 'Sacred Flame', ab: 4, dice: '1d8', type: 'radiant', save: { ab: 1, half: false } }
  ],
  'Seraphine Vale': [{ name: 'Longsword', ab: 0, dice: '1d8', mod: true, type: 'slashing', extras: [{ name: 'Divine Smite', dice: '2d8', type: 'radiant' }] }],
  'Pemberton Fizzlewick': [{ name: 'Fire Bolt', ab: 3, dice: '1d10', type: 'fire' }],
  'Ember': [
    { name: 'Fire Bolt', ab: 5, dice: '1d10', type: 'fire' },
    { name: 'Scorching Ray', ab: 5, dice: '2d6', type: 'fire', note: 'Three rays: roll once for each' },
    { name: 'Burning Hands', ab: 5, dice: '3d6', type: 'fire', save: { ab: 1, half: true } }
  ],
  'Wren Blackthorn': [{ name: 'Eldritch Blast', ab: 5, dice: '1d10', mod: true, type: 'force', extras: [{ name: 'Hex', dice: '1d6', type: 'necrotic' }] }],
  'Lark Merriweather': [{ name: 'Vicious Mockery', ab: 5, dice: '1d4', type: 'psychic', save: { ab: 4, half: false } }],
  'Moss': [{ name: 'Moonbeam', ab: 4, dice: '2d10', type: 'radiant', save: { ab: 2, half: true } }],
  'Sister Juniper': [{ name: 'Unarmed strike', ab: 1, dice: '1d4', mod: true, type: 'bludgeoning' }]
};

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
    const label = a.save ? `${a.name} · DC ${dc} ${ABN[a.save.ab].slice(0, 3)} · ${dmg}` : `${a.name} ${hit >= 0 ? '+' : ''}${hit} · ${dmg}`;
    return { ...a, hit, dc, dmgPlus, label };
  });
}
