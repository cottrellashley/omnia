# D-0180: A flat swarm round a ball is drawn as one sheet

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that draws the planets
- Raised by: Saturn. Its rings are the first thing that anybody looks for there, and nothing drew them

## Decision

**A swarm that lies flat round a ball, gives no light and has members of some size is drawn as a ring.** Its recipe is a swarm like any other ([D-0120](0120-swarms-and-clouds-by-rule.md)), and needs no new word. The engine never strews its members, because none of them could be seen. It asks only how much light they stop together.

**That follows from the recipe.** The discs of all members are added up and shared out over the face of the ring. What comes out says how many times they would cover it. Of the light that falls straight on a ring that is covered once, a share of 1/e gets through, which is 37%. Light that comes aslant meets more of the ring.

**A ring is seen in four ways, and all four follow from that one number.**

| What is seen | How it is worked out |
|---|---|
| The side that the lamp stands on | Each piece throws back what falls on it, and stands in the light of others once. Rubble throws most of it back to where it came from |
| The other side | What gets through is thrown on. So a thin ring shows brighter there than a thick one, which is nearly black |
| The shadow of the ball on its rings | The lamp is hidden behind the ball, with a soft edge that follows from the size of the lamp |
| The shadow of the rings on the ball | Each place of the ball looks toward the lamp, and loses what the ring there stops |

**A ring is laid over the light of the picture,** once that is worked out, and before the glare. So whatever lies behind a ring shines through it, as a star or the ball itself does.

**The finer ringlets are made up.** A recipe gives the edges and the thickness that are measured. Within them the engine lets the thickness go up and down in seven rows, each 2.7 times as fine as the one before. They follow from the seed, and their mean is what the recipe says. A row that a pixel cannot show is left out, so nothing flickers.

**How the rubble looks is in the kit,** in `kit/looks/rings.ts`: what it throws back where it lies far apart and close together, how rough it is, and how much of it is dust. There are two looks so far, "ice rings" and "dark rings".

**Rings go as the view flattens over a ground.** There the eye looks straight down, and a ring would stand in its way. Their shadow stays.

**There is room for the rings of 8 balls in one picture,** with 24 rings and 4 lamps for each. Rings that would be narrower than a 720th of the short side of the picture are left out. The numbers are proposals, and no laptop has measured what they cost.

## Why

**As one sheet, because its pieces are too small.** The largest pieces in the rings of Saturn are some 10 m across, and the narrowest ring is 20 km wide. Where all of the rings are in the picture, a pixel takes in thousands of millions of pieces. The look of so many is a mean, and a mean can be worked out.

**By a law, because it then looks right from every side.** A flat picture of the rings would be right from one side, in one light. Seen from behind, true rings turn inside out: the bright ones go dark, and the gaps glow. The law for a thin layer gives that by itself. How rubble throws light back comes from Dones, Cuzzi and Showalter, 1993, in Icarus 105, who fitted it to pictures of the rings of Saturn.

**Over the light and not among the bodies,** because the pictures that the stages fill hold one surface for each pixel. What lets light through needs what lies behind it to be there first.

## What it gives up

- The pieces throw light on each other more than once. That is left out, so a thick ring would be too dark. The colour that the kit gives for pieces that lie close together makes up for it.
- Two balls with rings that stand before each other are laid in the order of their middles. Where the one goes through the rings of the other, that is wrong.
- A moon throws no shadow on the rings of its ball. Only the ball itself does.
- No piece is ever seen, however near the eye comes. What is there up close is for a crossing into a thing of its own.
- A ring lies level with the middle of its ball. One that leans, or is no circle, cannot be told.

## What it changes

- `engine/plan/rings.ts` and `engine/brain/rings.ts` say which rings a picture needs. `engine/shared/rings.ts` draws them, with `sheets.wgsl`, `rings.wgsl` and `ringed.wgsl`.
- `content/cosmos/saturn-rings.yaml` holds the rings of Saturn.
- [design.md](../design.md), "The look", [glossary.md](../glossary.md) and [sources.md](../sources.md).

## How it is tested

For gates 3 and 4. `tests/oracles/rings.ts` follows single rays of light through rings, one at a time.

- What the brain says of a ring is held against its members, added up one by one.
- At random places, leans and lamps, the picture shows a ring, the shadow of the ball on it and its shadow on the ball just where the rays say so.
- What shines through a ring is as much as the law says.
- A thick ring is bright from the side of the lamp and dark from the other one. A thin one is nearly the same from both.
- A picture without rings is the same as before, to the last bit.
