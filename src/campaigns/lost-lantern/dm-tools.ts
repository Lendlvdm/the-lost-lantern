// DM-only tools for The Lost Lantern: monsters, one-tap fights and roll requests.
import type { MonsterDef, EncounterPreset, RollPreset } from '../types';

/* ---------- monsters (SRD 5.1 stat blocks, plus the artifact's Pale Whisper) ---------- */
export const monsters: Record<string, MonsterDef> = {
  goblin: { name: 'Goblin', ac: 15, hp: 7, init: 2, taunts: ['Shiny! Grab the pies, grab the pies!', 'Big ones scary! Take food, run!', 'No hurt us! Only hungry!'], tip: 'Scared, not evil: once half are down or the boss drops, or after 3 rounds, the rest beg for mercy.', ab: [8, 14, 10, 10, 8, 8], attacks: [{ name: 'Scimitar', hit: 4, dice: '1d6+2', type: 'slashing' }, { name: 'Shortbow', hit: 4, dice: '1d6+2', type: 'piercing' }], block: '<h4>Goblin</h4><i>Small humanoid, neutral evil</i><hr><p><b>Armour Class</b> 15 · <b>Hit Points</b> 7 · <b>Speed</b> 30 ft.</p><hr><p>STR 8 · DEX 14 · CON 10 · INT 10 · WIS 8 · CHA 8</p><hr><p><b>Nimble Escape.</b> Disengage or Hide as a bonus action.</p><p><b>Scimitar.</b> +4 to hit, 5 (1d6+2) slashing.</p><p><b>Shortbow.</b> +4 to hit, range 80/320 ft, 5 (1d6+2) piercing.</p><p><i>Scared, not evil. They beg for mercy once half are down or the boss drops, or after 3 rounds.</i></p>' },
  boss: { name: 'Chief Grizzlenose', looks: 'goblin', ac: 17, hp: 21, init: 2, tip: 'Two Scimitar attacks a turn (the second with Disadvantage). Redirect Attack: when it is attacked, it swaps places with a goblin next to it and that goblin is hit instead. When it drops, the rest give up.', ab: [10, 14, 10, 10, 8, 10], attacks: [{ name: 'Scimitar', hit: 4, dice: '1d6+2', type: 'slashing', note: 'Twice a turn; the second has Disadvantage' }, { name: 'Javelin', hit: 2, dice: '1d6', type: 'piercing', note: 'Thrown, range 30/120 ft' }], block: '<h4>Chief Grizzlenose</h4><i>Small humanoid (goblinoid), boss of the goblins: a big bent nose and a crown made from a teacup handle</i><hr><p><b>Armour Class</b> 17 (chain shirt, shield) · <b>Hit Points</b> 21 (6d6) · <b>Speed</b> 30 ft.</p><hr><p>STR 10 · DEX 14 · CON 10 · INT 10 · WIS 8 · CHA 10</p><hr><p><b>Nimble Escape.</b> Disengage or Hide as a bonus action.</p><p><b>Multiattack.</b> Two Scimitar attacks; the second has Disadvantage.</p><p><b>Scimitar.</b> +4 to hit, 5 (1d6+2) slashing.</p><p><b>Javelin.</b> +2 to hit, range 30/120 ft, 3 (1d6) piercing.</p><p><b>Redirect Attack (reaction).</b> When a creature it can see attacks it, it picks a goblin within 5 ft: they swap places and that goblin becomes the target.</p><p><i>When the boss drops, the goblins give up.</i></p>' },
  wolf: { name: 'Wolf', ac: 13, hp: 11, init: 2, tip: 'Pack Tactics: roll with Advantage when another wolf is next to the target.', ab: [12, 15, 12, 3, 12, 6], attacks: [{ name: 'Bite', hit: 4, dice: '2d4+2', type: 'piercing', note: 'On a hit: DC 11 Strength save or knocked prone' }], block: '<h4>Silver-eyed wolf</h4><i>Medium beast</i><hr><p><b>Armour Class</b> 13 · <b>Hit Points</b> 11 · <b>Speed</b> 40 ft.</p><hr><p>STR 12 · DEX 15 · CON 12 · INT 3 · WIS 12 · CHA 6</p><hr><p><b>Keen Hearing and Smell.</b> Advantage on Perception checks that rely on hearing or smell.</p><p><b>Pack Tactics.</b> Advantage on attacks when another wolf is next to the target.</p><p><b>Bite.</b> +4 to hit, 7 (2d4+2) piercing. DC 11 Strength save or knocked prone.</p>' },
  // The pack leader, Old Silvereye, is a dire wolf from the DM's balance sheet for 6 heroes.
  leader: { name: 'Old Silvereye', looks: 'wolf', ac: 14, hp: 37, init: 2, size: 10, tip: 'A dire wolf, the pack\'s leader. Pack Tactics like the rest. The pack flees when it drops.', ab: [17, 15, 15, 3, 12, 7], attacks: [{ name: 'Bite', hit: 5, dice: '2d6+3', type: 'piercing', note: 'On a hit: DC 13 Strength save or knocked prone' }], block: '<h4>Old Silvereye</h4><i>Large beast (dire wolf), the silver-eyed pack\'s leader</i><hr><p><b>Armour Class</b> 14 · <b>Hit Points</b> 37 (5d10+10) · <b>Speed</b> 50 ft.</p><hr><p>STR 17 · DEX 15 · CON 15 · INT 3 · WIS 12 · CHA 7</p><hr><p><b>Keen Hearing and Smell.</b> Advantage on Perception checks that rely on hearing or smell.</p><p><b>Pack Tactics.</b> Advantage on attacks when another wolf is next to the target.</p><p><b>Bite.</b> +5 to hit, 10 (2d6+3) piercing. DC 13 Strength save or knocked prone.</p><p><i>Don\'t send it at the weakest hero in round 1. The pack flees when it drops, or when half the wolves are down.</i></p>' },
  sword: { name: 'Flying sword', ac: 17, hp: 17, init: 2, tip: 'One of Morwen\'s old fencing blades from the wall. Poison and psychic damage do nothing to it.', immune: ['poison', 'psychic'], ab: [12, 15, 11, 1, 5, 1], attacks: [{ name: 'Longsword', hit: 3, dice: '1d8+1', type: 'slashing' }], block: '<h4>Flying sword</h4><i>Small construct, one of Morwen\'s old fencing blades</i><hr><p><b>Armour Class</b> 17 · <b>Hit Points</b> 17 (5d6) · <b>Speed</b> 0 ft., fly 50 ft. (hover)</p><hr><p>STR 12 · DEX 15 · CON 11 · INT 1 · WIS 5 · CHA 1</p><hr><p>Immune to poison and psychic damage.</p><p><b>False Appearance.</b> While still, it looks like an ordinary sword on the wall.</p><p><b>Longsword.</b> +3 to hit, 5 (1d8+1) slashing.</p>' },
  armour: { name: 'Animated armour', ac: 18, hp: 33, init: 0, flaw: { label: 'Rusty joints spotted', ac: 15 }, tip: 'Two Slams a turn. Poison and psychic damage do nothing to it: the app leaves those off.', immune: ['poison', 'psychic'], ab: [14, 11, 13, 1, 3, 1], attacks: [{ name: 'Slam', hit: 4, dice: '1d6+2', type: 'bludgeoning', note: 'Two Slams a turn' }], block: '<h4>Animated armour</h4><i>Medium construct</i><hr><p><b>Armour Class</b> 18 (15 once the party spots the rusty joints) · <b>Hit Points</b> 33 · <b>Speed</b> 25 ft.</p><hr><p>STR 14 · DEX 11 · CON 13 · INT 1 · WIS 3 · CHA 1</p><hr><p><b>Immune</b> poison, psychic; blinded, charmed, deafened, frightened, paralysed, petrified, poisoned.</p><p><b>False Appearance.</b> Looks like an ordinary suit of armour while still.</p><p><b>Multiattack.</b> Two Slam attacks. <b>Slam.</b> +4 to hit, 5 (1d6+2) bludgeoning.</p><p><i>AC 18, or 15 once the rusty joints are spotted: remind spellcasters that saving-throw spells ignore armour.</i></p>' },
  whisper: { name: 'The Pale Whisper', ac: 13, hp: 85, init: 3, size: 10,
    taunts: [
      'So many little lights. I will put them out, one by one.',
      'Forget your names. Forget the way home. It is so much quieter.',
      'She listened to me for twenty years. You will listen too.',
      'Cold is only forgetting, and forgetting does not hurt.',
      'Your village has forgotten you already.',
      'The flame is so small now. Let it sleep.'
    ], tip: 'Two Cold Touches a turn. Radiant damage counts double; cold and necrotic count half until the Hymn is sung. The app does the sums.',
    weak: ['radiant'], resist: ['cold', 'necrotic'],
    react: { flag: 'hymn', label: 'The Hymn is sung', done: 'Lit by the Hymn: its resistances are gone, and the light burns it for 2d10 radiant at the start of each of its turns.', dropResist: true,
      burn: { dice: '2d10', type: 'radiant', name: 'The lantern\'s light' },
      read: { title: 'The lantern blazes', text: 'The flame leaps up, bright as noon. Gold light floods the room and pours out of every window. The Mist screams.' },
      says: 'No. Not that song. NOT THAT SONG.' }, ab: [10, 16, 14, 14, 12, 16], attacks: [{ name: 'Cold Touch', hit: 5, dice: '1d8+3', type: 'cold', note: 'Two Cold Touches a turn' }, { name: 'Wave of Forgetting', dice: '2d8', type: 'psychic', save: { ab: 4, dc: 13, half: true }, note: 'A 15-foot cone. Once used it comes back on a 5 or 6: the app rolls at the start of its turn.', recharge: 5 }], scale: { 3: 55, 4: 70, 5: 85, 6: 100 }, block: '<h4>The Pale Whisper</h4><i>Large undead, neutral evil</i><hr><p><b>Armour Class</b> 13 · <b>Hit Points</b> 85 for 5 players, 100 for 6 (15 fewer for each hero under 5, down to 55)</p><p><b>Speed</b> fly 30 ft. (hover)</p><hr><p>STR 10 · DEX 16 · CON 14 · INT 14 · WIS 12 · CHA 16</p><hr><p><b>Resists</b> cold, necrotic (lost when the Hymn is sung) · <b>Vulnerable</b> radiant · <b>Immune</b> charmed, frightened, poisoned</p><hr><p><b>Multiattack.</b> Two Cold Touch attacks.</p><p><b>Cold Touch.</b> +5 to hit, reach 10 ft. Hit: 7 (1d8+3) cold.</p><p><b>Wave of Forgetting (recharge 5-6).</b> 15-ft cone, DC 13 Wisdom save, 9 (2d8) psychic, half on a success.</p>' },
  morwen: { name: 'Morwen Vell', ac: 13, hp: 33, init: 2,
    taunts: ['I only wanted to come home!', 'Twenty years! Twenty years, and not one of you came!', 'Stop making me do this!'],
    tauntsAlly: ['Leave them alone! You lied to me!', 'Bram taught me this one. Stand up, I\'ve got you.', 'It\'s afraid of the light. The Hymn! Sing the Hymn!'], tip: 'At 0 hit points she falls unconscious, not dead.', ab: [11, 14, 12, 10, 13, 14], attacks: [{ name: 'Dagger', hit: 4, dice: '1d4+2', type: 'piercing', note: 'Two daggers a turn' }, { name: 'Inflict Wounds', hit: 3, dice: '3d10', type: 'necrotic' }, { name: 'Sacred Flame', dice: '1d8', type: 'radiant', save: { ab: 1, dc: 11, half: false } }, { name: 'Healing', dice: '1d8+2', type: 'healing', heal: true, note: 'When she fights beside the heroes: once a round, instead of attacking' }], block: '<h4>Morwen Vell (cult fanatic)</h4><i>Medium humanoid</i><hr><p><b>Armour Class</b> 13 · <b>Hit Points</b> 33 · <b>Speed</b> 30 ft.</p><hr><p>STR 11 · DEX 14 · CON 12 · INT 10 · WIS 13 · CHA 14</p><hr><p><b>Dark Devotion.</b> Advantage on saves against being charmed or frightened.</p><p><b>Spellcasting</b> (Wisdom, save DC 11, +3 to hit): <i>light, sacred flame, thaumaturgy; command, inflict wounds, shield of faith; hold person, spiritual weapon.</i></p><p><b>Multiattack.</b> Two dagger attacks. <b>Dagger.</b> +4 to hit, 4 (1d4+2) piercing.</p><p><i>At 0 hit points she falls unconscious, not dead.</i></p>' }
};


