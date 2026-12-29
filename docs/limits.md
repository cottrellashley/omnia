# The limits

**No number on this page has been measured.** Each is a proposal, taken from the second design of 27 December 2026 and from the Astra research, or worked out here by arithmetic. Milestone 0 measures them on the two measure laptops, and this page is then rewritten from the numbers by a decision note.

Code reads these limits from one file, `limits/limits.json`, which is made from this page. The one command fails if the two differ. The brain lets work in by that file, and the rig fails by it. A limit changes only by a decision note that says what was given up.

## The two measure laptops

| | Laptop A | Laptop B |
|---|---|---|
| Machine | An M1 MacBook Air with 8 GB, on macOS 26 or later. The base model has 7 graphics cores | A Windows laptop with an Intel or AMD processor and no separate graphics chip. **Not yet named by the owner** |
| Screen | 2560 x 1600 | To be recorded |
| Measured | Nothing yet | Nothing yet |

One estimate, from a public index of benchmarks, puts a common Intel graphics chip at about 57% of the 8-core M1 chip. On that reading, chip work that takes laptop A 13.5 ms takes such a laptop about 21 ms. So laptop B may need the lower mode, and each laptop has a column of its own.

## Time

These hold over four 20-minute journeys after warm-up, at 60 pictures a second, on each laptop.

| Limit | Proposed | How it is measured | Laptop A | Laptop B |
|---|---|---|---|---|
| Pictures that arrive on time | At least 99% | The rig counts pictures shown against refreshes of the screen | Not measured | Not measured |
| From one picture to the next | 20 ms or less, for 99% | The interval between pictures as shown, and not as scheduled | Not measured | Not measured |
| The longest gap | None above 33.4 ms that the rig attributes to the engine. Every gap is reported, and a stall of the system is logged apart | The rig marks each gap with what the engine was doing | Not measured | Not measured |
| From an input to a change that is seen | 50 ms or less, for 95% | From the input event to the first picture that shows its effect | Not measured | Not measured |
| Chip work for one picture, at 1280 x 720 | 13.5 ms or less for 95%, and 16 ms or less for 99% | The whole picture, timed on the chip where the browser offers a timer, over many pictures. A chip with room to spare slows itself down, so it is given no rest while it is timed. What it takes as a journey goes is told apart, and so is each pass | Not measured | Not measured |
| The brain, for one picture | 2 ms | In the worker, on a warm view | Not measured | Not measured |
| The page's own thread, for one picture | 2 ms | Handing over and the page's own drawing | Not measured | Not measured |
| The lowest quality in force | Under 5% of the time of a journey | The rig logs the quality in force for each picture | Not measured | Not measured |
| A lost device | The same view is back within 3 s of getting a device again | A fault that the rig switches on | Not measured | Not measured |
| After a jump with nothing held | A true picture replaces "not here yet" within 1 s, for 95% of jumps | On a 30 Mbit/s line with a 60 ms round trip | Not measured | Not measured |

The time of a picture is not the sum of its passes. On some chips passes overlap, and Chrome rounds each timer to 0.1 ms unless a developer flag is set, so a dozen passes can hide about a millisecond.

### Candidate shares of the chip's time

From the second design, in milliseconds, for four journeys. Each row sums to 13.5.

| Journey | Selection and depth | Surfaces and direct light | Gas, glass and things that glow | Ink, the final picture, the page's own drawing | Reserve for a crossing |
|---|---|---|---|---|---|
| A disc of gas to an impact | 1.4 | 2.1 | 5.5 | 2.5 | 2.0 |
| A globe to a town | 2.2 | 4.8 | 1.6 | 2.8 | 2.1 |
| A town through its history | 2.3 | 5.0 | 1.2 | 3.0 | 2.0 |
| The ground into a specimen | 1.8 | 3.0 | 4.0 | 2.7 | 2.0 |

## What gives way, and in what order

When load rises, the engine gives up these in order (assumed: question 7).

1. The pictures above 60 a second, once 2 steps of pixels are not enough for them.
2. In space, the size at which colour and light are worked, from that of the screen down to 1280 x 720.
3. Detail. The whole picture is drawn one level coarser, and gas in fewer steps. A settled picture is drawn at one level, so detail cannot give way in one part of it alone.
4. Pixels inside the picture, down to 960 x 540. Ink and names stay at the size of the screen.
5. A named mode at 30 pictures a second, reported as a result of its own.

