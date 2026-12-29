# New York, from the satellite view down to a material

For whoever goes on with the lower half of Omnia: the way from 637 km over New York down to a brick and into it, at any date since 1624. It was written on 29 December 2026 at 06:10 UTC, and mended at 06:45, for somebody who has nothing but this repository.

The owner's goal, in their words: "I want all of new york so I can zoom in ALL the way from EARTH level", like "a google earth which only new york works", smooth, and with the date working at every step. Every object has "their OWN animation transition for material scale detail", so a visitor who zooms never comes to a dead end. The owner has said: "stop asking me questions!" So choose the best way yourself, write down in a line what you chose, and go on.

## What works, and is in `main`

- **The whole way, by the wheel alone.** It goes from the globe to New York, down to a wall, a roof, a street or a lawn, and into what that is made of. [handovers.md](../handovers.md) has a line for each place where one way of drawing gives way to the next, and says whether it holds. [D-0170](../decisions/0170-who-draws-what-on-the-way-down.md) says who draws which width.
- **The town in `content/new-york`** is the middle of New York, 13 km wide, as a recipe. All five boroughs since 1624 come out of a pack, and that pack is not published yet (see below).
- **Nothing is a dead end.** `npm run check` refuses a town in which something leads nowhere ([D-0213](../decisions/0213-nothing-on-a-ground-is-a-dead-end.md)).
- **What a ground is made of shows from about 8 m across on:** the blades of a lawn, the stones in the tar, the gravel on a flat roof ([D-0258](../decisions/0258-what-a-ground-is-made-of.md)). Sorts of ground that nobody has built on have looks of their own ([near-ground.md](near-ground.md)).
- **A street keeps its paving to the last metre** ([D-0227](../decisions/0227-a-picture-is-told-from-its-ground.md)). It was seen on the software chip alone. On a real chip, look at `ground=-73.9880,40.7499` at a width of 3 m and of 12.5 m. Before the mend, 3 m showed plain grey, and at 12.5 m the slabs ended in a straight cut.
- **The pointer and the names.** A click on a wall, a roof or a street flies there ([D-0216](../decisions/0216-a-click-on-a-wall-flies-there.md)). The wheel goes to the pointer ([D-0217](../decisions/0217-the-wheel-goes-where-the-pointer-is.md)). 25 quarters and 28 landmarks have names.
- **It was seen on a real chip.** The owner's MacBook Pro with an M4 Pro rode the way at 104 to 120 pictures a second, with one gap near 30 m. Pull request 216 has closed that gap since, and nobody has ridden it on a real chip after that.

## What is not finished

| What | Where it lies | What is left |
|---|---|---|
| **All five boroughs since 1624** | The pack is cooked and proved. It was seen in twenty places between 1700 and today, in all five boroughs. Without it the public page shows bare brown ground between 1664 and today outside the 13 km, and little of the past within them | The owner uploads two files as a release on GitHub. Agents may not make a release. After that each build takes the pack by itself. [new-york-pack.md](new-york-pack.md) has all there is to know about it |
| **Runways and beaches** | The rule is in `tools/gather/ground.py`. The pack that was given to the owner on 29 December, whose sha256 begins with 780a62ff, was made before it. So Kennedy and LaGuardia have no runways there, and Coney Island has no sand | A second pack that has them was made and proved on the same day, under the same name. If the owner uploads that one, nothing is left to do here. Whoever makes a pack from the older recipe copies [`airports.json.txt`](new-york/airports.json.txt) into its folder `ground`, and drops the `.txt` at the end of its name. Whoever gathers New York anew has them by itself |

## What comes next, in this order

