# D-0113: What a specimen holds, and the page of a material

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent building change 0016
- Raised by: [change 0016](../changes/0016-into-matter.md). [D-0110](0110-what-a-thing-is-made-of.md) gave a specimen its record, and left open what is in it

## Decision

**A specimen is made of pieces, and a piece of forms.** The forms are a ball, an egg, a rod, a solid with flat sides, a thread through some places, a thread that wanders about in a ball, a cloud of dots that glow, and a block that has grown together out of grains. Each says its colour in white light, how rough and how clear it is, whether it glows, and which pattern of the kit it has.

**Copies of a piece are laid out by rule**: at given places, round a ring, in a row, in a frame that repeats without end, anyhow in a crowd, or evenly over a ball. The cook works the places out, and whatever looks like chance follows from a seed.

**A cloud of dots hangs on each copy of its piece.** It strays with it, and it is there on each copy of a crowd or a frame that repeats. The cook lays all of those out one by one, so such a piece says how far it goes on.

**All motion follows from the beat.** A copy may stray, rock, spin and swell, and a wave may run along a thread. Each path ends a beat as it began it. So nothing has to be worked out while a person watches, and nothing depends on the date. A beat lasts 12 seconds, which is a proposal. Where the true time of a motion is known, the specimen says how much of it one beat stands for.

**A specimen may say where the surface lies that it is cut from**, in the field `top`. A wall can open there, because that side of the sample looks as the outside of its material does.

**The page of a specimen is laid out for the chip.** Every length in it is a share of the reach, and every place is counted from the point where the way goes on. So a place keeps its exactness however close the view comes. After a short list the page holds rows of 16 bytes that nobody has to unpack.

**The directory has a page for each material.** For each state it names every step of the way down at once, and says how the material looks from outside: its colour, how rough it is, and its sorts of grain with their sizes and shares. The cook works the outside out from the first sample, so the two cannot differ.

**Worlds can share recipes.** The recipe of a release names folders, as in `with: [content/matter]`, and the cook reads their recipes beside those of the world. Matter is described once, and serves every world.

**Every sample lies on some way.** The check refuses one that no recipe leads to.

## Why

- A sample is seen from every side and at every size between, so a picture of it would not do. Forms that the chip works out for each pixel are round at any size, and a page of them is a few kilobytes.
- A person passes twenty steps in a minute. With all of them on one page of the directory, the pages of the next samples can be asked for long before they are needed.
- A single precise number on the chip has seven digits. An atom counted from the middle of a stone would need fifteen.
- One table of what a material looks like from outside, and one of what lies in it, would come apart as soon as somebody corrected the one.

## What it gives up

- A form that is none of these has to be put together from many. A leaf or a cell wall with folds is hard to tell.
- A page holds 16,384 rows at most, and a block 256 grains.
- A crowd repeats: the same box of copies stands beside itself on every side.
- Nothing flows. Water in a sample strays about its place, and never runs away.

## What it changes

`contract/forms.ts`, `contract/specimen-page.ts` and `contract/way-down.ts` are new. `contract/specimens.ts`, `contract/pages.ts`, `contract/page-file.ts`, `contract/directory.ts`, `contract/release.ts` and `contract/world.ts` take them in. `cook/specimen` is new, and so are `cook/directory/materials.ts` and `cook/cover/matter.ts`. [design.md](../design.md), "The plan"; [limits.md](../limits.md), "Pictures"; [glossary.md](../glossary.md).

## How it is tested

`tests/contract/bad/specimens.yaml` holds a wrong example for each fault, with its message. `tests/cook/arrangements.test.ts` holds each rule against what must be so, such as four oxygens round each silicon at their measured distance. `tests/cook/specimens.test.ts` and `tests/cook/materials.test.ts` hold the pages against the recipes. The same recipe gives the same bytes on two machines (gate 22), and no first page is larger than 128 KiB (gate 23).
