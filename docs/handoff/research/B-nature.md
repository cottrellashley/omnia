# B. Nature: can a law of time replace stored data?

Date of these notes: 2026-12-28. About 55 tool calls.

**Labels.**
- [read]: the page or file was opened. Web pages were read through a fetch tool that answers questions about the page, so numbers from them passed through a small model and were not checked by eye. Files from GitHub, and the supplement of Sylvester 2019, were read directly.
- [abstract]: only the abstract was seen.
- [snippet]: only the title and address were seen in a search.
- [from memory, not checked]: check before use.
- [computed here]: a fifth label, added by me. My own calculation on open data. Not published and not reviewed. Scripts are in `lab/nature`, beside this folder. Nothing here was run on a graphics chip.

**Two limits on this work.** The shared web-fetch budget ran out part of the way through, so several well-known papers stay "from memory". The shell could reach GitHub but not the publishers' sites that were tried.

## The answer in one table

"Direct" means that the state at date t comes from one evaluation, without running the years before it.

| Thing | Law | Direct? | What must be stored | Error against the real thing | Reach |
|---|---|---|---|---|---|
| Plates | Interpolated rotations | Yes | 1,487 to 7,370 poles (71 to 741 kB) and outlines (0.1 to 4.9 MB) | No truth to test against. Models differ, see 4 | 540 to 1,000 million years |
| Climate | Five coefficients for each cell and variable | Yes | about 1.3 million coefficients, a present-day map, and for each date 4 numbers and a mask of land, sea and ice | Correlation with proxies from -0.68 to 0.88 | 800,000 years |
| Glacial coast | Today's heights cut at the sea level of the date | Yes | a height map and one number for each date | Not found. Ignores land rising and sinking | about 800,000 years |
| Ice sheet surface | Height from the distance to the margin | Yes, given the margin | margins every 2,500 years | Margin dates uncertain by several thousand years | 80,000 years |
| River course | Bend law, one jump from a stored course | Yes, for a short time | a course and one rate for each river | Removes about 42% of the squared error (held-out) | until the river has moved about one width |
| River loops | Cut-off when two limbs meet | No | the date of each cut-off | 6 of 63 foretold | none |
| Tree sizes in a stand | One shape scaled by count and mean diameter | Yes | 2 numbers for each stand | As good as chance allows (7.5% against 8.5%) | any |
| Tree height | Power law of diameter | Yes | 1 number for each site | Median error 31% without it, 15% with it | any |
| Stand from its age alone | Growth curve | Yes | date of the last clearing | Explains only 10 to 20% in one test | about 100 years |
| Hills from rivers | Stream power, steady state | Yes, given the rivers | the river network and one number | 100 m RMS where the spread is 144 m | not a true past |

## 1. Forests

**Global count.** 3.04 trillion trees (95% interval ±0.096 trillion) of 10 cm trunk diameter or more, from 429,775 plots, at 1 km². Tropical moist 799.4 billion, boreal 749.3, temperate broadleaf 362.6, tropical grassland 318.0, tropical dry 156.4, temperate conifer 150.6, tundra 94.9. About 15.3 billion are cut each year, and the count has fallen about 46% since the start of civilisation. The paper says accuracy is limited at the scale of a single hectare. Regional totals against inventories: R² = 0.97. Crowther and others, 2015, "Mapping tree density at a global scale". https://cdanfort.w3.uvm.edu/csc-reading-group/crowther-nature-2015.pdf [read]

**Height and crown from trunk diameter, on 498,838 real trees.** Data: Tallo (Jucker and others, 2022, "Tallo: a global tree allometry and crown architecture database"), https://github.com/selva-lab-repo/TALLO. The GitHub copy is marked GPL-3 [read]. Whole sites were held out, trees of 10 cm or more. [computed here]
- Height in m, D in cm: ln H = 0.863 + 0.549 ln D. Crown radius in m: ln R = -1.476 + 0.738 ln D.
- One curve for the world, unseen sites: median height error 33%, RMSE 7.2 m (359,825 trees). One curve for each biome: 25%, 5.9 m.
- **One number for each site halves the height error**: 30.9% to 14.7%, and 7.5 m to 4.3 m on the same trees.
- Crown radius: median error 24% with one world curve (224,909 trees), and 23% with a curve for each biome. One number for each site only takes it from 29% to 21%. The rest is true variety between trees, so it should be drawn as chance.
- A Chapman-Richards curve of diameter did no better than the power law, and its maximum ran away. There is no common maximum height. The maximum belongs to the site.

