# D-0039: What comes late rises from its ground

- Date: 29 December 2026
- Status: accepted for how it works. The time that it takes is that of [D-0036](0036-a-late-tile-comes-out-softly.md), and a proposal like that one
- Decided by: the agent that built change 0013
- Raised by: a ride from the satellite view into the real New York, over a line of 30 Mbit/s. Houses came after the pictures that asked for them, and then stood there all at once, whole blocks in one picture

## Decision

**What stands on a page that a picture has had to do without rises from the ground, evenly, in half a second.** Houses, trees and whoever goes along a street all do so. A house begins in the colours of the ground under it, and turns into what it is. By night it begins with the light that street lamps throw on that ground. Its foot is in the ground from the start.

**What comes out by its size begins in those colours too.** A house comes out once it is a few pixels large, and it is flat at first. So it looks like its ground, and like itself once it has come a quarter of its way out.

**What stands in for others waits for them.** From afar one cluster stands for the houses of a block ([D-0156](0156-a-cluster-stands-for-its-houses.md)), and it sinks once those are out by their size. Where their page has come late, it stays until they have risen, and sinks after that. So no place is empty in between. It is gone in any case by the width at which the directory does not name it any more, and it never comes back for another page that is late.

**The page of the years before or after can stand in for one that is missing.** [D-0278](0278-earth-change.md) replaces the original choice to draw at that page's first or last instant. A row must still be alive at the date of the picture. The requested page has priority. Leave the other detail pending where a duplicate is possible.

**The cover of a page comes in with it.** Streets, parks and water turn opaque over the look of the ball, which lies under all of the cover until the last of it is out. The lowest layer of a ground lies under every other one, so it comes last. Otherwise it would show through them on the way. Ground that still looks like the ball has no line of ink round it.

**No picture waits for a shader because of this.** What lays the ball under its cover is one of the shaders that are built behind the pictures ([D-0166](0166-the-first-picture-waits-for-a-globe-alone.md)). On a first visit that opens in a town it may not be there yet. Until it is, the ball itself shows wherever the cover is missing.

**A page that comes before any picture asks for it is not late.** All of it is drawn at once, as before.

**Nobody remembers what was drawn before,** as with tiles. The room of the engine notes when each late page came, and how far each cluster had gone in the last picture. All else follows from the view and from what is held. The settled picture is the same as before this note, but for the clusters that are sinking: they now take on the colours of their ground as well.

## Why

The ride goes from a width of 8,000 km to one of 60 m, at 3.3 halvings a second. The whole engine ran over an imitated line, with the world of the public page.

| The line | Pages with houses that came late | Of those, how many brought something that stood there at once, grown by more than a tenth: before this note | With it |
|---|---|---|---|
| 100 Mbit/s, 20 ms | 2 | 0 | 0 |
| 30 Mbit/s, 60 ms | 349 | 239 | 0 |
| 10 Mbit/s, 80 ms | 488 | 108 | 0 |

- The first of those pages are asked for at a width of 11.8 km, where the ground begins to rise. The line is full of pictures from above at that time. A better order of loading would make fewer of them late, and never none.
- A solid that rises hides more and more, and is never half there. No shadow and no line of ink has to be drawn twice.
- A house that had only just begun to come out by its size was a flat patch in the colour of its roof, and it was there at once. In one test that was five times as many pixels as are left now, and those lie along a wall on ground that slopes. By night a house that rose was a dark patch on a street in lamplight, five times as large as what is left.
- In one test a river comes late over its fields. Where all layers came in evenly, the fields showed through three in ten pixels of the water on the way. In New York the pale floor of the town made the whole harbour pale. Now less than one pixel in a hundred shows any of it.

## What it gives up

- A house that comes late is as high as it gets half a second later than it could be.
- What was born or ended between the page that stands in and the date itself still comes or goes at once.
- A cluster waits for no house whose page the directory has not named yet.
- The layers above the lowest one still show through each other a little, for as long as they come in.
- While any page is late, the ball under the ground is worked out once more, also in pictures narrower than 4 km. While the view moves, that takes a quarter of the pixels ([D-0169](0169-the-ball-under-the-ground.md)). It costs time on the chip, and nobody has measured how much.
- In the first seconds of a first visit, a house that comes late begins in its own colours where no cover lies under it.
- Where nothing covers the ground, it changes at once from the look of the ball to its own, when the last late page is out. The line of ink beside a street on such ground is missing until then.
- The heights of the ground still come at once. On that ride they were at most 33 ms late.

## What it changes

`engine/brain/rising.ts` is new, and `standing.ts`, `lives.ts` and `plan.ts` beside it go by it. `Known.gone`, the pages of stays and `isCoverLate` in `engine/plan`. The room in `engine/run/held.ts`. `lives.wgsl`, `faces.wgsl`, `trees.wgsl` and `kept.wgsl` in the kit, and the stage Ground. [design.md](../design.md): "One surface, from orbit to a street". [limits.md](../limits.md): the row for what was not here in time. [D-0036](0036-a-late-tile-comes-out-softly.md) no longer names houses among what comes at once.

## How it is tested

- `tests/brain/rising.test.ts`: a town whose pages come at random times, on the way in and as the date moves. From one picture to the next nothing rises or sinks by more than one step of the way. No block is without both its houses and its cluster, and no cluster comes back.
- `tests/run/town.test.ts`: the whole engine on the way into a town over a slow line.
- `tests/draw/rising.chip.test.ts`: on the software chip, the first picture with late houses in it is the same as the last one without, at three widths. A house that begins to come out by its size is hardly to be seen. A river that comes late shows nothing of the fields under it. A tower that comes late finds the ground at its foot where that lies past the edge of the picture.
- `tests/draw/lamplight.chip.test.ts`: a house that rises by night out of a street in lamplight leaves no dark patch on it.
- `tests/brain/land.test.ts`: when a cover is late, and when it is not.
- `tests/kit/lives.chip.test.ts`: how far the chip lets a stay sink and rise.
- It belongs to gates 4 and 7.
