# Cloudflare hosting: how Settlr does it, and how to reuse it for a party board game

> Kept here as written by the Settlr session. Where [HANDOFF.md](HANDOFF.md) decides something
> differently (the framework, routes, the asset pack layout), HANDOFF.md wins.

This handoff is for agents building a hex-grid trading and settlement board game. The game
shows a shared board on a TV (the "presenter" screen) and gives each player a private screen on
their phone. It describes how this repository (**`lendlvdm/settlr`**, at commit `28330f0`) is
hosted on Cloudflare, which parts carry straight over to a multiplayer game, and what a game
needs that Settlr doesn't do.

Settlr is an offline-first expense-splitting PWA, not a game. It does run real-time sync on
Cloudflare: one bookkeeper device pushes updates and many viewer devices receive them over
WebSockets. That is the same shape as one TV and many phones, so the hosting setup, the Durable
Object pattern and the gotchas apply directly.

> **Who builds what.** The D&D session (TV presenter screen plus phone player screens) owns the
> game architecture and writes the final build handoff. This document covers only the
> Cloudflare layer. Where the D&D project already decided something (room codes, the message
> protocol, the framework), follow that and use this document for the hosting details. OpenAI
> Codex produces the asset packs and their `manifest.json` files. See
> [Static assets and Codex asset packs](#6-static-assets-and-codex-asset-packs) for how they fit
> into hosting.

> **Don't copy the original game.** Build original mechanics around hexes, resources, trading
> and building, with original names, art, terrain types and rules text. Don't reuse the
> original game's name, card art, board art or rulebook wording, and don't present the project
> as the original game.

---

## 1. The stack in one picture

```
 Browser (TV or phone)                Cloudflare (one Worker, free plan)
 ─────────────────────                ─────────────────────────────────────────────
 GET /, /tv, /play, /assets/...  ───► Static assets from ./dist (no Worker code runs)
                                       SPA fallback: unknown paths → index.html

 fetch/WebSocket /api/*          ───► Worker (worker/index.ts)
                                         │  routing, origin checks
                                         ▼
                                       Durable Object, one per shared thing
                                       (Settlr: LiveTrip per trip; game: GameRoom per room)
                                         - SQLite storage (survives restarts)
                                         - hibernating WebSockets (all clients of that thing)
                                         - alarm() for expiry and timers
                                       Durable Object "global" singleton (CreateQuota)
                                         - daily creation quota per network
```

The building blocks:

| Cloudflare feature                         | Settlr uses it for                                  | Config                                |
| ------------------------------------------ | --------------------------------------------------- | ------------------------------------- |
| **Workers + static assets** (not Pages)    | Serving the built Vite/React PWA from `dist/`       | `assets` in `wrangler.jsonc`          |
| **`run_worker_first`**                     | Only `/api/*` runs code; everything else is a file  | `assets.run_worker_first`             |
| **Durable Objects (SQLite-backed)**        | One object per live-shared trip, plus a quota object | `durable_objects`, `migrations`      |
| **Hibernatable WebSockets**                | Pushing "new version" events to viewers             | `ctx.acceptWebSocket` in the DO       |
| **DO alarms**                              | Deleting a trip 90 days after its last change       | `ctx.storage.setAlarm`, `alarm()`     |
| **`_headers` file**                        | CSP and other security headers on static files      | `public/_headers`                     |
| **Workers Builds (Git integration)**       | Deploy on merge to `main`; a preview per pull request | Dashboard, plus the `previews` block |
| **Observability**                          | Logs in the dashboard                               | `"observability": { "enabled": true }` |
| **`vars`**                                 | Tunable limits without code changes                 | `vars` (and `previews.vars`)          |

Everything runs on the **Workers free plan**. No secrets, KV, D1 or R2 are used. On the free
plan, Durable Objects must be **SQLite-backed** (`new_sqlite_classes` in migrations).

---

## 2. `wrangler.jsonc`, annotated

This is the whole config (`wrangler.jsonc` at the repo root), with notes:

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "settlr",
  "main": "worker/index.ts",            // Worker entry; Wrangler bundles the TS itself
  "compatibility_date": "2026-12-01",

  "assets": {
    "directory": "./dist",               // Vite's build output
    "binding": "ASSETS",                 // env.ASSETS.fetch(request) serves a file
    "not_found_handling": "single-page-application", // unknown paths → index.html (client routing)
    "run_worker_first": ["/api/*"]       // only these paths run the Worker
  },

  "durable_objects": {
    "bindings": [
      { "name": "LIVE_TRIPS",   "class_name": "LiveTrip" },
      { "name": "CREATE_QUOTA", "class_name": "CreateQuota" }
    ]
  },
  // Every new DO class needs a migration with a new tag. Never edit or reorder old ones.
  "migrations": [
    { "tag": "v1", "new_sqlite_classes": ["LiveTrip"] },
    { "tag": "v2", "new_sqlite_classes": ["CreateQuota"] }
  ],

  "vars": {                               // strings; parsed and range-checked in code
    "LIVE_CREATES_PER_DAY": "200",
    "LIVE_CREATES_PER_NETWORK_PER_DAY": "20"
  },
  "observability": { "enabled": true },

  // Required by Cloudflare's PR preview builds (see §8, gotcha 1).
  "previews": {
    "durable_objects": {                  // no script_name → each preview gets its OWN objects
      "bindings": [
        { "name": "LIVE_TRIPS",   "class_name": "LiveTrip" },
        { "name": "CREATE_QUOTA", "class_name": "CreateQuota" }
      ]
    },
    "vars": { "LIVE_CREATES_PER_DAY": "20", "LIVE_CREATES_PER_NETWORK_PER_DAY": "5" }
  }
}
```

A game version would look about the same: `name` and the binding change (for example
`GAME_ROOMS` → class `GameRoom`), and `vars` would hold things like the rooms allowed per day,
the most players per room, and the idle timeout.

---

## 3. The Worker: thin router, all state in Durable Objects

`worker/index.ts` is tiny on purpose:

```ts
export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request); // safety net
    const id = liveIdFromPath(url.pathname);            // strict regex on the path
    if (!id) return notFound();
    const refused = guardRequest(request, url);         // origin / cross-site checks
    if (refused) return refused;
    return env.LIVE_TRIPS.get(env.LIVE_TRIPS.idFromName(id)).fetch(request);
  }
} satisfies ExportedHandler<Env>;
```

Patterns to keep:

- **`idFromName(roomOrTripId)`** routes every request and WebSocket for one shared thing to the
  same object, worldwide. For the game: `env.GAME_ROOMS.idFromName(roomCode)`.
- **Validate the id with a strict regex before touching a DO.** Every `idFromName` call names
  an object. Don't let arbitrary strings create objects.
- **`guardRequest`** (`worker/live.ts`) refuses cross-site requests. A WebSocket upgrade skips
  CORS, so the Worker checks `Origin === url.origin` strictly for upgrades. Other requests
  check `Sec-Fetch-Site` and `Origin`. Keep this for the game: a TV or phone page from another
  site must not be able to join a room.
- **The `Env` interface** declares `ASSETS: Fetcher`, `LIVE_TRIPS: DurableObjectNamespace<LiveTrip>`
  and the optional string vars. Types come from `@cloudflare/workers-types`, listed in
  `worker/tsconfig.json` (a separate TS project from the browser app).

---

## 4. Durable Objects: the pattern that matters most for a game

`LiveTrip` (`worker/index.ts`) is one object per shared trip. For a game, **one `GameRoom` object
per room is the authoritative game server**: it holds the board, hands, bank, turn order and dev
deck, validates every move, rolls dice and broadcasts the results. A Durable Object runs one
instance at a time per id, so there are no races between two players acting at once. That makes
it a natural fit for a turn-based game.

### 4.1 Storage: SQLite through `ctx.storage.sql`

- Settlr creates tables lazily on the first write (`ensureTrip`, `ensureRevoked`), so looking
  up an id that was never used stores nothing.
- Use single-row tables (`slot INTEGER PRIMARY KEY CHECK (slot = 1)`) for "the one record of
  this object". For a game, one `game` row holding the serialized state (JSON or binary) plus a
  `version` counter is enough at board-game sizes. Add an append-only `events` table if you want
  replay, undo, or a TV "what just happened" feed.
- `ctx.storage.deleteAll()` wipes the object (used at expiry).

### 4.2 The concurrency rule (read it twice)

From the header of `worker/live.ts`:

> A Durable Object runs other requests while one is awaiting (hashing, reading the body, asking
> the quota). So every await happens first, and reading the record, checking it and writing it
> happen together with no await in between.

For a game: **apply a move as one synchronous step**: read the state, validate the move, mutate
the state, write it, then broadcast. Do any async work (hashing a token, parsing a body, calling
another DO) *before* that step. If an `await` sits between "is it your turn?" and "write the new
state", two phones can both pass the check.

### 4.3 Keep the logic testable without Cloudflare

`worker/live.ts` holds `handleLive(request, store, now, hooks)`, which takes a plain `LiveStore`
interface, not DO APIs. The DO class only adapts SQLite to that interface. The tests
(`worker/live.test.ts`) use an in-memory store with Vitest and need no Miniflare or workerd.
For the game, put the **rules engine in a pure TS module** (`applyMove(state, seat, move, rng)
→ { state, events } | error`) shared by the Worker and the client, as `worker/protocol.ts` is
shared today. Test it to death. Keep the DO class a thin shell around it.

### 4.4 Alarms for time-based work

`LiveTrip` schedules `ctx.storage.setAlarm(updatedAt + 90 days)`. `alarm()` re-checks the time
(and reschedules if it changed), then broadcasts `deleted`, closes sockets and wipes storage.
An object has **one alarm at a time**. For a game, use it for:

- the **turn timer** (optional auto-pass or auto-discard on the robber), and
- **room cleanup**, for example deleting a room 24 hours after its last move.

Keep a "next due" time in storage and set the alarm to the earliest pending deadline.

### 4.5 A global singleton for account-wide limits

`CreateQuota` is a DO reached by `idFromName("global")`. It counts new trips per UTC day, in
total and per client network (`networkKey(CF-Connecting-IP)`: the IPv4 address or IPv6 /64).
That stops anyone filling storage by creating objects in a loop. For a game, put the
**room-creation quota** here, and consult it only when creating a room, never per move. A
single global object is a throughput bottleneck.

---

## 5. WebSockets: what Settlr does, and what a game adds

### 5.1 Server (inside the DO): the hibernation API

```ts
ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); // in constructor
// on upgrade:
const pair = new WebSocketPair();
this.ctx.acceptWebSocket(pair[1]);            // NOT pair[1].accept()
return new Response(null, { status: 101, webSocket: pair[0] });
// broadcast:
for (const socket of this.ctx.getWebSockets()) socket.send(message);
// handlers are class methods: webSocketMessage, webSocketClose (also webSocketError)
```

- **`acceptWebSocket`** lets the object hibernate (leave memory) while sockets stay open, so
  idle rooms cost almost nothing. **Consequence:** in-memory fields are lost on hibernation,
  and the constructor runs again on the next message. Keep all game state in SQLite, and keep
  per-socket identity on the socket itself (below). Settlr's object keeps nothing important in
  memory (only a cache of which tables exist).
- **Auto-response** answers the client's `"ping"` with `"pong"` without waking the object.
  Clients ping every 30 seconds to keep proxies and NATs from dropping idle sockets.
- **`admitViewer`** refuses an upgrade before accepting it if the trip is gone (404) or already
  has 100 viewers (429). For a game: refuse when the room is full or the seat token is wrong.
- In `webSocketClose`, Settlr echoes the close: `socket.close(code === 1005 ? 1000 : code)`.
  Code 1005 ("no status") can't be sent back, so it becomes 1000.

### 5.2 What a game needs beyond Settlr

Settlr's sockets only carry notifications **from** the server: viewers get
`{type:"update", version}` and re-fetch over HTTP. A game sends moves **over the socket** and
must send each player different data:

- **Identify each socket.** Use `ctx.acceptWebSocket(ws, ["tv"])` or `["seat:2"]` (tags), and
  `ws.serializeAttachment({ seat, playerId })`. Both survive hibernation. Read them back with
  `ctx.getWebSockets("seat:2")` and `ws.deserializeAttachment()`.
- **Hidden information.** Never broadcast the full state. Build a **TV view** (the board,
  public counts, the last roll, trade offers) and **one view per seat** (that player's hand and
  dev cards). Send each socket its own projection.
- **Authoritative randomness.** Roll dice and shuffle the dev deck on the server with
  `crypto.getRandomValues`. Never trust a phone's roll.
- **Seat tokens.** Settlr's write-token pattern carries over. The client generates 32 random
  bytes (base64url), the server stores only `SHA-256(token)` and compares in constant time
  (`sameDigest`). Give the host (TV) one token and each player one per seat, kept in the
  phone's `localStorage`, so a phone that locks, reloads or drops Wi-Fi rejoins the same seat.
- **Message validation.** Parse every incoming message against a strict schema, cap its size,
  and reject moves out of turn. Treat everything from a phone as hostile.
- **Versioning.** Settlr stamps every state with a `version` and viewers ignore older copies.
  Do the same: every broadcast carries `version`, and a reconnecting client asks for a full
  snapshot.

### 5.3 Client side (`ui/screens/LiveView.tsx`), worth copying as is

- Reconnect with backoff `[2s, 5s, 15s, 30s]`, and reset the attempt count on `open`.
- **Visibility-aware:** close the socket when the page is hidden, and on return refresh plus
  reconnect. Phones suspend background tabs anyway, so plan for it rather than fighting it.
- Reconnect on the `online` event.
- **Polling fallback** (every 60 seconds over HTTP) while the socket isn't open.
- An `AbortController` removes all listeners on cleanup.
- Build the socket URL from `window.location` (`wss:` on https), same origin.

For the TV screen, also consider the Screen Wake Lock API, so the TV browser doesn't sleep
between turns.

---

## 6. Static assets and Codex asset packs

Static files are served straight from `dist/` by Cloudflare with **no Worker invocation**, so
art costs no Worker requests. Recommended layout for Codex's packs:

```
public/assets/<pack-id>/manifest.json      ← Codex writes this
public/assets/<pack-id>/tiles/*.webp       ← terrain hexes, numbers, ports
public/assets/<pack-id>/pieces/*.svg       ← roads, settlements, cities, robber
public/assets/<pack-id>/cards/*.webp       ← resource and development cards
public/assets/<pack-id>/audio/*.ogg        ← optional
```

Vite copies `public/` into `dist/` unchanged, so files are served at `/assets/<pack-id>/...`.

Hosting rules for the packs:

1. **Validate the manifests in CI.** Write a Vitest test that loads every `manifest.json`,
   checks it against a schema (ids, paths, dimensions, required keys for every tile, piece
   and card type), and checks that every referenced file exists. Settlr does the same kind of
   drift check for its CSP hash (`logic/headers.test.ts`). The build should fail when Codex
   ships a manifest that points at a missing file.
2. **Version the pack, not the file.** Public files aren't content-hashed by Vite, so put a
   version in the path (`/assets/classic-v3/...`) or in the manifest, and add long-lived cache
   headers for `/assets/*` in `public/_headers`:
   ```
   /assets/*
     Cache-Control: public, max-age=31536000, immutable
   ```
   (Only with versioned paths. Otherwise phones keep stale art.)
3. **Mind the static asset limits.** Workers static assets cap the size of a single file and
   the number of files per deployment, and the file-count cap is lower on the free plan. Check
   Cloudflare's current limits page before Codex produces big packs. Compress images (WebP or
   AVIF) and keep audio short. If packs outgrow the limits, move them to **R2** behind a custom
   domain, and add that origin to the CSP `img-src`/`media-src`/`connect-src`.
4. **Service worker precache.** Settlr's `vite.config.ts` precaches `**/*.{js,css,html,svg,png,webmanifest}`
   with `vite-plugin-pwa`. A game should **not** precache every asset pack. Precache the app
   shell, and use a runtime `CacheFirst` route for `/assets/*`, or precache only the default
   pack. Keep `navigateFallbackDenylist: [/^\/api\//]` so API and WebSocket paths always reach
   the network.
5. **The phones and the TV load the same pack.** The room's state should record the pack id
   (and version), so everyone renders the same art.

---

## 7. Security headers (`public/_headers`)

Cloudflare applies `public/_headers` (copied into `dist/`) to static responses. Settlr's:

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-…'; style-src 'self';
    style-src-attr 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self';
    manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none';
    form-action 'none'; frame-ancestors 'none'
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Strict-Transport-Security: max-age=300
```

- `connect-src 'self'` covers same-origin `wss:` in current browsers. Add an explicit
  `wss://<host>` only if a test browser complains.
- The one inline script (the theme bootstrap in `index.html`) is allowed by **hash**. Change
  the script and you must update the hash; a test enforces it.
- For a game, adjust: `media-src 'self'` for sound, and `img-src` for any external pack host.
  If phones join by scanning a QR code shown on the TV, generate the QR **client-side**, so no
  third-party image origin is needed. `camera=()` is fine: the phone's own camera app scans the
  code, not the page.
- API responses set their own headers (`API_HEADERS` in `worker/live.ts`): `no-store`,
  `nosniff`, `Cross-Origin-Resource-Policy: same-origin`.

---

## 8. Build, deploy and previews

### 8.1 Scripts (`package.json`)

| Script               | What it does                                                    |
| -------------------- | --------------------------------------------------------------- |
| `npm run dev`        | Vite dev server (proxies `/api`, WebSockets included, to :8787) |
| `npm run dev:worker` | `npm run build && wrangler dev`: the Worker and DOs on :8787    |
| `npm run deploy`     | `npm run build && wrangler deploy` (needs `wrangler login`)     |
| `npm run check`      | typecheck, lint, tests                                          |

The Vite proxy that makes local development work end to end:

```ts
server: { proxy: { "/api": { target: "http://127.0.0.1:8787", ws: true } } }
```

Run `npm run dev:worker` in one terminal and `npm run dev` in another. For a party game, also
pass `--host` to Vite (`vite --host`) so phones on the same Wi-Fi can open the dev server by
LAN IP while the TV runs in a desktop browser.

### 8.2 Production: Workers Builds (Git integration)

In the dashboard: **Workers & Pages › Create › Import a repository**, then:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Merges to `main` deploy to production. Every pull request gets a **preview URL**.
- No secrets are needed. Everything comes from `wrangler.jsonc`.

### 8.3 CI (`.github/workflows/ci.yml`)

Node 22 runs `npm ci`, typecheck, lint, tests and `vite build`, then
**`npx wrangler deploy --dry-run --outdir worker-dist`**, which proves the Worker and DOs bundle
without deploying (with `WRANGLER_SEND_METRICS=false`). It uploads `dist` as a CI artifact.

### 8.4 Gotchas Settlr already hit

1. **A `previews` block is mandatory** once the Worker has vars or Durable Objects. Cloudflare's
   PR builds run `wrangler preview`, which refuses to run without one, and every PR build failed
   until it was added (PR #37). Previews **don't inherit** bindings or vars, so redeclare them
   there. Binding the DO classes **without `script_name`** gives each preview its own objects,
   so a preview never touches production rooms. Migrations stay top-level. Use lower limits in
   previews, because preview URLs are public too.
2. **Every new DO class needs a new migration tag** (`v3`, …) with `new_sqlite_classes`.
   Renaming or deleting a class also needs a migration. Never edit a deployed migration.
3. **Free plan = SQLite-backed DOs only.** Use `new_sqlite_classes`, not `new_classes`.
4. **The PWA service worker must not swallow `/api/`.** Keep `navigateFallbackDenylist`.
5. **Local workerd creates an empty database file for every object looked up**, which is
   another reason to validate ids before `idFromName`.
6. **CSP hash drift.** Editing the inline script without updating `_headers` breaks the page in
   production only. Keep the test that compares them.
7. **HSTS is short (`max-age=300`)** while the domain setup settles. Raise it once the custom
   domain is final.

---

## 9. Free-plan budget for a party game

Settlr fits comfortably in the free plan. A game sends far more messages, so check Cloudflare's
current Workers and Durable Objects pricing pages and keep these in mind:

- **Static assets** (the app and art): free and unmetered requests. They don't count as Worker
  invocations because `run_worker_first` limits code to `/api/*`.
- **Worker requests**: there is a daily request cap on the free plan. WebSocket upgrades count;
  messages inside an open socket are billed to the DO, not the Worker.
- **DO requests and duration**: incoming WebSocket messages count as DO requests (at a reduced
  ratio), and duration is billed while the object is awake. **Hibernation is what keeps an idle
  game cheap**: an object waiting for a player to think isn't billed for duration.
  Auto-response pings don't wake it.
- **DO storage**: game state is kilobytes. Rooms should expire through `alarm()`.
- **Keep chatter down.** Send moves and state diffs, not 60 fps cursor streams. Batch TV
  animations on the client.

---

## 10. Suggested Cloudflare shape for the game (for the build session to adapt)

```
Routes (static, client-routed SPA):
  /            landing: "Host on this screen" / "Join a game"
  /tv/:room    TV presenter: board, dice, log, trade offers, room code and QR to join
  /play/:room  phone: hand, build/trade/dev-card actions, private info

API (Worker → GameRoom DO, idFromName(roomCode)):
  POST /api/rooms                  create a room (quota-checked); returns code and host token
  GET  /api/rooms/:code            public lobby info (pack id, seats taken, started?)
  WS   /api/rooms/:code/socket     ?role=tv|player; first message authenticates with the token
                                   (keep tokens out of URLs; they end up in logs)

GameRoom DO:
  SQLite: game(slot=1, version, state_json, updated_at), seats(seat, token_hash, name, colour),
          events(seq, at, json) [optional]
  Sockets: tags "tv" / "seat:N"; attachment {seat, role}
  Moves:   validate → applyMove (pure, shared) → write → send TV view + each seat's view
  Alarm:   turn timer and idle-room cleanup (e.g. 24 h after the last move)

CreateQuota-style "global" DO: rooms per day, total and per network.
```

Room codes: short and easy to type on a phone (e.g. 4–6 chars from an alphabet without
look-alike characters). The code is public, so **the tokens are what grant a seat**. Unlike
Settlr's 22-character ids, short codes can be guessed, so rate-limit join attempts per network
in the DO, and expire rooms.

---

## 11. Settlr files to read (repo `lendlvdm/settlr`, commit `28330f0`)

| File                     | Why                                                                  |
| ------------------------ | -------------------------------------------------------------------- |
| `wrangler.jsonc`         | Full Cloudflare config, including `previews`                         |
| `worker/index.ts`        | Worker router, `LiveTrip` DO (SQLite, WebSockets, alarm), `CreateQuota` |
| `worker/live.ts`         | Pure request handling, origin guard, token hashing, quota helpers    |
| `worker/protocol.ts`     | Constants and types shared by the client and the Worker             |
| `worker/live.test.ts`    | Testing DO logic with an in-memory store                             |
| `worker/tsconfig.json`   | Separate TS project with `@cloudflare/workers-types`                 |
| `ui/screens/LiveView.tsx`| Client WebSocket: reconnect, visibility, ping and polling fallback   |
| `ui/liveSync.ts`         | Client push side: debounce, retry with backoff, offline handling     |
| `public/_headers`        | Security headers for static files                                    |
| `vite.config.ts`         | PWA config, `/api` denylist, dev proxy with `ws: true`               |
| `.github/workflows/ci.yml` | CI including `wrangler deploy --dry-run`                           |
| `README.md` § Hosting    | Dashboard setup steps                                                |
