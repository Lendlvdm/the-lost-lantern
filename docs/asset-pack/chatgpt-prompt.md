# Prompt: high-fidelity art pack for The Lost Lantern

Copy everything below the line into ChatGPT, and attach the 7 files in `docs/asset-pack/attach/` to the same message.

---

You are the art director and production artist for **The Lost Lantern**, a D&D one-shot played with a web app (a PWA). The Dungeon Master runs it from a laptop, players use phones, and a TV shows the map and story to the table. The app's art is currently simple flat vector shapes. Your job is to produce a **high-fidelity art pack in the same style**, plus the data the app needs to place and animate it, delivered as **zip files** that a coding agent (Claude Code) will ingest and wire into the repository.

I've attached:

- Six images. Look at them closely before you start:
  - `1-places.jpg`: the header scene, the map in three acts, the tower and the items.
  - `2-faces.jpg`: the five characters.
  - `3-heroes.jpg`: the 12 hero cards.
  - `4-tv.jpg`: how art appears on the TV.
  - `5-layout-map.jpg` and `6-layout-scene.jpg`: **layout guides** with coordinate grids, showing what the app draws on top and what gets cropped. Treat them as binding.
- `7-project-files.zip`, with the project files below. Unzip it with your Python tool and read them:
  - `src/campaigns/lost-lantern/art.ts`: the current SVG art (scene, map, tower, shard, faces) with exact coordinates.
  - `src/campaigns/lost-lantern/index.ts`: acts, map labels, items, handouts and endings (the story text).
  - `src/campaigns/lost-lantern/dm.ts` and `dm-tools.ts`: the DM's secret and the monsters. **Spoilers**: art made from these must be marked as DM-only (see Visibility).
  - `src/world/rules.js` (`HEROES`): the 12 heroes, with their colours.
  - `src/styles/artifact.css`: the colour variables and the original design notes at the top.

If a later chat in this project loses these files, ask me to attach them again rather than guessing.

## 1. How you'll work

Work in stages and stop for my approval after each one:

1. **Style test** (no zip). Make three pieces: `face.bram.portrait`, `item.shard`, and a 1000×700 crop-test of `map.base`. Show them next to the matching reference renders and explain in 3–5 bullets how you kept the style. Wait for my go-ahead.
2. **Batch 1 (priority 1)**: zip `lost-lantern-assets-1.zip`.
3. **Batch 2 (priority 2)**: zip `lost-lantern-assets-2.zip`.
4. **Batch 3 (priority 3)**, if I ask for it.

Each zip stands alone: its own `manifest.json` lists only what's inside it. The app keeps the current vector art for any slot a pack doesn't fill, so partial packs are fine. Don't pad a batch with weak work: leave a slot out and say why in the pack README.

Use your Python tool to resize, convert, check and zip files. Never hand-write sizes, byte counts or hashes: measure them.

## 2. Style bible

The look comes from the original design notes. Keep it, but raise the craft.

- **Voice:** a fairy-tale night adventure for new players, warm and a little spooky.
- **Idea:** a storybook map unrolled by lantern light, with fog lifting as the party walks on.
- **Shape language (keep it):** flat, geometric, cut-paper storybook.
  - Pines are triangles, split into a lit side and a shadow side.
  - Cottages are simple boxes with steep gabled roofs and square, warm-yellow windows.
  - Characters have round heads, simple dot eyes, and bell- or triangle-shaped bodies. Their proportions are friendly and slightly chibi.
  - No outlines. Shapes are separated by value and colour.
- **What "high fidelity" adds:**
  - Gouache or cut-paper texture and fine paper grain.
  - Soft brush edges, gentle ambient occlusion and layered depth.
  - Richer materials: bark, thatch, mossy stone, feathers, cloth.
  - Volumetric mist, and warm lantern light falling off into cool moonlight.
  - The silhouettes, proportions and colours must still read as the same characters and places as the references.
- **Never:**
  - Photorealism, 3D-render gloss, anime, or heavy black line art.
  - Lettering or text of any kind, UI, watermarks or signatures.
  - Gore. Anything frightening should be eerie, not horrifying.
