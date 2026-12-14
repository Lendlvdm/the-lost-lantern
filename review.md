# Review against the brief: The Lost Lantern

**For:** Adam (Dungeon Master) · **Brief:** "The Lost Lantern website: brief for Trevor's coding agent", version 1.0 · **Date:** 14 December 2026

**Code reviewed:** the repo **Lendlvdm/the-lost-lantern**, branch `main`, latest commit `52b2a6d` (10 December 2026). All of the repo's other branches are already merged into `main`.

This review follows the brief's own structure: every change ID in Part A, every item in Parts B and C, and every check in Part D.

**Status words used below:**

| Status | Meaning |
|---|---|
| **Done** | Matches the brief. |
| **Partly** | Some of it is there. |
| **Not done** | Nothing yet; the app still has the original. |
| **Different** | The app does the same job a different way. |
| **Clash** | The app has its own rule that contradicts the brief. |
| **No change** | The brief says leave it, and it's still there. |

---

## Summary

| Part | Status |
|---|---|
| **Part A:** the rebalanced adventure | **Not done.** Of 41 change IDs, 0 are done, 9 are partly there, and 6 are "no change" items that are still correct. The app has also added rules of its own, and five of them clash with the rebalance (section E). |
| **Part B:** player fixes | **Mostly done.** 5 done (B-1, B-4, B-8, B-13, B-14), 3 mostly done (B-5, B-6, B-7), 1 done differently (B-3), 2 partly done (B-2, B-12), 1 not done (B-9). |
| **Part C:** battle map | **Not done.** The turn order and the "Your turn" banner, which the brief files under the battle map's Phase 2, already exist. |
| **Part D:** checks | 6 pass, 2 partly pass, 9 fail and 10 can't be run (they need Part A or the battle map). The two most important spoiler checks fail. |

### The brief and the app don't describe the same thing

The brief was written for the old single-page version (`The Lost Lantern.html`, about 1,480 lines, using `window.claude` and `MP`). The app has since been rebuilt as a separate web app with three screens: one for the DM, one for the TV and one for each player's phone. The old page survives only as a reference copy (`ref/the-lost-lantern-artifact.html`).

This changes several of the brief's ground rules (section 0.3):

- **"Keep the shared-table code (`MP`, `window.claude`)":** that code is gone. The DM's device now holds the game and talks to the phones and the TV directly. Everything the brief asks of the shared table (party tracker, table rolls, reveals, enemy HP kept private) is rebuilt on this new design.
- **"Single device must still work, opened as a plain file":** the app is a hosted, installable web app, not a single file. On one device, the **solo handbook** works, and a TV window in the same browser works without internet. Opening the files straight from disk isn't supported.
- **"Original art … inline SVG":** the app now uses picture packs made for it (the prompts are in `docs/asset-pack/`) as well as SVG. The art is original, not official D&D art.
- **Look, British English and accessibility:** kept. Same colours and fonts, 44 px touch targets, labels, focus outlines, reduced motion, plus text-size settings.

### How I checked

- I read the code and the app's user manual (`docs/user-manual.md`, also in the app at `#/help`).
- I built the app and ran its tests: all 58 unit tests pass, and all 80 steps of the end-to-end test pass (a whole session in a browser with a DM, two players and a TV).
- I searched the built files for the brief's spoiler words.
- I didn't test on real phones or tablets, and I didn't take the 390 / 768 / 1366 px screenshots that section 0.4 asks for.

---

## A. Part A: content (the rebalanced adventure)

Where the content lives now:

| Content | File |
|---|---|
| DM guide (a step-by-step run sheet) | `src/campaigns/lost-lantern/guide.ts` |
| One-tap fights, monster numbers, roll requests | `dm-tools.ts` |
| Talk tracker | `src/sync/state.ts` |
| Items, endings, map labels, act captions | `index.ts` |
| Faces | `art.ts` |

### A-1. DM guide

**DM-0: header and running order**

| ID | Status | Notes |
|---|---|---|
| DM-0.1 Running time | **Not done** | The guide no longer has a "Total running time" line at all. The home page and handbook still say "3 to 5 heroes … about 2 hours". |
| DM-0.2 Clock table and "Running behind?" box | **Not done** | |

**DM-1: Act I**

