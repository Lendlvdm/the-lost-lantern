# Rework 1: the Pale Whisper and the Act IV room

Paste everything below the line into the same ChatGPT project that made packs 1–3. Attach `7-project-files.zip` again only if it asks: the files haven't changed.

---

Thank you, packs 1–3 are in the app and look right. Three images need redoing, because the brief was corrected after you started: section 2 now describes the Pale Whisper and the tower's top room the way the DM guide does (`src/campaigns/lost-lantern/dm.ts`, Act III and Act IV). Everything else in the brief still applies: style, palette, formats, budgets, manifest, validation and zip layout.

Make **one zip, `lost-lantern-assets-4.zip`**, containing only these three slots. Each one replaces the matching slot from pack 2.

## 1. `monster.whisper.portrait` (1600×900, webp, opaque, visibility `dm`)

What's wrong: the face is a blank egg with no features, and it hovers in a forest. In the guide it's in the tower's top room, and it smiles.

What it should be, from the guide:
- "Her shadow on the wall is far too large, and it is smiling."
- "The shadow peels off the wall: a tall shape of grey fog with a smooth, smiling face and long, cold fingers."

Show:
- **Where:** the round stone room at the top of the crooked tower, at night.
- **Its body:** a tall, hovering shape of grey fog tearing free of the curved wall. Part of it is still a flat, too-large shadow on the stones.
- **Its face:** smooth, pale and featureless except for a thin, calm, unsettling **smile**.
- **Its hands:** long, cold fingers reaching out, with frost spreading on the floor and wall where it touches.
- **Light:** the Hearthlantern's candle-small flame on the floor gives the only warm light, low in the frame.
- **Keep out:** no Morwen, and no heroes.

Keep it eerie, not gory or terrifying: this is for new players. The same storybook, cut-paper style as the other monsters. No text.

## 2. `monster.whisper.token` (256×256, webp, opaque, visibility `dm`)

The same Whisper, head and shoulders: the smooth smiling face and a hint of the long fingers, in the circle-safe framing of the other monster tokens. It must read at 32 px: the smile should still be visible.

## 3. `act.4.backdrop` (1920×1080, webp, opaque, visibility `on-reveal`)

What's wrong: the room is square with roof beams, and the lantern sits on a side table.

What it should be, from the guide: "The Hearthlantern stands in the middle of a round room, its flame shrunk to a candle."

Show:
- **The room:** the **round** top room of the crooked tower. Curved stone walls, one arched window with the night outside, and simple floor stones.
- **The lantern:** in the **middle of the floor**, its flame no bigger than a candle. Put it slightly below the centre and keep it small, because story cards sit over the centre on the TV. The room should read even with the centre covered.
- **Keep out:** no Morwen, no Whisper, and no oversized shadow. This backdrop shows before the reveal.
- **Mood:** dim, cold and quiet. The lantern is the only warm light.

## Delivery

- Same manifest shape and fields as before. `pack.id` is `lost-lantern-assets-4`, `version` is `1.0.0`. Measure `bytes` and `sha256`.
- Keep the budgets: portraits and backdrops ≤ 600 KB, tokens ≤ 60 KB.
- `README.md` should list the three slots and say they replace pack 2's.
- Include a `contact-sheet.jpg` showing each new image next to the pack 2 version, with the token at 32 px.
- Run the same validation script and paste its output, then give me the zip.