The size falls by a fifth of the pixels at a time, and only while something moves. It falls when four pictures in a row took the chip longer than its limit, or more than four of the last 40 did. Where the middle one takes 0.8 of the limit or less, a slow picture now and then is the work of something else, such as another program that draws. There it takes more than six of the last 16, or more than four pictures of twice the limit. It goes back up after 2 s with room to spare. A step up that proves wrong within 5 s doubles that wait, up to 64 s. More pixels and more pictures wait each for themselves, so a try at 120 that went wrong holds no pixels back. A view that has stood for 0.3 s is drawn with all its pixels. The third step is not built yet ([D-0164](decisions/0164-how-pixels-give-way.md)).

The pictures above 60 a second come and go by the same rule. They come once the chip has had room for them for 0.5 s. At 60 the middle picture says that, because a chip that saves power takes twice as long for some. A try that proves wrong makes that 2 s, and then doubles it. It is 0.5 s again after a hard stretch that ended them, and also once the middle one of the last 40 takes 0.85 times what it took where such a step was taken back. It may have that room only with one or two steps fewer pixels, and then it begins with those. At 60 with as few steps down it goes straight on to 120. When it no longer has it, pixels give way first, down to two steps. Here a picture is slow once it takes longer than it stands, which is 8.33 ms at 120 a second. Where two pictures still wait on the chip, the next one is left out, and at least eight come after that, or two where four or more wait. None comes while the first one that waits is older than 250 ms, but for one every 2 s. Where a picture stands for two refreshes, one that waits is enough. Pixels give way as well once more than two were left out within half a second and the middle picture takes more than 0.8 of the limit. If two steps are not enough, or if more than four of the last 16 pictures came late though the chip had room, the pictures above 60 go at once, and the others get all their pixels back. The pictures at rest and the first one of a move do not count, because the chip has slowed down to save power by then. A view that has come to rest has all its pixels at once, so it gets 60 pictures a second where 120 are held with fewer ([D-0215](decisions/0215-a-few-pixels-before-the-pictures.md)).

The first two hold only what a fast screen and a view of space get on top ([D-0092](decisions/0092-as-sharp-and-as-smooth-as-the-screen.md)). Every limit below is for the picture that is left without them.

These never give way: the date, the chosen thing, and that every input is answered in the next picture to start. A laptop that cannot hold the fifth step with content at the full proposed weight means the design changes.

In the fifth step half as many pictures are drawn ([D-0064](decisions/0064-when-a-picture-is-drawn.md)), and they are counted against that. On a screen of 60 refreshes a second a picture then comes at every second one. So four limits are longer there, and every other limit stays as it is. The lowest quality means the end of the fourth step, in this mode as at 60 pictures a second. [D-0046](decisions/0046-marks-and-when-gates-fall-due.md) says what that gives up.

| Limit | Proposed | The sum |
|---|---|---|
| From one picture to the next | 36.7 ms or less, for 99% | The limit at 60 pictures a second, and one refresh of 16.7 ms more |
| The longest gap | None above 50.1 ms that the rig attributes to the engine | The limit at 60 pictures a second, and one refresh of 16.7 ms more |
| From an input to a change that is seen | 66.7 ms or less, for 95% | Four refreshes: up to two until the next picture starts, and two until that one is seen |
| Chip work for one picture | 27 ms or less for 95%, and 32 ms or less for 99% | Twice the limit at 60 pictures a second |

## Memory

No browser reports the memory in use on the chip. Both limits are counted from the engine's own pools, so each is a ledger of what the engine asked for, and a lower bound on what is really used.

| Limit | Proposed | Made of |
|---|---|---|
| Held on the chip | 512 MiB | The candidate peaks below |
| Held in the page | 256 MiB | 80 packed pages, 64 workers and scratch, 48 the directory and indexes, 32 waiting to be handed over, 32 passing |

Candidate peaks on the chip, in MiB, from the second design.

