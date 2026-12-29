# D-0246: Known ground comes before the climate

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract. The limit of its page is a proposal
- Decided by: the agent that works out how the Earth looked before today
- Raised by: the owner, who wants to stop at any place on any date and find the right ground there (R64). [D-0241](0241-typical-ground-for-a-whole-globe.md) chooses a kind of ground by the climate, and says that a kind which somebody knows comes first. Nothing could say yet which kinds are known where

## Decision

**1. A globe may have one record of its known ground.** A recipe that begins with `known ground` names three pictures with maps of the whole globe: which kinds lay where, how much of the ground was put to use, and the climate. `contract/known-ground.ts` says what their numbers mean.

**2. A place has two kinds, and not one for each date.** Over a very long time most places go to and fro between two kinds: one while little ice lies on the world, and one in the cold. So the maps hold both, and how much ice it takes to go from one to the other. A list says how much ice there was on each date. Where a place had another ground for some thousands of years, as the Sahara did, two more maps say which, and until when.

**3. Fields, pasture and towns have a map for each of some dates.** What people do does not go to and fro. The maps tell how much is used of the ground that is not barren, so fields in a desert lie beside its river.

**4. One plain function answers.** `knownAt` takes a place and a date. It gives the kinds there, each with its share, and the climate. It gives nothing at sea, and nothing before the first date of the maps. Then the climate chooses, as before. The answer goes over smoothly from cell to cell and from date to date. It never says which spot has which kind, because that is for the rule that lays the ground.

**5. The Earth has such a record, back to 800,000 years ago.** All of it is one page of about 205 KiB, for all places and all dates. The page of a globe names it, as it names its page of outlines.

## Why

- The climate tells what could grow at a place, and maps tell what did. By the climate alone no place has fields.
- The maps of the kinds take 72 KB. One map for each of the 207 dates of the model would take 40 times as much. With two kinds and one step for each cell, 76 cells in 100 have the very kind of that model. With one kind for ever it is 58.
- One page for the whole globe is small enough to be held in memory. So nothing has to be fetched while the eye comes down.

## What it gives up

- A cell of the kinds is half a degree wide, one of the uses is a degree, and one of the climate is two. A narrow valley in high mountains is not in them.
- Two kinds a cell are the least that serves. Where a place had three in the ice ages, the third is missing.
- HYDE gives the fields, and it is itself worked out by rules from how many people lived where. For Egypt it has a seventh of the land that old books tell of, so Egypt is set by hand.
- Seas of sand and high mountains are set by rules of our own, and the open land of the ice ages by what pollen tells. The model of plants puts woods on two fifths of that land.

## What it changes

`contract/known-ground.ts`, the pages, the outside of a thing, `cook/ground/known.ts`, `engine/run/held.ts` and `content/cosmos`. [Design](../design.md), "The middle of the zoom". [Limits](../limits.md), one row. [Sources](../sources.md). The [glossary](../glossary.md). [Requirements](../requirements.md), R64. The engine keeps the page once it has it, and asks for it as soon as it lays typical ground.

## How it is tested

`tests/contract/known-ground.test.ts` holds the function to its properties: the shares are always the whole of the ground, and nothing jumps from place to place, from date to date, round the globe or at its poles. `tests/content/known-ground.test.ts` holds the Earth against twenty well-known places on dates from the ice age to today. `tests/cook/known-ground.test.ts` cooks a small globe with one, and holds each fault of its files. The bad examples in `tests/contract/bad/known-ground.yaml` hold the check. It belongs to gate 3.
