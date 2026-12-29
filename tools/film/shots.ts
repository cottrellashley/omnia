import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { openOwnChrome } from '../browser/own.ts';
import { buildSite, serveSite } from '../build/site.ts';
import { filmOf } from './camera.ts';
import { sheetsOf } from './sheet.ts';

/*
 * `node tools/film/shots.ts <list.json> <folder>`: draws single views of the world as a visitor has them, and lays them on one
 * sheet as well. Docs: docs/handoff/details.md.
 *
 * The list is `[["name", { "chosen": "block:cosmos/earth", "width": "8000000", "ground": "0,10", "date": "-2400000000-07-01 12:00" }], …]`.
 * The words are those of a link, and a date may also be told as in a link, in days and nanoseconds since 1 January 2000.
 */

const { values: asked, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    /** The world to open. */
    world: { type: 'string', default: 'cosmos' },
    /** Where `npm run build` left the site with its cooked worlds. */
    built: { type: 'string', default: 'dist' },
    /** Builds the pages anew over the worlds that are cooked already. That takes seconds, where cooking takes long. */
    pages: { type: 'boolean', default: false },
  },
});
const [list, folder] = positionals;
if (!list || !folder) throw new Error('Name the list of views, and the folder that the sheet goes into.');

const REPOSITORY = resolve(import.meta.dirname, '../..');
const built = resolve(REPOSITORY, asked.built);

/** The day and the nanosecond of a date that is written as people write it. */
function asLinked(date: string): string {
  const parts = /^(-?\d+)-(\d+)-(\d+)(?: (\d+):(\d+))?$/.exec(date);
  if (!parts) return date;
  const [year = 0, month = 1, day = 1, hour = 0, minute = 0] = parts
    .slice(1)
    .map((part) => Number(part ?? 0));
  const from = month <= 2 ? year - 1 : year;
  const era = Math.floor(from / 400);
  const inEra = from - era * 400;
  const inYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const days = inEra * 365 + Math.floor(inEra / 4) - Math.floor(inEra / 100) + inYear;
  return `${era * 146_097 + days - 730_425},${(hour * 3600 + minute * 60) * 1e9}`;
}

/** The pages of today over the worlds of before. */
async function withNewPages(): Promise<string> {
  const site = resolve(folder as string, 'site');
  await buildSite(REPOSITORY, site);
  if (!existsSync(join(site, 'worlds'))) symlinkSync(join(built, 'worlds'), join(site, 'worlds'));
  // The page says in its head which worlds there are.
  const worlds = readFileSync(join(built, 'omnia/index.html'), 'utf8').match(/<meta name="worlds?"[^>]*>/g);
  const page = join(site, 'omnia/index.html');
  const head = `<head>${(worlds ?? []).join('')}`;
  writeFileSync(page, readFileSync(page, 'utf8').replace('<head>', head));
  return site;
}

type View = readonly [label: string, words: Readonly<Record<string, string>>];
const views: readonly View[] = JSON.parse(readFileSync(list, 'utf8'));
const shots = views.map(([label, words]) => {
  return { label, words: words.date ? { ...words, date: asLinked(words.date) } : words };
});
mkdirSync(folder, { recursive: true });
const served = await serveSite(REPOSITORY, asked.pages ? await withNewPages() : built);
const browser = await openOwnChrome(true);
try {
  const link = new URL(`/omnia/?world=${asked.world}`, served.address).href;
  const { drawn, faults } = await filmOf(
    browser,
    link,
    { shots, window: { width: 480, height: 360 } },
    console.log,
  );
  for (const [at, sheet] of (await sheetsOf(browser, drawn)).entries()) {
    writeFileSync(join(folder, `sheet-${at + 1}.jpg`), sheet);
  }
  for (const [at, { label, light, isSettled, picture = '' }] of drawn.entries()) {
    writeFileSync(join(folder, `${at}.jpg`), Buffer.from(picture.split(',')[1] ?? '', 'base64'));
    console.log(`${label}: light ${light.toFixed(0)}${isSettled ? '' : ', and still loading'}`);
  }
  for (const fault of faults) console.error(fault);
} finally {
  await browser.close();
  await served.close();
}