| Journey | The pictures drawn into | The parent and the way back | Main data | Data arriving | Light | Indexes | In flight | Total | Spare to 512 |
|---|---|---|---|---|---|---|---|---|---|
| A disc of gas to an impact | 96 | 24 | 196 | 64 | 32 | 32 | 32 | 476 | 36 |
| A globe to a town | 96 | 24 | 100 | 152 | 40 | 36 | 32 | 480 | 32 |
| A town through its history | 96 | 24 | 176 | 72 | 40 | 56 | 32 | 496 | 16 |
| The ground into a specimen | 96 | 24 | 128 | 100 | 32 | 32 | 32 | 444 | 68 |

The town through its history has the smallest margin, so it is the first test of memory. A finer thing that fits only by dropping its parent too soon is refused.

## The line

| Limit | Proposed | How it is measured |
|---|---|---|
| First useful picture, on a 15 Mbit/s line with a 60 ms round trip | 3 s for 95% of cold starts, within 1.5 MB | 100 cold starts on a clean profile, for each pair of laptop and browser. Building the first shaders is inside the 3 s |
| Bytes that are asked for while travelling | At most 48 MB over any 20 s, which is 2.4 MB a second. Up to 8 MB of them may come at once, as fast as the line brings them | The loader's own count ([D-0165](decisions/0165-a-zoom-out-that-stays-sharp.md)) |
| The first page of a thing just chosen | 128 KiB or less, with everything it needs inside it | The cook refuses a larger one |
| A page with the coarse look of a map on earlier dates | 128 KiB or less. A long history is cut by dates into several pages | The cook refuses a larger one ([D-0155](decisions/0155-the-coarse-look-on-earlier-dates.md)) |
| A page with the outlines of a map | 128 KiB or less. A long history is cut by dates into several pages | The cook refuses a larger one ([D-0150](decisions/0150-outlines-are-cut-by-dates.md)) |
| A page with the lights of a catalogue | 128 KiB or less, and 8,192 lights or fewer | The cook refuses a larger one ([D-0256](decisions/0256-lights-found-one-by-one.md)) |
| The page with the climate of a globe | 128 KiB or less, and 48 maps or fewer | The cook refuses a larger one ([D-0250](decisions/0250-the-climate-has-a-page.md)) |
| The page with the rules for the ground of a globe | 32 KiB or less | The cook refuses a larger one ([D-0253](decisions/0253-ground-that-is-made-where-it-is-seen.md)) |
| The page with the known ground of a globe | 384 KiB or less, for all of its places and dates | The cook refuses a larger one ([D-0246](decisions/0246-known-ground-comes-before-the-climate.md)) |
| A page of the directory, once it is unpacked | 256 KiB or less. A long history of a map is cut by date into several pages | The cook refuses a larger one ([D-0153](decisions/0153-a-page-of-the-directory-has-a-limit.md), [D-0154](decisions/0154-the-lists-of-tiles-are-cut-by-date.md)) |
| Dates on which the light of all that lies in a thing is told | 64 or fewer | The cook leaves out the smallest changes ([D-0028](decisions/0028-a-thing-between-two-others.md)) |
| Requests in a row to reach any page | Two from the root and the page of the chosen thing, which are asked for together. One for the first page of a thing just chosen. Three for the first tiles of a link, with nothing held but the root | The cook proves it from the directory, and from the pages with all that lies in a thing |
| Pages of the directory that a picture of 1280 x 720 needs for one level, along one set of axes | 20 or fewer | Counted over random pictures, with the eye straight above and at the fixed tilt ([D-0060](decisions/0060-small-pages-of-the-directory.md)) |
| Pages of the directory that it needs for the tiles of each map, over both levels that it mixes and all the plates in the map | 64 or fewer | Counted over random pictures of globes that are all plates ([D-0162](decisions/0162-the-circles-and-the-pages-of-a-picture.md), [D-0163](decisions/0163-each-map-has-its-own-pages.md)) |
| Pages of the directory that it needs besides, for what stands on the ground | 12 or fewer | Counted in the same way ([D-0130](decisions/0130-what-stands-on-the-ground.md)) |
| Pages with what stands on the ground, for one picture | 192 or fewer. Where a place needs more, the smallest things are left out, and sooner toward the edge of the picture | The brain lets no more in ([D-0131](decisions/0131-who-is-drawn-and-when.md), [D-0191](decisions/0191-houses-come-out-from-the-middle.md)) |

