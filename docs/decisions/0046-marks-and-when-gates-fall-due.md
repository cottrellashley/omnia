# D-0046: Which picture a mark counts in, and when a gate falls due

- Date: 28 December 2026
- Status: accepted. Every number in it is a proposal, worked out by arithmetic, and no laptop has measured one. It narrows point 7 of [D-0009](0009-the-middle-of-the-zoom.md) to settled pictures, and says which gates end each part of [D-0011](0011-milestone-1-in-three.md)
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the merged plan, before changes 0007 and 0010 to 0013 were built. Some marks could be read in more than one way, one let a planted fault pass, and some gates fell due before the thing that they test

## Decision

### The marks

1. **A mark in pixels counts in a picture 720 pixels high.** In another picture it is the same share of the short side. So it is a quarter of its number in a small picture of 320 x 180, and 2.2 times its number on a screen of 2560 x 1600.
2. **A photograph has a mark of its own: 0 pixels differ, by even one step in 8 bits.** It is for the software chip. The mark of 99.9% within one step stays with gate 1, which compares one settled view reached by different routes.
3. **"Up to four times its own size" is a mark for settled pictures.** A live picture may stretch what it holds until finer tiles come. The notice "Settled" says that such a picture is still coarse.
4. **A flash is one rise and one fall of brightness.** Gate 18 counts the two as one.

### The mode at 30 pictures a second

This is the last step of what gives way (question 7). In it a picture comes at every second refresh of the screen, and four limits are longer.

| Limit | At 60 a second | At 30 a second | The sum |
|---|---|---|---|
| From one picture to the next, for 99% | 20 ms | 36.7 ms | One refresh of 16.7 ms more |
| The longest gap | 33.4 ms | 50.1 ms | One refresh of 16.7 ms more |
| From an input to a change that is seen, for 95% | 50 ms | 66.7 ms | Four refreshes, and not three |
| Chip work for one picture, for 95% and for 99% | 13.5 ms and 16 ms | 27 ms and 32 ms | Twice as much |

Three things never give way: the date, the chosen thing, and that every input is answered in the next picture to start.

A laptop that needs this mode reports its run as a result of its own, so the mode does not count as the lowest quality. That quality, which may be in force for under 5% of a journey, is the end of the second step in both modes: 960 x 540 inside.

### When a gate falls due

A gate falls due when what it tests is built. Nothing is dropped. What moves, moves to the part that builds it.

| Gate | It fell due | It falls due now |
|---|---|---|
| 3, for the sweep | Part 1b, over the whole ruler | Part 1b from a system down. Part 1c over the whole ruler, because Deep space and the diagram at the top are built there |
| 4, for the crossings | Part 1a for two, part 1c for every row | Part 1b as well, for those that it builds |
| 5, for the flash of a collision | Part 1a | Part 1c, which brings the collision |
| 10 | Part 1c | Part 1a in plain form, because change 0011 builds its scan and its replay. Part 1c in full |
| 16 | The end of every part from 1a on, with all four journeys | Part 1a on the first stretch of "A globe to a town". Part 1b on that whole journey and on "The ground into a specimen". Part 1c on all four |

**Changes 0010 to 0012 can be done in their order.** Change 0012 draws the first plan. So changes 0010 and 0011 prove what they build on plans, on what is asked for and held, and on notices. What gates 7, 8, 9, 11 and 19 ask of a picture passes in change 0012. The first picture that a person can zoom and click comes with it.

## Why

**The size of a picture.** Pictures are drawn at 320 x 180 for the tests, at 1280 x 720 on the laptops, and shown on a screen of 2560 x 1600. A jump of 0.25 pixel in the first is 1 pixel in the second and 2.2 on the third. The page of limits did not say which was meant. It already counted the work of the chip and the join between the stars and the ground in a picture 720 pixels high.

**The photographs.** The lit ball was drawn at 320 x 180 on the software chip, and faults were planted in it.

