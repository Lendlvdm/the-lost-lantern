# Handoff: a hex board game for a TV and phones

A handoff from The Lost Lantern's session to a fresh Claude Code cloud session that will build an original
hex-grid trading and settlement game (working title *Mistwood Charter*), hosted on Cloudflare, with art
packs made by OpenAI Codex.

| File | For | What it is |
| --- | --- | --- |
| [HANDOFF.md](HANDOFF.md) | The build session | Architecture, decisions, screens, art system, tests, delivery and milestones. |
| [rules-v0.md](rules-v0.md) | The build session, then you | Starter rules with original names and numbers to tune. Becomes `docs/rules.md`. |
| [cloudflare-hosting.md](cloudflare-hosting.md) | The build session | The Settlr session's Cloudflare notes, kept as written. |
| [codex/](codex/) | You and Codex | The art brief and one prompt per pack. See [codex/README.md](codex/README.md). |

## What you do

1. **Make the repo.** Create an empty private GitHub repo, for example `lendlvdm/mistwood-charter` (or ask a
   Claude session to create it for you).
2. **Start a fresh Claude Code cloud session** with that repo selected, and paste the kickoff prompt below.
   The session needs read access to `lendlvdm/the-lost-lantern` and `lendlvdm/settlr`; it asks to attach them.
3. **Answer its first report.** It lists the open decisions (name, setting, domain, rules numbers) with the
   defaults it went ahead with.
4. **After milestone M5 is merged**, start Codex on the art: [codex/README.md](codex/README.md).
5. **Connect Cloudflare once** (HANDOFF §10.2): Workers & Pages › Create › Import a repository, build
   command `npm run build`, deploy command `npx wrangler deploy`.
6. **Before the first deploy,** have pi review the Worker (HANDOFF §10.3).

## Kickoff prompt

Paste everything below the line into the new session.

---

You're building an original party board game in this repo: a hex-grid trading and settlement game with the
board on a TV and each player's private hand on their phone, hosted on Cloudflare Workers with a Durable
Object per room.

The full handoff is in my repo `lendlvdm/the-lost-lantern`, folder `docs/handoffs/hex-board-game/`, on the
branch `claude/exciting-dirac-uqphco` (or on `main`, if it has been merged by the time you look).

1. Attach `lendlvdm/the-lost-lantern` and `lendlvdm/settlr` read-only with `add_repo`, then fetch that branch.
2. Copy the whole `docs/handoffs/hex-board-game/` folder into this repo as `docs/handoff/`.
3. Read `docs/handoff/README.md`, `HANDOFF.md`, `rules-v0.md` and `cloudflare-hosting.md`, in that order, and
   the files HANDOFF §4 points to in the two attached repos.
4. Reply with a short plan for milestone M0, the open decisions from HANDOFF §3 with the defaults you'll use,
   and anything in the handoff that looks wrong or unclear.
5. Then build M0, and carry on through the milestones in HANDOFF §11, reporting at the end of each one.

Ground rules: this is an original game, so use only the game's own words (rules-v0 glossary) and never name
or copy any existing game. Don't push to `main`, and open pull requests only when I ask.
