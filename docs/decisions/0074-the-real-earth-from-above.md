# D-0074: The real Earth is one even picture out of three public maps

- Date: 28 December 2026
- Status: accepted for the picture. That the public page shows it, with its credits, is the owner's word. How bright and how green it is, is ours and may change
- Decided by: the agent that draws the Earth from space
- Raised by: R44 and the owner's words on one zoom from the Big Bang into New York. The Earth had made-up colours inside its true coasts, and the coasts were angular from 1,000 km down

## Decision

**The whole Earth lies in a picture from above ([D-0172](0172-the-ground-as-seen-from-above.md)),** at levels 0 to 4. A pixel is 2.4 km wide at the finest. The 30 folded sheets weigh 12.2 MB, and `content/cosmos/earth.yaml` names them. They take the place of the outlines of coasts and ice.

| What it shows | Where it comes from | What was done to it |
|---|---|---|
| The colour of the land | The Sentinel-2 mosaic of 2020, at 1.9 km a pixel: ten days in August and ten in February | At each place the date with less haze and cloud counts. What is left of the haze is taken off, by how blue the darkest ground round a place is |
| Coasts, lakes, rivers and ice | Natural Earth, 10 m | The far shore is told in pixels, so a coast stays sharp |
| The slopes of the ground | Terrain Tiles, at 2.4 km a pixel | A sheet of ice is calmed, because most of what the heights show there is the noise of the measuring |

**No cloud is in the picture.** Clouds have a map of their own that moves ([D-0073](0073-clouds-of-a-real-sky.md)).

**Where the satellite saw nothing, a rule fills in.** The mosaic ends at 72 degrees north and leaves out Antarctica. Bare ground there has the colour of the nearest ground that was seen. Ice is white, a little bluer where it lies low. Within 9 degrees of the South Pole the ice is even, because the surveys run together there.

**It stands for the time from 2.6 million years ago on.** No land has moved by 200 km since. Ice and shores go by their date ([D-0078](0078-the-real-earth-goes-through-the-ice-ages.md)). Fields and towns are those of 2020, also for a date in the Bronze Age. That is wrong, and it stays until the land has a cover by date.

**The page says whose maps these are.** Under "Sources and credits" it lists each source of the world with its credit, its licence and a link. The build writes the list out of the recipes, so a source that is added shows up by itself.

**The shine of the Sun on the sea is softer.** Beside true colours the old one stood out as a white disc.

## Why

- Of the open maps of the whole Earth, this mosaic is the newest one without clouds that may be used on a public page, also for a page that would charge one day. It asks for a credit alone.
- One picture for the whole globe has no seam. The first trial had two sources of colour, and a line ran through Europe.
- 2.4 km a pixel is as fine as a view of 640 km needs, and there the drawn ground takes over. Finer levels are made for the places that the way down leads through, such as New York.

## What it gives up

- One season for ever: green summers in the north, and no snow on its plains in winter.
- The sea is one blue from shore to shore, and the night side has no lights. The maps for both are here, and a tile has no room for them yet.
- **What the ground is made of is no longer told away from New York.** An outline had a material, and a picture has none. So a zoom into the Sahara would find the material of the body itself, which is water. It has to be mended before matter opens there.
- The scripts that drew the sheets are not in the repository yet.

## What it changes

`docs/sources.md`: the three maps, and the row on the old outlines. In the code: `content/cosmos/earth.yaml`, `tools/build/worlds.ts`, `apps/omnia/sources.ts` and `engine/shared/light.wgsl`.

## How it is tested

- `tests/content/maps-from-above.test.ts`: deserts, forests and ice are where they are, and 16 places lie on land or in water as anybody can look up.
- `tests/cook/offered.test.ts`: the site gets a list of the sources of a world, with their credits and licences.
- `tests/omnia/site.chip.test.ts`: a visitor opens the list and reads a credit.
