# The gates

One gate for each of the twenty-three promises in [design.md](design.md). A gate is a test with a pass mark, a place where it runs, and the point in the plan at which it must first pass. From that point on it must pass at every change.

**Every pass mark here is a proposal.** Most were taken from the second design of 27 December 2026. None has been tried. A mark changes only by a decision note.

The tests read these marks from `tests/gates.json`, which is made from this page. The one command fails if the two differ, so that a gate cannot pass in the code and fail on this page.

## Where a gate runs

| Short name | Means |
|---|---|
| Any machine | Plain code with no graphics chip. Run at every change |
| Software chip | Headless Chrome drawing WebGPU on a software chip. Run at every change, with pictures drawn small |
| Laptops | The two measure laptops, through the rig. Run at the end of each part, and for any change that claims speed |
| Owner | The owner's eye, on a measure laptop |

A size or a mark in pixels counts in a picture 720 pixels high. [limits.md](limits.md) says under "Pictures" what it comes to in another one.

A stack is one build of a browser, on one graphics chip with its driver. Two pictures are compared only when both come from one stack.

## The twenty-three gates

| No. | Promise | The test | Runs on | Passes when | First must pass |
|---|---|---|---|---|---|
| 1 | A settled picture follows from the view and the window alone | 1,000 random settled views in each tiny world. Each is reached by three routes: travel and then set the date, set the date and then travel, and open the link. Repeat for today's date and in reverse | Any machine for plans. Software chip for a sample of pictures | The plans are equal field by field: the same ids, dates, phases, levels and marks of evidence. On one stack, at least 99.9% of pixels are within one step in 8 bits. Nothing depends on what was held before | Part 1a |
| 2 | The visitor is never lost | Every interval of date and scale of a tiny world, cut at every start and end. Then 10,000 changes of date, choice and width at once, and every start and end one tick before, on and after. Include the first date, the smallest width, the gaps where only a diagram stands, and the present instant | Any machine | No date was changed for the person. No width was changed either, but by the growth of the whole, in a view that shows most of it or more than there was of it. No thing that is not there was shown as there. No piece was left without a state. No neighbour was chosen in place of the chosen thing. The angles return when the chosen thing exists again | Part 1a |
| 3 | Always in, always out | The cook cuts date and scale at every start and end, and looks in every piece. Then a sweep from the top of the ruler to the bottom at 100 random things and dates, settled | Any machine | Every piece holds a true picture, typical ground, a labelled diagram, a plain "nothing here", or a plain "not made yet", which the cook counts and lists. A sweep meets no "not made yet" in the stretch that is due. No tile is stretched beyond four times its size. A planted hole one tick long and one step of zoom wide is found | Part 1a for cover. Part 1b for the sweep from a system down. Part 1c for the whole sweep |
| 4 | A crossing matches, in scale and in time | `tools/prove` draws both sides of every sort of crossing and compares outline, place and brightness. Each is filmed going in, coming out, with its tiles arriving late, and with the date run forward and back across every birth, end and change of stage, at three widths | Software chip. Laptops for the films | A jump of 0.25 pixel or less at the handover. A pinned point drifts 0.1 pixel or less. Light agrees within 2%. No light is counted twice, and nothing hidden is drawn in front. These marks hold where both sides draw one and the same thing. Where another thing comes to stand in for the chosen one, or ceases to, the picture goes over in one step, at that exact tick and at no other | Part 1a for one crossing in scale and one in time. Part 1b for those that it builds. Part 1c for every row |
| 5 | A parent stands alone | Withhold every page of the Earth and run the Solar System. Repeat with a moon crossing the planet, a body that throws a shadow without being chosen, and the flash of a collision. Then choose the planet when it is 32, 128, 192 and 256 pixels across | Any machine for requests. Software chip for pictures | Nothing of an unchosen inside is asked for. The mark, the light and the shadow are right. A late choice always has a dated picture to show | Part 1a for all but the flash of a collision. Part 1c for that flash |
| 6 | Time is exact, and any date opens directly | 10,000 random dates, and every birth and end one tick before, on and after, checked against a search through everything. Day arithmetic across day 0, the first day of the block and the present instant. A finer clock whose place on the main line has a doubt. Entries drawn one tick before, on and after their start and their end, and read back from the picture | Any machine. Software chip for the entries | Every answer equals the search, on the chip as well. No date is ever held as one decimal number. Nothing is replayed from the beginning | Change 2 for time. Part 1a for the rest. Part 1c for entries on the chip |
| 7 | There is always something true to draw | Cut the line for 2 s during a zoom and a change of date together. Lose a page that others need, reverse, deliver a packet that is out of date, return a wrong or cut-short answer, and overflow the list of things to draw | Any machine, then software chip | No hole, and nothing from another age or another release. What is held may be stretched until finer tiles come, and the notice says that the picture is still coarse. Input is never blocked, and memory stays inside the room. After a cold jump with nothing held, the picture before stays until the first page of the new place is here. From then on the ruler and the date are right, and whatever has not come is told as a plain "not here yet" | Part 1a |
| 8 | The room is fixed | Every journey of the rig, with the engine's own count of what it holds | Any machine, then laptops | Two things in detail at most. The count never passes the limits for the chip and for the page. The only parent is never dropped. The same inputs give the same choice of what is held | Part 1a |
| 9 | Nothing waits | A rule in the checks forbids waiting on the network, on a shader or on the chip on the path of a picture. A run with data and shaders made slow backs it | Any machine for the rule. Software chip for the run | No picture is late because something was waited for. A shader that is not built yet is replaced by the plain look of its kind | Part 1a |
| 10 | Everything is an action | A scan of the site for calls into the engine. A person's session, recorded and replayed as actions | Any machine | The site calls nothing but `act`. The replay gives equal settled plans | Part 1a in plain form. Part 1c in full |
| 11 | The universe tells what it shows | A panel built only on the notices and the actions. A listener that takes a second to answer. A fault that holds the page's thread for a second | Software chip, then laptops | The panel stays in step with the picture. A slow listener makes no picture late. With the page's thread held, pictures go on and input waits. No listener acts on an answer from an older picture or another release | Part 1a in plain form. Part 1c in full |
| 12 | Any pace can be drawn | Named stretches of a system's life at a million years a second. Four fixtures with exact answers: a wheel, an orbit, a lamp behind a door, smoke across a bright source, swept through 59, 60, 61 and 119 cycles a second, forward and backward | Software chip, then laptops | Nothing flickers or runs backwards. The cost stays inside the limits. Each fixture matches its exact answer, with light within 5%. A lamp that shines only behind a closed door adds nothing | Part 1c |
| 13 | What sits on top needs nothing new | A Spotlight, a lens and a story are built in the site with the notices and the actions alone | Any machine | Nothing under `engine/` changed for them. Any input stops a story within one picture | Part 1c in plain form. Milestone 2 in full |
| 14 | The engine names nothing | A scan for ids from the block, and a scan of `engine/`, `cook/`, `kit/` and `contract/`, all but `contract/time`, for lengths, years and angles not read from the release. The second, made-up world. Rename every name and id in the first world. Take out any one top thing. Add and then remove a happening | Any machine | No id and no number of our world is in the code. The second world passes every test unchanged. Renaming gives equal plans. Adding and removing changes exactly the pages that the cook's record of dependencies predicts | Change 1 for the scans. Part 1a for the worlds. Part 1c in full |
| 15 | Change costs only what changes | Drag the date through the busiest century of a made-up town of 100,000 lives | Any machine | Only the short bands are fetched. What stayed is not fetched again while it is held. Any date opens from a few pages, one for each band | Part 1c |
| 16 | It is on time | Four 20-minute journeys after warm-up, at 60 pictures a second, on each measure laptop, with synthetic content at the full proposed weight. From milestone 2, with the site on top. 100 cold starts for each pair of laptop and browser | Laptops | Every limit of [limits.md](limits.md). A laptop that cannot hold them reports the lower quality it can hold, as a result of its own | Part 1a on a stretch of one journey. Part 1b on two journeys. Part 1c on all four. Milestone 2 with the site on top |
| 17 | What is shown says how sure it is | For 1,000 random pixels of settled views, ask what is there | Software chip | Each answer is a source with its rights, or one of the marks: an example, typical, slowed, untested. Unknown, typical and measured stay distinct. Every mark is on the list of photographs | Part 1b |
| 18 | Nothing flashes | A flash meter over every journey of the rig and every story the site ships. Day and night at a town at every pace from an hour a second to a year a second | Software chip, then laptops | Brightness over a quarter of the picture never rises and falls again more than three times a second, at any pace | Part 1c |
| 19 | A lost device comes back | Lose the device in mid-journey, once alone and once with the process of the browser that drives it. A page cannot bring the second about, so only a test on the software chip does | Software chip, then laptops for the first | The same view returns within 3 s of getting a device again | Part 1a |
| 20 | Lines and places hold still | The moving town, and then the town tile, zoomed slowly through its changes of band, with a low Sun and with tiles arriving late. A line that is found in the picture is followed by laying one picture over the next | Laptops, and software chip for the counts | Strokes stray 0.5 pixel or less for 95% of cases. None jumps more than 1 pixel without a cause that the plan explains. A pinned point drifts 0.1 pixel or less. No side of a thing that the fixed view forbids is ever shown | Milestone 0 on the moving town. Part 1b on the town tile |
| 21 | A link outlives a correction and a removal | Cook a release and make links. Cook a second with one correction, one removal and one withdrawal | Any machine | Each link opens the same view in the second release. Where what it shows was corrected, removed or withdrawn, it says so, and a thing that is gone opens what lies round it | Milestone 2 |
| 22 | The cook repeats itself | Cook both tiny worlds on two machines. Cook, change one recipe, cook again, and compare with a clean cook | Any machine | The same inputs give the same page names. A partial cook gives exactly what a clean cook gives | Part 1a |
| 23 | Any page is two requests away | The cook reads the directory of both tiny worlds | Any machine | The root and the page of the chosen thing are asked for together, because a link names both. From there, every page is reached in at most two requests one after another. The first page of a thing just chosen needs one, and is 128 KiB or less. The root is no larger for a globe with four times as many tiles | Part 1a |

