# D-0215: A few pixels give way before the pictures above 60 a second

- Date: 28 December 2026
- Status: accepted. Two steps are a proposal, and no laptop has measured them
- Decided by: the agent that watches where Omnia is slow. The owner asked that each acts as it sees fit, and that all of it is smooth
- Raised by: a whole ride on the owner's MacBook Pro, on a screen of 120. Of the way in through New York 4 pictures in 100 came at 120 a second, and of the way back out 8 in 100. The chip had room for most of them

## Decision

**While something moves, up to two steps of pixels give way before the pictures above 60 a second do.** A step is a fifth of the pixels. So a picture that moves has at least 64 in 100 of them, which is 80 in 100 along each side.

**If two steps are not enough, 60 pictures a second come with all their pixels.** They have twice the time.

**With room to spare the pixels come back** after 2 s, as at 60 a second. A view that has stood for 0.3 s has all of them, as before.

**The try for 120 goes by the same.** It begins with as many pixels as the chip has room for, and with 64 in 100 of them at the fewest.

## Why

[D-0092](0092-as-sharp-and-as-smooth-as-the-screen.md) let the smoothness go first, because a picture that is suddenly less sharp is seen at once. It was written for space, where the chip has room to spare. On the way in to a town that rule did harm:

- The ground of New York takes 8 to 9 ms of the chip between 11 and 5 km, and 4 to 6 below that. At 6.75 ms the 120 end. The way from 12 km to a wall takes 4 s at the pace of the wheel, and the wait for the next try takes 2, 4 or 8 of them.
- In 11 falls from 120 to 60, four to six of the last forty pictures were over the limit, and most of them by less than 1 ms. A few pixels are enough for that.
- Going from 120 to 60 and back is seen as well, because all that moves begins to stutter. And what moves by a fifth of its size in each tenth of a second hides a step of pixels.

## What it gives up

- On a fast screen a picture that moves may be a little less sharp than it could be at 60. When it comes to rest, it gets sharper a third of a second later.
- Each new size makes the pictures inside the chip anew. The rule for the wait keeps that rare: a step up that is taken back within 5 s doubles the wait.
- On a chip where most of the work does not go by the pixels, the tries for 120 fail. There are five or so in two minutes, and each lasts for a few pictures.

## What it changes

`docs/limits.md`: "What gives way, and in what order", and the row of the fast screen, with `limits/limits.json`. `docs/design.md`: "One engine worker". [D-0092](0092-as-sharp-and-as-smooth-as-the-screen.md), for the order. In the code: `engine/run/ease.ts`.

## How it is tested

`tests/run/ease.test.ts` plays made-up chips. Those that need 6 to 8.5 ms for a whole picture hold 120 a second with no fewer than 64 in 100 of the pixels, and go nowhere else in a minute. One that needs 11 ms draws all its pixels at 60. A hard stretch of 0.4 s on the way in costs some pixels for two seconds, and no picture. Hard and easy stretches in quick turns change nothing but the size, and that at most 12 times in a minute. It belongs to gate 16, on the two measure laptops.
