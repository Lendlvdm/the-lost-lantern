/**
 * What the first-visit tour points out on each screen: three cards at most, each of which makes sense on its own.
 * Everything else is explained where it happens, by a one-line hint the first time it comes up (components/hint.ts).
 */
import type { Step } from '../components/tour';

/** Each screen's tour version. Raise it when a card is added (and mark the card `since`), so returning visitors see what's new. */
export const VERSION = { home: 2, dm: 5, player: 4, solo: 2, tv: 3 };

export const HOME: Step[] = [
  { title: 'Welcome to Tales of Thornwick', text: 'Short D&D adventures for your table. The Dungeon Master runs the story from a laptop or tablet, each player keeps their hero on their phone, and a TV shows the map to everyone.' },
  { el: '.hcamp .btn.pri', title: 'Dungeon Master? Start here', text: 'Run it as the DM opens a table and walks you through getting the TV and the players connected.' },
  { el: '.joinf', title: 'Players and the TV join here', text: 'Enter your name and the DM\'s room code, then tap Join as a player. On the TV, tap This is the TV instead. Scanning the QR code on the TV works too.' }
];

export const DM: Step[] = [
  { title: 'You\'re the Dungeon Master', text: 'This screen is the table. It keeps the game and sends the story to the TV and the players\' phones, so keep it open while you play.' },
  { el: '#cSetup, .ckbar .room', title: 'Get the table ready', text: 'This list ticks itself off as the TV connects, players join and heroes are chosen. Then tap Begin. Players and the TV join with your room code or the QR codes.', since: 5 },
  { el: '.ckbar .btns', title: 'Search, Undo and the rest', text: 'Work down the guide: its buttons ask for rolls and start fights, and everything that happens shows beside it under Live. Search does anything by name: type a face to show it, a roll to ask for it or a fight to start it. Undo puts back a mis-tap. The three dots have the player handbook, the DM manual and this tour.' }
];

export const PLAYER: Step[] = [
  { title: 'Welcome to the table', text: 'This phone holds your hero: hit points, dice, and whatever the DM shows you.' },
  { el: '.heroGrid .ht', title: 'Choose your hero', text: 'Tap a hero to read about them, then tap Play this hero. Nobody else can take one that\'s yours.', optional: true },
  { el: '.ptabs', title: 'Four places', text: 'Me is your hero: hit points, the rolls you\'re best at, and your attacks. Table is the party and everyone\'s rolls. Story is the map and what you\'ve found. Book is your full sheet and the rules.' }
];

export const SOLO: Step[] = [
  { title: 'The player\'s handbook', text: 'Everything for players, on this device only: twelve heroes, the class handbook with character sheets you can edit, the map and dice. To play at a table, join with the DM\'s room code from the start screen.' },
  { el: '.nav ul', title: 'Find your way', text: 'Jump to the heroes, the class handbook, the map or the dice from here.' },
  { el: '.ntab', title: 'Your notepad', text: 'Jot down anything you want to remember. Notes stay on this device.' }
];

export const TV: Step[] = [
  { title: 'This is the TV', text: 'Everyone can see this screen: the map, the story the DM reads out, the rolls and the party. It never shows the DM\'s secrets.' },
  { el: '.lj, .tvjoin', title: 'Players join here', text: 'Players scan this QR code with their phone camera, or open the app and type the room code.', optional: true },
  { el: '.tvfs', title: 'Fill the screen', text: 'Tap this to go full screen. It also keeps the TV from going to sleep.' }
];
