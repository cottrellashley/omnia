# D-0154: The lists of the tiles of a map are cut by date

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It takes back what [D-0153](0153-a-page-of-the-directory-has-a-limit.md) gave up
- Decided by: the agent that mends the cook, with the threads that write the contract and the engine
- Raised by: the owner's wish that the whole Earth changes over time, from drifting continents to spreading towns. A map that changes all over a globe on more than some 56 dates was refused

## Decision

**Where the pages of the directory for the tiles of a map would be too large, there is one for each piece of the dates.** The address of such a page names the piece. A map whose pages all have room for all of its dates has no pieces, and nothing about it changes.

**The outside of the map says when each piece begins.** `starts` holds the dates on which the shortest pieces begin. A tile close by changes on fewer dates than the whole globe does. So `together` says, for each level, how many of the shortest pieces one page takes together: 1, 2, 4 or more. `pieceAt` in `contract/tiles-by-date.ts` finds the piece for a date. The first piece begins with the map and also speaks for all dates before it. The last one goes on for good.

**A page for a piece tells everything that serves on any date of it.** So it begins with what has lasted for some time already. Where the last thing it tells grows into the next one, it tells that as well. So whoever has the page for a date can draw that date, and needs no other page of the same tiles.

**A page tells no level in time after the first at which one key of the layer serves the whole piece.** So the size of a page does not depend on how many dates the map has in all.

**The engine asks for the page of the date that it draws.** The order of loading looks at the pictures that lie ahead, and each of them asks for the pages of its own date. So the next piece is asked for before the date gets there. The next key after a piece is not known until its page is here. While the engine chooses a level in time, it takes that key to be as heavy as the one before.

## Why

- **It fits the history of a whole Earth.** The research into the data of the Earth expects about 500 dates for all the layers that cover the whole globe, very unevenly spread, and some thousands at most. Counted on a made-up layer that changes in every tile: 40 dates need no pieces, 500 dates lie in 10 pieces, and 2,000 in 38. The largest page takes 26 to 31 KiB packed, however many dates there are.
- **It goes by dates and not by a fixed length.** The dates of the Earth lie millions of years apart at first and a year apart at the end. Pieces of one length would be nearly empty there and far too full here.
- **The pieces of one level lie whole in those of another.** So whoever moves the date within one of the shortest pieces needs no new page at any level. The engine keeps what it has worked out for as long as that.
- **No layer is given bands of its own.** Two layers of one map could be cut on dates of their own. Then a picture would need a page for each layer, and there are 64 pages of tiles in a picture at most ([D-0162](0162-the-circles-and-the-pages-of-a-picture.md)). A layer that changes far more often than the others can have a map of its own instead.
- How a page is cut goes by its size before it is packed, with every link counted as if it had the longest number of bytes. So two machines cut in the same places, and gate 22 holds.

## What it gives up

- A tile that never changes is told again in each piece, if it lies beside one that changes often. The remedy is again a map of its own.
- Whoever jumps to a date in another piece needs one more answer before the ground is sharp. Any page is still two requests away.
- Whoever runs so fast that a whole piece passes within a few pictures sees the coarse look of the globe there, because no line could bring the pages. That look has to hold for as many dates as the map has, and today it does not. [D-0153](0153-a-page-of-the-directory-has-a-limit.md) names the limit that it meets.
- A key that is added early in a long history can move the starts of the pieces after it. Those pages then say something else.
- A page is still refused where one date alone fills it. That takes some hundred sheets, which are layers or what one plate carries in them. The message says how many plates carry each layer.

## What it changes

`contract/`: `tiles-by-date.ts` is new, and `outside.ts`, `pages.ts` and `directory.ts` name it. `cook/`: `map/by-date.ts` is new, with changes in `directory/`, `cover/`, `outside/outside.ts`, `prove.ts` and `release.ts`. `engine/`: `brain/entries.ts`, `brain/ahead.ts`, `brain/pace.ts` and `run/held.ts`. In `docs/`: `design.md`, "The directory"; `limits.md`, "The line"; `plan.md`, "Still to settle within milestones 0 and 1". No page of the tiny worlds changes.

## How it is tested

- `tests/contract/tiles-by-date.test.ts`: every date lies in just one piece at each level.
- `tests/cook/entries.test.ts`: pages cut to three sizes say at every tile, date and level in time what the uncut ones say, and none is too large.
- `tests/cook/dates.test.ts`: a globe with sixteen islands that all move on 100 dates is cooked and proved. It shows at 400 places and dates what its recipe has there. A page of one piece that is missing is found, and so are pieces that are out of order. One date more gives, on top of an earlier cook, what a clean cook gives.
- `tests/cook/requests.test.ts`: every page of that globe is two requests away (gate 23).
- `tests/brain/pieces.test.ts`: both tiny worlds, with a piece for every key, give the same pictures as with uncut pages. Whoever runs over the start of a piece has asked for its pages before.
- `tests/brain/line.test.ts`: a layer is read at the same level in time from a piece as from all the dates.
