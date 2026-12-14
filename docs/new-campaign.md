# Adding a new campaign

Every campaign is set in the world of Thornwick and lives in its own folder under `src/campaigns/`. A campaign brings its own story, art, map, DM guide and saved game, so it can be played on its own. The shared parts are the D&D rules data in `src/world/` (classes, character sheets, skills) and the screens in `src/views/`.

## 1. Copy the folder

```bash
cp -r src/campaigns/lost-lantern src/campaigns/the-next-tale
```

Keep the split between the files: it keeps spoilers away from players.

| File | Who loads it | What goes in it |
| --- | --- | --- |
| `index.ts` | Everyone | Content players may see from the start: acts, heroes and rewards. |
| `art.ts` | Everyone | The scene, map, tower and item SVGs. |
| `dm-content.ts` | DM, and the solo handbook | Everything the DM reveals as the story goes: the faces (people the heroes meet), the tower floors, the map's place names, items, handouts and endings, and the rules for what shows by default. |
| `dm.ts` | DM only | The secret (HTML), and exports the run sheet from `guide.ts` and the content from `dm-content.ts`. |
| `guide.ts` | DM only | The DM's guide: each act as a run sheet of steps. |
| `dm-tools.ts` | DM only | Monster stat blocks, fight presets and roll presets for the DM's screen. |

Anything that would spoil the story belongs in `dm.ts`, `guide.ts` or `dm-tools.ts`. Those files are loaded through `dmGuide: () => import('./dm')`, so they're a separate chunk that only the DM screen downloads.

Phones and the TV never load `dm-content.ts` either. The DM's device sends each face, floor, place name, item, handout or ending in the game state once it is revealed, and the screens show *Not discovered yet* for the rest. Only the solo handbook (no DM) loads the file, through `secrets: () => import('./dm-content')`. Its chunk name starts with `dm-`, which keeps it out of the app's offline download on phones, so keep the file name.

The same goes for the manuals. Players read `docs/user-manual.md` under **? Help**, so keep the new tale's secrets out of it (a unit test, `tests/unit/manual.test.ts`, lists The Lost Lantern's spoiler words; add the new tale's). Anything about running it, such as a monster's weakness or a friend who helps in the last fight, goes in `docs/dm-manual.md`, which only the DM screen opens.

## 2. Fill in `index.ts`

Export one `Campaign` object (the type is in `src/campaigns/types.ts`):

- `id`: the folder name. It's used in links (`#/dm/the-next-tale`) and in saved data keys, so don't change it after people have played.
- `title`, `world`, `tagline`, `blurb`, `players`, `length`, `level`.
- `acts`: index 0 is `null`, then one entry per act. The last one is the epilogue (like *Dawn*). `p` is how far along the road the party token sits on the map (0 to 1).
- `decorateScene` and `decorateMap`: fill in the parts of the SVGs that are drawn from code (trees, stars, mist). Use a fixed seed so the art looks the same on every screen. The mist patches carry `data-c`, the act in which that patch clears.
- `heroes`: the names of the pre-made heroes players can pick. They must exist in `src/world/rules.js` (`HEROES`). The DM's device rejects any other hero.
- `rewards`.

## 2a. Fill in `dm-content.ts`

Export one `Secrets` object:

