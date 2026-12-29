# D-0228: Natural ground is laid out of prints

- Date: 29 December 2026
- Status: accepted
- Decided by: the thread that builds the ground, under the owner's word that every agent acts as it sees fit
- Raised by: R64. The owner wants to zoom into ice, sand and stone at any place and date, as into a leaf. Until now ice, sand and rock each were one wash with a grain in it

## Decision

**A natural ground has a look of its own at every width, from 5 km across down to a hand.** There are nineteen of them: ice, pack ice and ice floes, dunes, bare rock, stones, blown sand, dry earth, low bushes, mud, tundra, moss, two bogs, three floors of a wood, wild grass, and the open sea. [look.md](../look.md), "Natural ground", says what each shows. As a size grows too small for the pixels it goes over into its mean, and the next one is there by then.

**All of it follows from the place alone.** No recipe tells where a crack lies, and no page holds one. A recipe says only which ground lies where, by the name of its look. So each of them can lie on any world and at any date.

**The looks read prints.** A print is a flat pattern that the chip works out once, before the first picture that shows such ground. There are five of them: soft hills, few and many to a print, ridges, and waves, few and many. Two more tables tell of plates: where the edge of each lies, and where its middle, and how much room there is round that. A look lays one print down several times, each time in another size and turned another way, and adds up what they say.

- A print closes, so it can be laid beside itself without end. What is narrower than some 300 m begins again after 6,144 m, as the pages of a cover do. Whatever is wider begins again only after 98,304 m. So no picture shows a pond or a dune that an eye finds in it a second time.
- A pixel of the plates holds the line of its closest edge, and not how far that is. So an edge is sharp and straight however near the eye comes.
- A thing that reaches no further from the middle of its plate than there is room is never cut by the next one. So a fern, a leaf on the water or a broken piece of ice is there with all of it, or not at all.
- Grains are so small that the eye sees many prints at once. So each lay of a print gives its grains other numbers, and nobody sees the print come again.
- They take 11 MB on the chip: 7 for the five prints with their smaller copies, and 4 for the two tables.

**Dry land is one land in patches.** Stones, blown sand, dry earth and low bushes read the same hills, the same dry beds and the same places of their stones (`dry-land.wgsl`). A sort says only how many of the stones it leaves. So a stone on the line between two sorts is whole, a bed runs on, and nobody sees a line. A block asks at its own middle how dense the crowd of blocks is there. Told from each pixel instead, the edge of a crowd would cut a block down to thin points.

**A look says more than a colour.** It says how much of a pixel it covers, how it leans in the light, how much it shines, and how much ink lies on it. The pen is told how the hill under it lies. So a ledge of a rock gets its line from its look, and no line is drawn where the look alone leans.

**Each look has a shader of its own, and no picture waits for it.** It is built once such ground comes near, beside the pictures. Until it is there, the ground has its mean colour. So whoever visits a town builds none of them, and one more look costs the others nothing. Looks that differ in a few things, such as a bog with flowers and one before there were any, share a file, and a line before it says which of them it is.

**A look that has water in it says whether the ink paints that water.** What is as smooth as the sea gets the strokes of the sea: the water between floes, and the ponds of the tundra. The black pools of a bog and the creeks in mud keep their own colours. The open sea has waves of its own, which the strokes would hide. So open water that covers the ground says how much of its own look shows through them. It has no ink, and says it with the number that tells of ink elsewhere. The strokes stay beside every shore, and wherever the look says nothing.

## Why

Worked out anew for each pixel, these patterns cost too much. The first version of the three did that.

What a pixel takes was estimated for the chip of the slower measure laptop, by the model of its beats in the open driver for it. It counts both sides of each branch, and leaves out the readings. It is an estimate, and nobody has measured it.

| A pixel is so wide | Ice, worked out and from prints | Dunes | Bare rock |
|---|---|---|---|
| 4 m | 577 and 553 beats | 985 and 436 | 698 and 437 |
| 25 cm | 1,404 and 835 | 1,318 and 724 | 1,172 and 685 |
| 1 cm | 2,642 and 1,416 | 1,659 and 1,071 | 1,697 and 1,199 |
| 2 mm | 2,616 and 1,570 | 2,075 and 1,258 | 2,036 and 1,456 |

