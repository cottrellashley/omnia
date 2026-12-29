# D-0266: A town that nobody has described can be looked for, and flown to

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that extends how worlds are described
- Raised by: the 8,357 towns of [D-0247](0247-towns-by-place-and-reach.md). Each has streets and houses on every date since it was founded, and nobody could find one. Whoever typed "Pompeii" was told that nothing goes by that name

## Decision

**1. The index of names holds the towns of a globe's table.** An entry leads to a thing, to a happening, or now to a town: the globe, the place on it, how wide a view shows it, and a date in the last year in which it was as large as ever. It says in which part of the world the town lay, and from when to when. A town ranks below every thing and every happening, and a larger one above a smaller one.

**2. A thing and a town that are the same stand there once.** Some 50 old cities have a recipe that gives no more than a name at a place. Such a thing takes the town of its name from the table, or the town that covers its place if that goes by another name today. So "Babylon" finds the city of Nebuchadnezzar, though the table calls it Al Hillah. A thing that has a ground, a map or things in it keeps to itself, as New York does.

**3. A town may have more names than one.** They stand after each other in the first column of the table: `Tokyo; Edo (1457 to 1868)`. Each is an entry of its own in the index. A name with years leads to a date in those years, so whoever looks for Edo comes to it in 1868 and not to the Tokyo of today. On the Earth 242 towns have other names. They say how a town is called in English, what it was called before, and under which name it is known from old times.

**4. A name of several words stands in the further pieces of the index once under each of them.** So "picchu" finds Machu Picchu with one more request, however many names a block has. A search looks into eight further pieces at most. First come those where the whole name would stand as it was typed, and then those for its longest word.

**5. A flight may end over a place on a ground where no thing lies.** The action `fly` takes a place: on which body, where, and how wide. The eye comes there as it comes to a thing on that ground, straight from above. It may also be told how wide a thing is to be seen, as with an old city that is a name and nothing else.

**6. A date may ask for daylight somewhere else.** The action `date` takes the place over which it is to be an afternoon ([D-0234](0234-a-picked-date-shows-daylight.md)). The page names the place that it is about to fly to. So nobody comes to a town by night. The date moves by half a day at the most.

**7. The date of a visit is the one that stands, if the town was there then and went by that name.** If it was not, it is the present. For a town that was left it is the last year in which it was as large as ever: 1388 for Karakorum, and 78 for Pompeii.

## Why

- The towns are in the block already, and the owner wants to stop at any place on any date (R64). A name is the way by which most people would come there.
- The table lies in a page of the known ground, which a browser loads only where it looks at a ground from close by. A search has to answer before that. The index loads its pieces one by one, so it costs a visitor a few kilobytes more, and those only when they type.
- A thing of its own for each town would put 8,357 marks, lives and ways into the tree. All that they could say follows from the table.
- The lists that the table was made from write each town as its own country does, or nearly so. Of 434 well-known names that were typed, 57 found nothing. Copenhagen, Mecca, Saigon and Persepolis were among them.
- The middle of a life is a poor date to visit a town. Many of them were villages for most of the time, or stood nearly empty.

## What it gives up

- Of two towns with one name, in one part of the world, that both still stand, only the larger one is found. Some 80 towns are left out so, as the smaller Columbus and Portland. The table does not know in which state or country a town lies.
- The other names, and their years, come from general knowledge. Every name is told in Latin letters.
- The page still says "The Earth" over a town, and the town has no name in the picture.
- The index of our world grows from 4 pages to 87, and from 17 to 366 kilobytes. A search loads one or two of them.

## What it changes

In the contract `directory.ts`, with `NameEntry` and the new `TownNamed`, `known-ground.ts` with the first column of the table, and `settled.ts`. In the cook `directory/towns.ts`, which is new, `directory/indexes.ts` and the reading of the table in `ground`. In the engine `brain/find.ts`, `brain/flight.ts`, `brain/near.ts`, `brain/over.ts`, `brain/straight-to.ts` and `act/actions.ts`. In the page `find.ts`. The table `content/cosmos/known/towns.csv`, which `names.py` and `other-names.csv` in `docs/handoff/lab/towns` write the names into. In `docs/design.md`, "The line of time" and the list of names. [D-0091](0091-how-moving-feels.md), "A flight", and [D-0234](0234-a-picked-date-shows-daylight.md), point 1.

## How it is tested

- A flight to a random place on a random ground, in `tests/brain/flight.test.ts`: it starts at the picture that stood, ends straight over the place at the width asked for, and nothing jumps on the way. The same with time running.
- Daylight over a place that is not under the eye, in `tests/brain/landing.test.ts`.
- The search, in `tests/brain/find.test.ts`: every name of an index with several thousand is found by each of its words, against a search through all of them.
- The index of a small globe with a table, in `tests/cook/known-ground.test.ts`: the dates, the widths, the years of a name, and which towns are taken by things. A name that is written wrongly is refused.
- Our world, in `tests/content/towns-to-find.test.ts`: each of its towns is found by its name, and has houses on the date of the visit.
- The page, in `tests/omnia/find.test.ts`: which date and which way each sort of entry gets.