**What describes a stand.** Rhode Island inventory in the open package rFIA, https://github.com/hunter-stanke/rFIA. 162 plots with one stand and 10 or more trees, 2004 to 2019. One small state with a narrow range of ages, so treat it as a first look. [computed here]
- **Two numbers, count and mean diameter, give the whole list of sizes as well as chance allows.** Mean error for each ranked tree is 7.5% of the diameter; a random draw from the right distribution gives 8.5%. Trees in a wrong 5 cm class: 21%, against 19% by chance.
- **Age alone does not.** Held-out share of variance explained: height of the big trees 13%, mean diameter 20%, basal area 10%, trees per hectare none.
- Seen again after 5.1 years (85 pairs). Assuming no change is wrong by 10.0% in basal area, 12.6% in count and 5.1% in mean diameter. A growth law brings these to 9.4%, 12.6% and 3.5%.
- Slope of ln count on ln mean diameter: -0.75. The Reineke value of -1.605 is a limit for full stands and not an average.

**Where trees stand.** Clark-Evans R for mapped plots in the open package spatstat.data, https://github.com/spatstat/spatstat.data. 1 is pure chance, above 1 is spaced out, below 1 is clumped. Waka (Gabon) 0.97, New Zealand 1.03, Lansing Woods 1.03, longleaf pine 0.82, spruces 1.30, Finnish pine saplings 0.87. One tropical species alone (bei, not a whole stand) 0.73. A random scatter is right for mixed natural forest, and one number covers the rest. [computed here]

**Standard laws.** [from memory, not checked]
- Chapman-Richards: H(t) = A (1 - e^(-k t))^p.
- Reineke 1933: ln N = a - 1.605 ln Dq. Stand density index: SDI = N (Dq / 25.4)^1.605, Dq in cm.
- Yoda 1963: mean plant mass w = C N^(-3/2).
- Metabolic scaling: number of stems of diameter D goes as D^(-2) in old forest.

**Regrowth after clearing.** Tropical American forest regained 90% of old-growth biomass in a median of 66 years, and 122 Mg/ha after 20 years. Poorter and others, 2016, "Biomass resilience of Neotropical secondary forests". https://www.nature.com/articles/nature16512 Title and address seen in a search. The numbers are [from memory, not checked].

**A direct law for disturbance (my reasoning, no source).** Give each patch a fixed seeded list of clearing dates. Its state at t depends only on the last date before t. With a constant rate 1/T the ages follow e^(-age/T)/T. This jumps straight to any date and looks right on average, but which patch burned in which year is invented unless a map says so.

**Not obtained.** Published errors of gap models against inventories, and maps of fire and disturbance return times (Pugh 2019, Archibald 2013).

## 2. Rivers

**The law.** Sylvester, Durkin and Covault, 2019, "High curvatures drive river meandering", Geology 47, 263-266, after Howard and Knutson, 1984. From the supplement and code at https://github.com/zsylvester/curvaturepy [read]
- Nominal rate: R0 = kl W C, with W the width and C the curvature (1/radius).
- Real rate: R1(s) = Omega R0(s) + Gamma [integral 0..inf of R0(s - x) G(x) dx] / [integral 0..inf of G(x) dx]
- G(x) = e^(-alpha x), alpha = 2 k Cf / D, k = 1, **Omega = -1, Gamma = 2.5**. For a constant bend R1 = 1.5 R0.
- Depth from width: W = 18.8 D^1.41, used as D = (W / 18.8)^0.7092.

**Constants for 15 reaches (Table 1 of the supplement).** Cf 0.0027 to 0.0076. **kl 2 to 128 m/yr.** Migration peaks 2.1 to 4.7 widths downstream of the bend. Correlation of foretold with real rate 0.63 to 0.85, so 39 to 73% of the variance. 90th percentile of the rate 1.5 to 82 m/yr. [read] By my division that is 0.009 to 0.26 widths a year, middle reach 0.04.

