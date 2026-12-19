# Art brief for Codex: Mistwood Charter asset packs

This is the standing brief for every art pack. Each pack prompt (`pack-0-style-test.md`, `pack-1-board.md`,
and so on) points here. Read all of it before you make anything.

---

You are the art director and production artist for **Mistwood Charter**, an original board game about
settling hex land, trading and building. It's played in one room: a TV shows the shared board and each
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
   - `style/`: painted art from *The Lost Lantern*, the earlier game in the same world. **This is the style
     to match.**
   - `layout-board.png`, `layout-tile.png`, `layout-card.png`, `layout-tv.png`: layout guides with
     coordinates, showing what the app draws on top. Treat them as binding.
   - `tv-vector.png`, `phone-vector.png`: the screens with the built-in art, so you can see where each slot
     shows.
4. Read `docs/rules.md` for what each thing in the game is.
5. Use your image generation tool for painted art. **If you can't generate images here, stop and say so.**
   Don't fake painted art with code. Code is fine for SVG slots, glows, masks, tiling and resizing.

## 2. Style bible

- **Voice:** a warm fairy-tale world at the edge of a misty forest, for families and new players. Cosy, a
  little magical, never grim.
- **Idea:** a storybook map of the Mistwood, cut from paper and lit by lanterns, coming out of the mist piece
  by piece.
- **Shape language** (as the Lost Lantern references):
  - flat, geometric, cut-paper storybook shapes;
  - pines are triangles split into a lit side and a shadow side;
  - cottages are simple boxes with steep gabled roofs and square warm-yellow windows;
  - no outlines: shapes are separated by value and colour.
- **Craft:** gouache or cut-paper texture, fine paper grain, soft brush edges, gentle ambient occlusion,
  layered depth, rich materials (bark, thatch, mossy stone, reeds, honeycomb, cloth).
- **Never:**
  - photorealism, 3D-render gloss, anime, heavy black line art;
  - letters, numbers or text of any kind, UI, watermarks or signatures (the app writes all text);
  - anything that imitates the look, tiles, cards, pieces or box art of an existing board game;
  - gore or anything frightening. The Murk is eerie at most.
- **Light:** the board is late evening: warm lantern light as the key, cool moonlight as the rim. The Grey
  Mist is cold and faintly luminous.

### Palette

Use these as anchors. Shades in between are fine.

| Role | Hex |
| --- | --- |
| Night sky | `#08130f` → `#1e3b33` |
| Ground, deep fen green | `#14302a`, `#102520`, `#0b1a16`, `#1c3a35` → `#21402f` |
| Pines (lit / shadow / far) | `#33735a` / `#285c47` / `#1c3d34` |
| Mist | `#cfd8d4`, `#b9c4bf` |
| Lantern gold (the accent) | `#ffc94a`, `#ffd76a`, `#ffe08a`, flame core `#fff6c8`, brass `#c9973a` / `#8a6424` |
| River | `#3f6f78`, `#6aa0a6` |
| Fen water and reeds | `#1f4a46`, `#1a3833`, `#6f8a52` |
| Stone | `#4b5752`, `#66756f`, `#3c4a43` |
| Roofs and timber | `#5a4426`, `#6e542f`, `#7a5a32` |
| Moon | `#f3ecd0`, `#ddd3ae` |
| App panels | background `#0e1d1a`, panel `#15291f`, border `#2c4a3f`, text `#eef2ea` |

### The five resources and their land

Each resource has a colour key, used on its tiles, card and icon so players tell them apart at a glance,
including colour-blind players (each also has its own silhouette).

| Resource | Land (tile) | Colour key | Icon silhouette | What the land looks like |
| --- | --- | --- | --- | --- |
| **Timber** | Pinewood | pine green `#33735a` with bark brown `#7a5a32` | a stacked pair of logs | Dense cut-paper pines, a woodcutter's stump and axe, a path between trunks. |
| **Reed** | Hollow Fen | reed olive `#6f8a52` on fen water `#1f4a46` | three reeds with a seed head | Dark pools, reed beds, a little boardwalk, fireflies. |
| **Stone** | Stony Rise | slate `#66756f` | a split stone block | Grey rocky hill, a small quarry face, stacked blocks, moss. |
| **Honey** | Clover Meadow | honey gold `#e0a83a` | a honey pot or comb cell | Rolling clover with straw skeps (beehives), wildflowers, a fence. |
| **Glowmoss** | Moss Dell | pale glowing green `#9fe0b8` | a tuft of moss with three glow dots | A hollow of mossy boulders and old roots, the moss glowing softly like lantern fuel. |

