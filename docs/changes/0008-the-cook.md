# Change 0008: The cook, the directory and the proof of cover

- Milestone: 1, part 1a
- Needs: change 3
- Needs the owner: no
- Gates it moves: 3 (cover), 22, 23

## Why

Everything the engine draws is prepared beforehand. The cook is where recipes become pages, and where "always" is proved before anyone visits.

## Build

In `cook/`, which uses only `contract`, `kit` and `limits`.

- Read the recipes of a world and check them. Where anything is wrong, stop, and print each fault with a plain message and its line.
- **A map on a globe**: cut into tiles and levels in space, and into keys in time, for both tiny worlds. In each layer, every plate that carries outlines has tiles of its own, and so have the outlines that no plate carries. They are cut as the globe lies when that plate has turned by 0 (D-0049).
- **The outside that a parent holds** of each child, at every date: its mark, track, size, light and a coarse look, made by reducing the child.
- **Pages.** Each is one file, with a header from the contract. A page of content is named by the hash of what it holds, and a page of the directory by the hash of its address.
- **The directory**: the root of a release, a page for each thing, the pages for tiles, and the three indexes: of time, of names, and of where the zoom has something to show.
- **The record of what depended on what**, for every page.
- **The proof of cover.** It cuts date and scale at every start and end, and finds in every piece a true picture, a labelled diagram or a plain "nothing here". It reads the directory and not the files.
- The commands `check` and `cook`. A partial cook builds only what changed.

## Tests

- A planted hole, one tick long and one step of zoom wide, is found and named.
- The same inputs give the same page names twice, and on two machines in the workflow.
- Cook, change one recipe, cook again: the result equals a clean cook, and only the pages that the record of dependencies names have new names.
- From the root and the page of the chosen thing, every page is reached in at most two requests one after another, and the root does not grow with the count of tiles.
- The first page of each thing that can be chosen is 128 KiB or less.
- Both tiny worlds cook with no difference in the code.
- At 1,000 random places and dates in each tiny world, the pages of a map show there what the oracle `layers.ts` says. Some of the places lie near an outline, and some of the dates between two keys of a layer that grows.

## Done when

- Both tiny worlds cook, and the proof of cover passes for both.
- Gates 22 and 23 pass, and gate 3 passes for cover.
- The one command is green.

## Do not

- Do not let the cook use the engine. What needs a picture belongs to `tools/prove`, in change 13.
- Do not build packs or reading by byte range.
- Do not build the other kinds, templates or effects yet.

## Read first

[design.md](../design.md): "The parts of the engine", "Crossings", "Into matter, and why the zoom never ends" for "always". Decision notes [D-0006](../decisions/0006-the-directory.md), [D-0022](../decisions/0022-notches-and-addresses.md), [D-0016](../decisions/0016-how-a-recipe-is-written.md) and [D-0049](../decisions/0049-what-lies-on-a-plate-goes-with-it.md). What this change settled stands in [D-0023](../decisions/0023-pages-and-grids-of-distances.md) and [D-0032](../decisions/0032-the-directory-cover-and-the-record.md).
