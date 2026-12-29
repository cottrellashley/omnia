# D-0235: One rule says how bright lamps look

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise. The numbers are proposals
- Decided by: the agent that watches how each scale and each moment joins the next
- Raised by: a film of New York by night, from a satellite down to its streets

## Decision

**1. One rule says how many times as bright as they are the lamps of a ground look.** It goes by how wide the picture is against the radius of that ground. Over the Earth that is ten times from 4,000 km on, 3.6 times at 100 km, 1.9 times at 10 km, and once from 1 km down. The picture from above goes by it. So do the lamps, the windows and the cars that stand on the ground, in every theme and in natural light.

**2. On the way in the light of a town in the picture from above draws together into its roads, and turns from nearly white to gold.** Close to a town only its most lit places still shine.

**3. A theme that has its lamps lit by day has them lit in the picture from above as well.** Of the five that is Nocturne.

## Why

**The two pictures of a town had a rule each.** The one from above made a town nearly as bright at 10 km as at 100 km. The one with the streets had each lamp as bright as it is, at any width. Between 12 and 5 km one gives way to the other. So the town went from beige to orange and on to dark blue there, in patches, and lost two thirds of its light.

**Why not each lamp as bright as it is, at any width.** Then a globe by night would be black. An eye that is used to the dark sees faint lamps much better than their light would say, and so does the camera of a satellite. In a street nobody is used to the dark.

**In Nocturne it was the other way round.** Every hour looks like night there. The streets had their lamps lit by day, and the picture from above had none. So a town went from wine red to gold on the way in, and had twice as much light at the end.

## What it gives up

- Streets, windows and cars are brighter by night than they were, in pictures from 1 to 12 km wide. At 3 km that is a third more, and at 8 km three quarters.
- A town on a ground with another radius looks as bright as one on the Earth in a picture of as many radii, and not in one of as many kilometres.
- How bright a lamp looks no longer goes by how large a pixel is. So a town far beside the middle of a globe is as bright as one in the middle.

## What it changes

- [look.md](../look.md), "Shade and the hours".
- `kit/shaders/eye.wgsl`: `lamps_look` is the rule. The picture from above asks it in `engine/stages/surface/`, and everything on the ground in the pass of light.
- `kit/shaders/by-date.wgsl`: the light of a place goes by that rule, and by how many lamps are lit by day.
- The chip is told one number more for each picture: how many of the lamps a theme has lit by day.

## How it is tested

- `tests/kit/by-date.chip.test.ts`: the rule for widths from 20 m to 20,000 km. It never falls on the way out, and grows by a quarter at most for each doubling. And the lamps of a place by night, by day, from afar and close by.
- `tests/draw/by-date.chip.test.ts`: a globe with lamps on one half, by night in ink and by day in Nocturne.
- `tests/draw/theme.test.ts`: what the chip is told in each theme.