Other tiles:

- **Thornwick** (the centre tile): the village from above: 5 or 6 cottages with lit windows around a small
  square, and in the square the **Hearthlantern**, a brass lantern with a gold glass body and a teardrop
  flame on a stone post. It produces nothing; it's the heart of the board.
- **Old Barrow:** a grassy burial mound with three standing stones, quiet and a little mysterious. Produces
  nothing.
- **Misted tile:** the back of an unrevealed tile: thick swirling Grey Mist over a hint of dark forest.

### Pieces and things

- **The Murk:** a low, rolling knot of cold grey mist, about as wide as it is tall, with a slightly brighter
  core and two faint pale lights that could be eyes. It sits on a tile and stops it producing. Eerie, a bit
  sulky, not scary.
- **Lantern:** a small brass hanging lantern with a gold glass body and a teardrop flame, like a tiny
  Hearthlantern. Lit lanterns cast a warm pool of light on the tiles around them.
- **Path:** a short plank-and-stone walkway.
- **Hamlet:** one small cottage with a steep roof and a lit window.
- **Hall:** a bigger timber hall with two roof peaks and a little chimney.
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
| `tile.reed.<n>` (1–3) | tiles | 512×592 | webp | yes | 90 KB | Hollow Fen. |
| `tile.stone.<n>` (1–3) | tiles | 512×592 | webp | yes | 90 KB | Stony Rise. |
| `tile.honey.<n>` (1–3) | tiles | 512×592 | webp | yes | 90 KB | Clover Meadow. |
| `tile.glowmoss.<n>` (1–3) | tiles | 512×592 | webp | yes | 90 KB | Moss Dell. |
| `tile.thornwick` | tiles | 512×592 | webp | yes | 90 KB | The village and the Hearthlantern. The lantern sits at the centre, where the app draws no number disc. |
| `tile.barrow` | tiles | 512×592 | webp | yes | 90 KB | Old Barrow. Nothing at the centre: the app draws no disc, but keep it calm. |
| `tile.misted` | tiles | 512×592 | webp | yes | 90 KB | Back of an unrevealed tile. |
| `fx.mist` | fx | 1024×1024 | webp | yes | 150 KB | **Seamless tiling** mist drawn over misted tiles. Animated: `drift`. |
| `fx.lantern-light` | fx | 512×592 | webp | yes | 60 KB | Warm glow only, the hex shape with soft edges, laid on tiles lit by a Lantern. Animated: `flicker`. |
| `fx.murk-shadow` | fx | 512×592 | webp | yes | 60 KB | Cold grey shadow and frost over the tile under the Murk. |
| `piece.murk` | pieces | 400×400 | webp | yes | 80 KB | The Murk, centred, about 70% of the frame. Animated: `float`. |
| `token.disc` | ui | 160×160 | webp | yes | 30 KB | A blank round number disc of thick paper or pale wood, centred, filling ~92%. The app writes the number and dots on it, so the middle must be plain and light (`#efe6d2`-ish). |
| `board.surround` | board | 1800×1680 | webp | no | 500 KB | The land around the board. Frame `{ w: 900, h: 840 }` board units, 2 px per unit, board centre at the image centre. See `layout-board.png`. |
| `board.landing` | board | 200×200 | webp | yes | 40 KB | A small jetty, seen from above, pointing up (the app rotates it to face outward). |

**Hex tiles:**

- Pointy-top hexagon, **512 px wide** (flat side to flat side) and **592 px tall** (point to point), centred
  on the canvas. Everything outside the hexagon is transparent. Inside, paint right to the edge with no
  border: the app leaves a thin gap between tiles.
- Seen from above at a slight tilt, like the Lost Lantern map: trees, cottages and stones stand up as flat
  cut-paper shapes.
- The app draws a number disc at the centre, about 30% of the tile's width (see `layout-tile.png`). Keep the
  land's main feature around it, not under it.
- All tiles share one light direction (warm from the lower left, moonlight rim from the upper right) and one
  ground tone at their edges, so neighbouring tiles sit together.

**`board.surround`:** the riverbank and forest edge around the board: the Mistwood's dark pines along the
top and sides, a river curving along the bottom with reeds, and mist pooling in the corners. The hexagonal
area under the tiles (see the guide) should be plain dark ground (`#102520`), because the thin gaps between
tiles show it. Leave the six Landing spots marked on the guide as open riverbank: the app places
`board.landing` there.

### Pack 2: pieces, icons and cards