**Dispute.** Finotello and others, 2019, a comment on the paper above: the rate levels off once W times C passes 0.25 to 0.30, in every reach but Jutaí, and falls slightly in three. https://research.unipd.it/retrieve/e14fb26d-331d-3de1-e053-1705fe0ac030/Finotello_et_al_2019_Geology_High_curvatures_drive_river_meandering_COMMENT.pdf [read]

**Published test of the forecast.** 7 Amazon rivers and 103 in the United States. The law gives too little where the river moves faster than its median and too much where it moves slower. It points the wrong way in slow places and upstream of the bend top. **Forecasts break down once the channel has moved by more than its own width.** "Testing Predictions for Migration of Meandering Rivers: Fit for a Curvature-Based Model Depends on Streamwise Location and Timescale", Journal of Geophysical Research: Earth Surface 127(12), 2022. Authors, from a search query: Li and Limaye. https://par.nsf.gov/biblio/10383385 [abstract]

### My test on ten real reaches [computed here]

Data of curvaturepy: seven Amazon rivers, two dates 2.7 to 30 years apart. Error is the distance from the real later course to the guessed one, in channel widths. "Skill" is the share of the squared error of "nothing changed" that the law removes. Figures leave out points that moved more than two widths, unless stated.

- **One jump is as good as yearly steps.** Median error 0.26 widths with no change, 0.178 with one jump, 0.182 with yearly steps (published constants).
- **Skill 0.50 with published constants**, 0.32 to 0.67 by reach. Those constants were fitted on the same two dates.
- **Skill 0.42 held-out**: one friction factor for all (0.005), and the rate fitted on one half of a reach and scored on the other. Mean error 0.337 to 0.225 widths, median 0.260 to 0.165. By half-reach the skill runs from -0.57 to 0.78.
- **Each river needs its own rate.** With the average rate of the other rivers, three reaches of ten came out far worse than no change (skill -2.7, -6.1, -8.3).
- **The law misses about half of the movement.** Where the river moved 0.25 to 2 widths, the error left is 46 to 55% of the move. Where it moved less than an eighth of a width, the law does more harm than good.
- **Cut-offs are not foretold.** 63 loops vanished, and the law foretold 6. My count is automatic and may include some very fast bends. On average 5.4% of the early length was lost, up to 9.7%.
- **Yearly steps with cut-offs can ruin a reach.** With the published rate, skill over the whole reach fell to -7.5 on the Jutaí and -2.7 on the Mamoré. The law made 3 and 2 cuts there, so the likely cause is a loop that it cut and the river kept.
- **Backwards fails.** From the late course to the early one, skill over the whole river is 0.03, because lost loops cannot be known. On the parts that survived it is 0.45, nearly as good as forwards.
- **Stored dates beat the law.** Mamoré 1989: no change 108 m, law from 1984 92 m, blend of the 1984 and 1990 courses 31 m. For 1986 the blend was worse than no change (skill -1.66), most likely because a loop was cut between the dates. The date of each cut-off has to be stored too. My blend is crude (nearest point).
- **Cost.** One jump for 516 km of river (20,635 points) took 2.4 ms on one processor core, in Python.
- **Limits.** All are fast natural Amazon rivers. Courses come from 30 m satellite pixels, so part of the error on slow rivers is map noise. The distance used hides movement along the channel.

**How often a course must be stored (my arithmetic).** Time to move one width at the 90th percentile rate: about 25 years for the middle Amazon reach, 4 for the fastest, over 100 for the slowest. All 370,000 km of large rivers at one point for every 150 to 250 m is 1.5 to 2.5 million points, or 6 to 10 MB for each date at 4 bytes a point.

**Code.** curvaturepy (147 MB with data) and meanderpy (17 MB), both Apache-2.0. Example settings in the meanderpy guide: width 200 m, depth 6 m, Cf 0.011, kl 60 m/yr, step 0.1 year, cut-off when centrelines come within 2 widths. https://github.com/zsylvester/meanderpy [read]

