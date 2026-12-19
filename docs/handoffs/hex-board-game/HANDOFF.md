# Build handoff: Hearthvale, a hex board game for a TV and phones

This is the build handoff for the Claude Code session that builds the game in **`Lendlvdm/Boardgame`**,
running in Herdr beside Codex. It comes from the session that built
**The Lost Lantern** (`lendlvdm/the-lost-lantern`), a TV-plus-phones table app, and it folds in the
Cloudflare notes from the **Settlr** session ([cloudflare-hosting.md](cloudflare-hosting.md)). Where the two
disagree, this file decides.

Read in this order: this file, [rules-v0.md](rules-v0.md), [cloudflare-hosting.md](cloudflare-hosting.md),
then [codex/README.md](codex/README.md) (how the art arrives).

---

## 1. What you're building

An original party board game about settling hex land, trading and building, played in one room:

| Screen | Route | Who | What it shows |
| --- | --- | --- | --- |
| **Home** | `/` | Anyone | "Host on this screen" (makes a room and opens the TV screen) and "Join a game" (type a code). |
| **TV** | `/tv/:code` | Everyone, on the big screen | The board, whose turn it is, the dice, the market, each player's public counts and Renown, trade offers, the log, and the room code with a QR code to join. Big moments: the roll, the Murk rising, a tile revealed, a title changing hands, the win. |
| **Phone** | `/play/:code` | Each player | Their own hand, Almanac cards and Charter Seals, and the actions: roll, build (tap a highlighted spot on a small board), trade, market, play a card, end turn. Discard and trade prompts when it isn't their turn. |
| **Help** | `/help` | Anyone | The user manual and the rules, with no setup needed. |

The server (a Cloudflare Durable Object per room) holds the whole game, rolls the dice, checks every move and
sends each screen only what it may see. No device has to stay awake for the game to survive.

The working title is *Hearthvale*: families from the Old Town spread out across a green river valley to claim
land, and the outer valley lies uncharted under morning fog until someone builds towards it. The look is a
classic illustrated tabletop game: painted terrain hexes in natural colours, wooden pieces, warm daylight
(see [codex/brief.md](codex/brief.md) §2). It shares nothing with The Lost Lantern's setting or art. Keep the
name in one constant (`GAME_NAME` in `src/shared/brand.ts`) and the manifest, so a rename is quick.

## 2. Ground rules

1. **Original game, genre mechanics.** Hexes, dice-driven production, trading and building are a genre, and
   that's fine. Copying a particular game is not. Don't use another game's name, terms, card text, rulebook
   wording, board layout, art or look, and never describe this as a version of another game in the app, the
   README, commit messages or PRs.
2. **Use this game's words.** The glossary in [rules-v0.md](rules-v0.md) is binding for the UI, code
   identifiers, docs and art briefs. Add a test (§9) that fails if any of these turn up as whole words in
   the built app or `docs/`: `settler`, `settlers`, `catan`, `robber`, `knight`, `knights`, `development card`,
   `longest road`, `largest army`, `brick`, `lumber`, `wool`, `sheep`, `wheat`, `ore`, `desert`,
   `harbor`, `harbour`. (Exclude `docs/handoff/` from the scan, which quotes this list.)
3. **The rules are data.** Costs, counts, decks and targets live in `src/engine/rules.ts`, so playtests tune
   numbers without touching logic.
4. **Plain words.** Write UI text, docs and commit messages in short, plain sentences, as The Lost Lantern
   does. The TV is read from a sofa: few words, large type.

## 3. Decisions

### Made here (don't reopen them without the user)

