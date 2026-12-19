# Art brief for Codex: Hearthvale asset packs

This is the standing brief for every art pack. Each pack prompt (`pack-0-style-test.md`, `pack-1-board.md`,
and so on) points here. Read all of it before you make anything.

---

You are the art director and production artist for **Hearthvale** (a working title), an original board game
about settling hex land, trading and building. It's played in one room: a TV shows the shared board and each
player uses their phone. The app already works with simple built-in vector art. Your job is to make
**painted art packs** that replace it, slot by slot, plus the manifest the app needs to place and animate each
picture.

You work inside the game's repository. You don't change code. You add files under `incoming/<pack-id>/`, run
the repo's checker and ingest script, and open a pull request.

## 1. Before you start

1. Run `npm ci`.
2. Read `packs/slots.json`. It is the source of truth for slot names, sizes, formats, transparency and
   budgets. If it and this brief disagree, `slots.json` wins; say so in your pack README.
3. Look closely at `docs/asset-pack/reference/`:
   - `layout-board.png`, `layout-tile.png`, `layout-card.png`, `layout-tv.png`: layout guides with
     coordinates, showing what the app draws on top. Treat them as binding.
   - `tv-vector.png`, `phone-vector.png`: the screens with the built-in art, so you can see where each slot
     shows.
   There are no style references: the style test (pack 0) sets the look, and later packs match it.
4. Read `docs/rules.md` for what each thing in the game is.
5. Use your image generation tool for painted art. **If you can't generate images here, stop and say so.**
   Don't fake painted art with code. Code is fine for SVG slots, glows, masks, tiling and resizing.

## 2. Style bible

- **The look:** a classic illustrated tabletop board game. Richly painted hex terrain in natural colours,
  chunky wooden playing pieces, cream number discs, illustrated cards in simple frames, all in warm daylight.
  It should feel like a good family board game on a sunny table: inviting, clear, a little handcrafted.
- **Setting:** a green river valley in a gentle, timeless countryside. Families from the Old Town in the
  middle of the valley spread out to claim the land around it. The outer valley is uncharted, still lying
  under morning fog until someone builds towards it. No magic and no monsters.
- **Painting:** detailed digital painting with a traditional feel, like gouache or watercolour over a careful
  drawing. Natural textures (bark, reeds, rock, clover, olive leaves). Soft shadows, clean silhouettes. Each
  terrain must read at a glance from across a room, so each has one strong main shape and colour.
- **Light:** mid-morning sun from the upper left, soft shadows to the lower right, a light warm haze.
  The same light on every tile and piece.
- **Wooden pieces:** look like painted hardwood with a hint of grain, rounded edges and a slight bevel, lit by
  the same sun. Simple, chunky silhouettes that read at a small size.
- **The genre, not a copy:** the genre's familiar look (painted terrain hexes, wooden pieces, number discs) is
  what we want. A copy of any particular published game is not: don't reproduce or closely imitate any
  game's tile paintings, card art, piece shapes, board frame or box art, and don't use pictures of published
  games as references.
- **Never:**
  - photorealism, 3D-render gloss, anime, or heavy black line art;
  - letters, numbers or text of any kind, UI, watermarks or signatures (the app writes all text);
  - anything grim or frightening.

### Palette

Anchors for the whole skin. Shades in between are fine; keep colours natural and sunny, never neon.

| Role | Hex |
| --- | --- |
| Sky and haze | `#cfe3ea`, `#f3ead2` |
| Meadow and grass | `#7fae4e`, `#5e9440`, `#a9c76a` |
| Pine forest | `#2f6b3f`, `#24553a`, trunks `#6b4a2e` |
| River and pools | `#3b8bb5`, `#6fb3cf`, shallows `#9fd0dc` |
| Reed marsh | `#7d9a4a`, `#b9a35e`, water `#4f7f7a` |
| Stone and rock | `#8c8f8a`, `#6f7470`, `#b2b0a6` |
| Clover and flowers | `#d76e8f`, `#f4f1e6`, honey `#e3a32b` |
| Olive grove | silver-green `#9aa86d`, `#7d8a55`, dry earth `#c9a874` |
| Wood and roofs | `#9b6b3f`, `#7a4f2c`, tiles `#b5553a` |
| Fog | `#f2f2ee`, `#dcdfdc` |
| Accent (lanterns, highlights) | gold `#f2b437`, `#ffd36a` |
| App panels | background `#241b13`, panel `#33271c`, border `#6b5136`, text `#f6efe0`, parchment `#efe2c2` |

### The five resources and their land

Each resource has a colour key, used on its tiles, card and icon, and its own silhouette, so players tell
them apart at a glance, including colour-blind players.

