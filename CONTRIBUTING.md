# Contributing

[AGENTS.md](AGENTS.md) holds the rules of this repository, for a person as much as for an agent. Read it first.

You need Git, and Node 22.18 or later in a version with long-term support. Then, once in each copy of the repository:

```
npm ci
```

## The one command

```
npm run verify
```

It runs every check and prints one line for each. A line that says `FAIL` is followed by what is wrong, where, and what to do. A change is ready when every line says `ok` on a clean copy, and GitHub runs the same command on every push and pull request.

Five more commands help on the way.

| Command | Does |
|---|---|
| `npm run fix` | Lays the code out again, and mends the mistakes that a tool can mend safely |
| `npm run tables` | Makes the files that code reads again, from the tables of limits, gates and folders in `docs/` |
| `npm run pages` | Serves the pages of the repository to your own browser, on your own graphics chip. The lit ball is then at `http://127.0.0.1:5173/tests/gpu/ball/index.html`, and the rig at `http://127.0.0.1:5173/apps/rig/index.html` |
| `npm run build` | Builds the pages that are published into `dist/`, as the host does at every merge into `main` |
| `npm run numbers -- <file>` | Reads a file of numbers from the rig, and says which limits it holds and which it misses |

A file of tests is named like `tests/oracles/pin.test.ts`, and one that draws like `tests/gpu/ball.chip.test.ts`. Under any other name its tests would never run, so the command refuses it. It also refuses a test that is skipped or still to be written.

A new check comes with a planted fault in `tests/verify/planted-faults.test.ts`, which proves that the check still catches it. What is sound and could be taken for a fault goes into the first copy there, which has to pass.

## The software chip

The last check draws pictures, on a machine that need have no graphics chip. It starts one pinned version of Chrome, which imitates a chip in software. The first run fetches that Chrome from Google's public store, about 130 MB, and keeps it in `.cache/omnia` in your home folder. Nothing else has to be installed on a Mac, on Windows, or on a Linux that already runs Chrome.

If no software chip starts, the check fails and says so in one loud line, with the reason. The usual ones are these.

- The browser could not be fetched. The machine must reach `storage.googleapis.com`.
- Chrome started and offered no chip. This has been seen to work on 64-bit Linux only. On another system, trust the run on GitHub.

GitHub runs the same check at every push, so its answer is there even when your machine cannot give one.

## Recipes

The two tiny worlds in `tests/worlds` are made of recipes, and show each sort of record in use. `tests/contract/bad` holds the wrong ones. Each stands under a comment that says what is wrong with it, and the message that it must get is written at the end of the line at fault. A new rule for recipes comes with such an example.