These follow by arithmetic, and the cook enforces them as limits on content.

| What follows | The sum |
|---|---|
| At one power of ten a second, 3.3 levels pass each second | The base-2 logarithm of 10 |
| About 24 KB for each tile, all layers together, during a steady zoom | 2.4 MB a second, over 3.3 levels of about 30 tiles |
| A descent of 19 levels lasts 5.7 s and can bring 13.7 MB | 19 over 3.3, times 2.4 MB |
| A thing that grows from 32 to 256 pixels at three doublings a second leaves 1 s, and at most about 2 MB can arrive in it | The second design's sum, with two round trips of 60 ms and 50 ms to unpack and hand over |

So the outside that a parent holds must carry the first pictures of a thing just chosen, and a steady zoom is coarser at its edges and sharpens when it stops.

The cook holds a map to the second row by what a whole picture needs. The 30 heaviest tiles of one level, on one date, take no more than 30 times 24 KB together. One tile may take more than its share where those beside it take less ([D-0184](decisions/0184-a-tile-is-weighed-with-those-beside-it.md)).

Travelling is what the second row speaks of. While the view rests, or has just jumped, the loader uses the whole line. After a jump a whole picture of up to 144 tiles has to come, and not the 30 of a steady zoom. In a simulation it is true after 0.43 s and sharp after 1.13 s with 24 KB for each tile, and after 0.38 s and 0.75 s with 12 KB, for 95% of jumps ([D-0066](decisions/0066-the-order-of-loading.md)).

A link takes three requests in a row: the page of the directory for its thing, the page of the directory for the tiles, and the tiles. The first of them holds the outside of everything on the way to the thing, and so it says which maps lie there ([D-0032](decisions/0032-the-directory-cover-and-the-record.md)). With a round trip of 60 ms the three take 0.18 s of the second that a jump may take.

How many bytes are under way at once is no limit, because no one number serves every line. The loader learns it from the pages that come ([D-0067](decisions/0067-how-much-is-under-way.md)), also from a host that takes another time for each page ([D-0216](decisions/0216-a-host-that-answers-unevenly.md)).

While the view moves, 1 MiB goes to the chip for one picture, which is what the trial of sending times. Up to 2 MiB go where the machine sends them in less than half of the time of that trial ([D-0165](decisions/0165-a-zoom-out-that-stays-sharp.md)). While the view rests, 4 MiB may ([D-0069](decisions/0069-how-pages-are-fetched-and-taken-in.md)).

## What a picture of deep space holds

The brain keeps to these, and the memory on the chip is laid out for them ([D-0121](decisions/0121-how-deep-space-is-drawn.md)). All of them are proposals, and no laptop has timed any.

- A picture names up to 4,096 cells of swarms, and lays out up to 524,288 of their members, 64 at a time. They take 17 MB on the chip.
- Up to 8 things in a picture have something strewn round them, with up to 32 swarms, and 48 swarms and clouds together.
- A picture shows one catalogue, with up to 8,192 lights. They take 256 KiB on the chip, and no room from the swarms ([D-0256](decisions/0256-lights-found-one-by-one.md)).
- Up to 8 webs in a picture show their gas. A line of sight goes through each of them in 20 steps, at half of the size of the picture, and reads three cubes at each step. The two cubes that hold the threads take 16.8 MB, from the first plan on that has such gas in it. They are worked out in 128 pieces, one in each picture of a run ([D-0123](decisions/0123-the-gas-of-a-web-is-one-cloud.md)).
- Up to 8 balls in a picture have rings, with up to 24 rings and 4 lamps for each ([D-0180](decisions/0180-how-rings-are-drawn.md)). What is narrower than 1/720 of the short side of the picture is left out.
- A line of sight goes through a cloud in 64 steps at most, at half of the size of the picture.

## What a picture of the ground holds by the many

The stage that draws the ground keeps to these, and the memory on the chip is laid out for them ([D-0136](decisions/0136-whoever-goes-along-a-line.md)). All of them are proposals, and no laptop has timed any.

