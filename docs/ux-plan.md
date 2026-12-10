# UX plan: making the table effortless

Written after an end-to-end check of the live site (December 2026). It says what was measured, what is
wrong, and what to build, in order. Each phase stands on its own and can ship separately.

## What was checked

- **Local suite:** 31 unit tests, the build, and the 45-step end-to-end run (DM, phones and a TV as separate devices).
- **Live site:** a DM, two phones and a TV connected through the real signalling server, moved to Act II,
  answered a roll, showed a read-aloud and ran a wolf fight. No console errors or failed requests.
  Phones connected in about 1.5 s; an act change reached the phone and the TV in about 0.2 s.
  The app reloaded and worked with the network off.
- **Usability measurements** on the live site at phone (390×844), tablet, laptop (1400×900) and TV (1080p, 720p) sizes.

## What the measurements say

| Measure | Now |
| --- | --- |
| Player page length on a phone | 29 screens (24,700 px) |
| "Choose your hero" on a phone | 9,200 px for one decision |
| DM page length | 18 screens on a laptop, 37 on a phone |
| Distance from the DM's current run-sheet step to the Fight box | 12,400 px (the whole player handbook sits between them) |
| Sticky DM bar on a phone | 201 px, a quarter of the screen |
| Buttons smaller than a 44 px touch target | 39 of 113 on the phone, 93 of 211 on the DM page |
| First-visit tours | 15 cards for the DM, 9 for a player, 5 on the home page |
| Where the player tour leaves you | at the bottom of the page, 22,000 px from the hero picker |
| Smallest text on the TV | 13 px at 1080p |
| TV during a fight | the dice card, the hero card and the read-aloud overlap each other |
| Alert when it's your turn or the DM asks for a roll | visual only: no sound, no vibration |
| Undo for a DM mis-tap | none |

## The five root problems

1. **Everyone gets one long book.** The app is the original handbook page with live features added to it.
   That is right for reading before the game and wrong for playing: during play a person needs three or
   four things, and they are spread over 29 screens.
2. **The DM's tools are split in two.** The console is near the top and the run sheet is at the very bottom,
   with the player handbook in between. The **Guide** and **Console** buttons are a patch over that distance.
3. **The phone isn't about "me".** A player's own hero, hit points and attacks are inside the hero picker, in
   a list of every hero. The top tabs are a strip that cuts off its own labels ("Choose your h…").
4. **The TV stacks layers instead of composing a scene.** Portrait, read-aloud and dice each float on their
   own, so they cover one another, and the side rail is sized for a laptop, not a sofa.
5. **The app explains itself with tours instead of being obvious.** 29 tour cards is a sign the screens need
   too much explaining.

## What "much better" means here

A target for each device, so each phase can be checked the same way these numbers were taken:

- **Player:** from scanning the QR code to holding a hero in 3 taps and no scrolling. Everything used during
  play is on one screen. No tab is longer than 3 screens.
- **DM:** the current step and the thing it starts (a fight, a roll, a picture) are visible together, with
  no scrolling between them. Every common action is 1 or 2 taps. Any mis-tap can be undone.
- **TV:** readable from 3 metres (nothing under 24 px at 1080p). Never two things on top of each other.
- **Everyone:** every button at least 44 px. Tours of 3 cards or fewer.

## Phase 1: the DM cockpit (built)

Measured the same way as the table above, after the build:

| Measure | Before | After |
| --- | --- | --- |
| DM page length | 18 screens on a laptop, 37 on a phone | 1 screen: each view scrolls on its own |
| Current step to the Fight box | 12,400 px apart | side by side on a laptop; one tab away on a phone |
| Taps to get a fight running from its step | Set up, scroll, Start, Roll initiative | 1 (it starts when the phones have rolled) |
| Top bars on a phone | 201 px | 110 px (bar and "On the TV" strip) |
| Buttons under 44 px | 93 of 211 | 0, checked by the end-to-end test in all four views at phone size |
| Undo | none | last change, from the bar, a reminder or `Z` |
| First-visit tour | 15 cards | 10 cards (the target of 3 belongs to Phase 4) |

