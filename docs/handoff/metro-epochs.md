# How a city changes across four dates

Each district has one indexed PNG under `apps/omnia/metro/epochs/`. A pixel carries four estimates of built surface in the same geographic cell. Compare a four-kilometre neighbourhood near 116.3357° E, 40.0776° N in Beijing across 1975, 1990, 2000 and 2020. The decoded averages climb from roughly 4% to 8%, 20% and 35%. The central City of London control remains dense throughout the series.

## Source and credit

Credit **M. Pesaresi and P. Politis (2023), European Commission, Joint Research Centre, [GHS-BUILT-S R2023A](https://doi.org/10.2905/9F06F36F-4B11-47EC-ABB0-4F8B7B1D72EA), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**. Omnia cropped and reprojected the data, converted square metres to fractions and compressed four dates into each texture. The [AWS Open Data entry](https://registry.opendata.aws/ghs-built-s/) identifies the provider, access method and licence. The acquisition on 30 December 2026 used the public World Mollweide 100 m GeoTIFFs for total built surface. Every generated audit record includes their four full URLs. The offshore guard also uses the [WorldCover fields and credit](metro-extents.md).

The [JRC handbook](https://publications.jrc.ec.europa.eu/repository/bitstream/JRC133256/JRC133256_01.pdf) describes the spatial and temporal model. The series combines Landsat and Sentinel imagery. The 1975, 1990 and 2000 dates correspond to source collection periods. The 2020 estimate extends beyond the 2018 satellite anchor. These grids describe estimated roofed area, with a different class definition from WorldCover’s built land. Neither tells us when a particular building opened, changed height or disappeared.

All sampled city cells in these four grids have nondecreasing built estimates. A mapped demolition, destruction or retreat needs separate evidence. Keep historical geometry and known dates authoritative, with the grid supplying local growth weights where evidence is sparse. Respect separately established water and park boundaries. For example, a Thames control cell has some estimated built area while the WorldCover field puts most of it underwater.

## Geographic and texture contract

Use the [same 800 × 800 north-up cells, survey origin and 100 m spacing](metro-extents.md) as the land-cover PNG. Each district spans 80 km. A cell is local to the fixed survey centre even when the historical settlement moves.

Read the PNG as unassociated RGBA data with colour conversion disabled. Alpha carries the final date. Do not premultiply it into the first three channels. For a normalized texture sample `t` decode the channels in chronological order.

```glsl
vec4 q = vec4(t.rgb, max(0.0, 2.0 * t.a - 1.0));
vec4 fraction = q * q;
```

Interpolate decoded fractions over the actual year gaps. The square-root encoding preserves detail in sparse outskirts. Linear filtering or mipmapping encoded values before squaring can understate average density. Use base texel centres for numerical comparisons. Use explicit averages of decoded values for any quantitative analysis.

## Conversion

1. `tools/earth/metro_epochs.py` reads just the intersecting windows from four cloud-optimized GeoTIFFs. Values range from 0 to 10,000 m² per 100 m square. The grid is ESRI 54009. Coordinates and source classes are checked.
2. At fixed latitude the Mollweide easting varies linearly with longitude. Split the target row at source row edges and into projected horizontal slabs at most 20 m tall. Integrate the left and right edges of each span with prefix sums. Weight the result by projected slab height and cell width, then round the equivalent built fraction to a unit in 10,000. Slab midpoints approximate the curved sides of the cell.
3. Seven coastal crops contain source no-data cells. These affect 321,625 of 64 million output cells in each epoch. The extractor assigns zero built area only after checking that the WorldCover field also has zero encoded built fraction there. This is an inference. In Karachi the mask includes vegetated cells, so a blank does not imply water.
4. `tools/earth/metro_palette.py` groups trajectories by presence in each period and separates cells that stay constant throughout. It first bins similar values, splits clusters by variance and refines them by nearest-centre assignment. Remaining palette entries target large local errors. Every positive channel uses an odd byte value so the fourth period can share exactly the same quantization via alpha. The code rejects a reversed sequence, a change in presence or a change to a fully static trajectory. Smaller increases can be smoothed or shifted among intervals.

## Reproduce and verify

Run from the repository root. The tested Python environment used NumPy 2.6.0, Pillow 13.0.0, Rasterio 1.5.2 with GDAL HTTP support, SciPy 1.18.1 and pyproj 3.8.0. The following offline check decodes every installed PNG, checks geographic controls on land and water and tests projection against synthetic constant and ramp fields.

```sh
python3 tools/earth/metro_epoch_check.py
```

Regenerate under ignored `film/metro-epochs/`. The first command needs network access and accepts one to four workers. The scripts accept a subset of district names. Reuse cached extracts only for the same inputs. For an independent run choose a fresh output directory.

```sh
python3 tools/earth/metro_epochs.py --jobs 3
python3 tools/earth/metro_palette.py
python3 tools/earth/metro_palette.py --verify apps/omnia/metro/epochs
python3 tools/earth/metro_epoch_check.py --images film/metro-epochs/palette
```

The generator writes `samples`, `palette` and `audit` beneath the scratch directory. Only the reviewed PNGs belong in the app. The audit records include sources, geographic centres, inferred blank counts, compressed sizes, errors and SHA-256 hashes. The verification command compares the installed PNGs directly to the uncompressed regridded source estimates. Independently rerunning London, Karachi and Tokyo reproduced their installed PNG bytes.

```sh
python3 tools/earth/metro_epochs.py --out film/metro-epochs/repeat/samples london karachi tokyo
python3 tools/earth/metro_palette.py --folder film/metro-epochs/repeat london karachi tokyo
cmp apps/omnia/metro/epochs/london.png film/metro-epochs/repeat/palette/london.png
```

For the 100 supplied PNGs, total compressed size is 17,909,053 bytes. The largest is 409,324 bytes. The following differences are in percentage points of a cell’s built fraction. They quantify encoding loss against the regridded JRC estimates. Historical accuracy requires separate evidence.

| Error | 1975 | 1990 | 2000 | 2020 |
| --- | ---: | ---: | ---: | ---: |
| Mean absolute | 0.178 | 0.212 | 0.245 | 0.344 |
| Root mean square | 0.597 | 0.653 | 0.727 | 0.901 |
| Largest single cell | 13.08 | 12.86 | 13.45 | 14.33 |

Each generated district is checked against a maximum absolute error of 15 percentage points per cell and a mean absolute error of 1.5 percentage points per date. Individual structures should never be inferred directly from these quantized values.

## Earlier growth estimates from 1870 to 1970

Credit **Xuecao Li and Yuyu Zhou, [gUrban v1](https://doi.org/10.6084/m9.figshare.9696218.v1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**. The [DataCite record](https://api.datacite.org/dois/10.6084/m9.figshare.9696218.v1) identifies the licence. Omnia uses the eleven historical GeoTIFFs ending in `_backward.tif` listed in the [versioned Figshare record](https://api.figshare.com/v2/articles/9696218/versions/1). The extractor checks their published file sizes and checksums. The [study](https://www.nature.com/articles/s43247-021-00273-w) describes the model used to estimate earlier urban extents. The original grid is binary at 30 arcseconds, roughly one kilometre at the equator. Each decade is a hindcast. Treat it as a weak guide to the spatial pattern of growth.

Each grayscale image under `apps/omnia/metro/urban/` measures 640 × 480 pixels. Four columns and three rows contain twelve tiles. Each tile covers the same north-up 80 km square as the other two layers at 160 × 160 samples, or 500 m per output cell. The extractor averages the source areas that overlap each local cell in the same linear longitude and latitude frame. It then applies a Gaussian with a standard deviation of 750 m and a 3 km margin before cropping. Sampling at 500 m smooths the result without adding historical precision.

| Atlas row | First column | Second | Third | Fourth |
| --- | --- | --- | --- | --- |
| Top | 1870 | 1880 | 1890 | 1900 |
| Middle | 1910 | 1920 | 1930 | 1940 |
| Bottom | 1950 | 1960 | 1970 | 1970 repeated |

A grayscale byte divided by 255 gives local coverage of the smoothed urban-extent mask. This differs from the roofed fraction above. The duplicate last tile allows the shader to read the following decade safely at the endpoint. The following sampling pattern uses metres east and south from the fixed centre. Clamp to texel centres to avoid reading the neighbouring decade. Use the base level so filtering across atlas seams cannot mix dates.

```glsl
float urbanMask(sampler2D atlas, vec2 metres, float i) {
  vec2 cell = vec2(mod(i, 4.), floor(i / 4.));
  vec2 uv = clamp(metres / 80000. + .5, .5 / 160., 1. - .5 / 160.);
  return textureLod(atlas, (cell + uv) / vec2(4., 3.), 0.).r;
}
```

Interpolate between adjacent tiles at `clamp((year - 1870) / 10, 0, 10)`. A local ratio to 1970 can modulate the fallback growth estimate for a location. Reduce the influence of this ratio where there is little 1970 support. Avoid carrying the 1870 image indefinitely into older centuries. Use the stronger local historical source where available. Even the 80 km square around Brasília has a few cells of urban weight in 1890. They cannot establish the date of that capital.

### Verify the earlier estimates

```sh
python3 tools/earth/metro_urban.py
python3 tools/earth/metro_urban_check.py --urban film/metro-epochs/gurban/palette
python3 tools/earth/metro_urban_check.py
```

The importer uses two concurrent downloads into `film/metro-epochs/gurban/` and reuses files with matching checksums. The eleven source files total about 128 MB. After downloading once, `--offline` uses those inputs directly. The second command tests newly generated images. The third tests the copies installed in the app. Both checks read the installed GHSL files locally. The 100 gUrban PNGs total 1,126,765 bytes.

The check compares the last smoothed mask to the 1975 GHSL fraction averaged over each 5 × 5 group of 100 m cells. Across the 91 regions with spatial variation the median Pearson correlation was 0.616. Subtracting each field’s mean within each 2 km distance band around the survey origin left a positive relationship in 88 of those 91, with a median correlation of 0.425. This tests whether the pattern says more than distance from the centre. The two products have different definitions and sources. Agreement near 1975 cannot validate the earlier decades.

- The nine entirely blank windows are Angkor, Freetown, Great Zimbabwe, Hoi An, Iquitos, Mombasa, Suva, Tikal and Timbuktu. Allow fallback coverage there.
- Helsinki, Reykjavík and Yellowknife have identical masks in all decades. They need separate evidence for timing.
- Kampala, Lusaka and Nairobi have a negative residual correlation. Treat the local shapes cautiously.
- For a visual check across the decades, use a 4 km frame west of Chicago at 87.9199° W, 41.8732° N. Mean smoothed urban weight there progresses from about 0.04 in 1870 to 0.45 in 1900, 0.84 in 1930 and 0.98 in 1970.
