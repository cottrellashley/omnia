import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { startBrowser } from '../../../tools/browser/browser.ts';
import { type Labelled, sideBySide } from '../../draw/wilds/side-by-side.ts';
import type { GroundAsked } from './page.ts';

/*
 * Draws one natural ground by its look alone, without the engine, at several widths side by side. It is the quickest way to
 * see what a change of a look does. It also says which colour the ground has from afar, as it belongs on the list in
 * `kit/looks/grounds.ts`.
 *
 *   node tests/kit/wilds/sheet.ts "old bog" sheet.jpg [widths in metres] [east,north]
 *
 * Water that the ink paints over in the engine keeps its own colour here. `tests/draw/wilds/sheet.ts` shows that too.
 */
const [look, into, widths = '4000,1000,250,60,12,3,0.8,0.3', place = '1000,700'] = process.argv.slice(2);
if (!look || !into) throw new Error('Name a ground and a picture to write.');
const middle = place.split(',').map(Number) as [number, number];
const SIZE = [480, 270] as const;

const browser = await startBrowser(resolve(import.meta.dirname, '../../..'));
try {
  const { page, faults } = await browser.open('tests/kit/wilds/index.html', {
    width: SIZE[0],
    height: SIZE[1],
  });
  await page.waitForFunction(() => 'wilds' in globalThis);
  const draw = (asked: Partial<GroundAsked>) =>
    page.evaluate((asked) => globalThis.wilds.draw(asked), {
      look,
      middle,
      width: 6000,
      leans: 45,
      lamp: [-60, 40],
      size: SIZE,
      ...asked,
    } as GroundAsked);

  const cells: Labelled[] = [];
  for (const width of widths.split(',').map(Number)) {
    const picture = new PNG({ width: SIZE[0], height: SIZE[1] });
    picture.data.set(await draw({ width }));
    cells.push({ label: `${look}, ${width} m`, picture: PNG.sync.write(picture) });
  }
  writeFileSync(into, await sideBySide(page, cells));

  const places = [middle, [3700, 4100], [5200, 1900]] as const;
  const afar = await Promise.all(places.map((middle) => draw({ middle, leans: 0, isBare: true })));
  const colour = [0, 1, 2].map((part) => {
    const steps = afar.flatMap((picture) => picture.filter((_, at) => at % 4 === part));
    return Math.round(steps.reduce((sum, step) => sum + step, 0) / steps.length);
  });
  console.log(`From afar it is #${colour.map((step) => step.toString(16).padStart(2, '0')).join('')}.`);
  for (const fault of new Set(faults)) console.error(`Went wrong: ${fault}`);
} finally {
  await browser.close();
}
