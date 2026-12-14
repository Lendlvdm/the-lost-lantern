# Handoff 9: a "Not discovered yet" card

Issue #9 gave every hidden face, item, handout and the tower one plain placeholder: a misty block with the words *Not discovered yet*. For now the mist is drawn in CSS (`.undiscovered .mist` in `src/styles/app.css`). A painted card would look better beside the painted faces. This asks ChatGPT for one picture, in the same project that made packs 1 to 4.

**After the pack comes back** (for Claude Code, not ChatGPT):
- add the slot to `SLOTS` in `scripts/asset-pack.py`: `add('ui.undiscovered', 'ui', (1200, 900), 'webp', False, 300 * K)`;
- ingest the pack as usual;
- in `src/components/art.ts`, have `undiscovered()` put the picture in its `.mist` span when `c.art['ui.undiscovered']` exists (pass the campaign in), or set it as a CSS variable in `applyArtVars` and use it as the span's background. Keep the CSS mist as the fallback;
- check the placeholder on a phone (Story, Faces) and on the desktop handbook, where it is cropped to 4:3 for faces and the tower and to a square for items and the diary.

Paste everything below the line into the ChatGPT project. Attach `7-project-files.zip` again only if it asks.

---

Thank you, packs 1 to 4 are in the app. One new picture is needed, for a new slot.

The app now hides anything the party hasn't found yet (a face, an item, Morwen's diary, the tower) behind one plain card that says *Not discovered yet*. The app writes those words; the picture is the card's background. It must give nothing away: every hidden thing gets the same card, so it can't hint at who or what is behind it.

Make **one zip, `lost-lantern-assets-5.zip`**, with this one slot. Everything else in the brief still applies: style, palette, formats, manifest, validation and zip layout.

## `ui.undiscovered` (1200×900, webp, opaque, visibility `public`)

Show:
- **Grey-green mist** filling the frame, the same Grey Mist as `map.fog.*` and `tower.fog`: soft, layered, slightly darker at the edges, on the app's dark green (`#15291f` to `#1a3229`).
- **A faint hint of depth**, as if something might be behind the mist, but **nothing recognisable**: no figure, no silhouette, no eyes, no shape of a person, animal, object or building.
- **Calm and even**, with no bright spot. It is cropped to 4:3 (faces, the tower) and to a centred square (items, the diary), and shown as small as 112×84 px on a phone, so keep the interest spread across the whole frame.

Keep out: text, frames or borders (the app draws its own dashed border), and anything that looks like one of the faces, the tower or the diary.

Budget: ≤ 300 KB.

## Delivery

- Manifest as before: `pack.id` is `lost-lantern-assets-5`, `version` is `1.0.0`. One asset:
  - `slot`: `ui.undiscovered`, `file`: `ui/ui.undiscovered.webp`, `type`: `image/webp`, `width`: 1200, `height`: 900, `alpha`: false, `visibility`: `public`;
  - `alt`: `""` is fine (the card's words say what it is), or one plain sentence such as "Grey-green mist with nothing clear behind it.";
  - `frame`, `anchor`, `textBox`: `null`; `z`: 0; `animation`: `null` (or a slow `drift` with `distance` ≤ 12 if you think it helps; the app turns it off for reduced motion).
- Measure `bytes` and `sha256`.
- `README.md` should say this is a new slot, not a replacement.
- Include a `contact-sheet.jpg` showing the picture at 4:3, as a centred square, and at 112×84 px, each with the words *Not discovered yet* laid over the bottom in the app's italic serif.
- Run the same validation script and paste its output, then give me the zip.
