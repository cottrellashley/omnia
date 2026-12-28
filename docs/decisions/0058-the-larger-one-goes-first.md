# D-0058: Of two pull requests that clash, the larger goes first

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that keeps `main` right
- Raised by: pull request 95, which changes 7,300 lines. Smaller ones went in while its checks ran, so it had to be joined with `main` again and again on 28 December

## Decision

Where two open pull requests clash, the one that changes more lines goes into `main` first. If both change as many, the older one does.

Its turn lasts while its checks run, however long they stand in line, and for 10 minutes after that. It has no turn once one of its checks has failed, or while it is a draft. One that clashes with no larger one waits for nobody.

`npm run merge -- <number>` holds to this. It also puts the pull request and `main` together and reads the types of the whole, because two that are sound by themselves need not fit each other. Then it merges the very commit that it has looked at. It lies in a folder of its own, `tools/merge`, and uses nothing else of ours.

## Why

Every push starts the checks again, and they take about five minutes. A pull request that keeps being overtaken never gets through them. A large one touches the most files, so it is overtaken most often, and it takes the longest to join. A small one is joined in a minute.

The 10 minutes are proposed. They are the time to hear that the checks are green, and to merge. A turn first lasted 20 minutes from the newest commit. With eight runs in line on GitHub, the checks alone took longer than that.

## What it gives up

- A small mend that touches the same lines as a large pull request waits until that one is in. A mend of `main` itself, where a check there has failed, may go in at once by hand.
- Nothing forces anybody to use the command. The button on GitHub still works.
- The whole run of tests is not repeated on the join. Only the types are read. What else goes wrong between two pull requests shows on `main`, where every check runs again.

## What it changes

`CONTRIBUTING.md`: the commands, and "Merging". `docs/plan.md`: a row in "The repository".

## How it is tested

`tests/merge/order.test.ts` holds the order against made-up pull requests: of two, never do both wait for each other. `tests/merge/joined.test.ts` holds the joining against a repository that is made for the test. What GitHub itself answers is not tested.
