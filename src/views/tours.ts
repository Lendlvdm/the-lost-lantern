/** What the first-visit tour points out on each screen. Every card makes sense on its own. */
import type { Step } from '../components/tour';

const HELP: Step = { el: '.helpbtn', title: 'Help is always here', text: 'Tap Help for the user manual, or to see this tour again.' };

/** Each screen's tour version. Raise it when cards are added (and mark them `since`), so returning visitors see what's new. */
export const VERSION = { home: 1, dm: 3, player: 2, solo: 1, tv: 2 };

export const HOME: Step[] = [
  { title: 'Welcome to Tales of Thornwick', text: 'Short D&D adventures for your table. The Dungeon Master runs the story from a laptop, each player keeps their hero on their phone, and a TV shows the map to everyone.' },
  { el: '.hcamp .btn.pri', title: 'Dungeon Master? Start here', text: 'Run it as the DM opens a table. You get a room code, plus QR codes for the players and the TV.' },
  { el: '.joinf', title: 'Players and the TV join here', text: 'Enter your name and the DM\'s room code, then tap Join as a player. On the TV, tap This is the TV instead. Scanning the QR code on the TV works too.' },
  { el: '.hcamp .btn:not(.pri)', title: 'Just looking?', text: 'Read the handbook opens the heroes, class handbook, map and dice on this device, without a table.', optional: true },
  HELP
];

export const DM: Step[] = [
  { title: 'You\'re the Dungeon Master', text: 'This screen is the table. It keeps the game and sends the story to the TV and the players\' phones, so keep it open while you play.' },
  { el: '.dmbar .room', title: 'Your room code', text: 'Players and the TV join with this code. A green dot means the table is open. The code stays the same if you reload.' },
  { el: '.dmbar .invite', title: 'Invite players and the TV', text: 'Shows a QR code and a link for the players\' phones, and another for the TV.' },
  { el: '.dmbar .mini-acts', title: 'Move the party', text: 'Tap an act to move the lantern along the map and lift the mist on every screen. The DM guide turns to the same act.' },
  { el: '#cTv', title: 'Show things on the TV', text: 'Send read-aloud text to the TV, put a face, item, handout or the tower in the spotlight, and choose what players can see.' },
  { el: '#cReq', title: 'Ask for a roll', text: 'Pick a roll for this act or set your own and its DC. Each player gets a card with their bonus already added. Results show here with pass or fail.' },
  { el: '#cFight', title: 'Run a fight', text: 'Pick a fight sized for your party, add the heroes, start it and step through the turns with Next turn. Players see the turn order on their phones, with monsters\' health as words, never numbers.' },
  { el: '#encInitRoll', title: 'Roll initiative', text: 'Asks every hero in the fight to roll initiative on their phone, with their bonus added. Each roll puts that hero in the right place in the order.', since: 2 },
  { el: '#encList', title: 'Attacks wait for you', text: 'Each monster\'s attacks appear under it: tap one, then the hero it attacks. Players attack and heal from their phones on their turn, one action and one bonus action. Every hit, failed save and heal waits at the top of this box until you tap Apply, and you can change the number first.', since: 2 },
  { el: '#encExtra', title: 'Give an extra action', text: 'For Action Surge, Flurry of Blows or a reaction out of turn: the hero whose turn it is can act once more.', since: 2 },
  { el: 'label:has(#encTv)', title: 'TV follows the turn', text: 'While it\'s ticked, the TV shows whoever\'s turn it is: a hero\'s portrait and hit points, or the monster\'s picture. Untick it to choose what the TV shows yourself.', since: 2 },
  { el: '#dm .guide .tabs', title: 'The DM\'s guide', text: 'Each act is a run sheet: work down the steps in order. Every step has what to do, its read-aloud text (Show on TV), its buttons and its rolls. Tick a step when it\'s done and the next one is marked You are here.', since: 3 },
  { el: '[data-guidenow]', title: 'Back to your place', text: 'Guide jumps to the step you\'re on in the current act, wherever you are on the page.', since: 3 },
  { el: '#cSess', title: 'Your game is saved', text: 'The game saves on this device as you play. Export a save to move it to another device, or restart the adventure.' },
  HELP
];

export const PLAYER: Step[] = [
  { title: 'Welcome to the table', text: 'This phone holds your hero: your character sheet, your dice, and whatever the DM shows you.' },
  { el: '#table .tstat', title: 'Connected to the DM', text: 'Shows whether you\'re connected and who\'s at the table. The party\'s hit points and everyone\'s rolls appear in this section too.' },
  { el: '#heroes .heroGrid .hc', title: 'Choose your hero', text: 'Tap Claim this hero on the one you want to play. Nobody else can take it while it\'s yours.' },
  { el: '#classes .ctabs', title: 'Your character sheet', text: 'Your hero\'s tab in the class handbook is marked with a star. Change hit points and spell slots there; the DM and the TV see your hit points.' },
  { el: '#dice .roller', title: 'Roll the dice', text: 'Choose what you\'re rolling for and the right bonus is added for you. Everyone sees the result on the TV.' },
  { title: 'When the DM asks for a roll', text: 'A card pops up at the bottom of your screen with your bonus worked out. Tap Roll and you\'re done. Only your first roll counts.' },
  { title: 'Fights', text: 'When a fight starts, a strip at the bottom shows the turn order. On your turn it turns gold and opens your attacks and healing, worked out from your sheet: one action and one bonus action a turn. Tap a monster to roll; the DM applies the damage.', since: 2 },
  { el: '.ntab', title: 'Your notepad', text: 'Jot down names, clues and loot. Your notes stay on this phone.' },
  HELP
];

export const SOLO: Step[] = [
  { title: 'The player\'s handbook', text: 'Everything for players, on this device only: heroes, the class handbook with editable character sheets, the map and dice. To play at a table, join with the DM\'s room code from the start screen.' },
  { el: '#heroes .heroGrid .hc', title: 'Twelve heroes', text: 'Ready-to-play level 3 heroes, one for each class. Claim one to mark it as yours.' },
  { el: '#classes .ctabs', title: 'Class handbook', text: 'Backstory, a full character sheet and every level from 1 to 20 for each class. Changes are saved on this device.' },
  { el: '#map .legend .acts', title: 'The road north', text: 'Tap an act to move along the map and lift the mist.' },
  { el: '#dice .roller', title: 'Roll the dice', text: 'Choose what you\'re rolling for and the right bonus is added for you.' },
  { el: '.ntab', title: 'Your notepad', text: 'Jot down anything you want to remember. Notes stay on this device.' },
  HELP
];

export const TV: Step[] = [
  { title: 'This is the TV', text: 'Everyone can see this screen: the map, the story the DM reads out, the rolls and the party. It never shows the DM\'s secrets.' },
  { el: '.tvjoin', title: 'Players join here', text: 'Players scan this QR code with their phone camera, or open the app and type the room code.', optional: true },
  { title: 'Fights', text: 'In a fight, the turn order appears on the right, and the big screen shows whoever\'s turn it is. Hits, misses, saves and healing pop up as they happen. Monsters\' health shows as words, never numbers.', since: 2 },
  { el: '.tvfs', title: 'Fill the screen', text: 'Tap this to go full screen. It also keeps the TV from going to sleep.' },
  { ...HELP, el: '.tvhelp' }
];
