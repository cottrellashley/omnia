# D-0045: What the one command refuses, and what it lets through

- Date: 28 December 2026
- Status: accepted. It takes the scan for numbers in [D-0014](0014-the-one-command.md) further, and adds one exception to line 6 of [D-0007](0007-folders-and-threads.md)
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the one command. It let through some plain mistakes, and turned red on some sound changes

## Decision

**A test runs, or the command fails.**

- A file that holds tests has a name that Vitest looks for, such as `tests/oracles/pin.test.ts`. One that opens the browser is named like `tests/gpu/ball.chip.test.ts`. A file holds tests when it takes `test`, `it`, `describe` or `suite` from Vitest. One that takes only `vi` or `expect` helps other files, and may have any name.
- A test that is skipped or still to be written is a fault, in the run that draws as well.
- Each file of tests has a worker to itself, so it finds every module fresh.

**The scan for numbers of our world covers the contract as well.** Only `contract/time` is left out, because it says how long a day is and holds the calendar. In a shader the scan works out products of plain numbers, as it does in TypeScript. A colour such as `#365f91` holds no number. The lean of the axis of the Earth is looked for from 23.4 to 23.45 degrees, so that 23.5 hours and 0.41 can be written.

**Each promise has one gate.** The gates in `docs/gates.md` have the numbers of the promises in `docs/design.md`, once each.

**`engine/act` starts the worker of `engine/run`.** It names one file there, `engine/run/worker.ts`, and only like this:

```ts
new Worker(new URL('../run/worker.ts', import.meta.url), { type: 'module' })
```

It never imports that file, and it uses nothing else of `engine/run`.

**What is not ours to check is left alone.**

- A file in `docs/measurements` stays as the laptop wrote it, however long it is. A file in `docs/` may name any other file.
- The types leave out every folder of built files that git passes over, wherever it lies.
- A comment in a shader or in YAML may name any file and any id, as one in TypeScript may.

**The command's own tests hold no number of a page.** They find it by the words round it. So a limit, a mark or the list of our world can change, and no test of the command has to follow.

## Why

- Three files of failing tests under names that no run looks for, two skipped tests, the radius of the Earth in the contract, the length of a day in a shader, and two gates gone from their page and their file were planted together. All ten checks passed.
- With files that shared a worker, two sound tests of one module that keeps count failed in four runs of six. A worker for each file costs about one and a half seconds on the agent's machine.
- A file of numbers failed the style, and `npm run fix` rewrote it. The address of the rig in it broke a folder line. Yet no such file may ever be edited by hand.
- One page built into its own folder gave 169 faults of type, in files that git does not even show.
- Three sound changes turned the command's own tests red: a limit of 18 ms in place of 20, a mark of 0.2 pixel in place of 0.25, and one more number of our world.
- Only the rig could start the engine. The site reaches it through `act` alone, and `act` could use nothing but the contract. A small site was built by the new rule, and its worker answered in the pinned Chrome. With the address on a line of its own, Vite put the TypeScript itself in place of the address. The worker never answered, and nothing said so. That is why only one form is let through.

## What it gives up

- A file that takes `test` from a file of ours, and not from Vitest, is not seen.
- The lean of the axis is no longer found where it is written as 23.5 degrees or as 0.41.
- In a shader, a number of our world that is a sum or a quotient is still missed.
- The site cannot run the engine in the page itself, for a browser that cannot draw from a worker. The rig and the tests can. Whoever needs it on the site decides how.
- The page's half of `engine/run/threads.ts` lies where `act` cannot use it. Change 0011 moves it.

## What it changes

`docs/plan.md`: "The repository", in two rows of the table and in line 6. `docs/design.md`: "The engine knows kinds, and never things". `docs/gates.md`: gate 14, in its words alone. `CONTRIBUTING.md`: how a file of tests is named. `docs/changes/0011-actions-and-page.md`: the file of the worker. `tools/verify`, `biome.json` and `tsconfig.json`.

## How it is tested

`tests/verify/planted-faults.test.ts` plants the mistakes in copies of the repository. The first copy holds what is sound and was refused before, and it has to pass. The rest stands in the tests of the single checks beside it. The scans are part of gate 14.
