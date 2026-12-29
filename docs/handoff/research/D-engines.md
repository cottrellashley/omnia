# D. Engines and drawing

Notes of 28 December 2026. What others have built, what it costs in bytes and milliseconds, and what a fixed view makes possible.

## How far to trust each line

- **[read]** The page was opened with a fetch tool. A small model inside that tool pulled the numbers out of the page. I saw its answer and not the raw text. Check a number at its source before a design rests on it.
- **[abstract]** Only a paper's project page or abstract was opened.
- **[snippet]** Only a title or an address in a list of search results was seen. The search tool gave no text.
- **[from memory, not checked]** Nobody has looked it up.
- **[derived]** My arithmetic on numbers above it.
- **[reasoning]** My own argument. No source, and nothing was measured.

No number here was measured by us. Only two numbers are about an integrated laptop chip, and both come from Factorio's developers (section 3).

The fetch budget, which several agents share, ran out near the end. The list "Not opened" at the bottom says what is missing.

---

## 1. Geometry made on the graphics chip from small records

- **Horizon Zero Dawn, placement by compute shader.** More than 100,000 objects in the scene, more than 500 kinds of asset, about 250 microseconds average load on the graphics chip (PlayStation 4). One "generate" step is about 10 microseconds and one "placement" step about 7. The pipeline is set up 64 times over. Guerrilla, GDC 2017. https://www.slideshare.net/slideshow/gpubased-procedural-placement-in-horizon-zero-dawn/72897079 [read]
  - The 250 microseconds is an average load. It is probably the cost of the tiles being refreshed, and not of placing all 100,000 objects in one frame. [reasoning]
- **Horizon, bytes.** "~4MB/km2 exclusively". Layers named: terrain height at 0.5 m in 16 bits, trees at 1 m in BC7, pick-ups at 2 m in BC7, roads at 0.5 m in BC7. Same source. [read]
  - Height at 0.5 m in 16 bits is 8 MB a square kilometre by itself, so the 4 MB must count the placement layers only. [derived]
- **Real-Time GPU Tree Generation (Kuth and others, HPG 2025), bytes in.** 51 KiB describes the whole forest: 20 kinds of tree at 704 bytes each, 1,200 placed trees and bushes, 17 spline points. It stands in for about 34.8 GiB of vertices. That second figure is theoretical: 32 bytes a vertex and one stem triangle for each centimetre. https://gpuopen.com/download/Real-Time_GPU_Tree_Generation.pdf [read]
  - That is about 32 bytes for each placed tree plus 704 bytes for each kind, and about 700,000 to 1 against the theoretical mesh. [derived]
- **Same paper, triangles.** Full detail for the scene is 684.4 million stem triangles and 302.9 million leaf triangles. One full tree is about 3.5 to 3.6 million. Far away it falls to 8.7 thousand (text) or 5.8 thousand at 200 m (caption). The paper's two figures do not agree. [read]
- **Same paper, time.** Median 3.13 ms to generate and draw the trees, 4.72 ms with the shadow map, 7.74 ms for the whole frame, at 1920 x 1080 on an AMD Radeon RX 7900 XTX. [read]
  - The shadow pass adds 1.59 ms, about half of the main pass again. [derived]
- **Same paper, working memory.** The work graph needs 1.5 GiB of backing memory, and this changes a lot between chips and drivers. [read]
- **Same paper, level of detail.** The frame time steers it. Each quality setting has an allowed range and a rank, and the least noticeable is lowered first. The rate of change is limited. [read]
  - This makes the picture depend on the machine. An engine that must give the same picture each time should steer by zoom instead. [reasoning]
- **Same paper, shape of the graph.** Four fixed stem levels, then leaves in bundles of up to 256. [read]
  - The depth is fixed, so it could be rewritten as four or five ordinary compute passes with counters. Nobody I found has published that for WebGPU. [reasoning]
