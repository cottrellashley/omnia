# Handoff: time, and the old Earth

29 December 2026. For whoever goes on with [change 0021](../changes/0021-the-block-through-time.md), the block through time. It needs nothing but this repository.

The owner's words are R60 and R64 in [requirements.md](../requirements.md): all times at all scales, in this engine, and smooth. One should zoom out, scroll back to an old Earth, and zoom in on its ice, sand, stone, sea or plants.

## What works

| What | Files in `content/cosmos` | Why it is so |
|---|---|---|
| The Solar System of today, and its birth: the cloud, the disc, small worlds, the great impact, the Moon that drifts off, the giants that break step | `solar-system.yaml`, `suns-birth.yaml`, `birth.yaml` | the notes in these files |
| 48 pieces of crust that drift for 1,800 million years, with the lands of each age | `drift.json` | [D-0183](../decisions/0183-a-plate-has-a-new-pole-at-each-date.md) |
| Coasts and shallow seas of the last 540 million years | `old-seas.json` | [D-0188](../decisions/0188-a-layer-that-blends.md) |
| All ice ages, and frozen seas | `old-ice.json`, `ice.json`, `frozen-sea.json` | [D-0187](../decisions/0187-what-grows-may-cover-a-tile-at-once.md) |
| The young Earth: glowing crust, clouds of rock, white cloud, a green sea | the phases of the Earth in `solar-system.yaml` | the log of 29 December |
| How warm and wet it was, by date, on maps that ride with the plates | `climate.json`, made by [tools/climate](../../tools/climate/README.md) | [D-0250](../decisions/0250-the-climate-has-a-page.md), [D-0251](../decisions/0251-old-land-has-the-colours-of-its-climate.md) |
| Named great moments | `happenings.yaml`, `moments.yaml` | the notes in these files |
| New York's place from the last ice to 1624, down to the bubbles in the ice | `content/new-york/before` | [D-0189](../decisions/0189-woods-by-rule.md) |
| How fast time runs for each thing | each `flow` | [D-0027](../decisions/0027-each-thing-has-a-flow-of-time.md), and the end of [time-and-scale.md](../time-and-scale.md) |

[time-and-scale.md](../time-and-scale.md) is the table to work from. It says for each scale and age what there is to see. **Bold** is in the block, all else is still to be written.

### Where the ice meets at the equator

In `old-ice.json` the caps stop 1.5° short of the equator. An outline that cuts a globe into equal halves has no inside. Two strips fill the gap, each 190° long so that their ends overlap. Each strip has a northern and a southern half. At full ice they overlap by 2° and together reach 4° on either side of the equator. At the neighbouring dates of the caps each half narrows to a line at 48°, under its cap, then to a point at the pole. This leaves no line across an open sea. These are drawing choices. Only the dates of the caps are used.

Keep `change: grows` and the same order of corners. A jump cuts open the tropics in one picture. A blend can do the same between distant edges ([D-0188](../decisions/0188-a-layer-that-blends.md)). [The ice tests](../../tests/content/ice.test.ts) follow all three freezes in both directions.

## Half done: the years after the great blow, 66 million years ago

The day itself is in the block, with its rock, its fire and its smoke. The cold years after it and the scar in the ground are not. [time/great-blow](time/great-blow/README.md) says what is left, with all facts and their sources.

## Next, in the order in which I would do it

1. **The great floods of lava**, as layers of the look `cooling crust` that grow and then turn to `bare land`: Siberia 252 million years ago, the middle Atlantic 201, India 66, Ethiopia 30, the Columbia River 17 to 15. Each needs an outline on its plate and two dates.
2. **The Mediterranean dries** 5.96 to 5.33 million years ago, and fills again within a few years.
3. **The older ages of New York's place**, as grounds like those in `content/new-york/before`, carried by the plate `north america` and marked `sure: example`. The section below has their facts.
4. **A check that each named great moment shows something** at its date and place.
5. The weak spots below.

### New York's place before the last ice

| Million years ago | What was there | Coldest and warmest month, rain in a year |
|---|---|---|
| 1,100 to 1,000 | The Grenville mountains. By 750 they are nearly worn away | not known |
| 750 to 540 | Bare worn land | not known |
| 540 to 460 | A warm shallow sea | – |
| 460 to 360 | The Taconic mountains (460 to 450), then the Acadian ones (420 to 400) | 400: 26 °C, 30 °C, 1,170 mm |
| 360 to 300 | Wooded mountains, coal swamps to the west | 320: 20 °C, 24 °C, 1,830 mm |
| 300 to 230 | High mountains as Pangaea closes | 260: 24 °C, 29 °C, 1,830 mm |
| 230 to 174 | A rift valley with lakes, red mud flats and tracks of dinosaurs. Lava 201 million years ago | 240: 28 °C, 35 °C, 1,360 mm. 200: 27 °C, 37 °C, 640 mm |
| 100 to 66 | A flat coast with sand, clay and flowering trees | 100: 12 °C, 27 °C, 1,080 mm. 80: 16 °C, 27 °C, 1,230 mm |
| 52 to 20 | Woods on a coastal plain | 52: 14 °C, 27 °C, 1,260 mm. 20: −2 °C, 25 °C, 1,090 mm |