The same estimate for all of them as they are now, in beats:

| A pixel is so wide | 4 m | 25 cm | 1 cm | 2 mm |
|---|---|---|---|---|
| Ice | 561 | 856 | 1,448 | 1,603 |
| Pack ice, and ice floes | 459 and 449 | 1,265 and 1,223 | 1,616 and 1,575 | 1,671 and 1,618 |
| Dunes | 448 | 736 | 1,086 | 1,269 |
| Bare rock | 448 | 715 | 1,229 | 1,485 |
| Stones | 150 | 832 | 1,964 | 2,329 |
| Blown sand | 295 | 1,106 | 2,648 | 3,032 |
| Dry earth | 193 | 1,159 | 2,784 | 3,111 |
| Low bushes, beside a bush and under one | 249 | 1,510 and 583 | 3,054 and 671 | 3,381 and 1,376 |
| Mud | 199 | 551 | 1,184 | 1,378 |
| Tundra, and moss | 287 and 182 | 447 and 344 | 1,187 and 665 | 1,280 and 762 |
| Bog, and old bog | 162 | 320 | 1,062 and 821 | 1,189 and 952 |
| Floor of leaves, of needles and of ferns | 242 | 679 | 2,310, 1,758 and 1,694 | 2,790, 3,021 and 2,148 |
| Wild grass | 129 | 445 | 1,342 | 1,423 |
| Open sea | 547 | 1,130 | 1,899 | 2,371 |

A thousand beats are about 4.4 ms for a whole picture of 5.8 million pixels on that chip. So a floor of needles or dry earth from right above it would take some 13 ms, and is too heavy for the best quality there. `tests/kit/wilds/m1/weigh.ts` makes this estimate for any look.

The first three in one shader took 28 s to build on the software chip, so each test that draws a picture would have waited for that. Alone each takes about 2 s there.

A brick, as the looks from space use it, holds a pattern through all three axes. Ground is flat. A print needs two axes, and one reading of it reads half as many numbers.

## What it gives up

- 11 MB on the chip, once such ground has been shown.
- The first time that somebody comes near such ground, it has one even colour until its shader is built. How long that is on a laptop is not measured.
- The pattern does come again. The small shapes do so after 6,144 m, among wide ones that are others there, and the whole after 98,304 m. The ground shows its look from a width of 8,000 m down. A wide screen takes in some 14 km then, so no picture holds the same spot twice.
- No crack of a real glacier and no real dune lies where it does in nature. Where a survey tells the ground, its heights stay true, and the look lies over them.
- What a look shows is flat. A ledge or a crack has its light, its shade and its line, but it throws no shadow on what lies beside it, and hides nothing.

## What it changes

`kit/shaders/prints.wgsl` works the prints out, and `kit/shaders/printed.wgsl` reads them. `kit/looks/wilds` holds the looks, each in a file of its own. `engine/shared/prints.ts` lays the prints on the chip, and `engine/stages/ground/cover.ts` draws with them. `engine/draw/behind.ts` leaves a part that few pictures need until one asks for it. In [look.md](../look.md), "Natural ground", and in [design.md](../design.md), "One engine worker", the same.

## How it is tested

- `tests/kit/prints.chip.test.ts` asks the chip for numbers. A print is as steep as its heights say, its waves go where it says, it closes, and it goes over into its mean. Each plate is what a slow and simple program finds for the same place (`tests/oracles/split.ts`).
- `tests/kit/wilds.chip.test.ts` holds each look to six rules. It goes on from page to page without a seam, it shows no place twice from high up, it has something to show at every width, it has no patch that glows, it keeps its colour while somebody zooms, and from afar it has the colour that stands on the list.
- `tests/draw/wilds.chip.test.ts` draws each on a made-up ball with the whole engine. It stays where it is while the view moves over it.
