# Where the build stands

Last updated: 28 December 2026.

**The engine is not built.** The plan, the one command, the contract at version 0, the oracles, the first records of two tiny worlds, the chip layer and the rig are in place. The rig is the page that measures speed. It is at a public link, and no laptop has run it yet. Changes 6 to 9 are being built side by side.

## Now

| | |
|---|---|
| Milestone | 0, the instruments |
| Next changes | [0006: The look, on paper and moving](changes/0006-the-look-moving.md), [0007: The photographs](changes/0007-photographs.md), [0008: The cook](changes/0008-the-cook.md) and [0009: The brain](changes/0009-the-brain.md), side by side. Each comes into `main` when it is ready |
| The one command | Built. It checks the style, the types, the folder lines, the two scans, the limits, the gates and the links, runs every test, and draws pictures on a software chip |
| The rig | Built, in `apps/rig`, and published at https://omnia-zeta-six.vercel.app/rig/. It runs eleven trials, a journey and the loss of the chip, and ends in one file of numbers. It has run on a software chip only |
| Measured numbers | None. Every limit in [limits.md](limits.md) is a proposal, and so are the eleven numbers that would change the design |
| The contract | Version 0 is written: exact time, the records of a recipe, the view, its link and whether it fits the release, the tiles of a globe, the header of a page, and an entry of the directory. It stays at version 0 until milestone 1 ends |
| The oracles | Thirteen are written, in `tests/oracles`: what exists at a date, what a ball and its ground are at a date, what a view is about at a date, the pin and the eye, what lies inside an outline, what the layers of a map show, what the plates carry, the picture of a view, what a click, a drag, a zoom and another date do to a view, what a hand on the picture does, what a journey shows between two stops, cover, and the tiles of a view |
| The chip layer | Built, in `engine/gpu` and `engine/run`: the device and what happens when it is lost, pools, passes with their timers, and a worker or the page to draw from. It has run on a software chip only |
| The tiny worlds | The first records of both are written, in `tests/worlds`, and pass the check. The second has no body with rings yet, because rings are a swarm, and that kind cannot be used yet. The plan wants the second written by somebody who does not build the engine. These records of it are by the agent that built change 0003, so that is still owed |

## What there is to see

The first picture is one lit ball, drawn by the software chip. It stands for nothing in any world, and shows no look. It proves that a picture gets from the engine to a screen.

![One lit ball with painted bands, on a dark ground](pictures/lit-ball.png)

The rig draws a field of plain shapes: ground, 10,000 domes, and gas above them. It is there to give the chip as much to do as the engine may ever give it, and it shows no look either.

![Part of a field of ground with many small domes on it, under thin bands of gas](pictures/plain-field.png)

## Waiting on the owner

Nothing here stops the next changes from being built. These are needed before the changes named can end.

| Needed | Before | In plain words |
|---|---|---|
| A run of the measuring page on the M1 MacBook Air | Change 0006 can end, and again at the end of part 1a | Plug the laptop in, and close every other program. Open https://omnia-zeta-six.vercel.app/rig/ in Chrome. Write which laptop it is, press Start, and leave it alone for about seven minutes, until the page says that it has finished. Press "Save the file", and give the file to the agent. [measurements/README.md](measurements/README.md) has the same steps in full |
| The exact Windows laptop that is to be the measure | Change 0006 can end | Tell the agent its maker and model, its processor, how its memory is fitted, and how many times a second its screen refreshes. It needs an Intel or AMD processor and no separate graphics chip |
| The same run on that Windows laptop | Change 0006 can end, and again at the end of part 1a | The same steps as on the MacBook Air |
| The owner's eye on the stills and the two films | Change 0006 can end | Look, and say whether the look is right |

[open-questions.md](open-questions.md) holds everything else that is the owner's to decide, with the answer that the design has taken as assumed for each.

## Planned, with no change written yet

| Work | Waits on | Must be done before |
|---|---|---|
| The hosting test | The owner naming two or three candidate hosts | Milestone 2 |
| Parts 1b and 1c | The end of the part before each. The agent that ends a part writes the changes of the next | That part starts |

