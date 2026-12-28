# D-0054: The engine is joined, and two small worlds lie at a public link

- Date: 28 December 2026
- Status: accepted. It ends what [D-0053](0053-one-door.md) and [D-0069](0069-how-pages-are-fetched-and-taken-in.md) left open. How many pages the page holds is a proposal, as every limit is until a laptop has measured it. The room for the directory goes by bytes since [D-0163](0163-each-map-has-its-own-pages.md), and no longer by 128 pages
- Decided by: the agent that searches for faults, for changes 0010 and 0011
- Raised by: change 0010. The cook, the loader, the brain, the loop and the page were each built and tested alone, and nothing said how a question of the brain reaches the loader

## Decision

**`engine/run/wire.ts` joins the parts.** The loader puts each page that comes into one room. The brain asks that room what is known, and gets its answer at once: from what is held, or nothing. Nothing in between waits.

**The room holds pages in three pools.** Each lets the page go first that was in use the longest ago, by the table of slots that the brain has for tiles. What a picture rests on stays for as long as the picture stands. The root of the release never goes.

| Pool | Pages | Where they lie |
|---|---|---|
| Tiles | 384 | On the chip, from change 0012 on. The number is that of [D-0065](0065-several-slots-in-a-layer.md) |
| All that lies in a thing, and the outlines of maps | 32 | In the memory of the page |
| The directory | 128 | In the memory of the page |

**A move that needs a page which is not here wishes for it.** What is wished for comes first in the order, before anything that a picture lacks. There are two such moves. A click on a thing waits until the page of that thing is here. And when the date starts to move, the pin takes up the place under the eye at once, and rides its plate as soon as the outlines say which plate that is. `engine/brain/plate.ts` finds it from the page of outlines for that date. However many dates and zooms lie between, the view is then the one that it would be if the plate had been known at once. For that, the place keeps from where and at which width the date went over each instant at which something else can come in front.

**Until the first page of a new place is here, the picture before stays.** Somebody who opens a link in the middle of a visit, or clicks on a thing, goes on seeing what they saw, and can go on moving in it. At the very start the page says that the world is being opened. This is what a visitor sees, so it is question 33 for the owner, with this as the answer taken.

**What lies ahead follows from what the hand did over the last 150 ms.** Beyond that nobody guesses. An opened view and a date that is set are no speed.

**The root of a release and the page of the thing that a link chooses are asked for together,** because both have an address. So the first tiles of a link are asked for after two answers in a row.

**A release lies in a folder under its own name, with its pages in `pages/`.** The page of the site gives the engine the address of that folder. The name has to be known before anything is fetched, because the address of every page of the directory begins with it.

**The page starts three fetchers** beside the worker of the engine, and gives it a port to each. They outlive that worker. So after a breakdown of the chip the same picture comes back without the line.

**The plain page is published**, at https://omnia-zeta-six.vercel.app/omnia/. It opens our own universe, out of `content/cosmos`, as soon as there are recipes for it. `?world=one` and `?world=two` open the tiny worlds. A link opens the world that it was made in, without a name beside it. `npm run build` cooks the worlds beside the page, and writes into it which of them are there. A world that is missing, or that cannot be cooked, does not keep the others from the site. The build says why, and the page says that another world stands in its place.

**Two sets of axes are the same if their numbers are.** The brain asked whether they were one and the same object. That held only where all things on a way had been read from one page.

## Why

- **One room, and one way out of it.** With a pool of its own for each role, a page of the directory can never drive a tile out, and each pool can be counted.
- **The numbers of the two pools in the page.** In the two tiny worlds the heaviest page of the directory takes 0.33 MB once it is held, and the heaviest page with all that lies in a thing 0.19 MB. So 128 and 32 of these take 48 MB, and the limits give the directory 48 MiB. At rest over the ground of either world, 60 random views held at most 23 pages of the directory and 4 of the other sort.
- **The fault with the axes was found by this joining.** With pages that came and went, two plans of one view differed in the last digit of one angle. That breaks gate 1, by which a picture follows from the view alone. The tests of the brain had one record for each thing, whichever page it was read from, and so could not see it. Now each page of theirs has records of its own.
- **Vercel sends a page without an ending on to another address,** where its settings ask for a stroke at the end of each address. The pages of a world have no ending, so each of them would have taken two requests. The setting is gone, and the four addresses that need the stroke are named one by one.

## What it gives up

- **While the page of a thing is not here, a click on it changes nothing yet.** Over a dead line it waits until the line is back, and the page says that nothing comes ([D-0056](0056-the-page-says-what-it-waits-for.md)). Gate 7 asked for a plain "not here yet" at once after a jump, and now asks for it from the first page on.
- **The notice cannot tell a globe of which nothing has come from one that is coarse.** For both it says "still coarse". The plan has to say of a ball that its looks are not held, and that is being built.
- **The page of outlines and the page of what lies in a thing do not say how long they are.** The loader takes them for 4,000 bytes. In the tiny worlds they have from 300 to 15,500.
- **No limit holds the size of a page of the directory.** The heaviest here has 21.5 KB over the line. A map with many more dates could have one that is far heavier, and then 128 of them would not fit.
- **Asking for what comes next takes too long.** On a machine in the cloud it took from 2 to 10 ms for 95% of the pictures that ask, and the whole of a picture has 2 ms in the limits. [D-0160](0160-the-order-of-loading-in-parts.md) has made it several times faster.
- **Every visit fetches all pages again.** The host is told to keep nothing, for the sake of the rig ([D-0020](0020-where-the-pages-are-published.md)). The pages of a world could be kept for good, because their names say what they hold.
- **The build of the site needs the cook,** and takes about 10 s in place of 2.

## What it changes

`docs/design.md`: "The fixed room", and promise 7. `docs/gates.md`: gate 7. `docs/open-questions.md`: question 33. `docs/plan.md`: the row of `tools/build`. `docs/glossary.md`: a wish. [D-0020](0020-where-the-pages-are-published.md): what is published. [D-0053](0053-one-door.md). The pages of changes 0010, 0011 and 0012. In the code: `engine/run`, `engine/act/fetchers.ts`, `engine/load`, `engine/brain/plate.ts` and `stand.ts`, `tools/build` and `vercel.json`.

## How it is tested

The whole engine runs in each test, from its port to its plans. The pages are those of the cook, and come over the imitated line.

- `tests/run/wire.test.ts`: 150 random things that a person does give the views of the oracles, and in the end the plan that all pages of the release give. 10,000 random actions never change a date or a width that a person set.
- `tests/run/faults.test.ts`: a line that is cut or silent, answers that are late, wrong or not there, and a room that is too small. In every picture the plan is the one that follows from the pages that are held, by all that is known of the release. So nothing in it is from another date. No move of the view waits.
- `tests/run/journeys.test.ts`: both journeys, ridden by hand. No more than two things are in detail, the room is never passed, and one that holds the largest picture and no more is enough.
- `tests/run/wire.chip.test.ts` and `tests/omnia/site.chip.test.ts`: the same in the pinned Chrome, with the real workers and the built site. After each merge the second one runs at the public link.
- `tests/brain/plate.test.ts`: the plate under 2,000 random places, against the oracle. `tests/brain/routes.test.ts`: a plan is the same whichever page has told of its things before.
- It belongs to gates 1, 7, 8, 9, 10, 11 and 19, in all that needs no picture.
