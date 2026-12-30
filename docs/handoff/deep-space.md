# Handing on: deep space

Written on 29 December 2026, for an agent that has nothing but this repository. It covers all that lies beyond the planets, from the Big Bang to today: the whole universe, the web of galaxies, the galaxies and stars that have names, our own galaxy, and the stars, rocks and comets round the Sun. [Change 17](../changes/0017-deep-space.md) is its page among the changes, and [D-0120](../decisions/0120-swarms-and-clouds-by-rule.md) the first of its notes.

## See it

Open `https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&style=ink&follows=body&stars=116,40&` with one of these behind it. The wheel then leads on, up and down.

| Behind it | You should find |
|---|---|
| `chosen=block:cosmos/universe&width=1.1e27&date=9761,0` | All that can be seen, as one ball of galaxies |
| `chosen=block:cosmos/universe&width=1e25&date=9761,0` | The web: threads of blue gas, warm knots, dark empty places |
| `chosen=block:cosmos/universe&width=5e23&date=-5035562553735,0` | The glow, 100,000 years after the Big Bang |
| `chosen=block:cosmos/universe&width=3e24&date=-4962550577985,0` | The first stars, 200 million years after it, in threads of orange gas |
| `chosen=block:cosmos/virgo-cluster&width=2e23&date=9761,0` | The nearest great cluster of galaxies, with five names in it |
| `chosen=block:cosmos/whirlpool&width=1.6e21&date=9761,0` | Two galaxies side by side, one with two great arms |
| `chosen=block:cosmos/milky-way&width=1.8e21&date=9761,0` | Our galaxy, with a ring round the place of the Sun |
| `chosen=block:cosmos/near-stars&width=2e17&date=9761,0` | The stellar neighbourhood and the named systems in it |
| `chosen=block:cosmos/sirius&width=1e13&date=9761,0` | Two stars that go round each other |
| `chosen=block:cosmos/solar-system&width=2e16&date=9761,0` | The cloud of comets. At `width=2e13` it is the belts of rocks and ice, and the planets |
| `chosen=block:cosmos/earth&width=9e8&date=9862,0`, with `stars=167.6,0` in the place of `stars=116,40` | Orion, behind the Earth |
| The same with `stars=-93.5,-55.9` | The Big Dipper |

`width` is in metres. `date` is in days since 1 January 2000, and the Big Bang is day -5035599077985.

## The same journey through time

The [sky release](../../content/cosmos/release.yaml) chooses when destinations open. Before the Milky Way begins, turn the whole universe and change the date. Its size follows the [dated expansion curve](../log/2026-12-29-one-universe.md). A later galaxy opens at its own start, including within a cluster. Rewind from M87 and it waits first in Virgo and then in the whole. A new shared link can carry the waiting destination and its width. Advance time to return at the new date, or choose another destination to let it go. Named systems such as Sirius are destinations. Individual stars light the scene. An old link to the Sun opens the Solar System with an explanation. See [D-0289](../decisions/0289-sharing-a-waiting-destination.md) and [how to save a visit](../log/2026-12-30-waiting-destinations.md).

Open [the arms](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/milky-way&follows=body&stars=20,44&width=5.7e20&date=0,0&style=ink) and [the young disc](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/milky-way&follows=body&stars=20,25&width=5.5e20&date=-3652425730485,0&style=ink). Look for the [thin lanes](../log/2026-12-29-galactic-dust.md) only once the arms form. Watch a bright patch while turning the disc. Stars should remain in the same patch when a cell crosses the edge of the picture. For a return to the ground, [the visit test](../../tests/content/navigation.test.ts) goes from a point on a plate to the time before the galaxy and back.

## Follow a forming web

In [the universe recipe](../../content/cosmos/universe.yaml) every scale has a faint gas, a luminous gas and two stellar populations. Give all four the same seed, dimensions and `gathering` dates. Change `there` separately for each population. A smaller structure can form earlier. The [rule](../decisions/0288-gathering-web.md) carries a point towards a sheet, then a thread and along it. It does the same calculation at a given date, however the visitor got there.

For a prepared glowing volume, start with [the first light](../../content/cosmos/first-light.json). Its grid is in space. The [sampling convention](../../contract/fields.ts) and [physical assumptions](../log/2026-12-30-one-sky.md) matter when replacing it. Inspect a cloud by rotating it during a pause, just before a key and just after it. Check both the glow and what another date leaves in the same buffer slot.

## How it works

