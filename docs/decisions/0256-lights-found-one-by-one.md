# D-0256: Lights that somebody has found one by one

- Date: 29 December 2026
- Status: accepted. The limits are proposals that no laptop has measured, and the look is the owner's to judge
- Decided by: the agent that builds Deep space. The agent that keeps the contract agreed to the form
- Raised by: the sky over the Earth had 80 billion stars by rule, as many, as bright and as near as they are in truth, and no Orion. Whoever looks up looks first for what they know

## Decision

**A recipe can list lights one by one.** A `catalogue` is a new kind of part, the eleventh. The members of a swarm follow from a rule, and are typical. Each light of a catalogue has a row of its own, and stands where somebody has found it. The row has eight numbers: its place in metres along the three axes of the thing that it lies round, its way along the same axes in metres a second, all the light that it gives out in watts, and its colour as a temperature in kelvin. `zero` says when it stood there. The check reads every row, and says on the very line of a light what is wrong with it.

**A catalogue is whole as far as it goes.** Whatever looks as bright from the middle of its thing as the faintest of its lights is one of them, or is a thing of its own. So each star by rule that would look as bright from that middle makes way. One that would give 0.7 times as much light there as the faintest stays as it is, one that would give 1.4 times as much is gone, and between the two it dims by and by. It goes by the light in that middle and not in the eye, so no star comes or goes as somebody flies about. A galaxy of a web never makes way, and nor does a crowd round one thing, such as the comets of a sun.

**A star that is a thing of its own has no row.** Else it would stand there twice.

**Each light goes straight on, always as fast.** So a constellation changes its shape as the date moves. That is true for some hundred thousand years each way. The catalogue says with `there` how far it counts on which date, as a swarm does. As its share falls the stars by rule come back, so the sky is never empty.

**A picture shows one catalogue,** the one that counts for the most in it. The outside of the thing names its page. That goes to the chip with the first picture that shows it, and the chip works out for every picture where each light is. A room of its own there holds 8,192 lights, so they take no room from the swarms. If the page comes late, its lights come out over the stars that stood in their place.

**The exposure goes by the swarms, as before.** About as many stars by rule make way as the catalogue has lights, so one count holds for both.

**A catalogue does not make its thing any larger.** It is the sky over that thing, and its lights lie as far off as they do. Half of ours lie more than 266 light-years away, and the furthest 7,800, while the thing that they lie round, the nearest stars, ends at 160. So how far a thing reaches goes by its other parts.

**The few brightest points have a wider core.** Every point had a core of the same width, and only its glare told the brightest apart. On a screen the stars of Orion were lost among the faint ones. Now the core grows from 12 times the light of a faint point on, by 0.7 of its width for each tenfold, and up to 2.2 times as wide. This holds for whatever shows as a point.

**Our own night sky** is `content/cosmos/night-sky.json`. It has 5,061 stars down to magnitude 6, which is about as faint as an eye sees in a dark place. [`tools/stars`](../../tools/stars/README.md) works them out from the Yale Bright Star Catalogue. They count from 200,000 years ago on, and came in over the 1.8 million years before that.

## Why

**People know Orion, the Big Dipper and the Southern Cross.** A sky without them looks made up, however true its numbers are.

**It is a kind of its own, and no swarm with rows.** All that a swarm has rests on its rule: the cells that a picture asks for, the light of all its members, and the word "typical" in its evidence. Here the rows say what was found, and the evidence says from where. Of ours the brightness, the colours and the places in the sky are measured. How far off the stars are was worked out by rules, and these are a source of their own ([D-0240](0240-rules-have-a-name-and-a-version.md)).

**The stars are rows and not things.** A thing has a mark, a name, facts and a place in the directory. Five thousand marks would bury the sky, and nobody has anything to tell of most of these stars. Whoever wants to fly to one gives it a recipe of its own, and takes its row out.

**The sky over the Earth is right even where a distance is not.** Where a star stands in the sky, how it moves across it, how bright it looks and its colour are all measured. Only how far off it is had to be worked out for many of them. If that is wrong, then all of its light and its speed in metres are wrong with it, and none of that shows from here.

## What it gives up

- The distances are from before the satellites Hipparcos and Gaia, which have measured them far better. The tool can take theirs once somebody has looked at the licence and fetched them.
- The stars move across the sky alone. How fast one comes nearer or goes away does not stand in this catalogue. For the nearest ones that counts after some ten thousand years.
- A star that swells or fades does so in no picture. Two stars that the catalogue has as one are one.
- What an eye sees at night and is no star is missing: a few old clusters, such as Omega Centauri, would look bright enough to make way, and no row stands for them.
- One catalogue in a picture. If two things that lie close together had one each, only one of the two would show.
- The light of a catalogue is not in the one lamp that stands for its thing from far off. The swarms round it have counted that light already.
- Where a picture shows a catalogue and neither a swarm nor a lamp, it has no exposure, and stays dark. No recipe of ours has such a place.
- A catalogue lies in space. The lamps of a town could have rows of this sort one day.

## What it changes

- `contract/`: `catalogues.ts` and `catalogue-page.ts` are new. A page can hold a catalogue, and the outside of a thing names it. A length takes 3 bytes on the page, and every other number 2. So no light leaves its place in the sky by more than 4 seconds of arc.
- `cook/outside/catalogues.ts` is new. The cook refuses a catalogue of more than 8,192 lights, or whose page takes more than 128 KiB. That of our night sky takes 75.
- `engine/brain/catalogues.ts` and `engine/stages/space/listed.ts` are new. The rule by which stars make way is in `members.wgsl`, and the wider core in `stars.wgsl`. The page keeps two such pages, and takes the half MiB for them from the directory.
- `tools/stars` and `content/cosmos/night-sky.json` are new.
- [design.md](../design.md), "The kinds of asset", which had the number ten in its title. [glossary.md](../glossary.md), [vision.md](../vision.md), [limits.md](../limits.md), [plan.md](../plan.md) and [sources.md](../sources.md).

## How it is tested

For gates 3 and 11.

- `tests/contract/catalogues.test.ts` and `tests/contract/bad/catalogues.yaml`: what a recipe says, what the check says of a wrong one, and what a page keeps of each number.
- `tests/brain/catalogues.test.ts`: when the page of a catalogue is asked for, how lights that come late come out, how far they count on which date, that they stay for as long as any star does, and which of two catalogues shows.
- `tests/oracles/strewn.ts` moves every light of a catalogue and every member of a swarm by itself, and says who makes way. `tests/gpu/space.chip.test.ts` holds what the chip draws against it.
- `tests/content/night-sky.test.ts` looks at the sky over the Earth: the belt of Orion, the Big Dipper and the Southern Cross are where they are, as bright as they are. It holds the distances against those of well-known stars. No star stands there twice.
