# D-0200: Close by, the cover of a ground is drawn from its lines

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0020
- Raised by: Lower Manhattan. One tile of its cover took 103.7 KB over the line, where a steady zoom leaves room for 24

## Decision

**A park, a stretch of a street and a sheet of water are stays** ([D-0130](0130-what-stands-on-the-ground.md)). They lie on the same pages as the buildings, with their years. The shape of each is its own line: the corners round a patch, or the middle of a way and how wide it is. `kit/templates/cover/packed.ts` is the one place that knows the form.

**The engine draws the lines themselves.** Before anything else it draws all of them flat into two pictures of the ground, as the eye sees it, from the lowest layer to the highest. The land then takes its colour from there ([D-0201](0201-the-land-is-a-net.md)). So a kerb is as sharp as the screen at every width, and the ground costs the same however many lines it is made of.

**How soon a piece shows follows from how broad it is.** A way counts as 3.6 times its width, and a patch as 1.8 times its breadth. So a street of 10 m begins to come out in a picture 9.6 km high, and is out in full at half of that.

**A round piece has as many corners as its size calls for.** A bend strays from the line of the recipe by no more than 1/512 of the size of its piece, and by no more than the smallest thing that the ground shows. For a small piece it is an eighth of that smallest thing. So a round wood 280 m broad is off by 1 m at most, and has about 45 corners, not 115.

**A way is cut at 400 m.** So a picture does not ask for much of what lies far beside it.

**The map of a ground is for wide pictures alone.** It shows nothing that is smaller than 80 m, and on a ground wider than 15 km nothing smaller than 1/160 of its width. All that is left on it is drawn by its lines, in full, in every picture up to 38 km high.

**A page of stays says how far they reach.** A long street counts as small, because it is narrow. So nobody can tell from the largest size on a page how far beside a picture that page still matters.

## Why

The cover of the middle of Lower Manhattan is 10,700 pieces. Together with 4,780 buildings they take 538 KB on 97 pages, over the line. As tiles, the finest levels of that cover alone were too heavy for a steady zoom, and a kerb of 24 cm would still have been a blur.

One tile can hold all of a city. The map of the five boroughs of New York, 60 km wide, was cooked with all that is broader than 80 m, and its fullest tile took 62 KB, where a steady zoom has room for 24. With 1/160 of the width, which is 375 m there, its fullest tile takes 21.9 KB. With 1/192 it still took 26.2.

These numbers come from the cook. No laptop has measured what the drawing takes.

## What it gives up

- On a ground 60 km wide, whatever is between 80 and 375 m broad is missing from pictures more than 38 km high. It is 2 to 7 pixels broad at that width.
- A layer that is shown only when somebody asks for it is on the map alone, so it is coarse close by. No recipe has one yet.
- Between 38 km and 5 km the streets come out one after another, the widest first.
- The two pictures of the cover reach 1.25 times as far as the picture, to every side. The middle of a picture lies on the ground that the eye sees there ([D-0227](0227-a-picture-is-told-from-its-ground.md)). So a picture of the roof of a tower has the cover of the streets far below it. Ground that lies so much higher or lower than that place that it shows what is further away has no cover there.

- Seen from 100 m or less, the edge of a large round wood or meadow is made of straight pieces some 20 m long.

## What it changes

`contract/lives.ts` has `reach` on a page of stays, so pages have to be cooked anew. `cook/ground/patches.ts` is new, and `cook/ground/cover.ts` makes the coarse map. `kit/looks/grounds.ts` lists the sorts of cover, and `kit/looks/cover.ts` hands over how they are drawn. `engine/stages/ground/cover.ts` draws them. "Close-by ground" in [design.md](../design.md) says it too.

## How it is tested

`tests/cook/patches.test.ts` holds how far a random round wood strays, and how many corners it has. It opens the pages of both tiny worlds as the engine does. At thousands of places and at every date on which something changes, each layer lies there or not just as an oracle says, which walks along the lines of the recipe. `tests/cook/cover.test.ts` holds the map from afar against the same oracle. `tests/kit/cover` holds the bytes and the triangles. A test that reads the drawn picture back is still owed, and comes with the next piece of change 0020.
