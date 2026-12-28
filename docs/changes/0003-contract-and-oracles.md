# Change 0003: The contract at version 0, the oracles, and two tiny worlds

- Milestone: 0
- Needs: change 2
- Needs the owner: no
- Gates it moves: 2 and 6, as oracles to test against

## Why

The contract is the few shared words that every part uses. The oracles are slow, plain answers that the fast code is later tested against. The two tiny worlds are what everything is tested on. All three come before any part of the engine.

## Build

**In `contract/`**, version 0. Each record has a type, a check that answers in plain words with the line, and a folder of bad examples.

- The release: its id, its present instant, the two ends of its ruler, its clocks, its first view.
- The view, with its nine fields, and the window. The three frames, and what each centre says of its frame.
- A thing, a happening and a part. For parts, the full form of the kinds that part 1a uses: a map on a globe, a body and lines. The other seven kinds are named, and refuse to be used yet with a plain message.
- An effect, descent, and a journey.
- The header of a page, and an entry of the directory.
- Evidence: a source, the rights, how sure, and the name of the account.
- Recipes are written in YAML. The check reports the line of a fault.

**In `tests/oracles/`**, four slow and obviously right functions.

| Oracle | Answers | How |
|---|---|---|
| What exists | Which things and happenings are there at a date | A search through everything |
| The pin | Where the chosen thing is, and what the eye sees of it, in each frame | Arithmetic in whole numbers of any size, or exact fractions |
| Cover | Which pieces of date and scale have something prepared | A grid cut at every start and end |
| Tiles | Which tiles a view needs | A test of every tile |

**In `tests/worlds/`**, the first records of two tiny worlds, as recipes. The plan describes both. The second differs in structure: two suns, another radius and length of day, another epoch, other ends of the ruler. Every id starts with `block:`. All data is made up and marked so.

## Tests

- Every bad example gets the message written beside it, with the right line.
- Each oracle agrees with cases worked by hand, written out in the test.
- The pin's conversion between the stars and the ground is checked at a date where the answer is known by construction.
- A view goes to a link and back unchanged, for 10,000 random views.

## Done when

- Both tiny worlds pass `check`.
- The four oracles pass their hand-worked cases.
- The one command is green.

## Do not

- Do not freeze the contract. It is version 0, and changes by a short note until milestone 1 ends.
- Do not write the cook or the brain. The oracles are their answers, and must stay slow and plain.

## Read first

[design.md](../design.md): "The view", "Things, happenings and templates", "The parts of the engine". Decision notes [D-0002](../decisions/0002-the-view.md), [D-0005](../decisions/0005-authors-layer.md) and [D-0006](../decisions/0006-the-directory.md).
