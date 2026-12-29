# Put a life, a boundary or a battle on the globe

In [Omnia](https://omnia-zeta-six.vercel.app/omnia/), open **History → Map a life**. Give the life a name. For each memory enter its name, date, longitude and latitude. Or close the menu, centre Earth and set the date, reopen History and choose **Use current place and date**. Add a note. Add a second memory. Dots work even when several events share a day.

Leave the path off if you know only the places. If you choose **Draw an approximate path**, give each stop a different day. Omnia assumes steady travel along the shorter arc between each pair. Choose **Show on globe**. Open a mark to read the memory in Pages. The date arrows visit distinct days. The list lets you choose simultaneous events. Read ↗ opens a Page without changing the world.

Choose the title above the map and **Download** to keep the file. Use **History → Open file** to load it again. **Edit life** appears for a life the form can reproduce without losing information. One local file fits at a time. **Remove** clears its marks and readings. Download first to keep your work. Hiding History keeps it available until reload. The site has no personal upload or publishing service. The file includes the full text and coordinates. The ordinary world link and browser history can reveal the viewed location and date. Consider using a town centre in place of a home.

## The smallest useful file

Save [the example file](school.omnia.json) and choose **Open file**. No code or build step is needed.

```json
{
  "version": 1,
  "id": "school",
  "title": "A year away",
  "description": "Two fictional memories. The journey in between is unknown.",
  "features": [
    { "id": "start", "kind": "point", "title": "First day", "from": "2002-09-03", "at": [-1.55, 53.8], "text": "I took the wrong bus." },
    { "id": "finish", "kind": "point", "title": "Back home", "from": "2003-06-12", "at": [2.35, 48.85], "text": "I could finally read the station signs." }
  ]
}
```

The top level always contains those five fields. A feature always has `id`, `kind`, `title` and `text`. Optional `source` is a plain-text citation. Optional `group` associates features such as one side’s route and line with the same colour. Colours repeat, so use names too. All positions are **[longitude, latitude]** in degrees. West and south are negative. Dates are whole Gregorian days in YYYY-MM-DD format. Each day begins at 00:00 UTC. The release supplies day zero and the latest visit date.

| Kind | Additional fields | What the world does |
|---|---|---|
| `point` | `from`, `at` | Mark this place from the given day. There is no implied motion. |
| `line` | `from`, `points` with at least two positions | Draw a fixed open path. One use is a front on a particular day. |
| `area` | `from`, `points` with at least three corners | Fill the region and draw its boundary. Omnia closes the ring. Omit the repeated first corner. |
| `track` | `stops`, at least two objects each with `date` and `at`, in strictly increasing date order | Start on the first date. Draw the travelled path and the current position. After arrival keep the completed path. |

Every feature may have `until`, the **first day absent**. Omit it for a persistent record. For a frontier change put the same date in the earlier area’s `until` and the successor’s `from`. Regions can split or merge. The engine never guesses correspondences between old and new corners. Give disconnected pieces their own ids. For a gap in a journey use separate features. Visiting a track stop uses midnight so the traveller is at the stop. Visiting a fixed feature chooses a convenient hour for light.

- [The changing District](../../apps/omnia/history/district.json) shows the vote, proclamation and two adjacent successor areas. It uses Virginia’s acceptance on 13 March 1847 for the jurisdiction change, following the [City of Alexandria, Stop 4](https://www.alexandriava.gov/historic-sites/african-american-heritage-trail-north-waterfront-route). The [proclamation](https://www.presidency.ucsb.edu/documents/proclamation-48-announcement-vote-retrocede-the-county-alexandria-the-state-virginia) gives a different event in September. The diagram approximates the [original square](https://boundarystones.org/) and shore. The map ends at the end of this example. It cannot resolve a property line.
- [Battle at the ford](../../apps/omnia/history/crossing.json) is fiction. Two tracks, a temporary line and a point tell the encounter. There is no battle-specific simulator. Choose 3 May and step forward, then back. Follow an individual column to read its account.
- A real account can use fewer claims. In Pages, Benjamin Franklin and the Battles of Saratoga each offer a download of their documented places. Their dates give no evidence for a timed route between them.

## Limits and checks

Use lower-case letters, numbers and single separating hyphens for ids. Start with a letter. Ids are unique within a file. The reader rejects unknown fields, ambiguous opposite endpoints, out-of-range positions, dates in the wrong order and self-crossing regions. Keep every corner within 90 degrees of the mean direction of the corners. Split larger areas into pieces. One ring per area, no holes. A change in colour cannot stand for proof, recognition of a claim or control of the ground.

The [reader](../../engine/act/dated.ts) accepts 1 to 500 features and up to 5,000 positions in all. Limits in characters are 64 for ids, 120 for titles and groups, 1,000 for sources and 4,000 for accounts and descriptions. The [file picker](../../apps/omnia/history/files.ts) accepts up to 16 MiB. These are input bounds. Speed on the two target laptops remains unmeasured.

Drawings appear on the available Earth surface between 12 km and 30,000 km across. The projection handles the horizon and the date line. Terrain, another body and the local street view require other visibility information. Personal data never defines a shader, HTML, external link, camera command or clock.

[The format](../../contract/geography.ts) · [Projection](../../engine/act/geography.ts) · [What needs a pull request](contributions.md) · [History](history.md)