**Rates worldwide.**
- Median bank erosion 1.52 m/yr for rivers wider than 150 m, over 370,000 km, 20 years of Landsat. Against 25 other estimates: mean absolute error 42%, bias 5.8%. River size is the best first predictor. Langhorst and Pavelsky, 2023, "Global Observations of Riverbank Erosion and Accretion From Landsat Imagery". https://essopenarchive.org/doi/full/10.1002/essoar.10511473.1 [abstract]. Their code record is marked "Other (Open)", https://zenodo.org/records/7045008 [read]. I did not find the licence of the data.
- Northern Eurasia: 626,772 segments, about 140,000 km. Mean 1.38 m/yr, median 0.83, stated error up to 10%. **CC BY 4.0**, data at 10.5281/zenodo.15965461. Chalov and others, 2025, "The Northern Eurasian Riverbank Migration multi-tool dataset (NERM)". https://essd.copernicus.org/articles/17/5615/2025/ [read]

**Other maps of water.** [from memory, not checked]
- JRC Global Surface Water: 30 m, 1984 to 2021, free to use with credit to EC JRC/Google.
- GRWL river widths (Allen and Pavelsky, 2018): rivers of 30 m or wider, CC BY 4.0.
- SWORD (Altenau and others, 2021): points every 200 m or so along rivers, CC BY 4.0.

**Not covered.** Ikeda, Parker and Sawai, 1981: a flow-based form of the same idea. I did not open it.

## 3. Terrain

**A solution that jumps to a date.** Tzathas and others, 2024, "Physically-based Analytical Erosion for fast Terrain Generation". https://diglib7.eg.org/bitstream/handle/10.1111/cgf15033/v43i2_31_15033.pdf [read]
- Law: dz/dt = u - k A^m |grad z|^n, with m = 0.4 and **n = 1**.
- Solution along a river: z(x,t) = z0(D) + integral from D to x of u(s)/a(s) ds, with a = k A^m, and D set by: the integral from D to x of ds/a(s) equals t. When the wave has passed (D at or below 0) this is the steady state.
- Drainage area A is taken as fixed in time. Network and heights are found together by repeating.
- Time for 1024 x 1024 cells: 8.2 s with several grids, 70.9 s with the simple repeat, 556 s for the simulation. For 2048 x 2048: 33.7, 539 and 4,799 s. (Python, one Xeon machine.)
- **The authors say that continuity in time is not enforced: changing t can move valleys.** That is a direct problem for a person who drags the date.
- They give no error in metres. They say a one-to-one comparison is impossible, because the network found is one of many valid ones.
- Deposited sediment, and n other than 1, are left open.

**A second one.** Steer, 2021, "Short communication: Analytical models for 2D landscape evolution", Earth Surface Dynamics 9, 1239. https://esurf.copernicus.org/articles/9/1239/2021/ [snippet: the fetch was refused]. Code SALEVE, in MATLAB, **MIT licence**, https://github.com/philippesteer/SALEVE [read: licence and file list only].

**How well stream power explains real hills.** Jacksboro fault, Tennessee, 344 x 403 cells of about 83 m, the sample that ships with matplotlib. The real rivers were given. One number for the whole map. [computed here]
- All cells: 100 m RMS error where the spread is 144 m. Variance explained 0.51.
- Streams that drain over 0.5 km²: 55 m, spread 87 m, 0.59.
- **120 stored heights (cells of 2.7 km) with a smooth fill do better: 78.5 m.** This is one map with mixed rock, so it is a warning and not a general result.

**Detail added to coarse heights, same map.** [computed here]

| Stored cell | Smooth fill, error | Slope kept | With made-up detail of the right statistics, error | Slope |
|---|---|---|---|---|
| 334 m | 13.1 m | 76% | 18.6 m | 92% |
| 668 m | 29.3 m | 54% | 40.7 m | 94% |
| 1.3 km | 53.6 m | 32% | 75.1 m | 100% |
| 2.7 km | 78.5 m | 17% | 112.9 m | 104% |

Made-up detail brings back the look, and raises the error by about 1.4 times. That is a rule and not an accident: independent detail of the same size multiplies the error by the square root of 2. A published error for terrain amplification was not found.

## 4. Plates, ice and sea level

**Plates are the best case for a law.** A few thousand rotations give any date directly. Between two stored rotations: spherical interpolation of the turn. A plate's position is its own turn chained to the turn of the plate it hangs on.