The dates come from the [geology of the New York region](https://www.usgs.gov/geology-and-ecology-of-national-parks/geology-new-york-region) by the USGS. For the rift lakes look at Olsen and Rainforth (2001), a field guide to the Newark Basin. Look its exact title up. The climate is what `climateAt` in `engine/brain/climate.ts` gives for that spot.

### Weak spots that I know of

- Between the pieces of old ice the edges are round caps, and small sheets begin as round spots.
- Before 540 million years ago nothing tells where seas lay over the lands.
- Old lands have no winter snow, and the ice ages have the climate of today.
- The Sahara of 20 million years ago is drier than finds say.
- As time runs by 100 million years a second at the Solar System, the band of our galaxy sweeps through the picture every 2.3 seconds. That is true, and restless.
- The outlines of a sea say `water` for what one comes to by zooming in. Where a sea leads down into salt water by then, they should say that.

## Still to come over from context-space

The previous project's code stays there. [Omnia has its own reader](pages.md), and [the world of ideas](knowledge.md) belongs in its scope. The potential source material below is on the branch `claude/project-thread-wdtdrm` in `content/`.

- **People, by date and place**: battles, books, countries with their borders, earthquakes, the plague, ship passages, musicians, and people from Italy in America (`content/data`). Omnia has the great moments and, from pull request 218 on, some 8,300 towns. None of the rest is there. It would come as happenings and as thin maps, once there is a scale at which it can be seen.
- **The Moon's heights and lava plains at 15 dates** (`content/fields`), from 4,350 to 3,050 million years ago. Omnia tells its history by looks and by four named moments.
- **The temple of Poseidon and the land of Attica** (`content/assets`), as a second town beside New York. The branches `claude/project-thread-moyns3` and `claude/project-thread-wlupv2` have 47 dated towns round the Mediterranean, and the rule by which such a town is laid out.
- **Wind, waves and grass as forms** (`content/forms`). Omnia has its own by now, so look there first.

What the trial of its block core measured is on `claude/project-thread-vlc1v1`. Take from it that a coarse look for every date is what made time feel smooth. Omnia has that.

## How to run and look at it

`node cook/check.ts content/cosmos` reads all recipes in some 8 seconds. `npm run verify` is the whole check. To look at an old Earth without waiting for New York:

```
node light-before.ts <repository> <folder>     # cooks the block without the town, 2.5 minutes
REPO=<repository> COOKED=<folder> RECIPES=<repository>/cooked/light-recipes/cosmos bash seas-at.sh sheet.png name=1.35e7,-60,25,-66051990-06-01
```

The programs in [time](time/README.md) are kept as they were run. They name folders of the machine that ran them, so change those first. Take `.txt` off the end of a name.

A picture takes a software chip about a minute to start, and then a second or two.

**A film of time** ([film.ts.txt](time/looking/film.ts.txt)) runs the date by the flow of a thing and draws every picture, and [jumps.py](time/looking/jumps.py) names the steps in which a picture changes far more than those round it. The Solar System, the nearest stars, our galaxy, the Oort cloud and the Moon have been filmed. The Earth has not: its flow takes some 9 minutes, so film it in four pieces. [run-ages.sh.txt](time/looking/run-ages.sh.txt) asks whether the loader keeps up while time runs. It has not been run from 4,350 to 725 million years ago, nor from half a million years ago to 10,000 BC.

## Tried, and left

- **A pattern over the latitudes for the colours of old land.** It put woods where the ground close by was desert. The maps of the climate took its place.
- **One outline that fades evenly.** No layer of a map can. `blends` draws edges near to one another, and what has no edge near comes or goes halfway. What should come in softly goes into the look of the body or into its air.
- **Outlines with holes.** There are none. A sea within a land is a layer above it.
- **Climates by rule for the last 540 million years.** The model of Pohl and others (2022) is far better. The rule serves only before that, and has to be told of deserts, which it does not find by itself.
- **More maps on the globe.** Every map or ground that the Earth gets is carried by the pages of all other things. The page of facts of one thing is at 170 of 256 KiB.
- **Ids of days in the deep past.** The turning Earth does not keep to our hours there. [day.ts.txt](time/looking/day.ts.txt) finds an hour at which the Sun stands over a place.
- **Running a whole suite to renew one file of names.** Write `npx vitest run tests/cook/worlds.test.ts -u`, with the file first. With `-u` first it takes the file for a word and runs everything.
