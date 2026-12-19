# Codex prompt: pack 0, the style test

Paste everything below the line into Codex (a cloud task or the CLI) on the game's repo, `main` branch.

---

Read `docs/asset-pack/brief.md` in full, then `packs/slots.json`, and look at every image in
`docs/asset-pack/reference/` (start with `reference/style/`).

This is a **style test**, not a pack. Make three pieces so I can approve the look before the real packs:

1. `tile.reed.1`: a Hollow Fen hex tile, 512×592, transparent outside the hexagon, made with the hex mask
   method in brief §4.
2. `tile.thornwick`: the village tile with the Hearthlantern at its centre.
3. `card.honey`: the Honey resource card, 600×840.

Then make `contact-sheet.jpg` on `#0e1d1a` showing:
- the two tiles side by side as neighbours, with a plain number disc drawn on the reed tile where the app puts
  it (see `layout-tile.png`);
- the card at full size and at 120 px wide;
- `reference/style/map.base.webp` and `reference/style/face.bram.portrait.webp` next to them for comparison.

Put everything in `docs/asset-pack/style-test/` (not `incoming/`, and don't run the ingest script). Commit on
a branch named `art/style-test` and open a pull request with the contact sheet in the description and 3 to 5
bullets on how you kept the Lost Lantern style and what you'd change for the full packs.

Stop there and wait for my go-ahead. If you can't generate images in this environment, say so and stop
without making anything.
