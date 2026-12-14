# Handoff 16: the child's drawing and the apprentice badge

Issue #16 added two things the party can find in Morwen's rooms in the tower (Act III):

- **A child's drawing** (`item.drawing`): crayon on old paper, a girl and an old man beside a great glowing lantern, "Me and Bram";
- **An apprentice badge** (`item.badge`): a small brass Keeper's apprentice badge, polished thin. Holding it out during the talk gives one attempt Advantage.

Both are items like the Ember Shard and the Hymn: hidden from the phones and the TV until the DM shows them (the guide step "Morwen's rooms" has a button for each). Until they have pictures of their own they use the item card's plain look, so nothing is broken. This asks ChatGPT for two pictures, in the same project that made the earlier packs.

**After the pack comes back** (for Claude Code, not ChatGPT):
- in `scripts/asset-pack.py`, add `add('item.drawing', 'items', (1024, 1024), 'webp', True, 300 * K)` and `add('item.badge', 'items', (1024, 1024), 'webp', True, 300 * K)` beside `item.hymn`;
- ingest the pack as usual. Items are `on-reveal`: they go into `art-pack-reveal.ts`, and each picture reaches the phones and the TV with its item only once the DM shows it;
- `tests/unit/reveal.test.ts` already checks that no `item.drawing` or `item.badge` art reaches the public view before the DM shows them; it should pass unchanged.

Pack number: this assumes handoff 17 took `lost-lantern-assets-7`. If another handoff has taken 8, use the next free number here and in the manifest.

Paste everything below the line into the ChatGPT project. Attach `7-project-files.zip` again only if it asks.

---

Thank you, the earlier packs are in the app. Two new item pictures are needed.

Make **one zip, `lost-lantern-assets-8.zip`**, with these two slots. Everything else in the brief still applies: style, palette, formats, manifest, validation and zip layout. Match the existing items (`item.shard`, `item.hymn`) so the new ones sit beside them as the same set.

## `item.drawing` (1024×1024, webp, transparent, visibility `on-reveal`)

A child's drawing: a sheet of old, slightly curled paper with a pin hole at the top, drawn in bright wax crayon by a young girl. On it, a small girl and a tall old man with a white beard stand hand in hand beside a great glowing lantern, with a wobbly sun and a few stars. The paper is a little faded and creased, kept for years. Centred, about 70% of the frame, tilted slightly, on a transparent background, in the same painted style and warm light as `item.shard` and `item.hymn`.

Keep out: readable words (a few crayon scribbles where a caption would be are fine), frightening details.

Budget: ≤ 300 KB.

## `item.badge` (1024×1024, webp, transparent, visibility `on-reveal`)

An apprentice badge: a small round brass badge, worn smooth and polished thin from years of handling, stamped with a simple lantern. It hangs from a short loop of faded ribbon or an old nail. A soft warm glint on the brass. Centred, about 55% of the frame, on a transparent background, in the same painted style and light as `item.shard` and `item.hymn`.

Keep out: readable text on the badge (the lantern alone is enough), frames.

Budget: ≤ 300 KB.

## Delivery

- Manifest as before: `pack.id` is `lost-lantern-assets-8`, `version` is `1.0.0`. Two assets:
  - `slot`: `item.drawing`, `file`: `items/item.drawing.webp`, `type`: `image/webp`, `width`: 1024, `height`: 1024, `alpha`: true, `visibility`: `on-reveal`;
  - `slot`: `item.badge`, `file`: `items/item.badge.webp`, `type`: `image/webp`, `width`: 1024, `height`: 1024, `alpha`: true, `visibility`: `on-reveal`;
  - `alt`: one plain sentence each, such as "A child's crayon drawing of a girl and an old man beside a glowing lantern.";
  - `frame`, `anchor`, `textBox`: `null`; `z`: 0; `animation`: `null`.
- Measure `bytes` and `sha256`.
- `README.md` should say these are new slots, not replacements.
- Include a `contact-sheet.jpg` showing both items beside `item.shard` and `item.hymn`.
- Run the same validation script and paste its output, then give me the zip.