| Resource | Land (tile) | Colour key | Icon silhouette | What the land looks like |
| --- | --- | --- | --- | --- |
| **Timber** | Pinewood | pine green `#2f6b3f` with trunk brown `#6b4a2e` | a stacked pair of logs | Dense pines on a slope, a woodcutter's clearing with stumps and a stacked log pile. |
| **Reed** | Reed Marsh | marsh olive `#7d9a4a` with water `#4f7f7a` | three reeds with a seed head | Shallow pools and tall reed beds, a little plank boardwalk, a heron. |
| **Stone** | Stony Rise | grey `#8c8f8a` | a split stone block | A rocky hill with a small quarry face, cut blocks and a cart track. |
| **Honey** | Clover Meadow | honey gold `#e3a32b` on clover pink and green | a honey pot | Rolling clover and wildflowers, a row of straw beehives (skeps), a low fence. |
| **Oil** | Olive Grove | silver-green `#9aa86d` on dry earth `#c9a874` | an olive sprig with a drop | Terraced rows of silver-green olive trees, a small stone press, a jar or two. |

Other tiles:

- **Old Town** (the centre tile): a small old market town from above: stone and timber houses with red-tile
  roofs around a square with a well, a market awning or two. It produces nothing.
- **Old Barrow:** a grassy mound with three weathered standing stones and wildflowers. Produces nothing.
- **Uncharted tile:** the back of a tile not yet revealed: thick white morning fog with only faint hints of
  land and treetops beneath.

### Pieces and things

- **The Murk:** a stubborn bank of grey fog that settles on a tile and stops it producing. As a piece it is a
  chunky grey wooden figure carved like a rolling cloud, with a darker base. Grumpy weather, not a monster.
- **Lantern:** a small brass lantern with gold glass, hung on a building. Lit lanterns cast a warm pool of
  light on the tiles around them, visible even in daylight.
- **Path:** a short wooden bar (a plank-and-post track).
- **Hamlet:** a small wooden house with a steep roof and a chimney.
- **Hall:** a long wooden hall with two roof peaks, clearly bigger than the hamlet.
- **Landing:** a small wooden jetty with a mooring post, where river barges stop for the market.
- **The Riverside Market:** striped awnings over plank counters at the river's edge.

## 3. The slots

A **slot** is a named place the app shows art. The file name is the slot name:
`<folder>/<slot>.<ext>`. Sizes are delivered pixels. **Alpha** means a transparent background is required
(check that the corners really are transparent); otherwise the image must be fully opaque.
`<n>` variants are interchangeable pictures of the same land, so the board doesn't repeat itself.

### Pack 1: the board

| Slot | Folder | Size | Format | Alpha | Budget | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `tile.timber.<n>` (n = 1–3) | tiles | 512×592 | webp | yes | 90 KB | Pinewood. See "Hex tiles" below. |
| `tile.reed.<n>` (1–3) | tiles | 512×592 | webp | yes | 90 KB | Reed Marsh. |
| `tile.stone.<n>` (1–3) | tiles | 512×592 | webp | yes | 90 KB | Stony Rise. |
| `tile.honey.<n>` (1–3) | tiles | 512×592 | webp | yes | 90 KB | Clover Meadow. |
| `tile.oil.<n>` (1–3) | tiles | 512×592 | webp | yes | 90 KB | Olive Grove. |
| `tile.oldtown` | tiles | 512×592 | webp | yes | 90 KB | The Old Town. The well sits at the centre, where the app draws no number disc. |
| `tile.barrow` | tiles | 512×592 | webp | yes | 90 KB | Old Barrow. The app draws no disc, but keep the centre simple. |
| `tile.uncharted` | tiles | 512×592 | webp | yes | 90 KB | Back of an unrevealed tile. |
| `fx.fog` | fx | 1024×1024 | webp | yes | 150 KB | **Seamless tiling** morning fog drawn over uncharted tiles. Animated: `drift`. |
| `fx.lantern-light` | fx | 512×592 | webp | yes | 60 KB | Warm glow only, the hex shape with soft edges, laid on tiles lit by a Lantern. Animated: `flicker`. |
| `fx.murk-shadow` | fx | 512×592 | webp | yes | 60 KB | Cool grey fog shadow over the tile under the Murk. |
| `piece.murk` | pieces | 400×400 | webp | yes | 80 KB | The Murk piece, centred, about 70% of the frame. Animated: `float`. |
| `token.disc` | ui | 160×160 | webp | yes | 30 KB | A blank round number disc of cream card or pale wood, centred, filling ~92%. The app writes the number and dots on it, so the middle must be plain and light (`#efe2c2`-ish). |
| `board.surround` | board | 1800×1680 | webp | no | 500 KB | The land and river around the board. Frame `{ w: 900, h: 840 }` board units, 2 px per unit, board centre at the image centre. See `layout-board.png`. |
| `board.landing` | board | 200×200 | webp | yes | 40 KB | A small wooden jetty, seen from above, pointing up (the app rotates it to face outward). |