What was built is described in the [user manual](user-manual.md#running-the-game-dm). The list below is the original plan.

The DM sets the pace for the whole table, so this is where time is lost first.

- **A DM screen of its own.** Run sheet on the left, live table on the right (party, fight, damage waiting
  to be applied, what the TV is showing). The player handbook moves behind a **Player view** link.
- **On a tablet or phone,** the same parts as four bottom tabs: **Guide · Table · Fight · TV**. The room code
  and act buttons shrink to one line.
- **Fights open beside the step that starts them.** "Set up the fight" becomes "Start the fight": monsters,
  heroes, initiative and start in one tap, with the stat block already open.
- **"On the TV now" preview** always visible, with one **Clear** button, so the DM never has to look up to
  check.
- **Undo.** Every DM action shows a short bar with an **Undo** button for 10 seconds (damage, next turn,
  act move, ending, removing a player).
- **Keyboard and search for laptops.** `N` next turn, `Space` tick the step, `/` to search and do
  ("pip" shows Pip, "stealth" asks for the roll).
- **Bigger fight controls.** Damage and healing as large −5 / −1 / +1 / +5 buttons and a number pad, not a
  small box between two small buttons.

## Phase 2: play mode on the phone (built)

Measured on a 390×844 phone, the same way as the table at the top:

| Measure | Before | After |
| --- | --- | --- |
| Player page length | 29 screens | Me 1.0, Table 1.1, Story 1.0 to 1.2 per section, Book 7.4 |
| "Choose your hero" | 9,200 px | one screen: all twelve heroes, no scrolling |
| Taps from the join screen to holding a hero | a long scroll, then 1 | 3 (Join, the hero, Play this hero), no scrolling |
| A roll with the right bonus | scroll to the dice, pick from a list, Roll | 1 tap on the Me tab |
| Buttons under 44 px | 39 of 113 | 0 on every tab |
| Alert for your turn or a roll request | visual only | the phone buzzes; a chime can be switched on |
| Something new found | appeared silently, far down the page | a "New" card, a number on the Story tab |
| First-visit tour | 9 cards | 5 cards |

The Book tab is still long (7.4 screens for one class, down from 10.7 by folding the backstory and the level
table). It is the reading tab, and nothing needed during play lives only there. iPhones can't vibrate from a
web app, so there the chime is the alert.

What was built is described in the [user manual](user-manual.md#playing-players). The list below is the original plan.

- **Four bottom tabs:** **Me · Table · Story · Book.**
  - **Me:** your hero on one screen: hit points, armour, attacks, and skills you tap to roll.
  - **Table:** the party, the rolls, the turn order.
  - **Story:** the map, faces, items and handouts as the party finds them.
  - **Book:** the class handbook and rules, for reading.
- **A hero picker that fits.** A grid of portraits with name, class and difficulty; tap one for its card and
  **Play this hero**. Taken heroes show who has them.
- **You can't miss your turn.** The phone vibrates and can play a short sound when it's your turn or the DM
  asks for a roll, and the tab shows a badge. (The screen already stays awake.)
- **A new item or face announces itself** with a small "New: Ember Shard" card instead of appearing silently
  far down the page.
- **Touch sizes** of at least 44 px everywhere, and the dice tray reachable with a thumb.

## Phase 3: the TV as a stage (built)

Measured on a 1920×1080 screen with five players, in twenty scenes (lobby, map, read-aloud, each kind of
spotlight, a fight, a natural 20, the ending), and again at 720p, 4:3 and ultrawide:

| Measure | Before | After |
| --- | --- | --- |
| Smallest text | 13 px | 24 px at 1080p, scaling with the screen |
| Dice, hero card and read-aloud during a fight | on top of each other | each has its own space; the end-to-end test checks for overlap |
| Before the game | a small join code in the corner of the map | a lobby: large QR code, room code, a seat per hero |
| A new act | the heading in the rail changed | a title card for a few seconds |
| A natural 20 or 1 | a glow on the dice card | the screen holds a beat |
| Sound | none | dice, turn chime, natural-20 flourish, wind per act; the DM's switch |
| Scene changes | cut | cross-fade (off when the TV asks for reduced motion) |

Not built: a held beat for other big moments (a hero going down, the last monster falling). The sound is
synthesised, so it is simple; recorded ambience would need audio files in the art pack. On a phone-sized
screen the TV view falls back to a stacked page and makes no claim about text size.

What was built is described in the [user manual](user-manual.md#on-the-tv). The list below is the original plan.

- **One scene at a time, composed.** A main area (map, portrait, hero or handout), the read-aloud as a band
  along the bottom, and dice in a reserved corner. Nothing overlaps.
- **Type for a sofa.** Minimum 24 px at 1080p, scaling with the screen. The side rail shows less, larger.
- **A lobby before the game:** a large QR code and room code with seats filling in as players join. Once the
  game begins the code shrinks to a corner.
- **Moments.** A title card when the act changes, a gentle transition between scenes, and a held beat on a
  natural 20 or a 1.
- **Optional sound,** switched on by the DM: dice, a turn chime, and quiet ambience per act.

## Phase 4: the first five minutes (built)

| Measure | Before | After |
| --- | --- | --- |
| First-visit tours | 15 (DM), 9 (player), 5 (start), 7 (handbook), 5 (TV) cards | 3 each |
| A tour moving the page | scrolled to each control; left a player 22,000 px down | never scrolls |
| Knowing the table is ready | open Invite, look at the TV, count phones | a checklist that ticks itself off, then Begin |
| Explaining a roll request, a turn, damage to apply | a tour card, long before it happened | a one-line tip the first time it happens, gone once done |
| Sending the invite from a phone | copy the link, switch apps, paste | the share sheet |
| "Install the app" | a button on the start screen, before you've seen anything | offered on the Me tab once you hold a hero |
| Coming back | a small "rejoin" link under the join form | the first thing on the start screen, by name and hero |

What can't be checked here: the browser's install prompt and the phone's share sheet only exist on real
devices. The test confirms the card appears when the browser offers to install; the share button is hidden
where there is no share sheet.

What was built is described in the [user manual](user-manual.md#setting-up-about-10-minutes). The list below is the original plan.

- **A setup checklist for the DM** in place of the invite panel: TV connected, players joined (2 of 4),
  heroes chosen, then **Begin**.
- **Hints at the moment they matter** instead of long tours: three welcome cards at most, then a one-line
  hint the first time a roll request, a turn or a handout appears. Tours never move the page.
- **Sharing that works on a phone:** the share sheet for the invite link, and "Add to Home Screen" offered
  after joining, not before.
- **Coming back:** the home page already has a small "rejoin room" link. Make it the main button:
  "Welcome back, Sam. Continue as Maren Holt?"

## Phase 5: trust and polish (built)

| Measure | Before | After |
| --- | --- | --- |
| Download kept on each device | 5.1 MB on every device | start screen 1.3 MB, DM 1.8 MB, phone 3.5 MB, TV 4.8 MB |
| Serious accessibility problems (axe, WCAG 2.2 AA) | 70 across twenty screens | 0; the end-to-end test checks the DM's screen, a phone and the TV |
| Text size | the browser's zoom only | Normal, Large, Larger on every screen but the TV |
| Lost connection | a small label in one section | said on whatever screen you're on, with what happened and what to do |
| Security headers | HSTS only | a content security policy and five more; the end-to-end suite runs under the same policy |
| The end of the adventure | the ending text | a keepsake picture to save or share |

The 70 were three kinds of thing: the closed notepad was still reachable by keyboard, 53 buttons had a spoken
name that didn't contain what they showed, and a few texts were too faint (class names on some hero colours,
locked tower floors). One more turned up in the test: the turn-order strip couldn't be scrolled by keyboard.

Not done, and why:

- **Following the phone's own text-size setting.** That needs every size in the styles to be relative, and they
  are in pixels. The in-app setting scales the whole screen instead.
- **"Only draw what's on screen" for the long handbook.** Play mode and the DM's screen already draw one view
  at a time. The handbook on its own is still one long page. Skipping its off-screen sections was not tried:
  it risks the menu jumping to the wrong place, for little gain on a page that is for reading.
- **A stricter script policy (nonces, Trusted Types).** The site is static and builds its pages from text, so
  the policy allows the site's own scripts and inline styles. That is weaker than the strictest form.
- **A security review.** The policy was checked by running every test under it, not by a reviewer.

What was built is described in the [user manual](user-manual.md). The list below is the original plan.

- **Connection you can see from anywhere:** "Reconnecting to the DM…" exists today, but only as a small
  label in one section. Show it as a banner on whatever screen you're on, with a clear state if the DM's
  device has gone to sleep.
- **Accessibility:** a text-size setting, contrast and focus checks, dice results read out by screen readers,
  reduced-motion respected in the new transitions.
- **Speed:** only draw what's on screen, and download each role's art for that role only (the offline
  download is 5.1 MB for everyone today).
- **Security headers** on Vercel (a content security policy is missing).
- **A keepsake:** an end-of-adventure recap the table can share: the ending, the heroes, the best rolls.

## Phase 6: one flow for the DM (built)

Written after a complete play-through at a real table. What the DM said: the guide on one side and three tabs
(Table, Fight, TV) on the other meant a lot of clicking around; every hit and heal needed an Apply; the button
at the end of an act opened the next act's page without moving the party; players couldn't tell what their
roll had done; the TV's rail was a little large and showed only the last three rolls; and the Pale Whisper
never appeared in the last fight.

| Measure | Before | After |
| --- | --- | --- |
| Views beside the guide | 3 tabs (Table, Fight, TV), used in turn during play | 1 live column for play; Tools for the rest |
| Seeing a roll request's answers | switch to Table | in Live, and inside the step that asked |
| Height of one fighter's row | 118 px (three lines of buttons) | 56 px (one line); a monster's attacks open on its turn |
| Height of one hero in the party | 199 px | 65 px |
| A hero's hit landing | the DM taps Apply | 0 taps: judged, applied, announced |
| A monster saving against a spell | Roll the save, then Apply, per monster | 0 taps |
| A group check's outcome | the DM reads a count and works it out | stated on the DM's screen, the TV and every phone |
| The talk with Morwen | the DM marks each success and failure | counted from the players' rolls |
| Ending a hero's turn | the DM taps Next turn | the player can do it; fallen monsters are passed over |
| Moving to the next act from the guide | opened the page only | moves the party on every screen, with Undo |
| A player's roll result | a small card that could show an older roll; attacks in small print at the bottom | one card at the top: the number, then what came of it |
| Rolls on the TV | the last three | all of them, newest first, ten rows and a scroll bar |
| Smallest text in the TV's rail | 24 px at 1080p | 20 px (the scene and read-aloud stay at 24) |
| A fight the monsters give up ("when half the goblins are down, the rest surrender") | the DM counts, remembers, and ends it | ends by itself; the TV and phones say they surrender; Undo has them fight on |
| Starting a fight while an older one is open | opened the old fight; the new monsters never appeared | the old one is cleared if it is over, joined if it is not |

Automatic does not mean out of the DM's hands. **Change** (or Undo) takes the last hit or heal back as a row
with its number in a box, and one switch under Tools goes back to approving each one.

The Pale Whisper not appearing was this last row. A fight that was never ended (the animated armour's, or
Morwen's) made every **Start the fight** button read *The fight is running: open it*, so the Whisper's button
opened the old fight. Each button now speaks for its own fight, a finished fight is cleared away when the next
one starts or the act moves on, and a fight beginning shows its name over its picture on the TV.

Also built in this pass: the guide ticks the steps behind you as you use a later one, and ticks a fight's step
when the fight ends; the DM is told when every monster is down; a player who joins mid-fight has one button to
bring them in; the phone says when a monster hits you or a friend heals you; the TV marks a hero falling and a
fight won (both were on Phase 3's "not built" list).

Not built, and worth doing next:

- **Rolling for an absent player.** If a phone dies mid-request, the DM can stop asking but can't roll for them
  with their bonus: the DM's device doesn't hold the players' sheets.
- **Uses and slots** (Second Wind once a rest, spell slots, the Whisper's recharge) are still kept at the table.

## Phase 7: the story, and the last fight (built)

After Phase 6 the tooling was ahead of the story. A read of the whole adventure as a game, not as software,
rated it: story 6.5, playability 8, screens 8, fun 7. The reasons were specific, so the work was too.

| What was thin | What was built |
| --- | --- |
| The heroes' backstories point at the plot (Seraphine swore her oath at the mill fire that exiled Morwen; Odo is Bram's oldest friend) and nothing used them | Thirty moments in the guide, two or three a hero, each tied to a step and shown only when that hero is at the table |
| Morwen had one line in the whole adventure; the Whisper had none in its own fight | Morwen answers each success and failure in the talk, the shadow whispers between attempts, and the Whisper, Morwen and the goblins speak once a round in a fight, on the TV under their picture |
| The last fight was the one place the bookkeeping came back: resistances, the Hymn's damage, the recharge | Damage is weighed by kind (mixed hits too) and every screen says why; the Hymn is one roll or one tap; the light burns the Whisper and the Wave recharges at the start of its turn, rolled for the DM |
| Nothing told the table the fight had a clock | The Hearthlantern's flame on the TV, the phones and the DM's fight: five lights, one fewer a round, blazing when the Hymn is sung |
| Off-turn players had nothing to do on their phones | Four cheers that rise on the TV with the hero's name |

Kept honest: the handbook's own words are untouched. A test still compares every note and roll in the guide
with the original page; what the app adds sits in fields of its own (hero moments, voices, "the app" notes).
The handbook gives pronouns for six heroes; the moments for the other six use none.

Not measured: whether any of this is more fun. That needs a table.

A second overview pass after this was built measured two things it had made worse, both fixed:

| Measure | After Phase 7 | Now |
| --- | --- | --- |
| The talk's step in the guide with five heroes | 993 px, taller than the screen, with the hero moments above the buttons | 565 px: moments sit under the buttons and fold to one line beyond two |
| A phone on its own turn | the panel covered 99% of the screen, and the result card sat on "Your turn!" | 73%, with the top left free; an old roll is cleared as the turn starts; a roll the DM asks for comes first |
| The current fighter in the phone's turn strip | scrolled out of view whenever the screen updated | stays centred |

And four more things from that pass:

- **Everyone the party meets speaks.** Bram, Snik, Pip and Cinder have lines in their steps, each one tap from the TV.
- **Earlier choices come back.** Friends made on the way (Pip, Cinder) each give one rescue in the last fight; the
  diary, Cinder and Bram's message are one-tap successes in the talk; what was missed is shown as missed.
- **One last moment.** Each player writes what their hero does as the story ends, on their phone. It goes under
  the ending on the TV and into the keepsake.
- **The Whisper's hit points were checked, not changed.** Four thousand simulated fights per table, with the
  heroes' real attacks: about 3.5 to 4.5 rounds without the Hymn at three to five players, a round shorter with
  it and about half as many heroes down. A party that is mostly radiant ends it in about 2.5. The printed
  numbers hold. The flame's warning moved from two lights left to three, so it comes while there is still a
  round to sing in. The model is rough: nobody moves, heals or uses a Divine Smite in it.

Found at a table afterwards: Act I says "each player picks a game", but **Ask for it** on any one game sent
that game to every phone. Every roll in the guide went to everyone. Fixed by making who rolls part of the roll:
the festival's three games go out together as a choice, each player picking their own; a roll one hero makes
(distract the wolves, win over Cinder, sing the Hymn) asks who is doing it; a roll for the party still goes to
all.

The festival's prizes were only words on the winner's phone for a few seconds. They are now kept: a memento
under What you carry for that hero alone, gold on the winner's own sheet for the crowd's coins, the winners
named on the TV, and all of it on the keepsake.

A third pass, at a five-player table, found smaller things, all fixed:

| Measure | Before | Now |
| --- | --- | --- |
| A story card on the TV when a dice card arrives | cut off ("The lantern blazes!" lasted 0.5 s) | cards take turns: story first, a dice card steps aside in 1.2 s |
| The Whisper's last hit point | could be taken by the lantern's automatic light | the light stops at 1; a hero lands the last blow |
| Act I in the guide | 4.4 screens, 872 words | 3.9 screens, 711 words: lines to say and app notes fold on steps that aren't current |
| Tallest step in Act IV | 974 px (screen 839) | 840 px |
| Above the turn order in the DM's last fight | 318 px | 222 px |
| The TV's rail in the last fight | the settled talk's tally still there; 2 rows of rolls | the tally leaves; the whole turn order and 3 rows |

The pass's own conclusion was that building had reached the point of small returns: what is left to learn
(is the Hymn too strong, are the TV's cards lively or interrupting, does the new writing land) needs a table.

Still not built:

- **Private prompts.** A hero's moment goes to the DM, who asks the player out loud. Sending "only you know
  this" to that player's phone needs messages that reach one device; today every phone gets the same view.
- **A consequence for the flame going out** beyond Advantage for the Whisper. It is deliberately gentle for a
  first adventure.
- **Positions.** Pack Tactics, cones and opportunity attacks are still the DM's call.

## Order and size

| Phase | Size | Why here |
| --- | --- | --- |
| 1. DM cockpit | Large | Removes the 12,400 px gap; the DM's speed is the table's speed |
| 2. Phone play mode | Large | Takes 29 screens to 4 tabs for the most people |
| 3. TV stage | Medium | Fixes the overlap and the small text everyone looks at |
| 4. First five minutes | Medium | Best done once the screens it introduces have settled |
| 5. Trust and polish | Small pieces | Can be slotted in between the others |

Phases 1 and 2 share one piece of groundwork: splitting the single long page into views with tabs. That is
done once, in Phase 1.

## Found and fixed during the check

- **Adding a monster mid-fight could move the turn** to someone else, and a monster hidden after its turn
  had put it on the TV stayed there. Both fixed, with a unit test. This showed up as one failed run in four
  of the end-to-end suite.
- **Removing a player on their own turn** (when they were last in the order) left the turn pointing past
  the end of the list, so the next monster added took the turn. This was the root of the failure above.
  Fixed during Phase 1, with a unit test.
- **"TV follows the turn" ran on a timer.** A browser can hold timers back (a tab in the background), so a
  turn picture could arrive late and replace what the DM had just put on the TV by hand. It now applies
  straight away. Found during Phase 2 by an intermittent end-to-end failure.
