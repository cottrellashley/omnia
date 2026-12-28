# Change 0001: The repository and its checks

- Milestone: 0
- Needs: nothing
- Needs the owner: no
- Gates it moves: 14 (the scans)

## Why

Every later change relies on one command that says whether the repository is sound, and on a test that keeps the folders apart. Both must exist before there is any code to break them.

## Build

- A TypeScript workspace in strict mode, with the folders of [plan.md](../plan.md), "The repository". Create a folder when it first gets code. Do not create empty ones.
- **The one command**, `npm run verify`. It runs style, types, every test, and every check below. It prints one line for each, and fails if any fails.
- **The test of the six folder lines.** The table of folders and what each may use is one data file. The test reads every import in the repository and fails on one that the table forbids.
- **The scan for ids.** Every id in the block starts with `block:`. The scan fails if that prefix appears in quoted text under `engine/`, `cook/`, `contract/` or `kit/`.
- **The scan for numbers of our world.** A list of forbidden numbers, such as the radius of the Earth and the length of its year, and a scan of `engine/` for them. The list grows whenever one is found.
- **The limits as a file that code reads**, made from [limits.md](../limits.md), and **the gates as a file that tests read**, made from [gates.md](../gates.md). A check fails if a number or a gate differs between a page and its file.
- **A check of the links in `docs/`.** Every link points to a file in the repository or to a public web address.
- A workflow that runs the one command on every pull request, and on `main`.
- A short `CONTRIBUTING.md` that names the one command and points to `AGENTS.md`.

## Tests

- A planted fault of each sort makes the one command fail: a style fault, a type fault, a failing test, an import across each of the six lines, an id in the engine, a forbidden number in the engine, a limit that differs from the page, a broken link.
- Each planted fault is itself a test, so that a check cannot quietly stop working.

## Done when

- `npm run verify` is green on a clean copy.
- Each of the eight planted faults turns it red, with a message that names the fault.
- The workflow is green on the pull request.

## Do not

- Do not write any part of the engine, the cook or the contract.
- Do not add a tool that is not behind the one command.
- Do not add a licence file. The owner has not chosen one ([open-questions.md](../open-questions.md), N4).

## Read first

[plan.md](../plan.md): "Four rules", "The repository". Decision notes [D-0001](../decisions/0001-one-source-of-truth.md) and [D-0007](../decisions/0007-folders-and-threads.md).
