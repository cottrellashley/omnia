# D-0099: A name goes to the left where something lies on the right

- Date: 28 December 2026
- Status: accepted. The numbers are proposals, and the look is the owner's to judge
- Decided by: the agent that draws the planets
- Raised by: looks at the Solar System from outside. "The Earth" was written through the ring of Venus, and "The Sun" through that of Mercury. Since the planets go round on their true orbits, this comes up at one date after another

## Decision

**A name stands to the right of its mark, as before.** Where another name, the edge of the picture or the ring of another thing lies there, it goes to the left.

**It goes there only where nothing is near.** On the left a name has to be three times as far from every other ring as from its own. That is 21 pixels to come, and 14 to stay. Where it finds no such place it keeps to the right. There a ring does not drive it away, and another name does.

**It stays on its side** until something comes upon it there. In a picture that stands, no name moves.

**While time runs, no name goes to the left.** Marks pass through names again and again then. A name with a ring in it for a moment is easier to read than one that changes its side each time.

**No name jumps.** It goes on the one side, and comes out softly on the other.

**What is on the card has no name in the picture,** and is in the way of no other.

## Why

- **It clears half of them.** In the pinned Chrome, 115 views of the Solar System and of Jupiter, Saturn and the Earth with their moons were opened, at dates, widths and sides drawn by lot. By the old rule 505 names were written, and 79 of them lay on the ring of another thing. By this one 549 are written, and 38 lie on a ring.
- **A name on the left can name the wrong thing.** That is why [D-0096](0096-what-stands-round-the-picture.md) kept all names on the right. Three times as far from any other mark leaves no doubt.

## What it gives up

- Where marks stand on both sides, a name still lies on a ring.
- Nobody can count any more on a name being to the right of its mark. On the left its own mark is by far the nearest one.
- Over and under its mark a name never stands, although that would free some more.

## What it changes

[D-0096](0096-what-stands-round-the-picture.md): "Names". `docs/design.md`: "Names". In the code: `apps/omnia/spots.ts` and `names.ts`.

## How it is tested

- `tests/omnia/spots.test.ts`: a name goes to the left for the edge, for a name and for a ring, and only where nothing is near. It stays there until something is, and never goes there while time runs. In a hundred crowds drawn by lot, each name on the left is far nearer to its own mark than to any other, and none moves in a picture that stands still.
- It belongs to gate 11.
