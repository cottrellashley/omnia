import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { linkOf } from '../../contract/link.ts';
import { shelfIn } from '../../cook/shelf.ts';
import { byDay, type Place } from './by-day.ts';
import { inWords, madeIn } from './made-in.ts';
import { openRelease } from './release.ts';
import { openScreen } from './screen.ts';
import { WINDOW } from './steps.ts';

/*
 * The command `npm run look -- <a cooked world> <a file with places> [<a folder for the pictures>] [--words]`.
 *
 * It draws any place of any body on a day, at as many widths as one likes, on the software chip. It chooses the hour at
 * which the sun shows the ground best. With each picture it says what ground the engine made there, and the link that opens
 * the same view in the page. With `--words` it draws nothing and says the rest, which takes a moment for each view.
 *
 * The file with places is a list in JSON:
 *
 *     [{ "name": "sahara", "on": "block:one/home", "at": [5, 27], "day": "2026-06-21", "widths": [8000, 1000, 40] }]
 */

interface PlaceToLookAt extends Place {
  /** The pictures bear this name, and their width in metres. */
  readonly name: string;
  readonly widths: readonly number[];
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { words: { type: 'boolean', default: false } },
});
const [world, list, into = 'looked'] = positionals;
if (!world || !list) {
  console.error('Name a cooked world and a file with places: npm run look -- cooked/cosmos places.json');
  process.exit(1);
}
const places: readonly PlaceToLookAt[] = JSON.parse(readFileSync(list, 'utf8'));
const shelf = shelfIn(join(world, 'pages'));
const release = await openRelease(shelf, basename(resolve(world)));
const screen = values.words ? undefined : await openScreen(resolve(import.meta.dirname, '../..'), shelf);
if (screen) mkdirSync(into, { recursive: true });
try {
  for (const { name, widths, ...place } of places) {
    const { view, high = 0 } = await byDay(release, place);
    console.log(`${name}, with the sun ${Math.round(high)} degrees high`);
    for (const width of widths) {
      const start = performance.now();
      const plan = await release.planned({ ...view, width }, WINDOW);
      const took = Math.round(performance.now() - start);
      const path = join(into, `${name}-${width}.png`);
      if (screen) writeFileSync(path, await screen.picture(plan));
      console.log(`  ${screen ? path : `${width} m wide`}. Its pages and its plan took ${took} ms.`);
      const made = madeIn(plan, release.known);
      if (made) console.log(`    ${inWords(made)}`);
      console.log(`    /omnia/?${linkOf({ ...view, width })}`);
    }
  }
} finally {
  await screen?.close();
}
