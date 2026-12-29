# The Sun, the planets and their moons

For whoever goes on with how these bodies look, and has nothing but this repository. Written on 29 December 2026.

![Sixteen bodies, each from the side that the Sun lights](../pictures/sixteen-bodies.jpg)

This is how they are to look. Space looks natural here, and has no ink.

## What works

| Bodies | Drawn from | Where |
|---|---|---|
| Mercury, Mars, Jupiter, Pluto, the Moon, Phobos, Io, Europa, Ganymede, Callisto, Mimas, Enceladus, Tethys, Dione, Rhea, Iapetus, Triton, Charon | A real map | `content/cosmos/<body>.yaml`, with its sheets in the folder of the same name. [`tools/bodies`](../../CONTRIBUTING.md#the-real-map-of-a-planet) made them |
| The Sun, Venus, Saturn, Uranus, Neptune, Titan | A look by rule | `kit/looks`: `star`, `thick-cloud`, `pale-gas`, `hazy-gas`, `blue-gas`, `orange-haze` |
| Deimos, Miranda, Ariel, Umbriel, Titania, Oberon | A plain ball of rock or ice | `content/cosmos/solar-system.yaml` |
| The rings of Saturn and Uranus | One flat sheet for each swarm | `content/cosmos/saturn-rings.yaml` and `uranus-rings.yaml` |
| The orbits of the planets | The elements of E. M. Standish, stretched as they truly are | `content/cosmos/solar-system.yaml` |

The Earth from space is a topic of its own. Here only its first face counts, which it has as every other body has.

**On the way in, a body is drawn in five ways, one after another.**

1. From far off it is a point of light in the mean colour of its map.
2. Then it is a ball with a coarse picture of its whole ground. That lies in the page of its parent, so it is there before any tile ([D-0198](../decisions/0198-the-face-of-a-body-from-afar.md)).
3. The tiles of its map come out over that ([D-0172](../decisions/0172-the-ground-as-seen-from-above.md)).
4. Closer than its map is sharp, a pattern of its own kind of ground lies under the map ([D-0195](../decisions/0195-what-has-no-ground-has-no-ink.md)).
5. Then comes the ground itself, as anywhere.

A real map begins at the age of the ground that it shows. Before that the body has a look by rule.

## How to see it

```
npm run build
npm run faces -- mars pluto saturn
npm run prove -- content/cosmos block:cosmos/mars
```

The first command takes about five minutes, and puts our universe into `dist/worlds/cosmos`. The second draws bodies from their lit side into `cooked/faces/`, without any tile and with all of them. The third films every handover of one body, tiles that come late among them, and says what jumps by more than a quarter of a pixel. None of them needs a graphics chip or opens a window. To see the page itself, [handovers.md](../handovers.md) tells how to film it. That opens a large window of Chrome, which gets in the way of whoever is at that machine. With `--software` it opens none.

These tests hold the bodies:

- `tests/content/maps-from-above.test.ts`: each map lies the right way round, held against places that anybody can look up.
- `tests/content/faces.test.ts`: each map has a coarse picture. The cook makes none, and says nothing, if a map has not just six plain sheets at level 0.
- `tests/content/solar-system.test.ts`, `moon-and-days.test.ts` and `giants.test.ts`: orbits, days and leans, held against the sky.
- `tests/draw/rings.chip.test.ts`, `looks.chip.test.ts` and `from-above.chip.test.ts`: the drawing.
- `python tools/bodies/test_bodies.py`: the tool that makes the maps. The one command does not run it.

## What is not done

No work on this lies on a branch. What is written here came into `main` with the last of it, [pull request 217](https://github.com/cottrellashley/omnia/pull/217).

- **Nothing here was timed on a laptop.** The parts to look at first are the rings where they fill the picture, and the pattern of the ground close over a body.
- **The Earth lacks its snow, the ice on its sea and its lights by night until its first tile is here.** On a date between 10,000 BC and today it has today's coasts and fields until then.
- **A moon throws no shadow on the rings of its planet** ([D-0180](../decisions/0180-how-rings-are-drawn.md)).
- **A name can still touch a ring** where marks crowd in on both sides of it ([D-0099](../decisions/0099-a-name-goes-to-the-left.md)).
- **No tiny world has a body with rings.** The plan wants one in the second ([change 0017](../changes/0017-deep-space.md), step 7).

## What to do next

1. Have the owner look at Saturn, Jupiter and the first view on a measure laptop, by the steps in [slowest.md](../slowest.md). If the rings are slow, begin in `kit/looks/rings.ts`.
2. Give the plain moons a map. For each, look for an open one, check its licence at its source, and add it to `SOURCES` in `tools/bodies/bodies.py` with a function that gives it its true colours. Then make it, fold it, and add its places to `maps-from-above.test.ts`. Voyager 2 saw little more than the southern halves of the moons of Uranus, so the rest has to stay plain.
3. Mind the page that holds all planets. It has 99 of the 128 KiB that a page may have, and each new map adds 2 to 3. The cook refuses a page that is too large. Then the outsides of a parent have to be cut into several pages.

## What was tried and failed

- **Mixing numbers in place of colours.** The amount of snow and the strength of the lamps went evenly from the coarse picture to the tiles. So the edge of the snow swept over the ground, and jumped by 2.39 pixels. Each side is worked out to its colour first now, and the colours are mixed (`engine/stages/surface/dated.wgsl`).
- **Telling the shore far out to sea.** Two pixels of the coarse picture are enough. Further out it only made the page of the planets 3 KiB heavier.
- **Small craters as large as a pixel of the map.** They slid over the ground on the whole way in. `tests/kit/grains.chip.test.ts` holds them still now.
- **A round Saturn.** It looked like a marble in its rings. A ball may be flat now ([D-0196](../decisions/0196-a-ball-may-be-flat.md)).
- **A map as its makers show it.** Most are stretched for study, and have light and shade on their hills, which the engine then lights a second time. Each body has a function in `bodies.py` that takes both back.

The dark top of Uranus is no fault. It is night there.

## What does not lie in the repository

- **The raw maps**, about 13 GB. `SOURCES` in `tools/bodies/bodies.py` names each file, and the top of that file says where it is free to load. They are needed only to make a map anew.
- **How many pieces a ring has** was worked out by hand. It is the depth of the ring in the table of its source, times its area, over the mean area of one piece. `amountOfAll` in `contract/crowds.ts` gives that mean for the sizes under `each`.