| Model | Range (million years) | Poles | Rotation file | Outlines, compressed |
|---|---|---|---|---|
| MERDITH2021 | 1,000 | 6,003 | 626 kB | 2.2 MB |
| PALEOMAP | 750 used here | 1,487 | 80 kB | 0.4 MB |
| TorsvikCocks2017 | 540 | 4,737 | 326 kB | 4.9 MB |
| GOLONKA | 540 | 1,665 | 71 kB | 0.1 MB |
| MATTHEWS2016 | 410 | 5,585 | 627 kB | 1.5 MB |
| MULLER2022 | 1,000 | 7,370 | 741 kB | 2.2 MB |
| SETON2012 | 200 | 4,762 | 351 kB | 1.1 MB |

Counted from the files at https://github.com/GPlates/gplates-web-service [read]. The licence of each copy was not checked. Ranges are from memory except Merdith.

**Merdith 2021.** Whole package 8.7 MB, 1,000 million years to now, **CC BY 4.0**, version 1.2.4. "Extending full-plate tectonic models into deep time: Linking the Neoproterozoic and the Phanerozoic". https://zenodo.org/records/13635864 [read]

**PALEOMAP height maps.** 117 maps, one every 5 million years, 540 to 0 million years. 9.3 MB at 1 degree, 207.3 MB at 0.1 degree, **CC BY 4.0**. Scotese and Wright, 2018, "PALEOMAP Paleodigital Elevation Models (PaleoDEMS) for the Phanerozoic". https://zenodo.org/records/5460860 [read]

### How far the models disagree [computed here]

The same present-day continental points, rebuilt with each model, all pairs compared. Four models: MERDITH2021, PALEOMAP, TorsvikCocks2017 (held to plate 1, its palaeomagnetic frame) and GOLONKA.

| Date | Position, median (pairs from..to) | 9 in 10 are within | Latitude only, median (9 in 10) | Arrangement only, median (9 in 10) |
|---|---|---|---|---|
| 100 million years | **843 km** (504 to 1,396) | 1,463 km | 3.8° (8.8°) | **144 km** (642) |
| 250 million years | **878 km** (247 to 1,621) | 1,692 km | 6.2° (13.4°) | **260 km** (797) |
| 500 million years | **5,253 km** (1,226 to 8,505) | 11,010 km | 9.3° (29.6°) | **1,838 km** (5,192) |

- "Arrangement only" first turns the whole globe to fit best. It shows how far the models differ about how the continents lay to each other.
- With every model that reaches the date (7, 6 and 5 models) the medians are 720, 814 and 6,670 km.
- Much of the 500-million-year figure is longitude, which magnetism in rocks cannot fix. MERDITH2021 and MULLER2022 hold the same arrangement (1 km apart) and still differ by 8,217 km in position.
- Check: my code gives 59.3469, 60.9242 and 124.7549, -59.069 for the two test points at 140 million years, equal to the service's documented answer in all four decimals. I got it with the MULLER2019 files; the page names ZAHIROVIC2022.
- **Published figures, for comparison.** Median difference in latitude 2.51° for the Cenozoic, 4.49° for the Mesozoic and 10.34° for the Palaeozoic, at fossil sites, same four models. It also gives 254, 477 and 1,093 km. Those match the degrees at 111 km each, so they seem to leave longitude out. "Global plate model choice impacts reconstructions of the latitudinal biodiversity gradient", 2025. https://www.biorxiv.org/content/10.1101/2025.01.09.632144.full.pdf [read; authors not shown in the text I got]. See also Buffan and others, 2023, "Mind the uncertainty" [snippet].

**Ice.** PaleoMIST 1.0: 80,000 years in steps of 2,500 years, computed on a 5 km grid. Each sheet is taken as perfectly plastic and in balance, from its margin, the drag at its bed and the ground below. Lowest sea level -116 m, against -130 to -135 m in Lambeck 2014. Two allowed histories differ by about 14 m of sea level: Hudson Bay free of ice about 45,000 years ago, or covered throughout. **The authors put the margin dates at an uncertainty "on the order of several thousand years".** Data 10.1594/PANGAEA.905800; the licence of the data was not seen. Gowan and others, 2021, "A new global ice sheet reconstruction for the past 80 000 years". https://pmc.ncbi.nlm.nih.gov/articles/PMC7902671/ [read]
- The direct formula for such a sheet: h = sqrt(2 tau x / (rho g)), x the distance to the margin. With tau = 100 kPa that is about 3,300 m at 500 km. [from memory, not checked]
- ICE-6G_C: 26,000 years to now, steps of 1,000 years until 21,000 and then 500. [from memory, not checked]

