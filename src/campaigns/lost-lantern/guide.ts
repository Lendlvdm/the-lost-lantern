/**
 * The Lost Lantern's DM guide as a run sheet: each act is one ordered list of steps, and each step holds its
 * read-aloud text, the buttons it needs and its rolls. The wording is the artifact's DM guide. Two things are
 * added: a short title on every read-aloud, so a step can name the one to read, and `hooks`, a moment for one
 * hero that ties their backstory to this step (shown only when that hero is at the table).
 * DM-only: imported by ./dm.ts, which only the DM screen loads.
 */
import type { ActGuide } from '../types';
import { shops } from './dm-shop';
import { coinsText } from '../../lib/coins';

// Tamsin's price list for the DM, with what each thing does in this adventure (the prices are the ones the app sells at).
const stall = shops.find(x => x.id === 'stall')!;
const SHOP_HTML = `<h4>Tamsin's stall (${coinsText(stall.purse!.coins, true)} each to spend)</h4>
<div class="tbl"><table><thead><tr><th>Item</th><th>Price</th><th>What it does</th></tr></thead><tbody>
${stall.items.map(i => `  <tr><td>${i.name}</td><td class="n">${coinsText(i.price)}</td><td>${i.dm || i.text}</td></tr>`).join('\n')}
</tbody></table></div>`;

import { WHISPER_BLOCK, MORWEN_FOE_BLOCK, MORWEN_ALLY_BLOCK } from './dm-tools';

/** The running order for a 3-hour one-shot: each part's length and when it should be done by (minutes from the start). */
export const clock = [
  { part: 'Hand out heroes', min: 15, by: 15, what: 'Pick heroes, a name and one trait each, explain the d20' },
  { part: 'Act I', min: 40, by: 55, what: 'Festival, theft, goblin fight, the quest, shopping at Tamsin\'s stall' },
  { part: 'Act II', min: 40, by: 95, what: 'Pip, wolves (done by 1:25), a night at the Fen-Edge Kitchen (the real-life break)' },
  { part: 'Act III', min: 25, by: 120, what: 'Tower door, Morwen\'s rooms, Cinder' },
  { part: 'Act IV', min: 55, by: 175, what: 'Talking to Morwen (15), the Pale Whisper (40)' },
  { part: 'Ending', min: 5, by: 180, what: 'Epilogue and rewards' }
];
const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
/** The running time and the clock, shown under the secret at the top of the guide. */
export const clockHtml = `<p class="runtime"><b>Total running time: about 3 hours, for 5 or 6 players.</b> Every act has a "Running late?" shortcut.</p>
<div class="tbl"><table><thead><tr><th>Part</th><th>Length</th><th>Be done by</th><th>What happens</th></tr></thead><tbody>${clock.map(r => `<tr><td>${r.part}</td><td class="n">${r.min} min</td><td class="n">${hm(r.by)}</td><td>${r.what}</td></tr>`).join('')}</tbody></table></div>
<div class="box warn"><b>Running behind?</b> If you are 10 or more minutes behind a "be done by" time, use the next "Running late?" shortcut. If any early fight has lasted 3 rounds, end it: the enemies run or surrender.</div>`;