/**
 * One-tap encounters, sized by the DM guide's rules. The adventure is written for 5 or 6 heroes; the app still lets
 * fewer play, so the wolves (3 for 5, 4 for 6) lose one a hero below that, down to 2.
 */
export const encounters: EncounterPreset[] = [
    { act: 1, name: 'Goblins in the square', scene: 'festival', make: n => [{ key: 'goblin', count: Math.max(2, n - 2) }, { key: 'goblin', count: Math.max(1, n - 2), hide: true }, { key: 'boss', count: 1, lead: true, hide: true }], surrender: { at: 0.55, rounds: 3, title: 'The goblins surrender!', text: 'They throw down their scimitars and beg for mercy.' } },
    { act: 2, name: 'The silver-eyed wolves', scene: 'clearing', make: n => [{ key: 'wolf', count: Math.min(4, Math.max(2, n - 2)) }, { key: 'leader', count: 1, lead: true }],
      surrender: { at: 0.5, title: 'The wolves flee!', text: 'The pack breaks and melts back into the fog.' } },
    { act: 3, name: 'Animated armour at the door', scene: 'door', make: () => [{ key: 'armour', count: 1 }, { key: 'sword', count: 2 }] },
    { act: 4, name: 'The Pale Whisper', scene: 'lantern', make: n => [{ key: 'whisper', count: 1 }, { key: 'wolf', count: Math.max(1, Math.floor(n / 2)) }],
      clock: { name: 'The Hearthlantern\'s flame', max: 5, low: 3, flag: 'hymn', lowText: 'The flame gutters. The room grows colder.', outText: 'The flame is a single spark. The Whisper grows bold.' } },
    { act: 4, name: 'Morwen (if the talk fails)', scene: 'lantern', make: () => [{ key: 'morwen', count: 1 }] }
];
/** The "Rolls in this act" tables, as one-tap roll requests. Keys tell player sheets which bonus to add. */
export const rolls: RollPreset[] = [
    { act: 1, label: 'Archery game', key: 'ability:1', dc: 13, one: true, award: { name: 'A silver arrow pin' } },
    { act: 1, label: 'Arm-wrestling', key: 'skill:Athletics', dc: 14, one: true, award: { name: 'A free meal at the inn' } },
    { act: 1, label: 'Pie-eating contest', key: 'ability:2', dc: 12, one: true, award: { name: 'A whole pie' } },
    { act: 1, label: 'Old Bram\'s riddle', key: 'ability:3', dc: 12, one: true, award: { name: 'Bram\'s story of the lantern' } },
    { act: 1, label: 'Charm the crowd', key: 'skill:Performance', dc: 12, one: true, award: { name: 'A few coins from the crowd', gold: 3 } },
    { act: 1, label: 'Wake Old Bram', key: 'skill:Medicine', dc: 10, one: true },
    { act: 1, label: 'Initiative', key: 'init', dc: 0 },
    { act: 2, label: 'Wandering from the light (Wisdom save)', key: 'save:4', dc: 10, one: true },
    { act: 2, label: 'Sneak past the wolves', key: 'skill:Stealth', dc: 12, group: true },
    { act: 2, label: 'Distract the wolves', key: 'skill:Animal Handling', dc: 13, one: true },
    { act: 2, label: 'Scare them with the Ember Shard', key: 'skill:Intimidation', dc: 13, one: true },
    { act: 2, label: 'Initiative', key: 'init', dc: 0 },
    { act: 3, label: 'Cross the causeway in a hurry', key: 'skill:Acrobatics', dc: 10 },
    { act: 3, label: 'Notice the armour is alive', key: 'best:Investigation,Perception', dc: 13, one: true },
    { act: 3, label: 'Spot the rusty joints', key: 'best:Perception,Investigation', dc: 12, one: true },
    { act: 3, label: 'Climb the tower wall', key: 'skill:Athletics', dc: 13 },
    { act: 3, label: 'Win over Cinder', key: 'skill:Animal Handling', dc: 12, bond: 'cinder', one: true },
    { act: 3, label: 'Initiative', key: 'init', dc: 0 },
    { act: 4, label: 'Convince Morwen', key: 'best:Persuasion,Insight,Deception,Performance', dc: 13, tally: true },
    { act: 4, label: 'Sing the Hymn', key: 'best:Performance,Religion', dc: 13, flag: 'hymn', one: true },
    { act: 4, label: 'Wave of Forgetting (Wisdom save)', key: 'save:4', dc: 13 },
    { act: 4, label: 'Initiative', key: 'init', dc: 0 }
  ];
