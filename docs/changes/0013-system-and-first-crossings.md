# Change 0013: The System stage and the first crossings

- Milestone: 1, part 1a. This change ends the part
- Needs: changes 12 and 14
- Needs the owner: only for the exit of part 1a, to run both laptops. It is the first to build on two assumed answers: what gives way first, and a body in front that goes clear ([open-questions.md](../open-questions.md), questions 7 and 32)
- Gates it moves: 4 for two crossings, 5 for all but the flash of a collision, 16 on a stretch of one journey, and the exit of part 1a

## Why

The joins are the largest risk in the design. This change builds the first one in scale and the first one in time, and proves both sides agree.

## Build

In `engine/stages/system`, `engine/brain`, `tools/prove` and `apps/rig`.

- Bodies as small balls on their tracks, lit by the lamps of the system, and orbits as lines. The eye in the frame of the stars. A ball that goes from one phase to the next has the size, the light and the mix of looks of the date.
- Each body as the outside that its parent holds: a mark, a track, a size, a light and a coarse look.
- **What stands in front, and what lies behind**, by D-0090 and D-0081. A body that the eye would fly into goes clear, and is then drawn with the clear things. Its shadow and its light stay. Nothing is cut off for lying far behind.
- **Perspective** (D-0090): a ball is found along the line of sight of each pixel, and an orbit is drawn point by point. The sign of a mark keeps its size in the picture.
- **The crossing in scale**: a mark grows into the globe of change 12, and back. The inner thing owns every pixel inside its own outline. The frame of the angles changes at a width of 45 radii of the body.
- **The crossing in time**: a body that gains its surface, or a thing that is born while it is chosen. An overlap in time, with both sides prepared, for as long as the recipe says that the body takes to change. Where a body itself is chosen and its ground comes in front by the date, the eye stays as it stands. That is at the end of the change. Where something on its ground is chosen, the eye goes over to it during the change ([D-0048](../decisions/0048-how-a-ball-changes-with-time.md)).
- **`tools/prove`**: draws both sides of a crossing at the same view and compares outline, place and brightness against the pass mark. It draws only for entries that changed. The seconds it takes are recorded.
- Synthetic content at the full proposed weight, so that the numbers from the laptops mean something. The weight is the one that [limits.md](../limits.md) gives "A globe to a town".
- **The way between two stops of a journey**, in `engine/brain`, by the rule of [D-0050](../decisions/0050-what-a-journey-shows-between-two-stops.md). The clock is `progressAt` in `contract/journeys.ts`. The rig then shows each stop and each leg by it, in place of the way of its own that it has now.
- **The size of the screen in space** (D-0092), in `engine/brain` and `engine/run`. The other half of that note, up to 120 pictures a second, is built, in `engine/run/loop.ts` and `engine/run/ease.ts`.
- **What gives way on a laptop that is too slow,** by the steps of [limits.md](../limits.md), "What gives way, and in what order". The pictures above 60 a second, the size of a picture and the mode at 30 pictures a second are built, in `engine/run/ease.ts` ([D-0164](../decisions/0164-how-pixels-give-way.md)). What is left is the third step, which has no field in `Quality` (`contract/view.ts`) yet: by how many levels the picture is coarser. The rig then judges the mode at 30 pictures a second by the four limits of that mode (D-0046).
- A journey for the rig through both crossings, in both tiny worlds. It is the first stretch of "A globe to a town", and gate 16 plays it for 20 minutes ([gates.md](../gates.md), "Which gates end which part").

## Tests

- Both crossings, filmed going in, coming out, with tiles arriving late, and with the date run forward and back, at three widths.
- With every page of the inner body withheld, the system runs, and nothing of the inside is asked for. A choice made at 32, 128, 192 and 256 pixels always has a dated picture to show.
- A moon crossing the planet darkens it, and none of the moon's own surface is loaded.
- The moon of the second world, chosen while its planet stands in front: the planet hides it, goes clear on the way in as the oracle `front.ts` says, and the moon fills the picture. A click then picks the moon. Seen from beside the way, the moon passes in front of its planet and behind it.
- Two bodies that lie 10,000 widths behind the chosen one are drawn, the nearer over the further.
- A ball in the middle of a change, from both stages: the same size, the same light and the same mix of its two looks.
- At 200 random moments of the journeys of both tiny worlds, the brain shows the picture that the oracle `travel.ts` gives. An input in the middle of a leg gives the person the very picture that they see.
- With pictures that are told as slow and then as quick again, the quality goes down one step at a time in the order of the page, and comes back the same way. It never changes to and fro. The date, what is chosen and what is in the picture stay as they were, and every input is answered in the next picture.
- A made-up run in the mode at 30 pictures a second passes by the limits of that mode, and fails by those at 60.
- The test that the owner's research asks for ([D-0094](../decisions/0094-openspace-is-the-main-reference.md)), in three steps, so that a jump, a hole and an old date can be told apart. At a still date the view goes from the system to its planet and back, and the landmarks of the globe stay within 0.1 pixel. Then a tile comes late, and a coarser one of the same date stands in for it. Then both happen at once, while the date runs back past the birth of the planet and forward again. At the end, the picture that was reached from the system and the one that was reached from the ground are the same.
- At the join between the stars and the ground, the rate of turning on both sides is recorded at three paces. The picture at the join is the same on both sides.

## Done when

- A person can choose a planet from its system, zoom in, and move the date, in both tiny worlds.
- Every gate that [gates.md](../gates.md) lists for part 1a passes, in all that needs no laptop.
- [status.md](../status.md) says what was learned about the join at a fast pace.
- The pages for the changes of part 1b are written, and the first of them is begun.

Part 1a has its exit once those gates pass on both laptops too. Files of numbers then lie in `docs/measurements`, on plain content and on synthetic content at the full proposed weight, and [status.md](../status.md) says what they show. The build does not wait for that ([D-0052](../decisions/0052-the-build-goes-on.md)).

## Do not

- Do not claim the exit of part 1a before the laptops have reported.
- Do not hide a mismatch with a fade. Both sides are really drawn, and really agree.

## Read first

[design.md](../design.md): "Crossings", "The view". Decision notes [D-0002](../decisions/0002-the-view.md), [D-0010](../decisions/0010-the-real-scope.md), [D-0040](../decisions/0040-what-is-in-front-and-what-stands-in.md), [D-0041](../decisions/0041-the-middle-of-the-picture.md), [D-0044](../decisions/0044-where-two-rules-of-a-view-meet.md), [D-0048](../decisions/0048-how-a-ball-changes-with-time.md), [D-0050](../decisions/0050-what-a-journey-shows-between-two-stops.md), [D-0081](../decisions/0081-what-stands-in-front-and-behind.md), [D-0090](../decisions/0090-space-is-seen-in-perspective.md), [D-0092](../decisions/0092-as-sharp-and-as-smooth-as-the-screen.md) and [D-0094](../decisions/0094-openspace-is-the-main-reference.md). [plan.md](../plan.md): "Part 1a".
