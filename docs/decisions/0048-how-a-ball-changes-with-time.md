# D-0048: How a ball changes with time

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds a fifth sort to the crossings in time of [D-0010](0010-the-real-scope.md). It says where the join of [D-0040](0040-what-is-in-front-and-what-stands-in.md) lies while a body changes, and gives the eye time where [D-0044](0044-where-two-rules-of-a-view-meet.md) let it jump
- Changed by: [D-0101](0101-how-the-eye-leans-and-which-way-is-up.md). Where the ground of a chosen body comes or goes, it is in front all through the change in a view so close by that the eye leans back over it
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the merged plan, before the brain and the System stage were built. The owner asks that time is always smooth (R6), and a ball could only change in one step. The design says that a body has no ground in the hours after a collision, and no recipe could say so

## Decision

### From one phase to the next

**A body goes from one phase to the next over a time that its recipe gives.** The field `takes` says how long that is, counted from the date of the phase.

| What | How it changes |
|---|---|
| Its size, its light and its look | At one speed, from the phase before to this one |
| What it is made of | In one step, at the date |

- The light of the one phase goes down as that of the next comes up, and the colour is the mean by how much each still gives ([D-0028](0028-a-thing-between-two-others.md)). So a light that comes or goes keeps its own colour all the while.
- The two looks are mixed on the one surface before it is lit. So the ball stays one thing with one outline, and every pixel of it has one owner.
- Every phase after the first says how long its change takes, if anything of the change shows. A change is over when the next one begins. A recipe that does not keep to this is refused, and so is a phase in which nothing changes.

**A phase says whether its surface is stable.** It is, unless the recipe says `surface: not stable`. A body in the hours after a collision has none that is, and neither has a cloud that still gathers. A star that has settled counts as stable, because it can be seen as a globe. While its surface is not stable, a body is seen against the stars, and nothing lies on it. A recipe that puts something there is refused.

### The ground while a body changes

**The ground is there from the start of a change to a stable surface, and until the end of a change to one that is not.** This is the overlap of a crossing in time. Over it both sides are prepared.

**Each phase with a stable surface has its own join, at 45 of its radii. While a body goes from one phase to the next, the smaller of the two joins counts.** A phase without a stable surface has none, which counts as 0. So the ground of a chosen body is in front only where it is so before the change and after it. The join moves only at the start and at the end of a change, and never in between.

**For something on the ground, the larger of the two joins counts, and the eye has the time of the change to get there.** Such a thing is seen from straight above its own place. So where the ground is in front on one side of the change only, the eye goes over to that place, or comes back from it.

| The ground | The eye goes from | To |
|---|---|---|
| Comes in front | The place that the pair of the stars has under it as the change starts | The place of the thing |
| Goes | The place of the thing | The place that the pair of the stars has under it as the change ends |

- It goes the shorter way round, and starts and stops gently. The plate under the thing carries all of the way.
- It follows from the date alone. The date still converts no pair, so another date and back gives the same picture.
- This holds as well where something on the ground stands in for the chosen thing.

**Up on the way in, and how finely a map can be cut, go by the largest phase with a stable surface.** The size of a cloud from before counts for neither.

## Why

Each of these was seen with the contract, the oracles and the first tiny world as they were.

| What was missing | What it did |
|---|---|
| A time for a change | In one nanosecond the edge of the sun moved by 132 pixels, that of its planet by 15 and that of the moon by 8. Each was seen in a picture 720 pixels high that the ball fills |
| A word for a surface that is not stable | The planet kept its ground while the body that made its moon fell into it, and in the hours after |
| Time for the eye | In a world worked by hand, the picture turned by 127 degrees in one nanosecond as the ground came under a hut |

**Why a time has to be given.** Where a recipe gives none, the ball can only jump, and nobody would be told.

**Why the smaller join.** Take a star that swells to 200 times its size. If its ground came in front as it starts to swell, its disc could then be a sixth of a pixel across. All that goes round it would swing round once in each of its days.

These were left alone:

- **A join at the present radius.** It would cross the width of a view in the middle of a change, at an instant that has to be solved for.
- **One join for all dates, at the largest radius.** A star that was once a giant would swing its planets round for ever after.
- **Pairs that are converted by the date.** Another date and back would then give another picture (D-0044).
- **A way that wears off with the width, as after a click.** Here the date moves, and the width does not.

## What it gives up

- A ball that comes out of nothing still comes in one step, and so does one that goes into nothing. That waits for the kinds that can show what was there before, such as a cloud.
- Where no source says how long a change took, the recipe still has to give a time. Its evidence can say that the time is made up.
- Two looks are drawn on a ball for as long as it changes.
- While a body changes its size, its disc at the join is larger than 32 pixels, by as much as the two sizes differ.
- While the ground comes, a chosen body still turns under the eye. After a click on something on it, the ground holds still. The click itself moves nothing.

## What it changes

`contract/`: a phase has two new fields in `parts.ts`. The checks of what lies on a ground follow, in `fit/ground.ts`, `fit/counts.ts` and `opened.ts`. `docs/design.md`: the lead, "Three frames", "Four stages draw everything", "Crossings" and "The ten kinds of asset". `docs/glossary.md`. `docs/changes/0009-the-brain.md`, `0012-surface-far.md` and `0013-system-and-first-crossings.md`. The oracles in `tests/oracles`, and the balls of both tiny worlds.

## How it is tested

For gates 1, 2 and 4.

- `tests/contract/bad` holds an example of each recipe that is now refused.
- `tests/oracles/ground.ts` says what a ball is at a date. `ground.test.ts` holds a lamp by hand, through every sort of change. In both tiny worlds no ball jumps at the start or at the end of a change.
- `moves.test.ts` holds the joins of a ball by hand, and the way of the eye to a hut and back. In both tiny worlds everything on the ground is seen without a jump through every change of the ball under it, from close by and from between the two joins.
- The two worlds together hold a ball that gains a ground, one that loses it, one that looks another way, one of which only the material changes, one that comes later than its thing, and one that goes before it.
