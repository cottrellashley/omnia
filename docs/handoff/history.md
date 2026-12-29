# From a place in history to an idea

**Try the two directions.** Open [Omnia](https://omnia-zeta-six.vercel.app/omnia/) and choose History. Visit Saratoga on 17 October 1777. Open the cross. Read the account of the surrender, then follow **Two treaties in Paris**. The Earth stays over New York. **Visit Paris** takes it to France on 6 February 1778. Open **Alliances** and change the two seals. Read the [National Archives transcript](https://www.archives.gov/milestone-documents/treaty-of-alliance-with-france), particularly Article 8. The exercise asks a hypothetical question. It leaves the date and the picture alone.

Or begin in [Alliances](https://omnia-zeta-six.vercel.app/omnia/?page=alliances), without History. Follow Benjamin Franklin to his letter from Auray. Use **Visit Auray** if you want to go there. In Pages, **Library** searches the authors’ titles, questions, places, dates and prose. The magnifying glass in the world still looks for things and moments in the release.

## Bring your own geography

Open **History → Map a life** or **Open file**. [The file guide](geography.md) covers dated regions, moving groups, editing and downloads. [How to contribute](contributions.md) explains which changes need review. The account below describes the original collection. Its independent points use the same globe and date operations as local files.

## What a mark promises

The first collection covers seven documented days. The hour is chosen for daylight. Geography provides context. It is not evidence of the weather, buildings or troop positions that day. Coordinates place labels over settlements and battlefield areas. Substantial claims and the place each point represents belong with the episode. The question of the French alliance has many causes. See the [campaign chronology](https://www.nps.gov/sara/learn/historyculture/campaign-timeline.htm) and the [account of the negotiations](https://history.state.gov/milestones/1776-1783/french-alliance).

- From the first documented day through the last, a dot means a past or current stop, a cross a battle episode. The halo marks the current day. Earlier points say where something happened then. No line or moving person fills an unknown interval.
- The world clock is authoritative. Jumping and rewinding use the same filter. Outside the collection no marks appear. When several places would overlap the latest wins. All dates are accessible from the list.
- The mark follows [the actual globe](../decisions/0275-showing-a-surface.md) between 30,000 km and 12 km across, while the surface is available. It disappears beyond the horizon. Do not use this projection for a mark on a house, a mountain or a drifting plate.
- **Read** opens a pinned Page. **Read next** connects dates across accounts. The arrows above the map travel between dates. **Return** restores the view from before the first intentional visit in this session. **Hide History** leaves the current view and the book intact. Return is unavailable after a reload until another visit.
- A shareable link keeps the selected collection visible with `?history=on` and a pinned article or episode with `page=`. The engine still owns the hash. Figure choices, the previous world and the reading trail stay local to the visit.

### Visiting from a sample

A street or brick can disappear on the date of an earlier event. For a visit back in time from below the map range on Earth, [the visit plan](../../apps/omnia/history/chronicle.ts) pauses the clock and flies at the departure date. Only a later settled picture of the requested body, angles and width can trigger the date change. The caller supplies that picture with the action. A manual world move, a replacement visit, Return or Hide discards the pending date. A map that never settles cannot confirm arrival. Return restores the original view directly.

## Extending the original book

1. In [the records](../../apps/omnia/history/records.ts), give the subject an id, kind, title, lead, question, account, named sources and related subject ids. The [types](../../apps/omnia/history/types.ts) are the checklist. An idea can stop here.
2. Add one episode per attested stop or battle stage. Use an independent id, the subject id, a Gregorian date, a representative place, its latitude and longitude, the extent that the source supports, an account and citations. The scope here is one collection with distinct dates. Keep the location distinct from any claim about a person's precise whereabouts.
3. [The chronology](../../apps/omnia/history/chronicle.ts) sorts across subjects and translates dates using the release calendar. [The View](../../apps/omnia/history/view.ts) handles the date list, overlaps and marks. [The book](../../apps/omnia/pages/history.ts) groups episodes by subject. A custom figure like [the two seals](../../apps/omnia/pages/alliance.ts) is optional.
4. Run `npm test -- tests/omnia/chronicle.test.ts tests/omnia/project.test.ts tests/omnia/history.chip.test.ts tests/omnia/omnia.chip.test.ts --maxWorkers=1`. Also try a cold link, a direct jump, a rewind, a docked window and the same idea without the View.

The original book is small. Before adding thousands of lives, split a compact place and time index from article bodies, select by geographic extent, scale and interval, support simultaneous events and let shared events refer to multiple participants and accounts. A campaign can now use dated lines, tracks and changing territory with separate source text for each claim. A disputed movement needs alternative accounts. Never infer one from two points. Neither the article nor the View owns a tour. A caller can use public actions independently.

The [lives](https://github.com/cottrellashley/context-space/blob/e2c43e8e76ecd4be0e3b11f198183a5263db0f63/apps/universe/src/lives/index.ts) and [finds](https://github.com/cottrellashley/context-space/blob/e2c43e8e76ecd4be0e3b11f198183a5263db0f63/apps/universe/src/finds/index.ts) in Context Space were interaction references. No code was imported.

[Pages](pages.md) · [Knowledge](knowledge.md) · [Handoff](README.md)
