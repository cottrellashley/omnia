# D-0135: What is there by the many

- Date: 28 December 2026
- Status: accepted. Every number here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0018
- Raised by: Lower Manhattan, which has 109,000 trees, 2,000 km of lanes for cars, and 42 lines of ferries. A page of stays holds 512 of them ([D-0130](0130-what-stands-on-the-ground.md)), and no recipe could name a tree

## Decision

**A ground has crowds.** A crowd is all of one sort that is there by the many: trees, cars, boats, street lamps, people. Its `look` is a name that the kit knows, and it has its years. None of its members can be chosen, and none has a recipe of its own. `contract/ground-crowds.ts` has the form.

**A tree stands where the recipe says.** It is told by four numbers: how far east, how far north, how high and how wide.

**All else is laid out along lines.** The recipe gives a line, how far to the side of it they go, how far one is from the next, and how fast they are. Without a speed they stand.

**Where somebody is follows from the date alone.** Whoever goes along a line goes a whole number of rounds a day. So a share of the day gives the place, the same moment always shows the same, and midnight makes no jump. Nothing is simulated, and nothing is remembered.

**Many of them are one stay.** Trees of about one height in a square of 128 m are one stay with a shape of its own, a grove. So is a stretch of a line of up to 400 m, with all who are on it. They lie on the same pages as the buildings, and are found and shown by the same rules ([D-0131](0131-who-is-drawn-and-when.md)). Trees below 8 m, those up to 16 m and those above are apart, so that a wide picture loads the high ones alone.

**A tree counts for 1.6 times its size.** It is a dark dab on light ground, and is seen from further off than a wall that is as high. So a tree of 20 m begins to come out in a picture 8 km high, and one of 5 m at 2 km.

**The chip draws all trees of a page in one go.** The worker gives each tree 16 bytes, behind the faces of the buildings of its page. A crown is one square that always faces the eye. It carries one of twelve pictures of a crown, which the chip paints for itself when the engine starts. Each pixel of them knows how far it stands out, so crowns grow into each other, stand behind houses, and have their light and their shadows as everything else has.

## Why

**The room.** A tree takes about 6 bytes on a page, and 32 if it were a stay of its own. A picture of 3 km of Lower Manhattan holds 22,700 trees in 135 KB before packing, among 1,150 KB for all that stands there. At 700 m it is 6,824 trees in 38 KB.

**One square for a crown.** A tree of flat pieces that looks like one takes some hundred of them. Seen from the one tilt, a picture that knows its depth looks the same, down to a picture about 60 m high.

**Rounds of a day.** A car that starts when somebody looks would be elsewhere at the next look. A whole number of rounds makes a day fit onto the next, on every date from the first car to the last.

## What it gives up

- Nobody waits at a light, turns a corner into another street, or gives way. Two that meet at a crossing go through each other.
- What goes over a bridge lies on its deck only where a recipe tells that deck ([D-0209](0209-a-bridge-is-told-by-its-deck.md)). A bridge that the map alone knows lies as low as the water, and so do the cars on it.
- One picture of a crown would be drawn too large in a view of less than some 60 m. [D-0137](0137-what-is-there-by-the-many-close-by.md) says how leaves and branches take over there.
- Trees have the same leaves all year. [D-0246](0246-trees-and-lawns-follow-the-year.md) gives them their seasons.
- Trees are drawn in a way of their own. [D-0136](0136-whoever-goes-along-a-line.md) tells how all the others are.

## What it changes

`contract/ground.ts` has `crowds`, and `contract/ground-crowds.ts` is new. `cook/ground/crowds.ts` makes groves and stretches. `kit/looks/crowds.ts` lists the sorts, `kit/templates/crowd` holds their bytes, and `kit/shaders` has `crowns.wgsl`, `crowds.wgsl` and `trees.wgsl`. `engine/stages/ground/crowds.ts` draws them. In the picture that every stage fills one bit marks a surface as rough, so that no pen draws the folds of a crown. "Close-by ground" in [design.md](../design.md) and the words "crowd" and "grove" in [the glossary](../glossary.md) say it too.

Trees and lines for a real place come from `tools/gather`, out of a map of the heights of crowns and of a map of the streets.

## How it is tested

- `tests/cook/crowds.test.ts` opens the pages of both tiny worlds as the engine does. Each tree of the recipe is there once, where the recipe has it, on its ground, for its years. The stretches of every line join without a gap.
- `tests/kit/crowd` holds the bytes, and the rows that the chip reads, against random groves and lines.
- `tests/draw/trees.chip.test.ts` draws a park before and after two of its trees were felled. All that differs is their crowns and their shadows.
