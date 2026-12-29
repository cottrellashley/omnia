# D-0157: A whole city comes in a pack

- Date: 28 December 2026
- Status: accepted. The place where the packs lie is assumed until the owner confirms it (N5)
- Decided by: the agent that mends the cook, with the agent that leads the lower half
- Raised by: the owner's wish to zoom into all of New York (R48). The recipe of its five boroughs is hundreds of megabytes, and the cook works on it for minutes with much memory. Neither fits into this repository, or into the build of the page

## Decision

**A pack is a piece of ground that was cooked beforehand.** It holds three things: the finished pages of all that stands on that ground, a list that tells the directory what each page is, and a light recipe of the ground. The light recipe has the heights, the shapes that the map shows from above, the highest building, and how many buildings there are of each style ([D-0226](0226-what-a-colour-tells.md)). It may bring things along, such as a brick that lies in one of the walls, and the sources that have to be named.

**A world takes the light recipe in the place of its own, and is cooked as any other.** Where both tell of the same thing, it keeps what only the world says of it. Its map, its heights, its outside and its directory are made in the same way as ever, and the proof goes over all of it. No other part of the cook knows that there are packs, and neither does the engine.

**The key of a pack says which cook it fits.** Pages are of use only to a cook that would make the same ones. So the cook makes the pages of a sample, a small made-up corner of a town with one of nearly everything in it, and lays it where the real ground lies. The hash of what comes of it is the key. A build asks for the pack by that key, and one that does not fit is never fetched.

**A file that ends in `.pack` points to the packs of a ground.** It lies beside the recipes of that ground. It gives the address of the folder with the packs, the terms on which anybody may use them, and the sample.

**The pack of a city is one compressed file,** `<key>.tar.gz`. That of New York takes 472 MB so, and 538 MB without. Some browsers unpack such a file by themselves when somebody fetches it. So a build looks for `<key>.tar` as well.

**The key of the pack that was made last stands in that file too,** as `the one made last`. A test works out which key a build would ask for. It fails where that is another one, so a change that takes a city off the page is seen before it goes in.

**No page ever goes dark for want of a pack.** The world keeps the ground that its own recipes tell of. The build shows that ground, and says so in a line that begins with `NO PACK.`, where

- no pack has the key, or the host does not answer,
- the pack came only in part, or a page in it is damaged,
- or anything at all goes wrong while the world is cooked with it.

**The packs of New York are files of a release on GitHub,** beside the code and not in it. In each lies a page with the terms and all credits. The terms are those of the map, the Open Database License 1.0 ([D-0210](0210-a-map-that-is-free-to-take.md)). No code and no artwork of ours is in a pack.

## Why

- The host builds the page at every merge. It gets the files of the repository, and has 45 minutes. To unpack a finished city takes seconds.
- A number for the form of a page would do in place of the key, for as long as nobody forgets to raise it. The sample cannot be forgotten.
- On both tiny worlds a pack gives byte for byte the pages that the whole recipe gives.
- All five boroughs, as they stand today and without their trees and cars, were tried on the machine that runs the agents, with four hands. To make their pack takes 9 minutes and 8 GB of memory. It holds 9,762 pages in 72 MB. To cook our whole universe with it, as the host does, takes 53 seconds and 2.3 GB.
- With everything from 1624 to today, down to the people and the carts, the pack of all five boroughs holds 43,089 pages in 463 MB. To make it takes 13 minutes, where the shapes of the houses are kept from an earlier cook, and up to 13 GB of memory. The recipe alone takes 3.9 GB of that. So the cook lets go of it once all of the city is laid out, and before it writes any page.

## What it gives up

- **A change to how a town is cooked takes the wide city off the page** until somebody cooks a new pack. The page then shows the 13 km that lie in the repository. So such a change waits, and several of them go in together with one new pack.
- The sample has to grow with the kit. A sort of roof that is not in it does not change the key. The page would then show the roofs as they were when the pack was made, until the next pack comes.
- A build needs the network for the wide city, and never for anything else.
- What stands in a pack cannot be changed one house at a time. Whoever wants to do that needs the whole recipe, which lies with whoever made the pack. Their machine keeps what its last cook worked out, and raises only the houses near a change.

## What it changes

- [design.md](../design.md), "The directory". The [glossary](../glossary.md), [open-questions.md](../open-questions.md), N5, [CONTRIBUTING.md](../../CONTRIBUTING.md) and the page of [content/new-york](../../content/new-york/README.md).
- `cook/pack` and `tools/build/packs.ts` are new. `cook/lives` lists the pages of a ground apart from the directory that is written out of the lists. `cook/command` and `cook/release.ts` take packs in.

## How it is tested

- `tests/cook/packs-memory.test.ts`: nothing holds the recipes of a world any more while the pages of its ground are written.
- `tests/cook/packs.test.ts`: both tiny worlds give the same pages out of a pack as out of their whole recipes, and the proof finds a page that is missing from a pack. A small world takes a pack in as a build does. It keeps its own ground where the pack is not there, came in part or was changed. Its credits come along. The key changes with the place and the size of the body, and not with a title.
- `tests/cook/lives.test.ts`: a town whose pages were made at three times is found again in every tile and on every date.
- `tests/content/packs.test.ts`: the file that points to the packs of New York is sound, and the pack that was made last still fits.