export const acts: ActGuide[] = [
  {
    act: 1, tab: 'Act I', title: 'Act I: The light goes out', minutes: 40,
    goal: 'the players know their heroes, have tried a roll and a fight, know the thief went north to a tower, and are carrying the Ember Shard and the Keeper\'s Hymn.',
    steps: [
      {
        title: 'Before the game: healing potions',
        text: 'Every hero starts with one <i>potion of healing</i>. Explain it when you hand out the heroes: drinking one, or pouring it into a fallen friend, takes an action and heals 2d4 + 2.',
        actions: [{ do: 'item', id: 'potion', label: 'Show: Potion of healing' }],
        app: ['Each phone shows its hero\'s potions on <b>Me</b>, with a <b>Drink</b> button. Your device counts them: in a fight a potion takes the hero\'s action on their turn, out of one it can be drunk at any time. You see each one as it lands, with <b>Undo</b> (which gives the potion back).']
      },
      {
        title: 'Set the scene',
        hooks: [
          { hero: 'Ember', text: 'Ember lights the festival fireworks with a snap of the fingers. Ask the player to describe tonight\'s finale: it is the last bright thing anyone in Thornwick sees before the dark.' },
          { hero: 'Lark Merriweather', text: 'Lark is on the bandstand with a fiddle when the adventure opens. Ask what tune the square is dancing to. When the lanterns die, the last note is Lark\'s.' }
        ],
        text: 'Read <i>The Lantern Festival</i>, then <i>The Hearthlantern</i>. Ask each player to say their hero\'s name and one thing about them.',
        actions: [{ do: 'act', act: 1 }],
        read: [{ title: 'The Lantern Festival', text: 'Lanterns of every colour hang from the rooftops of Thornwick. Fiddles squeal, chestnuts roast, and the great Hearthlantern glows like a small, friendly sun. Beyond the last cottage, the Grey Mist waits.' },
          { title: 'The Hearthlantern', text: 'Every child in Thornwick knows the story. For three hundred years the Hearthlantern has burned on its pillar: a brass lantern as tall as a grown man, its golden flame never fed and never once gone out. Its light is the only thing the Mist will not cross. Old Bram has tended it for forty years, trimming its wick each dawn and polishing its glass each dusk, and every autumn the whole village gathers beneath it to sing, to feast, and to say thank you. As long as the lantern burns, Thornwick is safe. Everyone knows that.' }]
      },
      {
        title: 'Festival games', min: 10,
        hooks: [
          { hero: 'Maren Holt', text: 'Maren is the undefeated arm-wrestling champion of the festival. A miller\'s lad twice her size calls her out in front of everyone. If she wins again the crowd chants her name; if she loses, he is the first to follow her into the dark.' }
        ],
        text: 'Each player picks one game and rolls. This teaches the d20 roll before anything is at stake. Cheer the wins; make the losses funny, never embarrassing.',
        pick: { label: 'Festival games', button: 'Let each player pick a game', asks: ['Archery game', 'Arm-wrestling', 'Pie-eating contest', 'Old Bram\'s riddle', 'Charm the crowd'] },
        app: ['<b>Let each player pick a game</b> puts all five on every phone. Each player taps the one they want and rolls it with their own bonus; you see who played what and who won. <b>Ask for it</b> on a single game is for one hero having a go: it asks who.'],
        rolls: [
          { moment: 'Archery game', roll: 'Dexterity', dc: '13', what: 'Win a silver arrow pin', ask: 'Archery game' },
          { moment: 'Arm-wrestling', roll: 'Strength (Athletics)', dc: '14', what: 'Win a free meal at the inn', ask: 'Arm-wrestling' },
          { moment: 'Charm the crowd', roll: 'Charisma (Performance)', dc: '12', what: 'The crowd throws a few coins', ask: 'Charm the crowd' },
          { moment: 'Pie-eating contest', roll: 'Constitution', dc: '12', what: 'Win a whole pie (eat it to regain 1 hit point, once)', ask: 'Pie-eating contest' },
          { moment: 'Old Bram\'s riddle', roll: 'Intelligence', dc: '12', what: 'Bram tells a story about the lantern: "the flame remembers everyone who ever tended it"', ask: 'Old Bram\'s riddle' }
        ]
      },
      {
        title: 'The lights go out', min: 5,
        hooks: [
          { hero: 'Tess Quickfingers', text: 'Tess had a hand in the prize basket when the lights went out, so she was looking the other way from everyone else. She alone saw a shape in a feathered cloak cross the rooftops, heading north. Ask the player what Tess was pocketing.' },
          { hero: 'Sister Juniper', text: 'Juniper sweeps the temple steps every dawn. She has swept up black feathers there three mornings running. Whoever did this has been watching the lantern for days.' }
        ],
        text: 'Read <i>Darkness falls</i>. Let players look around: the empty pillar, Bram on the ground, a frost trail leading north, a black feather. No rolls needed to find these. Bram is icy cold and dazed: a healing spell or a DC 10 Medicine check brings him round.',
        rolls: [{ moment: 'Wake Old Bram', roll: 'Wisdom (Medicine)', dc: '10', what: 'Bram comes round enough to talk (a healing spell also works)', ask: 'Wake Old Bram' }],
        read: [{ title: 'Darkness falls', text: 'An icy wind sweeps the square. Every lantern gutters out. A crash, a shout, darkness. When torches are relit, the pillar stands empty, Old Bram lies beside it, and the Mist is curling over the rooftops.' }]
      },
      {
        title: 'Goblin fight', min: 10,
        hooks: [
          { hero: 'Grug Ashfoot', text: 'The goblins are making off with the mill\'s flour sacks, the ones Grug carried to the square himself. He is gentle until something threatens the village. When he roars, the nearest goblin drops its sack: let it skip its first turn.' }
        ],
        text: 'Four goblins rush in from the Mist to grab food. At the start of round 2, four more arrive with their boss, Chief Grizzlenose (big bent nose, a teacup-handle crown). Have everyone roll initiative (the goblins share one roll). In the first round the goblins are busy grabbing pies, so <b>every hero gets a free turn before anything attacks them</b>. Teach attacks on that turn. When Grizzlenose drops, 5 goblins are down, or after 3 rounds, the rest surrender.',
        actions: [{ do: 'fight', name: 'Goblins in the square' }],
        rolls: [{ moment: 'Start of the fight', roll: 'Initiative (d20 + Dexterity)', dc: 'none', what: 'Highest goes first' }],
        notes: [
          { html: '<b>Monsters:</b> two waves for 6 players. First 4 goblins; then, at the start of round 2, 4 more and Chief Grizzlenose, their boss (21 hit points, AC 17: two scimitar swings a turn, and he shoves a nearby goblin into the way of an attack). The second wave starts hidden on the map: shift-click them and tap <b>Reveal them to the table</b>. One fewer goblin in each wave for each player under 6. Goblins are scared, not evil. They beg for mercy when Grizzlenose drops, 5 are down, or after 3 rounds.' },
          { warn: true, html: '<b>Running late?</b> Skip the fight. Snik runs up on his own and gives the clue.' }
        ]
      },
      {
        title: 'The clue',
        says: [{ who: 'Snik', lines: ['Snik saw! Lady in black feathers, carrying a little sun. She went to the crooked tower in the wet place.', 'Goblins not bad! Goblins hungry. The Mist ate all the mushrooms.', 'You let Snik go? Then Snik tells a secret. The wolves have silver eyes now. Not right. Not right.'] }],
        hooks: [
          { hero: 'Faelin Ashwood', text: 'When Snik says "crooked tower", Faelin goes still. Faelin has seen it, once, from the edge of the Mistwood, with a gold light at the top. Ask the player to describe it. Nobody in the village believed a word.' }
        ],
        text: 'A captured goblin, Snik, says he saw a lady in a black feather cloak carrying a little sun towards the crooked tower in the fen.',
        actions: [{ do: 'face', id: 'snik' }]
      },
      {
        title: 'The quest', min: 5,
        says: [{ who: 'Old Bram', lines: ['Forty years I have trimmed that wick. I never once let it go out.', 'She was fourteen. It was an accident, and I let them drive her out. I said nothing.', 'Take the Shard and keep close to it. The Mist can\'t abide even a chip of that glass.'] }],
        hooks: [
          { hero: 'Brother Odo', text: 'Bram is Odo\'s oldest friend, and takes his hand before anyone else\'s. Odo was in the square the night Morwen was driven out, and like Bram he said nothing. Ask the player: why didn\'t you speak up?' },
          { hero: 'Seraphine Vale', text: 'Seraphine was a child at the mill fire. She swore her oath to protect Thornwick that same night. When Bram says "Morwen", she knows the name. Ask the player what she remembers: an arsonist, or a frightened girl?' },
          { hero: 'Pemberton Fizzlewick', text: 'Pemberton has read the Keeper\'s Hymn before, in a book about the first lantern-keepers. The book says they lit the flame to hold something in, a thing of cold and forgetting. Pemberton has always thought that was a story.' }
        ],
        text: 'Bram wakes up, says the thief is Morwen, his old apprentice, and asks the heroes to bring the light back (read <i>Bram\'s plea</i>). He gives them the Ember Shard and the Keeper\'s Hymn. Make sure a player writes down the Hymn <b>and Bram\'s message, "The door\'s still open."</b> The message wins an automatic success in Act IV.',
        read: [{ title: 'Bram\'s plea', text: '"Black feathers. It\'s Morwen. My old apprentice. We drove her out for an accident, and I said nothing. Bring the light back. And if she\'ll listen, tell her the door\'s still open."' }],
        actions: [{ do: 'face', id: 'bram' }, { do: 'item', id: 'shard' }, { do: 'item', id: 'hymn' }, { do: 'item', id: 'message' }]
      },
      {
        title: 'Shopping at Tamsin\'s stall', min: 5,
        says: [{ who: 'Widow Tamsin', lines: ['Off into the Mist? Not with empty pockets, you\'re not.', 'Hero\'s discount on everything.', 'Rope. Everyone needs rope.'] }],
        text: 'Widow Tamsin calls out from her festival stall, already packing up. Go around the table once. Each player spends up to <b>15 gold</b> and says one line to Tamsin. If someone can\'t decide, Tamsin picks for them: "Rope. Everyone needs rope." The 15 gold is a festival purse on top of the gold on each hero\'s sheet.',
        actions: [{ do: 'face', id: 'tamsin' }, { do: 'item', id: 'stall', label: 'Show Tamsin\'s price list' }, { do: 'shop', id: 'stall' }],
        app: ['<b>Sell from Tamsin\'s stall</b> gives each hero the festival purse in one tap, then sells: pick the hero, tap what they buy. The price comes off the money on their sheet (their phone follows), a potion goes onto their count, and <b>Undo</b> takes a sale back.'],
        notes: [
          { html: SHOP_HTML },
          { warn: true, html: '<b>Running late at the stall?</b> Skip the shopping: Tamsin hands rope and cheese to whoever asks.' }
        ]
      }
    ],
    next: { text: 'Leads to Act II: the heroes head north into the Mistwood.', tab: 2, label: 'On to Act II' }
  },
  {
    act: 2, tab: 'Act II', title: 'Act II: The Mistwood', minutes: 40,
    goal: 'the party has crossed the forest, met Pip, dealt with the wolves (by fighting, sneaking or a trick), and spent the night at the Fen-Edge Kitchen at the edge of the Hollow Fen.',
    steps: [
      {
        title: 'Into the fog', min: 2,
        hooks: [
          { hero: 'Faelin Ashwood', text: 'Faelin scouts these paths. While Faelin leads, counting the steps between the marker stones out loud, nobody rolls for wandering from the light.' }
        ],
        text: 'Read <i>Into the Mistwood</i>. Remind players the Ember Shard keeps them safe within 10 feet. Anyone who wanders off gets lost for a minute. Use this once, to show the danger.',
        actions: [{ do: 'act', act: 2 }],
        read: [{ title: 'Into the Mistwood', text: 'The Ember Shard throws a circle of warm light around you. Beyond it, the world is grey. Trees loom out of the fog and vanish again. Somewhere, water drips. Somewhere else, something breathes.' }],
        rolls: [{ moment: 'Wandering from the light', roll: 'Wisdom saving throw', dc: '10', what: 'Fail: lost and confused for a minute', ask: 'Wandering from the light (Wisdom save)' }]
      },
      {
        title: 'Meet Pip', min: 10,
        says: [{ who: 'Pip', lines: ['News first, cheese second. Those are the rules.', 'The wolves have gone strange. Silver eyes. They don\'t hunt any more. They just circle.', 'The lady in the tower? She leaves crumbs out for the birds. Bad people don\'t do that.'] }],
        hooks: [
          { hero: 'Wren Blackthorn', text: 'Pip sniffs at Wren and sits down. "You smell of the Old Bargain. Does your patron know you\'re out in the Mist?" Pip treats Wren as family: friendly from the first word, whatever the others say.' },
          { hero: 'Moss', text: 'Pip knows Moss as "the bird-talker from the edge of the wood" and has been meaning to complain about a noisy jay. Moss can ask Pip one extra question and get a straight answer.' }
        ],
        text: 'A talking fox wants news and cheese (read <i>A fox with one white ear</i>). If the heroes are friendly, Pip guides them and warns them about the wolves. If not, Pip still points the way but gives no warning. Pip also hints: "Her bird likes cheese."',
        read: [{ title: 'A fox with one white ear', text: 'A red fox with one white ear trots into the light. "Oh, thank goodness, a light! Do you have any news? Or cheese? News first, cheese second."' }],
        actions: [{ do: 'face', id: 'pip' }, { do: 'bond', id: 'pip', label: 'Pip is their friend' }],
        app: ['Tap <b>Pip is their friend</b> if the heroes were kind to him. He comes back in the last fight.']
      },
      {
        title: 'The wolves', min: 20,
        hooks: [
          { hero: 'Moss', text: 'Moss can see these wolves aren\'t hunting. Their eyes are silver with the Mist: something is driving them. If Moss tries to distract or calm the pack, the roll has Advantage.' }
        ],
        text: 'Silver-eyed wolves circle the light: 3 for 5 players, 4 for 6, and their leader, Old Silvereye, a huge dire wolf with a torn ear. Ask the players: "What do you do?" Let them fight, sneak past, distract the pack with food, or scare it off with the Shard. Any plan that makes sense can work.',
        rolls: [
          { moment: 'Sneak past the wolves', roll: 'Dexterity (Stealth), everyone', dc: '12', what: 'If half or more succeed, the whole party slips by. Pip\'s warning gives advantage. If they fail, the wolves attack but the heroes act first.', ask: 'Sneak past the wolves' },
          { moment: 'Distract the wolves', roll: 'Wisdom (Animal Handling)', dc: '13', what: 'Throw food and the pack runs off to fight over it. On a failure only half the pack leaves; fight the rest.', ask: 'Distract the wolves' },
          { moment: 'Scare them with the Ember Shard', roll: 'Charisma (Intimidation)', dc: '13', what: 'Hold the Shard up high and the pack backs away into the fog', ask: 'Scare them with the Ember Shard' }
        ],
        actions: [{ do: 'fight', name: 'The silver-eyed wolves' }],
        notes: [
          { html: '<b>Monsters:</b> 3 wolves for 5 players, 4 for 6 (one fewer for each player under 5, minimum 2), and Old Silvereye, a dire wolf (AC 14, 37 hit points, bite +5 for 2d6+3, DC 13 Strength save or knocked prone). Don\'t send him at the weakest hero in round 1. The pack flees when he drops or half the wolves are down. Wolves have Pack Tactics: advantage on attacks when another wolf is next to the target. Explain this when it first happens.' },
          { warn: true, html: '<b>Running late?</b> The wolves snarl at the Ember Shard and back away into the fog.' }
        ]
      },
      {
        title: 'A night at the Fen-Edge Kitchen', min: 8,
        says: [{ who: 'Hobb Reedly', lines: ['Who\'s knocking at this hour? Do you know what\'s out there?', 'Five silver a room. Do I look like a charity?', 'Eel stew. What else would it be?'] }],
        text: 'At the edge of the fen stands an inn on stilts, run by a grumpy halfling, Hobb Reedly (read <i>The Fen-Edge Kitchen</i>). He opens up once coins slide under the door: 5 silver a room, two or three heroes to a room. (If they\'re broke, Bram\'s name works too.) Nobody crosses the fen at night, and the lantern\'s flame will last until tomorrow\'s dusk. <b>The heroes take a long rest: everyone gets back all hit points, spells and abilities.</b> This is also the real-life break.',
        read: [{ title: 'The Fen-Edge Kitchen', text: 'The trees thin out and the ground turns soft and wet. Close by, a ramshackle building squats on stilts at the water\'s edge, its shutters nailed tight against the Mist. A painted sign creaks over the door: a fish, a mug and a frying pan. The Fen-Edge Kitchen. It smells of eel stew.' }],
        actions: [{ do: 'face', id: 'hobb' }, { do: 'shop', id: 'inn' }],
        app: ['<b>Pay Hobb for a room</b> takes 5 silver off the sheet of the hero who pays (each room is one sale). Their phone follows, and <b>Undo</b> gives it back.'],
        notes: [{ warn: true, html: '<b>Running late at the inn?</b> Narrate it in two sentences: they pay Hobb, eat eel stew, sleep, and everything comes back. Move straight on.' }]
      }
    ],
    next: { text: 'Leads to Act III: at first light the heroes cross the marsh to the crooked tower.', tab: 3, label: 'On to Act III' }
  },
  {
    act: 3, tab: 'Act III', title: 'Act III: The crooked tower', minutes: 25,
    goal: 'the party is inside the tower, has read Morwen\'s diary (the key to the best ending), ideally befriended her raven, and is standing at the door to the top room.',
    steps: [
      {
        title: 'Arrive', min: 2,
        text: 'Read <i>The crooked tower</i> and show the tower on the TV: its front door, the only floor the heroes have seen so far. Each floor goes on the TV as they climb to it. A causeway of slippery stones leads to the door.',
        rolls: [{ moment: 'Cross the causeway in a hurry', roll: 'Dexterity (Acrobatics)', dc: '10', what: 'Fail: a cold, muddy dunk, nothing worse', ask: 'Cross the causeway in a hurry' }],
        actions: [{ do: 'act', act: 3 }, { do: 'floor', n: 1 }],
        read: [{ title: 'The crooked tower', text: 'The forest gives way to marsh. Black pools steam in the cold. On an island in the middle, a crooked stone tower rises into the fog. A single window glows gold at the very top.' }]
      },
      {
        title: 'The door', min: 13,
        hooks: [
          { hero: 'Tess Quickfingers', text: 'Tess knows a trap when she sees one: the armour\'s gauntlet is a finger\'s width off its hook. She can warn the others before anyone touches the handle. Whoever acts first against the armour has Advantage.' },
          { hero: 'Sister Juniper', text: 'Juniper can run three steps up the tower wall before she needs a handhold. Her climb has Advantage, and she can lower a rope for the others.' }
        ],
        text: 'A suit of animated armour guards it and attacks when someone touches the handle. Players can fight it or climb the outside wall to a second-floor window. If they climb, the armour never wakes. A hero who studies the armour first can spot its rusty joints, which makes it easier to hit.',
        rolls: [
          { moment: 'Climb the tower wall', roll: 'Strength (Athletics)', dc: '13', what: 'Fail: slip, take 1d6 damage, try again. A rope from the first climber gives everyone else advantage.', ask: 'Climb the tower wall' },
          { moment: 'Notice the armour is alive', roll: 'Intelligence (Investigation) or Wisdom (Perception)', dc: '13', what: 'Nobody touches the handle by surprise', ask: 'Notice the armour is alive' },
          { moment: 'Spot the rusty joints', roll: 'Wisdom (Perception) or Intelligence (Investigation), takes an action', dc: '12', what: 'The armour is easier to hit: its Armour Class drops from 18 to 15 for everyone', ask: 'Spot the rusty joints' }
        ],
        app: ['When someone passes <b>Spot the rusty joints</b>, or spots them without a roll, tap <b>Rusty joints spotted</b> on its row: its AC drops to 15.'],
        actions: [{ do: 'fight', name: 'Animated armour at the door' }],
        notes: [
          { html: '<b>Monsters:</b> one animated armour and two flying swords, Morwen\'s old fencing blades from the wall (AC 17, 17 hit points, longsword +3 for 1d8+1). The armour has AC 18, so remind spellcasters that saving-throw spells ignore armour). Once the party spots its rusty joints its AC is 15: tap <b>Rusty joints spotted</b> under the fight. Skip it if the party climbs.' },
          { warn: true, html: '<b>Running late?</b> The door is unlocked and the armour is just decoration. Go straight to the diary. Don\'t skip the diary.' }
        ]
      },
      {
        title: 'Morwen\'s rooms', min: 8,
        hooks: [
          { hero: 'Seraphine Vale', text: 'The diary is the mill fire from the other side. Seraphine swore her oath because of that night. Ask the player whether it still feels like the right oath.' },
          { hero: 'Brother Odo', text: '"I set two places at supper again." Odo knows that Bram still sets a second place too. He has never asked who it is for.' },
          { hero: 'Pemberton Fizzlewick', text: 'On Morwen\'s shelf is the other half of the book Pemberton has at home. It names the thing the first keepers bound in the flame: the Pale Whisper. And it says what weakens it: the Keeper\'s Hymn, sung beside the lantern.' }
        ],
        text: 'Describe a cosy, lonely home: two plates on the table (one used), herbs, books, a child\'s drawing of a girl and an old man by a lantern, and her old apprentice badge on a nail. The diary lies open. Read out <i>Morwen\'s diary</i>. This is the most important clue in the game.',
        read: [{ title: 'Morwen\'s diary', text: 'The diary reads: "I set two places at supper again. Silly." ... "The Whisper says if I take the lantern, they\'ll finally need me." ... "The Whisper wants the flame to die completely. But Bram tended it for forty years. I\'m not sure anymore."' }],
        actions: [{ do: 'floor', n: 2 }, { do: 'handout', id: 'diary' }, { do: 'item', id: 'drawing', label: 'Show: A child\'s drawing' }, { do: 'item', id: 'badge', label: 'Show: An apprentice badge' }],
        app: ['Show the drawing and the badge when the heroes pick them up. If someone takes the badge to the top room, holding it out to Morwen gives one attempt in the talk Advantage: the talk\'s card reminds you once it is shown.']
      },
      {
        title: 'Cinder the raven', min: 4,
        says: [{ who: 'Cinder', lines: ['Krrk. Who goes? Who goes?', 'Two cups. One drinker. Krrk.', 'Shadow lies. Shadow LIES.'] }],
        hooks: [
          { hero: 'Moss', text: 'Moss can simply talk to Cinder: no roll. The raven says, "Morwen cries at night. The shadow lies."' },
          { hero: 'Lark Merriweather', text: 'If Lark whistles the tune of the Keeper\'s Hymn, Cinder whistles it back. Morwen hums it when she thinks nobody is listening. Cinder is won over at once.' }
        ],
        text: 'The raven blocks the stairs. Food (cheese!) or kindness wins it over, and it sits on a hero\'s shoulder.',
        rolls: [{ moment: 'Win over Cinder', roll: 'Wisdom (Animal Handling), or offer food', dc: '12', what: 'Food works automatically. A friendly raven helps in Act IV.', ask: 'Win over Cinder' }],
        actions: [{ do: 'floor', n: 3 }, { do: 'face', id: 'cinder' }, { do: 'bond', id: 'cinder', label: 'Cinder is won over' }],
        app: ['A success on <b>Ask for it</b> wins Cinder over by itself; for food or kindness with no roll, tap <b>Cinder is won over</b>. The raven counts in the talk with Morwen and helps once in the last fight.']
      },
      {
        title: 'The door at the top', min: 1,
        text: 'Show the top floor on the TV, read <i>The top room</i>, and stop for a dramatic pause before Act IV.',
        actions: [{ do: 'floor', n: 4 }],
        read: [{ title: 'The top room', text: 'The Hearthlantern stands in the middle of a round room, its flame shrunk to a candle. A thin woman in a black feather cloak kneels before it, whispering. Her shadow on the wall is far too large, and it is smiling.' }]
      }
    ],
    next: { text: 'Leads to Act IV: the heroes step into the top room.', tab: 4, label: 'On to Act IV' }
  },
  {
    act: 4, tab: 'Act IV', title: 'Act IV: The Pale Whisper', minutes: 55,
    goal: 'the party has tried to talk Morwen round, fought the Pale Whisper, and (hopefully) relit the lantern with the Keeper\'s Hymn.',
    steps: [
      {
        title: 'Talk to Morwen', min: 15,
        hooks: [
          { hero: 'Maren Holt', text: 'If Maren lays her sword on the floor before anyone speaks, Morwen\'s shoulders drop. The first player to try has Advantage.' },
          { hero: 'Grug Ashfoot', text: 'Grug works at the mill. It was rebuilt years ago, and the old millers still say the girl meant no harm. If Grug tells her so, his attempt has Advantage.' },
          { hero: 'Brother Odo', text: 'If Odo admits that he stood in the square that night and said nothing, and asks her to forgive him, his attempt has Advantage.' },
          { hero: 'Seraphine Vale', text: 'If Seraphine says what she saw at the fire, a girl trying to put it out, her attempt has Advantage.' },
          { hero: 'Wren Blackthorn', text: 'Wren knows what it is to listen to a voice in the dark. "A patron who asks you to put out a light is no friend." Wren\'s attempt has Advantage.' },
          { hero: 'Tess Quickfingers', text: 'If Tess empties her pockets onto the floor, festival prizes and all, and says that Thornwick knows exactly what she is and lets her stay anyway, her attempt has Advantage.' }
        ],
        text: 'She is scared, not attacking (read <i>Morwen speaks</i>). The heroes need <b>3 successes before 3 failures</b>. Each player gets one attempt with whatever skill fits what they say (DC 13). <b>Ask the quiet players first.</b> These count as automatic successes, once each: Bram\'s message ("the door\'s still open"), quoting her diary, or Cinder landing on her shoulder. A party with all three wins without rolling. Holding out her old apprentice badge gives advantage. After each failure the shadow whispers: "They\'re lying. They\'ll leave you, just like before." Hard stop at 15 minutes: if successes outnumber failures, she turns.',
        actions: [{ do: 'act', act: 4 }, { do: 'face', id: 'morwen' }, { do: 'talk' }],
        read: [{ title: 'Morwen speaks', text: '"Did they send you to drag me back in chains?"' }],
        rolls: [{ moment: 'Convince Morwen', roll: 'Persuasion, Insight or any fitting skill', dc: '13', what: '3 successes before 3 failures', ask: 'Convince Morwen' }],
        app: ['The talk\'s card in Live shows what they earned on the way: tap each one as the heroes use it. With all three, one tap on <b>All three earned: Morwen is convinced</b> settles it with no roll, and the TV shows it.']
      },
      {
        title: 'If they succeed', sub: true,
        text: 'Morwen shouts "No more!" and fights with the heroes on her own turn (read <i>If talking works</i>). The Whisper never attacks her. Two wolves leap in through the windows.',
        read: [{ title: 'If talking works', text: 'Morwen looks at you, and her face crumples. "No," she says. Then louder: "No more!" Behind her, the shadow on the wall tears itself free with a sound like wet paper. It is furious.' }],
        actions: [{ do: 'fight', name: 'The Pale Whisper (Morwen helped)' }],
        app: ['Morwen is on her own row as a fighter with 33 hit points. Her row has <b>Lantern\'s Mercy</b> (once a fight: the heroes she reaches regain 2d8 + 2 and anyone at 0 gets up; tick who she can see within 30 ft, which the battle map works out when it is showing) and <b>Morwen takes a blow</b> (once). One Undo takes the Mercy back.']
      },
      {
        title: 'If they fail, pick by the clock', sub: true,
        text: 'Read <i>If talking fails</i>. <b>Running late (quick):</b> one fight. Morwen (hostile card) and the Whisper fight <b>together</b>, with no wolves; the Whisper can\'t move more than 15 feet from her. <b>Doing fine (full):</b> fight Morwen first; at the end of round 2, or when she drops, the Whisper tears free with 2 wolves. In both versions any hero can use their action to try talking her round mid-fight (DC 13 Persuasion or Insight; unused automatic successes still count). Each success counts on the talk, and at 3 she turns into an ally. At 0 hit points she falls unconscious, never dead.',
        read: [{ title: 'If talking fails', text: '"Liars!" Morwen screams. "Twenty years, and now you come?" Her shadow swells up the wall behind her, and long grey fingers reach out of it.' }],
        actions: [{ do: 'fight', name: 'The Pale Whisper (Morwen fought, quick)' }, { do: 'fight', name: 'Morwen fights (full)' }],
        app: ['When the talk fails, the talk box offers <b>Quick: one fight</b> and <b>Full: two fights</b>. When the talk reaches 3 successes (see <i>Talk her round mid-fight</i>), or you tap <b>Talk her round</b> on her row, she turns into the ally: 33 hit points (less what she has taken) and AC 13, and every screen says so.']
      },
      {
        title: 'Talk her round mid-fight', sub: true,
        text: 'While she fights the heroes, any hero can use their action to try talking her round (DC 13 Persuasion or Insight). Each success counts on the talk, and unused automatic successes still count. When the talk reaches 3 successes she turns into an ally. At 0 hit points she falls unconscious, never dead.',
        rolls: [{ moment: 'Talk her round mid-fight (only if talking failed)', roll: 'Persuasion or Insight, takes an action', dc: '13', what: 'A success counts on the talk: at 3 she stops fighting and helps the heroes', ask: 'Talk her round mid-fight' }],
        app: ['While she is hostile every phone has <b>Talk her round</b> on its hero\'s turn. Your device checks it is their turn and their action, one try a turn, and that the roll is one their sheet could make. Each success or failure counts on the talk\'s card; at 3 successes her row turns into an ally, and the TV says so.']
      },
      {
        title: 'Fight the Pale Whisper', min: 20,
        hooks: [
          { hero: 'Maren Holt', text: 'Maren stands in front and protects everyone. If she puts herself between the Whisper and the lantern, its first Cold Touch each round has to be aimed at her.' },
          { hero: 'Sister Juniper', text: 'Juniper has kept the temple lamp alight through every storm for years. If she spends her action sheltering the Hearthlantern\'s flame with her hands, it loses no light this round: tap + beside the flame when the round ends.' },
          { hero: 'Moss', text: 'The wolves that leap out of the fog are the silver-eyed pack from the forest, still driven by the Mist. Moss can use an action to call one back to itself (Animal Handling, DC 13, with Advantage). On a success the silver leaves its eyes and it slinks away: remove it from the fight.' }
        ],
        text: 'The shadow tears free of the wall (read <i>The Whisper wakes</i>). <b>Until the Hymn is sung, it takes half damage from everything</b>, weapons and spells alike ("your sword passes through cold fog"). That is the clue that something else is needed. Expect 4 to 5 rounds.',
        read: [{ title: 'The Whisper wakes', text: 'The shadow peels off the wall: a tall shape of grey fog with a smooth, smiling face and long, cold fingers.' }],
        actions: [{ do: 'fight', name: 'The Whisper tears free (full)' }],
        rolls: [{ moment: 'Wave of Forgetting', roll: 'Wisdom saving throw', dc: '13', what: 'Fail: 3d6 psychic, and that hero has disadvantage on their next attack roll before the end of their next turn. Success: half damage only.', note: 'Use it from the Whisper\'s row in the fight: it sends the save to the heroes\' phones, and each takes the damage as they roll.' }],
        notes: [
          { html: '<b>Monsters:</b> the Pale Whisper (100 hit points for 6 players, 85 for 5). If Morwen was talked round: plus 2 wolves. If the talk failed: plus Morwen (hostile card) and no wolves (quick), or 2 wolves when it tears free (full).' },
          { warn: true, html: '<b>Running late?</b> Drop the wolves, and have Morwen (or the flame) prompt the Hymn in round 1. Never cut the talk with Morwen or the Hymn.' }
        ],
        app: ['<b>The flame.</b> The TV shows the Hearthlantern\'s flame: five lights, and one goes out each round. It is the players\' reminder that the Hymn exists. After round 2 with no Hymn, the flame box gives you the hint to voice. When the lights are out nothing worse happens: keep hinting.', '<b>Damage is weighed for you.</b> Until the Hymn every hit on the Whisper is halved (rounded down), and the rolls say it passes through cold fog. After the Hymn it takes full damage. Poison never hurts it. Wave of Forgetting recharges on a 5 or 6, rolled at the start of its turn; a hero who fails its save is told about the Disadvantage on their phone.'],
        details: { summary: 'The Pale Whisper and Morwen stat blocks', html: `<div class="sb">${WHISPER_BLOCK}</div><div class="sb">${MORWEN_FOE_BLOCK}</div><div class="sb">${MORWEN_ALLY_BLOCK}</div>` }
      },
      {
        title: 'The Keeper\'s Hymn',
        hooks: [
          { hero: 'Lark Merriweather', text: 'Lark knows every song in Thornwick, and this is the lullaby half the village hums without the words. Lark sings it with Advantage, with or without help.' },
          { hero: 'Ember', text: 'The flame is no bigger than a candle. If Ember feeds it a little fire while someone sings, the singer has Advantage.' },
          { hero: 'Pemberton Fizzlewick', text: 'Pemberton knows from the old books that the Hymn is what the Whisper fears. If nobody else remembers it, Pemberton does.' },
          { hero: 'Faelin Ashwood', text: 'When the lantern blazes, gold light pours from the top window. It is the light Faelin saw from the edge of the Mistwood, the one nobody believed in. Ask the player who Faelin will tell first.' }
        ],
        text: 'A hero next to the lantern uses their action to sing it. Others can sing along to give advantage, and they can try again every turn. On a success the flame blazes (read <i>The lantern blazes</i>), the Whisper stops taking half damage, takes 2d10 radiant at the start of each of its turns, and any wolves run. If nobody has sung by round 2, make the flame flicker when someone acts bravely, or have Morwen gasp, "The Hymn! Bram used to sing it!"',
        app: ['<b>Ask for it</b> asks who is singing (or everyone, if the whole table joins in). The first hero to pass lights the lantern: the read-aloud goes on the TV, the flame blazes, the Whisper takes full damage, the light burns it at the start of each of its turns (never the last hit point: a hero lands the final blow), and its row says it goes for the singer. If the table sings it out loud with no roll, tap <b>The Hymn is sung</b> on the Whisper\'s row. Sung before the Whisper tears free, it still counts the moment it joins.'],
        read: [{ title: 'The lantern blazes', text: 'The flame leaps up, bright as noon. Gold light floods the room and pours out of every window. The Mist screams.' }],
        rolls: [{ moment: 'Sing the Hymn', roll: 'Charisma (Performance) or Intelligence (Religion)', dc: '13', what: 'Allies singing along (Help action) give advantage', ask: 'Sing the Hymn' }]
      },
      {
        title: 'The Whisper unravels', sub: true,
        text: 'When the Hymn lands, read <i>The Whisper unravels</i>. Its Wave of Forgetting recharges at once and it turns on the singer. It stops hiding in the fog. No extra hit points: this is the big moment, not a longer fight.',
        read: [{ title: 'The Whisper unravels', text: 'The light hits the shadow and it tears at the seams, howling in a voice that sounds almost like Morwen\'s.' }],
        app: ['The app puts <b>The Whisper unravels</b> on the TV and the phones by itself, makes Wave of Forgetting ready again, and names the singer on the Whisper\'s row. Undo takes the card back too.']
      },
      {
        title: 'Friends to the rescue',
        text: 'Pip darts out of the fog once and drags a fallen hero clear: they\'re back up with 1 hit point. If Morwen is an ally she can throw herself in the way of a blow once, and once per fight she can cast <b>Lantern\'s Mercy</b> (every hero she can see within 30 ft regains 2d8+2 hit points; anyone at 0 gets up). Befriended Cinder dives at the Whisper once, giving it disadvantage on one attack. After the friends have helped, death saves work as usual. <b>Nobody dies tonight:</b> a hero who fails three death saves is out cold until the fight ends, never dead.',
        app: ['If Pip is their friend, the fight has <b>Pip drags a fallen hero clear</b>: one tap puts a hero at 0 hit points back on 1, and the TV says so. Without Pip it is still yours to narrate.']
      },
      {
        title: 'Too hard or too easy?',
        text: 'Too hard: remove the wolves, let the Hymn work automatically on the next try, or halve the Whisper\'s remaining hit points when the Hymn lands. Too easy: add a third wolf. If the fight passes five rounds or the clock passes 2:50, the next solid hit destroys it.'
      }
    ],
    next: { text: 'Leads to the ending: which one depends on Morwen.', tab: 5, label: 'On to the ending' }
  },
  {
    act: 5, tab: 'Ending', title: 'Ending', minutes: 5,
    goal: '<b>Pick the ending that matches what happened,</b> read it, then let each player describe one last moment for their hero.',
    steps: [
      { title: 'Pick the ending', text: 'Choose the one that matches what happened. It shows on the TV and every phone.', endings: true },
      { title: 'One last moment', text: 'Let each player describe one last moment for their hero.', notes: [{ html: '<b>Rewards:</b> 25 gold pieces each from the village, and a tiny Ember Shard keepsake that glows like a candle. Anyone who lost their festival game in Act I gets the prize now. The hero who sang the Hymn eats free at the Crooked Kettle for life.' }, { html: '<b>After the game:</b> ask everyone three quick questions. What was your favourite moment? Was there a part that dragged? Do you want to play again?' }], actions: [{ do: 'act', act: 5 }] }
    ]
  }
];

