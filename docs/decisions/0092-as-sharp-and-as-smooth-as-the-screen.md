# D-0092: In space, as sharp and as smooth as the screen

- Date: 28 December 2026
- Status: accepted. The owner's words decide it (R37), so question 30 is closed, and question 8 for space. No measure laptop has tried it
- Decided by: the owner, for what is wanted. The agent that studied Cosmoscope, for the order in which it gives way
- Raised by: "it's smooth, fast, it's high fidelity". On the owner's Mac Cosmoscope draws every pixel of the screen, 120 times a second. Omnia was to draw 1280 x 720 enlarged, 60 times a second

## Decision

**In space, colour and light are worked at the size of the screen.** That is wherever the view is in full perspective ([D-0090](0090-space-is-seen-in-perspective.md)). Near a ground they stay at the inner size of the picture, 1280 x 720 as a first target (question 8). As the view flattens, the inner size goes from the one to the other with it.

**The tiles do not get finer for it.** One pixel of a tile may cover two pixels of the screen in each direction, once the screen has more than 720 on its short side. So the room for ground, the bytes on the line and the pages of the cook stay as they are. Edges, lines, marks, stars, light and air are as sharp as the screen.

**On a screen that can show 120 pictures a second, Omnia draws 120 while something moves and the laptop has room.** It has room while the chip needs no longer for a picture than it stands, 8.33 ms ([D-0215](0215-a-few-pixels-before-the-pictures.md)). At 60 a second everything stays as [D-0064](0064-when-a-picture-is-drawn.md) has it.

**It begins with 60, and tries 120 once the chip has shown its room for 0.5 s.** That is when the middle one of the last forty pictures is well under those 8.33 ms, and no more than four of them are over. A chip with little to do runs slower to save power, so a few slow ones say nothing against it. It goes back when the middle one of the last five pictures needs more than those 8.33 ms with two steps fewer pixels, or when more than four of the last forty do, or come late though the chip had room. So a laptop whose chip has room and whose other threads have none gets 60 as well. A try that fails within 5 s makes the wait 2 s, and then doubles it, up to 64 s. Once the middle picture takes a quarter less than it did before that try, the wait is 2 s again. So a hard stretch of the way does not keep an easy one at 60. And where 120 have held for a second or more, and the middle picture then takes over half as long again as before that try, the way has become harder and the try was right. Then the next one comes after 0.5 s.

**What a picture is made of stays the same at 60 and at 120.** A layer that runs with time is read at the level in time that 60 pictures a second ask for ([D-0004](0004-fast-time.md)). So a chip that gets more pictures, or loses them, loads nothing new, and nothing in the picture changes but how often it comes.

**Two things give way before all others,** in this order:

1. The pictures above 60 a second. Since [D-0215](0215-a-few-pixels-before-the-pictures.md) up to two steps of pixels go before them.
2. The size at which space is worked, down to 1280 x 720.

After them comes the order that stood already.

## Why

**In space there is little to draw and much to see.** The picture holds one globe and a few balls, lines and stars. The heavy work, which is props, cover, near shadows and gas, lies near the ground and inside clouds. And nothing shows a low size as plainly as the edge of a lit planet on black, or a star of two pixels.

**Why the smoothness goes first.** At 60 pictures a second a move is still smooth. A picture that is suddenly less sharp is seen at once.

**Why the tiles stay.** A level finer is four times as many tiles for the same place. At two pixels of the screen for each of a tile, the map on a globe is as sharp as in any picture of 720 pixels, and what makes the globe look sharp is its edge and its light.

## What it gives up

- Up to 4.4 times the pixels on the panel of an M1 MacBook Air, and up to twice the pictures. Whether it can hold that is not known. If it cannot, it draws what it draws today.
- A cloud of gas fills space too. It is worked at a lower size of its own and laid over, as the trial "Reading bricks of gas" does already.
- The map on a globe is less sharp than the edge of the globe.

## What it changes

`docs/design.md`: "The look" and "One engine worker". `docs/limits.md`: "What gives way, and in what order", and a row under "Pictures". `docs/open-questions.md`: questions 8 and 30. The pages of changes 12 and 13. In the code: `engine/run/loop.ts`, `engine/run/ease.ts`, the quality that `engine/run` hands to the brain, and `engine/brain/pace.ts`.

## How it is tested

- `tests/run/loop.test.ts`: the loop on eleven screens, as in D-0064, with room and without, and back again. However often it changes between them, time goes on by the clock.
- `tests/run/ease.test.ts`: chips with room, without, and at the edge of it, and a laptop that is too late for another reason. None goes to and fro.
- A picture of a globe from space has its edge at the size of the screen, on the software chip.
- The two laptops, for gate 16.
