# What people have built, by part of the world and by age

29 December 2026. Three tables, made by `houses.py` beside them.

| Table | Rows | What a row is |
|---|---|---|
| `houses.csv` | 148 | A sort of house |
| `landmarks.csv` | 60 | The large building of a place: a temple, a church, a mosque, a windmill, a stadium |
| `plans.csv` | 44 | How a town or a village was laid out |

**Where it comes from.** From general knowledge of the history of building. No source was read for a single row, and nothing was measured. So it is typical, and says nothing about any one real house.

## How to read a row

- `from`, `until`: years, below 0 before Christ. 2100 means that it still goes on. A house that was built goes on standing after its sort is no longer built.
- `parts`: the regions of the United Nations in small letters, as in the contract of the settled places.
- `climate`: empty, or one of "cold", "very cold", "cold and dry", "dry", "hot", "hot and wet", "temperate". My measure for them, by the numbers of the climate page: cold is a coldest month below -3 degrees Celsius, very cold a warmest month below 11, hot a coldest month above 15, dry less than 400 mm of rain a year, hot and wet is hot with more than 1,000 mm. These limits are proposed.
- `box`: empty, or west, south, east, north in degrees. It keeps apart what one part of the world holds side by side, such as China, Japan and Korea.
- `where`: "centre", "town" (between centre and edge), "edge" and "village".
- `stands`: "row" is wall to wall, "free" has room all round, "yard" lies round a yard of its own or behind a wall.
- `walls`, `roof`, `cover of roof`: the names in `kit/looks/walls.ts`, in the contract and in `kit/looks/roofs.ts`.
- `wide` lies along the street, `deep` away from it. Both in metres, with the usual range.
- `much`: how often this one is taken, beside the others that fit.
- `round`: "yes" where the house is round.

## Which one is taken

1. Take the rows whose years, part, climate, box and `where` fit.
2. If none fits, "centre" and "edge" take those for "town", and "town" and "village" take each other's.
3. Draw one by `much`. The rows with a box or a climate already have more of it, so they win where they fit.

Every part of the world has a house at every date from 9500 BC on, but Micronesia and Polynesia, where nobody lived before some 1500 BC.

## What makes a place look like itself, seen from above

The colour of the roofs does most of it, then the shape of the roof, then how close the houses stand. Terracotta round the Mediterranean, grey tiles in China, straw in most villages of the world before 1800, flat mud from Morocco to the Indus. So with few sorts of houses, give the colours first.
