# Handoff 15: the wolves' pack leader

Issue #15 rebalanced the numbers. Act II's wolves now come with a **pack leader** (16 hit points), a new monster with the key `leader`. Until it has pictures of its own it borrows the wolf's (`looks: 'wolf'` in `src/campaigns/lost-lantern/dm-tools.ts`), so nothing is broken. Its own token would tell the DM, the TV and the phones which wolf is the leader. This asks ChatGPT for two pictures, in the same project that made packs 1 to 4.

**After the pack comes back** (for Claude Code, not ChatGPT):
- add `leader` to `MONSTERS` in `scripts/asset-pack.py`, so `monster.leader.token` and `monster.leader.portrait` are known slots;
- ingest the pack as usual. The app uses a monster's own pictures as soon as it has them; `looks: 'wolf'` can stay as the fallback;
- check the e2e audit of which DM art the TV and the phones fetch (the wolves' fight in `tests/e2e/run.mjs`): it expects only wolf pictures, so let it allow `leader` too.

Paste everything below the line into the ChatGPT project. Attach `7-project-files.zip` again only if it asks.

---

Thank you, packs 1 to 4 are in the app. Two new pictures are needed, for a new monster.

The silver-eyed wolves of the Mistwood now have a **pack leader**: the biggest of the pack, an old grey wolf with a torn ear and a scarred muzzle, the same silver-white eyes as the others (the Mist is driving them). It must read as one of the same pack as `monster.wolf.*`, only larger and more battered, not as a different kind of creature.

Make **one zip, `lost-lantern-assets-6.zip`**, with these two slots. Everything else in the brief still applies: style, palette, formats, manifest, validation and zip layout.

## `monster.leader.token` (256×256, webp, opaque, visibility `dm`)

A close portrait of the pack leader's head, circle-safe like the other tokens (the app crops it to a circle as small as 36 px). Keep it easy to tell from `monster.wolf.token` at that size: a darker, greyer coat, the torn ear, the scar.

Budget: ≤ 60 KB.

## `monster.leader.portrait` (1600×900, webp, opaque, visibility `dm`)

The pack leader standing at the edge of the Ember Shard's light in the foggy pines, the rest of the pack as dim shapes and silver eyes behind it. Same light and palette as `monster.wolf.portrait`. Shown on the TV when the DM taps *Show on the TV*, and behind the fight's card.

Keep out: text, frames, gore.

Budget: ≤ 600 KB.

## Delivery

- Manifest as before: `pack.id` is `lost-lantern-assets-6`, `version` is `1.0.0`. Two assets:
  - `slot`: `monster.leader.token`, `file`: `monsters/monster.leader.token.webp`, `type`: `image/webp`, `width`: 256, `height`: 256, `alpha`: false, `visibility`: `dm`;
  - `slot`: `monster.leader.portrait`, `file`: `monsters/monster.leader.portrait.webp`, `type`: `image/webp`, `width`: 1600, `height`: 900, `alpha`: false, `visibility`: `dm`;
  - `alt`: one plain sentence each, such as "The pack leader: a big grey wolf with a torn ear and silver eyes.";
  - `frame`, `anchor`, `textBox`: `null`; `z`: 0; `animation`: `null`.
- Measure `bytes` and `sha256`.
- `README.md` should say these are new slots, not replacements.
- Include a `contact-sheet.jpg` showing the token at 256 and at 36 px beside `monster.wolf.token`, and the portrait beside `monster.wolf.portrait`.
- Run the same validation script and paste its output, then give me the zip.
