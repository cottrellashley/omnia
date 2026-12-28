# Where the build stands

Last updated: 28 December 2026.

**The engine is not built.** The plan, the one command and exact time are in place, and the next piece of work is [change 0003](changes/0003-contract-and-oracles.md).

## Now

| | |
|---|---|
| Milestone | 0, the instruments |
| Next change | [0003: The contract at version 0, the oracles, and two tiny worlds](changes/0003-contract-and-oracles.md) |
| The one command | Built. It checks the style, the types, the folder lines, the two scans, the limits, the gates and the links, and runs every test |
| Measured numbers | None. Every limit in [limits.md](limits.md) is a proposal |
| The contract | Exact time is written, in `contract/time`. Change 0003 writes the rest. The contract stays at version 0 until milestone 1 ends |

## Waiting on the owner

Nothing stops changes 0003 and 0004. These are needed before the changes named.

| Needed | Before | In plain words |
|---|---|---|
| The exact Windows laptop that is to be the measure | Change 0006 can end | Tell the agent its maker and model, its processor and how its memory is fitted. It needs an Intel or AMD processor and no separate graphics chip |
| The measuring page switched on at a link | Change 0005 can end | The agent will say exactly which setting to switch on in the repository on GitHub, once |
| A run of the measuring page on both laptops | Change 0006 can end, and again at the end of part 1a | Open the link on each laptop, wait until it finishes, and give the agent the file it makes |
| The owner's eye on the stills and the two films | Change 0006 can end | Look, and say whether the look is right |

[open-questions.md](open-questions.md) holds everything else that is the owner's to decide, with the answer that the design has taken as assumed for each.

## Planned, with no change written yet

| Work | Waits on | Must be done before |
|---|---|---|
| The hosting test | The owner naming two or three candidate hosts | Milestone 2 |
| Parts 1b and 1c | The end of the part before each. The agent that ends a part writes the changes of the next | That part starts |

## The gates

[gates.md](gates.md) lists all twenty-three, and when each must first pass.

- **Gate 6, exact time.** The part that change 0002 owes passes. The search through everything that starts and ends waits for part 1a.
- **Gate 14, the scans.** Both run at every change. The scan for ids reads the contract. The scan for numbers of our world has nothing to read until the engine has code. The rest of the gate is not due yet.
- No other gate has been run.

## Log

One line for each change, newest first. The agent that does a change adds its line.

| Date | Change | What happened |
|---|---|---|
| 28 December 2026 | [0002](changes/0002-exact-time.md) | Exact time, in `contract/time`: dates and spans, finer clocks, loose dates with their doubt, the Gregorian calendar, the pace, and small numbers for the chip. 10,000 random dates over 13.8 billion years go to the calendar and back unchanged. Decision note [D-0015](decisions/0015-exact-time-in-words-and-numbers.md) says how dates are written and rounded, and question 25 is new |
| 28 December 2026 | [0001](changes/0001-repository-and-checks.md) | The one command, with nine checks behind it. Fourteen planted faults each turn it red. The limits, the gates and the table of folders are now files that code reads. Decision note [D-0014](decisions/0014-the-one-command.md) names the tools |
| 28 December 2026 | The plan | The requirements, the design, the build plan, the gates, the limits, thirteen decision notes and the first thirteen changes were put in place. The ten blocking fixes of the three reviews of 27 December 2026 are applied. Nothing is built or measured |
