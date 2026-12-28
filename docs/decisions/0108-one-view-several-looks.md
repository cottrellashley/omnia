# D-0108: One view, several looks

- Date: 28 December 2026
- Status: accepted for the local comparison. The looks are proposals
- Decided by: the agent working on the local journey
- Raised by: the owner's wish to explore animated illustration (R52)

## Decision

Draw the [local journey](0107-from-survey-to-material.md) once. Keep the colour and two maps of what lies under each pixel. One marks sky, water and clouds. The other marks streets and building faces and carries the building's seed and the light. Each side of a movable divider reads these same pictures and gives them its own finish.

Survey keeps the original colour. Ink & wash adds pen lines and pale washes. Sunbeam uses bright colour and bands of shade. Diorama gives the town the look of a small model. Nocturne draws it in luminous colours on a dark ground. The date is independent of these choices.

## Why

The owner can follow the same coast, roof or window through a change of scale in two styles. Moving the divider keeps one plan, one set of pages and one point under the eye.

## What it gives up

The extra maps take memory. Some outlines follow changes of colour or surface in the picture and can shift during motion. The trial leaves open the proof that strokes stay on things. Without supplied coast masks, a blue surface can be mistaken for water.

## What it changes

The comparison lives in `apps/omnia/styles`. The [guide](../../CONTRIBUTING.md#compare-the-looks) gives the controls and the link. Optional coast and road masks travel with the survey. The [design](../design.md#the-look) leaves the final choice with the owner.

## How it is tested

In `tests/omnia/journey.chip.test.ts` the software chip can open either tiny world without outside data. Compare the same view, reopen its link and check that the styles and divider return with the same date and building count. [Gates 1 and 20](../gates.md) still require their own checks of pictures and motion.
