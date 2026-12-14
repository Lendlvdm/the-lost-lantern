// Where the heroes spend money in The Lost Lantern, with the prices: Widow Tamsin's festival stall (end of Act I) and
// Hobb Reedly's rooms at the Fen-Edge Kitchen (end of Act II). DM-only, like the rest of dm-*: the DM sells from these
// (views/sell.ts), the guide prints them, and the stall's price list reaches the phones as an item once the DM shows it
// (dm-content.ts builds it from this list, so there is one set of prices).
import type { Shop } from '../types';

export const shops: Shop[] = [
  {
    id: 'stall', who: 'Widow Tamsin', name: 'Widow Tamsin\'s stall', button: 'Sell from Tamsin\'s stall',
    purse: { coins: { gp: 15 }, label: 'The festival purse' },
    items: [
      { id: 'potion', name: 'Potion of healing', price: { gp: 15 }, text: 'Heals 2d4 + 2. Takes an action. One each.', dm: 'Heal 2d4 + 2 hit points. Takes an action. Festival price; one per hero.', potion: true, each: 1 },
      { id: 'rope', name: 'Rope (50 ft)', price: { gp: 1 }, text: 'A long rope.', dm: 'The first climber at the tower can drop it: everyone else climbs with advantage (Act III)' },
      { id: 'cheese', name: 'Wheel of cheese and a sausage', price: { sp: 5 }, text: 'Food. Animals like it.', dm: 'Pip guides anyone who shares food; wolves can be distracted with it (Act II)' },
      { id: 'seeds', name: 'Bag of seeds and dried berries', price: { sp: 2 }, text: 'Birds love them.', dm: 'Wins over Cinder the raven with no roll (Act III)' },
      { id: 'healer', name: 'Healer\'s kit', price: { gp: 5 }, text: 'Steady a fallen friend without a roll (10 uses).', dm: 'Stabilise a hero at 0 hit points with no roll (10 uses)' },
      { id: 'caltrops', name: 'Caltrops (bag of 20)', price: { gp: 1 }, text: 'Spiky things to scatter on the ground.', dm: 'Scatter over a 5-ft square as an action. Anything entering it makes a DC 15 Dexterity save or stops and takes 1 piercing damage' },
      { id: 'torch', name: 'Torch', price: { cp: 1 }, text: 'Light, or a hot club.', dm: 'Light, or 1 fire damage as a club' },
      { id: 'charm', name: 'Lucky lantern charm', price: { gp: 1 }, text: 'Once, roll a d20 again.', dm: 'Once during the game, reroll a d20' }
    ]
  },
  {
    id: 'inn', who: 'Hobb Reedly', name: 'The Fen-Edge Kitchen', button: 'Pay Hobb for a room',
    items: [{ id: 'room', name: 'A room for the night', price: { sp: 5 }, text: 'Two or three heroes to a room.', dm: 'Two or three heroes to a room. If they\'re broke, Bram\'s name works too.' }]
  }
];
