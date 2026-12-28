# D-0001: The repository is the one source of truth

- Date: 28 December 2026
- Status: accepted
- Decided by: the designer
- Raised by: review, blocking fix 7 (Fable max A5, Opus xhigh A6)

## Decision

Everything a builder needs is in this repository. Where two texts disagree, the higher one in this list wins, and the lower one is corrected in the same change.

1. The owner's words. `docs/requirements.md` records them. A new word from the owner outranks everything, and is added there first.
2. `docs/design.md`, the design.
3. `docs/plan.md`, `docs/gates.md` and `docs/limits.md`: the order of work, the pass marks and the limits.
4. `docs/decisions/`: a note changes the texts above, and the same change rewrites them.
5. `docs/changes/`: the next pieces of work.
6. Everything in `docs/review/` and every source named in `docs/sources.md`. These are advice. They never override the design.

The second design of 27 December 2026 (`Engine.md` and `Tests.md`) is a source. The pass marks and budgets adopted from it are copied into `docs/gates.md` and `docs/limits.md`, and each is marked as proposed.

## Why

The plan used to send builders to files on the owner's computer for "the engineering detail" and "the pass numbers". Those files cannot be read from the repository, and they disagree with the design in seven places that one review listed. An agent told to follow both would build something else.

## What it gives up

The second design's wider detail is not carried over wholesale. A builder who wants it must ask the owner for the file, and may adopt a part of it only by a decision note.

## What it changes

`docs/plan.md` (the sentences that pointed at `Tests.md`), `docs/gates.md` and `docs/limits.md` (new), `docs/sources.md`.

## How it is tested

Change 1 adds a check that every link inside `docs/` points to a file in the repository or to a public web address, and that no text under `docs/` except `docs/sources.md` and `docs/review/` sends a builder to a file outside it.