## The owner's gates

Three exits rest on the owner's eye, and no machine can pass them.

| When | What the owner judges |
|---|---|
| Milestone 0 | The stills. The look of the ground is chosen from them (R54). Then the way down in ink and colour, and the cloud of the Sun, as films on a measure laptop |
| Milestone 3 | Both happenings made to the full standard, at rest and at speed. For the collision the second design proposes marks as well: light and flash within 2% of an independent picture worked at length, and nothing solid that leaks light |
| The end of every milestone | The chosen views, on a measure laptop |

## Where the second design's nine gates went

| Gate in the second design | Here |
|---|---|
| 1. Never lose the visitor | Gate 2 |
| 2. The two routes agree | Gate 1 |
| 3. The parent stands alone | Gate 5 |
| 4. The impact stays beautiful | The owner's gate of milestone 3 |
| 5. The coast survives the descent | Gates 4 and 20 |
| 6. Time changes meaning | Gates 2, 6 and 17 |
| 7. Recover without lying | Gates 7 and 19 |
| 8. A stranger can contribute | The exit of milestone 6, and gate 14 |
| 9. Sustained delivery | Gate 16 |

## Which gates end which part

| Exit | Gates that must pass |
|---|---|
| Milestone 0 | Gate 6 for time, gate 14 for the scans, gate 20 on the moving town, and the owner's gate |
| Part 1a | 1, 2, 3 for cover, 4 for two crossings, 5 for all but the flash of a collision, 6, 7, 8, 9, 10 and 11 in plain form, 14 for the worlds, 16 on a stretch of one journey, 19, 22, 23 |
| Part 1b | 3 for the sweep from a system down, 4 for the crossings that it builds, 16 on two journeys, 17, 20 on the town tile |
| Part 1c | 3 for the whole sweep, 4 for every row, 5 for the flash of a collision, 6 for entries on the chip, 10 and 11 in full, 12, 13 in plain form, 14 in full, 15, 16 on all four journeys, 18 |
| Milestone 2 | 13 in full, 16 with the site on top, 21 |
| Milestones 3 to 6 | Every gate, on the content of that milestone |

In plain form, gates 10 and 11 are held on the first actions and notices, which part 1a builds. Gate 13 is held on a Spotlight, a lens and a story as plain as can be.

Gate 16 plays the four journeys of [limits.md](limits.md) as far as they are built, for 20 minutes each. "A globe to a town" sets out in the system, where the globe is still a mark.

| At the end of | Gate 16 plays |
|---|---|
| Part 1a | The first stretch of "A globe to a town": from the system to the globe and back, through the two crossings of that part. It carries the weight that limits.md gives the whole journey |
| Part 1b | The whole of "A globe to a town", and "The ground into a specimen" |
| Part 1c, and whatever comes after it | All four |
