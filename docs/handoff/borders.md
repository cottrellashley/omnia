# Follow borders back to Sumer

Open [Borders in Omnia](https://omnia-zeta-six.vercel.app/omnia/?borders=on) and choose **3400 BC**. The first map highlights the Sumerian City-States. Choose **Read in Pages**. One outline groups cities that had their own rulers. Follow the link to the Akkadian Empire in Pages. **Visit in Omnia** takes you back to the globe.

In **Find**, choose **First civilisations** for a wider map at 3000 BC, search by name or enter a year. Drag the slider from 3400 BC to 2024 or use the arrows to step between changes anywhere in the atlas. Try **2300 BC**, **2200 BC** and **2100 BC** over Sumer. The name disappears and returns. Rewind to see the same outline for the same year.

The world address after `#` keeps the place and date. Put `?borders=on` before it to show the View. Choosing an outline replaces `on` with its id so the highlight travels with the link. [A reading](https://omnia-zeta-six.vercel.app/omnia/?page=border/sumerian-city-states) uses `?page=border/<id>`. Once the catalogue has loaded, type a name in the [Pages](pages.md) Library to find a territory without moving the world.

The overlay traces frontiers and names. A selected territory has a gold line. Interiors stay clear so that water and relief remain legible. Hit testing still uses the whole territory, including holes. Near the surface the line breaks up and a notice explains the limits of the reconstruction.

## What the lines mean

[Bennett and colleagues](https://doi.org/10.1038/s41597-025-04516-9) reconstruct one account of political territories. A frontier can be uncertain or disputed. The atlas leaves disputes unmarked. A blank can mean missing evidence. In early periods one outline may stand for centuries. The last changes in this edition are in 2014. The atlas carries those outlines through 2024. Use it for historical comparison, never to settle a present claim or locate a property line.

## Sources

The source is [Cliopatria v0.2.2](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/04b4e06bb4cce4f4834a057efbd23d4453619256), Seshat Global History Databank, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Context Space](https://github.com/cottrellashley/context-space/blob/e2c43e8e76ecd4be0e3b11f198183a5263db0f63/tools/history/borders.ts) simplified shared outlines together at a 3 km interval, rounded to 0.01° and split them by period. The region beside a name is a catalogue heading. Territories may reach beyond it.

Omnia’s [catalogue](../../apps/omnia/borders/data/borders.atlas) and 15 period files match the [Context Space files](https://github.com/cottrellashley/context-space/tree/e2c43e8e76ecd4be0e3b11f198183a5263db0f63/packages/assets/src/history/data) byte for byte. Omnia renames `borders.json` and `borders-01.json` through `borders-15.json` to end in `.atlas`. They still contain JSON.

## How Omnia uses the atlas

- [The View](../../apps/omnia/borders/view.ts) draws on Earth between 12 km and 30,000 km across. Before 3400 BC it draws no territories. After 2024 it shows the 2024 map with a note. [The loader](../../apps/omnia/borders/load.ts) keeps two decoded periods for rewinding.
- Cliopatria includes the first and last years of each span. Context Space converted the dates to calendar years with 1 BC at zero and made `to` the first year absent. The last file repeats the 2024 map for 2025. [Omnia’s date controls](../../apps/omnia/borders/dates.ts) stop at 2024. The source gives only the year. Omnia picks the day and hour of a visit for daylight.
- [The reader](../../apps/omnia/borders/records.ts) joins shared lines into rings and selects the spans for the year. An outline switches at the start of its year. Never fill gaps from the catalogue’s first and last dates. [The drawing](../../apps/omnia/borders/draw.ts) uses the globe’s projection. [The book](../../apps/omnia/borders/book.ts) offers 1,551 mapped names. The 43 larger groups help with search but have no outline of their own.

## Replacing the data

Keep the source revision, licence and changes with the credit. Check each file against the source with `git hash-object`. Update the file list in the loader and rebuild [years.json](../../apps/omnia/borders/years.json) from all span starts and ends within coverage, sorted numerically without repeats. Check the date limits, example visits, article links and gaps again.

Run `npm test -- tests/omnia/border` for the focused checks, then `npm run verify`. Try a direct link, the Sumer rewind and a visit from Pages. For a single boundary with its own evidence, see [dated geography](geography.md).
