# Codex prompt: pack 0, the style test

Paste everything below the line into Codex on the game's repo, `main` branch. This pack sets the look for
every later pack, so take time over the review.

---

Read `docs/asset-pack/brief.md` in full (especially §2, the style bible), then `packs/slots.json`, and look at
every image in `docs/asset-pack/reference/`.

This is a **style test**, not a pack. Make four pieces so I can approve the look before the real packs:

1. `tile.reed.1`: a Reed Marsh hex tile, 512×592, transparent outside the hexagon, made with the hex mask
   method in brief §4.
2. `tile.oldtown`: the Old Town tile, with the well at its centre.
3. `card.honey`: the Honey resource card, 600×840.
4. `piece.hamlet`: the tinted SVG hamlet, to show how the wooden pieces will look.

Then make `contact-sheet.jpg` on `#33271c` showing:
- the two tiles side by side as neighbours, with a plain cream number disc drawn on the reed tile where the
  app puts it (see `layout-tile.png`);
- the hamlet on the reed tile at board size (about 26 px wide) and large, in all six player colours;
- the card at full size and at 120 px wide;
- the tiles again in greyscale.

Put everything in `docs/asset-pack/style-test/` (not `incoming/`, and don't run the ingest script). Commit on
a branch named `art/style-test` and open a pull request with the contact sheet in the description and 3 to 5
bullets on the choices you made (painting technique, light, palette, how the pieces read as wood) and what
you'd change for the full packs. Keep it the genre's look without copying any published game's art.

Stop there and wait for my go-ahead. If you can't generate images in this environment, say so and stop
without making anything.
