// DM-only tools for The Lost Lantern: monsters, one-tap fights and roll requests.
import type { MonsterDef, EncounterPreset, RollPreset } from '../types';

export const WHISPER_BLOCK = `<h4>The Pale Whisper</h4><i>Large undead, neutral evil</i><hr>
  <p><b>Armour Class</b> 13 · <b>Hit Points</b> 85 for 5 players, 100 for 6 (15 fewer for each hero under 5, down to 55)</p>
  <p><b>Speed</b> fly 30 ft. (hover)</p><hr>
  <p>STR 10 · DEX 16 · CON 14 · INT 14 · WIS 12 · CHA 16</p><hr>
  <p><b>Saves</b> Wis +3, Cha +5 · <b>Senses</b> darkvision 60 ft., passive Perception 11 · <b>Challenge</b> 4 (1,100 XP)</p>
  <p><b>Resists</b> all damage (half damage from everything) until the Hymn is sung · <b>Immune</b> poison; charmed, exhaustion, frightened, grappled, paralysed, petrified, poisoned, prone, restrained</p><hr>
  <p><b>Keeper's Hymn.</b> Once the Hymn is sung, it loses its resistance and takes 11 (2d10) radiant damage at the start of each of its turns. <b>Unravelling:</b> Wave of Forgetting recharges at once and its next attacks go at the singer; it stops using its fog/mist actions.</p>
  <p><b>Turn Resistance.</b> Advantage on saves against Turn Undead.</p>
  <p><b>Morwen's Shadow.</b> While Morwen is hostile, it can't move more than 15 ft. from her.</p><hr>
  <p><b>Multiattack.</b> Two Cold Touch attacks.</p>
  <p><b>Cold Touch.</b> +5 to hit, reach 10 ft. Hit: 7 (1d8+3) cold.</p>
  <p><b>Wave of Forgetting (recharge 5-6).</b> 15-ft cone, DC 13 Wisdom save. Fail: 10 (3d6) psychic, and the target has disadvantage on its next attack roll before the end of its next turn. Success: half damage.</p>`;

export const MORWEN_FOE_BLOCK = `<h4>Morwen Vell (hostile)</h4><i>Medium human, neutral. Only if talking fails.</i><hr>
  <p><b>Armour Class</b> 12 · <b>Hit Points</b> 22 · <b>Speed</b> 30 ft.</p><hr>
  <p><b>Not a villain.</b> At 0 hit points she falls unconscious and stable. She never dies.</p>
  <p><b>Second chance.</b> A hero within 30 ft. can use their action to talk to her (DC 13 Persuasion or Insight). Each success counts on the talk; at 3 she switches sides, as the ally (AC 13, 33 hit points, less what she has taken).</p><hr>
  <p><b>Raven Dagger.</b> +4 to hit, reach 5 ft. Hit: 4 (1d4+2) piercing.</p>
  <p><b>Ember Bolt.</b> +4 to hit, range 60 ft. Hit: 5 (1d10) fire.</p>`;

export const MORWEN_ALLY_BLOCK = `<h4>Morwen Vell (ally)</h4><i>Fights on her own turn, using the app's 33-HP ally stats.</i><hr>
  <p><b>Armour Class</b> 13 · <b>Hit Points</b> 33 · <b>Speed</b> 30 ft.</p>
  <p>STR 11 · DEX 14 · CON 12 · INT 10 · WIS 13 · CHA 14</p><hr>
  <p><b>Lantern's Mercy (once per fight, DM's call).</b> As her action, every hero she can see within 30 ft. regains 2d8+2 hit points, and any hero at 0 hit points gets back up. "Not today. Not one of you."</p>
  <p><b>Takes a blow (once).</b> She throws herself in front of a blow meant for a hero.</p>
  <p>The Whisper never targets her.</p>
  <p>If nobody has sung the Hymn by round 2, she gasps the hint.</p><hr>
  <p><b>Multiattack.</b> Two dagger attacks. <b>Dagger.</b> +4 to hit, 4 (1d4+2) piercing.</p>
  <p><b>Spellcasting</b> (Wisdom, save DC 11, +3 to hit): <i>light, sacred flame, thaumaturgy; command, inflict wounds, shield of faith; hold person, spiritual weapon.</i> Once a round, instead of attacking, she can heal a hero for 1d8+2.</p>
  <p><i>At 0 hit points she falls unconscious, not dead.</i></p>`;

