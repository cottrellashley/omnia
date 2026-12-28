# D-0094: OpenSpace is the main reference, and Omnia is an engine of its own

- Date: 28 December 2026
- Status: accepted
- Decided by: the owner, that OpenSpace is the main reference and which of the three ways to prefer (R42), and that time goes on during a flight (R43). The agent that held its code against the design, for the evidence and the list of parts
- Raised by: the owner's research of 28 December 2026, which ends: "Before committing to an entirely custom engine, we should seriously evaluate three approaches"

## Decision

**Omnia takes over the strongest parts of [OpenSpace](https://github.com/OpenSpace/OpenSpace), and stays an engine of its own that is put together after its example.** Those are the second and the third way together, as the owner prefers. A fork, the first way, is not taken.

**OpenSpace is the main reference for how the engine is put together.** Whoever builds a part reads first how OpenSpace does it. The table below says where. Where Omnia does it otherwise, the design says why.

**One thing changes course: time goes on during a flight.** [D-0091](0091-how-moving-feels.md) had taken over the pause of OpenSpace. All other work that is under way fits this decision.

## The three ways

| | 1. Fork OpenSpace and extend it | 2. Take over its strongest parts | 3. An engine of our own, after its example |
|---|---|---|---|
| Runs in a browser (R14) | No. All that draws would first have to be written anew | Yes, once a part is carried over into TypeScript and WGSL | Yes |
| Runs on the owner's Mac | No | Yes | Yes |
| From the ground to the edge of the known universe | It is there, and proved for years | The parts for it are there | It has to be built and proved |
| From the Bang to now | Missing | Missing | The design is made for it |
| From the ground down to the Planck length | Missing | Missing | The design is made for it |
| Work by artists who need not know the engine (R3) | Its asset files are small programs | | Recipes are data, and are checked |

**A fork cannot run in a browser.** At commit `30d87e4` OpenSpace is about 296,000 lines of C++, not counting its tests. It calls OpenGL 2,466 times, in 111 files. 133 of its shaders ask for OpenGL 4.6, and 39 reckon in 64-bit numbers. A browser offers such code only [what WebGL has](https://emscripten.org/docs/porting/multimedia_and_graphics/OpenGL-support.html), which is far less. WebGPU has no 64-bit numbers in its shaders at all. So a fork would begin by writing everything that draws anew. What would then be left to use is what the second way takes anyway.

**Nor does it run on a Mac.** [Its own page](https://github.com/OpenSpace/OpenSpace/blob/30d87e49f3c5efdf12a60c8d6ee92468d2f0bc3e/README.md) says so, and gives those two reasons. One of the two measure laptops is a MacBook.

**Two other forms of a fork were weighed.**

- **A program to install** is no website, and R14 asks for one.
- **OpenSpace on a server, sent to the browser as a film.** Then each visitor needs a graphics chip of their own for as long as they look. A small server with one costs [about half a dollar an hour](https://www.doit.com/compute/spot/us-east-1/g4dn.xlarge), and R5 asks for "CHEAP". And no picture could answer the hand before the way to the server and back was over.

**It also lacks what Omnia is for,** as the owner's table says. Its date is one 64-bit number of seconds (`include/openspace/util/time.h`, line 190). Close to the Bang two neighbours of that sort lie 64 seconds apart, so the first instants cannot be told at all.

**The second way alone is not enough.** The parts were written for an eye that flies freely, and for a scene that is worked out while one watches. They need a design to sit in, and Omnia's is made for a block that is prepared and for three controls.

## What is taken, and what Omnia does otherwise

All files are those of commit `30d87e4`, but for the first row. [D-0093](0093-what-is-taken-from-openspace.md) says how code that is carried over is marked.

| Part of Omnia | How OpenSpace does it, and where | Taken | Otherwise in Omnia, and why |
|---|---|---|---|
| What places are counted from | The camera belongs to the smallest region that it is in, and places are added up along the shortest way. `src/scene/scene.cpp`, lines 159 to 329, at commit `c506038` of 2017 | The shortest way ([D-0080](0080-how-a-place-is-added-up.md)) | Places are counted from the chosen thing. A view that a link opens has no history, so it must not matter from which side one came. At the edge of a region the code of 2017 goes to and fro with a single metre. Here both sides of a change draw the same picture, so it needs no margin |
| Flights | The speed goes by the distance to the nearer end, and the anchor changes halfway. `src/navigation/path.cpp`, `src/navigation/pathcurves`, `src/navigation/waypoint.cpp` | All of these ([D-0091](0091-how-moving-feels.md)) | The clock runs on. OpenSpace stops it (`src/navigation/pathnavigator.cpp`, lines 404 to 412) |
| The glide, and the steps of time | `include/openspace/navigation/orbitalnavigator/dampenedvelocity.inl`, `src/util/timemanager.cpp` | Both (D-0091) | A date is two whole numbers ([D-0003](0003-exact-time.md)) |
| The detail of a globe | Corners in 64-bit numbers, a coarser tile until the finer one is there, and three levels mixed. `modules/globebrowsing/src/renderableglobe.cpp` and `src/tileprovider/tileprovider.cpp`, `shaders/texturetilemapping.glsl` | All three ideas (D-0080) | One level for a picture, mixed with the next, because near the ground the view is flat. A cube round the globe, because tiles by longitude and latitude crowd at the poles |
| Maps that change with the date | A picture for each date, blended into the next. `src/tileprovider/temporaltileprovider.cpp`, `shaders/interpolate_fs.glsl` | That each picture belongs to a date | Outlines that move ([D-0023](0023-pages-and-grids-of-distances.md)), because two blended coasts show two faint coasts. A late tile falls back to a coarser one of the same date, and never to another date |
| Where a body is at a date | It asks the tables of NASA for each picture. `modules/space/translation/spicetranslation.cpp` | The tables, as a source for recipes | The cook turns them into tracks beforehand. Before and after the years of the tables a recipe gives the track |
| Whether a thing is there | A thing is shown while its tables cover the date. `modules/space/timeframe/timeframekernel.cpp` | | A life, the evidence for it, and "not made yet" are three things ([D-0052](0052-the-build-goes-on.md)). A gap in a table never ends a planet |
| Air round a globe | Tables of light, made once for each air. `modules/atmosphere/shaders` | The shaders, with the notice of INRIA that they carry | The cook makes the tables, so nothing is worked out while a person waits |
| Rings, and the shadow of a moon | `modules/globebrowsing/src/ringscomponent.cpp`, `shaders/advanced_rings_fs.glsl`, and `calcShadow` in `shaders/renderer_fs.glsl` | The shaders | Lengths are counted in radii of the body, because a shader here has 32-bit numbers |
| Stars | A bright core and a wide glare, by the light that reaches the eye. `modules/space/shaders`, `modules/space/rendering/renderablestars.cpp`. Very many stars: `modules/gaia` | The core, the glare and the sizes | |
| A galaxy, and gas | A body of numbers that each line of sight is followed through. `modules/galaxy`, `modules/volume` | To be judged with the Deep space stage | |
| Orbits | A line that fades behind the thing. `modules/base/shaders/renderabletrail_fs.glsl`, `modules/base/rendering/renderabletrailorbit.cpp` | The fading | |
| What an author hands in | A file for each thing that says what it is and what it lies in. `data/assets` | That a thing is told and never programmed | A recipe holds no code, so the work of a stranger or of an agent can be checked before it is let in |

## Why

**The evidence was checked, and not only read.** The owner's test of the change of regions of 2017 was run again, with the code fetched from GitHub. All its numbers came out as in the owner's file. Each place in the table was read at the source, and the counts above were made from a full copy of it.

**Why the regions between two bodies are left out.** On the way from the Earth to Titan, the code of 2017 counts from three middles of gravity in between. It does so to keep its digits. Numbers of 64 bits hold a place to a quarter of a millimetre over that distance. That is a tenth of a pixel in a picture two metres wide, and there a view counts from the thing in front of it anyway.

## What it gives up

- What OpenSpace learns from now on does not come to Omnia by itself. Somebody has to read it and carry it over.
- Its files of assets cannot be opened here as they are.
- Each part has to be written again in another language, and proved again.

## What it changes

`docs/requirements.md`: R42 and R43. `docs/design.md`: the lead, and "How a person moves". D-0091: time during a flight. D-0093: the list of files has moved here. `docs/sources.md`. The pages of [change 13](../changes/0013-system-and-first-crossings.md) and [change 14](../changes/0014-depth-and-flights.md): the tests below.

## How it is tested

- **The test that the owner's research asks for**, in change 13. At a still date the thing that places are counted from changes, and the landmarks of a globe stay where they are. Then a tile comes late. Then both happen at once, while time runs back past the birth of the body. Each is held apart, so a jump, a hole or an old date can be told from one another. In the end the picture from the system and the one from the ground show the body at the same date.
- **A flight over the distances of the paper of 2017**, in change 14: from the moon of one planet to the moon of another, 1.65 billion km away, with time running, there and back.
- The folder lines hold (gate 14), and no file that was carried over lacks its notice (D-0093).
