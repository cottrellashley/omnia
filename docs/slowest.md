# Where Omnia is slowest

One command takes Omnia along its whole way, from the largest view to a wall and through all of time, and says how it felt. This page keeps the worst places that it found, worst first. A place leaves the page once it is under the bar.

## The bar

The owner called the globe of 28 December 2026 "very nice and smooth". Every part of the way is held to that, in the numbers of [limits.md](limits.md).

| What a person feels | The bar |
|---|---|
| From one picture to the next | 20 ms or less for 99 of 100, and none above 33.4 ms |
| The first picture of the page | 3 s or less, within 1.5 MB |
| After a jump, in place or in time | A true picture within 1 s |
| The engine's own thread, for one picture | 2 ms or less in the middle |
| What is held on the chip | 512 MiB or less |

## The worst places now

None of these numbers is a measure in the sense of [limits.md](limits.md), because the owner's MacBook Pro is not one of the two measure laptops. They say where to look.

**The small made-up world that is published:** no place is over the bar. On the owner's MacBook Pro (M4 Pro), in the browser of the Claude app and at 2304 x 1296 pixels, engine `5a8835a` left out 2 of 1,773 pictures from 8 × 10²⁶ m down to 7 km. The longest gap was 22 ms. The first picture came after 0.23 s. With time running at three widths, from a day to 100 million years a second, the longest gap was 21 ms.

**The real Earth, the city and the galaxies** have not been ridden yet.

## How it is read

`npm run ride` builds the pages, serves them on this machine and opens them in its Chrome, in a window of its own. It turns the wheel at 3.3 doublings a second, jumps to dates and by links, and lets time run at five widths. It takes about four minutes, and nobody should touch the window meanwhile. The engine knows nothing of it.

| Words after it | What they do |
|---|---|
| `-- --cooked cooked/sample` | Rides through another world, from the folder that the cook made |
| `-- --at https://omnia-zeta-six.vercel.app` | Rides the public pages |
| `-- --into <file>` | Keeps the numbers as a file |
| `-- --trace <file>` | Chrome writes down what each of its threads did on the way down, and the longest pieces of work are told. That leg is slower for it |
| `-- --short` | A few seconds of the way |
| `-- --software` | On the software chip, for a machine without a graphics chip. Only bytes and counts mean something there |

Three things to know when reading the tables. "Chip" is the time from handing a picture over until it is done, and a chip with little to do is slow to start, so it is 10 to 50% too long. "Left out" counts pictures that had their time and were never drawn. A window that lies behind others can get fewer pictures from the system.