| ID | Status | Notes |
|---|---|---|
| DM-1.1 Act length 40 min | **Not done** | Still 25. |
| DM-1.2 Step list | **Partly** | **Already there:** each player picks their own festival game (one button sends the choice to every phone), and goblins share one initiative roll. **Missing:** 4 goblins, the free first turn, "goblins never hide", Wake Bram (Medicine DC 10), and "make sure a player writes down Bram's message". The old "Set the scene" step is still there. |
| DM-1.3 Three new rolls | **Not done** | No pie contest, riddle or Wake Bram, in the guide or as one-tap roll requests. |
| DM-1.4 Monsters box | **Partly** | Goblins surrender by themselves once half are down, which is 2 of 4, as the brief wants. **Missing:** the count is still players − 1, and there's no "after 3 rounds" rule or free first turn. |
| DM-1.5 | **No change** | The "Running late?" box and the three read-alouds are there. |
| DM-1.6 Healing potions | **Not done** | |
| SHOP-1 Tamsin's stall | **Not done** | No step, price list or "Running late at the stall?" box. |

**DM-2: Act II**

| ID | Status | Notes |
|---|---|---|
| DM-2.1 Act length 40 min | **Not done** | Still 25. |
| DM-2.2 Goal line | **Not done** | |
| DM-2.3 Step list | **Not done** | Still three steps (2, 8 and 15 minutes). No wolf count, Shard option, "Her bird likes cheese" or Fen-Edge Kitchen. |
| DM-2.4 Inn read-aloud | **Not done** | |
| DM-2.5 Rolls | **Partly** | **Already there:** "Sneak past the wolves" is a group check that judges "half or more" by itself, and "Distract the wolves" asks *Who is doing it?*. **Missing:** the new Distract wording, the "Scare them with the Ember Shard" row, and the sneak-failure line. |
| DM-2.6 Monsters box | **Not done** | Still players − 1 wolves (minimum 2), with no pack leader. |
| DM-2.7 Inn "Running late?" box | **Not done** | |
| DM-2.8 "Leads to" line | **Not done** | |

**DM-3: Act III**

| ID | Status | Notes |
|---|---|---|
| DM-3.1 Act length 25 min | **Not done** | Still 30. |
| DM-3.2 Step list | **Not done** | Original steps. No rusty joints, apprentice badge or child's drawing. |
| DM-3.3 Spot the rusty joints | **Not done** | The app's automatic hit rules always use AC 18 for the armour. |
| DM-3.4 Monsters box | **Not done** | |
| DM-3.5 | **No change** | Present. |

**DM-4: Act IV**