- A picture looks through up to 8,192 rows of cars, boats, lamps and people, with up to eight of them in a row. Those that it finds take 4 MB on the chip. Where a place has more, the smallest things are left out.
- A crowd can be one of 64 sorts ([D-0255](decisions/0255-the-plants-of-every-place-and-age.md)).
- From 48 pixels on a thing has its shape for close by, and below 9 pixels its simplest one.
- From 280 pixels on a crown shows its leaves one by one, and at 420 all of them ([D-0137](decisions/0137-what-is-there-by-the-many-close-by.md)). One whose leaves lie along stalks begins at 170 pixels, and has them all at 255. There is room for 1,024 trees that are so close. A crown keeps up to 8,192 leaves, which take 1.6 MB on the chip for the twelve crowns of the trees of towns.
- A crown has up to 2,800 pieces of wood, which take 806 kB on the chip for those twelve crowns ([D-0248](decisions/0248-trees-and-lawns-follow-the-year.md)). A picture draws only those that anybody sees between the leaves: up to 22,400 triangles for a bare tree close by, and 112 for a tree with all of its leaves.
- The pictures of those twelve crowns take 8.4 MB on the chip. Once any other plant comes near, all 40 crowns are painted, and the first ones are given back. With their leaves and their wood the 40 take 36 MB ([D-0255](decisions/0255-the-plants-of-every-place-and-age.md)).

