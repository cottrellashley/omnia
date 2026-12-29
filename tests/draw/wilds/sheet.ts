import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { startBrowser } from '../../../tools/browser/browser.ts';
import { cooked } from '../../cook/cooked.ts';
import { openDrawing } from '../drawn.ts';
import { type Labelled, sideBySide } from './side-by-side.ts';
import { placeOnWild, WILDS, wilds } from './wilds.ts';

/*
 * Draws natural grounds with the whole engine, on the made-up ball that the tests use, and lays the pictures side by side.
 *
 *   node tests/draw/wilds/sheet.ts sheet.jpg "ice:1000@380,276" "ice:12@538,336" "tundra:0.7@0,4000"
 *
 * Each picture is told by its ground, how many metres it is wide, and how far its middle lies to the east and to the north
 * of the middle of that ground, in metres. A picture takes about 5 s on the software chip, and the first of a ground 5 more.
 */
const [into, ...asked] = process.argv.slice(2);
const views = asked.map((one) => {
  const [, name, width, east, north] = /^(.+):([\d.]+)@(-?[\d.]+),(-?[\d.]+)$/.exec(one) ?? [];
  const look = WILDS.find((wild) => wild === name);
  if (!look)
    throw new Error(`"${one}" names no ground. Write it like "ice:1000@380,276". ${WILDS.join(', ')}.`);
  return { look, width: Number(width), at: [Number(east), Number(north)] as const };
});
if (!into || views.length === 0) throw new Error('Name a picture to write and at least one view.');

const [world, browser] = await Promise.all([
  cooked(wilds()),
  startBrowser(resolve(import.meta.dirname, '../../..')),
]);
try {
  const drawn = await openDrawing(browser, world, { width: 960, height: 540 });
  const cells: Labelled[] = [];
  for (const { look, width, at } of views) {
    await drawn.draw(drawn.planOf({ ...placeOnWild(look, at), width }));
    cells.push({ label: `${look}, ${width} m`, picture: await drawn.page.screenshot() });
    console.log(`${look}, ${width} m`);
  }
  for (const fault of new Set(drawn.faults)) console.error(`Went wrong: ${fault}`);
  writeFileSync(into, await sideBySide(drawn.page, cells));
} finally {
  await browser.close();
}
