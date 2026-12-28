# D-0108: One view, several looks

- Date: 28 December 2026
- Status: accepted for the local journey. The looks are proposals. The themes of the engine itself are in [D-0174](0174-a-theme-is-a-row-of-numbers.md)
- Decided by: the agent working on the local journey
- Raised by: the owner's request for a theme setting for every visitor (R52)

## Decision

In the [local journey](0107-from-survey-to-material.md), **Settings > Theme** chooses one finish for the whole view. It uses the colour and two maps of what lies under each pixel. One marks sky, water and clouds. The other marks streets and building faces and carries the building's seed and the light.

Survey keeps the original colour. Ink & wash adds pen lines and pale washes. Sunbeam uses bright colour and bands of shade. Diorama gives the town the look of a small model. Nocturne draws it in luminous colours on a dark ground. The date is independent of these choices.

## Why

Each visitor can keep a preferred look and still open the view someone else sent. A valid `style` in the link takes precedence, followed by the choice saved for this origin in this browser, then Sunbeam. Only an explicit choice in Settings updates the saved preference.

## What it gives up

The extra maps take memory. Some outlines follow changes of colour or surface in the picture and can shift during motion. The trial leaves open the proof that strokes stay on things. Without supplied coast masks, a blue surface can be mistaken for water.

## What it changes

The themes live in `apps/omnia/styles`. The [guide](../../CONTRIBUTING.md#choose-a-theme) gives the controls and link format. Optional coast and road masks travel with the survey. [The design](../design.md#the-look) keeps the same view when the theme changes.

## How it is tested

In `tests/omnia/journey.chip.test.ts` the software chip can open either tiny world without outside data. Choose a theme and check that the date and building count stay the same. Open a link with a different theme, then a link with no theme and check that the saved choice returns. [Gates 1 and 20](../gates.md) still require their own checks of pictures and motion.
