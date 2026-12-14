# The Lost Lantern

A table companion for **The Lost Lantern**, a Dungeons & Dragons one-shot for 5 or 6 new heroes at level 3 (about 3 hours). It's built as an installable web app (PWA) and follows the original handbook page closely: same text, art, map, heroes, class handbook, editable character sheets and dice.

The Lost Lantern is the first tale set in **Thornwick and the Mistwood**. More short campaigns can be added in the same world. Each one stands on its own (see [docs/new-campaign.md](docs/new-campaign.md)).

## Three kinds of screen

| Screen | Who | What it shows |
| --- | --- | --- |
| **DM** (`#/dm/lost-lantern`) | The Dungeon Master, on a laptop or tablet | The DM guide, with all its secrets, as a run sheet on one side; on the other, one live column that arranges itself for the moment: a roll being asked and its result, the fight, the talk with Morwen, the party, and every roll as it lands. The guide's buttons move the act, show read-aloud text and pictures on the TV, ask players for rolls and start fights. Hits, saves and healing are worked out and applied as they are rolled, and the DM can take any of them back. Tools has custom rolls, TV controls, secret dice, notes, and save, load or restart. |
| **TV** (`#/tv/<code>`) | Everyone, on the big screen | The map as the story moves, the narration, the spotlight, every roll and what came of it (a natural 20 or 1, a fight beginning and a group check each get their own moment), the party's health, the fight (monsters show *Unhurt / Hurt / Bloodied / Barely standing / Down*, never numbers) and a QR code to join. |
| **Player** (`#/join/<code>`) | Each player, on their phone | Their own hero: the full editable sheet, the class handbook, dice, and the "Roll for" helper that adds the right bonus. Roll requests from the DM pop up as a card, every roll shows what came of it, and in a fight they attack, heal and end their own turn. Only what the DM has revealed is shown. |

New here? The **[user manual](docs/user-manual.md)** walks through setting up a game and what each screen does. It's also inside the app at `#/help`, where players open it from **? Help**, so it holds no spoilers. The DM's part, on running the game, the guide and fights, is the **[DM manual](docs/dm-manual.md)**; in the app it opens only from the DM screen (`#/help/dm`). The first time each screen opens, a short tour points out its main controls; **? Help** shows it again.

There's also a **solo handbook** (`#/solo/lost-lantern`): the player handbook on its own, with no table to join.

### Running a session

1. The DM opens the app and taps **Run it as the DM**. A room code appears (for example `KQ7-M3P`).
2. On the TV, open the app and enter the code with **This is the TV**, or scan the TV QR code from **Invite**. Tap the fullscreen button. It also keeps the screen awake.
3. Players scan the QR code on the TV (or type the code), enter their name and choose a hero.
4. The DM keeps the game. Everything is saved on the DM's device, so if any screen reloads or drops out it catches up on its own. Players who reload get their hero back.

Each device keeps its own data in the browser (localStorage). Nothing is stored on a server.

## How the devices talk

The DM's device is the host and holds the game. Phones and the TV connect straight to it over **WebRTC** using [PeerJS](https://peerjs.com). The PeerJS broker only introduces devices to each other; game data goes device to device. Windows in the same browser use BroadcastChannel instead.

- By default the free public PeerJS broker (`0.peerjs.com`) is used. It's fine for home games, but it has no uptime guarantee.
- Devices on the same Wi-Fi almost always connect. Devices on different networks (for example a phone on mobile data) can need a **TURN** relay. PeerJS's default settings include its free public TURN servers. For something you control, set your own in `VITE_ICE_SERVERS`.
- The DM's screen must stay open during play. If the DM's device sleeps, the others wait and reconnect when it's back.

### Settings (build-time environment variables)

| Variable | Example | Use |
| --- | --- | --- |
| `VITE_PEER_SERVER` | `https://peer.example.com:443/ll` | Your own PeerJS broker instead of the public one. |
| `VITE_ICE_SERVERS` | `[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:turn.example.com:3478","username":"u","credential":"p"}]` | STUN/TURN servers as JSON. |

You can also point one device at a broker by opening the app once with `?peer=http://host:port/path` before the `#`. The device remembers it.

To run your own broker: `npm run peer` (port 9000, path `/ll`), or deploy the [`peer`](https://www.npmjs.com/package/peer) package anywhere Node runs.

## Spoilers stay with the DM

DM-only content (the secret, the guide panels, monster stat blocks, fight and roll presets) is in `src/campaigns/lost-lantern/dm.ts` and `dm-tools.ts`, which only the DM screen loads. Phones and the TV get a filtered copy of the game: no monster HP, no hidden monsters, no secret rolls and no hidden DCs. Endings and handout texts are in the shared bundle, but they only appear on a screen once the DM reveals them. A unit test checks that the guide's secret isn't in the player bundle.

## Development

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

Before running the end-to-end tests, install Chromium once per machine. Repeat this step when the pinned Playwright version changes.

```bash
npx playwright install chromium
```

```bash
npm run test:e2e
```

- `npm run build` type-checks and builds to `dist/`. `npm run preview` serves that build.
- `npm run test:e2e` doesn't build. Run `npm run build` first. It starts a local broker and the preview server, then plays a whole session in Chromium with a DM, two players and a TV: joining, claiming heroes, roll requests and group checks, fights that settle themselves (and the same checked by hand), moving through the acts, the spotlight, handouts, the ending, and reloads on both sides. Screenshots go to `tests/e2e/shots/`.
- `npm run icons` redraws the app icons in `public/icons/`.

The code is small and has no framework:

```
src/
  main.ts            router (hash routes)
  campaigns/         one folder per campaign, plus the registry
  world/             D&D rules data shared by every campaign (classes, sheets, skills)
  components/        map and class handbook / character sheet
  views/             book (the handbook page), dm, player, tv, home
  sync/              game state reducers, host, client, transport
  lib/               dice, storage, QR, wake lock, DOM helpers
  styles/            artifact.css (the original page's styles) and app.css
```

## Hosting

It's a static site. Any static host works.

**Vercel:** In the Vercel dashboard, choose *Add New → Project*, import this GitHub repo, and keep the detected settings (framework *Vite*, build `npm run build`, output `dist`). `vercel.json` sets the cache headers so app updates reach players. Add the environment variables above under *Settings → Environment Variables* if you need them.

**Cloudflare Pages:** Connect the repo with build command `npm run build` and output directory `dist`. `public/_headers` sets the same cache headers.

After an update, open devices show a "new version" toast. Tap it to reload.

## Credits

The story, art, rules data and handbook text are from *The Lost Lantern* handbook page (a copy is in `ref/`).
