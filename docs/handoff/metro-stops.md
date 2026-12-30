# Dated visits within a city

A stop opens the same city at a selected date, position and width. The visitor can still move the time slider, pan elsewhere or zoom into the surrounding streets. The [atlas control](../../apps/omnia/atlas/view.ts) discovers JSON arrays in `apps/omnia/metro/stops` by district ID. A city without an authored array falls back to its settlement estimates.

The first four guides contain 80 places and dates.

| City | Visits | Useful comparisons |
| --- | ---: | --- |
| [London](../../apps/omnia/metro/stops/london.json) | 27 | Compare the old walled town, the western trading port and the return inside the walls. See the [boundary evidence](london-history.md). |
| [Paris](../../apps/omnia/metro/stops/paris.json) | 16 | Follow the shift from the [Left Bank](https://archeologie.culture.gouv.fr/paris/fr/la-ville-du-haut-empire) to the [fortified island](https://archeologie.culture.gouv.fr/paris/en/late-roman-city). Return to the Louvre as a fortress in 1190 and a museum in 1793. |
| [Rome](../../apps/omnia/metro/stops/rome.json) | 19 | Visit the same [aqueduct crossing](https://www.turismoroma.it/en/places/porta-maggiore-and-tomb-marcus-vergilius-eurysaces) in 52 and 272 CE. The later wall incorporated it as a gate. |
| [Tokyo](../../apps/omnia/metro/stops/tokyo.json) | 18 | Return to the Sumida after the [1657 fire](https://www.library.metro.tokyo.lg.jp/portals/0/edo/tokyo_library/english/machi/page2-1.html) and the [1923 earthquake](https://tokyo-resilience.metro.tokyo.lg.jp/en/kanto-daishinsai/). The locations give context to two very different periods of rebuilding. |

## Add another place

Use the existing district ID for the filename. Give each stop one integer `year`, short `title`, approximate `ground` pair in longitude and latitude, `width` in metres, HTTPS `source` for the historical statement and brief `note`. Keep the array sorted by year. The year is the lookup key within the city. Combine events that share a year or pick a nearby year supported by the evidence. The entries are discovered at build time.

- Use the atlas calendar. Year 0 is 1 BCE. Rome’s first entry, −752, selects 753 BCE and explicitly describes a tradition.
- Separate the historical claim from the camera placement. The coordinates and framing are editorial choices. A stop cannot date a neighbouring house, identify a wall’s exact line or guarantee a particular building is drawn. Earlier sites often have a different riverbank or street plan.
- Keep uncertainty visible. Paris in 150 and 350 represents a century in each case. Tokyo in 1661 represents a crossing already present by the early 1660s. The National Diet Library’s [bridge entry](https://www.ndl.go.jp/en/landmarks/sights/ryogokubashi) gives 1659 while its [river history](https://www.ndl.go.jp/en/imagebank/column/hanabikawabiraki) gives 1661.
- Cite a page supporting the date and place. The links here lead to museums, municipal and national archives, public bodies, monument custodians and transport operators. Some sources are in the language of the city. The notes are original summaries.

## Check the result

From the repository root, check every stop against the published survey origin and chronology. The square-frame check covers the short viewport dimension. Also sample wider and taller screens with the actual [modern vector pack](metro-data.md), especially after adding peripheral locations. Tile availability and historical coverage are separate checks.

```sh
node --input-type=module <<'JS'
import { readFileSync, readdirSync } from 'node:fs';
import { fieldRadius, local, regions } from './apps/omnia/metro/region.ts';
const read = name => JSON.parse(readFileSync(name, 'utf8'));
const atlas = read('apps/omnia/atlas/directory.json');
const path = 'apps/omnia/metro/stops/';
for (const file of readdirSync(path).filter(f => f.endsWith('.json'))) {
  const id = file.slice(0, -5);
  const survey = atlas.find(r => r.id === id && r.kind === 'district');
  const entries = read(path + file);
  if (!survey || !regions[id] || !entries.length) throw Error(file);
  let prior = -Infinity;
  for (const {year, title, ground, width, source, note} of entries) {
    const [x,y] = local(ground, survey.ground);
    if (!Number.isInteger(year) || year <= prior || year < regions[id].years[0][0] ||
        year > survey.end || !title || !note || new URL(source).protocol !== 'https:' ||
        !Number.isFinite(x+y+width) || !(width > 0) ||
        Math.max(Math.abs(x), Math.abs(y)) + width / 2 > fieldRadius)
      throw Error(file + ' ' + year);
    prior = year;
  }
  console.log(id, entries.length);
}
JS
```

Then open the city, choose a dated place, change scale and move the slider away from that year. Confirm that the location and citation match the selected stop and that the old stop’s note is released when leaving its date.
