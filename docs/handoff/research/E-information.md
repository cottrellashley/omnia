# E. Information: the limits of compression, and ways to jump to a date

Written 28 December 2026.

**How to read the tags**

- [read]: the page was opened with the fetch tool. That tool answers questions about a page and does not show it whole, so figures are as it reported them. Cut pages are marked.
- [abstract]: only the abstract or the record page was opened.
- [snippet]: seen as a title in search results only.
- [from memory, not checked]: no page was opened for it. Check before quoting.
- [own calculation] and [own test]: worked out here. The tests are small simulations on a processor. They show counts and never speed.

**What could not be opened**

- planet.openstreetmap.org forbids automated reading, so the sizes come from the OpenStreetMap wiki.
- The Heidelberg copy of the OSHDB paper answered with a bot check.
- The shared fetch budget (100 an hour) then ran out. Not read because of that: the OSHDB paper at its publisher, the Box2D page on determinism, and one page of global height tiles.
- The WGSL specification is cut at 120,003 characters by the fetch tool, before its accuracy tables.

---

## 1. Maps and outlines

**Whole-Earth file sizes**

- OpenStreetMap now: 89.5 GB as PBF, 168.2 GB as bzip2, 2,317.0 GB as plain XML, on 1 December 2026. OpenStreetMap wiki, "Planet". https://wiki.openstreetmap.org/wiki/Planet [read]
- Planet basemap as PMTiles: "roughly 120 gigabytes", zooms 0 to 15. Protomaps documentation. https://docs.protomaps.com/basemaps/downloads [read]
- GlobalBuildingAtlas, outlines with heights: 2,747,186,815 buildings in 210 GB (Parquet, zstd level 22). The zipped GeoJSON is 357 GB. The height rasters behind it are 35 TB. https://tech.marksblogg.com/building-footprints-gba.html [read]
  - That is **76.4 bytes, or 612 bits, per building**. [own calculation]
- Overture held 2,539,170,484 buildings in August 2025. Same page. [read]

**Tile formats**

- MLT against MVT, both after gzip: 1.12 to 1.96 times smaller (21.3 to 10.9 MB at best, 103.6 to 78.9 MB on Overture data). Decoding is 2.0 to 3.1 times faster. Geometry uses a vertex dictionary, Morton order, delta coding and FastPFOR. "MapLibre Tile: A Next Generation Vector Tile Format", 2025. https://arxiv.org/html/2508.10791v1 [read]
- **Tile size matters as much as format.** V. Nefedov, I. Nefedov, P. Datsenko, S. Datsenko, 2026, "Does Tile Granularity Matter?" https://arxiv.org/pdf/2610.25755 [read]
  - Saving of MLT over MVT after gzip on OpenStreetMap data: 9.9% with ordinary tiles, 13.6% with tiles covering 4 x 4.
  - Below 100 vertices in a tile MLT is larger than MVT (by 4.1% after gzip). At 100,000 or more it is 18.3% smaller.
  - Bytes per stored vertex, MLT with gzip, ordinary tiles then 4 x 4 tiles: Natural Earth 8.3 then 3.3; swisstopo 3.4 then 2.4. That is 19 to 66 bits per vertex.
  - The Natural Earth archive fell from 142.8 to 41.0 MiB (71%) with 4 x 4 tiles. Dense sets changed by about 5% or less.
- TWKB and MVT write zigzag varint deltas. A step under 64 quanta costs 1 byte per axis, so 2 bytes per vertex is their floor before general compression. [from memory, not checked]
- FlatGeobuf keeps doubles, 16 bytes per vertex, uncompressed, with a packed Hilbert R-tree for direct access. Geobuf claims 6 to 8 times smaller than GeoJSON. TopoJSON claims about 80% smaller. [from memory, not checked]
- **No published bits per vertex for building outlines with arithmetic or learned coding was found (one search).** A. Akimov, 2006, "Compression of Digital Maps", gives none for coordinates. For chain codes it gives 3 bits per step (8 directions), 2 bits (4 directions) and about 1.58 bits. https://cs.uef.fi/pub/franti/papers/Akimov/Akimov_Thesis.pdf [read]
- Trajectory compression was not looked into. No figure is given.

**Unordered sets**