1. **A recipe says what a crowd of stars is like, and never where each star is.** It gives a seed, a count, a shape in space, and how bright and how hot its members are. A place follows from three numbers between 0 and 1, and those from the seed. So nothing about a star is loaded or sent.
2. **The cook hands the rule on.** It checks the recipe, works out how far a thing reaches and how bright it is from far off, and writes all of it into the *outside* of the thing: the page that says what it looks like from without.
3. **The brain cuts each crowd into cells of up to 512 members,** by how bright they are and where they lie. For each picture it names the cells that can show, where they lie on that date, and how bright the picture is as a whole. That is some thousand cells, and no more for a galaxy of 10¹¹ stars than for a cluster.
4. **The chip lays the members out anew for each picture,** by the same rule in its own language. A test holds the two against each other.
5. **Gas and dust are clouds.** A line of sight goes through them in steps, at half of the size of the picture. The threads of the web are worked out once, into two cubes.
6. **The real stars of our night sky are a list.** A `catalogue` has a row for each light that somebody has found: its place, its way through space, its light and its colour. Ours has 5,061, on one page of 75 KiB, all that an eye sees from the Earth. The stars by rule that would look as bright from there make way for them.
7. **The first disc gathers in groups.** Its [assembly history](../decisions/0290-a-disc-gathers.md) moves light through compact groups and elongated debris. Try the Milky Way 12 billion years ago at a width of 2.5 × 10²⁰ metres. Turn it edge on and follow a knot toward the centre. The geometry is illustrative. In the mature disc, compare a dusty line of sight with the same arm seen from the other side. The point pass uses the smooth columns of the broad dust and the spiral lanes. Fine variations stay in the glow.

All of this knows kinds alone. The numbers of our own world stand in `content/cosmos`.

## Where it is

