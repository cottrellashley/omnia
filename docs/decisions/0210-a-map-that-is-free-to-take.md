# D-0210: The map of New York is in the block, and free to take

- Date: 28 December 2026
- Status: assumed until the owner confirms
- Decided by: the agent that leads the lower half, after the owner's word "I need all agents to act as they see fit to get this all done!" (R62)
- Raised by: R48, and question N4 of [open-questions.md](../open-questions.md), "Whether data that must be shared alike is welcome"

## Decision

**The map of New York goes into this repository and onto the public page, in a folder of its own, `content/new-york`.** Its makers ask that whoever publishes a data base made from their map offers it under the same licence. So `ground.json` is free for anyone to take, under the Open Database License 1.0. The page of that folder says so.

**Everything else stays apart from it.** The engine, the kits and the other recipes are not made from that map. No licence has been chosen for them, and this note chooses none.

**A world takes a map in by naming its folder.** The release of `content/cosmos` has `with: [content/matter, content/new-york]`. The next city is one more folder and one more name.

**Whoever asks to be named on the picture is named there.** A source says it with `on picture`, beside its credit. The page shows those words small in a corner from the first picture on, with a way to the list of all sources.

**What lies in a wall may lie high over its ground.** The way down ends at one brick, 14.5 m above the ball in a front of SoHo. The check refused that place, because whatever lies on the ground has to lie within a metre of it. A thing that says which way it faces is in a wall. So it may lie higher now, and still not lower.

## Why

- The owner wants to zoom from the whole Earth into New York (R48), and sees that only once the city is on a page that opens on any machine. Until now the data stood on the machines of the agents alone.
- The owner was asked whether the packed map may be free for anyone to take, and answered with the words above. Of the two ways, this one lets the work go on. It can be undone for the page, by taking one name out of the release.
- Every other source of the city lets anybody publish it, for a credit. The finer satellite pictures of the local journey do not, and are not on the page.

## What it gives up

- **What somebody has taken stays taken.** The file remains in the history of the repository too.
- `ground.json` is 50 MB, and 13 MB of history. Every new version adds as much again. All of New York is about seven times as large, so it comes in a pack from another home ([D-0157](0157-a-whole-city-comes-in-a-pack.md)).
- The words in the corner stand there at every width, even where no map of theirs is in the picture. The engine does not tell the page where a picture comes from.
- The place of the brick is worked out from the wall. A new map can move that wall, and then the brick needs a new place.

## What it changes

- [design.md](../design.md), "Things, happenings and templates". [open-questions.md](../open-questions.md), N4. [sources.md](../sources.md), [vision.md](../vision.md), [status.md](../status.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md).
- `contract/evidence.ts`, `contract/fit/pieces.ts`, `content/cosmos`, `content/matter`, `content/new-york` and `apps/omnia`.

## How it is tested

- `tests/content/new-york.test.ts` holds the brick against its wall: within 1 cm, in brick, and facing as the wall does.
- `tests/contract/pieces.test.ts` lets a thing that faces sideways lie over its ground, and nothing else.
- `tests/omnia/site.chip.test.ts` reads the names on the picture, and goes from there to the list.
- `tests/cook/offered.test.ts` cooks the whole world, New York with it.