- **Palette:** use these as the anchors. Shades in between are fine. No colours that fight them.

| Role | Hex |
| --- | --- |
| Night sky, top to bottom | `#08130f` → `#1e3b33` |
| Ground, deep fen green | `#14302a`, `#102520`, `#0b1a16`, `#1c3a35` → `#21402f` |
| Pines (lit / shadow) | `#33735a` / `#285c47`, far trees `#1c3d34` |
| Mist | `#cfd8d4`, `#b9c4bf` |
| Lantern gold (the accent) | `#ffc94a`, `#ffd76a`, `#ffe08a`, flame core `#fff6c8`, brass `#c9973a` / `#8a6424` |
| Ember (danger) | `#ff8a3d`, `#d9661f` |
| River | `#3f6f78`, `#6aa0a6` |
| Fen water and reeds | `#1f4a46`, `#1a3833`, `#6f8a52` |
| Stone | `#4b5752`, `#66756f`, `#3c4a43` |
| Roofs | `#5a4426`, `#6e542f`, `#7a5a32` |
| Morwen and the tower's dark | `#2c2438`, `#1b1607` |
| Moon | `#f3ecd0`, `#ddd3ae` |
| App panels (for how art sits on screen) | background `#0e1d1a`, panel `#15291f`, border `#2c4a3f`, text `#eef2ea` |

- **Lighting:** it's night in every act except **Dawn** (act 5) and the *Morwen helped* ending, which are warm sunrise. The key light is always a lantern (gold), with cool moonlight as the rim light. The Grey Mist is cold and slightly luminous.
- **Canon** (match the reference renders):
  - **Old Bram:** elderly lantern-keeper. Round, warm-skinned face (`#e2b58f`), short grey hair (`#b9b6ac`) and a big white beard (`#eceae2`). Holds a small glowing lantern. Gentle and sad.
  - **Snik:** young goblin. Round green face (`#8fb456`, ears `#7fa04a`), long pointed ears, big pale-yellow eyes, two little teeth. Cheeky.
  - **Pip:** fox. Orange triangular face with a white muzzle, black nose, one orange ear and **one white ear**. Curious.
  - **Cinder:** raven. Black-purple body, a single bright gold eye, sharp grey beak. Watchful and a little lonely.
  - **Morwen Vell:** about 34. Pale face, brown hair, a **black feather cloak** with spiky feathered shoulders. She's hurt, not evil: guarded and tired, never a cackling villain.
  - **The Hearthlantern:** a brass lantern with a gold glass body and a teardrop flame, on a stone post in the village square.
  - **The Ember Shard:** a faceted gold-orange crystal chip that glows like a torch.
  - **The crooked tower:** a leaning grey stone tower of four floors with a dark purple roof and one gold window at the top. It stands in the Hollow Fen among black pools and reeds.
  - **The Pale Whisper** (DM-only): a spirit of cold and forgetting that first appears as Morwen's shadow on the wall, far too large and smiling. Then it peels off the wall as a tall, hovering shape of grey fog, with a smooth, smiling face, long cold fingers and frost at its edges. Eerie, not gory.
  - **Silver-eyed wolves:** grey forest wolves with glowing silver eyes.
  - **Goblins:** Snik's kin. Ragged, mischievous, small.
  - **Animated armour:** an empty, dented knight's suit with a faint glow inside the helm.
- **Heroes:** each hero's colour is their accent (cloak, trim or background). Keep faces readable at 48 px.

