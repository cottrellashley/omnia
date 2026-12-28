# D-0132: The chip finds out who is there, and where

- Date: 28 December 2026
- Status: accepted. No laptop has timed it
- Decided by: the agent that builds change 0018
- Raised by: change 0018. [D-0130](0130-what-stands-on-the-ground.md) says what a page of stays holds, and [D-0131](0131-who-is-drawn-and-when.md) which of them a picture needs

## Decision

**One table for each page, and one row for each picture.** The table of a page goes to the chip once, with 32 bytes for each stay. There is room for 384 tables of 16 KiB, which is two pictures. For every picture the engine writes one row of 128 bytes for each page that shows. It says where the page lies, which of its notches the date has reached, and what is too small or too short to be drawn by itself. So another date sends 192 rows at most, and no table.

**One part of a shader answers for everybody.** `kit/shaders/lives.wgsl` says of a stay whether it is drawn, where its foot is, how it is turned, how large and how old it is, and how far it has come out of the ground. Whoever draws houses, trees or people joins it to a shader of its own. How any of them looks is up to that shader.

**Whether something is there is settled by whole numbers.** The shader compares the notch that the date has reached with those of the start and the end. No date reaches the chip.

**A place is counted from the one nearest to the middle of the picture.** The brain gives one place in each page, in 64-bit numbers, as near to the middle of the picture as the tile of the page lies. The shader works out how far each stay lies from there, along the ball. No large number is ever taken from another.

## Why

**The tables stay.** A drag through the years changes who is there many times a second. The pages that show stay the same for most of it. So nearly nothing goes to the chip.

**The place.** A chip has numbers of 24 bits. Counted from the middle of a ball as large as the Earth, a foot could be placed to half a metre. Counted from nearby, the worst of 44,000 feet in 40 random pictures of a made-up town was off by 0.0013 of a pixel, on a ball with a radius of 5,000 km. A pixel is the 720th part of the height there, and each picture was 2 to 200 times as wide as a thing in its middle was large. The formula holds up to a whole face of the cube, so a page needs no other one from far away.

**The sines of a chip** may be off by 1/2,000. Only the turn of a stay is worked out with them. The angle between two places comes from a short sum of powers.

## What it gives up

- A shader that draws houses goes through all that a page holds, also through what is not there at the date. In pictures of the made-up town, that is about four in five.
- With 192 pages in a picture there is no room for a third picture on the chip.

## What it changes

New: `kit/shaders/lives.wgsl`, `engine/plan/lives.ts` and `engine/plan/rows.ts`. `engine/draw` has a pool for the tables, and `engine/run/held.ts` puts them there. Of a page, the memory of the browser keeps only the head and the dates. [design.md](../design.md): "The fixed room".

## How it is tested

`tests/kit/lives.chip.test.ts` has the software chip write what it finds out into a pixel for each stay, and reads the picture back.

- Gate 6: at 120 dates, one nanosecond before, on and after 20 starts and 20 ends, everybody in the pages of the picture is held against the exact dates.
- Every foot is held against the exact place, to a hundredth of a pixel, and so are the axes, the size and the age.

`tests/run/held.test.ts`: a table that comes before there is a chip waits for it. After the chip is lost, its pages are asked for again.
