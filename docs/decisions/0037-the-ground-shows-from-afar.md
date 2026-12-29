# D-0037: A body shows the picture of its ground from afar, and its point of light fades into its ball

- Date: 28 December 2026
- Status: accepted for how it works. The widths are proposals
- Decided by: the agent that built change 0013
- Raised by: the first film of every way in through the real Solar System. From afar the Earth was all sea, and each planet and moon flashed on the way in

## Decision

**A body that has a picture of its ground ([D-0172](0172-the-ground-as-seen-from-above.md)) shows it long before its globe takes over.** The picture begins to come out where the view is 360 radii wide. In a picture 720 pixels high the disc is 4 pixels across there. At 120 radii, where the disc is 12 pixels across, all of the picture is out. The crossing from the ball into its globe of tiles stays where it is, from 45 radii to a little under 6.

**From that far, only the picture is read.** That is its six coarsest tiles at most. The layers of the map come with the globe, as before.

**A pixel shows what all that it sees comes to.** Where one pixel of the screen holds more than two pixels of a tile, a square of them is looked at, no further apart than two, and 8 by 8 at most. So a small globe does not glitter as it turns.

**Two balls at most are drawn in this way, as before.** Those that the view comes close to go first. A picture that is seen from afar takes what they leave.

**A body that only throws light back goes over from its point of light into its ball while the view narrows from 720 to 240 of its radii.** The ball has a radius of 1 pixel there, and then of 3. A star keeps its point as long as before.

**The point of such a body comes out before its mark does,** while the view narrows from 180 to 45 times as wide as the way to what it goes round. So a moon is a faint point close to its planet at first, as in a small telescope, and then a bright one beside it. Its mark begins to come out there.

**A point comes and goes by even steps of its tone, and not of its light.** An eye tells dark tones apart more finely than bright ones, and a screen gives light by about its root. A bright point whose light grows evenly is there in full after a few pictures.

## Why

| On the way in | Until now | Now |
|---|---|---|
| The Earth, 260,600 km across: what an outline moves as the ball gives way to the globe | 0.98 pixel | Nothing |
| The same place: how much the light of the disc changes | 9.1% | Not at all |
| Europa, 370,700 km across: what the picture jumps by as the point goes out | 1.75 pixels | 0.08 pixel |
| Jupiter, 28.95 million km across: what the picture jumps by as the points of its moons come out | 0.71 pixel | 0.07 pixel |

Gate 4 allows 0.25 pixel, and 2% of the light.

- The look of a ball knows nothing of its own lands. It is one of the kinds that many worlds share, such as sea or rock. So the Earth had no land until its disc was 32 pixels across, and half of it was still missing at 90.
- Everybody knows the Earth, the Moon and Jupiter by their faces. A visitor who comes in from the orbits should know them at first sight.
- The coarse tiles are needed a moment later in any case. To ask for them three halvings of the view earlier means that they are here in time.

## What it gives up

- A way that goes toward a planet, and then not into it, has loaded its six tiles for nothing. That is about 66 KB.
- A third and a fourth moon beside the way have no lands, as before.
- For a small globe the chip looks up at most a quarter of what the visible half of its tiles holds. That is about 50,000 looks, one for every 18 pixels of a picture of 1280 x 720. On a laptop it is not measured.

## What it changes

`picturedOn` and `lightComesOut` in `engine/brain/widths.ts`, and `ballsCloseBy`, `sheetsShown` and `globesRead`, which follow it. `Globe.pictured` in `engine/plan`. `engine/brain/points.ts`. The word `pictured` of a ball and `add_tile` in the Surface stage. [design.md](../design.md): "One surface, from orbit to a street". `tools/prove` compares points of light and the picture of the ground as well.

## How it is tested

- `tests/brain/pictured.test.ts`: over a steady zoom the picture comes out without a step, and is all there before the crossing begins. Nothing else is asked for that far away.
- `tests/brain/points.test.ts`: in both tiny worlds every body comes out as a point, and goes over from its point into its ball, without a step.
- `tests/draw/from-above.chip.test.ts`, on the software chip: a small globe shows the mean of stripes that are finer than its pixels.
- `npm run prove -- content/cosmos`, for gate 4.
