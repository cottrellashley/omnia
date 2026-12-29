# D-0014: The one command, its tools, and the files made from pages

- Date: 28 December 2026
- Status: accepted. [D-0045](0045-what-the-one-command-lets-through.md) takes the scan for numbers into the contract, all but `contract/time`, and says how a file of tests is named
- Decided by: the agent that built change 0001
- Raised by: change 0001, which leaves open the tools, the place of the files that code reads, and how far each scan goes

## Decision

**The tools.** TypeScript 7 checks the types, Vitest 5 runs the tests, Biome 2 checks the style of the code, and markdown-it reads the pages. Each is pinned to one exact version. Node runs the TypeScript files as they are, so nothing is built before a check can run. One `package.json` and one `tsconfig.json` serve the whole repository.

**Two folders more than D-0007 lists.**

| Folder | Holds | May use |
|---|---|---|
| `limits/` | The limits as numbers that code reads. Data and no code | Nothing |
| `tools/verify` | The one command and its checks | Nothing |

`limits/` may be used by the cook, the brain, the loader, the three pages under `apps/`, and `tools/prove`.

**Three files are made from pages,** by `npm run tables`. The page is the authority. The one command reads the page again and compares every value.

| Page | File |
|---|---|
| `docs/limits.md` | `limits/limits.json` |
| `docs/gates.md` | `tests/gates.json` |
| `docs/plan.md`, the table of folders and the six lines | `tools/verify/folders.json` |

Every number in a limit or in a pass mark has a name in code. A row or a number with no name fails the check, so that none is passed over.

**The folder check goes further than imports.** Every file lies in a folder of the table, and no code lies at the top of the repository. A folder of data holds no code. A recipe, a page of HTML or a shader that names a file by its path is held to the same lines as code. An import that is worked out while the program runs is refused, because no check can follow it.

**The scans.** Ids are looked for in `engine/`, `cook/`, `contract/` and `kit/`. Numbers of our own world are looked for in `engine/`, `cook/` and `kit/`, and not only in `engine/` as change 0001 asks, because `AGENTS.md` keeps them out of all of these. The contract is left out of that scan, because exact time defines a day as 86,400 seconds there and holds the calendar.

**A check that cannot run has failed.** The command never passes over one in silence.

**GitHub runs it in shares.** Each share is some of the checks, on a machine of its own, and all of them run at once. The last share holds whatever no other names, so a new check or a new file of tests cannot be left out. A test holds the shares against the list of checks, and against the file that tells GitHub what to run. On `main` one run goes to its end, and the next one takes the newest commit there. So many merges in a row do not hold up the checks of the pull requests, and the last of them is always checked.

**A pull request leaves shares to `main`** where it has nothing to do with them, by two rules in `tools/verify/left-to-main.ts`.

- The pages as a person gets them, and the cook on another sort of processor, run only where one of the files changes that the list there names. In 46 runs on pull requests, on the evening of 28 December 2026, neither found a fault that no other share found. On the other processor only those tests run that hold the names of pages, and those of the contract, because all of the cook's run on the first one as well.
- The shares of the cook, of the brain and of what is drawn run only where something changes that their tests rest on. That is read from the files themselves: what a test names, what that names, and so on. A test holds this against every import in them.

GitHub gives 20 machines at a time, and with fourteen agents at work a pull request waited for them longer than its checks took. The second rule, and the fewer tests on the other processor, would have saved 13 of every 100 minutes in the last 30 merges before 29 December.

## Why

- The limits need a folder that the brain, the cook and the rig may all read. The contract is one, but it is frozen at the end of milestone 1, and a limit changes whenever a laptop has measured it.
- A page that is read by code can only be trusted if nothing on it is skipped. A limit that is dropped, renamed or given in another unit turns the command red.
- TypeScript 7 offers its own reading of code to other programs ([announcement of 7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/)). The checks use it, so they see what the compiler sees, and need no second reader of code.

## What it gives up

- That part of TypeScript is new and called a preview, so a later version may change it. The version is pinned.
- The first words of each limit are also written in `tools/verify/limits.ts`. Whoever rewords a row changes both.
- The scan for numbers knows a list. It misses a number of our world that is not on it, or that is put together from parts with names. It also refuses a plain 365 or 366, whatever that stands for.
- Biome would also lay out the pages again, and is kept away from them. No tool checks the layout of a page.
- A fault that only such a share can find, made by a change that touches none of its files, comes into `main` before anybody sees it. It shows there in the next run.

## What it changes

`docs/plan.md`: "The repository". `docs/limits.md` and `docs/gates.md`: where their files are. `docs/glossary.md`: a planted fault. The table in [D-0007](0007-folders-and-threads.md) stands with the two rows above added.

## How it is tested

`tests/verify/planted-faults.test.ts` plants one fault of each sort in a copy of the repository, and runs the one command there. Each must turn it red through the one check that is meant to catch it, with a message that names the fault. The faults that a check finds by reading share one copy, and no other check may name their files. Each that shows only in what is drawn has a copy of its own. A check with no planted fault fails too. The scans are part of gate 14.
