# Metropolitan streets and historical buildings

A district visit can use three independent modern vector layers and a dated building survey. The position, visible area and date determine which pieces are needed. The loader reads ordinary [Mapbox vector tiles](https://github.com/mapbox/vector-tile-spec) indexed by Web Mercator zoom, column and row. One tile can serve several visits. A new catalogue entry using the same schema needs data, bounds and attribution. It needs no private viewer.

The initial preparation covers squares centred on the [100 visit points](../../apps/omnia/metro/regions.json). Any region can keep additional longitude and latitude pairs in its `coverage` list. This lets Dubai Creek remain the arrival while retaining the southern coverage. Each square rounds outwards to whole tiles. The stated spans are approximate ground widths near the centre of each square. They do not define city boundaries. A visitor moving far from a centre needs further tiles. The [land-cover fields](metro-extents.md) have a different source and reach.

| Zoom | Requested width | Prepared modern themes |
|---|---:|---|
| 10 | 44 km | Base, transportation, buildings |
| 11 | 26 km | Base, transportation, buildings |
| 12 | 13 km | Base, transportation, buildings |
| 13 | 13 km | Base, transportation, buildings |
| 14 | 13 km | Transportation and buildings, with base at zoom 13 |

The local review pack from the 16 December 2026 edition contains 30,655 compressed tiles. They total 2,234,236,784 bytes before the manifests. Of these, 6,425 are base tiles, 12,115 are transportation tiles and 12,115 are building tiles. This includes the edge requests below and 99 zoom-nine tiles for the broadest northern views.

The [decoder](../../apps/omnia/metro/source-geometry.ts) converts source coordinates to a 4096-unit grid. The origin is the north-west corner and Y increases southward. A polygon starts with its exterior and retains its courtyard rings. Tile buffers can carry vertices beyond the square. Lines are separate paths. Bridge flags distinguish raised crossings. A road class supplies an approximate width. Indoor and tunnel segments are omitted. Only some buildings have known heights or floor counts. The viewer estimates the rest. Many lower zoom records carry simplified geometry without names, class or stable identifiers. Neither a modern footprint nor its map update time establishes a construction date.

A supplemental installation adds 3,665 tiles (112,458,442 bytes). Together the local layers occupy 2,346,695,226 bytes across 34,320 files before manifests. The planner now also requests each curated stop at its authored width, 1,400 m and 500 m, plus the 19.5 km chronology views at aspect ratios 1.6 and 0.6. The [current coverage probe](../../tools/atlas/metro-coverage.ts) checks 27,291 distinct file paths across the combined cases. This includes two [camera framing adjustments](../../apps/omnia/metro/framing.json) that leave the data anchors unchanged. The 31 requested keys outside the London historical survey stay empty in that layer, including the centre of Becontree. Present-day streets are a different source.

## Serve a release

Set `VITE_OMNIA_METRO_URL` to the root of a prepared release **before building**. Use a versioned path, for example `/geography/2026-12/`. Serve the same path to workers. The [source reader](../../apps/omnia/metro/source.ts) requests `<root>/<theme>/<z>/<x>/<y>.mvt`. For HTTPS on a separate origin, allow the website origin through CORS. Serve `application/vnd.mapbox-vector-tile` and `Content-Encoding: gzip`. The reader also accepts bare gzip files and uncompressed MVT. Do not gzip already compressed files twice. A genuine missing tile should return 404 or 204. Returning the site's HTML shell is an error.

With no configured root, localhost and loopback hosts read an installation at `/metro/modern/`. A built local application stops there and stays offline if a file is missing. Only a local development server may fall back to inspecting live public PMTiles. The [Overture catalogue](https://docs.overturemaps.org/getting-data/cloud-sources/) identifies the latest release. The reader keeps that release consistent within each worker. The pinned fallback can expire. Public deployments never fall back to the inspection endpoint. The presence of local data on a developer's computer does not put those files on a public site.

Overture expressly reserves its preview service for inspection and recommends building one's own tiles for production. Use the [official tile generation instructions](https://docs.overturemaps.org/examples/overture-tiles/) to build an immutable, Overture-compatible PMTiles edition from the relevant GeoParquet themes. The local archive route below runs offline. The expected inputs are `base.pmtiles`, `transportation.pmtiles` and `buildings.pmtiles`, each containing gzip or uncompressed MVT. The input layers are `land`, `land_use`, `water`, `segment` and `building`. Check these names and the retained fields against every new edition. A different schema needs a converter or a versioned reader.

## Build the modern pack

The scripts below use Python 3.13. The optional [coverage probe](../../tools/atlas/metro-coverage.ts) uses the same Node runtime as the website. Run from the repository root. The batch command accepts any compatible regions JSON object whose entries have a longitude-first `ground` pair. The first five names affect work order only. The cap makes accidental world-sized runs explicit.

```sh
python3 -m venv film/metro-env
film/metro-env/bin/pip install pmtiles==3.4.1 mapbox-vector-tile==2.2.0 requests==2.32.5
node tools/atlas/metro-coverage.ts film/visits
film/metro-env/bin/python tools/gather/metro_tiles_batch.py \
  apps/omnia/metro/regions.json film/archives film/installation/modern \
  --release self-built-2026-12 \
  --span 10 44 --span 11 26 --span 12 13 --span 13 13 --span 14 13 \
  --views film/visits --first london tokyo paris rome chicago --max-tiles 35000
```

For a local inspection run, use a **separate destination** and the pinned range cache. Add `--fetch` on the first run if the range cache is empty. Omit it to replay entirely offline. Neither command publishes data.

```sh
film/metro-env/bin/python tools/gather/metro_tiles_batch.py \
  apps/omnia/metro/regions.json film/metro-source film/review/modern \
  --fetch --span 10 44 --span 11 26 --span 12 13 --span 13 13 --span 14 13 \
  --views film/visits --first london tokyo paris rome chicago --max-tiles 35000
```

[The batch importer](../../tools/gather/metro_tiles_batch.py) sorts and deduplicates tiles separately for each theme. One reader per theme takes consecutive ranges together, up to 8 MiB per request. The pinned reader checks the archive ETag, status, content range and length. Every finished tile is written atomically. Rerun the same command after an interruption. Use `--workers 1` for a sequential import. Use `--extend` only to expand the same immutable edition. All earlier tiles must remain in the new plan. Switching editions requires a fresh output directory.

To create a transfer bundle, append `--archive film/modern.tar` to the batch command. The importer stores each compressed tile once and writes a SHA-256 sidecar. Check the sidecar beside the archive before extracting it. The archive contains a top-level modern folder. Mount this folder directly at the configured URL. The site needs the extracted files served by HTTP. A tar file alone cannot serve a tile request.

Inspect the generated source credits, coverage and totals manifests. The coverage manifest gives each region's inclusive XYZ bounds, exact column runs and bytes. The checksum list verifies the compressed tiles. Each regional total counts every file serving that region. Adding all regional totals can count a shared file twice. Empty tiles are valid gzip members. Verify before serving or archiving the output. On macOS, run `shasum -a 256 -c SHA256SUMS` inside the destination. On Linux, use `sha256sum -c SHA256SUMS`.

The probe tests both the original district centre and the broader region centre at a 16 by 10 aspect ratio. It includes each arrival, the widest demand at every level from six metres through 13.5 km, the 44 km control and the outer reaches that use zoom nine. Exact column runs distinguish a supported location from gaps inside a bounding rectangle. The tested views do not guarantee a whole country, arbitrary panning or every intermediate regional zoom. To check an installed set, run `node tools/atlas/metro-coverage.ts film/visits film/installation/modern`. This tests file presence. Use the checksum list to check content.

For a smaller check, [the single-window importer](../../tools/gather/metro_tiles.py) accepts `--centre -0.1276 51.5074 --span 12 13 --span 13 5 --span 14 5`. The London trial with that window delivered 80 files totalling 9,483,651 bytes from 28,954,984 bytes of compressed source tiles. Those figures describe stored payloads. A visitor's network transfer and graphics memory depend on the view. The compacting pass removes unused layers and properties, retaining the coordinates, feature identifiers and drawing attributes.

## Historical London

The [corrected survey](https://doi.org/10.5281/zenodo.25199855) by Rémi Petitpierre, Isabella di Lenardo, Polly Hudson, Hendrik Herold, Katherine McDonough, Robert Hecht, Beatrice Vaienti and Christopher Fleet, EPFL, 2026, version 1.1.2, is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Its 1,299,040 source records come from machine extraction with selected corrections on Ordnance Survey sheets surveyed from 1891 to 1895 and published from 1893 to 1896. The source spans approximately 450 square kilometres. Missing sheets, small outbuildings, complex blocks and map joins can leave gaps. The 1895 label represents the survey interval. It cannot establish construction years, heights, road alignments or the exact city on any one day.

[The native reader](../../tools/gather/metro_history_encode.cpp) checks the input schema, transforms EPSG:3857 coordinates into local tile units, simplifies corners and assigns each non-degenerate polygon piece to one tile by its centroid. It preserves full edges beyond the owning square. Sub-pixel pieces can disappear. [The importer](../../tools/gather/metro_history.py) groups nearby plots for aerial views using a shared occupancy mask. Those shapes represent built areas. Individual buildings reappear in the closer levels.

| Zoom | Tiles | Shape count | Gzip bytes |
|---|---:|---:|---:|
| 11 | 9 | 4,568 | 161,457 |
| 12 | 24 | 35,260 | 815,864 |
| 13 | 78 | 1,275,255 | 17,242,886 |
| 14 | 252 | 1,297,797 | 22,458,847 |

To reproduce the pack, download `london_buildings_1891-96_corr_v1.gpkg` from the linked edition into `film/`. The importer verifies its SHA-256 digest before opening the database. Use a little-endian system with Python 3.11 or newer, a C++17 compiler, SQLite 3 and zlib headers. The command uses the compiler set in `CXX`, defaulting to `c++`. Apple command-line tools supply these libraries on macOS. On Linux use the development packages for SQLite and zlib. Windows users can use the Linux tools under WSL.

```sh
film/metro-env/bin/pip install numpy==2.6.0 opencv-python-headless==5.1.0.95
film/metro-env/bin/python tools/gather/metro_history.py \
  film/london_buildings_1891-96_corr_v1.gpkg film/review/london-1895
diff -qr film/review/london-1895/buildings apps/omnia/metro/past/london-1895/buildings
```

Compare the emitted manifest and inspect the result in the viewer before replacing any bundled tiles. The catalogue needs `buildings/` and the attribution manifest. Keep the per-level TSV files for review. Different zlib or computer-vision library versions can change compressed bytes. Compare decompressed feature geometry before accepting a new edition.

## Modern data credits

© OpenStreetMap contributors, Overture Maps Foundation. The [Overture credits by theme](https://docs.overturemaps.org/attribution/) identify the original providers, including Microsoft, Google Open Buildings, Esri Community Maps, national mapping agencies and TomTom. The [district credits](atlas-cities.md) detail the building contributors encountered in the initial samples. The three modern geographic themes are offered under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Preserve source credits and make the derivative database available under the same terms when distributed. The historical footprint release has separate attribution and licensing.