- Order that nobody needs is worth log2( n! / prod_x m_x! ) bits, at most log2(n!), where m_x is how often x occurs. Bits-back coding reaches the entropy of the multiset, spread over many sets, in O(n log m) extra time. Measured: 7.6% saved on binarised MNIST for about 10% more time, and about 1.5% on lossy WebP images. D. Severo, J. Townsend, A. Khisti, A. Makhzani, K. Ullrich, "Compressing Multisets with Large Alphabets using Bits-Back Coding". https://arxiv.org/pdf/2107.09202 [read]
  - The saving is large only when each item is small. It is 1.5% for a picture and most of the cost for a building position. [own calculation]
- For n = 2.5 billion, log2(n!) = 7.44e10 bits = **9.3 GB, or 29.8 bits per building**. [own calculation]
- A set of n points on M cells costs log2 C(M,n), close to n log2(eM/n). Checked against the exact value at M = 1e6, n = 1e4: 8.0785 against 8.0793 bits per point. [own calculation]

  | 2.5 billion positions, unordered | 1 m steps | 0.1 m steps |
  |---|---|---|
  | Evenly spread on all land (1.49e14 m2) | 17.3 bits, 5.4 GB | 24.0 bits, 7.5 GB |
  | Evenly spread on 1 million km2 of settled land (assumed area, mask not counted) | 10.1 bits, 3.2 GB | 16.7 bits, 5.2 GB |

- Practical coders that collect this saving and keep direct access:
  - Counts by halving space, as in Gandoin and Devillers (2002) and the kd-tree coder of Draco. [from memory, not checked]
  - Elias-Fano: n(2 + ceil(log2(M/n))) bits, about 0.56 bit per point above the bound before rounding, with constant-time access. [from memory, not checked]
- **Estimate for a rectangular building at 1 m:** position 10 to 17 bits, two sides about 8.5 bits together, direction 3 to 6.5 bits. Together 22 to 32 bits, or 2.7 to 4.0 bytes, so 7 to 10 GB for 2.5 billion. The entropies of sides and direction are assumed. Real outlines cost more: roughly 4 bits for each extra side. [own calculation, not measured]

---

## 2. Heights and images

**Heights**

- Lossless, 16-bit, 1 m grid, 0.1 m steps, four sites. G. Scarmana, 2014, "Lossless data compression of grid-based digital elevation models: a PNG image format evaluation". https://isprs-annals.copernicus.org/articles/II-5/313/2014/isprsannals-II-5-313-2014.pdf [read]
  - Ratios, JPEG-LS then PNG: peaks 2.91, 2.80; ridges 4.98, 3.25; lake 19.4, 18.8; valley 15.5, 30.8.
  - As 16 / ratio, that is **0.5 to 5.7 bits per sample**. Terrain matters far more than codec. [own calculation]
  - These are 1 m grids. No opened source gives bits per sample at 30 m. Steep land at 30 m should cost more per sample, because neighbours differ more.
- 30 m samples on land: 1.66e11. At 2, 4 and 6 bits each: 41, 83 and 124 GB. [own calculation]
- Decimal heights are a trap. One public copy of Copernicus GLO-30 stores Float32 with zlib in about 90 GB for about 26,450 tiles, described as 1024 x 1024. https://huggingface.co/datasets/aliasfox/copernicus-glo30-chunks/blob/main/README.md [read] If each tile holds that many samples, the cost is about 26 bits per sample, and the set is not the full 30 m grid. [own calculation]
- LERC guarantees a largest error per block. Quantized Mesh stores 16-bit u, v and height with zigzag deltas. No size was checked for either. [from memory, not checked]

**Images**

- TerraCodec, 2025, IBM Research Europe and ETH Zurich. https://arxiv.org/html/2510.12670v3 [read, last sixth cut]
  - 3 to 10 times higher compression at equal image quality than classic codecs. Up to 5 times lower rate than WebP at SSIM 0.999.
  - **Knowing the past saves little:** 13.6% with one earlier frame, and 22.6% at equal PSNR with two. The frames are four seasons.
  - The part read gives no absolute bits per pixel, and does not mention JPEG XL or direct access.