1. Put the pack up, and look at New York in 1700, 1800, 1900, 1950 and today, from 11 km down to 30 m, on a real chip.
2. Look at the close grounds and the flat roofs on a real chip, and measure what they cost there ([D-0258](../decisions/0258-what-a-ground-is-made-of.md)).
3. When the recipe of New York is made anew: keep trees out of the water of their own year, because some stand in the Collect Pond of 1800. Give streets their stone setts until about 1910 and no painted lines before about 1920, because a street of 1905 has yellow lines now.
4. Give some named places a better width in `content/new-york/places.yaml`. Washington Square Arch needs about 60 m. The Stock Exchange, Federal Hall, City Hall, Borough Hall and Grand Central stand behind towers, and look best from about 250 m. This does not change the key of the pack.
5. Richer, once all that is in: the elevated railways of 1900, doors in the ground floors of old houses, whose front has a gap there from 30 m, and names of the surface under the pointer, such as "A wall of brick".
6. Measure the whole way on the two measure laptops ([limits.md](../limits.md)). No limit is measured yet.

## How to look at it without a graphics chip

The page itself takes minutes for a picture of the whole city on a software chip, and sometimes never settles. These scripts are quicker. They are kept as text, because they are no part of the one command. Copy one out of `docs/handoff/new-york` to a folder of your own, drop the `.txt` at the end of its name, and run it there. The three in TypeScript run with `node --experimental-strip-types` as they are.

| Script | What it does |
|---|---|
| [`still.ts.txt`](new-york/still.ts.txt) | Draws any place of a cooked world once, with every page at hand. Set `REPO` to the folder of this repository, give it `<worlds>/cosmos/pages cosmos <folder for the pictures> 960 600`, and hand it a list of places on its standard input. A line of the list is `name lon,lat width day`, such as `tip -74.013,40.705 3000 -36353`. A picture takes 8 to 60 seconds |
| [`cook-with-pack.ts.txt`](new-york/cook-with-pack.ts.txt) | Cooks our universe with a pack from the disk, as the build does. 4 minutes and 4 GB |
| [`quick.ts.txt`](new-york/quick.ts.txt) | Runs the eleven checks of `npm run verify` that need no tests, in 7 seconds |
| [`mend_past.py.txt`](new-york/mend_past.py.txt) and [`old-roads.json.txt`](new-york/old-roads.json.txt) | The first mends four faults in the past of a finished recipe. The second is a piece of recipe with the old roads up Manhattan before the grid, and goes into the folder `ground` of that recipe as it is. Whoever makes the recipe of New York anew with `tools/past` has to run it again, or better, puts its rules into `tools/past` |

A day counts from the first of January 2000. On 21 June it is -109401 in 1700, -72877 in 1800, -36353 in 1900, -18091 in 1950 and 9668 in 2026. The street is often hidden from close by, because the eye leans at 45 degrees and a house stands before it. These places are open: the lawn at `-73.97510,40.77170`, the car park at `-73.84800,40.75500`, the square at `-73.99755,40.73085`.

## What was tried, and what it taught

- **A flat picture and the land have to agree on their middle.** The cover of the ground is drawn flat, and the land with its heights. If each takes its own middle, the paving goes missing near a street. The middle is where the line of sight meets the land as it is drawn ([D-0227](../decisions/0227-a-picture-is-told-from-its-ground.md)).
- **Metres that run to thousands are too coarse for a grain of sand.** A number on the chip has seven figures, so at 6,000 m its steps are half a millimetre. The close grounds count from a corner that lies some 100 m away.
- **The recipe does not go into the key of a pack.** A better recipe makes another pack under the same name. A change to `cook/ground`, `cook/lives`, the sizes in `kit/templates` or the sample in `town.pack` changes the key, and then the owner has to upload 470 MB again. So bring such changes together.
- **The software chip works through every branch of a shader, also those that no pixel takes.** A roof from close by takes it four times as long as a street. With the walls taken out of the shader it takes as long as the street, though no wall is in the picture. So its times say nothing about a graphics chip. To lay down first how near all houses are, and then to paint only what is seen, brought nothing there.
- **Pale triangles in a picture of the tests** come from the drawing tool of the tests. It gives each page eight pieces of room, and the engine gives sixteen.
- **An edge of a cell in `mud`** goes over from one stone to the next within a twelfth of a cell. Whatever follows from the share of a cell shows teeth there. Keep that strip dark.
