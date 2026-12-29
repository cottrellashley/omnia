# Change 0022: Bring in what is open

- Milestone: 1, for the one slice from the Big Bang to a street of New York
- Needs: nothing
- Needs the owner: only to upload the pack of New York, once 214 is in ([open-questions.md](../open-questions.md))
- Gates it moves: none by itself

## Why

On 29 December 2026 some 20 agents built side by side, and each had to be ready to stop at any moment. All that they know stands in [the handover pages](../handoff/README.md), and those are in `main`. Some of the pages tell of work that still lies on a branch. This page says which work that is, and where it lies. **It is the first thing to do for whoever comes next.** The work is finished or nearly so, and the longer a branch waits, the harder it gets to join.

[GitHub](https://github.com/cottrellashley/omnia/pulls) says which of these are still open. Nobody has to mend this page when one goes in.

## Build

For each one that is still open:

1. Join the newest `main` into its branch. `git merge-tree --write-tree --name-only origin/main origin/<branch>` names the files that clash, before you begin. Both sides are meant to stay: read the handover page of the topic before you choose.
2. Run the checks, or let GitHub run them. Look at each photograph that has changed.
3. Merge it once it is green: `npm run merge -- 214 --wait`.

214 goes first, because the pack of New York rests on it. 220 goes in before 221. After that the order is free, and the larger one of two that clash goes first.

### 214: the past of New York from afar

[Pull request 214](https://github.com/cottrellashley/omnia/pull/214), branch `claude/project-thread-f49n7s`. The largest things of a place come first, so the past of the city shows from far away. [The page about the pack](../handoff/new-york-pack.md) tells of it. The pack of New York that the owner is to upload fits `main` only with this in it, and with one more small pull request that holds the key of the pack. It brings `tests/cook/packs-memory.test.ts`.

### 220: old lands in the colours of their climate

[Pull request 220](https://github.com/cottrellashley/omnia/pull/220), branch `claude/project-thread-clxsan`. Climate has a page of its own that the engine reads, and the day of the great blow, 66 million years ago, can be followed. [Time and the old Earth](../handoff/time-and-the-old-earth.md) tells of it. Among others it brings `content/cosmos/great-blow.yaml`, `contract/climate-page.ts`, `cook/outside/climate.ts`, `engine/brain/climate.ts`, `kit/shaders/climate.wgsl`, `tests/brain/climate.test.ts`, `tests/content/great-blow.test.ts`, `tests/contract/climate-page.test.ts`, `tests/cook/climate.test.ts` and `tests/kit/climate.chip.test.ts`.

### 221: ground for every place at every date

[Pull request 221](https://github.com/cottrellashley/omnia/pull/221), branch `claude/project-thread-vqwm65`. The visitor's own machine makes the ground wherever no recipe tells of a place. [The core and made ground](../handoff/the-core-and-made-ground.md) and [adding to made ground](../handoff/adding-to-made-ground.md) tell of it. It goes in after 220. Among others it brings `contract/made.ts`, `cook/outside/typical.ts`, `engine/brain/made-ground.ts`, `engine/brain/made-here.ts`, `engine/brain/shown.ts`, `engine/load/fetcher/making.ts`, `kit/templates/typical/here.ts`, `kit/templates/typical/page.ts`, `kit/templates/typical/placed.ts`, `tests/brain/made-ground.test.ts`, `tests/contract/made.test.ts`, `tests/draw/hills.chip.test.ts` and `tools/prove/look.ts`.

### 195: roofs from a plane, and the year

[Pull request 195](https://github.com/cottrellashley/omnia/pull/195), branch `claude/project-thread-4kl11r`. A block shows the roofs of its houses, trees and lawns go through the year, and the streets of a dark past have no lamps. [How New York is drawn](../handoff/look-of-new-york.md) tells of it. Among others it brings `engine/brain/season.ts`, `engine/brain/year.ts`, `kit/looks/rows.wgsl`, `kit/templates/building/rows.ts`, `tests/brain/year.test.ts`, `tests/kit/building/rows.test.ts` and `tests/kit/rows.chip.test.ts`.

### 215: fifteen natural grounds

[Pull request 215](https://github.com/cottrellashley/omnia/pull/215), branch `claude/project-thread-m1j4ic`. Ice, dunes, bare rock, mud, tundra, a bog, the floor of a wood and others each have something new at every zoom. The section [Natural ground](../look.md#natural-ground) and its pictures are here already. [The ground from close by](../handoff/near-ground.md) tells of it. Among others it brings `engine/shared/prints.ts`, `kit/looks/wilds/shared.wgsl`, `kit/looks/wilds/wild-grass.wgsl`, `kit/shaders/printed.wgsl`, `kit/shaders/prints.wgsl`, `tests/draw/wilds.chip.test.ts`, `tests/draw/wilds/sheet.ts`, `tests/kit/prints.chip.test.ts`, `tests/kit/wilds.chip.test.ts`, `tests/kit/wilds/m1/weigh.ts`, `tests/kit/wilds/sheet.ts`, `tests/oracles/split.ts` and `tools/gather/calm.py`.

### 228: what a ground is made of

[Pull request 228](https://github.com/cottrellashley/omnia/pull/228), branch `claude/project-thread-gkcc4p`. Blades of grass, stones in the tar and gravel on the roofs show from about 8 m across on. [New York](../handoff/new-york.md) tells of it. It holds all of 195 and 215, so with it those two are in as well. Among others it brings `kit/looks/grounds-close.wgsl` and `tests/kit/grounds.chip.test.ts`.

### 197: every place leads down to its atoms

[Pull request 197](https://github.com/cottrellashley/omnia/pull/197), branch `claude/project-thread-297prg`. Ice, sea, rock and brick have ways of their own, and so has the bare Earth. [The ways into matter](../handoff/into-matter.md) tells of it. `npm run way` comes with it. Among others it brings `content/cosmos/ground-of-today.json`, `content/matter/brick-within.yaml`, `content/matter/ice-deep.yaml`, `content/matter/rock-deep.yaml`, `content/matter/rock.yaml`, `content/matter/sea-deep.yaml`, `content/matter/sea-water.yaml`, `engine/brain/made-of.ts`, `kit/looks/matter/crystal-face.wgsl`, `kit/looks/matter/gneiss.wgsl`, `kit/looks/matter/kiln.wgsl`, `kit/looks/matter/shell.wgsl`, `kit/looks/matter/zircon.wgsl`, `kit/templates/solid/faces.ts`, `tests/brain/made-of.test.ts`, `tests/content/made-of.test.ts`, `tests/kit/looks/matter.test.ts`, `tests/kit/solid/faces.test.ts`, `tests/oracles/made-of.ts` and `tools/matter/rock/make.py`.

### 204: the glow of the young universe, and towns on the globe

[Pull request 204](https://github.com/cottrellashley/omnia/pull/204), branch `claude/project-thread-vizxk8`. The glow leads down into what it is made of, and the globe names the first towns. [The format](../handoff/the-format.md) tells of it, and [typical towns](../handoff/typical-towns.md) of what comes next on the same branch. Among others it brings `content/matter/space.yaml`, `contract/filled.ts`, `tests/contract/bad/filled.yaml`, `tests/cook/content-of-space.test.ts` and `tests/draw/glow.chip.test.ts`.

### 213: the sea and the ice ages of the real Earth

[Pull request 213](https://github.com/cottrellashley/omnia/pull/213), branch `claude/project-thread-zzs32w`. The sea tells how deep and how clear it is, and the ice of 3.3 million years comes and goes on the true map. [The real Earth](../handoff/the-real-earth.md) tells of it. Its row for `tools/earth` stands in [plan.md](../plan.md) already, so take the table as it is in `main` and run `npm run tables`. It brings `tools/earth/weigh.py`.

### 216: no pause above a street

[Pull request 216](https://github.com/cottrellashley/omnia/pull/216), branch `claude/project-thread-ndfxeo`. The inside of a wall is there in time, and the browser is given one shader at a time. [How fast Omnia is](../handoff/speed.md) tells of it. Among others it brings `tests/models/chip.ts` and `tests/models/thread.ts`.

### 222: old coasts with bays and capes

[Pull request 222](https://github.com/cottrellashley/omnia/pull/222), branch `claude/project-thread-gsiwh0`. The lands of long ago no longer look cut out of paper. [Hunting for details](../handoff/details.md) tells of it. It brings `tools/film/shots.ts`.

### 226: the real stars of our night sky

[Pull request 226](https://github.com/cottrellashley/omnia/pull/226), branch `claude/project-thread-c4q3eg`. The stars that an eye can see stand at their true places and make the true constellations. [Deep space](../handoff/deep-space.md) tells of it. Among others it brings `content/cosmos/night-sky.json`, `contract/catalogue-page.ts`, `contract/catalogues.ts`, `cook/outside/catalogues.ts`, `engine/brain/catalogues.ts`, `engine/stages/space/listed.ts`, `tests/brain/catalogues.test.ts`, `tests/content/night-sky.test.ts`, `tests/contract/bad/catalogues.yaml`, `tests/contract/catalogues.test.ts` and `tools/stars/stars.py`.

### The plants of every place and age

No pull request yet, branch `claude/project-thread-vxcsu1`. 31 plants with 19 looks, from the first land plants to those of today. [Plants and crowds](../handoff/plants-and-crowds.md) tells of it. Among others it brings `content/cosmos/plants.yaml`, `kit/looks/plants.ts`, `kit/shaders/outlines.wgsl`, `kit/shaders/plants.ts`, `kit/shaders/sprays.wgsl`, `kit/templates/crowd/sprays.ts`, `tests/cook/low-plants.test.ts`, `tests/draw/plants.chip.test.ts` and `tests/kit/crowd/plants.test.ts`.

### Fields, lanes and villages by rule

No pull request yet, branch `claude/project-thread-2k6fq1`. It stands on 215 and 221, and holds both. [Fields by rule](../handoff/fields-by-rule.md) tells of it. It is not finished, and its page has the list of what is missing. Among others it brings `contract/land.ts`, `kit/looks/worked.wgsl`, `kit/templates/typical/land/here.ts`, `kit/templates/typical/land/laid.ts`, `tests/brain/made-land.test.ts`, `tests/contract/land.test.ts` and `tests/kit/made/land.test.ts`.

## Tests

Each branch brings its own. After each merge look at the public page, and go over the width and the date that the branch changed.

## Done when

- None of the pull requests above is open, and the two branches without one are in `main` or given up in words.
- This page is deleted, with its line in [README.md](README.md). From then on the check of the links proves that every file which a handover page names is really there.

## Do not

- Do not copy a piece out of a branch by hand. Join the whole branch, or its tests and its reasons stay behind.
- Do not raise a mark to get a check green.
- Do not begin anything new that touches the same files before these are in.

## Read first

[The front page of the handover](../handoff/README.md), and [main and the public page](../handoff/main-and-the-site.md), which says how the checks, the merging and the public page behave.
