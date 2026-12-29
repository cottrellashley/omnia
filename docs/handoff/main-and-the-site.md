# Handing on: `main` and the public page

Written on 29 December 2026, for an agent that has nothing but this repository. [AGENTS.md](../../AGENTS.md) has the rules, and [CONTRIBUTING.md](../../CONTRIBUTING.md) tells how the checks and the merging work. This page tells what they do not.

## Is all well?

Look at these three after every larger merge.

1. **`main` is green.** The run called "verify" does everything there, also what a pull request leaves out. One run goes to its end and those between are dropped, so what turns it red may have come with any merge since the last green one. The run called "published" opens the public page as a visitor would.

   ```
   gh api 'repos/cottrellashley/omnia/actions/runs?branch=main&per_page=6' --jq '.workflow_runs[] | [.id,.name,.head_sha[0:7],.status,.conclusion] | @tsv'
   ```

2. **The public page is on that version,** some five minutes after a merge. In the answer `engine` is the commit, and `worlds` names the worlds that were cooked with it.

   ```
   curl -s https://omnia-zeta-six.vercel.app/omnia/ | grep -o '<meta name="[a-z]*" content="[^"]*"'
   ```

3. **The way looks right in a real Chrome** with a graphics chip. The checks draw on a software chip, and some faults show on a real one alone. The table below names what to open. If the machine is the owner's, open nothing there that shows or takes the focus while they use it.

| Open `https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&style=ink&` with this behind it | You should find |
|---|---|
| Nothing at all: the plain address | The Earth with New York under the eye. The names beside the rings come in last, after ten seconds or so |
| `chosen=block:cosmos/universe&follows=body&stars=116,40&width=1.1e27&date=9761,0` | The web of galaxies. Press play from the first date, and the whole of time runs in a few minutes, with no black stretch |
| `chosen=block:cosmos/earth&follows=body&stars=116.241,40.7226&ground=-74.004,40.7226&width=200000&date=9761,68400000000000` | The coast round New York by day. With 14400000000000 it is midnight, and the lamps shine |
| `chosen=block:new-york/town&follows=place&stars=116.241,40.7226&ground=-74.0125,40.7085&width=1500&date=9761,68400000000000` | The towers of the Financial District |
| The same with `ground=-74.0445,40.6892&width=260&height=40` | The Statue of Liberty |
| The same with `ground=-74.0023,40.7231&width=300`, and then the wheel | A street of SoHo, one wall, one brick, and what that is made of, down to the protons |
| The same with `width=8&date=-142628,68400000000000`, and then the wheel | The wood of 1609, one leaf, and its cells |

**Without a graphics chip** the page can be looked at as well, only slowly: a view takes one to four minutes. Cook our universe once (`node cook/cook.ts content/cosmos`, some five minutes), lay it where the page looks for it (`mkdir -p dist && ln -sfn ../cooked dist/worlds`), and run `node tools/film/play.ts <plan> --software --into film/places`. [places.plan.json.txt](tools/places.plan.json.txt) is such a plan, with nine places from the universe down to the inside of sea ice. Each of its steps puts a link into the address and waits until the page has come there. They were looked at on 29 December with everything of that day in, and were right.