## The gates

[gates.md](gates.md) lists all twenty-three, and when each must first pass.

- **Gate 6, exact time.** The part that change 0002 owes passes. The search through everything that starts and ends is written as an oracle. The rest of the gate waits for part 1a, when there is a brain to hold against it.
- **Gate 2, never lost.** Its oracles are written. The gate waits for the brain as well.
- **Gate 14, the scans.** Both run at every change, on the contract and on the first code of the engine. The rest of the gate is not due yet.
- **Gate 16, on time.** The instrument that will measure it is built. The gate passes only by runs on the two measure laptops.
- No other gate has been run.

## Log

One line for each change, newest first. The agent that does a change adds its line.

| Date | Change | What happened |
|---|---|---|
| 28 December 2026 | What a journey shows between two stops, before change 0013 | A journey gave its stops and the seconds between them, and nothing said what is seen on the way. The rig had a way of its own. In the journeys of the two tiny worlds the picture jumps with it at five places, by up to 139 degrees. Now the way is told from the closer stop, each stop is seen as its author gave it, and nothing jumps: a search over 814 random legs found no jump. A new oracle gives the view at any moment of a journey, and `progressAt` in the contract works out how far it has come. A pace at any stop but the last counts for nothing, and is refused. Decision note [D-0050](decisions/0050-what-a-journey-shows-between-two-stops.md) |
| 28 December 2026 | The order in which tiles are asked for, before changes 0009 and 0010 | The design left it open. The obvious order, the level of now with the middle first, left places without a true tile in most pictures of a fast zoom and of every zoom out after a jump. The order is now written in `engine/brain/order.ts`. By a simulation of a home line a jump is true after 0.4 s in place of 1.1. An imitated line and a small loader for tests stand in `tests`, and the loader of change 0010 will be held to the same marks. Decision note [D-0066](decisions/0066-the-order-of-loading.md) |
| 28 December 2026 | More slots for ground, before changes 0009 and 0010 | A pool of pictures ended at 256 slots, because each was a layer of its texture. One picture with all the coarser tiles over it needs up to 223, so nothing was left for the next level or the way back. A layer can now hold several slots. The room for ground has 384, which is 96 MiB. Decision note [D-0065](decisions/0065-several-slots-in-a-layer.md) |
| 28 December 2026 | What lies on a plate goes with it, before changes 0008 and 0012 | Land and towns went with their plates, and nothing else could. The road of the first tiny world lay 70 m beside its ground in the year -300, and a crater of 66 million years ago would have lain 2,000 km off. A border that named its plate was refused. Now whatever lies on the ground names the plate that carries it, or says that none does, and a recipe that says neither is refused. A new oracle says what every layer of a map shows at a place and a date. Decision note [D-0049](decisions/0049-what-lies-on-a-plate-goes-with-it.md) |
| 28 December 2026 | When a picture is drawn, before change 0011 | The loop drew at every refresh, so a screen of 120 would have had twice the pictures and half the time for each. `everyPicture` now draws 60 a second, or as few above that as the screen allows, and half of that in the mode at 30. It finds the length of a refresh by itself. The rig draws at the same pace. A picture that would come out as the one that stands is not drawn. Decision note [D-0064](decisions/0064-when-a-picture-is-drawn.md), and question 30 for the owner |
| 28 December 2026 | Pixels go to the chip through open buffers, before change 0010 | The rig ran on a real chip for the first time, a MacBook Pro with an M4 Pro. It is no measure laptop, so its numbers are evidence. Drawing was far inside its limits. Sending 1 MiB of tiles took 1.22 ms for 95% of pictures, and the limit is 1 ms. The pools now write into buffers that the chip can read, which took 0.46 ms there. Whoever uses a pool sees no difference. Decision note [D-0063](decisions/0063-pixels-go-through-open-buffers.md) |
| 28 December 2026 | How a ball changes with time, before changes 0009 and 0013 | A ball could only change in one step, so the edge of a sun moved by 132 pixels in one nanosecond, and no recipe could say that a planet has no ground just after a collision. A recipe now says how long each change takes, and whether the surface is stable. While the ground comes, the eye goes over to a thing on it, and does not jump there. A recipe that would make a ball jump is refused. Decision note [D-0048](decisions/0048-how-a-ball-changes-with-time.md) |
| 28 December 2026 | Ground as heavy as real ground, before the owner's run | The rig drew the 87 tiles that a picture holds from straight above, and read one height for a pixel. At the fixed tilt a picture holds 117 on average and up to 145. The trial now draws 140, and each pixel reads what real ground may ask of it. An eleventh trial times how long the ground of a whole picture takes to unpack. The numbers of both were written before any laptop ran them. Decision note [D-0062](decisions/0062-ground-as-heavy-as-real-ground.md) |
| 28 December 2026 | Smaller pages of the directory, before change 0008 | At every fourth level a picture needed one page of the directory for each of its tiles, 58 in the middle case and up to 136. By a simulation, that alone kept 18% of stops from being sharp within a second on a home line. A page now speaks of 16 tiles, and a picture needs 7 in the middle case and 17 at most, over 39,000 random pictures. Names have half as many digits, because a name does not pack. Decision note [D-0060](decisions/0060-small-pages-of-the-directory.md) |
| 28 December 2026 | What a drag does, and what carries the place under the eye, before changes 0009 and 0011 | The view was to stay with its rock through deep time, and a clicked town was to keep its place in the picture. With the rules as they were, neither did. A hand to the right could turn the picture backward. The pin now takes up the place under the eye, with its plate, as the date starts to move. What faces the eye goes with the hand. A thing on the ground that a drag takes out of the picture is let go. Every move stops at the ends of the ruler and of the release. Decision note [D-0047](decisions/0047-a-drag-and-the-place-under-the-eye.md). Question 29 is new |
| 28 December 2026 | A run that meets a newer version, after change 0005 | Each merge into `main` puts new files at the public link. A run that had begun still asked for the old ones, and every later step from a worker failed. The page now holds its own code from the start, and refuses a number from a page of another version. Decision note [D-0020](decisions/0020-where-the-pages-are-published.md) |
| 28 December 2026 | Marks and gates, before changes 0007 and 0010 to 0013 | The mark for photographs passed a picture in which every pixel was one step off, so photographs have a mark of their own: no pixel differs. A mark in pixels counts in a picture 720 pixels high. The mode at 30 pictures a second has four limits of its own. A live picture may stretch what it holds, and is told as coarse. Gates fall due when what they test is built, and changes 0010 to 0012 can be done in their order. Decision note [D-0046](decisions/0046-marks-and-when-gates-fall-due.md) |
| 28 December 2026 | What the one command let through | Tests under a wrong name never ran, a skipped test was green, two gates could go from their page and their file, and the contract could hold a number of our world. Each now turns the command red. Sound changes that it refused now pass: a file of numbers from a laptop, a built page, a new limit or mark, and a comment that names a file. The site can start the engine's worker through `act`. Decision note [D-0045](decisions/0045-what-the-one-command-lets-through.md) |
| 28 December 2026 | [0005](changes/0005-the-rig.md) | The rig: one page that times ten trials, a journey and the loss of the chip, each from a worker and from the page, and hands back one file of numbers. Where it doubts a number it gives none. `npm run numbers` holds a file against the limits. The ten numbers that mean "change the design" were written before any laptop ran it. Vercel publishes the page from `main`, and a workflow runs it there. Decision note [D-0019](decisions/0019-the-rig.md) says where each number comes from and what the rig cannot tell, and [D-0020](decisions/0020-where-the-pages-are-published.md) where it is published |
| 28 December 2026 | Where two rules of a view meet, before change 0009 | A second set of oracles was written from the pages alone. Where the two sets differed, or a picture jumped, a rule was missing. Another date and back now gives the same picture, nothing turns at a join, a drag never flips the top, and the tiles are those that the picture shows. The contract refuses four more slips. Decision note [D-0044](decisions/0044-where-two-rules-of-a-view-meet.md) |
| 28 December 2026 | What an opened link may ask for, before change 0011 | A link was read for its form alone, so one with a thing that is not there, a width of 1e300 metres or a date past the end of time went straight to the brain. Two checks now hold a view against its release, with the same words as the check of recipes. The root of a release holds its start, and the same view is always written as the same link. Decision note [D-0043](decisions/0043-an-opened-link-fits-its-release.md). Question 28 is new |
| 28 December 2026 | Where the middle of the picture is, before change 0009 | A click was to move nothing, and the middle was to follow from what is chosen and the width. With the fields of a view both could not hold: one click in the first tiny world would have moved the picture by 522 of its widths. The view now holds what a click leaves over, and it wears off as the width changes. Two more oracles say what every view shows, and what a click, a drag, a zoom and another date do to it. Decision note [D-0041](decisions/0041-the-middle-of-the-picture.md). Question 27 is new |
| 28 December 2026 | Two faults in the one command | The first run on a machine fetched the browser inside a hook that had 10 seconds, so GitHub turned red on a sound change. Where the browser did not start, the command never ended. Both now have a planted fault |
| 28 December 2026 | Fourteen slips that passed in silence | Thousands of broken recipes were tried on the check. None stopped it, but fourteen sorts of slip got no message, such as a name that was never in use while its thing was there. Each now has a message and a bad example. Decision note [D-0042](decisions/0042-what-counts-for-nothing-is-refused.md) |
| 28 December 2026 | Four faults, before change 0009 | Which frame is in front no longer depends on the window. The eye stands straight above a chosen town. A view without a pair for the ground has an answer. What is chosen never changes with the date, and a fifth oracle says what stands in for it. Decision note [D-0040](decisions/0040-what-is-in-front-and-what-stands-in.md). Question 11 has a new wording |
| 28 December 2026 | Two faults, before change 0008 | The plan was searched for faults, and two were shown with numbers. Dates now reach the chip as notches, and a page of the directory is found by its address. Decision note [D-0022](decisions/0022-notches-and-addresses.md) |
| 28 December 2026 | [0004](changes/0004-chip-layer.md) | The chip layer, and the first picture: one lit ball. It is the same to the last bit from a worker and from the page, in two launches, and after the chip was lost. The one command draws it in one pinned version of Chrome. Decision note [D-0018](decisions/0018-the-chip-layer.md) gives the browser, its flags and the rules of the layer |
| 28 December 2026 | [0003](changes/0003-contract-and-oracles.md) | The contract at version 0, with 115 bad examples that each get a plain message on the right line. Four oracles, which agree with cases worked by hand. The first records of two tiny worlds. 10,000 random views go to a link and back unchanged. Decision note [D-0016](decisions/0016-how-a-recipe-is-written.md) says how a recipe is written and refused, and [D-0017](decisions/0017-places-up-and-tiles.md) how places are measured, which way is up, and how a globe is cut. Question 26 is new |
| 28 December 2026 | [0002](changes/0002-exact-time.md) | Exact time, in `contract/time`: dates and spans, finer clocks, loose dates with their doubt, the Gregorian calendar, the pace, and small numbers for the chip. 10,000 random dates over 13.8 billion years go to the calendar and back unchanged. Decision note [D-0015](decisions/0015-exact-time-in-words-and-numbers.md) says how dates are written and rounded, and question 25 is new |
| 28 December 2026 | [0001](changes/0001-repository-and-checks.md) | The one command, with nine checks behind it. Fourteen planted faults each turn it red. The limits, the gates and the table of folders are now files that code reads. Decision note [D-0014](decisions/0014-the-one-command.md) names the tools |
| 28 December 2026 | The plan | The requirements, the design, the build plan, the gates, the limits, thirteen decision notes and the first thirteen changes were put in place. The ten blocking fixes of the three reviews of 27 December 2026 are applied. Nothing is built or measured |
