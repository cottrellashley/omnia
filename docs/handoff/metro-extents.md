# Metropolitan land cover for the Omnia atlas

The 100 indexed PNGs under `apps/omnia/metro/fields/` cover a square 80 km across around each existing district anchor. Browser PNG decoding returns opaque RGB values. These values describe satellite classifications in 2021. A city limit, legal jurisdiction, population, building height or road alignment cannot be derived from them alone. Suburbs beyond 40 km along either axis require another tile. Ancient site entries are anchored at their modern visit points.

## Interpretation

Use the centre from the city’s `district/3` recipe. For example, see `content/cosmos/places/cities/london/centre.module.json`. Historical settlement anchors in `regions.json` may be kilometres away, so always position this field relative to the original survey centre. Longitude and latitude are in degrees, longitude first. The transformation matches `tools/gather/atlas_cities.py`. Let east and north be the signed longitude and latitude differences in radians, multiplied by 6,371,000 metres. Multiply east by the cosine of the anchor latitude. The top left pixel centre is 39,950 m west and 39,950 m north. For integer cells, column = floor(400 + east / 100) and row = floor(400 - north / 100). Coordinates beyond the 800 × 800 footprint have no opinion. To sample by texel centres use normalized UV = (0.5 + east / 80000, 0.5 - north / 80000) with the texture's top row first.

| Channel | Decode | Meaning |
| --- | --- | --- |
| R | byte / 255 | Fraction of source pixels in built-up class 50. It includes some roads and hard surfaces. |
| G | byte / 255 | Fraction of source pixels in tree cover class 10 or mangrove class 95. Grass and cropland are separate omitted classes. |
| B | byte / 255 | Fraction of permanent water class 80 plus inferred water in the blank offshore fringe. |
| A | 255 | All cells in the supplied squares have coverage. |

Upload as an ordinary data texture without sRGB conversion. The palette index itself carries no meaning. Mixed fractions can total slightly more than one due to rounding. Do not treat black as missing or empty ocean. Many fields and deserts have three zero channels.

The engine can use the same geographic cell at every width and time. Keep surveyed parcels and surveyed water as the local authority. Use the coverage to bound generated housing, tree cover, water and their regional aggregates. A 100 m cell can contain a river as well as buildings, and the data do not resolve a narrow channel's precise path. Use a finer map when available. Keep any history before this modern observation explicitly illustrative.

Four pairs of surveys overlap. Brazzaville and Kinshasa are only about 6.5 km apart. Shenzhen and Hong Kong, Rotterdam and Amsterdam, and Brisbane and Gold Coast also overlap. Choose one geographic owner for each location, independent of the camera and the active city. Give surveyed districts priority and blend at the external edge toward the wider map. Do not seed the same cell twice or change its seed on a shift between surveys.

## Evidence and method

Zanaga et al. (2022), [ESA WorldCover 10 m 2021 v200](https://doi.org/10.5281/zenodo.7254221), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [product manual](https://worldcover2021.esa.int/data/docs/WorldCover_PUM_V2.0.pdf) explains the classes and attribution. Each generated entry under `film/metro-extents/bounded/audit` lists the exact public source GeoTIFF URLs, the sample count, the anchor, the converted file's SHA-256, the compressed size and summary statistics. The maps were cropped, aggregated, quantized and converted to indexed PNG.

Use this on-map credit for the derived layers.

> © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium

The extractor reads native samples at 1/12,000° from the public 2021 v200 Map products, using only the required windows. Each sample goes to the 100 m cell containing its centre. There is no resampling through an overview or averaging of categorical codes. The cells count samples of each class independently and divide by the number of source samples in that cell. Blank code 0 occurs offshore. For these 100 areas the extractor checks that every blank pixel's nonblank cardinal neighbours are class 80 and then interprets the blank parts as water. This is an inference. A missing tile, unexpected class or blank next to another land class fails the import.

Values round to the nearest of 16 levels per channel. Indexed palettes preserve all rounded dry cells exactly. In mixed cells, no channel can be displaced more than one level by palette compression. Zero versus positive and the 50% water threshold survive that second step. Fractional coverage under half a quantization step can disappear in the initial rounding. The current set uses 142 distinct source tiles, 8,942,930,009 native pixel samples including repeated reads of overlapping regions, and 64 million final cells. It contains 94,731,223 inferred offshore samples. Palette reduction changes 462,817 of the 64 million cells. Total PNG size is 21,835,663 bytes. The largest file is 437,920 bytes. All decoded RGBA tiles together would require 256 MB before GPU copies. Load only nearby tiles and maintain a bounded cache.

## Reproduce and check

Run from the repository root. The tested Python environment had NumPy 2.6.0, Pillow 13.0.0 and Rasterio 1.5.2 with GDAL HTTP support. The default output uses `film/metro-extents/bounded`. Existing outputs with matching centres and hashes are reused. Use a new output folder to force a fresh read.

```sh
python3 tools/earth/metro_check.py
python3 tools/earth/metro_extents.py --jobs 4
python3 tools/earth/metro_check.py --images film/metro-extents/bounded/palette --audit film/metro-extents/bounded/audit
python3 tools/earth/metro_check.py --audit film/metro-extents/bounded/audit
```

The first command works offline. It checks one file per district, dimensions, palette encoding, opacity and geographic controls for the Thames, Hudson, Lake Michigan, Central Park, San Francisco’s Richmond District and the City of London. The second requires network access and regenerates every image. Each worker holds the native sample grid in memory. Use `--jobs 1` to reduce memory use. The third checks the fresh copies against their reports. The fourth compares the repository files with those reports, including the source anchors and PNG hashes. Compression libraries may affect hashes, so compare decoded arrays if encoders differ. Review the results before installing the new PNGs in `apps/omnia/metro/fields/`. Keep audit files out of the browser build.

To recheck selected cities independently, run the extractor with a new output path and their module names. The two cities below agreed byte for byte with the repository PNGs on a second read.

```sh
python3 tools/earth/metro_extents.py --out film/metro-extents/repeat london new-york
cmp apps/omnia/metro/fields/london.png film/metro-extents/repeat/palette/london.png
cmp apps/omnia/metro/fields/new-york.png film/metro-extents/repeat/palette/new-york.png
```
