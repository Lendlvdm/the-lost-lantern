# Art packs

How richer art gets made outside the repo and brought in.

## Making a pack

1. Pull the repo so your local copy has this folder.
2. In ChatGPT, start a **Project** (so the files and instructions carry over between chats), then in a new chat:
   - paste [chatgpt-prompt.md](chatgpt-prompt.md), everything below its line;
   - attach the 7 files in [attach/](attach/): six reference images and `7-project-files.zip` (the source files the prompt mentions).
   - `5-layout-map.jpg` and `6-layout-scene.jpg` are coordinate guides. The app draws the road, labels, token, town glow and compass on top of the map at those exact positions, so new art has to leave room for them.
   - [reference/](reference/) has every render separately at higher resolution, if ChatGPT asks for a closer look.
   - If you change the story or art in the code, rebuild `7-project-files.zip` from the files listed in the prompt.
3. Approve the style test, then let it make batch 1 (the core look), batch 2 (heroes, monsters, backdrops, endings) and, if you like, batch 3 (polish).
4. Each batch comes back as `lost-lantern-assets-<n>.zip`, with a `manifest.json` that says what every file is for.

## Bringing a pack in

Give the zip to Claude Code, either by attaching it to the chat or by committing it under `incoming/`. Then ask it to ingest the pack. Or do it yourself (needs Python 3 with Pillow):

```bash
python3 -I scripts/asset-pack.py check incoming/lost-lantern-assets-4.zip
```

```bash
python3 -I scripts/asset-pack.py ingest incoming/lost-lantern-assets-4.zip
```

`check` reads the pack as data only and reports anything wrong: unknown slots, wrong sizes or transparency, hashes that don't match, files over budget, unsafe SVG, and monster art not marked DM-only. `ingest` refuses a pack that fails the check. Otherwise it:

- copies each file to `src/campaigns/<campaign>/art/<slot>.<ext>`. DM-only art goes to `art/dm/dm.<slot>.<ext>`;
- records every slot in `art/packs.json` (a later pack replaces the same slot from an earlier one);
- regenerates `art-pack.ts` (public art, in every phone's download), `art-pack-reveal.ts` (faces, items, handouts, endings and the tower, imported only by `dm-content.ts`: the DM's device sends each picture with its thing once revealed) and `art-pack-dm.ts` (DM-only art, imported only by the DM's code). Face silhouettes aren't built in any more (`packs.json` keeps them);
- regenerates the app icons from `app.icon`.

Then run `npm test`, `npm run build` and `npm run test:e2e`.

Once a pack is ingested, delete its zip from `incoming/`: everything the app needs is in `art/`, and `art/packs.json` records which pack each slot came from. Keep the zips (and their contact sheets, which show DM-only art) somewhere private if you want them.

## How the art is used

| Art | Where it shows | When |
| --- | --- | --- |
| `scene.*` | Header of the handbook pages, TV waiting screen | Always. The mist drifts, the glow flickers, layers move with scroll (parallax). |
| `map.*` | The map on every screen and the TV | Base, town and fog always. Each fog fades at its act. The tower picture only loads from Act III. |
| `face.*` | Faces in the mist, TV spotlight, TV "People you've met" | Only once revealed: until then the card says *Not discovered yet* over the shared mist. Cinder blinks. The silhouettes aren't used. |
| `item.*`, `paper.*`, `handout.*` | What you carry, handouts, TV spotlight | Once revealed. |
| `tower.cutaway`, `tower.fog`, `tower.glow`, `tower.floor.1`–`tower.floor.4` | The crooked tower section, TV spotlight | Each floor picture travels with its revealed floor; the cut-away, fog and glow arrive once all four floors are revealed. |
| `hero.*` | Hero cards, party lists, the "You are" banner, class sheet header, TV party and rolls, fight lists | Always. |
| `monster.*` (DM-only) | DM: fight list and stat blocks. TV and phones: the token of each monster in a visible fight. TV: a monster's portrait when the DM taps Show on the TV | The DM's device only, until a monster is in a fight the DM hasn't hidden (tokens) or the DM shows it (portrait, TV only). Never precached on phones or the TV. |
| `act.*`, `ending.*` | Behind TV spotlights; endings on the TV and phones | The current act, or the chosen ending. |
| `ui.*`, `app.icon` | d20 behind TV d20 rolls, faint paper grain everywhere, shared mist for undiscovered cards, app icons | Always available. |

Every animation stops for people who ask their device for reduced motion. Any slot without art keeps the original vector art.
