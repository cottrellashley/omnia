**The map of all five boroughs of New York from 1624 to today, packed for the engine Omnia.** It is a data base made from OpenStreetMap and other free maps, and it is free to take.

## Terms

Everything in the files below is offered under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Whoever publishes a data base made from them offers it under the same licence, and names the sources as they are named here. No part of the engine is in these files, and no artwork. No licence has been chosen for those.

## Where it comes from

| What | From | Terms | To be named as |
|---|---|---|---|
| Buildings, streets, water, land and what it is used for | [Overture Maps](https://docs.overturemaps.org/attribution/), release 2026-12-16.0 | ODbL 1.0 | © OpenStreetMap contributors, Overture Maps Foundation |
| Heights of the bare ground | [U.S. Geological Survey](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits), 3D Elevation Program | In the public domain | Heights of the ground: U.S. Geological Survey |
| Colours of the roofs and of the ground | [Copernicus Sentinel-2](https://sentinels.copernicus.eu), summer of 2025 | Free, full and open | Contains modified Copernicus Sentinel data 2025 |
| Places, heights and widths of the trees | [High Resolution Canopy Height Maps, version 2](https://registry.opendata.aws/dataforgood-fb-forestsv2) | [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) | Meta and World Resources Institute, High Resolution Canopy Height Maps. Source imagery © 2016 Vantor. The place, the height and the width of each tree were worked out from it |
| Sizes and opening days of the four great bridges over the East River, and the years of well-known buildings | Wikipedia, on [the bridges](https://en.wikipedia.org/wiki/Brooklyn_Bridge), [the tallest buildings](https://en.wikipedia.org/wiki/List_of_tallest_buildings_in_New_York_City) and [the housing estates](https://en.wikipedia.org/wiki/List_of_New_York_City_Housing_Authority_properties) | [Creative Commons Attribution-ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Only sizes and dates were taken from it, and no text | Wikipedia contributors |
| Sizes of the Statue of Liberty | [National Park Service](https://www.nps.gov/stli/historyculture/statue-statistics.htm) | In the public domain. Only sizes were taken | National Park Service |
| Heights, years, stone and metal of the landmarks | Landmarks Preservation Commission of New York, National Park Service, United Nations, The Skyscraper Museum and Wikipedia | Facts alone. No text and no picture was taken | Facts about the landmarks: Landmarks Preservation Commission of New York and others |
| How many people lived in each borough at each date, and the lines and years of its ferries, its streetcars and its street lamps | U.S. Census Bureau, the Department of City Planning of New York and Wikipedia, on [the people](https://en.wikipedia.org/wiki/Demographic_history_of_New_York_City), [the ferries of the East River](https://en.wikipedia.org/wiki/List_of_ferries_across_the_East_River), [those of the Hudson](https://en.wikipedia.org/wiki/List_of_ferries_across_the_Hudson_River_to_New_York_City) and [the streetcars](https://en.wikipedia.org/wiki/List_of_streetcar_lines_in_Manhattan) | Facts alone. No text and no picture was taken | U.S. Census Bureau and Wikipedia contributors |
| The dates of 21 moments, from the first Dutch settlers to One World Trade Center | Museums, libraries and offices of the city and the country. The recipe names each one with its page | Facts alone. No text and no picture was taken | Each as the recipe names it |

The shapes of the houses above their outlines, their colours, and all people, carts, cars, boats and lamps since 1624 were worked out by rule from these maps. None of them shows a real car or a real person.

**The past is worked out, and mostly not known.** The years of some 13,000 well-known buildings, estates and bridges were looked up. About 600 of them are from memory, and so are the lines of four old roads on Manhattan north of the town. The recipe says so of each. When every other house was built, what stood in its place before, and how the woods and marshes gave way to streets was worked out by rule from the map of today and from a few hundred dates. The recipe says of each thing how sure it is.

## The files

- `recipes.tar.gz` is the whole map as a recipe: the ground, 1.2 million solids of the buildings of today and 0.4 million of those that are gone, streets, water and trees.
- A file with a name such as `0123456789abcdef.tar.gz` is a pack: finished pages made out of that recipe. The name says which state of the engine it fits. A build of the page looks for the one that fits by itself, and nobody needs to fetch it by hand.

How packs work is written in [decision note D-0157](https://github.com/cottrellashley/omnia/blob/main/docs/decisions/0157-a-whole-city-comes-in-a-pack.md).