| Topic | Decision | Why |
| --- | --- | --- |
| Who holds the game | One `GameRoom` Durable Object per room, authoritative | Hidden hands and server dice need a referee no player owns. The Lost Lantern's host-device model (the DM's laptop over WebRTC) works for a DM, but here nobody is the DM, and phones on mobile data need no TURN relay. |
| Hosting | Cloudflare Workers with static assets, free plan, Workers Builds from Git | As Settlr ([cloudflare-hosting.md](cloudflare-hosting.md) §1–§2, §8). |
| Front end | **Vanilla TypeScript + Vite**, no framework, SVG for the board | Same as The Lost Lantern, so its helpers drop in (§4). Two screens, small bundles, fast on old TV browsers. |
| Routes | Path routes (`/tv/:code`, `/play/:code`) with the SPA fallback | Shorter QR codes than hash routes. Cloudflare serves `index.html` for unknown paths. |
| Transport | One WebSocket per screen, hibernation API, JSON messages | §5.4. |
| PWA | `vite-plugin-pwa`, `registerType: 'prompt'`, a "new version" toast | As The Lost Lantern. The app installs, but a game needs the network. |
| Art | Packs made by Codex, checked and ingested by a script, served from `public/packs/<pack-id>/` | §8. Not `public/assets/`: Vite writes its own hashed files there. |
| Fallback art | Built-in vector art for every slot | The game is playable before any pack exists, and a missing slot never breaks a screen. |
| Sound | Made on the spot with Web Audio on the TV, as The Lost Lantern's `src/views/tvsound.ts` | No audio files, nothing for Codex to make. |
| Players | 3 to 6, one phone each | Rules v0. Two-player and pass-and-play are later. |

### Open, for the user (go ahead with the default; list them in your first report)

| Topic | Default |
| --- | --- |
| Name | *Hearthvale* (working title) |
| Setting and art style | A daylight river valley, painted in a classic tabletop style with wooden pieces ([codex/brief.md](codex/brief.md) §2). Codex's style test (pack 0) is where the user approves or changes it. |
| Repo | `Lendlvdm/Boardgame` (created) |
| Domain | The `workers.dev` address first, a custom domain later |
| Rules numbers | [rules-v0.md](rules-v0.md) as written |

## 4. What carries over

### From The Lost Lantern (`lendlvdm/the-lost-lantern`, `main`)

Attach it read-only with `add_repo` and read these. Copy and adapt freely; it's the user's own code (MIT).

| File | Take |
| --- | --- |
| `README.md`, `docs/user-manual.md` | The tone, and the layout of a manual that the app also shows at `/help`. |
| `vite.config.ts` | PWA setup: precache the app shell only, runtime `CacheFirst` for art, `registerType: 'prompt'`, `server.host: true`. |
| `src/lib/qr.ts` | Client-side QR codes (`uqr`), so no third-party image host. |
| `src/lib/wake.ts` | Screen Wake Lock for the TV and phones. |
| `src/lib/store.ts`, `src/lib/dom.ts`, `src/lib/install.ts` | localStorage wrapper, tiny DOM helpers, the install prompt. |
| `src/components/tour.ts`, `src/components/hint.ts` | First-run tour and hints. |
| `src/views/tvsound.ts` | Procedural TV sound, unlocked by a first tap. |
| `src/views/tv.ts`, `src/styles/tv.css` | How a TV screen is laid out and paced: big moments, the join QR, fullscreen. |
| `src/sync/client.ts` | Reconnect and catch-up behaviour on phones. |
| `scripts/asset-pack.py`, `docs/asset-pack/` | The art pipeline this game's is modelled on: a slot table, a manifest, a checker that treats packs as untrusted, an ingest step, contact sheets. Port it to Node (§8). |
| `scripts/check-build.mjs` | The pattern of a post-build check that fails on leaks. |
| `scripts/make-icons.mjs` | App icons rendered with Playwright. |
| `tests/e2e/run.mjs` | End-to-end: several browser contexts as separate devices, screenshots, axe-core checks. |
| `.github/ISSUE_TEMPLATE/`, `.gitattributes` | Issue forms and LF line endings (binary art marked binary). |

How The Lost Lantern is delivered, and what changes here:

| | The Lost Lantern | Hearthvale |
| --- | --- | --- |
| Host | Vercel (`vercel.json`), Cloudflare Pages possible (`public/_headers`) | Cloudflare Workers + static assets, Workers Builds |
| Game state | On the DM's device, sent over PeerJS (WebRTC) | In the room's Durable Object, sent over WebSockets |
| Hidden information | The DM's code is split into `dm-*` chunks; a build check keeps secrets off phones | Hands live only on the server; each socket gets its own view; a test checks views never leak |
| Offline | Plays offline once installed | Needs the network; the app shell is cached |
| Updates | "New version" toast | The same |
| Art | ChatGPT makes zips; `asset-pack.py` checks and ingests into `src/` | Codex makes packs in the repo; `pack.mjs` checks and ingests into `public/packs/` |
| Changes | Issues, a branch per change, the owner merges every PR | The same |

