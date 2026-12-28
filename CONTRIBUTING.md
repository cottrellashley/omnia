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

Two more commands put things right.

| Command | Does |
|---|---|
| `npm run fix` | Lays the code out again, and mends the mistakes that a tool can mend safely |
| `npm run tables` | Makes the files that code reads again, from the tables of limits, gates and folders in `docs/` |

A new check comes with a planted fault in `tests/verify/planted-faults.test.ts`, which proves that the check still catches it.

## Recipes

The two tiny worlds in `tests/worlds` are made of recipes, and show each sort of record in use. `tests/contract/bad` holds the wrong ones. Each stands under a comment that says what is wrong with it, and the message that it must get is written at the end of the line at fault. A new rule for recipes comes with such an example.
