# D-0112: The way into a specimen

- Date: 28 December 2026
- Status: accepted. The widths are proposals, tried on one wall in stills, and no laptop has measured any of it
- Decided by: the agent building change 0016. The owner's words are "since EACH asset we'll have their OWN animation transition for material scale detail then user can ALWAYS ALWAYS have an nice transition when they zoom"
- Raised by: [change 0016](../changes/0016-into-matter.md), crossings 7 and 8 of [design.md](../design.md), and [D-0170](0170-who-draws-what-on-the-way-down.md)

## Decision

**The first sample of a solid is a block that was cut out of it.** Its upper side lies in the surface of the wall, and shows there from the start. Then the wall goes dark round it, from the edges of the picture inward, and the block stands alone and can be turned. Nothing flies, and nothing takes the place of anything else.

![Nine pictures on the way from a brick wall 25 cm across into one brick. The wall goes dark round a small block in its face, and the block is left standing alone](../pictures/from-a-wall-into-its-brick.jpg)

*From a wall into its brick, at widths of 25 cm down to 1.25 cm. A plain wall stands in for the real one, and in the eighth picture a visitor has turned the block. Drawn on the software chip.*

**Everything follows from the width of the view,** so the way out is the way in backwards. The widths count in reaches of the sample. The block of brick reaches 12.5 mm, and its last column is in centimetres.

| | From | To | For the brick |
|---|---|---|---|
| The middle of its face comes in, as a soft round patch too small to tell | 45 | 28 | 56 to 35 cm |
| The patch grows to the whole face | 10 | 4.4 | 12.5 to 5.5 cm |
| The wall goes dark, from the edges of the picture inward | 9 | 3.2 | 11 to 4 cm |
| The last of the wall round the block goes | 3.9 | 2.6 | 4.9 to 3.3 cm |
| The block goes over to a light, a perspective and a lens of its own | 4.6 | 2.4 | 5.8 to 3 cm |
| The turn of a visitor begins to count, and counts fully | 3 | 1.8 | 3.8 to 2.3 cm |

**While it lies in the wall, the block takes on what is seen of the wall.** The last step reads the picture of light round the middle of the face, and multiplies the light of the block with whatever makes the two agree. So the block fits a wall in the Sun, in the shade or in ink, and nobody has to say which it is. It lets go of that as it gets a light of its own.

**Each place in the picture belongs to one of the two,** apart from a soft edge. That is the second of the three ways to share a picture. The wall is lit and inked first. Then the block is laid over the picture of light, before the last step that every picture goes through.

**A recipe tells the block with a form of its own,** as in `block: { box: [8.4e-3, 6.9e-3, 5.9e-3], worn: 3.0e-4, broken: 9e-4, seed: 5 }`. The cook cuts every edge and corner a little, each by an amount of its own, and breaks a piece off at one corner. The material looks from outside as this block does.

**A sample below the first opens inside the one before it.** What it is made of comes first, over 38% of the way in, and hides whatever of the outer one lies there. Then what fills it spreads out from its middle, until nothing is left of the outer one. The colours of the whole picture go over from the one to the other on the way, so no edge is seen. It opens from 45 of its reaches on, or once the outer one has hidden what came before. At 2.2 reaches it hides the outer one.

**A sample is at least 8 times smaller than the one it lies in.** So there are never more than two in a picture. The check says it where a recipe forgets it.

**The middle of the picture slides from the middle of a sample to where the next one lies,** between 2.2 reaches and half a reach of it. A visitor who zooms straight on always arrives.

## Why

- A block that was in the wall all the time needs no trick. A cube that comes out of nowhere, or a flash between two pictures, would say that the wall and the stone are two things.
- Two whole pictures that fade into each other show everything twice in the middle of the way.
- The stage that draws the wall can change its light, its colours or its ink, and the step still fits.

## What it gives up

- The surface has to look the same all round the middle of the face, over 0.4 reaches. On an edge of paint the block takes a mean of both.
- A block does not know what lies beside it in the wall, such as a joint. It has to be smaller than one brick.
- The wall and the block are both drawn between 45 and 2.6 reaches. The largest cost is near the end, where the block fills a third of the picture.

## What it changes

[design.md](../design.md): "The view" and "Crossings". [glossary.md](../glossary.md): "A form". `contract/forms.ts`, `cook/specimen`, `engine/brain/matter.ts`, `engine/plan/samples.ts` and `engine/stages/specimen`.

## How it is tested

- `tests/brain/matter.test.ts` holds every place against a reckoning with 80 digits, over random ways down with up to ten steps, and says that nothing jumps.
- `tests/specimen/wall.chip.test.ts` draws the way from a wall into the brick on the software chip. The wall is untouched at first, the colours agree, nothing of the wall is left at the end, and small steps of the zoom change little.
- `tests/cook/forms.test.ts` holds the block that was cut out.
- They belong to gates 3 and 4.