- Video codecs on satellite stacks. O. Pellicer-Valero, C. Aybar, G. Camps-Valls, 2025, "Video Compression for Spatiotemporal Earth System Data". https://arxiv.org/html/2506.19656v1 [read] Rates are bits per pixel per band.
  - DynamicEarthNet: 525 GB to 8.5 GB at 60 dB (62 times), or to 2.1 GB at 54 dB (249 times).
  - DynamicEarthNet, x265: 0.076 for 54.6 dB. JPEG2000: 0.160 for 46.8 dB, and 5.649 lossless.
  - Sentinel-2 (SimpleS2), x265: 0.246 for 47.2 dB. JPEG2000 lossless: 8.288.
  - Label masks, lossless with FFV1: 0.235, or 34 times smaller.
  - A cube must be loaded whole. Direct access to a frame is named as future work.
- 10 m pixels on land: 1.49e12. One band at 0.25 bits is 47 GB for each date. [own calculation]
- A class map at the 0.235 bits above would be about 44 GB for each date at 10 m. The rate comes from other data, so this is an order of magnitude. [own calculation]
- ESA WorldCover at 10 m is about 117 GB. [from memory, not checked]

**Neural fields and embeddings**

- **No opened source shows a neural field beating ordinary codecs on Earth images.** The review "Lossy Neural Compression for Geospatial Analytics" says nothing on them in the part read. It does say that embeddings "are still relatively large". https://arxiv.org/html/2503.01505v2 [read, cut in section II]
- AlphaEarth embeddings take 64 bytes per 10 m pixel per year. [from memory, not checked] On land that is 95 TB a year. [own calculation]
- COIN (Dupont and others, 2021) beats JPEG at low rates only, stays behind BPG and learned codecs, and is slow to encode. Huang and Hoefler (2023) report 300 to 3,000 times on smooth weather fields. [from memory, not checked]

---

## 3. "A rule is worth the bits it saves"

- Two-part code: L(data) = min over rules of [ L(rule) + L(data given rule) ] (Rissanen, 1978). A fitted number costs about 0.5 log2(n) bits. [from memory, not checked]
- Coding with a model q when the truth is p costs H(p) + D(p||q) bits per symbol. A wrong model therefore costs bits and never correctness. [from memory, not checked]
- **When a rule pays.** N items cost b bits each if stored. A rule is right for a share s, and exceptions are stored in full. It pays when N [ s b - h(1-s) ] > L(rule), where h is the binary entropy. With b = 5 and s = 0.9 it saves 4.0 bits per item. With b = 1 and s = 0.5 it loses 0.5. [own calculation]
- Language models as compressors: Chinchilla 70B reached 43.4% on ImageNet patches (PNG 58.5%) and 16.4% on LibriSpeech (FLAC 30.3%), not counting the model itself. Deletang and others, 2023, "Language Modeling Is Compression". [from memory, not checked]

**Rules for buildings**

- I. Demir, D. Aliaga, B. Benes, 2014, "Proceduralization of Buildings at City Scale". Geometry and textures shrink **2 to 21 times**, with 50 to 100 rules and a few thousand terminals, for up to 19,000 components over 180 km2. Preparing 3,000 to 6,000 buildings takes 2 to 4 hours. The share of buildings covered is not given. https://www.cs.purdue.edu/cgvlab/papers/aliaga/3dv2014.pdf [read]
- Grammars chosen for shortness exist for facades: Martinovic and Van Gool, 2013 (CVPR), and "Inverse Procedural Modeling of Facade Layouts", https://arxiv.org/pdf/1308.0419 [snippet]

**Has anybody measured the bits a land-change model saves over plain delta coding?**

**Not found (one search, three pages opened).** The nearest:

- D. Percy, M. Zwick, 2024, "Information-Theoretic Modeling of Categorical Spatiotemporal GIS Data". US land cover, 30 m, 2001 to 2021; the target is evergreen forest in 2021. https://pmc.ncbi.nlm.nih.gov/articles/PMC11431066 [read]
  - The cell's own state in 2016 removes 30.1% of the entropy. Adding three neighbours at earlier dates gives **44.3%**.
  - So neighbours add 14.2 points. Accuracy goes from 50.0% to 75.8% to about 83.4%.
  - Uniform neighbourhoods were removed first, and no no-change baseline is given. The figures do not hold for a whole map.