- **On a laptop.** An RX 7900 XTX has roughly 8 to 30 times the arithmetic of an integrated chip [from memory, not checked]. The same forest would then take about 25 to 95 ms. [derived from memory, a rough estimate]
- **Real-Time Procedural Generation with GPU Work Graphs (Kuth and others, 2024).** 79,710 instances generated in 3.74 ms on an RX 7900 XTX, with no data structures beyond those a modern engine already has. https://coburggraphicslab.github.io/publication/Kuth24RPG.html [abstract] The paper itself would not open.
- **On-the-fly Generation and Rendering of Infinite Cities on the GPU (Steinberger and others, 2014).** 28 square kilometres in view with up to 47,000 buildings. Full detail is 240 million rules and 2 billion triangles. Level of detail cuts that to 7 million triangles. https://arbook.icg.tugraz.at/schmalstieg/Schmalstieg_268.pdf [read]
- **Same paper, time.** 500 ms from nothing. After that, 50 ms a frame at 3,500 m (47,000 buildings) and about 5 ms a frame at 1,000 m (3,500 buildings, 1.6 million polygons). Hardware: NVIDIA Quadro 6000. [read]
  - That card dates from about 2010 and has about 1 teraflop, less than a current integrated laptop chip. [from memory, not checked]
- **Same paper, memory.** One flight scene falls from 121 GB in full to 279 MB with detail and visibility pruning. Pruning to the view alone removes about 75% of the buildings. [read]
- **Same paper, limits.** Reuse between frames breaks when the camera turns fast. [read] A view that never turns does not meet this. [reasoning]
- **Ghost of Tsushima grass (GDC 2021).** Three pages were opened or listed and none gave numbers. My memory says about 1 million blades considered, about 83,000 drawn, about 2.5 ms on a PlayStation 4. [from memory, not checked]

### What WebGPU can do today