**Sea level.** The package pastclim makes land masks for past dates from sea level, by default from "Spratt2016", with "Clark2025" as the other choice. https://github.com/EvolEcolGroup/pastclim [read] Spratt and Lisiecki 2016 is one value every 1,000 years for about 798,000 years, so about 800 numbers. [from memory, not checked]

## 5. Climate and plant cover

**A true law of time.** Krapp and others, 2021, "A statistics-based reconstruction of high-resolution global terrestrial climate for the last 800,000 years". https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8397735/ [read]
- For each cell: dY = b1 d(obliquity) + b2 d(e sin w) + b3 d(e cos w) + b4 d(CO2) + b5 M, with M the kind of surface (sea, land, ice).
- Fitted to 72 runs of the climate model HadCM3 on 96 x 73 cells. 58 were used to fit and 14 to test. Rain is fitted as a logarithm.
- Output every 1,000 years at 0.5°. Any date can be asked for, if CO2, the orbit and the mask of land, sea and ice are known.
- **Against the ground:** correlation 0.10 to 0.81 with 39 sea records, and -0.68 to 0.88 with 20 land records. Rain is much weaker than temperature.
- Limits given: no change faster than 1,000 years, and no lags. The authors advise the 120,000-year set for the last glacial cycle.
- Saving, by my arithmetic: 12 months of 3 variables take 1.3 million coefficients and a present-day map of 9.3 million values, instead of 7.5 billion values. About 700 times less.

**120,000 years.** 72 snapshots at 0.5°: every 2,000 years from 120,000 to 22,000 years ago, then every 1,000. One NetCDF file on Figshare, 10.6084/m9.figshare.12293345. Paper CC BY 4.0, metadata CC0; the page states neither the licence nor the size of the data. The text gives no error as a number. Plant cover is from Biome4, with 27 kinds of plant cover, grouped into 9 for the comparison with pollen. It is potential cover, without people. Beyer, Krapp and Manica, 2020, "High-resolution terrestrial climate, bioclimate and vegetation for the last 120,000 years". https://pmc.ncbi.nlm.nih.gov/articles/PMC7360617/ [read]

**5 million years.** PALEO-PGEM-Series, every 1,000 years at 1 degree, 5,001 steps, with a spread for each value. Barreto and others, 2023. From the pastclim documentation [read].

**Land use: two histories that do not agree.** Kaplan and others, 2011, "Holocene carbon emissions as a result of anthropogenic land cover change". https://www.hereon.de/imperia/md/content/hzg/zentrale_einrichtungen/bibliothek/journals/2010/kaplan_28712.pdf [read]

| Date | KK10, million km² | HYDE, million km² | Ratio |
|---|---|---|---|
| 1050 BC | 8.71 | 1.7 | 5.1 |
| AD 950 | 18 | 3.38 | **5.3** |
| AD 1473 | 23 | 5.1 | 4.5 |
| AD 1850 | 29.4 | 14.4 | 2.0 |

- Carbon released by 1850: 325 to 357 Pg in KK10, 137 to 189 Pg in HYDE.
- Both have cells of 5 arc-minutes. The cause is land used by each person: under 1 ha in HYDE, much more in KK10 and falling with time.
- This is an older HYDE. **I found no comparison that uses HYDE 3.3.**
- Against a map made by archaeologists for Africa in 1800, HYDE 3.2.1 puts no crops on slopes above 10°, where the map shows about 947 km² of farming. Kabora and others, 2024, "Assessing inconsistencies in historical land-use reconstructions for Africa at 1800". https://link.springer.com/article/10.1007/s10113-024-02224-5 [read]

## 6. Coasts and deltas

**Follows a law.** The great movements of the shore over the ice ages: today's heights and sea floor, cut at the sea level of the date. This is how pastclim makes its land masks [read]. It leaves out land that rises or sinks under ice, and sediment laid down since.

**Does not follow one well, even for three years.** A blind test at Tairua beach, New Zealand: 19 models (12 hybrid, 7 machine learning) fitted on 1999 to 2014 and asked for 2014 to 2017. **A straight trend line beat some of the models.** An average of the models beat most of them. The authors did not publish their runs to 2100, because the models drifted apart. Errors in metres are only in a figure that I could not read. Montaño and others, 2020, "Blind testing of shoreline evolution models". https://pmc.ncbi.nlm.nih.gov/articles/PMC7005834/ [read]

