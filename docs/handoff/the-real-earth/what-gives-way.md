# What gives way when a machine is too slow: a design, nothing built

Written on 28 December 2026 while the first globe was measured. The rules come from `docs/limits.md` ("What gives way, and
in what order"), D-0092 and `docs/changes/0013-system-and-first-crossings.md`. Every number here is a proposal.

## What it is

One plain function with its own memory, beside the loop, for instance `engine/run/ease.ts`. After each picture it is told how long
the chip took and how many pixels the picture had. It answers how many pixels, and how many pictures a second, the next one may have.

## The ladder

1. 120 pictures a second at the full size, only on a screen that can, and only while something moves.
2. 60 a second at the full size.
3. Sizes with 0.8 of the pixels of the step before, down to 1280 x 720 (921,600 pixels).
4. Detail, one level coarser. `Quality` has no field for it yet.
5. Smaller sizes again, down to 960 x 540 (518,400 pixels).
6. 30 a second, the named mode.

A picture may take 13.5 ms times 60 over the pictures a second. So 6.75 ms at 120, 13.5 at 60 and 27 at 30.

## Down

- When the middle one of the last 5 times is over the limit, go straight to the first step whose expected time (by the share of
  pixels) lies within 0.8 of its limit.
- When more than 4 of the last 40 are over, go one step down.

## Up

- After a wait of 2 s, when the expected time one step higher lies within 0.85 of its limit. At most twice the pixels at a time.
- If it has to come down again within 5 s, the wait doubles, up to 64 s. After 10 s that held it starts afresh. So it never goes to
  and fro. These waits become rows in `docs/limits.md`.

## Four things that are easy to get wrong

- Only times of pictures drawn at the present step count.
- Late pictures say nothing about the chip. macOS lets a hidden pane have 26 a second, and fewer pixels wouldn't change that. They
  count only for the step from 120 back to 60.
- At rest, once the view has stood for about 0.3 s, one picture is drawn at the full size whatever it costs. So a settled picture
  still follows from the view and the window alone (gate 1).
- First the level of the tiles must count for at most 720 pixels along the short side (`pixelIn` and `levelThatFits` in
  `engine/brain/sharpness.ts`, and `mostTiles`). Otherwise the levels change whenever the size does. D-0092 asks for that.

## Where it goes in

- `engine/run/run.ts`: `quality = { ...parts.drawnAt(size), pictures: time.aSecond }`.
- `engine/run/screen.ts`: `drawnAt`, `MOST_PIXELS` (2.99 million) and the stub `mostPixels`. It gives `buildDrawing` no `tell` yet.
- `engine/gpu/timers.ts` has the times (`PictureTimes`), but only where `chip.about.hasTimer`. Elsewhere take the time from handing
  over until `queue.onSubmittedWorkDone()`, and never wait for it. Such times are 10 to 50% too long on a chip that isn't busy.
- `engine/draw/draw.ts` already draws with fewer pixels than its textures have, so a smaller size needs no new texture.

## Tests

The function with times that are slow, quick and shaky. The loop on the eleven screens of `tests/run/loop.test.ts`, with room, without,
and back again. No going to and fro. A globe from space keeps its edge at the size of the screen.
