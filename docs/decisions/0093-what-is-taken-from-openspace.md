# D-0093: What is taken from OpenSpace, and how it is marked

- Date: 28 December 2026
- Status: accepted
- Decided by: the owner, that code is taken and from whom (R39). The agent that read them, for what is taken
- Raised by: "find other open source tools which you CAN take the code and behaviour TOO", and then, of the three that were found: "the ONLY ONLY ONE which is remotetly good is" OpenSpace

## Decision

**Code by others comes from [OpenSpace](https://github.com/OpenSpace/OpenSpace) alone.** It is written in C++ and GLSL for a desktop. So it is carried over into TypeScript and WGSL, piece by piece, where it fits the design. The design, the folders and the tests stay ours.

| Taken for | From, at commit `30d87e4` |
|---|---|
| The speed of a flight, its change halfway, and how the eye turns | `src/navigation/path.cpp` |
| The side and the distance of an arrival | `src/navigation/waypoint.cpp` |
| The zoom by the height over the ground, and the drag that slows close to it | `src/navigation/orbitalnavigator/orbitalnavigator.cpp` |
| The glide | `include/openspace/navigation/orbitalnavigator/dampenedvelocity.inl` |
| The steps of time, and the curve from one pace to the next | `src/util/timemanager.cpp` |
| The air round a globe | `modules/atmosphere/shaders` |
| The rings, with their light and shadow | `modules/globebrowsing/shaders`, `modules/globebrowsing/src/ringscomponent.cpp` |
| The stars as points of light | `modules/space/shaders`, `modules/space/rendering/renderablestars.cpp` |
| Orbits that fade behind the thing | `modules/base/shaders/renderabletrail_fs.glsl`, `modules/base/rendering/renderabletrailorbit.cpp` |

The list says what may be taken. The first piece that is carried over brings the page of notices and the check below with it.

**Not from OpenSpace:** its scene graph, its loader and its tiles. Omnia has its own for a reason, and [review/openspace.md](../review/openspace.md) holds the two against each other.

**Every piece that was carried over says so.** OpenSpace is under the MIT licence, which asks that its copyright line and its terms go with every copy.

- The file names the file and the commit of OpenSpace that it comes from, at its top.
- `NOTICES.md`, beside the README, holds the copyright line and the terms in full, and lists each such file. The site serves it, and links to it.
- A file of OpenSpace with another licence of its own is not taken without a line there. `misc/easing.h` is one.

**From others, only the behaviour.** Cosmoscope, Universe Simulator and SpaceEngine have no code that is open. Nothing of their code, shaders, models or pictures is used.

This is no licence for Omnia. That is still the owner's to choose (N4).

## Pictures of real worlds

These may be used once the block holds real worlds, in milestone 2. Each gets a record of its source.

| Source | On what terms |
|---|---|
| [Poly Haven](https://polyhaven.com/license), scans of ground and rock | None. It is in the public domain (CC0) |
| [NASA Visible Earth](https://visibleearth.nasa.gov/image-use-policy), Blue Marble among it | Free, with a credit to NASA |
| [NASA/JPL](https://www.jpl.nasa.gov/jpl-image-use-policy/), and the maps of the USGS | Free, with a credit |
| [Solar System Scope](https://www.solarsystemscope.com/textures/) | CC BY 4.0. It says that it fills gaps with made-up ground, so it is an example and no evidence |

The licences of the content of Celestia differ from file to file, and are left out.

## Why

The owner judged the three by eye. OpenSpace also has what the design needs most: it was built by research groups to go from the ground to the edge of the known universe, and two of its papers are read into the design already ([D-0080](0080-how-a-place-is-added-up.md)).

## What it gives up

- Whoever changes a carried file has to keep its notice.
- What is better elsewhere is written anew, or done without.

## What it changes

`AGENTS.md`: one rule. `docs/sources.md`. `docs/requirements.md`: R39. `NOTICES.md` comes with the first piece, in [change 14](../changes/0014-depth-and-flights.md).

## How it is tested

A check of the one command looks for files that name OpenSpace, and fails where `NOTICES.md` does not list one of them.