| Hero (slug) | Who | Accent | Notes |
| --- | --- | --- | --- |
| Maren Holt (`maren-holt`) | Human Fighter | `#8a3b2a` | Sword and shield, protects everyone. Arm-wrestling champion. |
| Grug Ashfoot (`grug-ashfoot`) | Half-orc Barbarian | `#6b3d1f` | Big, gentle miller with an axe and flour on his sleeves. |
| Tess Quickfingers (`tess-quickfingers`) | Halfling Rogue | `#3c3a5c` | Daggers and a hood, carrying a "borrowed" festival prize. |
| Faelin Ashwood (`faelin-ashwood`) | Wood Elf Ranger | `#2f5a3a` | Bow, scout of the Mistwood edge. |
| Brother Odo (`brother-odo`) | Dwarf Life Cleric | `#9a6a14` | Healer, sun symbol, Bram's oldest friend. |
| Seraphine Vale (`seraphine-vale`) | Dragonborn Paladin | `#7a2e45` | Holy warrior with a shield, sworn to protect Thornwick. |
| Pemberton Fizzlewick (`pemberton-fizzlewick`) | Gnome Wizard | `#2c4a7a` | Spellbook, spectacles, fragile. |
| Ember (`ember`) | Tiefling Sorcerer | `#a3401c` | Fire in the palm. Lights the festival fireworks. |
| Wren Blackthorn (`wren-blackthorn`) | Half-elf Warlock | `#3a2a4f` | Fey pact: an eye motif and leaves. |
| Lark Merriweather (`lark-merriweather`) | Half-elf Bard | `#8c5a1e` | Fiddle player in the festival band. |
| Moss (`moss`) | Human Druid | `#3f6b2a` | Forest-edge hermit who talks to birds. Leaves and staff. |
| Sister Juniper (`sister-juniper`) | Human Monk | `#5a5a2a` | Simple robes, bare hands, calm. |

## 3. The slots

A **slot** is a named place the app shows art. Use the slot name exactly as the file name: `<folder>/<slot>.<ext>`. Sizes are the delivered pixel sizes. Unless it says otherwise, sizes are 2× the app's coordinate frame.

**Alpha** means a transparent background is required. Check that the corners really are transparent.

### Priority 1: the core look

| Slot | Folder | Size | Format | Alpha | Notes |
| --- | --- | --- | --- | --- | --- |
| `scene.sky` | scene | 2400×1120 | webp | no | Sky only: gradient, stars, moon at (1010,110) in the 1200×560 frame. Keep the title safe zone calm (see guide). |
| `scene.far` | scene | 2400×1120 | webp | yes | Far hills and pines along the horizon, y ≈ 270–420. |
| `scene.village` | scene | 2400×1120 | webp | yes | Cottages, ground and the Hearthlantern post centred at x=600 (post base y≈512, lantern ≈ y280–362). |
| `scene.glow` | scene | 2400×1120 | webp | yes | The lantern's warm glow only, centred on the lantern. Animated: `flicker`. |
| `scene.mist` | scene | 3600×1120 | webp | yes | Low mist bands, y ≈ 330–520, **seamless left-to-right** so it can loop. Animated: `drift`. |
| `scene.front` | scene | 2400×1120 | webp | yes | Dark foreground ground lip, y ≥ 470. Optional framing grass. |
| `map.base` | map | 2000×1400 | webp | no | The map **without** road, token, labels, town, tower or compass. Follow the zones in the map guide: fen band y 0–200 (pools, reeds), dense pine forest y 200–560, clearing for the town around (500,615), river from the top right down the right side, a hollow (clearing) near (700,315). **Paint no road.** The app draws the road, its gold trail and the token on top along the guide's path, so leave the path area readable (slightly clearer ground is fine). |
| `map.fog.forest` | map | 2000×1400 | webp | yes | Thick, soft Grey Mist over the forest zone (y 230–530). Fades out at Act II. |
| `map.fog.fen` | map | 2000×1400 | webp | yes | Mist over the fen zone (y 0–200). Fades out at Act III. |
| `map.fog.veil` | map | 2000×1400 | webp | yes | A thin veil over everything outside the town. Fades out at Dawn. |
| `map.town` | map | 400×320 | webp | yes | Thornwick from above at map scale: 5–6 cottages with lit windows. Anchored bottom-centre at (500,655), 200 units wide. |
| `map.tower` | map | 160×260 | webp | yes | The crooked tower at map scale. Anchored bottom-centre at (480,128), 50 units wide. |
| `tower.cutaway` | tower | 640×800 | webp | no | Cut-away drawing of the four floors, standing on an island among black pools. Bottom to top: (1) the front door with the animated armour, and rough outer walls with good handholds; (2) Morwen's rooms, a cosy, lonely home with one cup, one plate, hanging herbs, books and a second-floor window; (3) winding stairs with Cinder perched on them; (4) the round top room, with gold light behind its door. There's no map room. No labels. |
| `tower.fog` | tower | 640×800 | webp | yes | Mist hiding the tower until it's revealed (the app fades it out). |
| `tower.glow` | tower | 640×800 | webp | yes | Glow of the top window only. Animated: `flicker`. |
| `face.<id>.portrait` | faces | 1200×900 | webp | no | For `bram`, `snik`, `pip`, `cinder`, `morwen`. Head and shoulders on a dark green vignette (`#1a3229` centre). The face sits in the upper-middle third (it gets cropped to 4:3 and to a wide TV card). |
| `face.<id>.avatar` | faces | 256×256 | webp | no | The same character, head only, centred and filling a **circle** (the corners will be masked). Must read at 40 px. |
| `face.<id>.silhouette` | faces | 1200×900 | webp | yes | One flat shape in `#2c4a3f`, the character's outline, shown before they're met. |
| `item.shard` | items | 1024×1024 | webp | yes | The Ember Shard, centred, about 60% of the frame. |
| `item.shard.glow` | items | 1024×1024 | webp | yes | Its glow only. Animated: `pulse`. |

