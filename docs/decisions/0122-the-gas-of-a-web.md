# D-0122: The gas of a web, and how full its threads are

- Date: 28 December 2026
- Status: accepted, but for the numbers, which are proposals until a laptop has measured them. The gas itself is drawn as [D-0123](0123-the-gas-of-a-web-is-one-cloud.md) says, and what stands here about wisps is replaced by that
- Decided by: the agent that builds Deep space
- Raised by: change 17. Drawn as [D-0121](0121-how-deep-space-is-drawn.md) says, the universe seen whole was an even ball of points, its dark ages were black, and its glow was a flat disc

## Decision

**A recipe says what each member of a swarm is.** `each: { is: crowd }` stands for a great many things that are too far off to be seen one by one, and melts away before those as they come near. `each: { is: wisp }` is a bit of the gas of a web. Without the word, each is one thing by itself. Before, a plan went by the name of the look, and the engine may not know any name.

**A web can hold gas.** A swarm of wisps is the gas between the galaxies. One wisp that has come into a thread lies along that thread, up to 2.4 times longer than a round one that covers as much, and as many times narrower. So a few dozen wisps for each empty place make unbroken threads. A recipe gives it the same seed and `voids` as the galaxies that lie in the same threads.

**The gas has a brightness of its own.** No eye could see it beside the galaxies. So it glows as brightly as looks well at every width and date, whatever light the recipe gives it, and it changes the brightness of nothing else. It is seen while a picture holds between about 7 of the empty places and a part of one: it comes in as the view grows narrow enough for the chip to lay it out, and goes out once one empty place is wider than the picture. Webs of three sizes, one in the other, hand over to each other in this way from the whole down to a single galaxy. While they do, both together are no brighter than one.

**The brain finds the gas first.** It counts the wisps that the chip will lay out, cell by cell. None of a gas is drawn while it would take more than half of the room, and all of it from three tenths down. What is left is for the galaxies. The count has to be exact: an estimate that came out too low left no room for any galaxy, and they went out for one picture on the way.

**One gas may be told twice, in small wisps and in fewer large ones.** Both lie in the same threads, because they have the same seed and the same `web`. The finer one is drawn while it takes less than 0.18 of the room, and has handed over to the coarser one by 0.3. So a web is seen over a longer stretch of the zoom, and each of the three has come in with thin threads before the next larger one begins as broad bands.

**The fuller a place in a web is, the more light comes from it.** This holds for galaxies and for gas.

| Where it lies | The share of its light | Where between the coolest colour (0) and the hottest (1) |
|---|---|---|
| In a knot | 1 | 0 to 0.3 |
| In a thread | 0.6 | 0.5 to 1 |
| In a sheet | 0.1 | 0.7 to 1 |
| In an empty place | 0.05 | 0.8 to 1 |

**No two threads are as full as each other.** Each empty place has a number from 0 to 1 thrown for it, which says how much it has let together round it. The mean over the two, three or four of them that a sheet, a thread or a knot lies between says how full that is: nothing at 0.2, and all at 0.8. Its light goes up evenly with that, from 0.15 to 0.65 ([D-0124](0124-a-web-goes-out-quietly.md)). So some threads stand out, and others hardly show, as in the sky.

**A web has no edge.** Over the last 0.4 of the square of its radius it fades away.

**Nothing in a web strays as far as before.** 0.65 of the distance between two empty places is the most, and no longer 0.9. Then the picture has to look for its members less far beside itself. One in thirteen of those that would go into a thread, and one in six of those that would go into a knot, take the next place before that.

**Nothing in a web outshines all others because it passes the eye.** It gets no brighter once it is nearer than half of the way to the middle of the picture.

**The web goes out slowly behind a galaxy that one comes nearer to.** Where fainter points no longer make up for the darker picture, the points of the web are drawn brighter: by 0.85 of a power of ten for each that the picture has lost, and by no more than 200 times. So the sky round a galaxy is never black. The web goes out as the eye comes in among the stars of the galaxy. Nobody sees another galaxy there, and the chip looks for none.

**A gas comes in as a whole, and faint.** Of other swarms, the share that is there at a date is so many of its members. Threads with every other wisp missing would be no threads. So all of a gas is there as soon as any of it is, and its share says how brightly it glows.

**What glows alone in the dark grows dark as it goes.** A picture is drawn as bright as looks well, so a glow that thinned out would have looked the same until its very end. Now a picture that holds nothing else gets no brighter for a glow that is there in part. While one glow hands over to the next, all stays as bright as it was.

**A ball of gas has great billows.** The eye looks through all of it, and small billows behind each other come to an even fuzz. So the largest in a ball are about a third of its radius, and each line of sight meets them every twentieth of it.

**The members of a swarm grow with their thing.** The radius of a galaxy, like the spread of its swarm, counts as at the last size of the thing. When all that we can see was a third as large, the galaxies in it were a third as large too. The first galaxies were small, so this errs on the right side.

**There is room for 32 swarms in a picture, and for 48 swarms and clouds together.** It was 16 and 32. The universe alone now has up to 11 swarms at one date, and each takes 160 bytes.

## Why

**Points alone show no thread.** With 24,000 of them, each thread of the universe seen whole has a few dozen. Four times as many looked no better, and their halos would have taken more of a chip than all else.

**Drawn wisps cost little.** They are drawn at a quarter of the size of the picture, as the halos are. All of them together cover about as many pixels at every width, because the ones that lie nearer are fewer. No laptop has timed them.

**The colours tell what is where.** Where galaxies lie close together, most are old and golden, and the blue ones that still make stars lie in the threads and out in the open. That much is true. That gas is golden in the knots too is drawn so, and not true: it is hottest there.

## What it gives up

- The gas is drawn, and not seen. A recipe that has gas says so in its words.
- How bright the gas of one place is beside the galaxies says nothing about how much there is of it.
- A few galaxies more lie outside of the threads than before.

## What it changes

- `contract/swarms.ts`: what each member `is`. D-0121 told a crowd by its look.
- `contract/webs.ts` and `contract/members.ts`: a member has the share of its light that it `gives`.
- `engine/brain/exposure.ts` and `strewn.ts`: the light of the gas, its room on the chip, and the web behind a galaxy.
- `engine/stages/space`: `members.wgsl` lays a wisp along its thread, and `halos.wgsl` draws it.
- `content/cosmos/universe.yaml`: gas in the dark ages and today, at three sizes, and young stars that turn into old ones.
- [limits.md](../limits.md), "What a picture of deep space holds".

## How it is proved

- `tests/gpu/space.chip.test.ts` holds each member that the chip lays out against the contract, for a web of galaxies and for the gas of one.
- `tests/contract/webs.test.ts`: the empty places are still empty, and the threads and knots are full.
- `tests/gpu/space.chip.test.ts` measures a ball of gas from its middle to its edge against its law. Before, one that thins out evenly was cut off at three quarters of its radius.
- `tests/brain/space.test.ts`: a glow hands over to the next without a change of brightness, and a lone one grows dark as it goes.
- By eye: 36 moments from one second after the Big Bang to today, and 100 widths from the whole universe to our galaxy.
