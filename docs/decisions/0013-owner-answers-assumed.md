# D-0013: The owner's choices that are assumed until the owner confirms them

- Date: 28 December 2026
- Status: assumed until the owner confirms. [D-0052](0052-the-build-waits-for-nobody.md) lets the build go on with these answers without asking first
- Decided by: the designer, on the recommendation shown to the owner on 27 December 2026
- Raised by: the 32 questions that the three reviews asked of the owner, merged into 22

## Decision

The reviews asked the owner 22 questions. The owner was shown the nine that shape the blocking fixes, each with a recommended answer, and then asked for the whole plan to be set up in this repository without changing any of them. The design therefore takes each recommended answer as **assumed**.

`docs/open-questions.md` lists them all in two groups: six things that are needed from the owner and cannot be assumed, and twenty-four answers taken as assumed. The last four of those are recommendations of the first design that the owner has not yet confirmed. Each assumed answer is shown with where it lands in the design, and what would have to change if the owner answers differently.

An assumed answer is not the owner's word. Each one is written so that a different answer changes a named section and a named change, and nothing else.

## Why

Several blocking fixes cannot be written without an answer: whether typical ground may be shown, whether a designed look for speed is enough, what a place follows through deep time, what a click does, and what an old link opens. Waiting would have left the plan unwritten. Guessing in silence would have hidden the guess.

## What it gives up

If the owner answers a question differently, the sections named beside it in `docs/open-questions.md` are rewritten by a new decision note.

## What it changes

`docs/open-questions.md` (new). The sections of `docs/design.md` named there carry the word "assumed".

## How it is tested

An agent that starts work reads `docs/open-questions.md` first. Before building anything that rests on an assumed answer marked "ask before building", it asks the owner.
