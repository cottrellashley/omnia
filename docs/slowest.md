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

None of these numbers is a measure in the sense of [limits.md](limits.md), because the owner's MacBook Pro is not one of the two measure laptops. They say where to look. All are from 29 December 2026, in Chrome 159 on that MacBook Pro (M4 Pro, 20 cores for graphics, screen 3024 x 1964, on the mains), but for those with another date.

| Where | What is slow | Why | Who mends it |
|---|---|---|---|
| A first visit | The pictures stand for 75 ms right after the first one, and it was 62 on another day | Just then the shaders of deep space are read, and eleven were handed over at once. Now a browser is given one at a time ([D-0166](decisions/0166-the-first-picture-waits-for-a-globe-alone.md)). The picture of all clouds goes over in 37 strips too ([D-0073](decisions/0073-clouds-of-a-real-sky.md)), and that alone changed nothing. No ride has shown yet what both bring | The thread that keeps this page |
| On the way in to New York, 30 m above the street | The pictures stood for 34 to 49 ms, in each of six rides | The first page of a sample of matter comes there, and six shaders were read in one piece. Now they are read one by one, and long before that ([D-0166](decisions/0166-the-first-picture-waits-for-a-globe-alone.md)). No ride has shown it yet | The same |
| Into a wall, from 0.5 m down to 0.5 mm | The sample is not there. It shows some five seconds after somebody came close | Its shaders take that long to build, and they were begun only at 30 m. The same two changes are for that, and [D-0119](decisions/0119-a-sample-is-drawn-with-no-more-than-it-has.md) makes them smaller. No ride has shown it yet | The same |
| Into a wall, from 0.5 mm down to 30 nm | 96 pictures a second with 64% of the pixels, on a screen of 120 | The chip takes too long for a sample. [D-0119](decisions/0119-a-sample-is-drawn-with-no-more-than-it-has.md) draws it with less work, and has not been ridden yet | The thread that builds matter |
| Close to a wall and inside it | About 273 MiB more on the chip than without a sample, in a window of 3,024 x 1,720. That is reckoned from the sizes of its pictures. With what New York holds it is far above the bar | A sample has 15 pictures of its own, with 53 bytes for each pixel. They stayed there for good, and are now given back a while after the last sample ([D-0168](decisions/0168-room-by-need.md)). While it is seen they are still there | The thread that keeps this page |
| The public page, a visit over a real line | The first picture comes after 2.5 s and is sharp after 3.5 | It heard of each file from the one before. The page now asks for what it rests on in one go ([D-0020](decisions/0020-where-the-pages-are-published.md)). No ride has shown it yet | The same |
| Right after a jump | Pictures are done up to 60 ms after they were handed over, for about half a second | A view at rest had all its pixels at 120 pictures a second while new land comes in softly. Now it gets 60 once they pile up ([D-0215](decisions/0215-a-few-pixels-before-the-pictures.md)). No ride has been read for it yet | The same |
| Where a million years a second go by, at 22,000 km | 22% of the pictures lack a piece, with the pages on the machine itself. The engine's own thread takes 3.4 ms in the middle, and 2 is the bar | Each picture needs other tiles at that pace | The same |
| New York from 6 km to 500 m | 5 to 7 ms of the chip (28 December) | The looks of the streets take 1.2 ms of it, because each pixel of them is painted two to three times over. The light and the ink take 1.6 | The thread that keeps this page |
| The real Earth, on the way in at 3.3 doublings a second | 17% of the pictures lack a tile (28 December) | Only a strip at the edge is missing, for a sixth of a second, and it is left out on purpose ([D-0066](decisions/0066-the-order-of-loading.md)). Nobody has said that it shows | Nobody, until somebody sees it |

**The line is not what is slow on the way in to New York.** Over the real line the public page lacked a piece in 36 of 100 pictures, and with its pages on the machine itself it was 35. Up to 148 files were on their way at once. The host takes 142 ms for a file in the middle where nobody has asked for it since the pages were last published, and 30 ms from then on.

**Mended.**

