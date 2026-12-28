# D-0028: A thing can always be put between two others

- Date: 28 December 2026
- Status: accepted. The limit of 64 dates is a proposal. The outside of a thing says all of this, and the brain does not go by it yet: that is the second half of this decision, and it comes with a change of its own
- Decided by: the agent that builds the way from one node to the next
- Raised by: the owner's word that "at each node we can always place a new node in between nodes within the tree" (R45). An author could do so. But whoever stands beside the new thing then lost sight of what it was put around, and of its light

## Decision

**An author puts a new thing between a parent and its child by altering those two recipes alone.** The new thing names the parent, and the child names the new thing.

**The outside of a thing says how far everything in it reaches, also where the thing is a ball.** For a ball that is as far as all that goes round it lies at most. It is left out where nothing lies further out than the ball itself.

**What lies on a ground reaches as far as what it holds there.** A town reaches to the furthest thing in it, straight through the ball, where that is largest. What another plate carries does not count, because nobody can say how far off it is on every date. A size that the recipe gives comes before all of this ([D-0143](0143-how-a-thing-grows.md)).

**The outside of a thing says how much light everything in it gives together.** That is one lamp in its middle: its own ball, its swarms and clouds, and those of all that lies in it, at any depth.

- The watts are the sum of theirs. The colour is their mean, and each counts for as many watts as it gives.
- It is told by dates. From one date to the next the light goes evenly, or it stays and then jumps, as where a star is born in one instant.
- The cook leaves out every change that puts the light off by less than a thousandth of what there is at that date. What is dark stays dark.
- It takes 64 dates or fewer. Where more would be needed, the changes that count least go first.
- A ball that is the only lamp in itself says nothing here, because its phases say it all.

**A ball that goes from one light to another changes its colour as its watts change.** The old light goes down as the new one comes up, both at one speed, and the colour is the mean by watts. Before, the colour went over at a speed of its own ([D-0048](0048-how-a-ball-changes-with-time.md)). So a light that comes or goes keeps its own colour all the while, as it did.

A thing lies in a parent for a stretch of time. Today that is its whole life. The light is added up over such stretches, so a thing that changes its parent takes its light along.

## Why

**Light has to come through a mark.** Take a planet that goes round two suns. It lies beside the thing that holds the two, so all that a picture of the planet knows of them is the outside of that thing. Without this, the planet has no light.

**A reach for a ball.** A ball with moons is a small ball and a wide system. How wide it is says when the moons can be told from the ball, and nothing else in the outside says that.

**Why by watts.** Two lamps far away look like one. What that one gives is the sum of the two at every instant, and that holds exactly only if the watts and the watts times the kelvin each go evenly. So a sum of lamps can be told by the dates of those lamps, and by none in between. And it is what is seen: where a faint red star turns into a blue one that gives a hundred times as much, nearly all of the light is blue half way there.

**Why a thousandth.** A star among many comes and goes, and nobody can see it from outside. A change of a thousandth is a quarter of one step out of 256 on a screen.

These were left alone:

- **The names of the lamps in the outside.** A cluster has too many, and each would need its place at every date.
- **Several lamps for one thing.** Who is far enough away cannot tell them apart, and who is close has the lamps themselves.
- **A place for the light that is not the middle.** It would swing with the orbits of all that shines.

## What it gives up

- The colour of many lamps together is that of one glowing body at their mean. True light of two colours is a little paler.
- The dust of a cloud takes no light away here, and neither does a ball that stands in front of another.
- The arms of a disc take away a part of the light of its stars, and that is not counted.
- What lights up and goes out more than some 30 times is told by its greatest changes alone. The faint ones between are lost.
- Whoever changes the light of one star changes the outside of each thing round it, up to the root. The cook makes those pages again.

## What it changes

`contract/`: `light.ts` is new, and says how light goes over. `outside.ts` has `light`, and `reach` for a ball. `cook/outside`: `light.ts` and `course.ts` are new. `cook/outside/sizes.ts` measures along a ground. `cook/block.ts` hands out swarms and clouds. `engine/brain/balls.ts` blends two lights by the new rule. [limits.md](../limits.md): "The line". [D-0048](0048-how-a-ball-changes-with-time.md): the colour on the way. `docs/design.md`: "Four stages draw everything" and "Crossings". [glossary.md](../glossary.md).

## How it is tested

For gates 5 and 22.

- `tests/oracles/light.ts` asks every lamp in a world in turn, and counts a swarm star by star. `tests/oracles/ground.test.ts` holds the colour on the way by hand.
- `tests/cook/light.test.ts` holds both tiny worlds, and a third with every sort of lamp, on random dates and at each date that an outside names. No light is off by more than a thousandth, and what is dark is told as dark.
- The same file: two lamps worked by hand, a star with a dwarf round it, a candle beside a beacon, a hundred flashes in 64 dates, and six swarms.
- `tests/cook/outsides.test.ts`: how far a ball reaches with its moons, and a town with what lies round it.
