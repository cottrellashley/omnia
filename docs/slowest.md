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

None of these numbers is a measure in the sense of [limits.md](limits.md), because the owner's MacBook Pro is not one of the two measure laptops. They say where to look. All are from 28 December 2026, in Chrome 159 on that MacBook Pro (M4 Pro, 20 cores for graphics, screen 3024 x 1964, on the mains).

| Where | What is slow | Why | Who mends it |
|---|---|---|---|
| New York from 11 to 4 km, while the city comes out of the picture from above | 7 to 8 ms of the chip at 11 to 8 km, where 6.75 is the most for 120 pictures a second. It was 9 ms in the join of 28 December. Nobody has timed it since the streets come later than the houses ([D-0208](decisions/0208-the-streets-come-out-after-the-houses.md)) | The streets and the globe under them are both worked out there, because each shows in part | The thread that keeps this page |
| New York from 6 km to 500 m | 5 to 7 ms of the chip | The looks of the streets take 1.2 ms of it, because each pixel of them is painted two to three times over. The light and the ink take 1.6 | The thread that keeps this page |
| A first visit | The first picture comes about 1.1 s after the engine starts, and it was 1.8. That is under the bar of 3 s, but the line comes on top of it. The half that is left is one shader, the ball with its map | A machine that has never seen Omnia builds its shaders first ([D-0166](decisions/0166-the-first-picture-waits-for-a-globe-alone.md)) | Nobody, until a slower machine shows more |
| The real Earth from 8,000 km to 500 m | 6 to 7 ms for 95 of 100 pictures, and 2 to 5 ms in the middle. For 120 pictures a second it should stay under 5.7 ms | Each pixel of the globe reads its ground, its water, its light and its air | The thread that keeps this page |
| From 22,000 km outward, and most where time runs | The engine's own thread takes 2.0 to 2.6 ms in the middle, and 2 is the bar | The plan of a picture is made anew each time, with every star and galaxy that may show | The thread that keeps this page |
| About a million light-years, out and back | Laying out the stars takes 1 to 2 ms in the middle, and 3 to 4 ms for 95 of 100 pictures | The galaxy goes over into stars seen one by one, and many swarms are laid out at once | Nobody yet |
| The real Earth, on the way in at 3.3 doublings a second | 17% of the pictures lack a tile | Only a strip at the edge is missing, for a sixth of a second, and it is left out on purpose ([D-0066](decisions/0066-the-order-of-loading.md)). Nobody has said that it shows | Nobody, until somebody sees it |

**Mended.**

| Where | Before | Now | How |
|---|---|---|---|
| Everywhere, once somebody had been down in New York and out again | 30 pictures a second with a sixth of the pixels, for as long as the page was open | Not ridden yet | No time is believed that an older picture left behind ([the log](log/2026-12-28-smoother-on-the-way-in.md)) |
| A first visit | 5.9 s until the first picture | 1.6 to 1.7 s | [D-0166](decisions/0166-the-first-picture-waits-for-a-globe-alone.md) |
| From 22,000 km out to a million light-years | 9 to 12 ms of the chip for a picture | 3 to 5 ms | [D-0167](decisions/0167-a-glow-in-parts.md) |
| Everywhere | 522 MiB on the chip | 357 in space, and up to 457 in New York | [D-0168](decisions/0168-room-by-need.md) |
| The way in to New York, at 19 and at 11 km | Pictures that stood for 36 and 26 ms | 20 ms at the longest | [D-0168](decisions/0168-room-by-need.md) |
| New York, from 9 km to 100 m | 5.0 to 8.6 ms of the chip, always at full speed | 4.2 to 7.3 ms | [D-0169](decisions/0169-the-ball-under-the-ground.md) |
| Out from the ground of the real Earth | 42% of the pictures lacked a tile | 2% | [D-0165](decisions/0165-a-zoom-out-that-stays-sharp.md), and tiles that unpack faster |

**Under the bar everywhere else.** The whole of Omnia in one engine, commit `8abc5003`, two rides:

| What a person feels | The number |
|---|---|
| From one picture to the next | 16.7 ms in the middle. The longest gap was 20.2 ms, and one or two pictures were left out in a ride, from 9 × 10¹⁰ light-years down to 1 m and back |
| The first picture of the page, on a later visit | 0.17 s, and sharp after 0.95 s, within 1.0 MB |
| After a jump, in place or in time | 20 ms or less to a picture, and 165 ms or less to a sharp one, in the ride before this one |
| Time running at five widths, from an hour to 100 million years a second | The same as standing in one place |
| The chip, for one picture | 1.4 to 4.7 ms in the middle, by its own clock |

**What nobody knows yet:** how any of this feels on a slower laptop. An M1 is estimated to be about four times slower than this chip. At the dearest width it would need about 19 ms for a picture as large as this screen, where 13.5 ms is the limit. Then the engine draws fewer pixels ([D-0164](decisions/0164-how-pixels-give-way.md)). A real one has to say so.

## How it is read

`npm run ride` builds the pages, serves them on this machine and opens them in its Chrome, in a window of its own. It turns the wheel at 3.3 doublings a second, jumps to dates and by links, and lets time run at five widths. It takes about four minutes, and nobody should touch the window meanwhile. The engine knows nothing of it.

| Words after it | What they do |
|---|---|
| `-- --cooked cooked/sample` | Rides through another world, from the folder that the cook made |
| `-- --at https://omnia-zeta-six.vercel.app` | Rides the public pages |
| `-- --into <file>` | Keeps the numbers as a file |
| `-- --trace <file>` | Chrome writes down what each of its threads did on the way down, and the longest pieces of work are told. That leg is slower for it |
| `-- --first` | Every shader is built anew, as on somebody's first visit. A machine keeps the shaders that it has built, so without this only its first ride with an engine shows that wait |
| `-- --short` | A few seconds of the way |
| `-- --software` | On the software chip, for a machine without a graphics chip. Only bytes and counts mean something there |

Three things to know when reading the tables. "Chip" is the time from handing a picture over until it is done, and a chip with little to do is slow to start, so it is 10 to 50% too long. The table of the passes goes by the clock of the chip itself, and says what each step of a picture adds. It is there where the browser lets a page read that clock. "Left out" counts pictures that had their time and were never drawn. A window that lies behind others can get fewer pictures from the system.