- **Browsers.** WebGPU is in Chromium, Firefox and Safari. Subgroups are fully standardised. Multi-draw indirect is only a Chromium experiment. Bindless is in early to middle design. Mesh shaders do not appear in the slides at all. Khronos, SIGGRAPH, July 2026. [Slides](https://www.khronos.org/assets/uploads/developers/presentations/WebGL%2BWebGPU_-_SIGGRAPH_Jul26.pdf) [read]
- **Reach.** 79.9% of reports gave a working adapter: Windows 83.9%, macOS 90.7%, iOS 88.4%, Android 75.5%, Linux 15.1%. https://web3dsurvey.com/webgpu, fetched 28 December 2026 [read]
- **Features, as a share of reports.** Subgroups 71.6%. 16-bit floats 93.4%. Timestamp queries 98.4%. Indirect first instance 99.97%. Experimental multi-draw 0.12%. Same source. [read]
- **Limits.** A storage buffer binding of 128 MiB everywhere, 256 MiB on 97%, 1.25 GB on 80%. Storage buffers for each stage: 8 everywhere, 10 on 99%, 16 on 83%. Same source. [read]

| Technique | What it needs | In WebGPU today |
|---|---|---|
| Horizon placement | compute, counters, indirect draw | yes |
| Grass by the tile | compute, instance buffer, indirect draw | yes |
| Vertex pulling | storage buffers read in the vertex shader | yes, but scarce in Compatibility Mode |
| Trees by work graph | work graphs and mesh nodes | no. Rewrite as fixed passes |
| Shape grammar on the chip | work queues of unknown depth | in part, with rules of fixed depth |
| Many draws from one call | multi-draw indirect | no. Pack all triangles in one index buffer and make one indirect draw for each pipeline |
| Subgroups | an optional feature | on about 72%, so a second path is needed |

The right-hand column is [reasoning] on top of the two sources above.

- **Cost of packing.** Two million triangles at 12 bytes of index are 24 MB. Written once and read once at 60 frames a second, that is about 2.9 GB/s of memory traffic. [derived]

---

## 2. Whole-Earth engines

- **Microsoft Flight Simulator 2020, how buildings were made.** About 1.5 billion buildings were rebuilt from flat satellite images by Blackshark.ai. Only about 400 cities had true photogrammetry. Footprints come from machine vision. Heights come from map data where it exists, else from shadows and from averages learned for the type of building. TechCrunch, 2020. https://techcrunch.com/2020/08/17/meet-the-startup-that-helped-microsoft-build-the-world-of-flight-simulator [read]
- **Its error.** The founder said "it might be that 20% of the buildings are off", and that this is about the case in the simulator. Same source. [read] That would be about 300 million buildings. [derived]
- **Known mistakes.** Buckingham Palace as an office block, and a tower of 212 floors in Melbourne from a typing error in OpenStreetMap. [from memory, not checked]
- **Flight Simulator 2024, network.** Up to 180 Mbit/s in flight, about 81 GB an hour, at high detail over dense areas in the alpha test. The 2020 version used about 100 Mbit/s over photogrammetry cities and as little as 10 elsewhere. Tom's Hardware, 2024. https://www.tomshardware.com/video-games/pc-gaming/microsoft-flight-simulator-2024-sucks-up-to-180-mb-s-of-internet-bandwidth-while-in-flight-equivalent-to-81gb-of-data-per-hour [read]
- **Installed size.** About 30 GB for 2024. 130 to 400 GB for 2020, the larger figure with add-ons. Same source. [read]
- **Cloud size.** "We have 2,500,000 GB of aerial data". Title of a PC Gamer article, 2024. https://pcgamer.com/hardware/we-have-2500000-gb-of-aerial-data-so-we-stream-thatwhy-the-cloud-is-the-future-of-microsoft-flight-simulator-and-likely-many-more-games-to-come [snippet]
- **Cesium OSM Buildings.** More than 350 million buildings, in all "hundreds of gigabytes". No exact size is given. Cesium, 2020. https://cesium.com/blog/2020/06/01/cesium-osm-buildings/ [read]
  - That is somewhere between 300 and 2,600 bytes for each building, for one date. [derived, and loose because the source is loose]
- **Streets GL.** A browser renderer for OpenStreetMap. Vector tiles come from a server and the geometry is made in the browser. It has deferred shading, ambient occlusion and reflections. It asks for "a modern discrete GPU". WebGPU is planned and not built. No speed or size is published there. https://github.com/strandedkitty/streets-gl [read]
- **MapLibre Tile against the older vector tile (MVT).** On Overture data, 97.5 MB against 241.1 MB, so 2.5 times smaller. With gzip on both, 80.8 against 103.6 MB, so only 1.28 times. Over four data sets the gain with gzip is 1.12 to 1.96 times. Decoding in JavaScript is 2.0 to 3.1 times faster. 2025. https://arxiv.org/pdf/2508.10791 [read]
  - A better general format saves little once gzip has run. A large saving has to come from rules and from shorter records. [reasoning]
- **MapLibre Tile release.** Announced 23 January 2026. https://maplibre.org/news/2026-01-23-mlt-release/ [snippet]
- **Whole planet as one vector map.** About 120 GB for zoom 0 to 15 in one PMTiles file. Each further zoom level about doubles it. https://docs.protomaps.com/basemaps/downloads [read]
  - Averaged over all land that is about 800 bytes a square kilometre. [derived, with the land area from memory]
- **Overture buildings.** 2.3 billion buildings. Title of an Overture post, 2023. https://overturemaps.org/blog/2023/overture-buildings-theme-hits-2-3b-buildings-with-addition-of-google-open-buildings-data/ [snippet] The page on its tiles gives no sizes. https://docs.overturemaps.org/examples/overture-tiles/ [read]
- **What a compact record would come to.** At 16 bytes a building, 1.5 billion buildings are 24 GB and 2.3 billion are 37 GB, before any compression. [derived]
- **Browser libraries under load.** In a 2026 comparison, CesiumJS blocked the page for 7,270 ms and 21,357 ms on point clouds in 3D Tiles. MapLibre with deck.gl blocked it for 3 ms on the same data, but for about 1,000 ms on building models, where CesiumJS took 3 and 63 ms. https://arxiv.org/pdf/2602.23660v1 [read] The hardware is not stated.
- **Google Photorealistic 3D Tiles.** I found no published figure for bytes a view. One forum title asks whether several thousand tile requests are normal. https://community.cesium.com/t/is-it-normal-to-have-several-thousand-google-tiles-api-requests/25895 [snippet]
- **Outerra, SpaceEngine, No Man's Sky, OSM2World, F4map.** Not looked up. No Man's Sky makes its planets from a seed and rules, and keeps no map of a real place. [from memory, not checked]

---

## 3. Engines with a fixed view

- **SimCity 4.** Buildings were pictures projected onto very simple 3D shapes. Plain sprites could not have been sorted or set into terrain as well. The view was held to a parallel projection, and the picture broke when seen from any other angle. A blog about posts by its art director, 2010. https://beyondsims.com/2010/03/ocean-quigleys-projects-sims-2-roof-system-decorating-buildings-in-simcity-4/ [read, second hand]
  - Each building was painted for four turns and about five zoom levels. [from memory, not checked]
- **Factorio, cost of filling the screen.** One plain full-screen draw at 1920 x 1080 costs about 1 ms on an Intel HD 5500, about 0.07 ms on a GTX 1060, and about 2 ms on a Radeon HD 6450. Friday Facts 264. https://factorio.com/blog/post/fff-264 [read]
  - On that old laptop chip, about 16 plain layers use up a whole frame at 60 a second. [derived]
- **Factorio, a whole scene.** About 1 ms at 1080p on a GTX 1060, about 4 ms at 4K, and an estimated 10 ms on integrated chips. Smoke and trees, which overlap many times, are what break it. Same source. [read] The size of the integrated picture was not clear; the ratios suggest 1080p.
- **Factorio, memory.** Sprites are streamed through a virtual atlas in pages of 128 x 128 pixels. Unbatched sprites mean thousands of draw calls in place of hundreds. Same source. [read]
- **Pillars of Eternity.** Each background is rendered in four pictures: final, depth, normal and albedo. Depth hides characters pixel by pixel, and normal and albedo let moving lights fall on the painting. Raw data is "sometimes over several gigabytes" before compression. It works only with a parallel camera at one exact angle. A small sun map decides how much sun a character gets, so shadows are not counted twice. Update 79. https://eternity.obsidian.net/news/update--79-graphics-and-rendering- [read]
- **What such a painting costs.** Colour, normal and depth in block compression take about 2.5 bytes a pixel, so one 1920 x 1080 screen is about 5 MB, for one place, one zoom and one date. [derived]
- **Anno, Age of Empires 2 DE, Disco Elysium, OpenTTD, impostors with depth.** Not looked up.

### What one parallel view that never turns gives [reasoning]

- **One level of detail for the whole screen.** Everything is at the same scale, so detail follows the zoom alone. No choice for each building is needed.
- **Only the walls that face the viewer.** Walls that face away are never seen, so they need not be made for the picture. They still count for shadows.
- **A fixed drawing order.** Near and far never swap, so the order can be prepared beforehand.
- **Pictures that can be kept.** A pan is a pure shift. At 1,000 pixels a second, one frame uncovers about 17 columns, or 0.9% of a screen 1,920 wide. The rest can be copied. A change of zoom or date breaks the store.
- **The price.** A drawn store holds one zoom and one date. A person who moves the date quickly gets no help from it, so drawing from nothing must also fit the frame.

---

## 4. Shadows, light and ink

- **Line sweep over terrain, in a browser.** Each sweep reads every height once, so the work grows only with the number of cells. It keeps the upper hull of the horizon and compares it with the sun's angle. https://rreusser.github.io/notebooks/line-sweep-terrain-lighting/ [read]
- **A warning from the same author.** The WebGPU version "contends with GPU resources and does not appear to work very well, slowing down the map interface as tiles are computed". The final version runs in worker threads on the processor. The author also suggests that ordinary shadow maps may be better for good shadows. No milliseconds are given. [read]
- **Shadow map.** In the tree paper it added 1.59 ms to 3.13 ms on an RX 7900 XTX. [derived from section 1]
- **I found no measured time for height-field shadows on an integrated chip.** This has to be measured by us.
- **Three ways for one sun.** [reasoning, none measured]
  - *Projected prism.* On flat ground the shadow of an upright block is its footprint swept along one fixed direction, by its height times one number. It is exact and takes a few triangles for each corner. It fails on slopes and on the walls of other buildings. Overlaps must not darken twice.
  - *Shadow height for each cell.* Seen from above, store for each cell the height up to which it is in shadow. Every pixel compares its own height with that. It is exact to the size of a cell where nothing overhangs. Ten passes, each doubling the reach, cover 1,024 cells. The result holds until the date, the sun or the zoom changes.
  - *Shadow map.* It handles bridges and trees, and draws the geometry a second time.
- **Ink outlines.** [reasoning] Draw object number, normal and depth, then compare each pixel with its neighbours. In a parallel view, a step in depth means the same number of metres everywhere, so one threshold serves the whole screen. From the Factorio figure, one such pass is likely to cost 1 to 3 ms at 1080p on an old integrated chip. That is an estimate.
- **Strokes that hold still.** [reasoning] Tie the stroke pattern to the ground. Under this view a pan is then a pure shift, and strokes do not swim. Only zoom needs care, by blending two sizes of pattern.
- **Return of the Obra Dinn.** It gives each part of a mesh its own flat colour in a hidden buffer, and draws a line where neighbours differ. [from memory, not checked] The page I had found could not be opened.

---

## 5. Time in the picture

- **Kartta Labs (Google, 2020).** The nearest thing to our aim. Each feature carries a start date and an end date. Tiles are "addressed by space (and zoom level) only", and the browser filters them by date. Buildings are footprints pushed up to a height taken from the number of floors. A facade comes from one old photograph, cut into parts and tidied with grammar rules. https://ar5iv.labs.arxiv.org/html/2010.06536 [read]
- **How far it got.** Eight blocks of Manhattan, more than 1,000 footprints traced, 333 buildings rebuilt from photographs, dates limited to 1900 to 1960. [read]
- **Its limit.** The renderer downloads the 3D models of all dates first and then hides the wrong ones. No sizes are reported. [read]
- **OpenHistoricalMap.** Start and end dates as tags on each feature, and a slider that filters vector tiles in the browser. [from memory, not checked] A post on its performance was found and could not be opened. https://forum.openhistoricalmap.org/t/better-performance-less-clutter-and-the-end-of-an-era/426 [snippet]
- **Google Earth Timelapse.** A video of flat satellite pictures, about 37 years, 24 million images, 4.4 terapixels. It holds one picture for each year. [from memory, not checked]
- **Esri time slider, HistoryMaps, Old Maps Online, Chronotrains, 4D city models.** Not looked up. As I remember it, Chronotrains maps travel times by train and has no dates at all. [from memory, not checked]
- **I found no engine that shows a real city in 3D at any date from compact records.** That is a gap in what I found, and not proof that none exists.

---

## 6. OpenSpace and Cesium

- **OpenSpace Globe Browsing (2017), tiles.** A quad-tree of chunks. Each frame culls, splits or merges them. A missing tile gives an empty one at once and the read goes to another thread. The least recently used tile is replaced. https://alexanderbock.github.io/papers/vis17-bladin-globe_browsing.pdf [read]
- **Its handling of time.** A data set is a template with a gap for the time. The current time fills the gap, stepped to the interval of the data, and a new data set is opened when the next interval is reached. Blending between two times is not described. Opening can cause a delay, so the paper advises loading ahead. [read]
- **Its precision.** At the radius of Mars, single precision gives steps of about 0.2 m, which caps the tree at level 16. Close up, the corners are worked out in double precision on the processor, relative to the camera, and then sent in single precision. The switch lies between level 10 and level 16. [read]
  - At the radius of the Earth the same step is about 0.38 m. [derived]
- **Its speed.** Measured on a GTX 780, given only as a graph. [read]
- **Cesium and time.** Moving things are described by intervals and samples, and a point cloud that changes is a list of whole tile sets, one for each interval. [from memory, not checked] That stores a full copy for each step, so it does not suit records that seldom change. [reasoning]

---

## 7. The rival answer: neural worlds

- **Genie 3 (August 2025).** 720p, 24 frames a second, memory of about one minute. https://en.wikipedia.org/wiki/Genie_(AI_model) [read, second hand]
- **Project Genie (29 January 2026).** Open to subscribers of the top plan. A session is capped at 60 seconds, because the model is heavy to run. Same source. [read, second hand]
- **Genie 4.** Announced 27 October 2026. The page gives no resolution, speed or memory for it. Same source. [read, second hand]
- **Cost to run.** I found no figure for the hardware or money that one user needs.
- **The same place twice.** The page does not say. A memory of one minute gives no reason to expect it. [reasoning]
- **The gap in pixels.** 1080p at 60 frames is 5.6 times as many pixels a second as 720p at 24. [derived]
- **Gaussian splats of cities.** Graz: 1.1 billion splats over about 7 square kilometres, 273 GB raw and 18 GB compressed. A phone draws 1 to 2 million splats a frame and a computer 2 to 4 million. A blog by a company in the field, 2026. It says that nobody has checked the Graz figure. https://ar-go.co/blog/gaussian-splatting-city-scale/ [read]
  - That is about 2.6 GB a square kilometre compressed, for one date. A million square kilometres of towns would take about 2.6 petabytes. [derived]
  - Splats give the same place twice, but only for a place and a date that somebody photographed. The past cannot be captured. [reasoning]
- **Neural texture compression.** 85% less texture memory than block compression. It adds 0.70 to 0.85 ms at 1080p on an RTX 4060 laptop chip, and about 1.2 ms at 4K on an RTX 5070. No integrated chip was tested. Tom's Hardware. https://www.tomshardware.com/pc-components/gpus/benchmarking-nvidias-rtx-neural-texture-compression-tech-that-can-reduce-vram-usage-by-over-80-percent [read]
  - It reaches the matrix units through cooperative vectors. In WebGPU the nearest thing, the subgroup matrix, is still an experiment in Chromium (Khronos slides, section 1). [read]
- **Diffusion for terrain and streets.** Not looked up.
- **Judgement.** Nothing I read could replace compact records and rules by 2027. [reasoning] The neural worlds have no address for a place or a date. The splats need photographs and gigabytes for each square kilometre. A model could still help beforehand, by guessing roofs and facades that are then stored as records.

---

## What could be used

1. **Horizon's pattern for everything small and many.** Coarse maps, fixed rules, compute placement, then indirect draws. About 4 MB a square kilometre and 0.25 ms on a console of 2013. All of it runs in WebGPU.
2. **The tree paper's record.** About 32 bytes for a placed thing and about 700 bytes for its kind. Rewrite the graph as a few fixed compute passes. Let the zoom choose the detail, and not the clock.
3. **The infinite city's order of work.** Prune first and expand afterwards. That took 2 billion triangles to 7 million. In our view the level of detail is one number for the whole screen, which removes its hardest part.
4. **One packed index buffer and one indirect draw for each pipeline,** because multi-draw is missing.
5. **SimCity 4's simple shapes that carry detail.** A block with a drawn facade, in place of modelled windows.
6. **Pillars' separate layers.** Depth, normal and object number in a kept picture, lit and inked afterwards.
7. **Kartta's start and end for each feature,** tested on the chip. Also cut the tiles by time, which Kartta did not do.
8. **OpenSpace's time as a key in the address of a tile,** its empty answer when a tile is missing, and its corners worked out relative to the camera in double precision.
9. **Shadow height for each cell,** kept until the date changes. It has to be measured first.

## What fails

1. **Work graphs and mesh shaders.** The browser has neither, and the tree paper's graph wants 1.5 GiB of working memory.
2. **Relying on subgroups or multi-draw.** 72% and 0.12% of reports.
3. **Many overlapping transparent layers on integrated chips.** One plain layer cost 1 ms on an Intel HD 5500.
4. **Streaming what a camera saw.** Up to 81 GB an hour, and no past.
5. **Guessing buildings and showing them as fact.** The maker of 1.5 billion of them thought that 20% might be off.
6. **Hoping that a better tile format will save the day.** 1.28 times on Overture data once gzip has run.
7. **Sending all dates and hiding the wrong ones,** as Kartta's renderer did.
8. **Heavy compute for lighting while a person moves the map.** One author gave it up for that reason.
9. **Neural worlds as the main picture.** One minute of memory, 60-second sessions, 24 frames a second.
10. **A fully free 3D view in the browser.** Streets GL asks for a discrete chip.

## Numbers to beat

| What | Number | Whose | Hardware | Label |
|---|---|---|---|---|
| Placing small things | 100,000+ objects, about 0.25 ms on average | Horizon | PlayStation 4 | read |
| Bytes for placement | about 4 MB a square kilometre | Horizon | | read |
| Trees | 1,200 trees from 51 KiB, 3.13 ms, or 4.72 ms with shadows | Kuth 2025 | RX 7900 XTX, 1080p | read |
| Instances from a work graph | 79,710 in 3.74 ms | Kuth 2024 | RX 7900 XTX | abstract |
| City, near | 3,500 buildings, about 5 ms a frame | Steinberger 2014 | Quadro 6000 | read |
| City, far | 47,000 buildings in 28 square km, 50 ms a frame | Steinberger 2014 | Quadro 6000 | read |
| A whole fixed-view scene | about 10 ms, their estimate | Factorio | integrated chips | read |
| Buildings of the world | 1.5 billion, perhaps 20% off | Flight Simulator 2020 | | read |
| Bytes for a building | about 300 to 2,600, one date | Cesium OSM Buildings | | derived |
| Planet as a vector map | about 120 GB, zoom 0 to 15 | Protomaps | | read |
| Network in use | up to 180 Mbit/s | Flight Simulator 2024 | | read |
| A photographed city | about 2.6 GB a square kilometre, one date | Graz splats, vendor figure | | derived |
| A neural world | 720p, 24 frames a second, one minute of memory | Genie 3 | not found | read, second hand |

## Not opened

These would be worth a second try. The first five gave an error at their own site, and the next two were refused because the shared budget had run out. The rest were found and not tried.

- https://www.guerrilla-games.com/media/News/Files/GDC2017_VanMuijden_GPUBasedProceduralPlacementInHorizonZeroDawn.pdf
- https://gpuopen.com/download/Real-Time_Procedural_Generation_with_GPU_Work_Graphs-GPUOpen_preprint.pdf
- https://coburggraphicslab.github.io/files/Kuth24RPG.pdf
- https://almcorp.com/blog/google-deepmind-project-genie-technical-analysis-applications/
- https://tech-insider.org/genie-3-vs-marble-vs-nvidia-cosmos-world-models-2026/
- https://forum.openhistoricalmap.org/t/better-performance-less-clutter-and-the-end-of-an-era/426
- https://dev.to/arkacoc13/return-of-the-obra-dinn-spherical-mapped-dithering-for-a-1bpp-first-person-game-9h8
- https://dmtyler.github.io/2024/11/03/Moebius-1 (outlines in the manner of Moebius)
- https://diglib.eg.org/handle/10.2312/CGF.v29i2pp723-731 (scalable height-field shadows)
- https://arxiv.org/html/2506.02774v2 (city splats on a phone)
- https://developers.google.com/maps/documentation/tile/3d-tiles?hl=en (Google's 3D tiles)
- https://wiki.openstreetmap.org/wiki/OpenHistoricalMap/Statistics
