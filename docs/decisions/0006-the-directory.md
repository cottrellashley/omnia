# D-0006: A directory finds every page, and a page is one file at first

- Date: 28 December 2026
- Status: accepted. [D-0022](0022-notches-and-addresses.md) replaces how a page of the directory is named and found, and [D-0060](0060-small-pages-of-the-directory.md) which tiles one speaks of. [D-0032](0032-the-directory-cover-and-the-record.md) says from where requests are counted, and that a link takes three in a row, and not two
- Decided by: the designer
- Raised by: review, blocking fix 4 (Opus xhigh A3, Opus max A4), and the simplification of packs (Opus max D2, Fable max D5)

## Decision

**The directory is the sixth part of the engine.**

- Each release has a small root. It is fetched first and always held.
- Under the root lie directory pages. One covers a tile and the three levels below it. For each layer it lists the dates where pages are cut, with the name and the size of each page.
- The mark that a parent holds of a child carries the address of the child's first page.
- From any link, at most two requests follow one another: a directory page, and then content. The first page of a thing just chosen needs one.
- The brain finds the tile by arithmetic, and the date by a short search in a sorted list.

Three more indexes are pages under the same root, made by the cook: the index of time (happenings by date and rank), the list of names (to find a thing by name), and the map of where the zoom has something to show.

The directory and the indexes held in the page have a limit of their own in `docs/limits.md`: 48 MiB, a proposal.

**A page is one file in milestone 1.** Its name is the hash of what it holds, so the name is also its address. Packs, byte ranges and repacking are decided after the hosting test, which must be done before milestone 2. The loader hides the difference behind one interface. The fault "a wrong or cut-short answer" keeps its test either way.

## Why

The design said three things that cannot all hold: "a page is named by what it holds", "finding is arithmetic on the names of tiles", and "pages are cut where things change, and not by the calendar". A name made from content cannot be worked out from a place. A cut made wherever things changed cannot be worked out from a date. Something has to map a thing, a layer, a level, a tile and a date to a page.

It is not small. One reviewer's estimate for a square of 30 km cut fully to the finest level is 3.3 million tiles and about 1.6 GB of directory, so the directory must itself come in pages.

## What it gives up

"Nothing is searched" becomes "one short search in a sorted list". A change to any page changes the directory pages above it, so promise 14 is reworded to count them.

## What it changes

`docs/design.md`: "The parts of the engine", the bullet on loading early in "Crossings", promise 14. `docs/limits.md`: the limit for indexes. `contract/` in change 3 (the header of a page, the directory). `cook/` in change 8.

## How it is tested

Gate 14 (which pages one edit renames) and gate 23 (any page is at most two requests from the root). The cook's proof of cover reads the directory, and never the files, to show that every piece of date and scale has a page.
