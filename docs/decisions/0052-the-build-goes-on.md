# D-0052: The build goes on while it waits, and a view may say "not made yet"

- Date: 28 December 2026
- Status: accepted. One part is assumed until the owner confirms it: question 31 in [open-questions.md](../open-questions.md). It changes when a part begins in [D-0011](0011-milestone-1-in-three.md), what an agent does with an assumed answer in [D-0013](0013-owner-answers-assumed.md), how many requests a link takes in [D-0006](0006-the-directory.md), points 3 and 7 of [D-0009](0009-the-middle-of-the-zoom.md), and what gate 4 asks where [D-0040](0040-what-is-in-front-and-what-stands-in.md) lets another thing stand in
- Decided by: the agent that searches for faults
- Raised by: the owner's word that the build is to go faster (R36), and a search through the requirements, the reviews and the plan for what no change, part or gate takes up

## Decision

### While the build waits for a laptop or an answer

1. **A laptop.** The changes of a part are written and begun as soon as the part before it is built. Only the exit of a part waits for its numbers. If a number comes back bad, what it blames is mended before more is built on that. Milestones 2 to 6 still begin only when milestone 1 has ended, and that needs both laptops.
2. **An answer.** The choices stay the owner's, and the owner is asked. [open-questions.md](../open-questions.md) says before which change or part. While an answer is awaited, the build goes on with the one that is taken as assumed.

### What a view may say

3. **"Not made yet", in plain words,** where something is and nobody has prepared the picture of it. "Nothing here" is only for a place where nothing is. The cook counts each "not made yet" and lists it. The tiny worlds have none left at the end of milestone 1, and the block has none left at the end of milestone 5.
4. **A typical thing has a mark of its own,** and does not share the one for an example.

### What the marks and the limits mean

5. **The marks of a crossing hold where both sides draw one and the same thing.** At a birth, an end, a merger or a split another thing may come to stand in for the chosen one. The picture then goes over to it in one step, at that exact tick and at no other. The step is as long as the two lie apart. So what a happening begins or ends has to lie where it takes place.
6. **A link takes four requests in a row** with nothing held but the root: the page of the directory for its thing, the outsides on the way to it, the page of the directory for the tiles, and the tiles. Two is the count for a page whose address is known.
7. **What gives way first is the level of the whole picture.** It is drawn one level coarser, and gas in fewer steps.
8. **What a date shows on the chip is read back from a picture,** one tick before, on and after the start and the end of an entry. That part of gate 6 falls due in part 1c, which builds entries with lives.

### Where the missing work stands

9. **[contract-gaps.md](../contract-gaps.md) lists 34 gaps in the contract,** each with a mend and the part that has to close it. The contract is not frozen while one is open, unless a note puts it off.
10. **Parts 1b and 1c gain the work that no part had:** the recipe of a material, a first swarm, effects, a set of data, and the records that are missing.

## Why

- **Waiting.** The page of change 0013 forbade part 1b until both laptops had reported, and one of the two is not named yet. The plan let work go on that needs no laptop. An agent could not follow both.
- **Asking.** An agent was to ask before it built, and the owner said that the build does not stop (R34). Nothing said which of the two gives way. And for 15 of the 30 questions the column "Ask before" named a later point than the one that first builds on the answer. Change 0009 alone is the first to build on eight. Two were built in already.
- **"Nothing here".** The design stops the cook at a path that ends early. The samples that end those paths come in milestone 5. So from milestone 2 on the cook would have stopped, or a view into a rock would have said that nothing is there.
- **The marks of a crossing.** Two rules met. A chosen thing that ends hands the picture to another one, which lies elsewhere (D-0040). Gate 4 allowed a jump of 0.25 pixel at every birth and end. In the first tiny world the striker ends 2.89 × 10¹¹ m from the planet that it strikes. With the moon chosen, a picture 10,000 km wide moves by 28,800 of its widths there. In the second world a moon splits, and the same picture moves by 0.5 and by 1.2 widths.
- **The requests.** Which maps lie at a place, and on which plates, is told by the outside of the body. The way to that is told by the page of the thing. Neither can be worked out from a link.
- **What gives way.** A settled picture is drawn at one level. So detail away from the chosen thing could not give way by itself, as the page of limits asked.
- **The missing work.** Milestone 1 ends when every sort of kind stands in the tiny worlds, and no part brought a swarm, a set of data or an effect. Gate 21 needs a record of what was corrected in milestone 2, and the contract is frozen before that.

## What it gives up

- **Work may have to be done again.** If a laptop shows that the look or a join costs too much, what part 1b built on it changes too. If the owner answers otherwise, so does what stands beside the question.
- **Until milestone 5 a person can zoom into something and read that its picture is not made yet.** The proof of cover in part 1a passes with such places in it.
- **Gate 4 lets a picture jump at a birth, an end, a merger and a split,** by any length. Only the recipes keep that jump short, and nothing checks yet that they do. The list of gaps asks for that check.
- **Under load the chosen thing gets coarser with everything round it.**
- **The first tiles of a link come after four round trips.** With 60 ms for each that is 0.24 s, and 0.12 s more than the pages promised. The limit of 1 s for a jump stays.

## What it changes

`docs/requirements.md`: R36. `docs/plan.md`: the milestones, parts 1b and 1c, milestones 2 to 6, and "Still to settle". `docs/design.md`: "How a person moves", "Four stages draw everything", "The middle of the zoom", "The look", "The pass mark of a crossing", "Into matter", and promise 3. `docs/gates.md`: gates 3, 4 and 6. `docs/limits.md`: what gives way first, and the requests in a row. `docs/open-questions.md`. `docs/glossary.md`. `docs/measurements/README.md`. The pages of changes 0006, 0008, 0009, 0010, 0012 and 0013. `docs/contract-gaps.md` is new.

## How it is tested

- `tests/limits.test.ts` holds that each part ends on the gates that fall due in it.
- Gate 3 finds a planted hole, and counts what is not made yet. Its sweeps meet none in the stretch that is due.
- Gate 4 holds the instant at which the picture goes over: one tick before, on and after.
- Changes 0010 and 0013 carry the tests for the requests of a link and for what gives way.