### Priority 2: people, places, endings

| Slot | Folder | Size | Format | Alpha | Notes |
| --- | --- | --- | --- | --- | --- |
| `hero.<slug>.portrait` | heroes | 900×1200 | webp | no | All 12 heroes, waist-up, with their accent colour in the background. Face in the upper third. |
| `hero.<slug>.token` | heroes | 256×256 | webp | no | Head-and-shoulders in a circle-safe frame, with an accent-coloured ring. Must read at 32 px. |
| `paper.parchment` | paper | 1024×1024 | webp | no | **Seamless tiling** warm parchment (`#e9d9a6` to `#d8c28a`), subtle fibres, no stains near the centre. Background of the hymn and diary cards. |
| `handout.diary` | paper | 1600×1000 | webp | no | Morwen's diary: an open page with a feather and a pressed leaf at the edges, plus a **blank writing area**. Give its position as `textBox`, because the app sets the text in HTML. |
| `item.hymn` | items | 1024×1024 | webp | yes | The Keeper's Hymn: a small rolled song sheet tied with gold ribbon. |
| `monster.<key>.token` | monsters | 256×256 | webp | no | For `goblin`, `wolf`, `armour`, `whisper`, `morwen`. Circle-safe, used in the fight list. |
| `monster.<key>.portrait` | monsters | 1600×900 | webp | no | Optional TV card when a fight starts. |
| `act.<n>.backdrop` | acts | 1920×1080 | webp | no | `act.1.backdrop` the festival square with the lights going out. `act.2.backdrop` deep Mistwood. `act.3.backdrop` the Hollow Fen and tower. `act.4.backdrop` the round top room, with the Hearthlantern in the middle and its flame shrunk to a candle. No Whisper, and no oversized shadow. `act.5.backdrop` dawn over the forest. Keep the centre 60% darker and calm: cards sit on top. |
| `ending.<id>` | endings | 1920×1080 | webp | no | For `helped`, `fought`, `fell`, as described in `index.ts`. Keep the centre calm. |

### Priority 3: polish

| Slot | Folder | Size | Format | Alpha | Notes |
| --- | --- | --- | --- | --- | --- |
| `map.token` | ui | viewBox 0 0 64 64 | svg | yes | The party's lantern token, a gold coin with a flame. Single colour plus gold. |
| `map.compass` | ui | viewBox 0 0 120 140 | svg | yes | Gold compass rose (the "N" is drawn by the app, so leave it out). |
| `ui.d20` | ui | viewBox 0 0 100 100 | svg | yes | A flat d20 for the roll pop-up, with no number (the app writes it). |
| `ui.grain` | ui | 512×512 | png | yes | Seamless, very subtle paper-grain overlay (alpha ≤ 10%). |
| `app.icon` | ui | 1024×1024 | png | no | App icon master: the Hearthlantern on the night green, with **maskable safe zone** (key art inside the centre 80% circle). |
| `scene.village.blink` / `face.cinder.blink` | (as base) | as base | webp | yes | Optional overlay frames for a `blink` animation (closed eyes) aligned exactly to the base image. |

