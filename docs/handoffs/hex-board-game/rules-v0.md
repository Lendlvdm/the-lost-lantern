# Mistwood Charter: starter rules (v0)

*Mistwood Charter* is a working title. These are the starter rules for an original hex-grid trading and
settlement game in the Thornwick world (the setting of The Lost Lantern). The Grey Mist has lifted from the
edge of the Mistwood, and the families of Thornwick race to settle the land it gives back.

The rules are written as data the engine can read (`src/engine/rules.ts`), so numbers can be tuned after
playtests without code changes. Anything marked **(tune)** is a first guess.

This file becomes `docs/rules.md` in the game's repo. The in-app "How to play" is written from it.

## Words used in the game

Use these words in the UI, the rules, the code and the art briefs. Never the words of any existing game.

| Thing | Name in this game |
| --- | --- |
| Victory points | **Renown** |
| Road | **Path** |
| Small building | **Hamlet** (1 Renown) |
| Upgraded building | **Hall** (2 Renown) |
| Light piece (new) | **Lantern** |
| Card deck you buy from | **Almanac** |
| Blocking piece | **the Murk** |
| Taking a card from a player | **pilfer** |
| Shared trading row | **the Riverside Market**, made of **stalls** |
| Edge spots with a market bonus | **Landings** |
| Unknown tile | **misted** tile |
| Longest-path award | **Wayfinder** title |
| Most-lanterns award | **Brightest** title |

## Players

3 to 6 players, each on their own phone. The TV shows the board. About 60 to 90 minutes.

## Terrain and resources

| Terrain | Resource | Inner ring count | Misted bag count |
| --- | --- | --- | --- |
| Pinewood | **Timber** | 4 | 4 |
| Hollow Fen | **Reed** | 4 | 3 |
| Stony Rise | **Stone** | 3 | 4 |
| Clover Meadow (bees) | **Honey** | 4 | 3 |
| Moss Dell | **Glowmoss** (lantern fuel) | 3 | 3 |
| Thornwick (the village) | nothing | 1 (always the centre) | 0 |
| Old Barrow | nothing | 0 | 1 |

(tune) all counts.

The bank holds 20 cards of each resource (24 with 5 or 6 players). (tune)

## The board

- Pointy-top hexes in a hexagon of radius 3: 37 tiles.
- The **inner 19** (radius 0 to 2) start face up. Thornwick is always the centre tile. The other 18 inner
  tiles are shuffled, and each gets a number token from `2 3 3 4 4 5 5 6 6 8 8 9 9 10 10 11 11 12`.
- The **outer 18** start **misted** (face down). Their terrain and number are drawn by the server from the
  misted bag and the token bag `2 3 4 4 5 5 6 6 8 8 9 9 10 10 11 11 12` only when the tile is revealed.
  The Old Barrow takes no token.
- Board generation keeps 6s and 8s off neighbouring tiles. When a misted tile is revealed, the server
  swaps in another token from the bag if the drawn one would break that rule, and gives up if none fits.
- Six **Landings** sit at fixed vertices on the outer edge, one per side of the big hexagon.

## Pieces per player

15 Paths, 5 Hamlets, 4 Halls, 5 Lanterns. (tune)

## Building costs

| Build | Cost | Notes |
| --- | --- | --- |
| Path | 1 Timber, 1 Reed | On an edge connected to your network. |
| Hamlet | 1 Timber, 1 Reed, 1 Honey, 1 Stone | On a vertex reached by your path. No other building on a neighbouring vertex. |
| Hall | 3 Stone, 1 Honey, 1 Glowmoss | Replaces one of your Hamlets. The Hamlet goes back to your supply. |
| Lantern | 1 Glowmoss, 1 Stone | Hangs on one of your Hamlets or Halls. One per building. |
| Almanac card | 1 Timber, 1 Honey, 1 Glowmoss | Drawn from the Almanac deck. |

(tune) all costs.

## Revealing misted tiles

