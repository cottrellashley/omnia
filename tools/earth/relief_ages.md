# Elevation carried by moving plates

[The offline builder](relief_ages.py) stores a regional elevation estimate for each patch of surviving crust every five million years. Look up a location in the plate's **present-day coordinates**, even while the plate turns. Coastlines, inundation and ice have their own layers. Fine detail drawn between these samples is illustrative.

## Data and attribution

* Christopher R. Scotese and Nicky M. Wright, [PALEOMAP Paleodigital Elevation Models (PaleoDEMS) for the Phanerozoic](https://zenodo.org/records/5460860), 2018, v2, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The build uses the six-arcminute NetCDF grids.
* Á. T. Kocsis and C. R. Scotese, [PaleoMAP PaleoCoastlines data](https://zenodo.org/records/7994000), 2023, v7.3, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The rotation file and partition polygons come from the included **v3** model, as used to build the old sea outlines. See [Mapping paleocoastlines and continental flooding during the Phanerozoic](https://doi.org/10.1016/j.earscirev.2020.103463).

Omnia reprojects these reconstructions into a moving reference frame, addresses gaps and isolated ocean spikes, averages the heights and encodes them in a smaller grid. These are model estimates. A modern mountain's exact shape or position cannot be inferred for an ancient date from this atlas.

## Reproduce the atlas

Run from the repository root. Keep archives and Python packages in the ignored work directory. The builder checks both archives against pinned SHA-256 digests before reading them.

```sh
mkdir -p film/age-work
curl -fL 'https://zenodo.org/records/5460860/files/Scotese_Wright_2018_Maps_1-88_6minX6min_PaleoDEMS_nc.zip?download=1' -o film/age-work/dem6.zip
curl -fL 'https://zenodo.org/records/7994000/files/paleomap_global_plate_model_v3.zip?download=1' -o film/age-work/model3.zip
uv venv --python 3.12 film/age-work/.venv
uv pip install --python film/age-work/.venv/bin/python numpy==2.6.0 h5py==3.16.0 pygplates==1.1.0
film/age-work/.venv/bin/python tools/earth/relief_ages.py --work film/age-work --output apps/omnia/relief-ages.bin --check
```

Omit `--check` to write the file. The expected SHA-256 is `de7bfba1554d860511e95816f38b824fa1a1f75c45cb18b764cbf81cffa6152a`.

## Layout and sampling

The headerless file contains 7,063,200 bytes. The offset of cell `(x, y)` at age `t` million years is `((t / 5) * 180 + y) * 360 + x`. The 109 frames run from 0 through 540 Ma. Each starts at 179.5° W, 89.5° N and proceeds east, then south, in one-degree cells. Wrap longitude and clamp latitude.

Each unsigned byte from 0 to 254 encodes metres above sea level in steps of 32 m, saturated at 8,128 m. Water and land that rounds down to sea level both use 0. **255 means unknown.** Discard unknown samples before spatial or temporal interpolation and renormalize the remaining weights. Where there is no support, use a fallback. The atlas cannot locate land that disappeared completely or date a mountain before the oldest frame.

1. At 0 Ma the source covers the whole globe. At older dates, reconstruct only present land, shelves and slopes above −3,500 m, matching the sampling domain of the old sea maps. The smallest overlapping spherical region takes precedence. Use the validity of each piece of crust to within half a time step. Missing rotations give no estimate.
2. Each cell contains 25 sample centres. For a gap in the present plate mask, extend the neighbouring polygon by at most one 0.2° sample only where at least two of the eight surrounding samples agree and none disagree. Rotate the sample itself and look up its own elevation. No height is copied across the gap.
3. In the source, positive spikes above 7,000 m flanked by water deeper than 3,500 m on opposite sides at 0.5° are treated as trench artifacts. Replace them with the mean of those depths. For each rotated sample, interpolate the original signed grid bilinearly, then clip submerged heights to zero. Average supported samples within a cell by spherical area. Round to the nearest millimetre to remove integration noise before rounding half up to the output code.
4. For a coordinate check, cell `(265, 57)` at 85.5° E, 32.5° N has code 153 today and 1 at 100 Ma. Cell `(191, 42)` at 11.5° E, 47.5° N has codes 40 and 2. Cell `(138, 41)` in the present Atlantic changes from 0 to 255.