**Needs maps.** Spits, barrier islands, river mouths, reclaimed land, harbours, and the course of delta branches. This is my judgement, not a source.

**Worldwide rates.** [from memory, not checked] About 24% of sandy shores retreat by more than 0.5 m/yr and 28% grow (Luijendijk and others, 2018). About 10,848 deltas gained 54 km² a year in total between 1985 and 2015 (Nienhuis and others, 2020).

## 7. The strongest evidence against

1. **Lost loops.** 5.4% of the river length vanished in 3 to 30 years, and the later course does not say where it was. Whole-river skill backwards: 0.03. [computed here]
2. **Many pasts fit one present.** Tzathas and others say that the network found is one of many valid ones, so it cannot be compared one to one with a simulation. [read]
3. **Old plates.** Even the arrangement of the continents differs by 1,838 km between models at 500 million years. [computed here] Nearly all ocean floor older than about 180 million years is gone. [from memory, not checked]
4. **People.** Two respected histories differ fivefold in the land in use in AD 950. No law of nature settles that. [read]
5. **Ice erases its own record.** Hudson Bay open or covered about 45,000 years ago: both are allowed. [read]
6. **Smoothing cannot be undone.** Under slope creep a bump of width L fades by e in L² / (4 pi² K). With L = 100 m and K = 0.01 m²/yr that is about 25,000 years. Run backwards, small errors grow at the same rate. (Standard mathematics; K is a typical value from memory.)
7. **Chance events.** Fires, storms and cut-offs have rates but no dates. A law gives how many, and not which.

## What could be used

- **Plates:** rotations and outlines, 0.2 to 5 MB, direct at any date. Choose one model and say which. MERDITH2021 is CC BY 4.0 and reaches 1,000 million years.
- **Climate:** the five-coefficient law of Krapp 2021, for 800,000 years.
- **Ice-age coasts:** a height map and one sea level for each date.
- **Ice sheets:** stored margins every 2,500 years, and the height from the distance to the margin.
- **Trees:** for each stand count, mean diameter, one height number for the site, one clumping number and the mix of species. Crown and height get a random spread of the measured size.
- **Rivers:** stored courses, the bend law or a blend between them, one rate for each river, and the date of each cut-off. Code and test data are Apache-2.0.
- **Terrain:** stored heights, with made-up detail only below the stored cell.

## What fails

- Rivers beyond a move of one channel width, and any cut-off.
- Rivers with a rate borrowed from other rivers.
- Real valleys grown from a law without the real rivers. With the rivers given, one number still left 100 m of error on one map.
- Terrain solved afresh for each date: valleys can jump as the date moves.
- The state of a stand from its age alone.
- Farmland before about 1850 as a fact. It is one of several histories.
- Beaches, even three years ahead.
- Continents before about 400 million years as anything but one model's view.

## Tests worth copying

1. **Two dates, one hidden.** Start from the earlier river, guess the later, measure in channel widths. Data ready in curvaturepy.
2. **Always score against "nothing changed", and against a blend of two stored dates.** Many laws beat the first and lose to the second.
3. **Hold out whole places and not single items.** One half of a river, or whole forest sites.
4. **Blind forecast.** Fit on 15 years, hide 3, and enter a straight line as a rival (Montaño 2020).
5. **Compare with chance.** Ask if the error is larger than a random draw from the right distribution. If not, more data buys nothing.
6. **Model against model** where no truth exists. Report position, latitude and arrangement apart. The test points at 140 million years check the code.
7. **Error and look apart.** For terrain give the error in metres and the slope kept. Made-up detail improves the second and worsens the first.
8. **Continuity.** Move the date by a small step and measure how far valleys, rivers and trees jump.
9. **Backwards.** Run the law from now to an earlier known date, and count what it cannot bring back.

## Left open

- Published errors of gap models, and return times of fire and storms.
- Text of Steer 2021; error of published terrain amplification.
- HYDE 3.3: steps, licence, and distance from KK10.
- Licences of JRC, GRWL, SWORD and the Langhorst data, from their own pages.
- Numbers for beaches and deltas worldwide, from the papers themselves.
- The river test on slow, managed and European rivers, and over more than 30 years.
