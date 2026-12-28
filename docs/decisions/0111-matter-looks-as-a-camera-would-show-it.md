# D-0111: Matter looks as a camera would show it

- Date: 28 December 2026
- Status: assumed until the owner confirms. The owner has chosen the look of space and of the ground, and has not been asked about matter
- Decided by: the agent building change 0016
- Raised by: [change 0016](../changes/0016-into-matter.md), [D-0140](0140-ink-and-colour-on-the-ground.md) and [D-0170](0170-who-draws-what-on-the-way-down.md)

## Decision

**A sample of matter is seen in natural light, as a camera sees something small.** It has no ink. The ground is drawn in ink and colour, and goes back into natural light on the last way into a wall. So the way down begins and ends as a camera sees it.

**One lamp stands to the left, above and before it.** It throws soft shadows. Light from all round comes in the two colours that the recipe gives for what fills the sample: the light one toward the lamp and the dark one away from it. Narrow places are dark. A second, dim lamp behind draws a thin bright line along the far side.

**A sample is seen in perspective, 45 degrees over the short side of the picture.** What lies much nearer or further than its middle is a little soft, and what is very bright spreads. What fills it can take away the sight of what lies far off, as a cloudy pond does.

**All of its look is in one place.** The light is in `engine/stages/specimen/lamp.wgsl`, and each pattern is a function in `kit/looks/matter`. Another look for matter would change those files, and neither the recipes nor the pages.

**Below what light can show, the same light goes on.** A molecule has no colour and throws no shadow. It is lit all the same, because that is how its shape can be seen. The page says that it is an example.

## Why

- A visitor comes from a wall that is seen in natural light. With ink, the sample would change its style just where it is to look the same.
- A lens that is sharp only near the middle tells the eye that something is small. It is what makes a picture through a microscope look like one.
- Water, glass and crystals live by light that shines through them. Flat colours have no way to show that.

## What it gives up

- A sample costs more to draw than flat colours would. No laptop has measured it.
- The labelled diagrams at the end of the ruler look like the things above them. Their words have to say that nobody has seen them.

## What it changes

[design.md](../design.md), "The view": a specimen is no longer seen flat. `engine/stages/specimen` and `kit/looks/matter` are new.

## How it is tested

`tests/specimen/wall.chip.test.ts` holds the colour of a sample against that of the wall that it lies in, in the Sun, in the shade and in ink. The photographs of samples come with the join into the engine.
