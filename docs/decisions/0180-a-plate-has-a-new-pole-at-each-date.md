# D-0180: A plate can have a new pole at each of its dates

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It lifts one of the things that [D-0017](0017-places-up-and-tiles.md) gave up
- Decided by: the agent that brings the block through time
- Raised by: change 0021. The drifting continents of 1.8 billion years cannot be told with one pole for each plate

## Decision

**Each turn of a plate names its own pole.** A turn says how the plate lies at a date: turned so far about that pole, from how its outlines are drawn. A recipe may still give a plate one pole for all of its turns.

**Between two dates a plate goes the shortest way, at one speed.** Where both turns name the same pole, it turns about that by the difference of the two angles, so it can go round as often as the recipe says. Where they name two poles, the plate turns about the one line that takes it from how it lies at the first date to how it lies at the second. That is always half a turn or less.

**Half a turn is refused** where two turns name two poles, because then no way is the shortest. The message asks for another date between the two.

**The outside of a map tells each turn without its doubt.** No picture shows how sure a date is. The sources of a fact are told elsewhere.

## Why

- **It is how the plates of the Earth are known.** A model of them gives, for each piece of crust and each date, one turn about one pole. The pole differs from date to date. The model of Cao and others (2024) has 322 pieces over 1.8 billion years.
- **The shortest way is what geologists use between two dates,** so what the engine shows between them is what the model says.
- **It is exact at every date.** The way is worked out from the two turns at each picture, and nothing is added up over time. So any date is reached by any route in the same state.
- **It takes little room.** The 48 plates of the Earth have 1,674 turns. The outside of the Earth is 167 KB, and 24 KB once it is packed. With the doubts it was 244 KB.

## What it gives up

- A plate cannot say that it goes the longer way round to another pole. It takes a date in between.
- Every visitor of the Solar System loads the 24 KB, also one who never leaves the present.

## What it changes

`contract/parts.ts`, with `contract/plates.ts`, which is new, and `contract/outside.ts`. `cook/outside/outside.ts`. `engine/brain/turns.ts` and `over.ts`. `docs/glossary.md` and D-0017.

## How it is tested

- `tests/oracles/plates.ts` goes the shortest way in another manner, by halving it again and again in numbers of 272 bits. One plate is worked by hand.
- `tests/brain/plates.test.ts`: 12 random plates with up to six poles each, at some 500 dates. The engine and the oracle put a place within 60 cm of each other on a globe as large as the Earth.
- `tests/contract/bad/parts.yaml`: a turn without a pole, and half a turn between two poles.
- `tests/content/drift.test.ts`: the continents of the Earth, against what anybody can look up.