| Slot | Folder | Size | Format | Alpha | Budget | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `piece.path` | pieces | viewBox 0 0 60 14 | svg | yes | 12 KB | Lies along a tile edge. **Tinted** (below). |
| `piece.hamlet` | pieces | viewBox 0 0 40 40 | svg | yes | 12 KB | Tinted. |
| `piece.hall` | pieces | viewBox 0 0 48 48 | svg | yes | 12 KB | Tinted. Clearly bigger and grander than the hamlet in silhouette. |
| `piece.lantern` | pieces | viewBox 0 0 20 30 | svg | yes | 12 KB | Brass and gold, **not** tinted (every player's lantern looks the same; the app adds a small colour ring). |
| `icon.<resource>` (timber, reed, stone, honey, glowmoss) | icons | viewBox 0 0 64 64 | svg | yes | 8 KB | Fixed colours from the resource's colour key. Must read at 20 px. |
| `icon.any` | icons | viewBox 0 0 64 64 | svg | yes | 8 KB | "Any resource": the five colour keys as a small fan or wheel. |
| `icon.renown` | icons | viewBox 0 0 64 64 | svg | yes | 8 KB | A gold laurel or rosette. |
| `icon.almanac` | icons | viewBox 0 0 64 64 | svg | yes | 8 KB | A small bound almanac with a lantern on its cover. |
| `card.<resource>` (5) | cards | 600×840 | webp | no | 120 KB | The resource itself, close up: a stack of timber, a bundle of reeds, a cut stone block, a honeycomb and pot, a basket of glowing moss. Subject in the top 75%; the bottom 25% calm and darker, because the app writes the name there (see `layout-card.png`). |
| `card.almanac.<id>` (scout, barn-raising, good-harvest, market-day, festival, lantern-oil, charter-seal) | cards | 600×840 | webp | no | 120 KB | A scene for each card (below). Subject in the top 55%; the app lays a parchment panel with the card's text over the bottom 45%. |
| `card.back.resource` | cards | 600×840 | webp | no | 100 KB | A card back: a repeating cut-paper pattern of the five resource silhouettes on deep green. |
| `card.back.almanac` | cards | 600×840 | webp | no | 100 KB | A card back: a gold lantern emblem on night green with a border of leaves. |
| `card.stall` | cards | 600×360 | webp | no | 80 KB | A market stall front: striped awning across the top 30%, plank counter across the bottom 25%, calm cloth in between where the app writes the trade with icons. |
| `badge.wayfinder` | badges | 512×512 | webp | yes | 60 KB | Title badge for the longest path: a brass waymarker with a winding path engraved on it. |
| `badge.brightest` | badges | 512×512 | webp | yes | 60 KB | Title badge for the most lanterns: a cluster of three glowing lanterns. |

**Almanac card scenes:**

| Card | Scene |
| --- | --- |
| `scout` | A young scout with a hooded lantern peering into the mist from a tree root, a path just visible ahead. |
| `barn-raising` | Neighbours raising a timber frame together, ropes and ladders, a lantern hung on a post. |
| `good-harvest` | A cart heaped with timber, reeds, honey pots and glowing moss, a happy donkey. |
| `market-day` | The Riverside Market bustling: awnings, a barge at the landing, lanterns on strings. |
| `festival` | A village dance under lantern strings in Thornwick's square, the Hearthlantern bright. |
| `lantern-oil` | A brass oil can pouring a thread of glowing green moss-oil into a lantern. |
| `charter-seal` | A parchment charter with a heavy gold wax seal pressed with a lantern, on a desk by candlelight. No writing on the parchment, only wavy lines. |

**Tinted SVG pieces:** fill the player-colour parts with `currentColor`. Do shading with fixed black or white
at low opacity on top (for example `fill="#000" fill-opacity=".25"`), so the piece reads in all six player
colours: `#d0563b`, `#3f80c4`, `#ece4cf`, `#e39a2d`, `#8d5fb3`, `#d66a98`. Give each piece a thin dark rim
(`#0b1a16`) so it stands out on the board. Show the six colours in the contact sheet.

**All SVG:** a `viewBox` and no `width`/`height` on the root; no `<script>`, `<style>`, `<image>`,
`<foreignObject>`, event attributes, fonts, text or external links. Prefix every `id` with the slot, dots
turned to dashes (for example `piece-hamlet-roof`).

### Pack 3: screens and the app

| Slot | Folder | Size | Format | Alpha | Budget | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `tv.backdrop` | screens | 1920×1080 | webp | no | 450 KB | Behind the TV's game screen: dark Mistwood edges, very calm where `layout-tv.png` puts the board and panels. Mostly darkness and texture. |
| `tv.lobby` | screens | 1920×1080 | webp | no | 450 KB | Key art for the lobby: Thornwick at dusk with the Mistwood beyond, the mist pulling back to show new land, families with lanterns setting out along paths. Keep the left 40% calm and dark: the app puts the room code and QR there. |
| `tv.victory` | screens | 1920×1080 | webp | no | 450 KB | A celebration in Thornwick's square: lantern strings, bunting without letters, fireworks of gold sparks. Centre calm for the results card. |
| `tv.murk` | screens | 1920×1080 | webp | yes | 300 KB | Overlay for the moment the Murk rises: cold grey mist creeping in from all four edges, the middle 60% clear. Animated: `drift`. |
| `phone.backdrop` | screens | 1080×1920 | webp | no | 250 KB | A subtle, dark paper texture with a faint pine silhouette at the bottom. Text sits on it everywhere, so keep contrast low. |
| `ui.grain` | ui | 512×512 | png | yes | 300 KB | Seamless, very subtle paper grain overlay (alpha at most 10%). |
| `app.icon` | ui | 1024×1024 | png | no | 1900 KB | App icon master: a lantern over a single hex tile of glowing land, on night green. Key art inside the centre 80% circle (maskable safe zone). |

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
- **Glows and mist:** best made as grey-on-black images, then turned into the mist or gold colour in code
  with alpha from brightness. Procedural glows (radial gradients plus noise) are fine.
- **Tiling textures:** prove they're seamless by tiling 2×2 in the contact sheet.
- **Same-group layers** (the hex tiles and `fx.lantern-light`/`fx.murk-shadow`) share one canvas size so they
  stack exactly.
- Measure sizes, bytes and hashes with code. Never type them by hand.

## 5. Animation

The app animates with CSS transforms and opacity only, and switches it all off for people who prefer reduced
motion. Don't deliver GIFs, sprite sheets, Lottie or video. Describe motion in the manifest with one preset:

| Preset | Parameters | Use it for |
| --- | --- | --- |
| `drift` | `distance` (px at 1×), `durationMs`, `direction` `"left"`/`"right"`, `wrap` (true needs seamless art) | mist |
| `flicker` | `durationMs`, `intensity` 0–0.3 | lantern light |
| `pulse` | `durationMs`, `scale` (e.g. 1.06) | glows, badges |
| `float` | `durationMs`, `distance` (px at 1×) | the Murk |
| `sway` | `durationMs`, `degrees`, `pivot` `[x, y]` (0–1 of the image) | hanging things |
| `parallax` | `depth` 0–1 | layered screens |
| `blink` | `everyMs`, `overlay` (slot of the overlay frame) | the Murk's eyes, optional |

## 6. The manifest

`incoming/<pack-id>/manifest.json`, exactly this shape:

```json
{
  "schema": "mistwood-asset-pack/1",
  "pack": {
    "id": "mistwood-1",
    "skin": "mistwood",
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
      "alt": "Dark fen pools among reed beds, with a little boardwalk and fireflies.",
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
  `fx.mist` 22, pieces 30, `piece.murk` 40. Otherwise 0.
- `tint`: `"currentColor"` for tinted pieces, otherwise `null`.
- `animation`: `null`, or `{ "preset": "…", …parameters }`.
- `notes`: free text, for example a known weakness.

## 7. The pack folder

```
incoming/<pack-id>/
  manifest.json
  README.md          what's in the pack, what's missing and why, choices to check, slots you'd like added
  PROMPTS.md         the generation prompt for each slot, so it can be redone
  contact-sheet.jpg  every asset on #0e1d1a, labelled with its slot (labels only here)
  tiles/ fx/ pieces/ ui/ board/ icons/ cards/ badges/ screens/
```

The pack id is `mistwood-<n>`. **Never reuse a pack id**, even for a redo: take the next free number (look in
`public/packs/index.json` and `docs/asset-pack/packs/`).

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

- [ ] It looks like the Lost Lantern references: same shapes, palette and storybook craft.
- [ ] Each resource is told apart by colour **and** by shape, even in greyscale (check the contact sheet in
      greyscale).
- [ ] No text, letters or numbers in any image, apart from the contact sheet labels.
- [ ] Hex tiles line up when placed side by side (show a 7-tile cluster in the contact sheet).
- [ ] Nothing important sits under the number disc, the card text areas or the TV's panels.
- [ ] Small things read small: tokens and icons at 20–32 px, pieces at board size.
- [ ] Nothing looks like another board game's tiles, cards or pieces.
- [ ] The checker passed, and tests and build passed.
