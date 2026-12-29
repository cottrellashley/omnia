import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { shelfIn } from '../../cook/shelf.ts';
import { byDay, type Place } from './by-day.ts';
import { openRelease } from './release.ts';
import { openScreen } from './screen.ts';
import { WINDOW } from './steps.ts';

/*
 * The command `npm run look -- <a cooked world> <a file with places> [<a folder for the pictures>]`.
 *
 * It draws any place of any body on a day, at as many widths as one likes, on the software chip. It chooses the hour at
 * which the sun shows the ground best. The file with places is a list in JSON:
 *
 *     [{ "name": "sahara", "on": "block:one/home", "at": [5, 27], "day": "2026-06-21", "widths": [8000, 1000, 40] }]
 */

interface PlaceToLookAt extends Place {
  /** The pictures bear this name, and their width in metres. */
  readonly name: string;
  readonly widths: readonly number[];
}

const [world, list, into = 'looked'] = process.argv.slice(2);
if (!world || !list) {
  console.error('Name a cooked world and a file with places: npm run look -- cooked/cosmos places.json');
  process.exit(1);
}
const places: readonly PlaceToLookAt[] = JSON.parse(readFileSync(list, 'utf8'));
const shelf = shelfIn(join(world, 'pages'));
const release = await openRelease(shelf, basename(resolve(world)));
const screen = await openScreen(resolve(import.meta.dirname, '../..'), shelf);
mkdirSync(into, { recursive: true });
try {
  for (const { name, widths, ...place } of places) {
    const { view, high = 0 } = await byDay(release, place);
    console.log(`${name}, with the sun ${Math.round(high)} degrees high`);
    for (const width of widths) {
      const start = performance.now();
      const plan = await release.planned({ ...view, width }, WINDOW);
      const took = Math.round(performance.now() - start);
      const path = join(into, `${name}-${width}.png`);
      writeFileSync(path, await screen.picture(plan));
      console.log(`  ${path}. Its pages and its plan took ${took} ms.`);
    }
  }
} finally {
  await screen.close();
}