- R. G. Pontius and others, 2008, "Comparing the input, output, and validation maps for several models of land change". **In 12 of 13 applications the error is larger than the correctly predicted change.** https://www.canr.msu.edu/resources/comparing-input-output-and-validation-maps-several-models-land-change [abstract]
  - So their figure of merit, hits / (hits + error), is below 50%. A yes-or-no change map that good saves at most 49%, 42% or 37% of the bits of the change mask when 1%, 5% or 10% of cells change. At a figure of merit of 20% it saves 17%, 11% or 7%. [own calculation; assumes as many misses as false alarms, and cells coded one by one]
  - Two corrections pull opposite ways. A model that gives probabilities saves more. A coder that already uses neighbours leaves less to save.
- A. De Pinto, G. Nelson, 2006, "Assessing the Robustness of Predictions in Spatially Explicit Models of Land Use". Uses entropy to rate models (overall divergence 0.854 to 0.949), with no no-change comparison. https://ageconsearch.umn.edu/record/21307/files/sp06de03.pdf [read]

---

## 4. Storing change

- **OpenStreetMap full history: 154.0 GB as PBF, against 89.5 GB for the present, both on 1 December 2026.** Plain XML is 4,720.3 GB against 2,317.0 GB. OpenStreetMap wiki, "Planet History". https://wiki.openstreetmap.org/wiki/Planet_History [read] The same page also gives 3.7 TB for the plain history, which looks out of date.
  - **Ratio 1.72.** Every version of everything costs 64.5 GB more. [own calculation]
  - This is the history of editing the map, which began in the 2000s [from memory, not checked]. It is not the history of the world.
- OSHDB (Raifer and others, 2019) groups all versions of one object and sorts them into grid cells. Its size was not obtained. https://link.springer.com/10.1186/s40965-019-0061-3 [snippet]

**Cost of a jump.** C is all changes in a tile, n the things alive at one date, S the changes between snapshots, G the frames between key frames. The methods are from Langran (1992), Peuquet and Duan (1995), Driscoll and others (1989) and Becker and others (1996). [from memory, not checked]

| Way | Stored | Jump to any date |
|---|---|---|
| Space-time cube: each thing once, with birth and death | each thing once | one test per record, in any order; O(log C + k) with an interval tree for k answers |
| Base state with amendments | base + C | replay of up to C amendments |
| Snapshots with deltas | (C/S) n + C | one snapshot and at most S amendments |
| Space-time composite | grows as pieces split | one lookup per piece |
| Persistent tree | O(1) more per change, amortised | find the root for the date, O(log C), then read as usual |
| Multiversion B-tree | linear in changes | O(log n + k/B) block reads |
| SQL:2011 periods | a query language, not a layout | depends on the index |
| Zarr, chunked in time | one chunk holds many dates | decode one whole chunk |
| COG for each date | nothing shared between dates | one range read |
| Video codec | smallest for images | decode up to G frames from the last key frame |

- One date for each thing is the cheapest history. A year out of 100 equally likely ones costs 6.64 bits, or 2.1 GB for 2.5 billion buildings, and less if the growth of each place is known. [own calculation]
- Maps of one-way change already work this way: one "year of change" per pixel, as in Hansen's forest loss and WSF Evolution. [from memory, not checked]

---

## 5. Randomness that can be asked for directly

**Generators**

