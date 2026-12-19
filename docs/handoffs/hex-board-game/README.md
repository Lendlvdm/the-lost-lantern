# Handoff: a hex board game for a TV and phones

> **Moved.** The live copy is in `Lendlvdm/Boardgame`, folder `docs/handoff/`, with reference code and
> `CLAUDE.md`/`AGENTS.md` for the agents. This copy is no longer updated; use the prompts there.

A handoff from The Lost Lantern's session to the agents that build an original hex-grid trading and
settlement game (working title *Hearthvale*) in **`Lendlvdm/Boardgame`**, hosted on Cloudflare: Claude
Code builds it, Codex reviews and makes the art packs, pi reviews security. They work side by side in Herdr.

| File | For | What it is |
| --- | --- | --- |
| [HANDOFF.md](HANDOFF.md) | Claude | Architecture, decisions, screens, art system, tests, delivery and milestones. |
| [rules-v0.md](rules-v0.md) | Claude and Codex, then you | Starter rules with original names and numbers to tune. Becomes `docs/rules.md`. |
| [cloudflare-hosting.md](cloudflare-hosting.md) | Claude | The Settlr session's Cloudflare notes, kept as written. |
| [codex/](codex/) | Codex and you | The art brief and one prompt per pack. See [codex/README.md](codex/README.md). |

## What you do

1. Open a Herdr workspace on a local clone of `Lendlvdm/Boardgame` with a Claude pane and a Codex pane
   (and pi, for security review later).
2. Paste the **Claude prompt** into the Claude pane and the **Codex prompt** into the Codex pane. Claude starts
   building; Codex reviews the plan meanwhile and sends its findings to Claude with `agent-peer`.
3. Answer Claude's first report: the open decisions (name, setting, domain, rules numbers) with the defaults it
   went ahead with.
4. After milestone M5 (the art system) is merged, give Codex the art prompts in order:
   [codex/README.md](codex/README.md).
5. Connect Cloudflare once (HANDOFF §10.2): Workers & Pages › Create › Import a repository, pick
   `Lendlvdm/Boardgame`, build command `npm run build`, deploy command `npx wrangler deploy`.
6. Before the first deploy, Claude asks pi for a security review of the Worker (HANDOFF §10.3).

## Claude prompt

Paste everything below the line into the Claude pane.

---

You're building an original party board game in this repo (`Lendlvdm/Boardgame`): a hex-grid trading and
settlement game with the board on a TV and each player's private hand on their phone, hosted on Cloudflare
Workers with a Durable Object per room. Codex is in this Herdr workspace too (`agent-peer --list`).

The full handoff is in my repo `Lendlvdm/the-lost-lantern`, folder `docs/handoffs/hex-board-game/`, on the
branch `claude/exciting-dirac-uqphco` (or on `main`, if it has been merged by the time you look).

1. Clone `Lendlvdm/the-lost-lantern` and `Lendlvdm/settlr` next to this repo (read only; don't change them),
   and check out that branch in the first.
2. Copy the whole `docs/handoffs/hex-board-game/` folder into this repo as `docs/handoff/`, and commit it on a
   branch `m0-scaffold`.
3. Read `docs/handoff/README.md`, `HANDOFF.md`, `rules-v0.md` and `cloudflare-hosting.md`, in that order, and
   the files HANDOFF §4 points to in the two other repos.
4. Tell Codex with `agent-peer` that the handoff is in `docs/handoff/` on your branch and pushed, so it can
   review it. Don't wait for its review to start M0; weigh its findings before you start M1, and verify each
   one before acting on it.
5. Reply to me with a short plan for M0, the open decisions from HANDOFF §3 with the defaults you'll use, and
   anything in the handoff that looks wrong or unclear.
6. Then build M0, and carry on through the milestones in HANDOFF §11, reporting to me at the end of each one.

Ground rules: this is an original game, so use only the game's own words (rules-v0 glossary) and never name
or copy any existing game. Don't push to `main`, and open pull requests only when I ask.

## Codex prompt

Paste everything below the line into the Codex pane.

---

Claude is building an original party board game in this repo (`Lendlvdm/Boardgame`): a hex-grid trading and
settlement game with the board on a TV and each player's hand on their phone, on Cloudflare Workers with a
Durable Object per room. You have two jobs, one now and one later.

**Now: review the plan.** Claude will message you (`agent-peer`) when the handoff is in `docs/handoff/` on its
branch. If you don't hear by the time you're ready, run `agent-peer --list` and ask it. Then read
`docs/handoff/HANDOFF.md` and `docs/handoff/rules-v0.md`, and review them for design and correctness:

- rules: gaps, contradictions, unclear timing (what happens when, and who chooses), balance problems in the
  costs, counts and decks, and anything an engine can't decide without asking a human;
- architecture: the message protocol, the move flow in the Durable Object, hidden information in the views,
  reconnects and lost devices, the tests;
- anything that reads as a copy of an existing game rather than an original one.

Leave security review to pi. Send Claude your findings with `agent-peer`, most important first, each with the
section it concerns and a concrete fix. Don't edit files for this review.

**Later: the art packs.** After Claude's milestone M5 is merged, I'll give you the prompts in
`docs/asset-pack/` one at a time (style test first). Don't start any art until I do. Until then you may read
`docs/handoff/codex/brief.md` so you know what's coming, and tell Claude if anything in it won't work with your
image tools.
