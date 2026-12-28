# D-0026: The rules of the ink, and what the moving town showed

- Date: 28 December 2026
- Status: replaced on the ground by [D-0140](0140-ink-and-colour-on-the-ground.md), after the owner had chosen ink and colour. What it says of speed, of a passed happening, of the marks and of names is assumed until the owner confirms. No laptop has timed any of it, so every cost here is counted and none is measured
- Decided by: the agent that built change 0006
- Raised by: change 0006, which asks for the written rules of the ink, and [D-0008](0008-the-look.md), which left its choices to the moving town

## Decision

**[look.md](../look.md) holds the rules, and whatever is drawn in Omnia follows them.** Whoever changes a rule changes that page and its pictures in the same change.

### What became of the four choices of D-0008

| The choice | What the trial showed | Now |
|---|---|---|
| Strokes live on things | They hold still. Through the whole film 95% of them stray by at most 0.2 pixels, and none by more than 0.23. The limit is 0.5 | It stands, and goes further: no stroke is looked for in a finished picture |
| A drawing changes only at a band | It reads well from 2 km down to 8 m. Seen in motion are blocks, and the change from blocks to houses | It stands. A band begins by the size of its parts, and has no width that holds for all places |
| A band changes by growing | It works where all the strokes that take the place of one come at the same moment, at its own place | It stands, with that rule |
| Ink and names are drawn at the size of the screen | They are clearly crisper. Enlarged, the drawing holds, but fine strokes grow faint and small names blur | It stands, if the laptops can pay for it |

### What the picture holds that every stage fills

| What | Its form | Bytes | WebGPU counts |
|---|---|---|---|
| The colour of the wash, and how much light the thing gives | `rgba8unorm` | 4 | 8 |
| Which way it faces, and what sort of stuff it is | `rgba8unorm` | 4 | 8 |
| Which thing it is | `r32uint` | 4 | 4 |
| How near it is | `depth32float` | 4 | None |
| Together | | 16 | 20 of 32 |

**WebGPU does not count bytes as they lie.** Four channels of 8 bits lie in 4 bytes, and count as 8. Four such pictures fill the guarantee. The pinned Chrome was asked for this, by trying how much one pass may fill.

**Where on the thing a pixel lies needs no bytes.** It follows from the place of the pixel and from how near it is. The light of the trial is worked in this way.

### Outlines

- **On the ground every outline is prepared, like all other strokes.** The view is parallel and the tilt never changes. So the picture is one flat drawing that slides and grows, and the outline of a thing is always the same.
- **The outline of a ball** follows from its middle and its radius.
- **A thing with flat sides that turns** can tell for each edge whether it is an outline or a crease, from the way its two sides face.
- **An uneven thing that turns freely,** such as a sample, has an outline that is new at every turn. The trial draws none. How it is drawn is decided with the Specimen stage.

### Rules that films taught, and stills did not

1. A stroke begins at a width of its own, and is whole after 0.8 of a level. It does not wait for a whole level, so nothing comes in waves.
2. Finer strokes take the place of a coarser one all at once. When they came one by one, crowns of trees had holes in their outlines.
3. A thing is taken down as it was built. When it was built slowly and gone at once, the end was a jump.
4. A gap in the broken stroke of a typical thing keeps its place, and new gaps open between old ones.
5. How thick a stroke is, is a share of the height of the screen. So a drawing looks the same on every screen.
6. When time runs fast, strokes of gas grow longer and fewer. When as many were drawn, a disc looked like a gramophone record.

### Marks

- **Typical ground has a mark of its own:** a broken stroke and a paler wash. The design gave it the mark for an example. An example is a true one of its kind, and a typical house may never have stood.
- **A happening that has passed** gets nine short strokes round its place, which follow from the date and the pace alone.
- **A young Sun turns the dark sheet to paper.** Everywhere else space stays dark. This is the owner's to confirm, and the film shows both.

### Gas

**The cloud of the Sun is drawn with strokes alone.** It reads no bricks and walks no rays. 9,600 strokes find their places from their number and the date, and grow longer as the pace rises. That is far less work than the trial "Reading bricks of gas" stands for. A cloud that hides what lies behind it, or that a lamp lights from within, was not drawn. So the design keeps its bricks, and whoever builds a stage with gas asks first whether strokes are enough.

### How strokes are handed to the chip

Strokes that lie side by side, stand at the same time and begin within half a level are kept in groups of at most 128. A picture hands over the groups that it shows. Groups that follow each other in memory go over at one go. In a full picture of the town this hands over 1.1 to 2.5 times as many strokes as show. With one group for each tile and level it was up to eight times.

### How strokes are followed

A stroke strays by as much as it lies beside its own path, and by as much as it has slid along it since it was first seen. It jumps by as much as that changes from one picture to the next. The code that draws the strokes also writes down where it draws them, so the check sees what the chip sees. The rig follows 1,000 strokes through each film of the town, 30 times a second.