- `faces`, `floors`, `items`, `handouts`, `endings`.
- `labels`: the map's place names, each with an `id`, where it sits (`x`, `y` in percent of the map) and `a`, the act in which it appears. They are here, not in `index.ts`, because a place the party hasn't reached can give the story away.
- `defaultReveal(key, act)`: what players see before the DM reveals it by hand. Keys look like `face:bram`, `item:shard`, `handout:diary`, `floor:2` (by the floor's `n`) and `label:fen`. The DM can override any of these from the console. The cut-away tower picture shows every floor, so it only travels once every floor is revealed; the tower on the map (`map.tower`) comes with the first.

## 3. Fill in `dm.ts`, `guide.ts` and `dm-tools.ts`

- `secretHtml`: the secret behind the story, as HTML.
- `acts` (in `guide.ts`): one entry per act, plus one for the ending, each with a title, minutes, a goal and its **steps** in the order the DM runs them. A step has a `title`, optional `min`, and `text` (HTML) saying what to do, plus anything it uses:
  - `read`: read-aloud boxes, each with a short `title`. Name it in the step's text as `<i>Title</i>`; a unit test checks that every read-aloud is named in its step. The DM screen adds **Show on TV**.
  - `actions`: buttons, such as `{ do: 'act', act: 2 }`, `{ do: 'face', id }`, `{ do: 'item', id }`, `{ do: 'handout', id }`, `{ do: 'tower' }`, `{ do: 'talk' }`, or `{ do: 'fight', name }`. A fight button sets up an encounter preset by name: monsters, heroes, and an initiative request.
  - `rolls`: rows of the act's roll table. `ask` names a roll preset, which gives the row an **Ask for it** button.
  - `notes` (with `warn: true` for *Running late?*), `details` for a folded stat block, `sub: true` for a branch such as *If they fail*, and `endings: true` for the step that picks the ending.
  - `next`: the button at the bottom that opens the next act.
  The DM screen numbers the steps, saves the DM's ticks, and marks the next step **You are here**.
- `monsters`: stat blocks keyed by a short id. `scale` changes HP by party size if you need it (`{ 5: 85, 6: 100 }`: any other party size gets the entry for the nearest size, the smaller on a tie). `looks: 'wolf'` borrows another monster's pictures until it has its own. `flaw: { label, ac }` is a weak spot the party can find: the DM gets a switch in the fight that sets its AC to `ac`, and back.
- `encounters`: fight presets per act. `make(players)` returns which monsters to add and how many. Give a preset `surrender: { at: 0.5, rounds: 3, title, text }` if its monsters give up once that share of them is down, or (with `rounds`) once that many rounds are over: the fight then ends by itself and the TV shows the title and text. Give it `clock: { name, max, low, flag, lowText, outText }` for a count-down everyone sees, dropping one a round until the story moment `flag` happens.
- On a monster: `weak`, `resist` and `immune` list kinds of damage (the app doubles, halves or drops them); `taunts` are lines it says, one a round; an attack with `recharge: 5` comes back on a 5 or 6; `react` says what a story moment does to it (lose its resistances, burn each turn, a read-aloud, a line). A roll preset with the same `flag` makes that moment happen on the first success.
- On a roll preset: `one: true` if one hero does it (Ask for it then asks who), `group: true` if the party passes together, `award: { name, gold? }` for something a success wins and keeps. A step's `pick` offers several presets to every player as a choice.
- In the guide: a step's `hooks` are moments for one hero (shown only when that hero is at the table), `app` is what the app does in that step, and `talk` holds what someone says to each success and failure of the talk.
- `rolls`: roll presets per act. The `key` says what the player rolls: `skill:Stealth`, `save:1` (ability index, 0 = STR), `ability:4`, `init`, `best:Athletics,Acrobatics`, or `none`.

## 4. Register it

In `src/campaigns/index.ts`, add a card to `CAMPAIGNS` and a loader to `LOADERS`:

```ts
{ id: 'the-next-tale', title: 'The Next Tale', world: 'Thornwick and beyond', blurb: '…', status: 'ready', order: 2, follows: 'lost-lantern' }
```

```ts
'the-next-tale': () => import('./the-next-tale').then(m => m.theNextTale)
```

`status: 'soon'` shows the card on the home screen without a play button. `order` and `follows` place the tale in the larger story. They don't make one campaign depend on another.

## 5. New classes or heroes

Classes and pre-made heroes are shared by every campaign. Add them in `src/world/rules.js` (or `classes-more.js`) with a full sheet, so the character sheet, handbook and "Roll for" helper work. `tests/unit/content.test.ts` checks that every hero has a matching class sheet.

## 6. Test it

Run `npm test` and `npm run build`. Open `#/dm/the-next-tale` in one window and the join link in another to play it through. The end-to-end test (`tests/e2e/run.mjs`) runs The Lost Lantern. Copy it if you want the same coverage for the new tale.
