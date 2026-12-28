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
| The way back out of New York, on a screen of 120 | 21 of 100 pictures came at 120 a second, and all others at 60. Of the whole way out through space it was 87, back 95, and in to 1 m 65 | Three tries for 120 failed close to the ground, and the wait after them lasted until space | [D-0215](decisions/0215-a-few-pixels-before-the-pictures.md) mends it. That part has not been ridden yet |
| New York from 12 to 4 km, while the city comes out of the picture from above | 8 to 9 ms of the chip, where 6.75 is the most for 120 pictures a second | The streets and the globe under them are both worked out there, because each shows in part ([D-0208](decisions/0208-the-streets-come-out-after-the-houses.md)). At 5 km the globe takes 2.2 of 8.4 ms, the streets 1.3 and the ink 1.1 | While the view moves the globe has a quarter of its pixels there ([D-0169](decisions/0169-the-ball-under-the-ground.md)). That has not been measured yet |
| Right after a jump, on a screen of 120 | For 0.65 s each picture takes 8 to 9.4 ms of the chip, and is done 30 to 47 ms after it was handed over | The view is at rest and has all its pixels, and was still drawn 120 times a second | [D-0215](decisions/0215-a-few-pixels-before-the-pictures.md) mends it. That part has not been ridden yet |
| Right after a jump of 20,000 years or more into the past | One gap of 28 to 31 ms | At 36 million km the glow is worked out whole then, which takes 7 to 16 ms | The thread that keeps this page |
| New York from 6 km to 500 m | 5 to 7 ms of the chip | The looks of the streets take 1.2 ms of it, because each pixel of them is painted two to three times over. The light and the ink take 1.6 | The thread that keeps this page |
| A first visit | The first picture comes after 1.5 s, which is under the bar of 3 s. But 5 s after that there were gaps of 44 and 69 ms | While the browser builds a large shader behind the pictures, the chip may stand still. It was at the ball under its cover then, which takes 1.1 s ([D-0166](decisions/0166-the-first-picture-waits-for-a-globe-alone.md)) | The thread that keeps this page |
| The real Earth from 8,000 km to 500 m | 6 to 7 ms for 95 of 100 pictures, and 2 to 5 ms in the middle. For 120 pictures a second it should stay under 5.7 ms | Each pixel of the globe reads its ground, its water, its light and its air | The thread that keeps this page |
| Nearly everywhere, and most where time runs | The engine's own thread takes 1.8 to 2.8 ms in the middle, and 3.5 where a million years a second go by at 22,000 km. 2 is the bar. Below 12 km it took over 4 ms for 5 of 100 pictures | The plan of a picture is made anew each time, with every star and galaxy that may show. Over New York the place of each of its pages was worked out up to four times, and now it is once. That takes a plan at 10 km from 4.7 to 2.0 ms on a machine in the cloud | The thread that keeps this page |
| About a million light-years, out and back | Laying out the stars takes 1 to 2 ms in the middle, and 3 to 4 ms for 95 of 100 pictures | The galaxy goes over into stars seen one by one, and many swarms are laid out at once | Nobody yet |
| The real Earth, on the way in at 3.3 doublings a second | 17% of the pictures lack a tile | Only a strip at the edge is missing, for a sixth of a second, and it is left out on purpose ([D-0066](decisions/0066-the-order-of-loading.md)). Nobody has said that it shows | Nobody, until somebody sees it |

**Mended.**

| Where | Before | Now | How |
|---|---|---|---|
| Everywhere, once somebody had been down in New York and out again | 30 pictures a second with a sixth of the pixels, for as long as the page was open | Never | No time is believed that an older picture left behind ([the log](log/2026-12-28-smoother-on-the-way-in.md)) |
| A first visit | 5.9 s until the first picture | 1.6 to 1.7 s | [D-0166](decisions/0166-the-first-picture-waits-for-a-globe-alone.md) |
| From 22,000 km out to a million light-years | 9 to 12 ms of the chip for a picture | 3 to 5 ms | [D-0167](decisions/0167-a-glow-in-parts.md) |
| Everywhere | 522 MiB on the chip | 357 in space, and up to 457 in New York | [D-0168](decisions/0168-room-by-need.md) |
| The way in to New York, at 19 and at 11 km | Pictures that stood for 36 and 26 ms | 20 ms at the longest | [D-0168](decisions/0168-room-by-need.md) |
| New York, from 9 km to 100 m | 5.0 to 8.6 ms of the chip, always at full speed | 4.2 to 7.3 ms | [D-0169](decisions/0169-the-ball-under-the-ground.md) |
| Out from the ground of the real Earth | 42% of the pictures lacked a tile | 2% | [D-0165](decisions/0165-a-zoom-out-that-stays-sharp.md), and tiles that unpack faster |

**Under the bar everywhere else.** One whole ride, with the commit `f1be5e9f`:

| What a person feels | The number |
|---|---|
| From one picture to the next | 18 to 20 ms for 99 of 100. The longest gap was 20.2 ms, from the whole universe down to 1 m and back and with time running, and seven pictures were left out in all |
| The first picture of the page, on a later visit | 0.17 s, and sharp after 0.95 s, within 1.1 MB |
| After a jump, in place or in time | 23 ms or less to a picture. It was sharp at once, or 0.7 s later where new land comes in softly |
| The chip, for one picture | 2 to 6 ms in the middle by its own clock, but for the places above |
| What is held on the chip | 377 MiB in space, and up to 482 in New York |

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