/**
 * The talk: 3 successes before 3 failures; what Morwen says as it goes, and what the shadow on the wall says between
 * attempts. Her last line on each side answers the count that settles it. "Bram said that?" is said only when Bram's
 * message is counted (see views/talk-lines.ts).
 */
export const talk = {
  who: 'Morwen Vell', need: 3,
  success: [
    'You… you came all this way to talk? Nobody from Thornwick has said a word to me in twenty years.',
    'No more. NO MORE! You lied to me, shadow. You never wanted them to need me. You only wanted the dark.'
  ],
  failure: [
    'That\'s what they said the night they drove me out. Kind words first. Then the stones.',
    'Stop it. Stop pretending you care what happens to me.',
    'You\'re just like the rest of them! If Thornwick wants its light, let Thornwick come and beg!'
  ],
  giftLines: { bram: 'Bram said that? He… he kept my place?' },
  aside: { who: 'The shadow on the wall', lines: [
    'They\'re lying. They\'ll leave you, just like before.',
    'Twenty winters alone. Where were they then?',
    'Let the little flame sleep, and they will need you at last.'
  ] },
  /** Mid-fight, from the phones: who can be talked round, with what roll, and what every screen says when she turns. */
  round: { monster: 'morwenFoe', label: 'Talk her round', key: 'best:Persuasion,Insight', dc: 13,
    beat: { title: 'Morwen turns!', text: '"No more!" Morwen spins round to face the shadow. She fights beside the heroes now.' } }
};