### The rig plays the films

The rig plays the town with ink at the size of the screen, then the town enlarged, then the cloud, once each and from a worker. While a film plays it is judged like the plain journey, but for the answer to an input. Then the chip is timed at three views of each part of it, pass by pass. A run now has 29 steps and is reckoned at about eleven minutes. The page of the films is published at https://omnia-zeta-six.vercel.app/look/, so that the owner can stop them, go back and look.

### Coasts from outside

The coasts, lakes, rivers, ice and cities of the globe come from [Natural Earth](https://www.naturalearthdata.com/) 5.1.2, thinned to 210 KB. Its ranges were set down by hand. Natural Earth is in the public domain and asks for nothing, not even a credit. So this prejudges none of the licences that the owner has still to choose, and it goes away with the throwaway page. It is the only outside data in the repository.

## Why

- **The first engine failed because its strokes lay on the screen.** Here strokes were fixed to the screen on purpose, and the measure caught them at once: after half a second of zoom one in twenty of them lay about 40 pixels off, or more.
- **To look for outlines in a finished picture costs reads for every pixel, and finds them anew each time.** What is found in each picture anew can move a little in each. Prepared strokes cost only where there is ink, which is on a tenth to nearly a half of the pixels. The last pass of the town reads 2.9 to 4.6 times for each pixel. The trial "Filling pixels" stands for one that reads 11 times.
- **A band by size and not by width** is what lets a hamlet and a city follow one rule. Gables of 6 m begin at a width of about 1,700 m wherever they stand.
- **Pictures were judged by eye, many times over, against the pictures that the owner had liked.** A still shows whether a drawing is beautiful. Only a film shows whether it holds, and most of the rules above were mended after a film.

## What it gives up

- **A look that is worked once on the finished picture, the same for everything.** Whoever makes a thing now also makes its strokes, or a tool of the kit makes them from its shape.
- **Bytes on the line.** Packed one by one the strokes of the town take 12 bytes each. The fullest tile takes 146 KiB at the level that begins at 2 km, 90 KiB at the one before it, and 12 to 53 KiB at the finer ones. A steady zoom has room for about 24 KB for each tile, with all layers together. So strokes of a dense town cannot be sent one by one. They are shared by all copies of a model, cut by date, or worked out in the worker as a tile is unpacked. This is for the cook, and falls due in part 1b.
- **Room on the chip.** The strokes of one small town through 600 years, with 4 km of land round it, take 44.7 MiB. A picture shows a small part of them.
- **A stroke can show up to 2 pixels behind what hides it,** because it is held against a coarser picture of how near things are.
- **Small things far away have fewer strokes than they could.** That is on purpose: a picture has about as much ink at every width.
- **The words are written in Latin capitals only.**
- **Triangles.** In the widest view seven in ten belong to crowns of leaves about eight pixels wide. The trial sends no coarser copies of them, as the engine would.
- **What was not drawn** is listed in [look.md](../look.md), "What has not been drawn yet". The first two bands follow the rules on paper only.

## What it changes

`docs/look.md` is new, with its pictures in `docs/look/`. `docs/design.md`: "When time runs too fast to show", "Four stages draw everything", "The middle of the zoom" and "The look". `docs/plan.md`: a row for `apps/look`, which `apps/rig` may use. The status of [D-0008](0008-the-look.md), [D-0009](0009-the-middle-of-the-zoom.md) and [D-0019](0019-the-rig.md). `docs/limits.md`: "Still to be given a limit". `docs/open-questions.md`: N2, N3, and questions 3, 8, 21 and 23. `docs/changes/0012-surface-far.md`: the picture that every stage fills, and the outer outline. `docs/measurements/README.md`, `docs/sources.md` and `docs/glossary.md`.

In the code: `apps/look` is new and is thrown away later. `apps/rig` plays its films, follows the strokes and times each part. `engine/gpu/timers.ts` tells passes that overlap apart.

## How it is tested

- `tests/look/strokes.chip.test.ts` follows the strokes of the town on the software chip, through three stretches of the film with zooms and late tiles, and catches strokes that are fixed to the screen. It also holds that the gaps of a typical stroke keep their places.
- `tests/rig/strays.test.ts` tests the measure itself on made-up strokes whose answer is known: beside their path, sliding along it, fixed to the screen, and with one jump.
- `tests/look/crowns.test.ts`: the outline of a crown has no hole at any width.
- `tests/look/town.test.ts`: nothing is half built where the years stand still, and the chip is handed every stroke that shows and few others.
- `tests/look/page.chip.test.ts` and `tests/rig/rig.chip.test.ts`: the page of the look, and the rig with all three films, run to their end on the software chip.
- `tests/rig/films.test.ts`: a film that misses a limit is told so, for each limit in turn.
- It belongs to gate 20. Whether it is beautiful is for the owner's gate of milestone 0.
