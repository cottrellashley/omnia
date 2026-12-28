# Change 0013: The System stage and the first crossings

- Milestone: 1, part 1a. This change ends the part
- Needs: change 12
- Needs the owner: yes, to run both laptops. Three assumed answers are used: a parallel view in space with the stars as a backdrop, north that comes to the top on the way in, and a body in front that goes clear ([open-questions.md](../open-questions.md), questions 3, 26 and 31)
- Gates it moves: 4 for two crossings, 5 for all but the flash of a collision, 16 on a stretch of one journey, and the exit of part 1a

## Why

The joins are the largest risk in the design. This change builds the first one in scale and the first one in time, and proves both sides agree.

## Build

In `engine/stages/system`, `engine/brain` and `tools/prove`.

- Bodies as small balls on their tracks, lit by the lamps of the system, and orbits as lines. The eye in the frame of the stars. A ball that goes from one phase to the next has the size, the light and the mix of looks of the date.
- Each body as the outside that its parent holds: a mark, a track, a size, a light and a coarse look.
- **What stands in front, and what lies behind**, by D-0081. A body nearer to the eye than the chosen thing goes clear on the way in, and is then drawn with the clear things. Its shadow and its light stay. Nothing is cut off for lying far behind.
- **The crossing in scale**: a mark grows into the globe of change 12, and back. The inner thing owns every pixel inside its own outline. The frame of the angles changes at a width of 45 radii of the body.
- **The crossing in time**: a body that gains its surface, or a thing that is born while it is chosen. An overlap in time, with both sides prepared, for as long as the recipe says that the body takes to change. Where a body itself is chosen and its ground comes in front by the date, the eye stays as it stands. That is at the end of the change. Where something on its ground is chosen, the eye goes over to it during the change ([D-0048](../decisions/0048-how-a-ball-changes-with-time.md)).
- **`tools/prove`**: draws both sides of a crossing at the same view and compares outline, place and brightness against the pass mark. It draws only for entries that changed. The seconds it takes are recorded.
- Synthetic content at the full proposed weight, so that the numbers from the laptops mean something. The weight is the one that [limits.md](../limits.md) gives "A globe to a town".
- **The way between two stops of a journey**, in `engine/brain`, by the rule of [D-0050](../decisions/0050-what-a-journey-shows-between-two-stops.md). The clock is `progressAt` in `contract/journeys.ts`. The rig then shows each stop and each leg by it, in place of the way of its own that it has now.
- A journey for the rig through both crossings, in both tiny worlds. It is the first stretch of "A globe to a town", and gate 16 plays it for 20 minutes ([gates.md](../gates.md), "Which gates end which part").

## Tests

- Both crossings, filmed going in, coming out, with tiles arriving late, and with the date run forward and back, at three widths.
- With every page of the inner body withheld, the system runs, and nothing of the inside is asked for. A choice made at 32, 128, 192 and 256 pixels always has a dated picture to show.
- A moon crossing the planet darkens it, and none of the moon's own surface is loaded.
- The moon of the second world, chosen while its planet stands in front: on the way in the planet goes clear as the oracle `front.ts` says, and the moon fills the picture. A click then picks the moon.
- Two bodies that lie 10,000 widths behind the chosen one are drawn, the nearer over the further.
- A ball in the middle of a change, from both stages: the same size, the same light and the same mix of its two looks.
- At 200 random moments of the journeys of both tiny worlds, the brain shows the picture that the oracle `travel.ts` gives. An input in the middle of a leg gives the person the very picture that they see.
- At the join between the stars and the ground, the rate of turning on both sides is recorded at three paces. The picture at the join is the same on both sides.

## Done when

- A person can choose a planet from its system, zoom in, and move the date, in both tiny worlds.
- Every gate that [gates.md](../gates.md) lists for part 1a passes.
- Files of numbers from both laptops lie in `docs/measurements`, on plain content and on synthetic content at the full proposed weight.
- [status.md](../status.md) says what the numbers show, and what was learned about the join at a fast pace.
- The pages for the changes of part 1b are written.

## Do not

- Do not start part 1b before the laptops have reported.
- Do not hide a mismatch with a fade. Both sides are really drawn, and really agree.

## Read first

[design.md](../design.md): "Crossings", "The view". Decision notes [D-0002](../decisions/0002-the-view.md), [D-0010](../decisions/0010-the-real-scope.md), [D-0040](../decisions/0040-what-is-in-front-and-what-stands-in.md), [D-0041](../decisions/0041-the-middle-of-the-picture.md), [D-0044](../decisions/0044-where-two-rules-of-a-view-meet.md), [D-0048](../decisions/0048-how-a-ball-changes-with-time.md), [D-0050](../decisions/0050-what-a-journey-shows-between-two-stops.md) and [D-0081](../decisions/0081-what-stands-in-front-and-behind.md). [plan.md](../plan.md): "Part 1a".
