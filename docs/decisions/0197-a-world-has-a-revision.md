# D-0197: A world has a revision, and its directory is asked for with it

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that watches how the scales join
- Raised by: the public page, which showed the Earth without its ice in a browser that had been there before

## Decision

**The build gives each world a revision:** a hash of all its pages. It is another one as soon as any of them holds something else.

**The page asks for each page of the directory with that revision behind its name,** as in `pages/2dceee…?revision=0f1e…`. A host finds the same file with it as without it. For a browser it is another address, so what it has kept of an older world does not answer.

**A page of content is asked for by its name alone,** as before. Its name follows from what it holds, so whatever a browser has of it is right.

**The build writes the revision into the page,** beside the name of the world. The page itself is never kept by a browser. So whoever opens it has the newest revision, and nothing more has to be fetched to learn it.

An address without a revision goes on working. The tools and the tests have a fresh browser each time, and need none.

**A page that stands open gives way to the new one.** It asks the site for its page of now when somebody comes back to the tab, and when a picture has stood coarse for 4 seconds. Where the engine or a world is another one by then, it opens that page in its own place, at the same link. It does not while the view moves, while time runs, or while somebody writes something. It opens each new page only once, so a host that is behind cannot keep it going for ever.

## Why

The name of a page of the directory is the hash of its address, which begins with the name of the release ([D-0022](0022-notches-and-addresses.md)). The release of our own block is always called `cosmos`. So the root and all other pages of its directory kept their names, while each new build put something else into them. The host lets a browser keep them for a year, and the loader takes whatever the browser has ([D-0069](0069-how-pages-are-fetched-and-taken-in.md)).

On 28 December 2026 the public page was opened on a Mac that had been there before. The browser gave a root of 28,566 bytes where the host had 29,913, and the page of the universe with 2,196 where the host had 2,042. Pages that it had never asked for came from the new world. So a visitor saw a mixture of the two, and a reload changed nothing.

The site is published many times a day, and the host has only the pages of the newest world. In a tab that was opened before, the picture stayed coarse wherever somebody went with it, until they loaded the page again.

The local journey had met the same fault, and gives each of its releases a folder with a name of its own ([D-0107](0107-from-survey-to-material.md)). There every page is fetched anew. Here only the directory is, which is a small part of a visit.

- **To ask the host each time whether a page has changed** needs no revision. But every page of the directory would then wait for one more answer from the host, on each visit, even where nothing has changed.
- **A new name for each release** would do as well. But a link names the release, and an old link has to go on working.

## What it gives up

- After any change to a world, the whole directory is fetched anew by whoever comes back, and not only the pages that have changed.
- Whoever has the page open while a new world is put in place still has the old revision, until they come back to the tab or a picture stays coarse. What the link does not hold is then lost, such as a list that was unfolded.
- The build reads all the pages of a world once more, which takes about a second for `cosmos`.

## What it changes

`tools/build`: `worlds.ts` works the revision out, and `site.ts` writes it into the page. `apps/omnia`: `world.ts` and `page.ts` give it to the engine in the address of the release, and `newer.ts` asks for the page of now. `engine/run/open.ts` and `engine/load/fetcher`. [design.md](../design.md), "The directory", and [glossary.md](../glossary.md).

## How it is tested

- `tests/load/fetcher.test.ts` visits two worlds with the same names, one after the other, in a browser that keeps every answer. The second visit gets the new directory, and does not fetch the page of content again.
- `tests/cook/offered.test.ts` cooks a world twice as it is, and once with a change that only the root holds. The first two have one revision, and the third has another under the same names.
- `tests/run/open.test.ts` and `tests/omnia/world.test.ts` hold the way of the revision from the page to the addresses.
- `tests/omnia/newer.test.ts` holds when an open page asks for the one of now, and when it gives way to that. `tests/omnia/site.chip.test.ts` takes the pages of a world from the host while its page stands open, and goes somewhere in it.
