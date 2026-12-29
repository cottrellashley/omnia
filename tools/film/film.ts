import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Browser } from 'playwright-core';
import { openOwnChrome } from '../browser/own.ts';
import { fetched } from '../build/packs.ts';
import { buildSite, commitOf, serveSite } from '../build/site.ts';
import { WORLDS } from '../build/worlds.ts';
import { filmOf } from './camera.ts';
import { unevenIn } from './jumps.ts';
import { sheetsOf } from './sheet.ts';
import { dateInLink, zoomOf } from './way.ts';

/*
 * `npm run film`: draws a way through Omnia picture by picture, on the page as a visitor has it, and says where one
 * picture does not go over evenly into the next. Docs: docs/handovers.md.
 */

const { values: asked } = parseArgs({
  options: {
    /** Pages that are served already, such as the public ones. Without it the pages are built and served here. */
    at: { type: 'string' },
    /** The world to open. Without it, it is the one that the page opens by itself. */
    world: { type: 'string' },
    /** A folder that `npm run cook` made, whose world is not one of those that are published. */
    cooked: { type: 'string' },
    /** The words of the link that say what is looked at, and when. */
    link: { type: 'string', default: '' },
    /** The date, as a year or in the words of our calendar. It counts before the one in the link. */
    date: { type: 'string' },
    /** The widths between which the way goes, in metres, and how many pictures there are for each doubling. */
    from: { type: 'string', default: '2.2e7' },
    to: { type: 'string', default: '1' },
    each: { type: 'string', default: '5' },
    /** Has time run by itself for so many seconds, in place of a zoom. The view stands as wide as `from`. */
    runs: { type: 'string', default: '0' },
    /** Has that time run back. */
    back: { type: 'boolean', default: false },
    /** The pinned Chrome on its software chip, for a machine without another one. It is slow. */
    software: { type: 'boolean', default: false },
    /** How large the window is and each picture of it, in pixels, such as 1280x720. For a look at single pictures. */
    size: { type: 'string' },
    /** The folder that the pictures go into. A film that lies there already is taken away. */
    into: { type: 'string', default: 'film' },
  },
});

const repository = resolve(import.meta.dirname, '../..');
const world = asked.cooked ? basename(resolve(asked.cooked)) : asked.world;
const into = resolve(asked.into);
if (existsSync(into) && readdirSync(into).length > 0 && !existsSync(join(into, 'film.json'))) {
  console.error(
    `${into} holds something that is not a film, and it would be lost. Name another folder after --into.`,
  );
  process.exit(1);
}
const [width = 0, height = 0] = asked.size?.split('x').map(Number) ?? [];
if (asked.size && !(width > 0 && height > 0)) {
  console.error(
    `--size takes how wide and how high a picture is, such as 1280x720, and not "${asked.size}".`,
  );
  process.exit(1);
}
const served = asked.at ? undefined : await serveHere();
let browser: Browser | undefined;
try {
  browser = await openOwnChrome(asked.software);
  const address = new URL(`/omnia/${world ? `?world=${world}` : ''}`, asked.at ?? served?.address).href;
  const always = Object.fromEntries(new URLSearchParams(asked.link));
  if (asked.date !== undefined) always.date = dateInLink(asked.date);
  const [from, runs] = [Number(asked.from), Number(asked.runs)];
  const zoom =
    runs > 0 ? zoomOf(from, from, 1).slice(0, 1) : zoomOf(from, Number(asked.to), Number(asked.each));
  const shots = zoom.map(({ label, words }) => ({ label, words: { ...always, ...words } }));
  console.log(
    runs > 0
      ? `Filming ${address}, ${runs} seconds of time ${asked.back ? 'back ' : ''}at a width of ${shots[0]?.label}`
      : `Filming ${address}, ${shots.length} pictures, from ${shots[0]?.label} to ${shots.at(-1)?.label}`,
  );
  // A software chip takes a second or more for a large picture. While time runs, the screen waits for each.
  const slowly = asked.software
    ? { window: { width: 480, height: 360 }, isSlow: true, ...(runs > 0 && { aSecond: 20 }) }
    : {};
  const { drawn, faults } = await filmOf(
    browser,
    address,
    {
      shots,
      runs,
      isBack: asked.back,
      ...slowly,
      ...(asked.size && { window: { width, height }, isWhole: true }),
    },
    (line) => console.log(line),
  );

  rmSync(into, { recursive: true, force: true });
  mkdirSync(into, { recursive: true });
  for (const [at, { picture }] of drawn.entries()) {
    if (picture) writeFileSync(join(into, nameOf(at)), Buffer.from(picture.split(',')[1] ?? '', 'base64'));
  }
  for (const [at, sheet] of (await sheetsOf(browser, drawn)).entries()) {
    writeFileSync(join(into, `sheet-${at + 1}.jpg`), sheet);
  }
  const engine = asked.at ? `the pages at ${asked.at}` : commitOf(repository);
  const told = drawn.map(({ picture, ...rest }, at) => ({ ...(picture && { file: nameOf(at) }), ...rest }));
  writeFileSync(
    join(into, 'film.json'),
    `${JSON.stringify({ engine, link: asked.link, told, faults }, null, 2)}\n`,
  );

  const uneven = unevenIn(drawn);
  console.log(`\nEngine ${engine}. The pictures lie in ${into}.\n`);
  if (uneven.length === 0) console.log('Every picture goes over evenly into the next.');
  for (const { at, from, to, step, beside } of uneven) {
    const after = drawn[at]?.at;
    const when = after === undefined ? '' : `After ${after.toFixed(1)} s: `;
    console.log(
      `${when}From ${from} to ${to} the picture changes by ${inSteps(step)}, and by ${inSteps(beside)} beside it.`,
    );
  }
  const unsettled = drawn.filter(({ isSettled }) => !isSettled);
  for (const { label, at } of unsettled)
    if (at === undefined) console.log(`At ${label} it did not come to rest.`);
  const late = unsettled.filter(({ at }) => at !== undefined).length;
  if (late > 0)
    console.log(`While time ran, the picture still lacked something at ${late} of ${drawn.length} looks.`);
  for (const fault of faults) console.log(`Went wrong: ${fault}`);
} finally {
  await browser?.close();
  await served?.close();
}

function nameOf(at: number): string {
  return `${String(at).padStart(4, '0')}.jpg`;
}

function inSteps(step: number): string {
  return step.toFixed(1);
}

/** Builds the pages into dist/, with the world beside them, and serves them on this machine as the host does. */
async function serveHere() {
  const site = join(repository, 'dist');
  // To cook a world takes minutes, so only the one that is filmed is cooked.
  const own = WORLDS.filter((folder) => world === undefined || basename(folder) === world);
  await buildSite(repository, site, asked.cooked ? [] : own, console.warn, fetched);
  if (asked.cooked && world) {
    mkdirSync(join(site, 'worlds'), { recursive: true });
    symlinkSync(resolve(asked.cooked), join(site, 'worlds', world), 'junction');
    // The build writes into the page which worlds lie beside it, and it has cooked none.
    const page = join(site, 'omnia/index.html');
    const beside = `<meta name="world" content="${world}"><meta name="worlds" content="${world}">`;
    writeFileSync(page, readFileSync(page, 'utf8').replace('</head>', `${beside}</head>`));
  }
  return serveSite(repository, site);
}
