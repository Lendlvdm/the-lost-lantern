# Codex prompt template: a redo or new slots

Use this for any later pack: redoing pictures that don't work, or art for slots a Claude session has just
added to `packs/slots.json`. Fill in the angle-bracket parts, then paste everything below the line into Codex
on the game's repo, `main` branch.

Before using it for **new** slots, check that they're already in `packs/slots.json` and in
`docs/asset-pack/brief.md` §3 (a Claude session adds both in one PR). Codex doesn't add slots.

---

Read `docs/asset-pack/brief.md` in full again, then `packs/slots.json` and `docs/asset-pack/reference/`.
Everything in the brief still applies: style, palette, formats, budgets, manifest, checks and delivery.

Make **one pack** with the next free id (`hearthvale-<n>`: look in `public/packs/index.json` and
`docs/asset-pack/packs/`). It holds only these slots:

## `<slot>` (<size>, <format>, <opaque or transparent>)

- **Now** (for a redo): <what's wrong with the current picture, in plain words>
- **Should be:** <what to show; what to keep out>
- **Must read at:** <smallest size it's shown at>

<repeat for each slot>

In `README.md`, say which slots are redos (they replace an earlier pack's picture in the same skin) and which
are new. In the contact sheet, show each new picture next to the one it replaces (for redos) or next to its
neighbours on screen (for new slots).

Then follow brief §8: check, ingest, test, build, branch `art/hearthvale-<n>`, pull request.
