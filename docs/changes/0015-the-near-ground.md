# Change 0015: The near ground, in the cook

- Milestone: 1, part 1b
- Needs: change 8. It is built beside changes 12 and 13, and comes into `main` in small pieces
- Needs the owner: no. It rests on one assumed answer: one heading for each region ([open-questions.md](../open-questions.md), question 12)
- Gates it moves: 3, 8, 14, 22 and 23, in what they ask of the pages of a near ground

## Why

On 28 December 2026 the owner said that today's Earth should look real, with its buildings, and that a whole map of the Earth has to be easy to build on top. So the cook has to turn open map data of any place into pages: how high the ground lies, what covers it, and what is built on it. Everything on the ground is seen from one angle for ever. So most of the work can be done here, before anybody visits, and a laptop draws only what that angle shows.

How it looks, and which sources it comes from, is worked out on one real city by another change. This one makes the same possible for any place, on any body.

## Build

In `contract`, `kit/templates/building`, `cook/ground` and `tests/worlds`.

- **The form of a piece of ground** ([D-0100](../decisions/0100-a-piece-of-ground.md)). It belongs to a town, or to another thing on the ground. It is told in metres to the east and to the north of that. It holds heights, layers of cover, and buildings with their years. `contract/tilt.ts` says from which side everything near the ground is seen.
- **Heights.** A grid of any size and any step is cut into tiles by level. Each tile holds what the step of its level can show, and no more.
- **Cover.** Water, roads, parks and fields are given as outlines, and as ways of some width. They become layers like those of a map on a globe: grids of distances, cut along the same faces. So one path draws them all.
- **Buildings.** A footprint, a height, a shape of roof and a style become walls and a roof. What the one angle can never see is left out, and kept as a bare shape for the shadows. A side that a neighbour hides is left out only where that neighbour stood for as long as the side did.
- **Whole models.** A model with corners and sides goes the same way. The model itself is kept whole in its recipe.
- **Light from the sky.** For each patch of ground and of a wall: how much of the sky it sees. It rests on no date and no lamp, so it is worked out once.
- **Pictures from above.** Colour from a satellite or from an aeroplane, cut into tiles by level, for widths where a house is only a few pixels.
- **What lies on the ground through time** goes into the pages of change 0018, sorted by size and by length of life.
- A small town in each tiny world: one on a plate with hills and a river, one on a pole without water.

## Tests

- A place in metres comes back the same through its longitude and latitude, on the poles too.
- A height read from the tiles of any level lies as near to the true one as that level promises, and two tiles that meet agree along their edge.
- A point of the cover is in a road, in water or in neither just as the oracle says, which works on the flat sheet and knows of no tile.
- For 10,000 rays from the eye onto a town, the first thing that a ray meets is the same with all sides and with the sides that are left. Not one side is kept that no ray could ever meet, beyond a stated few that only just hide.
- For 10,000 rays from a lamp in any direction, the bare shape stops the same rays as the whole town.
- A neighbour that is pulled down brings back the wall behind it, from its date on.
- The pages come out the same twice, after a partial cook, and on two sorts of processor.
- The second world cooks with no change in the code.

## Done when

- Both tiny worlds have a town with heights, cover and buildings, and the proof of cover holds.
- One real city has been cooked by the same code, from open data. Its pages, their number and their bytes are written into the pull request.
- `check` refuses each bad example of a ground with a message that somebody can act on.
- The one command is green.

## Do not

- Do not put a number or a name of a real place into `contract/`, `kit/` or `cook/`. A city is data.
- Do not put data under a licence that the owner has not chosen into the repository.
- Do not prepare strokes in bands. The ground is drawn in ink and colour, and its lines are found in the picture: where the depth jumps, and where two sides of a thing meet.
- Do not draw. The turn to the tilt and the near part of the Surface stage come next.

## Read first

[design.md](../design.md): "One surface, from orbit to a street", "The middle of the zoom", "Things, happenings and templates" and "Lives long and short". [plan.md](../plan.md): parts 1b and 1c. Decision notes [D-0017](../decisions/0017-places-up-and-tiles.md), [D-0023](../decisions/0023-pages-and-grids-of-distances.md), [D-0032](../decisions/0032-the-directory-cover-and-the-record.md) and [D-0080](../decisions/0080-how-a-place-is-added-up.md).
