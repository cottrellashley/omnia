# D-0172: The ground as it is seen from above lies in tiles of a picture

- Date: 28 December 2026
- Status: accepted. The 256 slots, and how large the steps of a colour are, are proposed
- Decided by: the agents that bring in today's Earth and the planets
- Raised by: the first real maps. An outline says where a coast lies. It cannot say how a wood, a field and a town differ all over a globe, or how Jupiter looks

## Decision

**A map may have a picture under its layers.** The recipe gives it in `picture`, for the whole life of that map. It shows the land. Where there is water, the look of the body itself shows. A tile of it tells these for each place:

| What | How finely |
|---|---|
| Its colour: the share of the light that the ground throws back, for red, green and blue | 256 pixels across a tile |
| How far the nearest shore is, on land and on water | The same |
| How steeply the ground rises, to the right and up | 128 pixels across a tile |
| How far the nearest narrow river is, and the nearest road | The same |

Distances stay clean when they are enlarged. So shores, rivers and roads stay sharp lines at any width.

**A page holds a tile folded.** The light, the hue, the shore, the slopes and the lines are eight planes. Each is folded five times by a wavelet (Cohen, Daubechies and Feauveau, 9 and 7), and written in whole steps. Reading it only adds and multiplies, so every machine gets the same picture.

**A recipe gives its picture in sheets.** A sheet holds some tiles of one level that lie side by side on a face. It comes in one of two forms.

- **Drawn:** two PNG files, as whoever makes the map draws them.
- **Folded:** one file with the tiles just as pages hold them. `npm run fold -- <the folder of the world>` makes it out of a drawn one, and writes it into the recipe. It gives the same pages, bit for bit.

Every file is named with the first 32 digits of its SHA-256, so a recipe says which picture it means. Folded sheets lie in the repository beside their recipe. Drawn ones do not.

**The chip has room for 256 such tiles,** in slots of 340 KiB: 85 MiB in all.

**A look says how much steeper its hills are told.** From far above true slopes hardly show, so the Earth's are told steeper. A body without air has high hills beside its size, and nothing veils them. The looks for bare rock, ice and sulphur ask for 0.06 of what the Earth gets, and that for red dust for 0.1. No hill is told gentler than it is.

## Why

- The four bodies of the first try are the Moon, Mercury, Mars and Jupiter. As drawn sheets they weigh 132 MB, and folded 15 MB. That is about 11 KB for a tile.
- Sheets that lie outside the repository have to be fetched whenever the site is built. Then the build fails when that place is away. With the folded ones a clean copy is whole.
- A picture of a globe has up to 200 tiles of its level at a width where the globe has just filled it ([D-0090](0090-space-is-seen-in-perspective.md)). With 192 slots they pushed each other out, and the picture stayed coarse.
- With the rule for the Earth, the walls of the Moon's craters stood 26 times too steep and turned into black pits.

## What it gives up

- Folding loses what an eye hardly sees. A picture cannot be got back from its folded sheet as it was drawn.
- When the steps of a colour change, every folded sheet has to be made anew from the drawn ones. Those lie on the machine of whoever made them. `tools/bodies` makes the ones of the planets again out of the maps of NASA and the USGS.
- A picture has one look for the whole life of its map. A crossing from one picture to another by date is still to come.
- Each map in the repository stays in its history, also after it is replaced. So a map goes in when it is right.

## What it changes

`docs/design.md`: "One surface, from orbit to a street" and "The fixed room". `docs/plan.md`: the row of `tools/bodies`. `docs/sources.md`: the maps. `CONTRIBUTING.md`: "The real map of a planet". In the code: `contract/pictures.ts`, `cook/map`, `cook/command/fold.ts`, `engine/run/held.ts`, `engine/stages/surface/from-above.wgsl`, `kit/looks` and `tools/bodies`.

## How it is tested

- `tests/contract/pictures.test.ts`: a tile comes out of its page as it went in, to within the steps.
- `tests/cook/pictures.test.ts`: folded sheets give the very pages of drawn ones, and a broken or a changed file is refused.
- `tests/cook/fold.test.ts`: the command folds a world whose recipes are written in each of the forms that a recipe can have.
- `tests/content/maps-from-above.test.ts`: the maps in `content/cosmos` lie the right way round, by places that anybody can look up.
- It belongs to gates 8 and 14.
