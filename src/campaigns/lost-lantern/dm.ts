// DM-only content for The Lost Lantern, ported verbatim from the artifact's DM guide.
export { monsters, encounters, rolls } from './dm-tools';
export { dmArt as art } from './art-pack-dm';
// Loaded lazily by the DM view only, so it is not part of the player and TV screens.
export const secretHtml = `<div class="secret">
        <h3>The secret behind the story</h3>
        <p>Twenty years ago, 14-year-old <b>Morwen Vell</b>, Old Bram's apprentice, accidentally set the mill on fire. Thornwick blamed her and drove her out. She grew up alone in a tower in the Hollow Fen.</p>
        <p>There she met <b>the Pale Whisper</b>, a spirit of cold and forgetting whose power is trapped in the lantern's flame. It told her that stealing the lantern would make the village beg her to come home. Really, it wants the flame to die so it can go free.</p>
        <p><b>Morwen isn't evil, just hurt and being used.</b> The best ending comes when the heroes talk her round and fight the Whisper together.</p>
      </div>`;
export const panels = [
  `<div class="panel" role="tabpanel" id="p1" aria-labelledby="t1">
        <div class="phead"><h3>Act I: The light goes out</h3><span class="clock">25 minutes</span></div>
        <p class="goal"><b>By the end of this act:</b> the players know their heroes, have tried a roll and a fight, know the thief went north to a tower, and are carrying the Ember Shard and the Keeper's Hymn.</p>
        <div class="cols">
          <div>
            <h4>Step by step</h4>
            <ol class="steps">
              <li><span class="tm">5 min.</span> <b>Set the scene.</b> Read the opening text. Ask each player to say their hero's name and one thing about them.</li>
              <li><span class="tm">5 min.</span> <b>Festival games.</b> Each player picks a game and rolls. This teaches the d20 roll before anything is at stake. Winners get a small prize and a cheer.</li>
              <li><span class="tm">5 min.</span> <b>The lights go out.</b> Read the darkness text. Let players look around: the empty pillar, Bram on the ground, a frost trail, a black feather. No rolls needed to find these.</li>
              <li><span class="tm">10 min.</span> <b>Goblin fight.</b> Goblins rush in from the Mist to grab food. Have everyone roll initiative. Teach attacks on the first turn. When half the goblins are down, the rest surrender.</li>
              <li><span class="tm">5 min.</span> <b>The clue.</b> A captured goblin, Snik, says he saw a lady in a black feather cloak carrying a little sun towards the crooked tower in the fen.</li>
              <li><span class="tm">5 min.</span> <b>The quest.</b> Bram wakes up, says the thief is Morwen, his old apprentice, and asks the heroes to bring the light back. He gives them the Ember Shard and the Keeper's Hymn. Make sure a player writes the Hymn down.</li>
            </ol>
          </div>
          <div>
            <blockquote class="ra">Lanterns of every colour hang from the rooftops of Thornwick. Fiddles squeal, chestnuts roast, and the great Hearthlantern glows like a small, friendly sun. Beyond the last cottage, the Grey Mist waits.</blockquote>
            <blockquote class="ra">An icy wind sweeps the square. Every lantern gutters out. A crash, a shout, darkness. When torches are relit, the pillar stands empty, Old Bram lies beside it, and the Mist is curling over the rooftops.</blockquote>
            <blockquote class="ra">"Black feathers. It's Morwen. My old apprentice. We drove her out for an accident, and I said nothing. Bring the light back. And if she'll listen, tell her the door's still open."</blockquote>
          </div>
        </div>
        <h4>Rolls in this act</h4>
        <div class="tbl"><table><thead><tr><th>Moment</th><th>Roll</th><th>DC</th><th>What happens</th></tr></thead><tbody>
          <tr><td>Archery game</td><td>Dexterity</td><td class="n">13</td><td>Win a silver arrow pin</td></tr>
          <tr><td>Arm-wrestling</td><td>Strength (Athletics)</td><td class="n">14</td><td>Win a free meal at the inn</td></tr>
          <tr><td>Charm the crowd</td><td>Charisma (Performance)</td><td class="n">12</td><td>The crowd throws a few coins</td></tr>
          <tr><td>Start of the fight</td><td>Initiative (d20 + Dexterity)</td><td class="n">none</td><td>Highest goes first</td></tr>
        </tbody></table></div>
        <div class="box"><b>Monsters:</b> one goblin per player, minus one. Goblins are scared, not evil. They beg for mercy once half are down.</div>
        <div class="box warn"><b>Running late?</b> Skip the fight. Snik runs up on his own and gives the clue.</div>
        <p class="next">Leads to Act II: the heroes head north into the Mistwood.</p>
        <button class="goact" data-go="1">Move the party to Act I on the map</button>
      </div>`,
  `<div class="panel" role="tabpanel" id="p2" aria-labelledby="t2">
        <div class="phead"><h3>Act II: The Mistwood</h3><span class="clock">25 minutes</span></div>
        <p class="goal"><b>By the end of this act:</b> the party has crossed the forest, met Pip, dealt with the wolves (by fighting, sneaking or a trick), and reached the edge of the Hollow Fen.</p>
        <div class="cols">
          <div>
            <h4>Step by step</h4>
            <ol class="steps">
              <li><span class="tm">2 min.</span> <b>Into the fog.</b> Read the forest text. Remind players the Ember Shard keeps them safe within 10 feet. Anyone who wanders off gets lost for a minute.</li>
              <li><span class="tm">8 min.</span> <b>Meet Pip.</b> A talking fox wants news and cheese. If the heroes are friendly, Pip guides them and warns them about the wolves. If not, Pip still points the way but gives no warning.</li>
              <li><span class="tm">15 min.</span> <b>The wolves.</b> Silver-eyed wolves circle the light. Ask the players: "What do you do?" Let them choose to fight, sneak past or distract the pack with food. Any plan that makes sense can work.</li>
            </ol>
          </div>
          <div>
            <blockquote class="ra">The Ember Shard throws a circle of warm light around you. Beyond it, the world is grey. Trees loom out of the fog and vanish again. Somewhere, water drips. Somewhere else, something breathes.</blockquote>
            <blockquote class="ra">A red fox with one white ear trots into the light. "Oh, thank goodness, a light! Do you have any news? Or cheese? News first, cheese second."</blockquote>
          </div>
        </div>
        <h4>Rolls in this act</h4>
        <div class="tbl"><table><thead><tr><th>Moment</th><th>Roll</th><th>DC</th><th>What happens</th></tr></thead><tbody>
          <tr><td>Wandering from the light</td><td>Wisdom saving throw</td><td class="n">10</td><td>Fail: lost and confused for a minute</td></tr>
          <tr><td>Sneak past the wolves</td><td>Dexterity (Stealth), everyone</td><td class="n">12</td><td>If half or more succeed, the whole party slips by. Pip's warning gives advantage.</td></tr>
          <tr><td>Distract the wolves</td><td>Wisdom (Animal Handling)</td><td class="n">13</td><td>Throw food and the pack runs off to fight over it</td></tr>
        </tbody></table></div>
        <div class="box"><b>Monsters:</b> one wolf per player, minus one (minimum 2). Wolves have Pack Tactics: advantage on attacks when another wolf is next to the target. Explain this when it first happens.</div>
        <div class="box warn"><b>Running late?</b> The wolves snarl at the Ember Shard and back away into the fog.</div>
        <p class="next">Leads to Act III: the forest opens into the marsh, and the crooked tower appears.</p>
        <button class="goact" data-go="2">Move the party to Act II on the map</button>
      </div>`,
  `<div class="panel" role="tabpanel" id="p3" aria-labelledby="t3">
        <div class="phead"><h3>Act III: The crooked tower</h3><span class="clock">30 minutes</span></div>
        <p class="goal"><b>By the end of this act:</b> the party is inside the tower, has read Morwen's diary (the key to the best ending), ideally befriended her raven, and is standing at the door to the top room.</p>
        <div class="cols">
          <div>
            <h4>Step by step</h4>
            <ol class="steps">
              <li><span class="tm">2 min.</span> <b>Arrive.</b> Read the marsh text and show the tower on the map.</li>
              <li><span class="tm">13 min.</span> <b>The door.</b> A suit of animated armour guards it and attacks when someone touches the handle. Players can fight it or climb the outside wall to a second-floor window. If they climb, the armour never wakes.</li>
              <li><span class="tm">10 min.</span> <b>Morwen's rooms.</b> Describe a cosy, lonely home: one cup, one plate, herbs, books. The diary lies open. Read out the diary lines. This is the most important clue in the game.</li>
              <li><span class="tm">5 min.</span> <b>Cinder the raven.</b> The raven blocks the stairs. Food or kindness wins it over, and it sits on a hero's shoulder.</li>
              <li><span class="tm">1 min.</span> <b>The door at the top.</b> Read the final text, and stop for a dramatic pause before Act IV.</li>
            </ol>
          </div>
          <div>
            <blockquote class="ra">The forest gives way to marsh. Black pools steam in the cold. On an island in the middle, a crooked stone tower rises into the fog. A single window glows gold at the very top.</blockquote>
            <blockquote class="ra">The diary reads: "I set two places at supper again. Silly." ... "The Whisper says if I take the lantern, they'll finally need me." ... "The Whisper wants the flame to die completely. But Bram tended it for forty years. I'm not sure anymore."</blockquote>
            <blockquote class="ra">The Hearthlantern stands in the middle of a round room, its flame shrunk to a candle. A thin woman in a black feather cloak kneels before it, whispering. Her shadow on the wall is far too large, and it is smiling.</blockquote>
          </div>
        </div>
        <h4>Rolls in this act</h4>
        <div class="tbl"><table><thead><tr><th>Moment</th><th>Roll</th><th>DC</th><th>What happens</th></tr></thead><tbody>
          <tr><td>Climb the tower wall</td><td>Strength (Athletics)</td><td class="n">13</td><td>Fail: slip, take 1d6 damage, try again. A rope from the first climber gives everyone else advantage.</td></tr>
          <tr><td>Win over Cinder</td><td>Wisdom (Animal Handling), or offer food</td><td class="n">12</td><td>Food works automatically. A friendly raven helps in Act IV.</td></tr>
        </tbody></table></div>
        <div class="box"><b>Monsters:</b> one animated armour (AC 18, so remind spellcasters that saving-throw spells ignore armour). Skip it if the party climbs.</div>
        <div class="box warn"><b>Running late?</b> The door is unlocked and the armour is just decoration. Go straight to the diary. Don't skip the diary.</div>
        <p class="next">Leads to Act IV: the heroes step into the top room.</p>
        <button class="goact" data-go="3">Move the party to Act III on the map</button>
      </div>`,
  `<div class="panel" role="tabpanel" id="p4" aria-labelledby="t4">
        <div class="phead"><h3>Act IV: The Pale Whisper</h3><span class="clock">35 minutes</span></div>
        <p class="goal"><b>By the end of this act:</b> the party has tried to talk Morwen round, fought the Pale Whisper, and (hopefully) relit the lantern with the Keeper's Hymn.</p>
        <div class="cols">
          <div>
            <h4>Step by step</h4>
            <ol class="steps">
              <li><span class="tm">10 min.</span> <b>Talk to Morwen.</b> She is scared, not attacking. The heroes need <b>2 successes before 2 failures</b>. Each player gets one attempt with whatever skill fits what they say (DC 13). These count as automatic successes: Bram's message ("the door's still open"), quoting her diary, or Cinder landing on her shoulder. Meanwhile the shadow whispers: "They're lying. They'll leave you, just like before."</li>
              <li><b>If they succeed:</b> Morwen shouts "No more!" and fights with the heroes. Once per round she heals one hero for 1d8+2 or hits the Whisper for 1d10 fire.</li>
              <li><b>If they fail:</b> Morwen attacks (cult fanatic stat block). At 0 hit points she falls unconscious, not dead.</li>
              <li><span class="tm">20 min.</span> <b>Fight the Pale Whisper.</b> The shadow tears free of the wall. Wolves leap out of the fog to help it.</li>
              <li><b>The Keeper's Hymn.</b> A hero next to the lantern uses their action to sing it. On a success the flame blazes, the Whisper loses its resistances and takes 2d10 radiant at the start of each of its turns. If nobody remembers, make the flame flicker when someone acts bravely, or have Morwen gasp, "The Hymn! Bram used to sing it!"</li>
              <li><b>Safety net.</b> If a hero is about to die, Pip drags them out of the fog or Morwen leaps in the way. Use this once only.</li>
            </ol>
            <h4>Rolls in this act</h4>
            <div class="tbl"><table><thead><tr><th>Moment</th><th>Roll</th><th>DC</th><th>What happens</th></tr></thead><tbody>
              <tr><td>Convince Morwen</td><td>Persuasion, Insight or any fitting skill</td><td class="n">13</td><td>2 successes before 2 failures</td></tr>
              <tr><td>Sing the Hymn</td><td>Charisma (Performance) or Intelligence (Religion)</td><td class="n">13</td><td>Allies singing along (Help action) give advantage</td></tr>
              <tr><td>Wave of Forgetting</td><td>Wisdom saving throw</td><td class="n">13</td><td>2d8 psychic, half on a success</td></tr>
            </tbody></table></div>
            <div class="box"><b>Monsters:</b> the Pale Whisper, plus one wolf per two players (minimum 1). Morwen (cult fanatic) only if the talk fails.</div>
          </div>
          <div>
            <blockquote class="ra">"Did they send you to drag me back in chains?"</blockquote>
            <blockquote class="ra">The shadow peels off the wall: a tall shape of grey fog with a smooth, smiling face and long, cold fingers.</blockquote>
            <blockquote class="ra">The flame leaps up, bright as noon. Gold light floods the room and pours out of every window. The Mist screams.</blockquote>
            <div class="sb">
              <h4>The Pale Whisper</h4><i>Large undead, neutral evil</i><hr>
              <p><b>Armour Class</b> 13 · <b>Hit Points</b> 50 (35 for 3 players, 65 for 5)</p>
              <p><b>Speed</b> fly 30 ft. (hover)</p><hr>
              <p>STR 10 · DEX 16 · CON 14 · INT 14 · WIS 12 · CHA 16</p><hr>
              <p><b>Resists</b> cold, necrotic (lost when the Hymn is sung) · <b>Vulnerable</b> radiant · <b>Immune</b> charmed, frightened, poisoned</p><hr>
              <p><b>Multiattack.</b> Two Cold Touch attacks.</p>
              <p><b>Cold Touch.</b> +5 to hit, reach 10 ft. Hit: 6 (1d8+2) cold.</p>
              <p><b>Wave of Forgetting (recharge 5-6).</b> 15-ft cone, DC 13 Wisdom save, 9 (2d8) psychic, half on a success.</p>
            </div>
          </div>
        </div>
        <p class="next">Leads to the ending: which one depends on Morwen.</p>
        <button class="goact" data-go="4">Move the party to Act IV on the map</button>
      </div>`,
  `<div class="panel" role="tabpanel" id="p5" aria-labelledby="t5">
        <div class="phead"><h3>Ending</h3><span class="clock">5 minutes</span></div>
        <p class="goal"><b>Pick the ending that matches what happened,</b> read it, then let each player describe one last moment for their hero.</p>
        <div class="tbl"><table><thead><tr><th>If...</th><th>Then</th></tr></thead><tbody>
          <tr><td><b>Morwen helped</b></td><td>The Whisper falls, the lantern blazes, and the Mist rolls back across the whole forest. Morwen carries the lantern home herself. Bram waits at the village edge, and the festival starts again in the heroes' honour.</td></tr>
          <tr><td><b>Morwen fought them</b></td><td>The Whisper is destroyed and the lantern returned. Morwen wakes ashamed and slips into the fen before anyone can stop her. The village celebrates, but Bram watches the forest for a long time.</td></tr>
          <tr><td><b>The heroes fell</b></td><td>The Whisper is freed and the Mist swallows Thornwick. The villagers flee south. A sad ending, and a great start for a sequel.</td></tr>
        </tbody></table></div>
        <div class="box"><b>Rewards:</b> 25 gold pieces each from the village, and a tiny Ember Shard keepsake that glows like a candle.</div>
        <button class="goact" data-go="5">Show dawn on the map</button>
      </div>`,
];
