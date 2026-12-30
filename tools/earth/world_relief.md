# Worldwide elevation and ocean depth

[NOAA National Centers for Environmental Information, ETOPO 2022 15 Arc-Second Global Relief Model](https://doi.org/10.25921/fd45-gt74), accessed 30 December 2026. NOAA releases the data under [CC0 1.0](https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.dem%3Aetopo_2022).

Omnia uses the [60 arc-second surface GeoTIFF](https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif). It includes present-day ice surfaces and the ocean floor. Heights are metres relative to the EGM2008 geoid. Each 10 arc-minute cell averages 10 × 10 source samples, weighted by spherical area and slightly towards the centre to retain ridges. Small islands, summits and coastal detail need finer data.

[The binary grid](../../apps/omnia/world-relief.bin) contains 2,160 × 1,080 little-endian unsigned 16-bit values with no header. Read rows north to south, each west to east. Cell centres start half a cell east of 180°W and half a cell south of 90°N. Wrap longitude and clamp latitude. Decode metres as `(value - 32768) / 2`.

## Rebuild

Run from the repository root. [The converter](world_relief.py) checks both SHA-256 digests before writing. To reuse a local copy of the 466 MB download, append `--source path/to/ETOPO_2022_v1_60s_N90W180_surface.tif`.

```sh
uv run --python 3.13 --with numpy==2.6.0 --with rasterio==1.5.2 tools/earth/world_relief.py apps/omnia/world-relief.bin
```
