# D-0222: A search by name, in space and in time

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent on the build
- Raised by: the owner's wish to go about in space and time as in OpenSpace (R63). OpenSpace has a list of all that one can fly to, with a field to type in. Omnia could reach only what stands in the picture or round it

## Decision

**The engine finds things by name.** An action `find` says what somebody has typed so far. The answer is a notice of its own, `found`, with up to 50 names, the best first. Neither changes the picture, and a search never waits for one.

**Each word that was typed has to begin a word of the name, in any order.** So "andromeda" finds "The Andromeda galaxy", and "cloud mag" the Large Magellanic Cloud. Letters are compared as [D-0151](0151-how-a-name-is-typed.md) says. A name that has all of the words whole comes first, and then the one of the higher rank. Where nothing is typed, the answer holds what ranks highest, so it also tells what there is to see.

**An entry of the index of names says where it leads.** It has held the name, the thing or the happening, and the rank. Now it holds as well:

| Field | Says |
|---|---|
| `at` | The thing to fly to. For a happening, that is where it takes place |
| `from`, `until` | Between which dates it is there and is called so |
| `within` | What it lies in, by name. So a list can tell one Alexandria from another |

**Whoever takes a name goes there in space and in time.** That is for the page to do, with the two actions that were there: first the date, then the flight.

- A happening is gone to where it begins.
- A thing that is there on the date changes no date. Else the date is the present, or the middle of its life if it is gone by then.
- How time runs stays as it is.

The page opens the field with a button, with the key `/`, and with Ctrl or Cmd and K. Nothing is marked before something is typed, so a hasty Enter sends nobody anywhere.

## Why

- A zoom reaches what lies in the way of it, and a click what is in sight. The great impact is in neither, 4.5 billion years away from the picture of today.
- With `at`, `from` and `within` in the entry, one request answers a whole search. Without them each line of a list would need the page of its thing, up to fifty at once.
- The first piece of the index holds the 128 names of the highest rank. In a world as small as ours is now that is all of them, in 3.5 KB.

## What it gives up

- Where an index has more than a few pieces, only the names of the highest rank are found by any of their words. The others are found by how they begin. A town called "New Amsterdam" is then not found by "amsterdam", unless it ranks high.
- One search looks in 8 further pieces at most. One letter, typed in a world with a million names, finds the first of them only.
- Nothing is forgiven. "Andromdea" finds nothing.
- An entry names what it lies in as that is called when the entry begins. A town in a country that has changed its name since tells the first of them.

## What it changes

`contract/directory.ts` and `contract/things.ts`. `cook/directory/indexes.ts`. `engine/brain/find.ts` is new. `engine/act`, `engine/run` and `engine/plan/known.ts` for the action, the notice and the pieces of the index. `apps/omnia` for the field and its list. In [design.md](../design.md), "What a Spotlight, a lens and a story also need". Every page of an index of names comes out otherwise.

## How it is tested

- `tests/brain/find.test.ts` holds what is found against a slow look at every name, in an index of five pieces and in one of sixty. It also holds that a search says which pieces it needs before it can answer.
- `tests/cook/worlds.test.ts` holds every entry of both tiny worlds against the recipes, which `tests/oracles/names.ts` reads out one name after another.
- `tests/run/wire.test.ts` holds that the index is asked for by the first search and no sooner, that it is asked for once, and that the picture stays as it is.
- `tests/omnia/find.test.ts` holds which date a name leads to. `tests/omnia/omnia.chip.test.ts` types a name in the pinned browser, takes it by key and by click, and sees the picture get there.