The flat patterns of [natural ground](look.md#natural-ground) take 11 MB more on the chip ([D-0228](decisions/0228-natural-ground-is-laid-out-of-prints.md)).

## The trials

Milestone 0 runs eleven trials on plain shapes, before the engine is built round them. Each has one number, written down before any laptop ran it. Where a measure laptop goes beyond it, with the chip driven from a worker, the design changes in the way that the row says. [D-0019](decisions/0019-the-rig.md) says where each number comes from, how it is read, and what it cannot tell. [D-0062](decisions/0062-ground-as-heavy-as-real-ground.md) says why the ground weighs what it does.

| Trial | What is timed | The number | What changes beyond it |
|---|---|---|---|
| Filling pixels | One pass over a picture of 2560 x 1600. For each pixel it reads 9 of what was drawn, one of its colour and one of the gas | 2.5 ms or less, for 95% | Ink is drawn at the inner size of the picture, and enlarged with it |
| Drawing many copies | 10,000 copies of a shape of 100 triangles | 2.5 ms or less, for 95% | The cook joins small things that stand far off into one shape |
| Reading bricks of gas | 64 steps along one ray for each square of 2 x 2 pixels, at 1280 x 720 | 5.5 ms or less, for 95% | Fewer steps, and gas far away is a prepared picture |
| Reading heights | The ground of 140 tiles, each a grid of 64 x 64 squares that a picture of heights raises. Each pixel reads 16 heights and 4 histories | 2.4 ms or less, for 95% | Slopes are worked out once, when a tile comes. Then a coarser grid, and small hills are shading alone |
| Sending tiles to the chip | 1 MiB sent for each picture, in the thread of the engine | 1 ms or less, for 95% | Tiles go to the chip in smaller pieces, over more pictures |
| Building shaders from cold | 8 shaders that this chip has never built, all at once | 1,000 ms or less, for 95% | A first picture has fewer looks, and the plain look of a kind stands in for longer |
| Reading back one pixel | From asking what is under a pixel to having the answer | 50 ms or less, for 95% | The brain answers from its plan, and not from the picture |
| Unpacking in a worker | A packed page of 128 KiB, from handing it over to having it back | 50 ms or less, for 95% | Pages are smaller, or packed in a lighter way |
| Unpacking the ground of a picture | 140 packed pages of ground, handed over all at once to 3 workers, until the last is ready for the chip | 250 ms or less, for 95% | Four tiles share one page, or the heights are packed without a picture |
| Drawing while the page is held | From one picture to the next, while the thread of the page is held for 1,000 ms | 33.4 ms or less, for 100% | The choice of thread in D-0007 is opened again |
| A first picture from cold | From opening a page to a picture that uses 8 new shaders, less the time that the line took | 1,500 ms or less, for 95% | A picture made beforehand stands in until the engine has drawn its own |

## Fast time, and flashing

| Limit | Proposed |
|---|---|
| Motion keeps its strength | Up to 0.3 of the pictures shown each second: 18 cycles at 60 pictures a second |
| Motion is gone | Above 0.5 of the pictures shown each second: 30 cycles at 60 |
| A change of brightness over more than a quarter of the picture | Fades from 2 cycles a second, and is gone by 3 |
| What a picture is about, and the light over the ground under the eye | Goes round as it does up to 1 round a second, and has come to a stand by 1.5 |
| Whatever else goes round | Becomes an even ring between 3 and 9 rounds a second |
| The hour under the eye, over a ground that stands still | The brightest lamp is 40 degrees past noon |
| The sky behind a globe | Is as bright as the hour lets it be up to a day in 60 s of watching, and as a whole day does from a day in 30 s on |
| A mark for a passed happening | Shown while the date is within half a second of watching of it |
| A change of the pace | A new pace comes in over 1 s, and a pause over 0.5 s |
| The mark of something that begins or ends, while time runs | Comes out over 0.5 s of watching with its line and its light, and goes over as long |
| Something that stands on the ground, while time runs | Drawn by itself where it lasts at least 0.5 s of watching |

## Pictures

Every mark in pixels counts in a picture 720 pixels high.

In another picture it is the same share of the short side. So in a small picture of 320 x 180 each mark is a quarter of its number, and on a screen of 2560 x 1600 it is 2.2 times its number.

| Limit | Proposed |
|---|---|
| A jump at the handover of a crossing | 0.25 pixel or less |
| A pinned point, against a high-precision answer | Drifts 0.1 pixel or less |
| Light on the two sides of a crossing | Within 2% |
| Strokes, through a zoom and a change of band | Stray 0.5 pixel or less for 95% of cases. None jumps more than 1 pixel without a cause |
| A photograph on the software chip, against its last picture | 0 pixels differ, by even one step in 8 bits |
| The same settled view, reached by different routes on one stack | At least 99.9% of pixels within one step in 8 bits |
| A tile counts as true in a settled picture | Up to four times its own size. A live picture may stretch what it holds further, and says that it is still coarse |
| A tile that was not here in time | Begins to come out 0.1 s after it is here, together with whatever has come by then. Comes out over 0.5 s, over what was drawn in its place until then. What stands on the ground rises over as long, and begins at once |
| The join between the stars and the ground | At a width of 45 radii of the body. Its disc is then 32 pixels across in a picture 720 pixels high |
| The way in to a thing from what lies round it | The middle of the picture goes from the one to the other between 8 times and 1 times the distance between them. It goes by the width itself, and not by its doublings. The top starts to turn with it, and is done at a 32nd of that distance |
| A sample of matter that opens in what it lies in | It begins to show at a width of 45 times its reach, or of 18 times where it was cut out of a surface as one block. It hides all of that at 2.2 times. It never begins before what it lies in has hidden the last one |
| What lies under the middle of a picture, to go into it | It is asked for from a width of 20 m. So its first sample has a reach of 0.44 m or less. Whoever crosses more than a 50th of the picture in the shortest time for which anything still shows is passed by |
| The loop that samples of matter and strokes on water move on | 12 s from one beat to the next. Water takes 12 steps in each second |
| What stands in front of the chosen thing | It shows whole up to 1 width of the picture in front, and is gone from 4 widths in front |
| What the eye would fly into | It shows whole from 6 of its radii from the eye, and is gone at 1.5. It goes clear in full where the way of the eye passes within 1 radius of its middle, and not at all from 2 radii on. That counts in full once it lies 0.33 of its radius before the middle of the picture |
| Perspective in space | The short side of the picture takes in 45 degrees |
| Where the view flattens over a ball | On the way in, between a width of 0.3 and of 0.1 radii |
| Where the ground close by comes out of the picture from above | On the way in, between a width of 12,000 and of 6,000 m |
| Where what covers that ground takes the place of the picture from above | On the way in, between a width of 8,000 and of 4,000 m |
| Where ground that the engine makes itself goes over from the colours of its globe to its own | On the way in, between a width of 4,000 and of 500 m |
| The sharpness of ground on a sharper screen | The level of the tiles counts for a picture no more than 720 pixels high |
| The tiles of one layer of a globe | At most 140 where the view is flat, as many as are timed with heights, and 200 where it has all of its depth. A flat picture that is longer for its height than 1280 x 720 pixels may have as many more, up to the number with depth |
| A screen that can show more than 60 pictures a second | It gets up to 120 while something moves and the chip needs no more than 8.33 ms for one picture |
| What a click leaves over | It is gone at a 16th of the width of the click, and at 16 times that width. A drag leaves that width as it is, for as long as more than a 16th of it still counts |
| A drag | What faces the eye goes with the hand. While the hand goes one width, the picture turns by no more than 360 degrees |
| The wheel | 100 pixels of it change the width by 4.9% |
| The wheel over a ground | On the way in, what lies under the pointer stays under it. That comes in between a width of 8 and of 4 radii of the ball. It holds in full up to 60 degrees from the middle of the disc, and not at all at its edge. On the way out it goes again between a width of 0.1 and of 0.5 radii. Between 40 and 10 m it begins to come to the middle on the way in, and each time the width halves, 0.33 of its way is left |
| The glide | 63% of a move is done after 0.2 s, and the rest goes on in the same way. The last 0.01% goes at once |
| What was picked | The first step in goes to it where it lies no more than 16 times as far from the eye as the middle of the picture |
| A flight | It takes 2.6 s, and 1 s more for each 32 doublings of the way, up to 4.5 s |
| A straight flight to something in space | The eye turns to it first. Half of the way round takes 1.5 s, and a smaller turn takes less, by the root of how much smaller it is. The eye goes forward once 75% of that time is over. It comes round a thing by 15 degrees each time that its distance doubles or halves, or faster where the way is too short for that. From close over a ground it rises before it turns, for as long as any flight that far |
| Where a flight arrives | 5.2 radii from the middle of a ball, 30 degrees beside the line to its brightest lamp and 12 degrees over it. Where rings go round it, 20 degrees over the side of them that the lamp shines on. What is no ball reaches over 80% of the picture, and is seen from 30 degrees or more over its level |
| The end of the ruler on a date | Where the whole is as large in the picture as at the end of the whole ruler. Over the first 7th of the doublings by which the whole grows, and over 7 of them at most, the end stands still. Over 1 doubling before that is over, and over as many after it, the end takes up the growth evenly. A view within 8 times of the end goes along with it |
| A change of pace | It comes in over 1 s, and a pause over 0.5 s. At speed a pause takes a little longer or shorter, because it ends on a date that looks the same. Where the light has to go round to the hour of another pace, it takes 0.5 s for half of the way round, and less for less. Where time comes to an end of the release, it slows down over 2 s |
| Time from close by | Where a flow says how slowly time runs from close by, that comes in evenly from 2 times the width that counts as close on, and is there in full at that width. In a narrower picture time runs as many times slower as that is narrower, and no slower than the clock on the wall |
| A change of theme | One theme goes over into another in 0.5 s, and nothing else about the picture changes |
| Something that stands on the ground | It begins to come out at 2.7 pixels, and is out in full at twice that |
| Names drawn by the page in milestone 1 | At most 40 |

## Still to be given a limit

| What | When |
|---|---|
| The hours a cook may take, its bytes, and the bytes that one edit renames | The end of milestone 2 |
| The seconds that `tools/prove` takes for each changed entry | About 1.3 s for each step on four cores without a graphics chip, and 30 to 260 steps for a body. On the way down to a small town about 13 s for each of 114 steps. The limit is set at the end of part 1a |
| How far a photograph from a laptop may be from its last picture | The end of part 1a, once the same view has been drawn there twice |
| The number of looks in one release, and the time to build them | Part 1b |
| The bytes that one view of a city may take on the line. In the trial of today's Earth, lower Manhattan takes 0.36 MB when it is 2,150 m across and 0.08 MB when it is 700 m across, all layers together ([D-0170](decisions/0170-who-draws-what-on-the-way-down.md)). Lines take none | Part 1b |
| The bending of light round a black hole | Before milestone 3 |
