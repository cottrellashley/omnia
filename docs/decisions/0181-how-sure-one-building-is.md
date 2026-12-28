# D-0181: How sure one building is

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract
- Decided by: the agent that works out the past of a region
- Raised by: a town through its years. Of two houses side by side, one stands on a survey and the other is a guess

## Decision

**A building of a ground may say how sure it is, and so may a shape of a layer.** It takes the same words as every line of evidence: `measured`, `worked out`, `disputed`, `untested`, `example`, `made up`. What says nothing goes by the evidence of the ground, as before.

**One that stands for many is an `example`.** In New York some 28,000 houses stood south of Canal Street in 1850, and nobody has a list of them. A rule puts houses there, as many as there were and of the sort that people built. Each of them is an example, and none is the very house that was there.

## Why

The evidence of a ground speaks for all of its buildings at once, by the least sure of its lines. So one guess beside a hundred thousand surveyed houses would call them all guesses. Or the guess would pass for a survey, and that is worse.

A page has had room for it from the start. Each stay carries how sure it is in a byte of its own ([D-0130](0130-what-stands-on-the-ground.md)), so no page grows.

## What it gives up

- A building says how sure all of it is. It cannot say that its place is measured and its first year a guess. The date can carry its own doubt.
- Where the word comes from is told for the ground as a whole. A building names no source of its own.

## What it changes

`contract/evidence.ts`, `contract/buildings.ts`, `contract/ground.ts`, `cook/ground/buildings.ts` and `cook/ground/patches.ts`. [CONTRIBUTING.md](../../CONTRIBUTING.md): "Recipes".

## How it is tested

- `tests/cook/buildings.test.ts`: a building and a shape that say how sure they are stand so on their pages, and all others go by the evidence of the ground.
- `tests/contract/bad/grounds.yaml`: a word that nobody knows is refused.