/** What the party may have earned on the way that counts as a success in the talk, once each. */
export const gifts = [
  { id: 'bram', label: 'They give Bram\'s message: "the door\'s still open"', needs: 'item:message', lacking: 'Bram\'s message was never shown.' },
  { id: 'diary', label: 'They quote her diary', needs: 'handout:diary', lacking: 'They never found her diary.' },
  { id: 'cinder', label: 'Cinder lands on her shoulder', needs: 'bond:cinder', lacking: 'Cinder was never won over.' }
];
/** Found on the way and worth Advantage on one attempt, not a success (DM-3.2, DM-4.2). */
export const edges = [
  { id: 'badge', label: 'They have her old apprentice badge: holding it out gives one attempt Advantage.', needs: 'item:badge' }
];
/** Friends made earlier who come to the rescue once in the last fight, whichever way it is fought. */
const WHISPER_FIGHTS = ['The Pale Whisper (Morwen helped)', 'The Pale Whisper (Morwen fought, quick)', 'The Whisper tears free (full)'];
export const boons = [
  { id: 'cinder', bond: 'cinder', who: 'Cinder', label: 'Cinder dives at its eyes', title: 'Cinder dives at the Whisper!', text: 'The raven rakes at its smiling face. Its next attack goes wide.', effect: 'hinder' as const, hint: 'Once: its next attack is rolled with Disadvantage.', lacking: 'Cinder was never won over, so the raven stays on its perch.' },
  { id: 'pip', bond: 'pip', who: 'Pip', label: 'Pip drags a fallen hero clear', title: 'Pip to the rescue!', text: 'A red blur out of the fog: the fox hauls a fallen hero back into the light.', effect: 'revive' as const, hint: 'Once: a hero at 0 hit points is back on 1.', lacking: 'Pip was never made a friend, so nobody comes out of the fog.' }
].flatMap(b => WHISPER_FIGHTS.map(fight => ({ ...b, fight })));
