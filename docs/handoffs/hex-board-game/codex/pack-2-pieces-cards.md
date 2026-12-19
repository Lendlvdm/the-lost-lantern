# Codex prompt: pack 2, pieces, icons and cards

Paste everything below the line into Codex on the game's repo, `main` branch, once pack 1 is merged.

---

Pack `mistwood-1` is in the app. Notes on it, to carry into this pack: <PASTE NOTES OR WRITE "none">.

Read `docs/asset-pack/brief.md` in full again, then `packs/slots.json` and `docs/asset-pack/reference/`.
Look at pack 1's art in `public/packs/mistwood-1/` so the new pieces sit on those tiles.

Make **pack `mistwood-2`**: every slot in brief §3 "Pack 2: pieces, icons and cards":

- SVG: `piece.path`, `piece.hamlet`, `piece.hall`, `piece.lantern`, `icon.timber`, `icon.reed`, `icon.stone`,
  `icon.honey`, `icon.glowmoss`, `icon.any`, `icon.renown`, `icon.almanac`;
- cards: `card.timber`, `card.reed`, `card.stone`, `card.honey`, `card.glowmoss`, the seven
  `card.almanac.<id>`, `card.back.resource`, `card.back.almanac`, `card.stall`;
- badges: `badge.wayfinder`, `badge.brightest`.

You may reuse `card.honey` from the style test if it still fits.

In the contact sheet, besides every asset, show:
- each tinted piece in all six player colours, on a pack 1 tile, at board size (a hamlet about 26 px wide);
- every icon at 64, 32 and 20 px, and again in greyscale;
- a hand of five resource cards fanned at phone size (about 90 px wide each);
- an almanac card with a plain parchment panel over its bottom 45%, as the app will draw it.

Then follow brief §8: check, ingest, test, build, branch `art/mistwood-2`, pull request.