In a link the date is the number of days since 1 January 2000, and then the nanoseconds since midnight in Greenwich. `stars` is always needed. A fault that is no fault: the houses of the town stand from 2025 on, until its [large pack](../../CONTRIBUTING.md#a-whole-city-in-a-pack) is online.

## When `main` is red

`docs/handoff/tools/github.sh.txt` holds a line that says what failed in a run. Then mend it forward if the mend is small and clear. If it is not, take the merge back on a branch (`git revert -m 1 <merge>`), open a pull request, and bring the change in again with its mend.

| What you see | What it was |
|---|---|
| `tests/draw/cost.chip.test.ts` | The globe got too heavy. The marks in `tests/draw/marks.json` come from the day on which the owner liked the speed, so nobody raises them. Some of GitHub's machines read a fifth more than others for the same code, so it may turn red on one run and not on the next. That is no luck to wait for: the globe is too near its limit. [Lighter shaders](lighter-shaders.md) says where its time goes and how to find out. The test stops at its first reading that is light enough, so its number cannot tell two versions apart |
| `tests/draw/by-spot.chip.test.ts`, 2 against 1 | A pixel came out one step darker, because a map lay at another place on the chip. Look at the picture before you call it that |
| A photograph differs | The page of the run keeps the old one and the new one. If the change was meant, `npm run approve` |
| The names of the cooked pages differ, or a page is over its limit | Two changes that were green alone met on `main`. A page over its limit takes the whole universe off the site: see below |
| `planted-faults`, "No fault was planted", with a fault of the types in `<folder>/built.js` | `.gitignore` names a new folder, and `exclude` in `tsconfig.json` does not. Better keep such files in `film/` or `cooked/`, which are left out already. A change of `tsconfig.json` makes all checks run in full |
| `tests/cook/commands.test.ts`, the words about a look that the kit does not have | A new look has a name that is near to the one that the test makes up, so `check` offers it as well. Mend the words in the test |
| A share ends as "cancelled" after 20 minutes, and no test failed | Look at the times of its steps: `gh api repos/cottrellashley/omnia/actions/jobs/<job>`. On 29 December four shares did nothing but fetch the repository, because the connection stood still, for 16 to 20 minutes. Git gives up after a minute now, and that did not catch the last two of them. So each fetch has 2 minutes, and then a second step tries again. If the tests themselves took so long, cut the share in two in `tools/verify/shares.ts` |
| "Hook timed out in 60000ms", on one run and not on the next | What comes before a test cooks a small world, and the machine was slow. A whole one takes some 25 seconds. The time that a `describe` is given does not count for that. Where the test does not look at the maps, cook `coarser(world, 4)`, which takes 3. Where a second world differs little from the first, hand the first over as `before` |
| `planted-faults`, on your own machine alone | The test copies the repository. It fails in a worktree whose `node_modules` is a link |

## When many pull requests wait at once

GitHub runs 20 jobs at a time for the whole repository, and each pull request has eleven. So on a busy night a push waits for half an hour and more, and every push begins anew.

- **Let them go in as a chain.** Each joins the branch of the one before as soon as that is pushed, and does not wait for its checks. So nobody solves a clash twice, all checks run side by side, and whoever is green goes in. The last four of 29 December went in like that.
- **Or let one branch hold the others.** If several finished pull requests clash with each other, join all of them into one, solve the clashes there, and push once. When that one goes in, GitHub closes the others as merged. Until then merge none of the others by itself.
- The reason for that last line: GitHub calls a pull request unmergeable, though Git joins it without a clash, as soon as the two have two last commits in common (`git merge-base --all origin/main <branch>` names both). That happens when a branch was joined into it and goes into `main` by itself as well. Then join `main` once, and push.
- **A push whose last commit says `[skip ci]` has no checks at all,** and GitHub shows such a pull request as "clean". That is not green.
- Try a join before you push it: `git merge-tree --write-tree --name-only origin/main origin/<branch>` names each file that clashes, and changes nothing.
- A page or a note that lies on two branches joins without a clash only if it is the same in both, byte for byte, and just as executable.

## How the page is published

The project is `omnia` in the Vercel team `human-knowledge-project`. `vercel.json` says how it is built: `npm run build` makes the pages and cooks our universe and both tiny worlds beside them. That takes three to four minutes, nearly all of it the cook. Every push to `main` is built and goes online by itself. If our universe cannot be cooked, the build fails and the page that is online stays.

**To go back a version:** in Vercel, open Deployments, choose the last good one that was built from `main`, and take "Instant Rollback". `vercel rollback <address of that deployment>` does the same. It takes seconds. **From then on new versions no longer go online by themselves.** Once `main` is mended, promote its newest deployment (`vercel promote <address>`), and the link follows `main` again. This was done on 29 December 2026: the page had no universe from 02:35 to 02:48 UTC, and stood on an older version until 03:50.

**`NO PACK` in the log of a build is no fault.** The page then shows the smaller piece of New York that lies in `content/new-york`.

**A missing file is remembered.** The host answers for `/assets/` and for the pages of a world with the words "keep this for a year", also where it has no such file. So a browser that asked in the wrong second keeps that answer, and loading the page again does not help. That happens to whoever opens the page while a version goes online, or while one is taken back. The engine asks the host itself before it believes that a page of a world is missing (`engine/load/fetcher/source.ts`). A page whose code did not come asks for that once more at the host and opens again by itself, four times at most (`OPENS_AGAIN` in `tools/build/site.ts`). One thing is left: while a version is taken back, a browser may keep a page of the older directory under the newer revision. Then parts of the world stay coarse in that browser until the world changes again. Emptying its cache helps.

## How near the pages are to their limits

As cooked on 29 December 2026 at 03:37 UTC. `npm run cook -- content/cosmos` says what each kind of page weighs.

| Page | Largest | Limit | What fills it |
|---|---|---|---|
| Facts of one thing | 170 KiB (the Moon) | 256 KiB, unpacked | Each holds the whole way from the universe down to the thing. The Earth alone is 96 KiB of that, with its 25 maps |
| The root | 156 KiB | 256 KiB, unpacked | The same way, for the first view |
| The coarse look of a map by dates | 108 KiB | 128 KiB, packed | It is cut by dates |
| A sample of matter | 104 KiB | 128 KiB, packed | Its pieces and dots |

So every map, crowd or ground that is given to the Earth itself is carried by all 113 things at once, and there is room for some 85 KiB more. What lies on the Earth as a thing of its own costs nothing of that.

## What two changes can break together, though each is green

- Two pictures that are compared need the same beat of living water: `window.beat`, `Parts.loops` and `openEngine({ isStill })`.
- Whoever puts another share on the light of clouds and swarms multiplies it with `lit` in `engine/brain/exposure.ts`.
- Whoever adds a kind of page to `engine/brain/ahead.ts` gives it an even part of its own ([D-0160](../decisions/0160-the-order-of-loading-in-parts.md)).
- A test whose pictures look straight down takes `seenFromAbove` from `tests/draw/straight.ts`, because the eye leans back over a ground.
- A town has no ball of its own. Whoever asks for the ball in the middle takes `centreOf`, which names the body that the town stands on.
- Nothing goes round evenly, because an orbit may be stretched. Look for a date on a round step by step.

## Faults that are known and not mended

Seen on the public page on 29 December 2026, unless another place is named.

| Where | What |
|---|---|
| A wall of SoHo, 19 to 43 cm wide | The upright joints between the bricks are dark blue |
| The leaf of 1609, 1.6 cm wide | A square patch with hard edges stands out before its cells open |
| Behind the Earth, 20,000 years, 250 million and 4.46 billion years ago | The band of our galaxy looks like straight, upright rays |
| 250 million years ago, 15° E and 6 to 10° N | A straight edge in the sea, where one piece of crust ends. The coasts of that age have corners |
| Liberty Island in 1870 | A bare meadow. Fort Wood stood there since 1811 |
| New York from 21,700 BC on, for some thousand years | From 20 km up the ice still lies on it, and from 2 km it is gone and its lake is there. Close by the date follows a paper on New York. From above the ice of the whole world goes by one number for each date, and that falls later. Before 21,700 BC both show the ice |
| New York before its time, once the large pack is online | The pools of the memorial of 2011 show from 1850 on, the piers of the bridges from 1700 on, and Battery Park City as a pale ghost from 1925 on |
| A link with `follows=place` and a thing in matter | The picture is empty. With `follows=body` it is right |
| A link that somebody types | `1e+23` is refused and `1e23` is not. `style=natural` turns into `style=ink` |
| A window with half a point to each pixel | The glide of the wheel goes half as far |
| The great impact | No flash |
| `npm run check` | It lets through a look that nobody knows, for a line, a cloud, a swarm, a wall or a roof, and two buildings in one place |
| A turned view | What stands on what is worked out four times for each picture that is planned ahead |
| `docs/decisions` | Two notes have the number 0216: a click on a wall, and a host that answers unevenly. Links name the whole file, so they hold. No check looks for two of one number |

**Jumps were looked for in the plans alone,** as `main` stood on 29 December at 03:50 UTC. The way from the whole universe down goes in steps of 3 parts in 100 into 19 things: the universe, our galaxy, Andromeda, the stars nearby, the Solar System, the Sun, every planet but Uranus, the Moon, Io, Pluto, a small world, New York and one of its bricks. Time ran over the universe, the Solar System, our galaxy, the Earth and New York. Nothing jumped that a visitor could see. What changes in one step by itself is a name that comes with its thing, and the light for space, which goes down to nothing between 1,000 and 350 km as the light of the ground takes over. `docs/handoff/tools/jumps` holds what did it, and the top of `server.ts.txt` says how to run it again after a change of the brain.