| What was planted | The mark of 99.9% within one step | The mark of 0 pixels |
|---|---|---|
| Nothing. Two runs, and a run with the engine in the page | Passes | Passes |
| The whole picture moved by one pixel | Caught | Caught |
| One step in 8 bits, over 1% of the picture | **Passes** | Caught |
| One step in 8 bits, over the whole picture | **Passes** | Caught |
| A white mark of 8 x 7 pixels in a dark corner | **Passes** | Caught |

At 1280 x 720 the ball came out the same, in all 921,600 pixels, as the one that another agent had drawn for change 0004. So equality asks for no more than the pinned browser gives, as far as one simple picture can show it.

**The four times.** While the line is dead for 2 s, a zoom of one power of ten a second goes through 6.6 doublings. What was held is then stretched 50 to 100 times, and it passes four times after 0.6 to 0.9 s. So no engine could pass gate 7, which asks for no hole, and hold this mark for live pictures too.

**A flash.** The design lets brightness swing up to 2 times a second, and no more by 3. Two swings change direction four times a second, so a meter that counts each change would refuse what the design allows. The [W3C](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes.html) counts a rise and a fall together as one flash.

**The answer at 30 a second.** A picture takes the inputs that came before it starts. Its work takes up to 2 ms in the brain, 2 ms in the page and 13.5 ms on the chip, one after another. That is more than one refresh, so the picture is seen two refreshes after it started. The brain makes the next plan while the chip draws, so pictures come at every refresh all the same.

- At 60 a second an input waits up to one refresh for the next picture to start. So its answer is seen after 33.3 to 50 ms.
- At 30 a second it waits up to two. So its answer is seen after 33.3 to 66.7 ms, and only half of the inputs are answered within 50 ms.
- With 27 ms on the chip, the work of a picture takes 31 ms and still fits in two refreshes. With one refresh more on the chip in place of twice as much, it would take 34.2 ms. The picture would then be seen a refresh later, and an answer could take 83.3 ms.

**The order.** Nothing in part 1a draws a collision, a town or a stone. Nothing in part 1b draws Deep space. Changes 0010 and 0011 asked for gates to pass on pictures, and for a person who zooms on the software chip, before anything draws a plan.

## What it gives up

- **In the mode at 30 a second, a picture answers the hand up to 16.7 ms later than at 60.** Question 7 tells the owner so.
- **A fine screen gets a looser mark.** On a screen 1,600 pixels high a stroke may stray by 1.1 of its pixels, and jump by 2.2. The owner judges on the films of milestone 0 whether that holds still enough.
- **A photograph turns red when a change only rounds in another way.** Its pull request then replaces the picture and says why. A new build of the browser needs new pictures, as [D-0018](0018-the-chip-layer.md) says already. A machine that draws another picture with the same build is a stack of its own, and needs its own pictures too.
- **Photographs from a laptop have no mark yet.** They get one once the same view has been drawn twice on the same laptop.
- **While the line is dead, a person sees a blur, and is told that it is coarse.**
- **The laptops say less at the end of part 1a.** Gas and a town through its history are first played by gate 16 at the end of part 1c. Until then only the two films of milestone 0 say what they cost.
- **The rig judges every run by the limits at 60 a second.** Whoever builds the mode at 30 teaches the rig its four limits.

## What it changes

`docs/limits.md`: "What gives way, and in what order", and "Pictures". `docs/gates.md`. `docs/plan.md`: "What smooth means", the milestones, "Milestone 0" and "Milestone 1". `docs/design.md`: "The middle of the zoom", "The pass mark of a crossing", and promises 3, 7 and 18. `docs/open-questions.md`: question 7. The pages of changes 0007 and 0010 to 0013. `tools/verify/limits.ts` reads the new limits.

## How it is tested

- `tests/limits.test.ts` works out the four limits of the mode at 30 from those at 60. It also holds that a mark counts in the picture in which the work of the chip is counted, and that the list of gates for each part agrees with the gates themselves.
- The two planted faults of change 0007 hold the mark of the photographs.
- Gates 3, 5, 7, 16 and 18 hold the rest.
