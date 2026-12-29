# The day of the great blow, half written

66,052,000 years ago a rock came down where Yucatan lies today, and the dinosaurs ended. This folder holds what is written of that day. Lay it on with `git apply docs/handoff/time/great-blow/great-blow.patch.txt`, and then write the map with `blow.ts.txt`, as told below.

## What is done

- **The rock**, `block:cosmos/chicxulub-asteroid`, 13 km wide, on a true path round the Sun. `orbit.ts.txt` works the path out backwards: from the place on the drifting ground, the hour, the side it came from and its speed. `hours.ts.txt` lists the hours at which such a path is one that a rock can have.
- **Three looks**: `burning sky`, `smoke`, and `sea under smoke`, which is the plain sea under air full of smoke.
- **Smoke in the air**: a number `soot` beside the haze in `kit/looks/air.ts`, told to the light in `engine/shared/light.ts` and used in `engine/shared/air.wgsl` and `engine/shared/light.wgsl`. It swallows blue the most. On the ground noon gets as dark as dusk.
- **The happening** has its hour and a clock, "after the blow", and the flow of the Earth slows down to 3 minutes a second there.
- **The map**, which `blow.ts.txt` writes: eight sectors round the place, first of fire and then of smoke, that grow until they cover the globe. Run it with the folder of the repository and with that of `content/cosmos` in it. It writes one file there by the name of the great blow, and prints the numbers of the path.

## What is left

1. Look at it hour by hour, on the globe and close by, and at how much the new map adds to the pages of the Earth.
2. **The weather's clouds lie over the fire.** In `ground_at` of `engine/stages/surface/balls.wgsl` the clouds are laid first. A layer whose look has no ground, such as smoke, belongs above them. Ask for its cover first, and weaken the clouds by it.
3. **The cold years.** Give the climate three more maps: as before on the day, some 20 °C colder and dry from the first year to the tenth, and as before after thirty. Then the land is white and brown when the smoke thins, and the ground that the engine makes follows. The page of the climate has room for that: 38 of 48 maps, 115 of 128 KiB.
4. **The scar**: a round bay 180 km wide on the plate `north america`, filled within a million years.
5. A decision note for `soot`, tests, a line in `docs/look.md` and in `docs/time-and-scale.md`, and a page of the log.

## The facts

| What | How much | From |
|---|---|---|
| When | 66,052,000 years ago, give or take 8,000, in northern spring | Sprain and others 2019. During and others 2022 |
| The rock | 12 to 14 km wide, at some 18 km a second, 45 to 60 degrees against the ground, from the northeast. It was a rock from beyond Jupiter, and no comet | Morgan and others 2022. Collins and others 2020. Fischer-Gödde and others 2024 |
| The scar | A hollow of 80 to 100 km within a minute. The crater is 180 to 200 km across, with a ring of peaks 40 km from its middle. The sea was some hundred metres deep, and was back within an hour | Morgan and others 2022. Gulick and others 2019 |
| The sky | What was thrown up came down all over the Earth within 4 to 5 hours, and made the sky glow | Morgan and others 2022 |
| The dark | Dust stayed up for some 15 years. Nothing could grow for almost 2 | Senel and others 2023 |
| The cold | 15 to 26 °C colder, coldest in years 2 to 4, and 15 to 30 years to come back. 70 to 80 parts in 100 less rain for six years or more | Morgan and others 2022 |
| Life | Plants covered the land again after about 100 years | Morgan and others 2022 |

The day of the month and the hour are made up. They were chosen so that the sun had just gone down there, because a ring of fire shows best at night.

## Sources

- Morgan and others, "The Chicxulub impact and its environmental consequences", Nature Reviews Earth and Environment 3, 338 (2022): https://par.nsf.gov/servlets/purl/10349743
- Senel and others, "Chicxulub impact winter sustained by fine silicate dust", Nature Geoscience 16 (2023): https://www.nature.com/articles/s41561-023-01290-4
- Gulick and others, "The first day of the Cenozoic", PNAS 116, 19342 (2019): https://pmc.ncbi.nlm.nih.gov/articles/PMC6765282
- Collins and others, "A steeply-inclined trajectory for the Chicxulub impact", Nature Communications 11, 1480 (2020): https://doi.org/10.1038/s41467-020-15269-x
- During and others, "The Mesozoic terminated in boreal spring", Nature 603 (2022): https://pmc.ncbi.nlm.nih.gov/articles/PMC8891016
- Fischer-Gödde and others, "Ruthenium isotopes show the Chicxulub impactor was a carbonaceous-type asteroid", Science (2024): https://doi.org/10.1126/science.adk4868
- Sprain and others, "The eruptive tempo of Deccan volcanism in relation to the Cretaceous-Paleogene boundary", Science 363 (2019): https://par.nsf.gov/servlets/purl/10111636
