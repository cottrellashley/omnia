import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { type Browser, chromium } from 'playwright-core';
import { FLAGS } from '../browser/browser.ts';
import { pinnedChrome } from '../browser/chrome.ts';
import { buildSite, commitOf, serveSite } from '../build/site.ts';
import { WORLDS } from '../build/worlds.ts';
import type { Line } from './listen.ts';
import { rideAlong } from './rider.ts';
import { SHORT, WHOLE } from './route.ts';
import {
  tableOf,
  tableOfBuilt,
  tableOfJumps,
  tableOfPasses,
  tableOfStretches,
  widthInWords,
} from './told.ts';
import { busiestIn, longestIn } from './trace.ts';

/*
 * `npm run ride`: opens Omnia in the Chrome of this machine, takes it from the whole universe to a wall and through all
 * of time, and says how each part of the way felt. Docs: docs/slowest.md.
 */

const { values: asked } = parseArgs({
  options: {
    /** The world to open. Without it, it is the one that the page opens by itself. */
    world: { type: 'string' },
    /** A folder that `npm run cook` made, whose world is not one of the two that are published. */
    cooked: { type: 'string' },
    /** Pages that are served already, such as the public ones. Without it the pages are built and served here. */
    at: { type: 'string' },
    /** The pinned Chrome on its software chip. Its times mean nothing. */
    software: { type: 'boolean', default: false },
    short: { type: 'boolean', default: false },
    /** Has every shader built anew, as on the first visit of all. */
    first: { type: 'boolean', default: false },
    /** A slower line than the real one, as its megabits a second and its round trip in milliseconds: "30, 60". */
    line: { type: 'string' },
    /** Where the numbers go, as a file. */
    into: { type: 'string' },
    /** A view to begin with, as the words behind the # of a link. */
    link: { type: 'string' },
    /** Where Chrome writes, as a file, what each of its threads did on one leg. */
    trace: { type: 'string' },
    /** Which leg that is, by some words of its name. Without it, it is the way down. */
    during: { type: 'string', default: 'In to ' },
  },
});

const repository = resolve(import.meta.dirname, '../..');
const world = asked.cooked ? basename(resolve(asked.cooked)) : asked.world;
const served = asked.at ? undefined : await serveHere();
const site = asked.at ?? served?.address ?? '';
let browser: Browser | undefined;
try {
  browser = await openChrome();
  const address = new URL(
    `/omnia/${world ? `?world=${world}` : ''}${asked.link ? `#${asked.link}` : ''}`,
    site,
  ).href;
  console.log(`Riding ${address}`);
  const way = {
    route: asked.short ? SHORT : WHOLE,
    isFirst: asked.first,
    ...(asked.line && { line: lineOf(asked.line) }),
    // A software chip takes a second or more for a large picture.
    ...(asked.software && { window: { width: 480, height: 270 } }),
    ...(asked.trace && { trace: { into: resolve(asked.trace), during: asked.during } }),
  };
  const ridden = await rideAlong(browser, address, way, (line) => console.log(line));
  const engine = asked.at ? `the pages at ${asked.at}` : commitOf(repository);
  console.log(`\nEngine ${engine}, Chrome ${browser.version()}, ${process.platform}, chip ${ridden.chip}\n`);
  if (ridden.isSoftware) {
    console.log('THIS IS A SOFTWARE CHIP. No time below says anything of a real one. Bytes and counts do.\n');
  }
  console.log(tableOf(ridden.legs));
  for (const leg of ridden.legs) {
    if (leg.stretches.length > 2) console.log(`\n${leg.leg}, by width:\n${tableOfStretches(leg)}`);
  }
  const places = ridden.legs.flatMap((leg) => [
    { of: leg.leg, ...leg },
    ...(leg.stretches.length > 2 ? leg.stretches : []).map(({ width, passes }) => {
      return { of: `${leg.leg}, around ${widthInWords(width)}`, ...(passes && { passes }) };
    }),
  ]);
  if (places.some(({ passes }) => passes)) console.log(`\n${tableOfPasses(places)}`);
  console.log(`\n${tableOfJumps([ridden.opening, ...ridden.jumps])}`);
  if (ridden.built.length > 0) console.log(`\n${tableOfBuilt(ridden.built)}`);
  for (const fault of ridden.faults) console.log(`\nWent wrong: ${fault}`);
  if (asked.trace) {
    console.log('\nWhat held a thread for more than 40 ms on that leg, from when Chrome began to write:');
    for (const line of longestIn(resolve(asked.trace))) console.log(line);
    console.log('\nWhat the thread of the engine did on that leg, in hundredths of its work:');
    for (const line of busiestIn(resolve(asked.trace))) console.log(line);
  }
  if (asked.into) {
    mkdirSync(dirname(resolve(asked.into)), { recursive: true });
    const told = { engine, browser: browser.version(), world, at: new Date().toISOString(), ...ridden };
    writeFileSync(asked.into, `${JSON.stringify(told, null, 2)}\n`);
  }
} finally {
  await browser?.close();
  await served?.close();
}

/** Builds the pages into dist/, with the world beside them, and serves them on this machine as the host does. */
async function serveHere() {
  const into = join(repository, 'dist');
  // Whoever reads which functions are dear wants to know their names.
  await buildSite(repository, into, WORLDS, console.warn, undefined, asked.trace !== undefined);
  if (asked.cooked && world) {
    symlinkSync(resolve(asked.cooked), join(into, 'worlds', world), 'junction');
    // The build writes into the page which worlds lie beside it.
    const page = join(into, 'omnia/index.html');
    const told = readFileSync(page, 'utf8');
    writeFileSync(page, told.replace(/(name="worlds" content=")/, `$1${world} `));
  }
  return serveSite(repository, into);
}

function lineOf(told: string): Line {
  const [megabitsASecond = 0, roundTrip = Number.NaN] = told.split(',').map(Number);
  if (megabitsASecond > 0 && roundTrip >= 0) return { megabitsASecond, roundTrip };
  throw new Error(
    `"${told}" is no line. Write its megabits a second and its round trip, as in --line "30, 60".`,
  );
}

/** The Chrome of this machine in a window of its own, with a clean profile, or the pinned one on its software chip. */
async function openChrome(): Promise<Browser> {
  if (asked.software) {
    return chromium.launch({ executablePath: await pinnedChrome(), args: [...FLAGS] });
  }
  // The window may lie behind others while it is measured, and Chrome would then give it fewer pictures.
  const flags = [
    '--start-maximized',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
  ];
  return chromium.launch({ channel: 'chrome', headless: false, args: flags });
}
