# Taking over Omnia

This page is for an agent or a person who has never seen Omnia and has nothing but this repository. It says what Omnia is, how to run it and publish it, how its parts fit together, what works, what is unfinished and in which order to go on.

It was written on 29 December 2026, when some 20 agents built side by side and any of them might have to stop. Each topic gets [a page of its own beside this one](#the-pages-beside-this-one), by the agent that worked on it. Where this page and the code differ, the code is right. Mend the page.

## Read this first

1. This page.
2. **Look at it.** Open [Omnia](https://omnia-zeta-six.vercel.app/omnia/) in Chrome on a laptop. Turn the wheel down over New York until you are inside a brick, and then all the way out to the whole universe. Press play, and pick dates on the line of time.
3. [AGENTS.md](../../AGENTS.md): the rules that every change keeps. They are short.
4. [The whole of Omnia](../vision.md): every scale from the universe to an atom, and what is decided, assumed and open.
5. [What the owner requires](../requirements.md). The owner's words outrank every other page.
6. The page of the topic that you take over, below.

[The glossary](../glossary.md) has the words. A *thing*, a *ground*, a *page*, the *cook* and the *brain* each mean one certain part here.

## What Omnia is

One model of the universe in a browser, at any scale and at any date. A visitor zooms from the observable universe down to the atoms of a brick, and moves time from the Big Bang to now. It is a **block universe**: all of it is prepared beforehand, nothing is simulated while somebody watches, and a visitor only moves the view. So any place on any date looks the same whichever way one came.

It is an engine of its own, written in TypeScript and WebGPU. It knows kinds of things and never a certain thing. All that is true of our own world stands in recipes, which are plain text.

**What the owner wants next** is one whole piece that works from end to end (R63): from the Big Bang down to the satellite view of the Earth, moving as [Cosmoscope](https://www.cosmoscope.space) does, and from there into all of New York, down to what its walls are made of.

## Run it

You need Git and Node 22.18 or later. No account and no secret is needed for anything in this table.

| To do this | Run this |
|---|---|
| Get the tools, once in each copy | `npm ci` |
| Build all that is published, into `dist/` | `npm run build`. It takes some minutes, because it cooks the worlds as well |
| See what you have built | `node -e "import(path.resolve('tools/build/site.ts')).then(async ({ serveSite }) => console.log((await serveSite(process.cwd(), 'dist')).address))"`, then open the address that it says, with `omnia/` behind it, in Chrome |
| Run every check | `npm run verify`. One share alone is quicker: `npm run verify brain`. The shares are cook, brain, pages, visits, engine, draw-a-to-f, draw-g-to-p, draw, pictures and rest |
| Run the tests of one folder or file | `npm test -- tests/load` |
| Mend the layout of the code | `npm run fix` |
| Check recipes, and cook a world alone into `cooked/` | `npm run check -- content/cosmos`, then `npm run cook -- content/cosmos` |
| Draw a way through Omnia picture by picture, and hear where it jumps | `npm run film -- --from 2.2e7 --to 1`. Without a graphics chip add `--software`, name few pictures, and be patient |
| Hear where it is slow | `npm run ride`, on a machine with a graphics chip |

[CONTRIBUTING.md](../../CONTRIBUTING.md) tells more of each. An agent in the cloud has no graphics chip. The tests then draw in a pinned Chrome on a software chip, which they fetch by themselves. It shows whether a picture is right, and never how fast it is.

## Publish it

**Vercel follows `main`.** Each merge into `main` runs `npm run build`, as [vercel.json](../../vercel.json) says, and the public page has it about five minutes later. There is nothing else to do. Pages of other branches are built as well, and only the owner can open those.

- If our own world cannot be cooked, nothing is published, and the page that is online stays as it is. So look at the page after a merge that touches `content/` or `cook/`.
- A page of the cook has a largest size. One page over it takes the whole universe off the build. `npm run cook` says how near each kind is.
- The build looks for a [pack](../decisions/0157-a-whole-city-comes-in-a-pack.md) with all of New York at a release of this repository. Its log says `NO PACK.` while there is none that fits. Then the page shows the middle of New York, 13 km wide, out of `content/new-york`. That is no fault.

## How the parts fit together

```
content/   recipes: what there is, where, when, from which source
   |       checked, cut into tiles and dates, made smaller for afar, proved
cook/  ----> pages: small files, each named by what it holds, and a directory of them
   |
engine/load    fetches the pages that a view needs, into a room of fixed size
engine/brain   from a view (what is chosen, how wide, which way, which date) to a plan
engine/draw    from a plan to a picture, by its stages:
                 space, system, surface (globes), ground (towns), specimen (matter)
                 and what they share: light, ink, themes
   |
engine/act     the only door for a page: actions go in, notices come out
apps/omnia     the page that a visitor has: names, ruler, line of time, settings
```

The contract in `contract/` holds the words that all of these share. A test keeps the lines between the folders, and [plan.md](../plan.md#the-repository) has the table. [design.md](../design.md) says how each part works and why.

| You want to change | Look here |
|---|---|
| What there is in space and on the Earth, its dates and its paces | `content/cosmos/` |
| New York | `content/new-york/`. `tools/gather` makes it from open maps, and `tools/past` works out what stood there before |
| A material and the way into it | `content/matter/` |
| How a ground, a wall or a roof is painted | `kit/looks/`, `kit/shaders/` |
| The five themes | `kit/looks/themes.ts` |
| Trees, cars, boats and people | `kit/templates/crowd/`, `kit/looks/crowds.ts` |
| At which width one thing gives way to the next | `engine/brain/widths.ts` and the numbers in [limits.md](../limits.md). After a change there run `npm run tables` |
| How moving and time feel | `engine/brain/`, `engine/run/` |
| What is loaded, and in which order | `engine/load/`, `engine/brain/ahead.ts` |
| What stands round the picture | `apps/omnia/` |

**Why a thing is the way it is** stands in one of some 200 notes in [docs/decisions](../decisions/README.md). Code and pages name them, as D-0204. Read the note before you change what it decided, and write a new one when you decide otherwise.

## What works today

| Scale | State |
|---|---|
| The whole universe, the web of galaxies, our galaxy, the stars near the Sun | Works, at any date from the Big Bang on, with the first light, the dark ages and the first stars. The 5,061 stars that an eye sees from the Earth are the real ones, and all others lie by rule |
| The Solar System | Works, from the cloud that it came from to today, with true places from 1800 to 2050, 21 moons, and flights during which time runs on |
| The Earth from space | Works at any date: its birth, the great impact, drifting lands, ice ages, and the satellite picture of today with seasons and lights by night |
| The satellite view, where space hands over to the ground | Works by day in all five themes. The light of a camera goes over into the theme between 1,911 and 637 km |
| Any other place on the Earth | Its ground comes out from 12 km wide on, at any date, with hills, shores, ice and the plants of its age, and with fields, lanes, villages and towns wherever people lived. The visitor's own machine makes it by rule. Rivers, snow in winter and high mountains are still missing |
| New York | Works for the middle of the city, 13 km wide: 125,644 buildings, trees, streets, bridges, landmarks, cars, boats and people, by day and by night, today and before the town. Its years since 1624 are made and not yet on the public page |
| One object, its wall, its material | Works for every wall, roof and street. Brick, stone, concrete, sand and some others lead down to their atoms |
| The way there and back | The wheel alone leads from the whole universe to an atom. Any step can be opened by a link |

[status.md](../status.md) has all of it in detail, and [the log](../log/README.md) has one page for each change.

**Measured: nothing.** Every limit is a proposal until two chosen laptops have run [the measuring page](https://omnia-zeta-six.vercel.app/rig/). On the owner's MacBook Pro it runs at 120 pictures a second nearly everywhere, which is no measure ([slowest.md](../slowest.md)).

## What the owner has decided

These stand until the owner says otherwise. The numbers lead to the owner's words in [requirements.md](../requirements.md).

- **Only a zoom, two angles and time move the view** (R10). On the ground there is one fixed angle (R12). Do not add a free camera.
- **Smooth before everything else** (R6). From the planets up it is to feel like Cosmoscope (R37). Time runs on during a flight (R43).
- **Laws are written once, and nothing is staged** (R46). As little as possible is stored, and the rest follows by rule (R47).
- **What stands at a place on a date is a function** of today's facts, dated records and that date (R61). The engine draws the list that comes out.
- **Every asset leads into a material of its own** (R58). No zoom ends in nothing.
- **Any place on any date can be zoomed into,** and many combinations come from few pieces (R64).
- **Ink and colour on the ground of the Earth** (R54), with five themes to choose from (R52). A theme never paints space: there it stays the light of a camera. It has to look awesome and never childish (R44).
- **What is guessed is never shown as known,** and a border is never guessed (R57).
- **Only OpenSpace lends code** (R39, [D-0093](../decisions/0093-what-is-taken-from-openspace.md)). It is also the engine to learn from (R42).
- **Nothing is special to the engine** (R25). No name of a place and no number of our own world stands in the code.
- **Do not ask the owner, choose** (R62). Take the best way, write down in a line what you chose, and go on. Only what stands under "Needed from the owner" in [open-questions.md](../open-questions.md) needs the owner.
- **Merge your own work into `main` once its checks are green** (R34).
- **Work with Git, GitHub and Vercel alone,** and keep every page in the repository. What another agent needs to go on is written here (R65).
- **Open no window on the owner's computer.** If you can reach it, work there unseen in the background, or ask the owner to run what has to be seen.
- **No licence file.** The owner has not chosen one. The repository is public, so nothing private goes into it.

## What is unfinished, in order of importance

1. **What is on its way in.** At 08:55 UTC on 29 December these were left, and nearly all of it is finished. Bring it in before you begin anything new. [Change 0022](../changes/0022-bring-in-what-is-open.md) tells more of each.
   - 197: every place down to its atoms, with ways of their own for ice, sea, rock and brick.
   - 226: the real stars of the night sky.
2. **All of New York since 1624 on the public page.** The five boroughs are cooked as a pack of 472 MB. It has to be put at a release of this repository with the tag `new-york`, which only the owner can do. Until then no visitor sees more than the middle of the city, or any of its years between 1624 and today. [CONTRIBUTING.md](../../CONTRIBUTING.md#a-whole-city-in-a-pack) says how a pack is made anew. A change to `cook/ground`, `cook/lives` or `content/new-york/town.pack` gives the pack another name, and then it has to be cooked and put there again.
3. **Pieces that come late over a real line.** On the way into New York about a third of the pictures lack a piece for a moment ([slowest.md](../slowest.md)). This is what a visitor notices most.
4. **The joins that do not hold yet.** [handovers.md](../handovers.md) has one line for each place where one scale or moment gives way to the next. Those that say "No" or "Nearly" are open.
5. **A run on the two measure laptops.** Only the owner can do it ([open-questions.md](../open-questions.md), N1 and N2). Until then nobody knows how Omnia feels on a slower machine.
6. **Any place on any date** (R64). The ground of the whole Earth is made by rule since pull request 221, and wild nature stands on it, with fields, lanes, villages and towns wherever people lived. Rivers, snow in winter and high mountains are missing there, and in dry lands its colours are not those of the globe above it ([the list](the-core-and-made-ground.md)).
7. **Life and people on the globe** (R18, R55): animals and their ways, peoples, towns that grow, and borders with their sources. The first towns of the world stand there by name. The rest is not begun.
8. **More to enter in space** (R11): a black hole and a neutron star.
9. **What sits on top** (R21 to R24): the tile that says what one looks at, layers over the globe, and stories with music. The actions and notices that they need are built. None of them is begun.
10. **The contract at version 1,** and a try by a stranger who adds an asset without help ([plan.md](../plan.md), milestones 1 and 6).

## Known faults

| Fault | Where it stands |
|---|---|
| Before 1900, land in New York that was still water shows as a pale patch between 8 and 4 km. Land and water are mixed half and half there | The cause is known, and no mend is written: [the joins](../handovers.md) |
| The page may not open for somebody whose browser has kept the answer "there is no such file" for its code under `/assets/`. That happens after a step back to an older version. The pages of a world are asked for again in such a case | Not mended. Emptying the store of the browser helps |
| Two places on the way into matter are too quick: at 1 mm, and from 1.6 to 1 nm | [The joins](../handovers.md) |
| The last cap of ice goes in one picture, 655 million years ago | [The joins](../handovers.md) |
| The test `tests/draw/cost.chip.test.ts` fails from time to time on a busy machine of GitHub, though nothing got heavier | The globe takes a quarter less work since pull request 235, so the test has room again. If it comes back, look for what got heavier, and raise no mark |

## How the work goes

- One branch and one pull request for each change, with its tests and a page of its own in `docs/log`. Nothing goes straight into `main`.
- GitHub runs eleven checks. Those that a change cannot touch say so and are green at once.
- A pull request goes in as soon as it is green and joins `main` without a clash: `npm run merge -- 219 --wait`. Where two clash, the larger goes first ([CONTRIBUTING.md](../../CONTRIBUTING.md#merging)).
- The number of a new decision note has to be free on every branch, and not on `main` alone. Look before you take one: `git fetch && for b in $(git branch -r | grep -v HEAD); do git ls-tree --name-only $b docs/decisions/; done | sort -u | tail`.
- Never make a test, a gate or a limit weaker to get a green check. If one is wrong, a decision note says what is given up.
- The owner is no engineer. Use plain words, and lead with what can be seen.

## What does not lie in this repository

| What | Where it is | Without it |
|---|---|---|
| The pack of all New York since 1624, and the whole recipe that it was cooked from, with their terms and the steps for putting them up | In the shared files of the owner's project, under `ground/release-new-york`, until they are at the release `new-york` | The page shows the middle of the city. Both can be made again: `tools/gather` and `tools/past`, with the maps that [sources.md](../sources.md) names |
| The raw maps and models of whole planets, of climates and of the sea floor | At their makers. The top of each tool in `tools/bodies`, `tools/climate` and `tools/gather` says from where | Nothing. What is needed of them is in `content/` |
| The earlier attempt of the owner, [context-space](https://github.com/cottrellashley/context-space) | Public on GitHub | Nothing. Its spirit is required (R60), and none of its code is used |
| Drafts, films and pictures of the agents | In the shared files of the owner's project | Nothing |

## What was on its way

[Change 0022](../changes/0022-bring-in-what-is-open.md) has a line for each pull request and each branch that was open at 07:00 UTC on 29 December 2026: what it brings, on which branch it lies, which page here tells of it, and what goes in before what. [GitHub has them as they are now.](https://github.com/cottrellashley/omnia/pulls) One that is still open when you read this was not finished by its agent. Join it with `main`, run its checks, and bring it in.

## The pages beside this one

They were gathered into `main` in one go, ahead of some of the work that they tell of. The last column says what of it was not in `main` yet at 08:55 UTC on 29 December 2026, and on which pull request it lies. Whoever writes a new page adds its line here.

| Page | Topic | Not in `main` yet |
|---|---|---|
| This page | Where to begin | |
| [joins.md](joins.md) | How each scale and each moment gives way to the next: how to look, where each join is set, what usually is the cause of a fault, what is open | |
| [details.md](details.md) | What is wrong or dull in Omnia, found by going through all of it, and how to look for more | |
| [speed.md](speed.md) | How fast Omnia is, what is open with the worst first, how it is measured, and what was tried in vain | |
| [lighter-shaders.md](lighter-shaders.md) | Why the houses and the globe take so long to get ready on a chip, how to write each part of a wall only once, and how to shorten the checks | |
| [main-and-the-site.md](main-and-the-site.md) | How to keep `main` and the public page well: the checks, the merging, Vercel, how to go back to an older version, and what has gone wrong before | |
| [the-format.md](the-format.md) | The words in which a world is described, which gaps are left in them, and how to close one | |
| [moving-and-time.md](moving-and-time.md) | Whatever moves the view, flights and time: the way from the Big Bang to now, and from the whole universe down to the satellite view. With a tool that plays on the page like a visitor | |
| [deep-space.md](deep-space.md) | All that lies beyond the planets: the web of galaxies, galaxies and stars by name, our own galaxy | The stars of our night sky: 226 |
| [planets.md](planets.md) | How the Sun, the planets and their moons look, from far away and close by | |
| [time-and-the-old-earth.md](time-and-the-old-earth.md) | The ages of the Earth from its birth on, and what is left to bring over from the owner's earlier repository | |
| [the-real-earth.md](the-real-earth.md) | The Earth as it is seen from space: its map, its seas, its seasons and its ice ages | Mountains for the lands of deep time, and the speed on a real chip: not begun |
| [the-past.md](the-past.md) | The past of the Earth and of New York: how it is made, run and checked, and where its data came from | |
| [typical-ground.md](typical-ground.md) | How any place on any date gets its ground, and in which order that work goes on | |
| [the-core-and-made-ground.md](the-core-and-made-ground.md) | The brain and the plan of the engine, the proof of a zoom, and ground that the visitor's own machine makes | |
| [adding-to-made-ground.md](adding-to-made-ground.md) | How to put fields, streets, houses and hedges on that ground | |
| [near-ground.md](near-ground.md) | The looks of natural ground, such as ice and the floor of a wood, and the drawn city | |
| [plants-and-crowds.md](plants-and-crowds.md) | Trees and all other plants, cars, boats, street lamps and people | |
| [fields-by-rule.md](fields-by-rule.md) | Fields, lanes and villages by rule, and the list of what is missing | |
| [typical-towns.md](typical-towns.md) | The streets and houses of a town at any place and any date | |
| [how-little-data.md](how-little-data.md) | The owner's research question, how little the Earth needs: the answer so far, and what is only estimated | |
| [new-york.md](new-york.md) | New York from the satellite view down to a material: what works, what comes next, and scripts that draw any of its places without a graphics chip | |
| [look-of-new-york.md](look-of-new-york.md) | How the houses, the streets, the light, the themes and the year are drawn | |
| [new-york-pack.md](new-york-pack.md) | The pack with all five boroughs since 1624: how it is made, put up and changed, and where its recipe came from | |
| [into-matter.md](into-matter.md) | The ways from a surface down to its atoms, for each material | Ways of their own for ice, sea, rock and brick: 197 |
