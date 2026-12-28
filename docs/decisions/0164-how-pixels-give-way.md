# D-0164: How pixels give way on a chip that is too slow

- Date: 28 December 2026
- Status: accepted. No measure laptop has tried it
- Decided by: the agent that watches where Omnia is slow
- Raised by: `docs/limits.md` says what gives way and in what order, and nothing did. On a laptop four times slower than the owner's, the globe would simply have come late. And in a ride over the real Earth on the owner's own screen the map stayed blurred, because the tiles went by all its pixels

## Decision

**The engine follows how long the chip takes for each picture.** When the middle one of the last five takes longer than the limit of 13.5 ms, or more than four of the last forty do, the next pictures get fewer pixels. The size falls by steps, each with a fifth fewer pixels than the one before, down to 960 x 540. The engine works out how many steps are needed and takes them at once, with a little room to spare. If the smallest size is still too much, pictures come half as often.

**It goes back up when there is room.** It waits 2 s for that, and aims lower than the limit. A step up that proves wrong within 5 s doubles the wait, up to 64 s. So the picture does not change to and fro.

**Only what moves gives way.** A view that has stood for 0.3 s is drawn with all its pixels, and so is the picture after a jump. Until then the picture tells the page that it is still coarse.

**The tiles go by the window alone.** The level of the tiles does not follow the size that gives way, or tiles would come and go with every step. It counts for 720 pixels along the short side at most, as [D-0092](0092-as-sharp-and-as-smooth-as-the-screen.md) decided. And however large the window is, a layer has at most 200 tiles in a picture.

## Why

**Steps, and not a size that floats.** Each new size makes the chip's targets anew, and the eye sees a size that breathes. A step of a fifth is hardly seen.

**The limit of the chip, and not the pace of the pictures.** A late picture can have many reasons, and most of them are not the chip. The chip tells its own time. Where it has no timer, the engine takes the time until the chip says that it is done, which is a little too long.

**Why the tiles were too many.** The engine took the level whose pixels are no larger than those of the picture. On a picture 3,024 pixels wide and 1,720 high, one view of the real Earth then needed up to 293 tiles of one layer, and the chip has 192 places for it. So tiles pushed each other out, and the picture was still coarse 10 s after a jump. By this rule the same views need 61 tiles in the middle and 169 at most, on any screen.

## What it gives up

- On a large and sharp screen the ground is less sharp than it could be. On the owner's, one pixel of a tile covers up to 2.4 of the screen in each direction. Edges, lines and light are as sharp as the screen.
- The third step of the order, a whole picture one level coarser, is not built. It would spare the chip little today, because each pixel reads as much whatever the level is.
- A picture that comes to rest on a slow chip becomes sharper a third of a second later. That one may take longer than the limit.

## What it changes

`docs/design.md`: "The level of a picture", and "One engine worker". `docs/limits.md`: "What gives way, and in what order", and the sharpness of ground. The page of [change 13](../changes/0013-system-and-first-crossings.md), which was to build this. In the code: `engine/run/ease.ts`, `engine/run/screen.ts`, `engine/run/run.ts` and `engine/brain/sharpness.ts`.

## How it is tested

- `tests/run/ease.test.ts` plays chips that are too slow by different amounts, that slow down as they get warm, and that are slow once in a while. It asks how soon each holds the limit, and how often the size changes in a minute.
- `tests/run/run.test.ts`: what moves is drawn with fewer pixels on a slow chip, and what stands, or was jumped to, with all of them.
- `tests/brain/edge.test.ts`: the tiles of a view stay as they are when its quality falls, and no window needs more than 200 of a layer.
- The two measure laptops, for gate 16.