### From Settlr (`lendlvdm/settlr`, commit `28330f0`)

Attach it read-only too. [cloudflare-hosting.md](cloudflare-hosting.md) §11 lists the files. The ones that
matter most: `wrangler.jsonc` (with `previews`), `worker/index.ts` (DO with SQLite, hibernating sockets,
alarm, quota singleton), `worker/live.ts` (origin guard, token hashing, the "no await between read and
write" rule), `worker/live.test.ts` (DO logic tested with an in-memory store), `ui/screens/LiveView.tsx`
(client reconnect), `public/_headers`, `.github/workflows/ci.yml`.

## 5. Architecture

### 5.1 Repo layout

```
src/
  shared/        brand.ts, protocol.ts (messages, limits, validators), ids.ts (room code alphabet)
  engine/        pure rules, no DOM and no Cloudflare: rules.ts (data), hex.ts (grid), board.ts (generation),
                 state.ts (types), apply.ts (applyMove), views.ts (tvView, seatView), rng.ts
  client/
    main.ts      router
    views/       home.ts, tv.ts, play.ts, help.ts
    board/       svg.ts (board renderer shared by TV and phone), picker.ts (tap a legal spot)
    net/         socket.ts (connect, reconnect, ping, catch-up), api.ts
    art/         packs.ts (load a pack's manifest, resolve a slot), vector.ts (built-in fallback art)
    lib/         qr, wake, store, dom, install, sound, tour (from The Lost Lantern)
    styles/
worker/
  index.ts       router, GameRoom and CreateQuota classes (thin shells)
  room.ts        pure request and message handling over a RoomStore interface
  quota.ts       room-creation quota helpers
  tsconfig.json  separate TS project with @cloudflare/workers-types
public/
  _headers, icons/, packs/<pack-id>/..., packs/index.json
packs/
  slots.json     the art slot table (source of truth for the checker and the Codex brief)
scripts/         pack.mjs (check, ingest), check-build.mjs, make-icons.mjs, reference.mjs (§8.6)
tests/
  unit/          engine, views, room, protocol, packs, headers, words
  e2e/           run.mjs (wrangler dev + Playwright: a TV and three phones)
docs/
  rules.md, user-manual.md, asset-pack/ (Codex brief, prompts, reference renders, ingested pack notes),
  handoff/ (this folder, copied in)
```

The engine is imported by both the Worker and the client. The client uses it to highlight legal spots and
show costs, but the server's answer is the only one that counts.

### 5.2 `wrangler.jsonc`

Start from Settlr's ([cloudflare-hosting.md](cloudflare-hosting.md) §2): `name: "boardgame"`,
`main: "worker/index.ts"`, assets from `./dist` with `not_found_handling: "single-page-application"` and
`run_worker_first: ["/api/*"]`, bindings `GAME_ROOMS → GameRoom` and `CREATE_QUOTA → CreateQuota`,
migration `v1` with both in `new_sqlite_classes`, `observability` on, and a `previews` block that redeclares
both bindings (no `script_name`) and lower vars.

`vars` (strings, parsed and range-checked in code):

| Var | Production | Previews |
| --- | --- | --- |
| `ROOMS_PER_DAY` | `500` | `50` |
| `ROOMS_PER_NETWORK_PER_DAY` | `30` | `10` |
| `ROOM_IDLE_HOURS` | `24` | `6` |
| `MAX_SEATS` | `6` | `6` |

Never put a test seed or test switch in `wrangler.jsonc` (§9.4).

### 5.3 HTTP API (Worker → `GameRoom` via `idFromName(code)`)

| Method and path | Does |
| --- | --- |
| `POST /api/rooms` | Quota-checked. Body: `{ hostToken }` (32 random bytes, base64url, made on the TV). Picks a free code, stores `SHA-256(hostToken)`. Returns `{ code }`. |
| `GET /api/rooms/:code` | Public lobby info: started or not, seats taken (name, colour), options, skin. 404 if no such room. |
| `POST /api/rooms/:code/seats` | Body: `{ name, colour, token }`. Claims a free seat before the game starts, or a seat the lead freed. Rate-limited per network inside the DO. Returns `{ seat }`. |
| `GET /api/rooms/:code/socket` | WebSocket upgrade. The first message must be `hello` with a token (never in the URL). |

Room codes: 5 characters from `BCDFGHJKLMNPQRSTVWXZ23456789` (no vowels, so no words; no look-alikes).
Validate with a strict regex in the Worker before any `idFromName`. Rooms that were never created store
nothing (create tables lazily, as Settlr does).

The Worker keeps Settlr's `guardRequest`: WebSocket upgrades need `Origin === url.origin`, other requests are
checked with `Sec-Fetch-Site` and `Origin`. API responses carry `no-store`, `nosniff` and
`Cross-Origin-Resource-Policy: same-origin`.

### 5.4 Socket protocol (`src/shared/protocol.ts`)

Every message is JSON, at most 4 KB. The server parses each one with a hand-written strict validator (no
extra keys, bounded strings and arrays), drops anything else with an `error` reply, and closes a socket that
sends more than 20 messages a second.

Client → server:

| Message | Meaning |
| --- | --- |
| `{ t: "hello", token, have? }` | Authenticate as the TV (host token) or a seat. `have` is the last `version` seen. |
| `{ t: "move", id, move }` | A move (below). `id` is a client nonce: the server ignores a repeated `id` from the same seat, so a resend after a dropped socket is safe. |
| `{ t: "lead", id, action }` | Lead-player and TV actions: start, set options, free a seat, kick, new TV token. |
| `{ t: "sync" }` | Send me a full snapshot. |

Server → client:

| Message | Meaning |
| --- | --- |
| `{ t: "welcome", seat \| "tv", lead }` | After a good `hello`. |
| `{ t: "view", version, view }` | The full view for this socket (TV view or this seat's view). Sent after every change. A view is a few KB; diffs are an optimisation for later. |
| `{ t: "events", version, events }` | What just happened, for animation and the log: rolled, produced, revealed, murk, pilfered, built, traded, title, won. Events carry no hidden data (a pilfer event says who took a card from whom, and only the two phones' views say which). |
| `{ t: "error", id?, code }` | A move was refused: `not-your-turn`, `cannot-afford`, `illegal-spot`, `bad-message`, and so on. The phone shows a plain sentence for each code. |
| `{ t: "closed", why }` | Room expired or you were removed. |

Moves (`move.k`): `place-setup` (vertex, edge), `roll`, `discard` (counts), `move-murk` (hex), `pilfer`
(seat or none), `build-path`, `build-hamlet`, `build-hall`, `hang-lantern`, `buy-almanac`, `play-almanac`
(card, choices), `bank-trade`, `use-stall`, `offer` (give, get, to), `answer-offer` (accept/decline),
`confirm-offer`, `cancel-offer`, `end-turn`.

### 5.5 The `GameRoom` Durable Object

- **SQLite tables:** `room(slot=1, code, created_at, host_hash, options_json)`,
  `game(slot=1, version, state_json, updated_at)`, `seats(seat, token_hash, name, colour, lead)`,
  `events(seq, at, json)` keeping the last 300, `joins(network, day, count)` for join rate limits.
- **Sockets:** `ctx.acceptWebSocket(ws, ["tv"])` or `["seat:N"]`, with
  `ws.serializeAttachment({ role, seat })`. Auto-response `ping`/`pong`. Nothing important in memory.
- **A move, step by step:** do every `await` first (parse, hash the token). Then, with no `await` in between:
  read state, `applyMove`, write state and events, bump `version`. Then send each socket its own view.
  Read cloudflare-hosting.md §4.2 twice.
- **Randomness:** `applyMove(state, seat, move, rng)` takes an `Rng`. The DO's `Rng` uses
  `crypto.getRandomValues`. The dice, shuffles, uncharted-tile draws and pilfers all come from it.
- **The lead player:** the first seat to join is the lead. The lead (or the TV) starts the game, sets options
  and removes or frees seats. If the lead's seat is freed, the next seat becomes lead.
- **Lost devices:** a phone keeps its token in localStorage under the room code, so a reload or a locked
  screen rejoins the same seat. A new phone needs the lead to "free" the old seat, then it claims it with a
  new token. If the TV is lost, the lead taps "Show on another screen", which makes a new host token (shown
  as a QR on the lead's phone) and drops the old one.
- **Alarm:** keep `next_due` for the turn timer and `idle_until` for cleanup; set the alarm to the earlier.
  The turn timer applies the rules' timeout moves (rules-v0 "Room options"). Cleanup broadcasts `closed`,
  closes sockets and calls `deleteAll()`.
- **Quota:** `CreateQuota` singleton (`idFromName("global")`), consulted only by `POST /api/rooms`.

### 5.6 Hidden information

`tvView(state)` and `seatView(state, seat)` in `src/engine/views.ts` are the only things that ever leave the
DO. The TV view has the board, pieces, the Murk, the market, Renown without Charter Seals, card counts and
public events. A seat view adds that seat's own hand, Almanac cards and Seals, and pending prompts for that
seat. Nobody gets the decks' order or the uncharted bags. Tested in §9.

### 5.7 The engine

- **Grid:** axial coordinates for hexes (pointy-top), with canonical ids for vertices and edges so that a
  corner shared by three hexes has one id. Put the grid maths in `hex.ts` with its own tests: neighbours,
  the vertices of a hex, the edges of a vertex, distance-2 rule, the longest path (a DFS over edges that
  stops at another player's building).
- **Board generation:** rules-v0 "The board": the inner ring face up, the Old Town in the centre, 6s and 8s
  apart, the outer ring uncharted, six fixed Landings.
- **`applyMove`** returns `{ state, events }` or `{ error }`, never throws on bad input, and never mutates its
  input. Phases: `lobby`, `setup` (snake order), `turn` (`before-roll`, `discarding`, `moving-murk`,
  `pilfering`, `main`), `won`.
- **Titles** are recomputed after every build. **Winning** is checked after every change on the active
  player's turn.

## 6. Screens

### TV (`/tv/:code`)

- **Lobby:** the game's key art (`tv.lobby` or the vector fallback), the room code in huge type, the join QR
  (`https://<host>/play/<code>`), the seats as they fill, and "Start" for whoever has the keyboard. A
  fullscreen button that also takes a wake lock.
- **Game:** the board as large as the screen allows (about 60% of the width); a side column with each player
  (colour, pennant shape, name, Renown, card count, Almanac count, titles, a turn marker); the market row;
  the dice and turn banner at the bottom; a short log. Trade offers appear as a card naming who offers what.
- **Moments:** dice tumble then settle; producing tiles glow and small resource icons fly to the players who
  got them; the Murk rising darkens the edges (`tv.murk`) and the Murk piece drifts to its tile; a revealed
  tile flips out of the mist; a title badge slides between players; the win screen (`tv.victory`) with each
  player's totals and a dice-roll chart.
- Every animation is CSS transform and opacity only, and stops with `prefers-reduced-motion`.

### Phone (`/play/:code`)

- **Join:** name, colour (taken colours greyed out), then the lobby.
- **Game:** a header with your colour, Renown and whose turn it is; your hand as resource icons with counts;
  your Almanac cards; an action bar (Roll, Build, Trade, Market, Almanac, End turn) that only offers what's
  possible now, with costs shown and what's missing greyed.
- **Build:** a small board you can pinch and pan, with legal spots for the chosen piece pulsing. Tap, then
  confirm.
- **Not your turn:** trade offers to answer, discards to choose, and a read-only board.
- One hand, thumb reach, 44 px targets, nothing that needs hover.

### Colours

The board is bright and green, and pieces look like painted wood. Six player colours that stand out on it,
each with a pennant shape for colour-blind players (shown on pieces' bases, the side column and the phone
header):

| Seat colour | Hex | Pennant |
| --- | --- | --- |
| Red | `#c63b2f` | circle |
| Blue | `#2f6db3` | square |
| White | `#f1ede2` | triangle |
| Orange | `#e8862a` | diamond |
| Purple | `#7a4c9e` | star |
| Charcoal | `#34343a` | cross |

Gold (`#f2b437`) stays the game's accent and is nobody's colour. The app's panels are dark walnut and
parchment (palette in [codex/brief.md](codex/brief.md) §2).

## 7. Security headers

`public/_headers` as Settlr's ([cloudflare-hosting.md](cloudflare-hosting.md) §7), with `img-src 'self' data:
blob:`, `media-src 'self'`, `connect-src 'self'`, no inline scripts (so no hash to keep in step), and:

```
/packs/*
  Cache-Control: public, max-age=31536000, immutable
/sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Cache-Control: no-cache
/packs/index.json
  Cache-Control: no-cache
```

A unit test checks `_headers` has the CSP and these cache rules. Start HSTS at `max-age=300`.

## 8. Art: slots, packs and Codex

### 8.1 The flow

1. You (the build session) define every place the app shows art as a **slot** in `packs/slots.json`, draw
   built-in vector art for each one, and make reference renders (§8.6).
2. The user gives Codex the prompts in `docs/asset-pack/` (copied from [codex/](codex/)). Codex works in this
   repo on a branch: it generates images, writes a pack to `incoming/<pack-id>/` with a `manifest.json`, runs
   `npm run pack:check`, then `npm run pack:ingest`, `npm test` and `npm run build`, and opens a PR.
3. The user (or a Claude session) reviews the PR's contact sheet and merges.

Codex never changes code. A slot it needs that isn't in `slots.json` goes in its pack README as a request,
and a Claude session adds it.

### 8.2 `packs/slots.json`

One entry per slot (patterns such as `tile.timber.<n>` expanded):
`{ "slot", "folder", "w", "h", "ext", "alpha", "budgetKB", "group", "tint" }`. Fill it from the slot tables in
[codex/brief.md](codex/brief.md) §3. That brief and `slots.json` must agree: when one changes, change the
other in the same PR.

### 8.3 `scripts/pack.mjs`

A Node port of The Lost Lantern's `scripts/asset-pack.py`, using `sharp` (devDependency) to read sizes and
alpha. Packs are untrusted data: never run or import anything from a pack, refuse paths with `..` or
absolute paths, and refuse links.

- `npm run pack:check -- <folder>` reports errors and warnings: manifest schema (`hearthvale-asset-pack/1`),
  unknown or repeated slots, missing or unlisted files, sizes, transparency (corners transparent where
  `alpha` is true; opaque where false), `bytes` and `sha256`, budgets, animation presets, SVG safety (no
  `<script>`, `<style>`, `<image>`, `<foreignObject>`, event attributes, external `href`; a `viewBox` that
  matches; ids prefixed with the slot; `currentColor` present where `tint` is set), groups sharing one canvas
  size, and alt text.
- `npm run pack:ingest -- <folder>` refuses a pack that fails the check, copies the listed files and the
  manifest to `public/packs/<pack-id>/`, moves the README, PROMPTS and contact sheet to
  `docs/asset-pack/packs/<pack-id>/`, removes the folder from `incoming/`, and rewrites
  `public/packs/index.json`.
- A pack id is never reused. A redo is a new pack with a new id, so `immutable` caching is safe.

### 8.4 `public/packs/index.json` and skins

`index.json` lists **skins**. A skin is an ordered list of pack ids; a later pack replaces the same slot from
an earlier one, as in The Lost Lantern. The first skin is the default:
`{ "skins": [{ "id": "hearthvale", "name": "Hearthvale", "packs": ["hearthvale-1", "hearthvale-2"] }] }`.
`pack:ingest` appends the new pack to the skin its manifest names. The room records its skin id, so the TV and
every phone draw the same art. The client loads each pack's manifest, resolves each slot to the last pack
that fills it, and falls back to `vector.ts` for the rest.

### 8.5 Using the art

- **Painted art** (`webp`): `<image>` in the board SVG, `<img>` or CSS backgrounds elsewhere.
- **Pieces** (`piece.*`, SVG with `currentColor`): `pack:ingest` also writes `pieces.svg`, a sprite of
  `<symbol>`s, into the pack folder; the board uses `<use href="/packs/<id>/pieces.svg#piece-hamlet">` with
  `color` set to the player's colour. No SVG is ever inserted as HTML.
- **Animation:** the manifest's presets (`drift`, `flicker`, `pulse`, `float`, `sway`, `parallax`, `blink`)
  map to CSS classes, all off under reduced motion.
- **Caching:** precache the app shell and the default skin's board tiles; everything else in `/packs/` is
  runtime `CacheFirst`. Keep `navigateFallbackDenylist: [/^\/api\//]`.
- **Limits:** check Cloudflare's current static asset limits (file size and file count on the free plan)
  before a pack grows. Budgets in the brief keep a skin around 10 MB.

### 8.6 Reference renders for Codex

Codex can't see the running app, so `scripts/reference.mjs` (Playwright, run by `npm run reference`) writes
these into `docs/asset-pack/reference/`. Regenerate them when the layout changes.

| File | Shows |
| --- | --- |
| `layout-board.png` | The whole board frame at 2 px per unit: hex outlines, the unit grid, the six Landing vertices, the area `board.surround` covers and where the app draws on top. |
| `layout-tile.png` | One hex at 512 × 592 with the number disc's circle at the centre and the safe area for the tile's main feature. |
| `layout-card.png` | A 600 × 840 card with the band the app writes text on. |
| `layout-tv.png` | The TV at 1920 × 1080 with the board, side column, market and banner regions, for the backdrop and lobby. |
| `tv-vector.png`, `phone-vector.png` | The screens as they look with only the built-in art. |

Don't add style references: the look is set by the brief and Codex's style test. Never add pictures of
published board games to the repo.

## 9. Tests

`npm run check` runs typecheck (app and worker projects), tests and the build. Everything below must pass
before a PR.

### 9.1 Engine

- Grid maths, board generation (counts, the Old Town in the centre, 6s and 8s apart over many seeds).
- Every move, legal and illegal, in every phase. Costs, supply limits, distance rule, connection rule.
- Production with the Murk and Lanterns, the bank running short, the 7 (discards, moving, pilfering, the
  Lantern protection), reveals and their reward, every Almanac card, the market and Landings, titles and ties,
  winning mid-turn.
- **Random games:** play 500 seeded games with random legal moves to the end. No throws, the bank plus
  every hand always adds up to the starting cards of each resource, and every game ends.

### 9.2 Views

For every state in the random games: `tvView` contains no hand, Almanac card or Seal; `seatView(s, i)`
contains no other seat's hand, cards or Seals; neither contains deck order or the uncharted bags. Check by
structure and by searching the JSON.

### 9.3 Room (Settlr's pattern)

`worker/room.ts` takes a `RoomStore` interface; test it with an in-memory store and fake sockets, no
workerd: create, quota, join, rate limits, `hello` with good and bad tokens, moves out of turn, repeated move
ids, a fuzz of 10 000 junk messages (never throws, never changes state), timer and cleanup alarms, the lead
leaving, a new TV token.

### 9.4 End to end (`npm run test:e2e`)

Build, then start `wrangler dev` with test-only vars passed on the command line:
`--var E2E:1 --var E2E_SEED:<n>`. The DO uses a seeded `Rng` only when `E2E === "1"`. A unit test fails if
`wrangler.jsonc` (top level or `previews`) mentions `E2E`.

Then Playwright, as The Lost Lantern's `tests/e2e/run.mjs`: one TV and three phones, each in its own browser
context. Host, join by QR link, set up, roll, produce, a 7 with discards and a pilfer, a trade, the market, a
reveal, an Almanac card, a title, a phone reload mid-turn, a TV reload, the win. Run axe-core on every screen.
Screenshots go to `tests/e2e/shots/` (git-ignored). Pin `playwright` to an exact version, as The Lost Lantern
does (`1.63.0`), and install its Chromium once per machine with `npx playwright install chromium`. (In a Claude
Code cloud container, Chromium for 1.63.0 is already installed: don't run the install there.)

### 9.5 Other checks

- `packs.test.ts`: runs the pack checker over every pack in `public/packs/` and checks `index.json`.
- `headers.test.ts`: §7.
- `words.test.ts`: the banned words (§2) over `dist/` text files and `docs/`.
- `check-build.mjs`: the service worker's navigation fallback denies `/api/`, and its precache holds the app
  shell and the default skin's board tiles but no other `/packs/` files.

## 10. Delivery

### 10.1 What you do

- Everything local: build, `wrangler dev`, `wrangler deploy --dry-run --outdir worker-dist` (set
  `WRANGLER_SEND_METRICS=false`). Production deploys come only from Workers Builds (§10.2), so **don't** run
  `wrangler login` or a real `wrangler deploy` unless the user asks for it.
- CI: `.github/workflows/ci.yml` as Settlr's (Node 22: `npm ci`, check, build, dry-run deploy, e2e). If
  GitHub refuses the push of a workflow file, leave the file in the PR description and tell the user.

### 10.2 What the user does once (put these steps in the README's Hosting section)

1. Cloudflare dashboard: **Workers & Pages › Create › Import a repository**, pick the repo. Build command
   `npm run build`, deploy command `npx wrangler deploy`.
2. Merges to `main` deploy. Each PR gets a preview URL with its own rooms (the `previews` block).
3. Later: a custom domain, then raise HSTS.

### 10.3 Before the first deploy

Ask **pi**, the user's security reviewer, to review `worker/` and `src/shared/protocol.ts`: seat and
host tokens, the origin guard, message validation, rate limits, the quota, room codes, and anything that
reaches `idFromName`. Verify pi's findings before acting on them.

## 11. Milestones

Do them in order. Each one ends with `npm run check` green, a short report to the user, and (if the user
wants PRs) one PR.

| # | Milestone | Done when |
| --- | --- | --- |
| M0 | Scaffold: Vite + TS, worker project, `wrangler.jsonc` with `previews`, `_headers`, PWA shell, dev proxy (`/api`, `ws: true`), CI, README, the handoff copied to `docs/handoff/` | `wrangler dev` serves the shell and an echo socket; dry-run deploy passes |
| M1 | Engine: grid, board, all of rules-v0, views | §9.1 and §9.2 pass, random games finish |
| M2 | Room: API, DO, tokens, sockets, alarm, quota, lead, lost devices | §9.3 passes |
| M3 | TV screen with vector art | A game is watchable end to end on the TV |
| M4 | Phone screen | Three phones and a TV play a whole game by hand in `wrangler dev` |
| M5 | Art system: `slots.json`, `pack.mjs`, skins, sprite, loader, reference renders, `docs/asset-pack/` from [codex/](codex/) | A hand-made test pack of two slots checks, ingests and shows |
| M6 | End to end and accessibility | §9.4 passes |
| M7 | Polish: moments and sound, tours, `/help` with the manual and rules, install prompt, new-version toast | The user can host a real game night |

After M5 the user can start Codex on pack 0 while you finish M6 and M7.

## 12. Working style

- **Herdr:** Codex runs in the same workspace. Talk to it with `agent-peer "<message>"` (and `agent-peer --list`
  to see who's there) rather than asking the user to relay. Codex reviews your design and correctness on
  request, and makes the art packs after M5. Ask pi (`agent-peer --to pi "<request>"`, naming the scope) for
  security review (§10.3). Verify a peer's findings before acting on them.

- Work on a branch per milestone (for example `m0-scaffold`). Commit often with plain messages; never put model names in
  commits, code or docs.
- Don't push to `main`. Open a PR only when the user asks.
- Keep `docs/` current as you go: `rules.md`, `user-manual.md`, and the README.
- Copy the issue forms from The Lost Lantern so friends who playtest can file changes.
- When something in this handoff turns out wrong, fix it in `docs/handoff/` and say so in your report.