Any Path, Hamlet or Hall placed on an edge or vertex that touches a misted tile reveals that tile at once.
Outside setup, the builder takes 1 of the revealed tile's resource from the bank (nothing for the Old Barrow).

## Setup

1. Seat order is random. In order, each player places 1 Hamlet and 1 Path touching it.
2. Then in reverse order, each player places a second Hamlet and Path.
3. Each player takes 1 resource for each producing tile around their **second** Hamlet.
4. The Murk starts **off the board**.

## A turn

1. **Roll** two dice (the server rolls).
2. **Produce.** Every tile with the rolled number produces: each Hamlet on its corners takes 1 of its
   resource, each Hall takes 2. A tile under the Murk produces nothing, except for buildings with a Lantern.
   If the bank runs short of a resource, nobody takes that resource this roll.
3. On a **7**, nothing produces. Instead **the Murk rises**:
   - every player holding more than 8 resource cards returns half of them, rounded down, to the bank
     (each chooses on their own phone; the turn waits, or the timer chooses at random);
   - the active player moves the Murk to any revealed tile other than where it is;
   - then they may pilfer 1 random resource from one player with a building on that tile, **unless** that
     building has a Lantern.
4. **Trade and build**, in any order and as often as you can pay:
   - trade with other players (only with the active player);
   - trade 4 of one resource for 1 of any with the bank;
   - use the **Riverside Market** (below);
   - build;
   - play **one** Almanac card (not one bought this turn). A Scout may be played before rolling.
5. **End the turn.**

## The Riverside Market

- Five **stalls** lie face up from a shuffled market deck of 20 cards. Each stall is one trade with the bank,
  such as "2 Reed → 1 of any other" or "1 Honey + 1 Timber → 1 Glowmoss".
- On your turn, after rolling, you may use **one** stall once. If you have a Hamlet or Hall on a
  **Landing**, you may use two.
- A used stall is discarded, and the row refills at the end of the turn. Shuffle the discards back when the
  deck runs out.
- Market deck (tune): for each resource R, two "2 R → 1 of any other" (10 cards), one "3 of any mix → 1 R"
  (5 cards), and five two-for-one cards of fixed pairs (5 cards).

## Almanac deck (25 cards)

| Card | Count | Effect |
| --- | --- | --- |
| Scout | 8 | Move the Murk (no pilfer), **or** reveal one misted tile touching your network and take its resource. |
| Barn-raising | 3 | Build 2 Paths for free. |
| Good Harvest | 3 | Take any 2 resources from the bank. |
| Market Day | 3 | Refill all 5 stalls now, then use up to 2 stalls this turn on top of your usual uses. |
| Festival | 2 | Every other player gives you 1 resource of their choice. |
| Lantern Oil | 1 | Hang a Lantern for free. |
| Charter Seal | 5 | +1 Renown. Kept secret on your phone; it counts at once toward winning. |

(tune) the mix.

## Titles

- **Wayfinder:** the longest continuous line of your Paths, at least 5 long, gives 2 Renown. Another
  building on a vertex breaks the line. On a tie, the holder keeps it. If nobody qualifies, nobody holds it.
- **Brightest:** the most Lanterns, at least 3, gives 2 Renown. On a tie, the holder keeps it.

## Winning

The first player to reach **10 Renown** during their own turn wins at once. (tune: 11 with 5 or 6 players.)
Renown counts Hamlets, Halls, titles and Charter Seals.

## What everyone can see

- Public: the board, every piece, the Murk, the market, each player's card **count**, Almanac card count,
  played Almanac cards, titles, Renown without Charter Seals.
- Private to a player's phone: the resources in hand, unplayed Almanac cards, their own Charter Seals.
- The TV never shows a hand.

## Room options

- Turn timer: off, 90 s or 180 s. When it runs out the server rolls if needed, discards at random if needed,
  moves the Murk to a random legal tile without pilfering, and ends the turn.
- Target Renown: 10 to 13.
- Art pack: from the installed packs.
