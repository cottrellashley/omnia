# D-0203: Shadows from a picture of the lamp, ink beside the nearer thing, and edges that a face tells

- Date: 28 December 2026
- Status: accepted. The look itself is the owner's, who chose ink and colour on 28 December 2026. [D-0176](0176-the-lamp-shows-what-the-eye-sees.md) says anew what the picture of the lamp covers, and in which order the passes stand
- Decided by: the agent that builds change 0020
- Raised by: change 0020. The design says that near buildings are drawn into a small picture from the lamp, and that one pen draws all strokes

## Decision

**The brightest lamp has a picture of its own.** All buildings are drawn once more as that lamp sees them. The pass of light asks for each point whether something lies nearer to the lamp. The picture has 1.6 pixels for each one on the longer side of the screen, and 4,096 a side at most. It lies on the ground and moves in whole pixels, so no shadow trembles while the view slides. Where the lamp stands lower than 1.7 degrees over the ground, nothing throws a shadow.

**One pass lays the ink, after the light and before the finish.** A line lies where one thing ends before another, where two sides meet, and at the foot of a wall. It lies beside the nearer thing, on what is behind it. So the line round a chimney never covers the chimney.

**The pen is as wide as the picture asks for.** It is one pixel where 720 lines fill the short side, and never less. From 3 km across on the lines of things grow faint, and at 40 km a fifth of them is left.

**Every pixel of a building tells where its nearest edge runs.** That takes the 16 bits which nobody used in the shared picture. The ink lies exactly along that edge. And where an edge cuts a pixel, the finish reads the light a part of a pixel aside. So edges are smooth, and no pixel is drawn more than once.

## Why

Drawing each pixel four times for smooth edges would take four times the memory of the shared picture, and that is 96 MiB already. The faces know their edges, so they can say it.

No laptop has measured what these passes take.

## What it gives up

- Only the brightest lamp throws a sharp shadow.
- The edges of the land and of the pattern on a wall are not told, so they are only as smooth as their own look makes them.
- Heights of the ground throw no shadow yet.

## What it changes

`engine/shared/shade.ts`, `engine/shared/ink.ts`, `kit/shaders/shade.wgsl` and `kit/shaders/edges.wgsl` are new. `in_light` in `kit/shaders/drawn.wgsl` is told how much of the lamp a place sees. `engine/draw/draw.ts` has the passes in their order: the cover, the shadows, the surfaces, the light, the ink and the finish. "Light" in [design.md](../design.md) says it too.

## How it is tested

`tests/draw/shade.test.ts` holds the picture of the lamp against rays: all that the eye sees between two heights lies in it, and so does whatever may stand between that and the lamp. It also shows that the picture of the lamp keeps to whole pixels as the view slides, over hills too. `tests/draw/ink.test.ts` holds the pen, and `tests/kit/drawn.chip.test.ts` asks the chip how strong a line is. A test that reads shadows and lines back from a drawn picture is still owed, and comes with the next piece of change 0020.