| ID | Status | Notes |
|---|---|---|
| DM-4.1 Act length 55 min | **Not done** | Still 35. |
| DM-4.2 Step list | **Partly, with clashes** | **Already there:** (1) Bram's message, the diary and Cinder are one-tap automatic successes in the talk tracker, offered only if the party earned them; (2) between attempts the shadow whispers, using the brief's own line "They're lying. They'll leave you, just like before."; (3) Pip rescuing a fallen hero once (the safety net); (4) Morwen as an ally heals heroes. **Missing:** 3 successes before 3 failures (it's still 2), "ask the quiet players first", "all three wins without rolling", the badge giving advantage, the 15-minute hard stop, the one combined fight without wolves if talking fails, talking her round mid-fight, half damage from everything until the Hymn, and the too-hard / too-easy guidance. **Clashes:** see section E. |
| DM-4.3 Rolls table | **Not done** | Convince Morwen still says 2 and 2. Wave of Forgetting is still 2d8, with no disadvantage effect. No "talk her round mid-fight" row. |
| DM-4.4 Monsters box | **Not done** | The one-tap fight adds a 50-HP Whisper plus 1 wolf per 2 players, and Morwen as a 33-HP cult fanatic. |
| DM-4.5 Two new read-alouds | **Partly** | The app has its own lines for Morwen as the talk goes well or badly, shown on the TV in her name. The brief's two read-alouds aren't there. |
| DM-4.6 Whisper stat block | **Not done** | The old block: 50 HP, "Vulnerable radiant", 1d8+2, 2d8. The automatic damage rules use the same old numbers. |
| DM-4.7 Morwen hostile and ally cards | **Not done** | Morwen is a cult fanatic (AC 13, 33 HP) in both roles, and as an ally she's a normal fighter with hit points. |
| DM-4.8 | **No change** | Present ("On to the ending"). |

**DM-5: Ending**

| ID | Status | Notes |
|---|---|---|
| DM-5.1 | **No change** | 5 minutes. |
| DM-5.2 "The heroes fell" | **Not done** | Original text. |
| DM-5.3 Rewards | **Partly** | The original rewards line. The app records festival **winners** and their prizes, but not "losers get the prize now" or the Crooked Kettle. |
| DM-5.4 After-game questions | **Not done** | The app has its own ending extras instead: each player writes a last moment for their hero, and a keepsake picture. |

### A-2. What you carry

| ID | Status | Notes |
|---|---|---|
| GEAR-0 | **No change** | The Ember Shard and the Keeper's Hymn are unchanged. |
| GEAR-1 Potion card | **Not done** | |
| GEAR-2 Bram's message card | **Not done** | It exists on the DM side only, as an automatic success in the talk tracker. Festival prizes do appear in *What you carry* on the winner's phone. |
| GEAR-3 Tamsin's price list | **Not done** | |

### A-3. Faces in the mist

| ID | Status | Notes |
|---|---|---|
| FACE-1 Hobb Reedly | **Not done** | Faces are still Old Bram, Snik, Pip, Cinder and Morwen. |
| FACE-2 Widow Tamsin | **Not done** | |

### A-4. The map

| ID | Status | Notes |
|---|---|---|
| MAP-1 Inn label | **Not done** | |
| MAP-2 Act captions | **Not done** | Original captions. |

### A-5. Sections with no changes

All unchanged, as the brief asks. The "Choose your hero" numbers, the dice ladder (10 / 13 / 15) and "The secret behind the story" are as before.

### A-6. Number check list

Every row still has its **old** value:

| Where | Old | New | App now |
|---|---|---|---|
| Running time | about 2 hours | about 3 hours, 5 or 6 players | about 2 hours, 3 to 5 |
| Act I / II / III / IV lengths | 25 / 25 / 30 / 35 | 40 / 40 / 25 / 55 | 25 / 25 / 30 / 35 |
| Act I goblins | 1 per player, minus 1 | 4 | 1 per player, minus 1 |
| Goblins surrender | when half are down | when 2 are down, or after 3 rounds | when half are down (automatic) |
| Act II wolves | 1 per player, minus 1 (min 2) | 3 / 4, leader 16 HP | 1 per player, minus 1 (min 2) |
| Armour AC | 18 | 18, or 15 after rusty joints | 18 |
| Inn room / shop money | (new) | 5 sp / 15 gp | none |
| Talking to Morwen | 2 before 2 | 3 before 3 | 2 before 2 |
| Act IV wolves | 1 per 2 players (min 1) | 2, only if Morwen helps | 1 per 2 players (min 1) |
| If talking fails | cult fanatic, then the Whisper | one combined fight, Morwen 22 HP, AC 12 | cult fanatic 33 HP; the Whisper joins her fight, with wolves |
| Whisper HP | 50 (35 / 65) | 100 for 6, 85 for 5 | 50 (35 / 50 / 65) |
| Whisper damage taken | resists cold and necrotic; double radiant | half from everything until the Hymn | resists cold and necrotic; double radiant (automatic) |
| Cold Touch | 6 (1d8+2) | 7 (1d8+3) | 1d8+2 |
| Wave of Forgetting | 9 (2d8) | 10 (3d6) + disadvantage | 2d8 |
| Healing potions | none | 1 each | none |

**Part A is bigger work in the app than the brief expects.** The brief treats Part A as text edits. In the app, many of these numbers also drive automatic rules: monster hit points, how many monsters a fight adds, damage by type, the talk tally, and the order fights arrive in. Each of those needs a code change, not just new text.

---

## B. Part B: player fixes

| ID | Priority | Status | What the app has |
|---|---|---|---|
| **B-1** Phone menu | P1 | **Done** | The brief's "better still" option: phones have four tabs at the bottom (**Me · Table · Story · Book**) instead of the side menu. On a phone the DM has **Guide · Live · Tools**. The end-to-end test checks the larger text size still fits the phone screen. |
| **B-2** DM guide off the player page | P1 | **Partly** | The guide, stat blocks and one-tap fights are in DM-only files, which the player and TV screens never open. **Three gaps:** (1) the DM screen (`#/dm/lost-lantern`) has no password, so anyone who opens that link reads the whole guide (they get their own empty table, not yours); (2) the installed app's offline storage downloads the DM files to every device, phones included, because the rule meant to keep them off phones only matches the DM pictures; (3) the user manual at `#/help`, which players can open from **? Help**, describes the last fight: the Whisper's weakness to radiant, the Hymn, Pip's rescue and the goblins surrendering. |
| **B-3** All 12 heroes playable | P1 | **Different** | All 12 have full sheets: saves, skills, attacks, spells, slots, resource trackers, levels 1 to 20, backstory and personality. A test checks every sheet against its hero card's AC and hit points. The four new sheets use different numbers from your table (see the comparison below). |
| **B-4** Claim opens your sheet | P1 | **Done** | **Play this hero** takes the player to the **Me** tab with their hero on one screen. **Me** is always one tap away at the bottom, and **My sheet** opens the full sheet. The "copy the numbers" line is gone. |
| **B-5** Damage dice | P1 | **Mostly** | Each attack and spell on the phone rolls to-hit and damage in one go, shows every die, and doubles all the dice on a critical hit. Extras (Rage, Sneak Attack, Hunter's Mark, Divine Smite, Hex) add their dice, and area spells like Burning Hands roll once for several targets. **Missing:** players can't type `2d6+3`; plain dice are one at a time. The DM's Quick dice does take `2d6+3`. |
| **B-6** Minus bonus on iPhone | P1 | **Mostly** | The **Me** tab rolls with the bonus taken from the sheet, so nobody types one, and the DM's roll requests fill the bonus in too. **Still there:** the older roller in the **Book** tab has a bonus box that starts at 3 and opens the number keypad. |
| **B-12** DM controls reveals | P1 | **Partly** | See the next table. |
| **B-7** "Your turn" card | P2 | **Mostly** | **Me** has hit points with −5/−1/+1/+5, the hero's best rolls one tap away, and their attacks and healing. In a fight a strip says **Your turn!**, the phone buzzes, one action and one bonus action are enforced and crossed out when used, and a tip says "You get one action and one bonus action each turn". **Missing:** the brief's exact wording on movement, 0 hit points and the potion. AC, speed and initiative aren't together on the card. |
| **B-8** Notes tab | P2 | **Done** | On phones the side tab is hidden and **Notes** is a button in the top bar. The solo handbook still has the side tab. |
| **B-9** Spell DC on hero cards | P2 | **Not done** | Cards still show Armour, Hit points and To hit. |
| **B-10** | P2 | Same as Part A | |
| **B-13** Turn order | P3 | **Done** | Every hero gets an initiative card with their bonus, monsters roll their own, and the fight starts once everyone has rolled. The turn order is on the DM's screen, the TV and a strip on every phone. **End my turn** on the phone moves it on. |
| **B-14** Offline fonts | P3 | **Done** | The fonts are part of the app. |

### B-12 in detail

| Brief item | Status | Notes |
|---|---|---|
| 1. An id and a "revealed" flag for every revealable block, defaulting to its act | **Partly** | Faces, items, handouts and the tower each have one. Items unlock at Act II (after Bram hands them over), as the brief wants. **But** the tower unlocks at **Act III, not Act II**, and map labels have no flag (they follow the act). |
| 2. DM "Reveals" panel with on/off switches and "Act default" | **Partly** | **Tools → What players can see** has on/off for every face, item, handout and the tower, and phones update straight away. **Missing:** map labels, and an **Act default** reset button. |
| 3. "Not discovered yet" placeholder with no hint text | **Not done** | A locked face shows the name with "(not met yet)" and a silhouette. Tower floors stay readable on purpose (a code comment says "locked floors stay readable"), with "Still hidden by mist. You will reach the tower in Act III." |
| 4. Unrevealed text not in the player's copy | **Not done** | Faces, tower floors, Morwen's diary and all three endings are in the files every phone downloads; they're just hidden on screen. |
| 5. Works on one device | **Partly** | Reveals are saved on the DM's device. The solo handbook has its own act setting. |

### B-3: the four sheets in the app compared with your table

| | In the app now | In your brief |
|---|---|---|
| **Seraphine** | Gold dragonborn, **Folk Hero**. STR–CHA 17 10 14 8 12 14. Athletics +5, Persuasion +4, Animal Handling +3, Survival +3. Breath Weapon listed as an attack. Divine Sense has its own tracker. **10 gp** | Acolyte. 17 8 14 10 12 14. Athletics +5, Persuasion +4, Insight +3, Religion +2. **15 gp** |
| **Ember** | Metamagic: Careful and **Quickened** Spell. 15 gp | Careful and **Empowered** Spell. 15 gp |
| **Wren** | **Outlander**. 8 15 13 11 12 17. Wisdom save +3. Deception, Persuasion, Stealth, Survival, Nature, Athletics. Spells: Hex, **Faerie Fire**, Misty Step, **Invisibility** (plus Disguise Self). Book of Shadows cantrips: Guidance, Druidcraft, Light. Light crossbow. **10 gp** | Hermit. 8 14 12 11 14 17. Wisdom save +4. Deception, Arcana, Perception, Stealth, Medicine, Religion. Spells: Hex, Misty Step, **Sleep**, **Charm Person**. Cantrips include Vicious Mockery. **5 gp** |
| **Juniper** | 14 16 13 9 15 11. Religion +1. Quarterstaff and darts. **10 gp** | 15 16 13 11 14 9. Religion +2. Shortsword. **5 gp** |

AC, hit points and attack bonus are the same in both versions and match the hero cards.

Two knock-on effects if you switch to your table:
- Phone attacks are built from the sheets, so they'd follow the change.
- Each hero has "moments" in the guide drawn from the app's backstories. These need checking against any new backgrounds.

---

## C. Part C: the battle map

Nothing of the battle map exists yet. The app deliberately leaves positions to the table: its manual lists "anything that depends on where people are standing: Pack Tactics, who is caught in a cone, opportunity attacks" as things it doesn't track.

| Item | Status | Notes, and what the app already has that could be reused |
|---|---|---|
| C-0 How it's used | **Not done** | The TV screen is the "main screen" the brief describes, and its large scene area could show the map. |
| C-1 Scenes | **Not done** | The app has picture packs and act backdrops, but no top-down fight scenes or grid. |
| C-2 Tokens | **Not done** | Hero portraits, colours and icons exist, and so do monster pictures. Monster health already shows as words (Unhurt, Hurt, **Bloodied**, Barely standing, Down), and enemy HP is never sent to phones. No condition badges. |
| C-3 Moving | **Not done** | Players already send requests that the DM's device checks, so "move my own token" would be one more. Undo already exists for the DM. |
| C-4 Templates | **Not done** | Burning Hands already takes a list of targets tapped by hand, so a template could fill that list in. The list of templates in C-4 would need updating for the app's sheets (Wren has Faerie Fire) and for Seraphine's Breath Weapon (15-ft cone) and Wren's Fey Presence (10-ft cube). |
| C-5 Ruler, range circles, turn order | **Partly** | The turn order and the "Your turn" banner exist (see B-13). No ruler or range circles. |
| C-6 Phone layout | **Not done** | |
| C-7 Data | **Not done** | The brief's documents (`scene/current`, `dm/enemies`) assume the old shared-table code. In the app they'd become part of the game state the DM's device holds, which already strips enemy HP before sending to phones. |
| C-8 Build order | | Phase 2's turn order and "Your turn" banner are done; Phases 1 and 3 aren't. Hiding monsters from players already exists. |
| C-9 Fallback | Still applies | |

---

## D. Part D: the checks

| Check | Result |
|---|---|
| **Spoilers and DM control** | |
| Player files contain no unrevealed spoiler words | **Fail.** Not found: "Pale Whisper" and the Whisper's stat block in the player app's own files. **Found:** "Morwen's diary" (text and title) and all three endings in every phone's download. The manual at `#/help` mentions the Pale Whisper and how to beat it. The DM files come down with the offline storage. "Tamsin", "Hobb", "Hit Points 100" and "Bram's message" don't exist yet. |
| The DM guide only loads for the DM | **Fail.** There's no password on the DM link, and the offline storage copies the DM files to every device. |
| Reveals panel switches every card, floor, item, map label and scene; live; "Act default" | **Partly.** Faces, items, handouts and the tower switch live. No map labels or "Act default". The tower is one switch, not one per floor. |
| Hidden blocks show "Not discovered yet" with no hint | **Fail** (see B-12 item 3). |
| Enemy HP never readable by a player | **Pass.** Phones and the TV get health words only, and a unit test checks this. |
| **Content** | |
| Every A-6 row matches | **Fail** (all old). |
| Clock adds up to 3:00 | **Fail** (no clock table). |
| Act tabs show 40, 40, 25, 55, 5 | **Fail** (25, 25, 30, 35, 5). |
| No "Vulnerable radiant" | **Fail.** |
| Both Morwen cards | **Fail.** |
| New cards: potion, Tamsin's list, Bram's message, Tamsin, Hobb | **Fail.** |
| **Players** | |
| Phone menu doesn't overlap | **Pass** (four bottom tabs). |
| 12 sheets match B-3 and the hero cards | **Partly.** They match the cards, not B-3. |
| Claiming opens the sheet; "My hero" returns to it | **Pass** (the **Me** tab). |
| Dice roll `2d6+3` and show each die; minus bonus on iPhone; bonus starts at 0 | **Partly.** Attacks roll several dice and show each one. `2d6+3` works for the DM only. The Book-tab roller still starts at 3. |
| Notes tab doesn't cover text | **Pass** (in the phone layout). |
| **Battle map** (7 checks) | **Can't run:** not built. |
| **Didn't break** | **Pass.** Notes, party, table rolls, editable sheets, map fog, act buttons (DM only) and keyboard navigation all work, and the 58 unit tests and 80 end-to-end steps pass. Sheets saved by the old single page don't carry over: the app keeps its own saved sheets. |

---

## E. Where the app's own rules clash with the rebalance

The brief says "Don't invent rules or numbers." The app has added several, and these five contradict the rebalance. Each needs a decision before Part A goes in.

| The app does this | The brief says | What needs deciding |
|---|---|---|
| The Whisper takes **double radiant** (that's how players find its weakness), and the Hymn's 2d10 is doubled too. | No radiant weakness. **Half damage from everything** until the Hymn, then normal damage plus 2d10 radiant a turn. | Change the automatic damage rules to match. |
| **The flame:** five lights, one out per round; when all are out, the Whisper attacks with **Advantage**. | No countdown. If nobody sings by round 2, the flame flickers or Morwen gasps the hint. | Keep the countdown as the reminder, keep it without the Advantage, or drop it. |
| **Morwen as an ally** is a normal fighter with 33 hit points. | Morwen as an ally has **no hit points**: at the end of each round she heals 1d8+2 or does 1d10 fire, and takes one blow for a hero. | Rework her into an end-of-round helper. |
| **If talking fails,** the Morwen fight comes first, and the Whisper then joins it **with wolves**. | One combined fight, Morwen (22 HP, AC 12) and the Whisper, **no wolves**. Any hero can talk her round mid-fight. | Change the presets and add the mid-fight talk. |
| **Friends:** Cinder gives the Whisper Disadvantage once; Pip brings a fallen hero back to 1 hit point. | Safety net, **once per game**: Morwen (if she's an ally) or Pip saves a hero about to die. Cinder only counts as a success in the talk. | Keep Cinder's dive or not; how many rescues in total. |

**Additions that fit the brief and could stay as they are:**
- a moment from each hero's backstory, shown only for heroes at the table
- monsters', Morwen's and the shadow's spoken lines
- festival prizes kept by the winners
- automatic group checks
- goblins surrendering at half
- cheers from players' phones
- a keepsake picture and each hero's last moment at the end
- sound on the TV, search, undo, tours and tips, and text size

---

## F. Decisions needed from you

1. **B-3:** keep the app's versions of Seraphine, Ember, Wren and Juniper, or use your table?
2. **Section E:** for each of the five rows, keep the app's version or apply yours?
3. **How private should the DM side be (B-2, B-12)?** The site has no server and no logins. Two choices:
   - a PIN on the DM screen, which stops casual peeking but not a determined player.
   - keeping the guide, the stat blocks and unrevealed text out of the public site completely, which matches "not even in the page source".

   Either way, the manual's DM sections should come out of the players' Help.
4. **Rules questions in the brief:**
   - Wave of Forgetting: "**its** next attack" (stat block, DM-4.6) or "**your** next attack" (rolls table, DM-4.3)?
   - Can a single hero die? B-7 tells players that 3 failed death saves means death, but DM-5.2 says "Don't kill them".
   - Morwen's "once only, takes a blow" (DM-4.7) and the "once per game" safety net (DM-4.2): one rescue or two, and is the trigger "would drop to 0" or "about to die"?
   - DM-0.1 says every act has a "Running late?" shortcut, but Act IV has none.
   - C-3: measure in straight lines? Then 6 diagonal squares read about 42 ft, where the 2014 grid rule counts them as 30 ft.
   - C-4: the template list is missing Seraphine's Breath Weapon and Wren's Fey Presence, and Spirit Guardians is a 3rd-level spell no level-3 hero can cast.
5. **Which repo does the live site deploy?** I couldn't confirm whether the-lost-lantern-dusky.vercel.app is built from this repo or the older **the-lost-lantern-repo**. Check the Vercel project's **Settings → Git**.
