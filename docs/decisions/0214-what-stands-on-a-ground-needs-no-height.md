# D-0214: What stands on a ground needs no height

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that joins the way from the satellites to a brick
- Raised by: the names of New York. Its 50 places stand on two grounds: the one in this repository, 13 km wide, and the one of all five boroughs, which comes in a pack ([D-0157](0157-a-whole-city-comes-in-a-pack.md)). The two do not lie equally high at the rim of the smaller one, and no number fits both

## Decision

**A thing on a ground that gives no `height` stands on the ground that is there.** Where it lies on a piece of ground, it is as high as that is at this place. Where a piece is its own, it stands in the middle of it. Where there is none, it lies on the ball, as before.

**A height that a recipe gives counts as before.** It is held against the ground to a metre, and what lies in a wall may lie higher. So what is meant to lie on the ball itself says `height: 0`, and is refused where a ground lies more than a metre off the ball.

**One thing has one height.** What stands on two grounds, one after the other, that lie at two heights there is refused. The message asks for two things, each with the life of its ground.

It is worked out as the recipes are read. So the pages, the brain and the pictures know a height for each thing, and nothing in them has changed.

## Why

- The block knows how high its ground lies. An author who has to look it up gets it wrong, or gets it right for one map alone.
- Until now a thing without a height lay on the ball, and `check` told its author which number to write. A machine that knows the number can use it.

## What it gives up

- An author who forgets the height of a brick in a wall is not told any more. The brick then lies at the foot of the wall.
- Two builds of one recipe may give a thing two heights, if they have two grounds.

## What it changes

`contract/places.ts`, `contract/fit/pieces.ts` and `contract/world.ts`. The messages about a wrong height say that it may be left out. `content/new-york/places.yaml` gives none.

## How it is tested

`tests/contract/pieces.test.ts` puts 40 things on each of 12 grounds with hills, at random, and holds the height of each against the slow oracle of heights. It also tries a level town, a town that is not there yet, and two grounds one after the other. The bad examples are in `tests/contract/bad/grounds.yaml`. Gate 3.
