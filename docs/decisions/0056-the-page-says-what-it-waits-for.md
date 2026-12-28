# D-0056: The page says what it waits for, and a bad line stops nothing for good

- Date: 28 December 2026
- Status: accepted. It adds a notice to [D-0053](0053-one-door.md), and closes two gaps that [D-0054](0054-the-engine-is-joined.md) left open. The words of the page, and the three times after which it says them, are proposals: the owner can change each with a word
- Decided by: the agent that searches for faults, for changes 0010 and 0011
- Raised by: the owner, who opened both public links and saw nothing, with no word on the page that said why. A search for faults in the joined engine then found that a click over a bad line could hold up all that came after it, and that an engine whose own script could not be loaded never came back

## Decision

**The page always says why there is no picture.**

| What is wrong | What the page says, and when |
|---|---|
| The browser has JavaScript switched off | That Omnia needs it. At once |
| The script of the page never starts, as in an old browser | That the page has not started, and what it needs. After 10 s |
| There is no chip to draw with | What to do about it, and the reason of the browser, as before ([D-0051](0051-when-the-chip-breaks-down.md)). At once |
| The first picture does not come | What it still waits for: the chip, the first page of the world, or what the picture shows. After 4 s |
| Nothing comes over the line | That parts of the picture may be missing, that what is here can still be moved about in, and the reason. After 1 s |
| The engine itself broke | The words of the engine, as before. At once |

**A notice tells of the line.** It is `{ line: 'dead', why }` once a page was asked for and nothing has come over the line for a second. It is `{ line: 'sound' }` as soon as the line brings anything, or once nothing is missing any more. It is told only when it changes, and whoever listens later hears the last one.

**A view never stands on a thing whose own page is not here.** So a choice waits for that page, as D-0054 says, and all that is done after it is done at once. The page of what the thing lies in would be enough to choose it. But no other date can be found from there.

**A worker that cannot be loaded is started again,** at first after 0.05 s and then with pauses that grow to 2 s. Meanwhile the page hears that the line is dead.

## Why

- **One click stopped everything.** The line was cut, and somebody clicked on the town. The page of the planet was here, so the click was done. Then they typed a date before the town was founded. That could not be found, so it waited, and so did all that came after it: the wheel, a pause, the present, another choice and a link. After a minute 7,201 actions waited, and when the line came back all of them were done in one picture.
- **A link could take the picture away** and put none in its place, for the same reason. It lasted for four pictures on a sound line, and for as long as the line was cut on a dead one.
- **The browser fetches the script of a worker anew each time.** After a breakdown of the chip on a dead line there was no engine to come back with, and the page said both that the picture would come back by itself and that it would not.

## What it gives up

- Where only the page of what a thing lies in is here, a click on the thing takes one round trip of the line longer.
- The page does not yet say that a click was heard while its thing is on the way. It says so only of a dead line.
- The three workers that fetch are not started again where they cannot be loaded. The page then says that something broke.
- After a breakdown of the chip on a dead line the picture comes back only once the line does. The scripts would have to be kept by the browser for more than that.

## What it changes

`docs/design.md`: "What the universe tells". [D-0053](0053-one-door.md), [D-0054](0054-the-engine-is-joined.md) and [D-0069](0069-how-pages-are-fetched-and-taken-in.md), where they say what a page is told of the line. The page of change 0011. In the code: `engine/act`, `engine/load/loader.ts`, `engine/run` and `apps/omnia`.

## How it is tested

- `tests/run/faults.test.ts`: over a dead line a choice waits, and all else is done at once, in both tiny worlds.
- `tests/load/loader.test.ts`: when a line counts as dead and when as sound.
- `tests/act/engine.test.ts`: a worker that cannot be loaded is started again until it can be, and a listener that comes late hears of the line.
- `tests/omnia`: every sentence of the table, in the pinned Chrome.
- It belongs to gates 7, 11 and 19.