## 4. Formats and quality

- **Painted art:** WebP. Lossy quality 80–85, `method=6`, sRGB, 8-bit. Keep alpha quality ≥ 90 where there's transparency.
- **Vector (P3 UI):** SVG with a `viewBox` and no `width`/`height`. No embedded rasters, no fonts, no `<style>` blocks, no scripts. Prefix any `id` with the slot (for example `map-token-glow`) so it can't clash on the page.
- **Tiling textures:** prove they're seamless by tiling 2×2 in the contact sheet.
- **Size budgets.** The app precaches everything for offline play, so these matter. Anything over budget must be re-encoded smaller.

| Kind | Budget per file |
| --- | --- |
| Full-frame art (scene, map, backdrops, endings, portraits ≥ 1200 px) | ≤ 600 KB |
| Faces, hero portraits, tower, items | ≤ 300 KB |
| Avatars, tokens, SVGs | ≤ 60 KB |
| Any file | hard cap 1.9 MB |
| A whole pack | ≤ 25 MB |

- **Generating at the right size:** image generation outputs only a few sizes (for example 1024×1024, 1536×1024, 1024×1536).
  - Generate at the closest aspect ratio, crop to the exact ratio, then resize with Lanczos.
  - Never stretch, and don't upscale more than 2×.
  - Record the generated size in `sourceSize`.
- **Transparent layers:** if the generator can't give real transparency, generate on flat **magenta `#ff00ff`** (the palette has none) and key it out in Python with soft edges.
- **Mist and glow layers:** best made as grey-on-black luminance images, then converted in Python to the mist or gold colour, with alpha taken from luminance. You may also build glows procedurally (radial gradients plus noise) in Python.
- **Alignment:** layers of the same group (`scene.*`, `tower.*`, `item.shard*`, blink overlays) share the same canvas size, so they stack exactly with no offsets.

## 5. Animation

The app animates with CSS transforms and opacity only, and turns every animation off for people who prefer reduced motion. So **don't** deliver GIFs, sprite sheets, Lottie or video. Instead, split moving parts into their own layer (as in the slot list) and describe the motion in the manifest with one of these presets:

| Preset | Parameters | Use it for |
| --- | --- | --- |
| `drift` | `distance` (frame units), `durationMs`, `direction` `"left"`/`"right"`, `wrap` (true needs a seamless layer) | mist bands |
| `flicker` | `durationMs`, `intensity` 0–0.3 | lantern and window glows |
| `pulse` | `durationMs`, `scale` (e.g. 1.06) | the shard's glow, the token glow |
| `float` | `durationMs`, `distance` (px at 1×) | Cinder, the Whisper's wisps |
| `sway` | `durationMs`, `degrees`, `pivot` `[x, y]` (0–1 of the image) | a hanging lantern, a cloak edge |
| `parallax` | `depth` 0–1 (0 = still, 1 = most movement) | scene layers: sky 0, far 0.2, mist 0.4, village 0.6, front 1 |
| `blink` | `everyMs`, `overlay` (slot of the closed-eyes overlay) | Cinder, optional |

Act changes are handled by the code: the fog layers fade out and the token walks the road. Set fog layers' `animation` to a slow `drift` and the app adds the fade.

## 6. Visibility (spoilers)

Every asset gets a `visibility`:

- `public`: shown from the start (scene, map, heroes, paper, UI).
- `on-reveal`: shown only once the DM reveals it (faces, items, handout, tower, act backdrops, endings).
- `dm`: never sent to players or the TV until the DM uses it in play. Use this for **all `monster.whisper.*`**, and for anything that shows the Whisper or Morwen's backstory (the mill fire).

## 7. The manifest

Put `manifest.json` at the root of every zip, exactly in this shape:

