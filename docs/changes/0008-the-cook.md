# Change 0008: The cook, the directory and the proof of cover

- Milestone: 1, part 1a
- Needs: change 3
- Needs the owner: no. It is the first to build on one assumed answer: a view may say "not made yet" ([open-questions.md](../open-questions.md), question 31)
- Gates it moves: 3 (cover), 22, 23

## Why

Everything the engine draws is prepared beforehand. The cook is where recipes become pages, and where "always" is proved before anyone visits.

## Build

In `cook/`, which uses only `contract`, `kit` and `limits`.

- Read the recipes of a world and check them. Where anything is wrong, stop, and print each fault with a plain message and its line.
- **A map on a globe**: cut into tiles and levels in space, and into keys in time, for both tiny worlds. In each layer, every plate that carries outlines has tiles of its own, and so have the outlines that no plate carries. They are cut as the globe lies when that plate has turned by 0 (D-0049).
- **Levels in time.** Each layer is also cut with half of its keys, with half of those, and so on, for a pace at which they would pass too fast. `halved` in an entry of the directory counts how often. Change 0009 picks the level for a pace.
- **What a tile weighs.** The cook adds up the bytes of each tile, all layers together, and refuses a map with a tile over the limit ([limits.md](../limits.md), "The line").
- **The outlines of a map that moves, whole,** in pages of their own, cut by dates (D-0150): by layer, plate and key. Change 0012 finds the plate under the eye from them (D-0047), because no tile can say it. The header of a page has no word for such a page yet, so this change adds one to `holds`.
- **The outside that a parent holds** of each child, at every date: its mark, track, size, light and a coarse look, made by reducing the child. For each map it also gives a circle round the outlines of each layer and plate, by its middle and its radius, over all their dates. So the brain asks for no page of a plate that lies out of the picture.
- **Pages.** Each is one file, with a header from the contract. A page of content is named by the hash of what it holds, and a page of the directory by the hash of its address.
- **The directory**: the root of a release, a page for each thing, the pages for tiles, and the three indexes: of time, of names, and of where the zoom has something to show.
- **What a link is checked against** (D-0043). The root of the release holds the outside of the root of the tree, because nothing else holds that thing. A list of every layer that a view can ask for lies in the root as well, or in the index of names. This change settles which, and the root stays small.
- **The record of what depended on what**, for every page. It names the version of the cook too, so that a page made by older code is made again.
- **The proof of cover.** It cuts date and scale at every start and end, and finds in every piece a true picture, a labelled diagram, a plain "nothing here" or a plain "not made yet". It reads the directory and not the files. "Nothing here" is only for a place where the recipes say that nothing is. Where something is there and no part of it serves that width or that date, the answer is "not made yet". The cook counts those and lists them (D-0052).
- The commands `check` and `cook`. A partial cook builds only what changed.

## Tests

- A planted hole, one tick long and one step of zoom wide, is found and named. One in the middle of a rock is told as "not made yet", and never as "nothing here".
- The same inputs give the same page names twice, and on two machines in the workflow.
- Cook, change one recipe, cook again: the result equals a clean cook, and only the pages that the record of dependencies names have new names.
- Give the cook another version, and cook again: every page is made anew, and the result equals a clean cook.
- From the root and the page of the chosen thing, every page is reached in at most two requests one after another, and the root does not grow with the count of tiles.
- The first page of each thing that can be chosen is 128 KiB or less.
- A map with one tile over the limit is refused, and the message names the tile and its heaviest layer. So is one whose outlines are too heavy on one date.
- At each level in time, and at every date of a layer, the directory names one page for a tile, or says that the layer covers it or shows nothing in it. The last level has one key.
- At 1,000 random places and dates in each tiny world, the outlines in pages of their own give the plate that the oracle `plates.ts` names.
- No outline reaches out of the circle of its layer and plate, at a key or between two.
- With the root of the release alone, a link to the root of the tree fits its release. One that asks for a layer that no map has does not, once the list of layers is read.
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

[design.md](../design.md): "The parts of the engine", "Crossings", "Into matter, and why the zoom never ends" for "always". Decision notes [D-0006](../decisions/0006-the-directory.md), [D-0022](../decisions/0022-notches-and-addresses.md), [D-0016](../decisions/0016-how-a-recipe-is-written.md), [D-0043](../decisions/0043-an-opened-link-fits-its-release.md), [D-0049](../decisions/0049-what-lies-on-a-plate-goes-with-it.md), [D-0052](../decisions/0052-the-build-goes-on.md) and [D-0060](../decisions/0060-small-pages-of-the-directory.md). What this change settled stands in [D-0023](../decisions/0023-pages-and-grids-of-distances.md) and [D-0032](../decisions/0032-the-directory-cover-and-the-record.md).