| What | Files |
|---|---|
| The lights of a list | `contract/catalogues.ts`, `catalogue-page.ts`, `cook/outside/catalogues.ts`, `engine/brain/catalogues.ts`, `engine/stages/space/listed.ts` |
| The rule: seeds, shapes, spreads, webs, light, arms | `contract/seeds.ts`, `laws.ts`, `members.ts`, `crowds.ts`, `shapes.ts`, `spreads.ts`, `webs.ts`, `swarms.ts`, `clouds.ts`, `light.ts` |
| What the cook makes of it | `cook/outside/` |
| Which cells show, and how bright a picture is | `engine/brain/strewn.ts`, `cells.ts`, `exposure.ts`, `gas.ts`, `specks.ts`, `space.ts` |
| How much room there is on the chip | `engine/plan/space.ts` and [limits.md](../limits.md#what-a-picture-of-deep-space-holds) |
| The stage | `engine/stages/space/`. `members.wgsl` lays out, `stars.wgsl` and `seen.wgsl` draw points and small discs, `glow.wgsl` and `arms.wgsl` a galaxy, `gas.wgsl` and `threads.wgsl` the web |
| The recipes | `content/cosmos/`: `universe`, `milky-way`, `neighbours`, `far-galaxies`, `near-stars`, `nearest-stars`, `night-sky`, `small-worlds`. [`tools/stars`](../../tools/stars/README.md) writes `night-sky.json` |
| The slow and obvious way to the same answer | `tests/oracles/strewn.ts`, `webs.ts`, `light.ts`, `growth.ts` |

| Note | What it decides |
|---|---|
| [D-0120](../decisions/0120-swarms-and-clouds-by-rule.md) | What a swarm and a cloud are, and where each member lies |
| [D-0121](../decisions/0121-how-deep-space-is-drawn.md) | How they are drawn: one brightness for a picture, cells, points, discs, glow |
| [D-0122](../decisions/0122-the-gas-of-a-web.md), [D-0123](../decisions/0123-the-gas-of-a-web-is-one-cloud.md) | The gas of the web, and its threads that are worked out once |
| [D-0124](../decisions/0124-a-web-goes-out-quietly.md) | How one web hands over to the next, finer one |
| [D-0125](../decisions/0125-few-bright-and-very-many-faint.md) | Few bright galaxies and very many faint ones |
| [D-0126](../decisions/0126-small-worlds-are-points-that-light-nothing.md) | Rocks and comets: points that light nothing |
| [D-0127](../decisions/0127-stars-one-can-fly-to.md) | Stars with names, pairs of stars, and for how long names stay |
| [D-0128](../decisions/0128-a-galaxy-far-off-is-one-small-disc.md) | Galaxies with names, and how one becomes a small disc from far off |
| [D-0256](../decisions/0256-lights-found-one-by-one.md) | Lights that stand in a list, such as the stars that an eye sees, and who makes way for them |
| [D-0290](../decisions/0290-a-disc-gathers.md) | How a disc assembles and how its dust affects the stars seen one by one |

## Next, in the order in which I would do it

1. **More bright stars in the sky, and systems to visit.** Betelgeuse, Rigel, Antares, Deneb, Polaris, and the Pleiades as a cluster. A star is a recipe of 25 lines, as in `nearest-stars.yaml`. Take its row out of the catalogue, or it stands there twice: add its number to `OF_THEIR_OWN` in `tools/stars/stars.py` and run that again.
2. **Check the cost of laying out the stars.** The [turn and rise](../log/2026-12-29-turning-round-a-forming-star.md) and [the count](../log/2026-12-29-counting-visible-stars.md) changed when the chip calculates a position and how it counts visible members. Compare the same turns on the two reference laptops.
3. **Names for the shapes in the sky.** Lines that join the stars of Orion or the Big Dipper, as a layer that can be shown.
4. **Better distances.** Those of the catalogue are from before the satellites Hipparcos and Gaia, and one star in three is off by more than half. The directions, the brightness and the colours are right all the same.
5. **Planets of other stars.** Nothing goes round any star but the Sun and the pairs.
6. **What lies beyond.** Outside of the ball of all that can be seen, the page is dark. The design asks for a labelled diagram there, with a ring for each age.

A star seen as a point can miss the effects of a small dust knot. A thing that shows as a point is a small white square on the first dates after the Big Bang, and at 116 billion light-years across. The Sombrero lacks the inner rim of its dust. M87 lacks its jet. A two-armed gas pattern can give the unresolved disc a bar. A recipe cannot yet specify an independent bar ([contract-gaps.md](../contract-gaps.md)).

## How to check a change

| After a change of | Run |
|---|---|
| A recipe | `npm run check -- content/cosmos`, then `npm test -- tests/content` |
| The rule | `npm test -- tests/contract tests/brain/space.test.ts tests/brain/cells.test.ts` and `npm test -- tests/gpu/space.chip.test.ts`, which holds the chip against the oracle. That takes some minutes |
| The stage | The same chip test, and then the photographs: `npm run verify pictures` |
| The list of stars | `npm test -- tests/content/night-sky.test.ts`, which holds the sky against 57 of the brightest stars, those of Orion and the Big Dipper among them |
| Anything here | Look at it. The numbers were right many times while the picture was ugly |

**To look at it without a graphics chip,** take `npm run stills`. It draws any links out of a folder of recipes into pictures, in some ten seconds each, without building the page. A file with many links by name is quicker than many runs:

```
npm run stills -- content/cosmos "chosen=block:cosmos/milky-way&width=1.8e21" --size 960x640 --into /tmp/stills
```

A cook of `content/cosmos` takes some minutes, and nearly all of it goes to New York and to the maps of the planets. For work on space, cook a folder without them. That takes some ten seconds:

```
mkdir -p /tmp/sky
(cd content/cosmos && cp universe.yaml milky-way.yaml neighbours.yaml far-galaxies.yaml near-stars.yaml nearest-stars.yaml small-worlds.yaml solar-system.yaml birth.yaml saturn-rings.yaml uranus-rings.yaml materials.yaml matter-of-space.yaml night-sky.json /tmp/sky)
sed 's/, content\/new-york//' content/cosmos/release.yaml > /tmp/sky/release.yaml
npm run stills -- /tmp/sky "chosen=block:cosmos/milky-way&width=1.8e21" --into /tmp/stills
```

## What to know before you touch it

- **One brightness holds for a whole picture.** It is found from the stars that would show. So a new crowd can make everything else darker, far away from where it is. `engine/brain/exposure.ts` says what counts: a crowd that melts counts for less, and rocks and comets for nothing.
- **Nothing may come or go in one picture.** `tests/brain/space.test.ts` and `tests/brain/brightness.test.ts` walk through zooms and dates and hold the light of each picture against that of the one before. If they fail, make the change slower. Do not raise the step.
- **A real chip gives no number where the software chip still gives one,** and a pixel without a number is black. That was so with `tanh` of 45 and more, and the language promises nothing for `atan2` of two zeros. So hold down what goes into `tanh`, and add 1e-9 to the second number of `atan2`, as all of ours do. `tools/verify/chips.ts` looks for the first of the two, and not yet for the second.
- **The angle `stars` is measured along the chosen thing's own leaned axes.** To look towards a direction with the parts x, y and z along them, take `atan2(-y, -x)` and `asin(-z)`, in degrees.
- **A page of facts holds the whole way from the universe down to its thing.** So each swarm that is given to the universe or to our galaxy is carried by every page. The largest is 170 of 256 KiB.
- **A child may not begin before its parent,** and no date may lie after the present of the release.
- **The software chip is slow.** Run no two files of chip tests side by side. `tests/draw/first.chip.test.ts` alone needs most of a machine.

## What did not work

- **An ink look for space.** The owner asked for what looks awesome and never childish (R44). So space has the light of a camera, and no lines.
- **Gas of the web as many small wisps.** They were soft bands beside the galaxies. One cloud that knows its threads took their place (D-0123).
- **Each galaxy as bright as the next.** It looked like confetti on a real screen (D-0125).
- **The lists of stars in OpenSpace.** Its code is free to use, and its data is not. The catalogue comes from the package Hoshi Stars (MIT), which holds the Yale Bright Star Catalogue.
- **Reaching the sources from the cloud.** VizieR and the hosts of NASA are closed to a machine there. npm, PyPI, Zenodo and the Harvard Dataverse are open.
