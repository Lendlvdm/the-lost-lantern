# Codex prompt: pack 1, the board

Paste everything below the line into Codex on the game's repo, `main` branch, after the style test is
approved (and merged or closed).

---

The style test is approved. Apply my notes from its pull request, if any: <PASTE NOTES OR WRITE "none">.

Read `docs/asset-pack/brief.md` in full again, then `packs/slots.json` and `docs/asset-pack/reference/`.

Make **pack `mistwood-1`**: every slot in brief §3 "Pack 1: the board":

- the 15 land tiles (`tile.timber.1`–`3`, `tile.reed.1`–`3`, `tile.stone.1`–`3`, `tile.honey.1`–`3`,
  `tile.glowmoss.1`–`3`), plus `tile.thornwick`, `tile.barrow` and `tile.misted`;
- `fx.mist`, `fx.lantern-light`, `fx.murk-shadow`;
- `piece.murk`, `token.disc`;
- `board.surround` and `board.landing`.

You may reuse your style-test tiles if they still fit; otherwise redo them.

The three variants of each land are the same place on different days: change the arrangement (where the
pines stand, the shape of the pools, which way the fence runs), not the palette or the light.

In the contact sheet, besides every asset, show:
- a 7-tile cluster (one of each land plus Thornwick in the middle), with number discs, `fx.lantern-light` on
  one tile and `fx.murk-shadow` plus `piece.murk` on another;
- `fx.mist` tiled 2×2 over `tile.misted`;
- the cluster again in greyscale;
- `board.surround` with the hex outlines from `layout-board.png` over it.

Then follow brief §8: check, ingest, test, build, branch `art/mistwood-1`, pull request.
