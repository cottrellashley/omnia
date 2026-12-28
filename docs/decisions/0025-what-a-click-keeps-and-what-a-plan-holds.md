# D-0025: What a click keeps in detail, and what a plan holds

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds a field to the view of [D-0002](0002-the-view.md)
- Decided by: the agent that built change 0009
- Raised by: change 0009. "A click moves nothing" and "only what lies in the chosen thing and round it is shown" cannot both hold. And the design leaves open what a plan says, and what the brain may ask

## Decision

**A click keeps in detail what was chosen before.** The view gets one more field that can be left out, `kept`: a thing, and the width of the picture at the click. In a link it is `kept=<width>@<id>`.

- What lies in that thing goes on showing, and so do the tiles of its ground.
- It wears off by the width, just as what a click leaves over does: gone at a 16th of the width of the click, and at 16 times that width.
- One thing is kept at most, so two are in detail at once at most. After two clicks it is the one that the picture still shows anything of. Of both, or of neither, it is the one that is drawn nearer to the middle. Where both are as near, it is the later one. Where the earlier one lies in the other, both stay, because the way to it leads through that.
- What the next choice lies in is in detail anyway, and is not kept.

**A view that is a billion widths from the chosen thing opens at that thing.** They are widths of the picture that is seen. No digits are left to say where else the middle would be.

**What shifts or turns a picture by less than a millionth of a pixel is no difference,** and the view does not write it down. So a way there and back gives the same view, to the last digit.

**Right over a pole, a pair of angles also says which way is up.** The pair of another frame may not be able to say that: one on a plate, or one on something that stands in and has poles of its own. There, the way to another date and back may turn the picture round its middle.

**A plan is plain data, and it leaves the chip nothing to decide.** It can be written as text, read again and drawn again.

- Every length in it is a share of the width of the picture, and every place is counted from the middle of the picture. So what lies near the middle keeps its place in the small numbers of the chip.
- It names pages, and never slots. It gives no date to the chip: it names two grids, and the share of the way between them that is gone.
- `restsOn` lists the pages that may not go out while the picture stands. `needs` lists what the picture asks for and what is not held. Without any, the picture is settled.
- Where the grids of a tile are not held, the plan names what is drawn there until they come. First comes the same tile at another level in time, and then the coarser ones over it. A finer level in time is always true. A coarser one is what was shown before a change of pace. It counts only in a layer that grows, because one that changes in a single step could show another age. Where nothing of that is held, the coarse look shows that the parent holds.
- A ball says whether its coarse looks are held. So "not here yet" is told from "nothing there". It also says what light it gives, because a body shines as well where it is none of the four lamps.

**The brain asks, and nobody waits.** `Known` in `engine/plan/known.ts` is all that it may ask of the block. It is answered at once from what is held, and `undefined` says that a page is not here. A page of the directory that the cook never wrote is answered by an empty list. `Known` also says from which page it reads a thing from outside, so that `restsOn` can name that page. The same view with the same pages gives the same plan, because the brain remembers nothing from one picture to the next.

**The room is a table of slots for each role.** The page that was in use the longest time ago goes out first. A page that has been in use since the picture started never does. So a finer page never drives out the coarser one that is drawn in its place, and the only parent is never dropped. Where all are in use, the table takes nothing in. Whoever loads can ask before whether a page would get a slot, and which page would go out for it.

**What to ask for next** follows D-0066 for each map, and the maps take turns. Before any tile come the pages that say what is there at all.

## Why

- **Without `kept`, a click changed the picture.** Choose the giant while its planet's town is on the screen: the way to the giant does not lead through the planet. So its moon, its town and its tiles all went at once.
- **One is enough.** The design allows two things in detail in one shared room. What lies nearer to the middle is what somebody looks at.
- **Names and not slots** make a plan the same however the pages came. The test of three routes compares plans field by field.

## What it gives up

- A link holds one word more for up to four doublings after a click.
- After two clicks in one place, what the first one had in detail can be lost while it is still in the picture, further from the middle.
- The brain works each plan out anew. It keeps what it has worked out from a record beside that record, and nothing else.

## What it changes

`contract/view.ts`, `contract/link.ts` and `contract/opened.ts`: the field `kept`. `docs/design.md`: "How a person moves" and "The view". `docs/glossary.md`. `docs/changes/0009-the-brain.md` and `docs/changes/0010-the-loader.md`.

## How it is tested

- `tests/brain/click.test.ts`: a click on anything that is seen changes nothing in the plan but what is chosen, in both tiny worlds, on the way in as well.
- `tests/brain/routes.test.ts`: three routes to 1,000 random views give plans that are equal field by field. A view opens from its link as it was.
- `tests/brain/plan.test.ts`: a plan comes back from its text as it was. With nothing held, a plan asks until its picture is settled, and never shows what is not so.
- `tests/brain/ball-seen.test.ts`: a ball says whether its looks are held, and what light it gives.
- `tests/brain/pace.test.ts`: after a pause, a start and any other change of pace no tile falls back to a coarser one, and each shows what the directory names for the date.
- `tests/brain/rests.test.ts`: a plan that is made anew from the pages that it rests on, and from no other, comes out the same, however much is held.
- `tests/brain/room.test.ts`: the table is never fuller than its room, and a picture that stands still only ever gets finer.
- `tests/brain/cooked.test.ts`: under any point of a picture, the plan shows what the recipe draws there at the date.
- It belongs to gates 1, 2, 6 and 8.