/* ---------- monsters (SRD 5.1 stat blocks, plus the adventure's own Pale Whisper and Morwen) ---------- */
export const monsters: Record<string, MonsterDef> = {
  goblin: { name: 'Goblin', ac: 15, hp: 7, init: 2, taunts: ['Shiny! Grab the pies, grab the pies!', 'Big ones scary! Take food, run!', 'No hurt us! Only hungry!'], tip: 'Scared, not evil: once half are down or the boss drops, or after 3 rounds, the rest beg for mercy.', ab: [8, 14, 10, 10, 8, 8], attacks: [{ name: 'Scimitar', hit: 4, dice: '1d6+2', type: 'slashing' }, { name: 'Shortbow', hit: 4, dice: '1d6+2', type: 'piercing' }], block: '<h4>Goblin</h4><i>Small humanoid, neutral evil</i><hr><p><b>Armour Class</b> 15 · <b>Hit Points</b> 7 · <b>Speed</b> 30 ft.</p><hr><p>STR 8 · DEX 14 · CON 10 · INT 10 · WIS 8 · CHA 8</p><hr><p><b>Nimble Escape.</b> Disengage or Hide as a bonus action.</p><p><b>Scimitar.</b> +4 to hit, 5 (1d6+2) slashing.</p><p><b>Shortbow.</b> +4 to hit, range 80/320 ft, 5 (1d6+2) piercing.</p><p><i>Scared, not evil. They beg for mercy once half are down or the boss drops, or after 3 rounds.</i></p>' },
  boss: { name: 'Chief Grizzlenose', looks: 'goblin', ac: 17, hp: 21, init: 2, tip: 'Two Scimitar attacks a turn (the second with Disadvantage). Redirect Attack: when it is attacked, it swaps places with a goblin next to it and that goblin is hit instead. When it drops, the rest give up.', ab: [10, 14, 10, 10, 8, 10], attacks: [{ name: 'Scimitar', hit: 4, dice: '1d6+2', type: 'slashing', note: 'Twice a turn; the second has Disadvantage' }, { name: 'Javelin', hit: 2, dice: '1d6', type: 'piercing', note: 'Thrown, range 30/120 ft' }], block: '<h4>Chief Grizzlenose</h4><i>Small humanoid (goblinoid), boss of the goblins: a big bent nose and a crown made from a teacup handle</i><hr><p><b>Armour Class</b> 17 (chain shirt, shield) · <b>Hit Points</b> 21 (6d6) · <b>Speed</b> 30 ft.</p><hr><p>STR 10 · DEX 14 · CON 10 · INT 10 · WIS 8 · CHA 10</p><hr><p><b>Nimble Escape.</b> Disengage or Hide as a bonus action.</p><p><b>Multiattack.</b> Two Scimitar attacks; the second has Disadvantage.</p><p><b>Scimitar.</b> +4 to hit, 5 (1d6+2) slashing.</p><p><b>Javelin.</b> +2 to hit, range 30/120 ft, 3 (1d6) piercing.</p><p><b>Redirect Attack (reaction).</b> When a creature it can see attacks it, it picks a goblin within 5 ft: they swap places and that goblin becomes the target.</p><p><i>When the boss drops, the goblins give up.</i></p>' },
  wolf: { name: 'Wolf', ac: 13, hp: 11, init: 2, tip: 'Pack Tactics: roll with Advantage when another wolf is next to the target. They flee when the leader drops or half are down. Don\'t let them all gang up on the wizard.', ab: [12, 15, 12, 3, 12, 6], attacks: [{ name: 'Bite', hit: 4, dice: '2d4+2', type: 'piercing', note: 'On a hit: DC 11 Strength save or knocked prone' }], block: '<h4>Silver-eyed wolf</h4><i>Medium beast</i><hr><p><b>Armour Class</b> 13 · <b>Hit Points</b> 11 · <b>Speed</b> 40 ft.</p><hr><p>STR 12 · DEX 15 · CON 12 · INT 3 · WIS 12 · CHA 6</p><hr><p><b>Keen Hearing and Smell.</b> Advantage on Perception checks that rely on hearing or smell.</p><p><b>Pack Tactics.</b> Advantage on attacks when another wolf is next to the target.</p><p><b>Bite.</b> +4 to hit, 7 (2d4+2) piercing. DC 11 Strength save or knocked prone.</p>' },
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
    ], tip: 'Two Cold Touches a turn. Half damage from everything until the Hymn is sung (the app halves it, rounded down); after the Hymn, full damage. It never attacks an allied Morwen.',
    resist: ['*'], immune: ['poison'],
    react: { flag: 'hymn', label: 'The Hymn is sung', done: 'Lit by the Hymn: it takes full damage now, and the light burns it for 2d10 radiant at the start of each of its turns. Its Wave of Forgetting is ready again, and it turns on the singer.', dropResist: true,
      burn: { dice: '2d10', type: 'radiant', name: 'The lantern\'s light' },
      deed: { by: '{hero} sang the Keeper\'s Hymn and relit the lantern.', all: 'The heroes sang the Keeper\'s Hymn together and relit the lantern.' },
      read: { title: 'The lantern blazes', text: 'The flame leaps up, bright as noon. Gold light floods the room and pours out of every window. The Mist screams.' },
      says: 'No. Not that song. NOT THAT SONG.',
      beat: { title: 'The Whisper unravels', text: 'The light hits the shadow and it tears at the seams, howling in a voice that sounds almost like Morwen\'s.' },
      recharge: ['Wave of Forgetting'], aim: true },
    ab: [10, 16, 14, 14, 12, 16],
    attacks: [{ name: 'Cold Touch', hit: 5, dice: '1d8+3', type: 'cold', note: 'Two Cold Touches a turn, reach 10 ft' }, { name: 'Wave of Forgetting', dice: '3d6', type: 'psychic', save: { ab: 4, dc: 13, half: true }, note: 'A 15-foot cone. A hero who fails has Disadvantage on their next attack roll before the end of their next turn. Once used it comes back on a 5 or 6: the app rolls at the start of its turn.', recharge: 5, fail: 'Disadvantage on your next attack roll' }],
    scale: { 3: 55, 4: 70, 5: 85, 6: 100 }, block: WHISPER_BLOCK },
  morwen: { name: 'Morwen Vell', ac: 13, hp: 33, init: 2,
    taunts: ['I only wanted to come home!', 'Twenty years! Twenty years, and not one of you came!', 'Stop making me do this!'],
    tauntsAlly: ['Leave them alone! You lied to me!', 'Bram taught me this one. Stand up, I\'ve got you.', 'It\'s afraid of the light. The Hymn! Sing the Hymn!'], tip: 'She fights beside the heroes on her own turn. The Whisper never attacks her. At 0 hit points she falls unconscious, not dead.', ab: [11, 14, 12, 10, 13, 14],
    attacks: [{ name: 'Dagger', hit: 4, dice: '1d4+2', type: 'piercing', note: 'Two daggers a turn' }, { name: 'Inflict Wounds', hit: 3, dice: '3d10', type: 'necrotic' }, { name: 'Sacred Flame', dice: '1d8', type: 'radiant', save: { ab: 1, dc: 11, half: false } }, { name: 'Healing', dice: '1d8+2', type: 'healing', heal: true, note: 'When she fights beside the heroes: once a round, instead of attacking' }],
    mercy: { name: 'Lantern\'s Mercy', dice: '2d8+2', range: 30, hint: 'Once a fight, as her action: every hero she can see within 30 ft regains 2d8 + 2 hit points, and anyone at 0 gets back up.', says: 'Not today. Not one of you.' },
    blow: { label: 'Morwen takes a blow', title: 'Morwen leaps in the way!', text: 'Morwen throws herself between the blow and the hero. It hits her instead.', hint: 'Once: she takes a hit meant for a hero. Undo (or Change) the hit on the hero and put it on her.' },
    block: MORWEN_ALLY_BLOCK },
  morwenFoe: { name: 'Morwen Vell', ac: 12, hp: 22, init: 2, looks: 'morwen',
    taunts: ['Liars! Twenty years, and now you come?', 'I only wanted to come home!', 'Stop making me do this!'],
    tip: 'Not a villain: at 0 hit points she falls unconscious and stable, never dead. Any hero can use their action to talk her round (DC 13 Persuasion or Insight): one success and she joins the heroes. Unused automatic successes from the talk still count.',
    ab: [11, 14, 12, 10, 13, 14],
    attacks: [{ name: 'Raven Dagger', hit: 4, dice: '1d4+2', type: 'piercing' }, { name: 'Ember Bolt', hit: 4, dice: '1d10', type: 'fire', note: 'Range 60 ft' }],
    react: { flag: 'turn', label: 'Talk her round', done: 'Talked round: she fights beside the heroes now.', becomes: 'morwen',
      beat: { title: 'Morwen turns!', text: '"No more!" Morwen spins round to face the shadow. She fights beside the heroes now.' } },
    block: MORWEN_FOE_BLOCK }
};


