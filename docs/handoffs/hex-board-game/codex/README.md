# Codex art packs: how to run them

OpenAI Codex makes the game's painted art. It works inside the game's repo: it generates the pictures,
writes a pack with a `manifest.json`, runs the repo's checker and ingest script, and opens a pull request.
You review the contact sheet in the PR and merge.

The build session copies this folder into the game's repo as `docs/asset-pack/` (milestone M5 in
[../HANDOFF.md](../HANDOFF.md)), and adds what Codex needs to see: `packs/slots.json`, the checker
(`npm run pack:check`, `npm run pack:ingest`), and the reference renders in `docs/asset-pack/reference/`.
**Don't start Codex before M5 is merged:** without those it has nothing to check against.

## The files

| File | What it is |
| --- | --- |
| [brief.md](brief.md) | The standing brief: style, palette, every slot, formats, budgets, the manifest, checks and delivery. Codex reads it from the repo; you don't paste it. |
| [pack-0-style-test.md](pack-0-style-test.md) | Four pieces that set the look (painted tiles, a card, a wooden piece). Not ingested. |
| [pack-1-board.md](pack-1-board.md) | `hearthvale-1`: tiles, fog, the Murk, the number disc, the surround, landings. |
| [pack-2-pieces-cards.md](pack-2-pieces-cards.md) | `hearthvale-2`: pieces, icons, resource and Almanac cards, market stall, title badges. |
| [pack-3-screens.md](pack-3-screens.md) | `hearthvale-3`: TV backdrop, lobby, victory, the Murk overlay, phone backdrop, grain, app icon. |
| [pack-update-template.md](pack-update-template.md) | For redos and for new slots later. |

## Running a pack

1. Open Codex on the game's repo at `main` (a Codex cloud task, or the Codex CLI in a local clone).
2. Paste everything below the line of the pack's prompt. Fill in the `<PASTE NOTES…>` part with what you
   want changed from the last pack, or "none".
3. Codex works on a branch `art/<pack-id>` and opens a PR. Look at:
   - the contact sheet (painted terrain, wooden pieces, warm daylight, and not a copy of any published game?);
   - the checker output (no errors);
   - the README's "choices to check" and "slots you'd like added".
4. Merge, or comment and ask Codex to fix it on the same branch. Once a pack is merged, its id is used for
   good; a later redo is a new pack (use the update template).
5. Run them in order: 0, then 1, 2, 3. Each prompt asks for the last one's notes.

If Codex says it can't generate images in its environment, try the other surface (cloud task or CLI), or tell
the build session: it can't make painted art itself, but the game stays fully playable with its built-in
vector art.

## What Codex may and may not change

- **May:** add files under `incoming/`, and run `pack:ingest`, which writes `public/packs/<pack-id>/`,
  `public/packs/index.json` and `docs/asset-pack/packs/<pack-id>/`.
- **May not:** change code, tests, `packs/slots.json` or the brief. It asks for those in the PR, and a Claude
  session makes them.

## Budget

A full skin (packs 1 to 3) is about 60 slots and around 7 MB, well inside Cloudflare's static asset limits.
Phones fetch only what their screen shows; the TV fetches the board and screens.