**Hex tiles:**

- Pointy-top hexagon, **512 px wide** (flat side to flat side) and **592 px tall** (point to point), centred
  on the canvas. Everything outside the hexagon is transparent. Inside, paint right to the edge with no
  border: the app leaves a thin gap between tiles.
- Seen from above at a slight tilt, like a painted board tile: trees, houses and rocks have a little height.
- The app draws a number disc at the centre, about 30% of the tile's width (see `layout-tile.png`). Keep the
  land's main feature around it, not under it.
- All tiles share the same sun and the same grassy ground tone along their edges, so neighbours sit
  together.

**`board.surround`:** the valley around the board: a broad blue river looping around the bottom and sides,
with reedy banks, and wooded hills along the top, all in the same sunlight. The hexagonal area under the tiles
(see the guide) should be plain earth (`#6b4a2e`, darkened), because the thin gaps between tiles show it.
Leave the six Landing spots marked on the guide as open riverbank: the app places `board.landing` there.

### Pack 2: pieces, icons and cards

| Slot | Folder | Size | Format | Alpha | Budget | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `piece.path` | pieces | viewBox 0 0 60 14 | svg | yes | 12 KB | Lies along a tile edge. **Tinted** (below). |
| `piece.hamlet` | pieces | viewBox 0 0 40 40 | svg | yes | 12 KB | Tinted. |
| `piece.hall` | pieces | viewBox 0 0 48 48 | svg | yes | 12 KB | Tinted. Clearly bigger and grander than the hamlet in silhouette. |
| `piece.lantern` | pieces | viewBox 0 0 20 30 | svg | yes | 12 KB | Brass and gold, **not** tinted (every player's lantern looks the same; the app adds a small colour ring). |
| `icon.<resource>` (timber, reed, stone, honey, oil) | icons | viewBox 0 0 64 64 | svg | yes | 8 KB | Fixed colours from the resource's colour key. Must read at 20 px. |
| `icon.any` | icons | viewBox 0 0 64 64 | svg | yes | 8 KB | "Any resource": the five colour keys as a small fan or wheel. |
| `icon.renown` | icons | viewBox 0 0 64 64 | svg | yes | 8 KB | A gold laurel or rosette. |
| `icon.almanac` | icons | viewBox 0 0 64 64 | svg | yes | 8 KB | A small bound almanac with a sun on its cover. |
| `card.<resource>` (5) | cards | 600×840 | webp | no | 120 KB | The resource itself, close up: a stack of cut timber, a bundle of reeds, a cut stone block, a honey pot with comb, a jar of olive oil with a sprig. Subject in the top 75%; the bottom 25% plainer, because the app writes the name there (see `layout-card.png`). |
| `card.almanac.<id>` (scout, barn-raising, good-harvest, market-day, festival, lantern-oil, charter-seal) | cards | 600×840 | webp | no | 120 KB | A scene for each card (below). Subject in the top 55%; the app lays a parchment panel with the card's text over the bottom 45%. |
| `card.back.resource` | cards | 600×840 | webp | no | 100 KB | A card back: the five resource silhouettes in a repeating pattern on warm green. |
| `card.back.almanac` | cards | 600×840 | webp | no | 100 KB | A card back: a gold sun-and-valley emblem on deep blue with a border of leaves. |
| `card.stall` | cards | 600×360 | webp | no | 80 KB | A market stall front: striped awning across the top 30%, plank counter across the bottom 25%, plain cloth in between where the app writes the trade with icons. |
| `badge.wayfinder` | badges | 512×512 | webp | yes | 60 KB | Title badge for the longest path: a wooden waymarker post with a winding path carved on it. |
| `badge.brightest` | badges | 512×512 | webp | yes | 60 KB | Title badge for the most lanterns: three brass lanterns hung together. |

**Almanac card scenes:**

| Card | Scene |
| --- | --- |
| `scout` | A young scout on a hilltop with a spyglass, looking out over fog lifting from new land. |
| `barn-raising` | Neighbours raising a timber frame together, ropes and ladders, a sunny sky. |
| `good-harvest` | A cart heaped with timber, reeds, honey pots, stone and oil jars, pulled by a happy donkey. |
| `market-day` | The Riverside Market bustling: striped awnings, a barge at the landing, bunting without letters. |
| `festival` | A village dance in the Old Town's square, musicians by the well, garlands overhead. |
| `lantern-oil` | A hand filling a brass lantern from a small jar of golden olive oil. |
| `charter-seal` | A parchment charter with a heavy gold wax seal, on a desk by a window. No writing on the parchment, only wavy lines. |

**Tinted SVG pieces:** fill the player-colour parts with `currentColor`, so the same piece works for every
player. Do shading with fixed black or white at low opacity on top (for example
`fill="#000" fill-opacity=".25"` for the shadow side, white at low opacity for a bevel highlight), so it reads
as painted wood in all six player colours: `#c63b2f`, `#2f6db3`, `#f1ede2`, `#e8862a`, `#7a4c9e`, `#34343a`.
Give each piece a thin dark rim (`#2a2018`) so it stands out on the bright board. Show all six colours in the
contact sheet.

**All SVG:** a `viewBox` and no `width`/`height` on the root; no `<script>`, `<style>`, `<image>`,
`<foreignObject>`, event attributes, fonts, text or external links. Prefix every `id` with the slot, dots
turned to dashes (for example `piece-hamlet-roof`).

### Pack 3: screens and the app

| Slot | Folder | Size | Format | Alpha | Budget | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `tv.backdrop` | screens | 1920×1080 | webp | no | 450 KB | Behind the TV's game screen: a warm wooden tabletop, softly lit, with a little texture. Plain where `layout-tv.png` puts the board and panels. |
| `tv.lobby` | screens | 1920×1080 | webp | no | 450 KB | Key art for the lobby: the valley in morning sun, the Old Town by the river, fog lifting from the hills beyond, families with carts setting out along new paths. Keep the left 40% calm: the app puts the room code and QR there. |
| `tv.victory` | screens | 1920×1080 | webp | no | 450 KB | A celebration in the Old Town's square: garlands, bunting without letters, a crowd cheering, confetti. Centre calm for the results card. |
| `tv.murk` | screens | 1920×1080 | webp | yes | 300 KB | Overlay for the moment the Murk rolls in: grey fog creeping in from all four edges, the middle 60% clear. Animated: `drift`. |
| `phone.backdrop` | screens | 1080×1920 | webp | no | 250 KB | A subtle dark walnut wood texture. Text sits on it everywhere, so keep contrast low. |
| `ui.grain` | ui | 512×512 | png | yes | 300 KB | Seamless, very subtle paper or wood grain overlay (alpha at most 10%). |
| `app.icon` | ui | 1024×1024 | png | no | 1900 KB | App icon master: one painted hex tile of meadow with a small wooden house on it, on a warm blue background. Key art inside the centre 80% circle (maskable safe zone). |

## 4. Making the files

- **Painted art:** WebP, lossy quality 78–85, sRGB, 8-bit. Alpha quality at least 90 where there's
  transparency. Re-encode anything over budget.
- **Generation sizes:** your image tool makes a few sizes (for example 1024×1024, 1536×1024, 1024×1536).
  Generate at the closest aspect ratio, crop to the exact ratio, then resize with Lanczos. Never stretch, and
  never upscale more than 2×. Record the generated size in `sourceSize`.
- **Hex tiles:** generate the land square (1024×1024), crop the centre to 887×1024, resize to 512×592, then
  apply an exact pointy-top hexagon mask with a 1 px anti-aliased edge. Write the mask code once and reuse it
  for every tile so they line up.
- **Transparency:** ask the generator for a transparent background. If it can't, generate on flat magenta
  `#ff00ff` and key it out with soft edges.
- **Glows and fog:** best made as grey-on-black images, then turned into the fog or gold colour in code with
  alpha from brightness. Procedural glows (radial gradients plus noise) are fine.
- **Tiling textures:** prove they're seamless by tiling 2×2 in the contact sheet.
- **Same-group layers** (the hex tiles and `fx.lantern-light`/`fx.murk-shadow`) share one canvas size so they
  stack exactly.
- Measure sizes, bytes and hashes with code. Never type them by hand.

## 5. Animation

The app animates with CSS transforms and opacity only, and switches it all off for people who prefer reduced
motion. Don't deliver GIFs, sprite sheets, Lottie or video. Describe motion in the manifest with one preset:

| Preset | Parameters | Use it for |
| --- | --- | --- |
| `drift` | `distance` (px at 1×), `durationMs`, `direction` `"left"`/`"right"`, `wrap` (true needs seamless art) | fog |
| `flicker` | `durationMs`, `intensity` 0–0.3 | lantern light |
| `pulse` | `durationMs`, `scale` (e.g. 1.06) | glows, badges |
| `float` | `durationMs`, `distance` (px at 1×) | the Murk |
| `sway` | `durationMs`, `degrees`, `pivot` `[x, y]` (0–1 of the image) | hanging things |
| `parallax` | `depth` 0–1 | layered screens |
| `blink` | `everyMs`, `overlay` (slot of the overlay frame) | optional |

## 6. The manifest

`incoming/<pack-id>/manifest.json`, exactly this shape:

```json
{
  "schema": "hearthvale-asset-pack/1",
  "pack": {
    "id": "hearthvale-1",
    "skin": "hearthvale",
    "version": "1.0.0",
    "created": "YYYY-MM-DD",
    "generator": "the image model you used",
    "notes": "Anything the reviewer should know."
  },
  "assets": [
    {
      "slot": "tile.reed.2",
      "file": "tiles/tile.reed.2.webp",
      "type": "image/webp",
      "width": 512,
      "height": 592,
      "bytes": 61234,
      "sha256": "…",
      "alpha": true,
      "sourceSize": [1024, 1024],
      "alt": "Shallow pools among tall reed beds, with a plank boardwalk and a heron.",
      "frame": null,
      "z": 0,
      "tint": null,
      "animation": null,
      "notes": ""
    }
  ]
}
```

- `slot`: exactly as in `packs/slots.json`.
- `file`: the path inside the pack folder.
- `type`: `image/webp`, `image/png` or `image/svg+xml`.
- `width`, `height`: measured pixels; for SVG, the viewBox size.
- `bytes`, `sha256`: measured.
- `alpha`: whether the file has real transparency.
- `sourceSize`: the generated size before crop and resize, or `null` (SVG, procedural).
- `alt`: one plain sentence for screen readers. Don't start with "Image of".
- `frame`: `{ "w": 900, "h": 840 }` for `board.surround`, otherwise `null`.
- `z`: stacking within the board: surround 0, tiles 10, `fx.lantern-light` 20, `fx.murk-shadow` 21,
  `fx.fog` 22, pieces 30, `piece.murk` 40. Otherwise 0.
- `tint`: `"currentColor"` for tinted pieces, otherwise `null`.
- `animation`: `null`, or `{ "preset": "…", …parameters }`.
- `notes`: free text, for example a known weakness.

## 7. The pack folder

```
incoming/<pack-id>/
  manifest.json
  README.md          what's in the pack, what's missing and why, choices to check, slots you'd like added
  PROMPTS.md         the generation prompt for each slot, so it can be redone
  contact-sheet.jpg  every asset on #33271c, labelled with its slot (labels only here)
  tiles/ fx/ pieces/ ui/ board/ icons/ cards/ badges/ screens/
```

The pack id is `hearthvale-<n>`. **Never reuse a pack id**, even for a redo: take the next free number (look
in `public/packs/index.json` and `docs/asset-pack/packs/`).

Each pack stands alone: its manifest lists only what's in it. The app keeps the built-in art for any slot no
pack fills, so a partial pack is fine. Don't pad a pack with weak work: leave a slot out and say why in the
README.

## 8. Checking and delivering

1. `npm run pack:check -- incoming/<pack-id>`. Fix everything it reports. Warnings need a reason in the
   README.
2. `npm run pack:ingest -- incoming/<pack-id>`.
3. `npm test` and `npm run build`. Both must pass.
4. Commit on a branch named `art/<pack-id>` and open a pull request titled `Art pack <pack-id>: <what>`.
   In the description: the contact sheet, the checker's output, and the README's "choices to check" and
   "slots you'd like added".
5. Change nothing outside `incoming/`, `public/packs/` and `docs/asset-pack/packs/` (the ingest script writes
   the last two). If you think code or `slots.json` should change, say so in the PR instead.

## 9. Final check before each pack

- [ ] It matches the approved style test: painted terrain, wooden pieces, the same sunlight and palette.
- [ ] Each resource is told apart by colour **and** by shape, even in greyscale (check the contact sheet in
      greyscale).
- [ ] No text, letters or numbers in any image, apart from the contact sheet labels.
- [ ] Hex tiles line up when placed side by side (show a 7-tile cluster in the contact sheet).
- [ ] Nothing important sits under the number disc, the card text areas or the TV's panels.
- [ ] Small things read small: tokens and icons at 20–32 px, pieces at board size.
- [ ] Nothing is a copy or close imitation of a published game's tiles, cards, pieces or board.
- [ ] The checker passed, and tests and build passed.
