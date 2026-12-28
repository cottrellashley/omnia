# D-0104: A recipe that a program writes may be JSON

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0015
- Raised by: the first real city. Its recipe holds 125,711 buildings in 40 MB, and `check` took 38.6 s to read it as YAML

## Decision

**A recipe file may end in `.json`.** It then holds one list of records. Each record has the same fields, the same rules and the same messages as in YAML. A fault names the file, the line and the field in both.

**People write YAML.** JSON is for what a program writes, such as the ground of a town out of a map.

**The command prints the first 100 faults,** and says how many more there are.

## Why

YAML has to be read letter by letter, with its comments and its anchors. JSON is read by the machine itself. The same city is now checked in 3.2 s on the machine that runs the agents. No laptop has measured either.

## What it gives up

- There are two ways to write a recipe, and both have to be kept.
- A JSON file has no room for a comment.

## What it changes

`contract/json.ts` is new, and `contract/recipes.ts` reads either form. `cook/command/recipes.ts` finds both. `docs/plan.md`, "The repository", has a line for `tools/gather`, which writes such files.

## How it is tested

`tests/contract/json.test.ts` holds the lines that it names against those of the text, for broken files too. `tests/cook/commands.test.ts` runs the command on both forms. Gate 21.