const FLAME = { name: 'The Hearthlantern\'s flame', max: 5, low: 3, flag: 'hymn', lowText: 'The flame gutters. The room grows colder.', outText: 'The flame is a single spark. Keep hinting at the Hymn.',
  hintAfter: 2, hint: { who: 'The flame, in Bram\'s voice', text: 'Little flame, remember the hands that tended you…' }, ally: { key: 'morwen', who: 'Morwen Vell', text: 'The Hymn! Bram used to sing it!' } };

/**
 * One-tap encounters, sized by the DM guide's rules. The adventure is written for 5 or 6 heroes; the app still lets
 * fewer play, so the wolves (3 for 5, 4 for 6) lose one a hero below that, down to 2.
 * Act IV has a fight for each way the talk can go: Morwen helped; or it failed and the DM picks Quick (one fight) or
 * Full (Morwen first, then the Whisper tears free).
 */
export const encounters: EncounterPreset[] = [
    { act: 1, name: 'Goblins in the square', scene: 'festival', make: n => [{ key: 'goblin', count: Math.max(2, n - 2) }, { key: 'goblin', count: Math.max(1, n - 2), hide: true }, { key: 'boss', count: 1, lead: true, hide: true }], note: 'Heroes get a free first turn: the goblins are busy grabbing pies. At the start of round 2 the second wave and Chief Grizzlenose arrive: reveal them.', surrender: { at: 0.55, rounds: 3, title: 'The goblins surrender!', text: 'They throw down their scimitars and beg for mercy.' } },
    { act: 2, name: 'The silver-eyed wolves', scene: 'clearing', make: n => [{ key: 'wolf', count: Math.min(4, Math.max(2, n - 2)) }, { key: 'leader', count: 1, lead: true }], note: 'They flee when the leader drops or half are down.',
      surrender: { at: 0.5, title: 'The wolves flee!', text: 'The pack breaks and melts back into the fog.' } },
    { act: 3, name: 'Animated armour at the door', scene: 'door', make: () => [{ key: 'armour', count: 1 }, { key: 'sword', count: 2 }], note: 'A hero who studies the armour (an action, DC 12) spots its rusty joints: tap Rusty joints spotted and its AC drops to 15.' },
    { act: 4, name: 'The Pale Whisper (Morwen helped)', scene: 'lantern', make: () => [{ key: 'whisper', count: 1 }, { key: 'wolf', count: 2 }, { key: 'morwen', count: 1, ally: true }], clock: FLAME,
      note: 'Morwen fights beside the heroes. Two wolves leap in through the windows. Half damage to the Whisper until the Hymn: the app halves it.' },
    { act: 4, name: 'The Pale Whisper (Morwen fought, quick)', scene: 'lantern', make: () => [{ key: 'whisper', count: 1 }, { key: 'morwenFoe', count: 1 }], clock: FLAME,
      note: 'Quick: one fight, no wolves. The Whisper can\'t move more than 15 ft from Morwen. Any hero can use their action to talk her round (DC 13).' },
    { act: 4, name: 'Morwen fights (full)', scene: 'lantern', make: () => [{ key: 'morwenFoe', count: 1 }],
      note: 'Full: Morwen first. At the end of round 2, or when she drops, the Whisper tears free with 2 wolves: tap The Whisper tears free (full). Any hero can use their action to talk her round (DC 13).' },
    { act: 4, name: 'The Whisper tears free (full)', scene: 'lantern', make: () => [{ key: 'whisper', count: 1 }, { key: 'wolf', count: 2 }], clock: FLAME,
      note: 'The shadow tears free of the wall, with 2 wolves. Half damage to the Whisper until the Hymn: the app halves it.' }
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
    { act: 4, label: 'Talk her round mid-fight', key: 'best:Persuasion,Insight', dc: 13, tally: true },
    { act: 4, label: 'Sing the Hymn', key: 'best:Performance,Religion', dc: 13, flag: 'hymn', one: true },
    { act: 4, label: 'Wave of Forgetting (Wisdom save)', key: 'save:4', dc: 13 },
    { act: 4, label: 'Initiative', key: 'init', dc: 0 }
  ];
