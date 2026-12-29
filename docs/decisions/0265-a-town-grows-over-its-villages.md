# D-0265: A town grows over the villages at its edge

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise. It replaces the last sentence of point 7 of [D-0257](0257-fields-by-rule.md)
- Decided by: the agent that looks after the joins between the scales
- Raised by: pictures of Paris of today. From 3.5 km wide down, a green hamlet with a dozen cottages lay 1.8 km from the middle of the city. From further up there was only city in that place

## Decision

**A village that the rules laid between the fields has its ground until a town comes there.** The edge of the town moves over it place by place. Each house of the village goes on the day on which the town comes to it. Streets and trees are told for one day on each page, and go by that day.

**Once the town has left a place again, the village has its ground back.** So the land round a town that people gave up is lived in like any other.

**Between two towns that somebody has told of, nothing changes.** There the ground belongs to the one that came first, for all time. So an old town that a larger one grew round keeps its streets.

## Why

- A great city has swallowed hundreds of villages. What is left of them is a church, a name and the line of a street, and never a meadow with cottages.
- A village of the rules is made up, and so none that anybody knows is lost. The towns of the list are real, and theirs stay.
- A village is told only from the level 12 of the tiles on. On the coarser ones the town had that ground all along. So the hamlet came out of the middle of the city on the way in.

## What it gives up

- No trace of a village is left in the streets of the town that grew over it, though real towns are full of them.
- Where a town leaves a place within the days of one page, the village comes back with the next page.

## What it changes

`goesOn` in `kit/templates/typical/town/ground.ts` says on which day a place goes to another town. `solids.ts` and `blocks.ts` beside it end the days of the houses there, and `stays.ts` asks for it. [D-0257](0257-fields-by-rule.md), point 7, and [the handover of the fields](../handoff/fields-by-rule.md).

## How it is tested

`tests/content/typical-towns.test.ts`, "a town that comes to a village between the fields". It holds 400 places of a village on nine dates against the plain question whether the town reaches there: before the town, on its way over the village, all round it, and after its end. Then it goes through each house of the village on pages of a hundred years. Each has to end on the day on which the town comes to it, or on its own, whichever is first. It belongs to gate 3.
