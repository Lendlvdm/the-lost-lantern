# Handoff 17: Widow Tamsin, Hobb Reedly and the potion

Issue #17 added two people the party meets and an item every hero carries:

- **Widow Tamsin** (`face.tamsin`, met in Act I) runs the festival stall where the heroes shop;
- **Hobb Reedly** (`face.hobb`, met in Act II) runs the Fen-Edge Kitchen, the inn where they sleep;
- the **Potion of healing** (`item.potion`), one each from the start.

Until they have pictures of their own, Tamsin and Hobb use the small vector faces in `src/campaigns/lost-lantern/dm-content.ts` and the potion uses the item card's plain look, so nothing is broken. This asks ChatGPT for five pictures, in the same project that made the earlier packs.

**After the pack comes back** (for Claude Code, not ChatGPT):
- in `scripts/asset-pack.py`, add `tamsin` and `hobb` to `FACES` (that makes their `portrait`, `avatar` and `silhouette` slots known; the silhouettes aren't used and needn't be made), and add `add('item.potion', 'items', (1024, 1024), 'webp', True, 300 * K)` beside `item.hymn`;
- ingest the pack as usual. Faces and items are `on-reveal`: they go into `art-pack-reveal.ts`, and each picture reaches the phones and the TV with its face or item only once it is revealed;
- in `tests/unit/content.test.ts`, take `tamsin` and `hobb` out of the faces the art test skips, and in `tests/unit/reveal.test.ts` let the Act I art check allow `face.tamsin.*` and `item.potion` (the potion is shown from the start).

Pack number: this assumes the last pack was `lost-lantern-assets-6` (handoff 15). If another handoff has taken 7, use the next free number here and in the manifest.

Paste everything below the line into the ChatGPT project. Attach `7-project-files.zip` again only if it asks.

---

Thank you, the earlier packs are in the app. Five new pictures are needed: two new faces and one item.

Make **one zip, `lost-lantern-assets-7.zip`**, with these five slots. Everything else in the brief still applies: style, palette, formats, manifest, validation and zip layout. Match the existing faces (`face.bram.*`, `face.snik.*`, `face.pip.*`) so the new ones sit beside them as the same set.

## `face.tamsin.portrait` (1200×900, webp, opaque, visibility `on-reveal`)

Widow Tamsin, an older human woman who runs a festival stall in Thornwick: brisk, kind, sure that nobody should walk into the Mist with empty pockets. Silver-white hair in a bun, a plum-coloured shawl, a warm half-smile. Behind her, softly out of focus, the edge of her stall: rope coils, small red bottles, a string of lantern charms, festival bunting. Head and shoulders on the dark green vignette (`#1a3229` centre), face in the upper-middle third, as in the other face portraits.

Keep out: text, price signs with words, frames.

Budget: ≤ 300 KB.

## `face.tamsin.avatar` (256×256, webp, opaque, visibility `on-reveal`)

The same woman, head only, centred and filling a circle (the corners are masked). Must read at 40 px: the silver bun and the plum shawl are what tell her apart.

Budget: ≤ 60 KB.

## `face.hobb.portrait` (1200×900, webp, opaque, visibility `on-reveal`)

Hobb Reedly, a grumpy middle-aged halfling innkeeper who runs the Fen-Edge Kitchen, an inn on stilts at the edge of the marsh. Brown hair, heavy frowning brows, a stained cream apron over a brown shirt, a ladle in one hand. Behind him, softly out of focus, a low lamp-lit kitchen with reeds and dark water through the window. Grumpy but not unkind: someone who answers questions with questions. Head and shoulders on the same dark green vignette, face in the upper-middle third.

Keep out: text, frames, anything frightening.

Budget: ≤ 300 KB.

## `face.hobb.avatar` (256×256, webp, opaque, visibility `on-reveal`)

The same halfling, head only, centred and filling a circle. Must read at 40 px: the frowning brows and the apron's collar are what tell him apart.

Budget: ≤ 60 KB.

## `item.potion` (1024×1024, webp, transparent, visibility `on-reveal`)

A Potion of healing: a small round glass bottle of glowing red liquid, a cork stopper tied with twine, a faint warm light inside. Centred, about 60% of the frame, on a transparent background, in the same painted style and light as `item.shard` and `item.hymn`.

Keep out: text, labels with words.

Budget: ≤ 300 KB.

## Delivery

- Manifest as before: `pack.id` is `lost-lantern-assets-7`, `version` is `1.0.0`. Five assets:
  - `slot`: `face.tamsin.portrait`, `file`: `faces/face.tamsin.portrait.webp`, `type`: `image/webp`, `width`: 1200, `height`: 900, `alpha`: false, `visibility`: `on-reveal`;
  - `slot`: `face.tamsin.avatar`, `file`: `faces/face.tamsin.avatar.webp`, `type`: `image/webp`, `width`: 256, `height`: 256, `alpha`: false, `visibility`: `on-reveal`;
  - `slot`: `face.hobb.portrait`, `file`: `faces/face.hobb.portrait.webp`, `type`: `image/webp`, `width`: 1200, `height`: 900, `alpha`: false, `visibility`: `on-reveal`;
  - `slot`: `face.hobb.avatar`, `file`: `faces/face.hobb.avatar.webp`, `type`: `image/webp`, `width`: 256, `height`: 256, `alpha`: false, `visibility`: `on-reveal`;
  - `slot`: `item.potion`, `file`: `items/item.potion.webp`, `type`: `image/webp`, `width`: 1024, `height`: 1024, `alpha`: true, `visibility`: `on-reveal`;
  - `alt`: one plain sentence each, such as "Widow Tamsin: an older woman with a silver bun and a plum shawl, smiling.";
  - `frame`, `anchor`, `textBox`: `null`; `z`: 0; `animation`: `null`.
- Measure `bytes` and `sha256`.
- `README.md` should say these are new slots, not replacements.
- Include a `contact-sheet.jpg` showing both portraits beside `face.bram.portrait` and `face.snik.portrait`, both avatars at 256 and at 40 px beside `face.bram.avatar`, and the potion beside `item.shard`.
- Run the same validation script and paste its output, then give me the zip.
