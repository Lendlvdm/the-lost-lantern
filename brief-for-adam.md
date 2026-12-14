# Working in the Lost Lantern repo: a short brief for Adam

You've been added as a collaborator on **Lendlvdm/the-lost-lantern**, the code for the Lost Lantern table app (the DM screen, the TV and the players' phones). This page explains what you can do there and how to ask for changes.

## Start here

1. **`review.md`** (in the repo's top folder, next to this page): your site brief checked against the app, item by item. Section F lists the decisions waiting for you.
2. **`docs/user-manual.md`**: how to run a game with the app. Players see the same manual in the app under **? Help**.

## What you can and can't do

- **You can:** read everything, open issues, comment, add labels, and close issues.
- **You can't:** push code or create branches or tags. Only the owner can, by design. Every change goes through an issue, and the owner makes it. The same applies to your Claude (see below).
- **Spoilers:** the repo holds the whole adventure, secrets included. Please don't share links or files with your players.

## How to ask for a change

Open one issue per change, so each one can be done and closed on its own. Go to **Issues → New issue** and pick a form:

| Form | Use it for | Label it adds |
|---|---|---|
| **Change to the adventure or the app** | text, numbers, rules, anything new; most of your brief | `enhancement` |
| **Something is wrong** | the app misbehaves or shows something it shouldn't | `bug` |
| **Question or decision** | something to decide or check first | `question` |

The change form asks for the screen and then four boxes:
- **Where:** the act and step, or the file and line.
- **Now:** what it says or does now.
- **Should be:** what it should say or do.
- **Why:** for a rule change, the reason in one line.

Some tips:
- **Title:** start with the brief's ID if there is one, for example *"DM-4.6 Whisper stat block: 100 HP for 6 players"* or *"B-9 Spell DC on hero cards"*.
- **Screenshots help:** paste them straight into a box.
- **Lists of small fixes** can go in one issue as a checklist (`- [ ] item`), ticked off one by one.
- **Something that fits no form:** use **Blank issue**. Add the `documentation` label for changes to the manual or this page.

**For the decisions in `review.md` section F,** open one issue called *"Decisions from the review"* and answer them in a list, numbered to match.

## Letting your Claude do it

Your Claude can read the repo and write the issues for you, using your GitHub account. It works with your access, so it can open and comment on issues but can't change the code, just like you.

**Setting it up:**

1. Accept the collaborator invitation first.
2. Use **Claude Code**, either on your computer or at claude.ai/code. Connect your GitHub account when asked.
3. If Claude says it can't see `Lendlvdm/the-lost-lantern`, tell the owner, who may need to give the Claude GitHub App access to this repo.

**Good things to ask it:**

- *"Turn my site brief into issues, one per change ID, skipping what `review.md` says is already done."* Attach the brief.
- *"Draft the 'Decisions from the review' issue. Ask me each question in section F of `review.md` first."*
- *"Find where the app says the Whisper has 50 hit points, and open an issue to change it to 100."*

**Paste this in at the start so it follows the same rules:**

```text
You're helping me, the Dungeon Master, report changes for the Lost Lantern app
in the private GitHub repo Lendlvdm/the-lost-lantern. I can open issues but
not change code. Please:

- Read review.md and the code to find the exact file and line for each change.
  Quote the current text exactly and link the line with a permalink.
- Search existing issues (open and closed) first. If one already covers it,
  comment there instead of opening a duplicate.
- Open one issue per change. Start the title with the brief's ID if it has one
  (for example "DM-4.6" or "B-9").
- Lay each issue out like the repo's issue forms in .github/ISSUE_TEMPLATE/:
  for a change, the headings "### Where", "### Now", "### Should be" and
  "### Why" (Why only for rule changes), and the form's label (enhancement,
  bug or question).
- Don't edit code, create branches, push, or open pull requests.
- Show me the title and body of every issue or comment and wait for my OK
  before posting it.
- Use British English.
```

## Where the adventure text lives

Useful if you want to point at an exact line. All paths are inside `src/campaigns/lost-lantern/`.

| What | File |
|---|---|
| DM guide (run sheet, read-alouds, rolls, stat blocks) | `guide.ts` |
| One-tap fights, monster numbers, roll requests | `dm-tools.ts` |
| Items, endings, map labels, act captions | `index.ts` |
| Faces in the mist | `art.ts` |

Click any file on GitHub to read it. To link to one line, click its line number, then the **…** button beside it and **Copy permalink**. Paste the link into an issue.

## Trying the app (optional)

The owner can send you the link to the live site. To run it on your own computer, install [Node.js](https://nodejs.org) (version 22 or later) and Git, then run these in a terminal:

```bash
git clone https://github.com/Lendlvdm/the-lost-lantern.git
```

```bash
cd the-lost-lantern
```

```bash
npm ci
```

```bash
npm run dev
```

Then open http://localhost:5173/#/dm/lost-lantern in your browser. Anything you change on your copy stays on your computer. To get a change into the app, open an issue.
