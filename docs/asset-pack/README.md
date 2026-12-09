# Art packs

How richer art gets made outside the repo and brought in.

## Making a pack

1. Pull the repo so your local copy has this folder.
2. In ChatGPT, start a **Project** (so the files and instructions carry over between chats), then in a new chat:
   - paste [chatgpt-prompt.md](chatgpt-prompt.md), everything below its line;
   - attach the 7 files in [attach/](attach/): six reference images and `7-project-files.zip` (the source files the prompt mentions).
   - `5-layout-map.jpg` and `6-layout-scene.jpg` are coordinate guides. The app draws the road, labels, token, town glow and compass on top of the map at those exact positions, so new art has to leave room for them.
   - [reference/](reference/) has every render separately at higher resolution, if ChatGPT asks for a closer look.
   - If you change the story or art in the code, rebuild `7-project-files.zip` from the files listed in the prompt.
3. Approve the style test, then let it make batch 1 (the core look), batch 2 (heroes, monsters, backdrops, endings) and, if you like, batch 3 (polish).
4. Each batch comes back as `lost-lantern-assets-<n>.zip`, with a `manifest.json` that says what every file is for.

## Bringing a pack in

Give the zip to Claude Code, either by attaching it to the chat or by committing it to a branch under `incoming/`. Then ask it to ingest the pack. It will:

- check the manifest (sizes, hashes, budgets, valid slots, spoiler levels) and report anything wrong before touching the app;
- copy the files into the campaign's assets;
- wire each slot in place of the current vector art, keeping the vector version as the fallback for any slot a pack doesn't fill;
- add the animations described in the manifest (all off for people who prefer reduced motion);
- keep `dm` art out of what phones and the TV load;
- extend the offline cache to the new image types and check the bundle size;
- run the tests and show you screenshots of every screen before anything goes live.

Packs can arrive one at a time and in any order.