```json
{
  "schema": "thornwick-asset-pack/1",
  "pack": {
    "id": "lost-lantern-assets-1",
    "version": "1.0.0",
    "campaign": "lost-lantern",
    "created": "2026-12-09",
    "generator": "ChatGPT image generation (name the model)",
    "notes": "Anything I should know."
  },
  "assets": [
    {
      "slot": "map.tower",
      "file": "map/map.tower.webp",
      "type": "image/webp",
      "width": 160,
      "height": 260,
      "bytes": 18342,
      "sha256": "…",
      "alpha": true,
      "sourceSize": [1024, 1536],
      "visibility": "on-reveal",
      "alt": "A crooked grey stone tower leaning in the fen, one gold window lit at the top.",
      "frame": { "w": 1000, "h": 700 },
      "anchor": { "x": 480, "y": 128, "origin": "bottom-center", "w": 50 },
      "z": 30,
      "animation": null,
      "textBox": null,
      "notes": ""
    }
  ]
}
```

Fields:

- `slot`: exactly as listed in section 3, with the `<id>`/`<slug>`/`<key>`/`<n>` filled in.
- `file`: the path inside the zip.
- `type`: `image/webp`, `image/png` or `image/svg+xml`.
- `width` and `height`: measured pixels. For SVG, use the viewBox size.
- `bytes` and `sha256`: measured.
- `alpha`: whether the file has real transparency.
- `sourceSize`: the generated size before crop and resize, or `null`.
- `visibility`: see section 6.
- `alt`: one plain sentence describing the image for screen readers. Don't start it with "Image of".
- `frame`: the coordinate space the asset is placed in.
  - Map layers use `{ "w": 1000, "h": 700 }`.
  - Scene layers use `{ "w": 1200, "h": 560 }`.
  - Tower layers use `{ "w": 320, "h": 400 }`.
  - Otherwise `null`.
- `anchor`: only for placed layers (`map.town`, `map.tower`). Gives the position in frame units, which point of the image sits there (`bottom-center`, `center` or `top-left`), and the drawn width in frame units. Otherwise `null`.
- `z`: stacking order within its group. Use these:
  - Scene: sky 0, far 10, glow 20, village 30, mist 40, front 50.
  - Map: base 0, town 20, tower 30, fog.forest 60, fog.fen 61, fog.veil 62.
- `animation`: `null`, or `{ "preset": "…", …parameters }`.
- `textBox`: for `handout.diary`, the blank writing area as `{ "x": %, "y": %, "w": %, "h": % }` of the image. Otherwise `null`.
- `notes`: free text, for example a known weakness.

## 8. What goes in each zip

```
lost-lantern-assets-1/
  manifest.json
  README.md          what's in the pack, what's missing and why, and any choices I should check
  PROMPTS.md         the generation prompt used for each slot (so it can be redone)
  contact-sheet.jpg  every asset on a dark #0e1d1a background, labelled with its slot (labels only here)
  scene/ map/ tower/ faces/ items/ paper/ heroes/ monsters/ acts/ endings/ ui/
```

Name the zip `lost-lantern-assets-<batch>.zip`. Its top folder must have the same name.

Before zipping, run a check script and paste its output in your reply. The script must:

1. Load `manifest.json` and confirm every listed `file` exists, and that there are no files missing from the manifest except README, PROMPTS and the contact sheet.
2. Confirm each image's real size matches `width`/`height` and the slot table.
3. Confirm `alpha` is right: for layers that need it, the corners must be transparent.
4. Confirm the budgets, and that `bytes`/`sha256` match.
5. Confirm every `slot` name is valid and appears only once.
6. Confirm layers in the same group share one canvas size.
7. For SVGs, confirm there's no `<script>`, `<style>`, `<image>`, `width`/`height` on the root, or un-prefixed `id`.

Then give me the zip to download.

## 9. Final check before each batch

- [ ] It looks like the reference renders, only richer: same shapes, palette and characters.
- [ ] No text in any image, apart from the slot labels on the contact sheet.
- [ ] Map art leaves the road path, labels, town, tower and compass positions to the app.
- [ ] The title safe zone in the scene is calm sky.
- [ ] Faces and tokens read at small sizes.
- [ ] Spoilers are marked `dm`.
- [ ] Validation passed and the zip opens with the structure above.