| Where | Before | Now | How |
|---|---|---|---|
| The way in to New York on a screen of 120 | 4 in 100 pictures came at 120 a second, and 8 in 100 on the way back out | 99 in 100 both ways, with all their pixels | [D-0215](decisions/0215-a-few-pixels-before-the-pictures.md) |
| Everywhere, once somebody had been down in New York and out again | 30 pictures a second with a sixth of the pixels, for as long as the page was open | Never | No time is believed that an older picture left behind ([the log](log/2026-12-28-smoother-on-the-way-in.md)) |
| New York from 10 to 2 km, while the city comes out of the picture from above | Pictures piled up on the chip, and the last of them was done 44 ms after it was handed over | 18.5 ms at most, with 80% of the pixels for a while | [D-0215](decisions/0215-a-few-pixels-before-the-pictures.md) |
| A second visit | All the code of the page was fetched again, one piece after the other: 11 files | None of it. Only the page itself is fetched | [D-0020](decisions/0020-where-the-pages-are-published.md) |
| A first visit | 5.9 s until the first picture | 1.2 s | [D-0166](decisions/0166-the-first-picture-waits-for-a-globe-alone.md) |
| Right after a jump of 20,000 years or more into the past | One gap of 28 to 31 ms | 15 ms at most until the first picture | A view at rest gets 60 pictures a second where it cannot have more ([D-0215](decisions/0215-a-few-pixels-before-the-pictures.md)) |
| The plan of a town, in the engine's own thread | 4.7 ms at 10 km, on a machine in the cloud | 2.0 ms | The place of each page is worked out once, and it was up to four times |
| From 22,000 km out to a million light-years | 9 to 12 ms of the chip for a picture | 3 to 5 ms | [D-0167](decisions/0167-a-glow-in-parts.md) |
| Everywhere | 522 MiB on the chip | 363 to 379 in space, and up to 481 in New York | [D-0168](decisions/0168-room-by-need.md) |
| The way in to New York, at 19 and at 11 km | Pictures that stood for 36 and 26 ms | 14 ms at the longest | [D-0168](decisions/0168-room-by-need.md) |
| New York, from 9 km to 100 m | 5.0 to 8.6 ms of the chip, always at full speed | 4.2 to 7.3 ms | [D-0169](decisions/0169-the-ball-under-the-ground.md) |
| Out from the ground of the real Earth | 42% of the pictures lacked a tile | 2% | [D-0165](decisions/0165-a-zoom-out-that-stays-sharp.md), and tiles that unpack faster |

**Under the bar everywhere else.** One whole ride, with the commit `89918d32`, from the machine itself:

| What a person feels | The number |
|---|---|
| From one picture to the next | 8.3 ms in the middle, and 9 to 10 ms for 95 of 100. It was 120 pictures a second for 97 to 100% of every leg. The longest gap was 18.1 ms, from the whole universe down to 1 m and back and with time running |
| The first picture of the page, on a later visit | 0.2 s, and sharp after 0.98 s, within 1.1 MB |
| After a jump, in place or in time | 16 ms or less to a picture. It was sharp at once, or 0.6 to 0.8 s later where new land comes in softly |
| The chip, for one picture | 2 to 5 ms in the middle by its own clock, and 5 to 7 ms for 95 of 100 |
| What is held on the chip | 363 to 379 MiB in space, and up to 481 in New York |

**What nobody knows yet:** how any of this feels on a slower laptop. An M1 is estimated to be about four times slower than this chip. At the dearest width it would need about 19 ms for a picture as large as this screen, where 13.5 ms is the limit. Then the engine draws fewer pixels ([D-0164](decisions/0164-how-pixels-give-way.md)). A real one has to say so.

## How it is read

`npm run ride` builds the pages, serves them on this machine and opens them in its Chrome, in a window of its own. It turns the wheel at 3.3 doublings a second, jumps to dates and by links, and lets time run at five widths. It takes about four minutes, and nobody should touch the window meanwhile. The engine knows nothing of it.

| Words after it | What they do |
|---|---|
| `-- --cooked cooked/sample` | Rides through another world, from the folder that the cook made |
| `-- --at https://omnia-zeta-six.vercel.app` | Rides the public pages |
| `-- --into <file>` | Keeps the numbers as a file |
| `-- --trace <file>` | Chrome writes down what each of its threads did on the way down. The ride then tells the longest pieces of work, and which functions keep the engine's own thread busy. That leg is slower for it |
| `-- --trace <file> --during "10 years back"` | The same for another leg, by some words of its name |
| `-- --line "30, 60"` | Everything comes as if over a line of 30 Mbit/s with a round trip of 60 ms. These are the lines that [limits.md](limits.md) asks for: "15, 60" for the first picture, and "30, 60" for a jump. A third number is how long the host takes besides, in the middle and unevenly: "100, 20, 100" is close to the public page |
| `-- --first` | Every shader is built anew, as on somebody's first visit. A machine keeps the shaders that it has built, so without this only its first ride with an engine shows that wait |
| `-- --short` | A few seconds of the way |
| `-- --software` | On the software chip, for a machine without a graphics chip. Only bytes and counts mean something there |

Three things to know when reading the tables. "Chip" is the time from handing a picture over until it is done, and a chip with little to do is slow to start, so it is 10 to 50% too long. The table of the passes goes by the clock of the chip itself, and says what each step of a picture adds. It is there where the browser lets a page read that clock. "Left out" counts pictures that had their time and were never drawn. A window that lies behind others can get fewer pictures from the system.
