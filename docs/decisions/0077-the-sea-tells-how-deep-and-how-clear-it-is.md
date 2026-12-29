# D-0077: The sea tells how deep it is, and how clear

- Date: 29 December 2026
- Status: accepted for how it is told and drawn. How bright a floor of sand is, and how ragged a new shore, is ours, looked at on the software chip, and may change
- Decided by: the agent that draws the Earth from space
- Raised by: the dated coasts of an ice age. The third part of a tile ([D-0076](0076-the-ground-follows-the-date.md)) had one number for two things: how deep the sea is, and how pale it looks. Muddy water was told as 34 m or more, so that no turquoise shone out of it. So the plains off China stayed under water when the sea was 52 m lower

## Decision

**Under water two of the four numbers of `times` have a meaning of their own.**

| Number | What it tells under water |
|---|---|
| `deep` | How deep the sea is, in even steps of 1.5 m down to 160 m. No sea has fallen further |
| `leaves` | What the water gives back beside the blue of its depth. Above the middle that is its floor, as a share of the light of white sand with no water over it. Below the middle it is mud, as a share of the light of the thickest. Both are told as a square root |

**A lake and a river have no depth.** They are told as dark land is, and keep their water whatever the sea does. A basin that lies below its own pass, like the Black Sea or the middle of the Baltic, is told as the deepest, because it keeps its water too.

**A shore at a date is where the floor comes up.** The kit takes the fall of the sea from the depth.

- What comes up goes on from the land beside it: its colour is that of the nearest land, mixed with that of an open plain. Snow and old ice lie on it as they do on other land.
- Its new shore has bays and spits some 5 m high, drawn from the place and not known. A line as even as the numbers would look like a contour on a map.
- Over a floor that is still under water there is less water, so more of it is seen. The share that is told says how clear the water is, and that stays as it is.

**The number of the sea without any depth lies apart from that of dark land.** Twenty steps of a byte are between them, so a tile that comes back a little uneven does not turn a shallow bay into land.

## Why

- The depths are right where they can be looked up. A test holds ten places against the charts, from the Dogger Bank with 21 m to the edge of the shelf before New York with 111 m.
- Depth does not say whether a floor is seen. Mud hides one under 2 m of water in the Yellow Sea, and over the banks of the Bahamas it is seen under 20. The [satellite pictures](0074-the-real-earth-from-above.md) of the same map tell the two apart: clear water over a floor loses its red and keeps its blue, and mud gives back more red and green than blue. No floor is looked for under 40 m.
- The mud of the Yangtze, the Amazon, the Ganges and La Plata is one of the things that anybody knows from pictures out of space. It has its place now, and costs no number of its own, because no floor is seen through it.
- With one number for each, neither has to bend for the other.

## What it gives up

- Depths beyond 160 m, which nothing asked for.
- A coast at a date is as right as the depth in a folded tile. At 2.4 km a pixel half of the shelf comes back within 1.5 m, and 95% of it within 12 m.
- Mud lies where it lies today, at every date and in every season. Rivers brought it elsewhere when the sea was low.
- A lake has the size of today on every date. So the wide lakes beside the great ice are missing, and so is a Caspian that stood higher.
- A sea that stands higher than in the picture drowns no land.
- The third parts of all sheets take 10.5 MB in the repository, 1.5 more than before.

## What it changes

`contract/ground-by-date.ts`, `contract/pictures.ts`, `cook/map/pictures.ts`, `engine/stages/surface/dated.wgsl`, `kit/shaders/by-date.wgsl`, every `times` file in `content/cosmos/earth`, and [D-0076](0076-the-ground-follows-the-date.md).

## How it is tested

- `tests/content/maps-from-above.test.ts`: the depth of the Earth's sea at ten places, lakes and basins that keep their water, floors that are seen over banks of sand, and mud before four great rivers.
- `tests/kit/by-date.chip.test.ts`: what the shader makes of the two numbers, at the usual height of the sea and below it, and the colour of a little mud and of much. `tests/draw/by-date.chip.test.ts`: a shallow sea falls dry in an ice age, a lake does not, and only clear water shows its floor.
