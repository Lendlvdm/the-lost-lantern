# Working in the Lost Lantern repo: a short brief for Adam

You've been added as a collaborator on **Lendlvdm/the-lost-lantern**, the code for the Lost Lantern table app (the DM screen, the TV and the players' phones). This page explains what you can do there, how to ask for changes, and how to make one yourself.

## Start here

1. **`review.md`** (in the repo's top folder, next to this page): your site brief checked against the app, item by item. Section F lists the decisions waiting for you.
2. **`docs/dm-manual.md`** and **`docs/user-manual.md`**: how to run a game with the app. The DM manual covers running the game, the guide and fights, and gives the adventure away; in the app it opens from the DM screen's **⋯** menu. The user manual covers setting up, the phones, the TV and saving, with no spoilers: it's the one players see in the app under **? Help**.
3. **The open issues** ([Issues](https://github.com/Lendlvdm/the-lost-lantern/issues)): the owner has already opened #3 to #24 from the review. They cover the spoiler bugs, the Part B items that aren't done, the code behind Part A, the five clashes in section E and the battle map. Part A's text (the DM-, SHOP-, GEAR-, FACE- and MAP- IDs) is left for you.

## What you can and can't do

- **You can:** read everything, open issues, comment, add labels, and close issues. You can also make a change yourself, on a branch linked to an issue, and open a pull request for it (see [Making a change yourself](#making-a-change-yourself)).
- **You can't:** push to `main`, merge a pull request, or create tags. The owner reviews every pull request and merges it. Branches you can push to must start with an issue number, such as `3-offline-storage`; any other branch name is refused. The same applies to your Claude (see below).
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

## Making a change yourself

Optional: an issue on its own is always enough. If you'd rather make a change than describe it, every change still starts from an issue:

1. **Open the issue,** or pick an open one.
2. **Create its branch:** in the issue's right-hand column, under **Development**, click **Create a branch**. Keep the name GitHub suggests: it starts with the issue number (for example `3-offline-storage-downloads-the-dm-files-to-every-device`), which is what lets you push to it. The branch is linked to the issue.
3. **Make the change on that branch.** For a small text change, open the file on GitHub, switch to your branch in the branch menu, and click the pencil. For anything bigger, work on your computer (see [Trying the app](#trying-the-app-optional)), or let your Claude do it.
4. **Open a pull request** into `main`. Write *"Closes #3"* (with the issue's number) in the description, so the issue closes when the pull request is merged.
5. **The owner reviews and merges it.** Answer any comments on the pull request; pushing more to the same branch updates it.

Some tips:
- **One issue, one branch, one pull request.** Small pull requests are quicker to review.
- **Before asking for a review,** run `npm test` and `npm run build` on your computer if you can. Both should pass.
- You can also run the browser tests. Run `npx playwright install chromium` once, then `npm run build` followed by `npm run test:e2e`.
- **Rules and numbers** (hit points, DCs, how many monsters) often drive the app's automatic rules too, not just the guide's text. Issue #15 lists where. If you're not sure, change the text and say so in the pull request.

## Letting your Claude do it

Your Claude can read the repo, write the issues for you, and make changes on issue branches, using your GitHub account. It works with your access, so like you it can push only to branches that start with an issue number, and it can't push to `main` or merge.

**Setting it up:**

1. Accept the collaborator invitation first.
2. Use **Claude Code**, either on your computer or at claude.ai/code. Connect your GitHub account when asked.
3. If Claude says it can't see `Lendlvdm/the-lost-lantern`, tell the owner, who may need to give the Claude GitHub App access to this repo.

**Good things to ask it:**

- *"Turn my site brief into issues, one per change ID, skipping what `review.md` says is already done."* Attach the brief.
- *"Draft the 'Decisions from the review' issue. Ask me each question in section F of `review.md` first."*
- *"Find where the app says the Whisper has 50 hit points, and open an issue to change it to 100."*
- *"Make the change in issue #9 on its branch, `9-…`, and open a pull request."* Create the branch from the issue first (step 2 above) and give Claude its exact name. Claude Code on the web normally works on a branch of its own called `claude/…`, which you can't push to, so tell it to use the issue's branch instead.

**Paste this in at the start so it follows the same rules:**

```text
You're helping me, the Dungeon Master, report changes for the Lost Lantern app
in the private GitHub repo Lendlvdm/the-lost-lantern. I can open issues, and
push to branches whose names start with an issue number (like "3-offline-storage").
I can't push to main or merge: the owner reviews and merges every pull request.
Please:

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
- Only change code when I ask for it, and only for an open issue. Work on that
  issue's branch (its name starts with the issue number); I'll give you the exact
  name. Never push to main or to any other branch, never force-push, and never
  merge.
- Keep each pull request to one issue. Write "Closes #<number>" in its
  description, and say what changed and how you checked it. Run npm test and
  npm run build first; both must pass.
- Show me the title and body of every issue, comment and pull request, and
  the changes before each push, and wait for my OK before posting or pushing.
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

Then open http://localhost:5173/#/dm/lost-lantern in your browser. Anything you change on your copy stays on your computer until you push it. To get a change into the app, open an issue, then either leave it to the owner or push your change to the issue's branch and open a pull request (see [Making a change yourself](#making-a-change-yourself)).

To work on an issue's branch on your computer, after creating it on GitHub:

```bash
git fetch origin
```

```bash
git switch 3-offline-storage-downloads-the-dm-files-to-every-device
```

(Use your branch's name.) When you've committed your change, `git push` sends it to that branch.
