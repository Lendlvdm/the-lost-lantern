/** What the first-visit tour points out on each screen. Every card makes sense on its own. */
import type { Step } from '../components/tour';

const HELP: Step = { el: '.helpbtn', title: 'Help is always here', text: 'Tap Help for the user manual, or to see this tour again.' };

/** Each screen's tour version. Raise it when cards are added (and mark them `since`), so returning visitors see what's new. */
export const VERSION = { home: 1, dm: 4, player: 2, solo: 1, tv: 2 };

export const HOME: Step[] = [
  { title: 'Welcome to Tales of Thornwick', text: 'Short D&D adventures for your table. The Dungeon Master runs the story from a laptop, each player keeps their hero on their phone, and a TV shows the map to everyone.' },
  { el: '.hcamp .btn.pri', title: 'Dungeon Master? Start here', text: 'Run it as the DM opens a table. You get a room code, plus QR codes for the players and the TV.' },
  { el: '.joinf', title: 'Players and the TV join here', text: 'Enter your name and the DM\'s room code, then tap Join as a player. On the TV, tap This is the TV instead. Scanning the QR code on the TV works too.' },
  { el: '.hcamp .btn:not(.pri)', title: 'Just looking?', text: 'Read the handbook opens the heroes, class handbook, map and dice on this device, without a table.', optional: true },
  HELP
];

export const DM: Step[] = [
  { title: 'You\'re the Dungeon Master', text: 'This screen is the table. It keeps the game and sends the story to the TV and the players\' phones, so keep it open while you play.' },
  { el: '.ckbar .room', title: 'Your room code', text: 'Players and the TV join with this code. Invite shows a QR code for the phones and another for the TV. A green dot means the table is open.' },
  { el: '.ckbar .mini-acts, .ckbar .actsel', title: 'Move the party', text: 'Pick an act to move the lantern along the map and lift the mist on every screen. The guide turns to the same act.' },
  { el: '#dm .guide .tabs', title: 'The guide', text: 'Each act is a run sheet: work down the steps in order. Every step has what to do, its read-aloud text (Show on TV), its buttons and its rolls. Tick a step when it\'s done and the next one is marked You are here.', since: 3 },
  { el: '.cktabs', title: 'Table, Fight and TV', text: 'The live table sits beside the guide. Table has the party\'s hit points and roll requests. Fight has the turn order and the damage waiting for you to apply. TV has the spotlight and what players can see. On a phone or tablet these are tabs at the bottom.', since: 4 },
  { el: '#p1 [data-setup], #p2 [data-setup]', title: 'Fights start from the step', text: 'Start the fight adds the monsters and the heroes, opens the stat block and asks every phone for initiative. The fight begins by itself once everyone has rolled.', since: 4, optional: true },
  { el: '.cktv', title: 'On the TV', text: 'Always shows what the table is looking at, so you don\'t have to look up. Clear the TV takes it back to the map.', since: 4 },
  { el: '.cksearch', title: 'Search and do', text: 'Type a few letters to do anything: "pip" shows Pip, "stealth" asks for the roll, "wolves" starts the fight. On a keyboard press / to open it, N for the next turn and Space to tick the step.', since: 4 },
  { el: '.ckundo', title: 'Undo', text: 'Tapped the wrong thing? Undo puts back your last change: a turn, hit points, an act move, the end of a fight. It lights up whenever there is something to undo.', since: 4 },
  { el: '.ckmore', title: 'Everything else', text: 'Invite, the player handbook, the user manual and this tour are under the three dots. Your game is saved on this device as you play.' }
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
