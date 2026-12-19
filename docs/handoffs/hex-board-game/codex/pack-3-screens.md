# Codex prompt: pack 3, screens and the app icon

Paste everything below the line into Codex on the game's repo, `main` branch, once pack 2 is merged.

---

Packs `hearthvale-1` and `hearthvale-2` are in the app. Notes to carry into this pack: <PASTE NOTES OR WRITE "none">.

Read `docs/asset-pack/brief.md` in full again, then `packs/slots.json` and `docs/asset-pack/reference/`
(especially `layout-tv.png` and `tv-vector.png`).

Make **pack `hearthvale-3`**: every slot in brief §3 "Pack 3: screens and the app": `tv.backdrop`, `tv.lobby`,
`tv.victory`, `tv.murk`, `phone.backdrop`, `ui.grain` and `app.icon`.

In the contact sheet, besides every asset, show:
- `tv.backdrop` with the regions from `layout-tv.png` drawn over it;
- `tv.lobby` with a plain box where the room code and QR go;
- `tv.murk` over `tv.backdrop`;
- `ui.grain` tiled 2×2 at 4× contrast so the seams would show;
- `app.icon` at 512, 192 and 48 px, with the maskable circle drawn over the 512 one.

Then follow brief §8: check, ingest, test, build, branch `art/hearthvale-3`, pull request.