- J. Salmon and others, 2011, "Parallel random numbers: as easy as 1, 2, 3". The nth number is a function of n, with no state. [the paper](https://users.cs.utah.edu/~hari/teaching/bigdata/random123sc11.pdf) [read]
  - Philox4x32-10: 145.3 GB/s on an NVIDIA and 79.1 GB/s on an AMD chip of 2011. Threefry4x64-20: 52.8 and 46.4 GB/s.
  - No failures in BigCrush. Philox4x32 needs at least 7 rounds, and 10 are advised. Threefry4x64 needs 12, and 20 are advised.
  - At least 2^64 streams, each with a period of at least 2^128.
- WGSL has no 64-bit integers and no "high half of a product", so Philox needs 16-bit halves there. [from memory, not checked]

**Points that can be evaluated anywhere** [from memory, not checked]

- Worley (1996) and sparse convolution noise (Lewis, 1989; Gabor noise, Lagae and others, 2009): hash each cell, draw its points, look at neighbour cells only.
- Poisson-disk sets by Wang or corner tiles (Cohen and others, 2003; Lagae and Dutre, 2006; Kopf and others, 2006): constant time, but the tile set repeats.
- A jittered grid is hyperuniform: counts vary with the edge of a region and not its area (Torquato and Stillinger, 2003).
- "Keep a point if its hash is the lowest within r" (Matern II) needs one ring of neighbours. Its cover by discs is at most 25%. Placing until full reaches 54.7%, but needs chains of any length.

**Jumping in time without running**

- **Clan of ancestors.** P. Ferrari, R. Fernandez, N. Garcia, "Perfect simulation for interacting point processes, loss networks and Ising models". Look back only at the attempted births that could have mattered, then clean forward. It gives an exact sample of a finite window of an endless world, with no edge effects. It works when the clan is finite, for example when the mean number of direct ancestors is below 1. https://arxiv.org/pdf/math/9911162 [read]
- [own test] Discs that refuse to overlap, with exponential lives. m is the mean number of direct ancestors, and attempted cover is m/4. One run each.

  | m | Attempted cover | Kept cover | Clan, mean | Clan, 99% |
  |---|---|---|---|---|
  | 0.50 | 12.5% | 9% | 1.7 | 6 |
  | 1.00 | 25% | 14% | 3.6 | 21 |
  | 1.25 | 31% | 15% | 6.8 | 58 |
  | 1.50 | 37.5% | 18% | 17 | 136 |
  | 2.00 | 50% | 20% | over 176 | over 843 |
  | 3.00 | 75% | 23% | over 3,000 | limit reached |

  **Direct access breaks down between 37.5% and 50% attempted cover, where only about 20% is really covered.** The last two rows ran into the limits of the test, so the true values are higher.
- **Hashed random numbers by place and time.** "Communication-free and Parallel Simulation of Neutral Biodiversity Models" seeds a hash with place, time and a world seed, and runs from the present to the past. "Every individual can be simulated entirely independently", and results do not depend on the number of processors. 7.1e10 individuals took a few hours on a cluster. https://arxiv.org/pdf/2108.05815 [read, last sixth cut]
- **Local access.** Biswas, Rubinfeld and others, "Local Access to Huge Random Objects through Partial Sampling": random graphs asked piece by piece, O(log^3 n) time per query for G(n,p). The generators must remember past answers. https://arxiv.org/pdf/1711.10692 [read, last sixth cut] Two machines that ask in a different order would therefore see different worlds, unless they share that memory. [own inference]
- **Poisson events by halving.** Given n events in a span, the first half holds Binomial(n, 1/2). Hash each node of that tree. [own test] For 1,024 years and 0.01 events a year, the last event before a date took 12.7 hash calls on average and 22 at most. Mean age 98.7 against 99.4 in theory (6,000 places).
- **Renewal with memory.** If the chance of an event at any age lies between hmin and hmax, draw candidates at rate hmax. A candidate with u < hmin/hmax is an event at any age, so the walk back can stop there. The mean number of candidates is hmax/hmin. [own test] 5.01 against 5.0 in theory, and mean age 26.45 against 26.49 for the same process run forward.
- The same idea for Brownian motion is the "virtual Brownian tree" (Li and others, 2020). Perfect sampling of a window in constant time per site exists for spin systems whose influence fades fast (Anand and Jerrum). [from memory, not checked]
- **Cellular automata: no general shortcut.** Predicting Rule 110 is P-complete (Neary and Woods, 2006). Additive rules are the exception: a cell of Rule 90 at step t is the XOR of 2^(ones in t) starting cells. HashLife (Gosper, 1984) leaps ahead only where patterns repeat. [from memory, not checked]
- Agent models have no known shortcut. Traffic by timetable does: position is a function of vehicle and time, so a jump costs one evaluation per vehicle. [own inference]

---

## 6. The same result on every machine

- WGSL, from the primer of its conformance tests. https://kdab.searchfox.org/firefox-main/source/dom/webgpu/tests/cts/checkout/docs/fp_primer.md [read] The figures are worked examples there. The table in the specification itself was not reached.
  - sin and cos may be off by 2^-11 (about 0.0005). x/y may be off by 2.5 ULP.
  - No rounding mode is prescribed. Tiny numbers may be flushed to zero. Implementations may assume that infinities do not occur.
- So one threshold on a float can fall differently on two chips. A house could stand on one and not on the other. [own inference]
- Integers in WGSL are exact and wrap around. [from memory, not checked]
- Lockstep games send only commands, and every machine runs the same simulation, so one differing bit splits the worlds ("1500 Archers on a 28.8", Bettner and Terrano, 2001). Usual cures are fixed point, own sin and cos, and no fused or reordered arithmetic. [from memory, not checked] Pages found and not opened: https://gafferongames.com/post/floating_point_determinism and https://box2d.org/posts/2024/08/determinism/ [snippet]
- Learned codecs have the same weakness: a decoder that computes slightly different odds loses the rest of the stream. Balle, Johnston and Minnen (2019) use integer networks for this. [from memory, not checked]

---

## 7. The strongest arguments against rules

- **Place is hard to predict.** Error exceeds correct change in 12 of 13 land-change applications (section 3). [abstract]
- **History is already cheap.** Storing every version costs 0.72 of the present (section 4), so a rule for change can save no more than that part. [own calculation, on edit history]
- **Exceptions are dear.** Naming k exceptions among n costs about k log2(en/k) bits: 4.7 bits each at 10%, 8.1 at 1%, 11.4 at 0.1%, before saying what is true instead. [own calculation]
- **Gains from known rules are modest.** 2 to 21 times on city models, textures included (section 3). [read]
- **Sameness shows.** Kate Compton's "10,000 bowls of oatmeal" (2016): each bowl is unique, and nobody can tell. [from memory, not checked]
- **No measured study of whether people notice repetition in generated landscapes or towns was found (one search).** The nearest is on crowds: R. McDonnell and others, 2008, "Clone attack! Perception of crowd variety". Copies in looks are far easier to spot than copies in motion. Colour, random orientation and motion hide them. The thresholds are not in the abstract. https://research.gold.ac.uk/id/eprint/15203 [abstract]

---

## What could be used

1. **Store each thing once, with birth and death.** A date is then one comparison per record, in any order, with no replay.
2. **Drop the order.** Sort by place and code counts by halving, or use Elias-Fano. Worth up to 29.8 bits per building.
3. **Use large tiles**, with thousands of vertices or more.
4. **Integer heights with a predictor**, never compressed floats.
5. **Philox or Threefry**, keyed by place, kind and world seed, with the date slot and the draw as the counter.
6. **Poisson events by halving**, and the hmin/hmax walk for things with memory, such as time since the last fire.
7. **Clan of ancestors** for sparse things that keep apart, up to about 25% attempted cover.
8. **Subdivision instead of refusal where cover is high.** Splitting blocks into plots needs no neighbour tests. [own inference]
9. **Integers for every decision**, and floats only for drawing.
10. **A rule as predictor, with stored corrections.** A bad rule then costs bytes and never truth.

## What fails

1. A land-change model as the only source of where change happened.
2. Embeddings as storage: 64 bytes per pixel, against a fraction of a byte for coded images.
3. Long video groups for direct access. Short groups give back part of the saving.
4. Hashed births with refusal at the density of a town.
5. General cellular automata and agent models asked for at one date.
6. Generators that remember past answers.
7. Float thresholds or float probabilities that must agree between chips.
8. Very small tiles.

## Limits to quote

- Unordered set: log2 C(M,n) = n log2(eM/n) - (n^2 / 2M) log2(e) - 0.5 log2(2 pi n) + smaller terms.
- Order: log2(n!) = n log2(n/e) + 0.5 log2(2 pi n) + smaller terms. With repeats: log2( n! / prod_x m_x! ).
- Model cost: H(p) + D(p||q) bits per symbol.
- A rule pays when N [ s b - h(1-s) ] > L(rule).
- Exceptions: k log2(en/k) bits to name them.
- Clan of ancestors: finite for certain if m = (birth rate) x (mean life) x (area of refusal) < 1. Mean clan at most 1/(1-m).
- Poisson by halving: log2(span / finest step) levels.
- Renewal with memory: hmax/hmin candidates on average.
- 2.5 billion buildings: 612 bits each in the best file found; about 22 to 32 bits as a rectangle at 1 m (estimated).
- History against present in OpenStreetMap: 154.0 / 89.5 GB = 1.72.
