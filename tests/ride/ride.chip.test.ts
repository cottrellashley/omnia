import { resolve } from 'node:path';
import { type Browser, chromium } from 'playwright-core';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { FLAGS } from '../../tools/browser/browser.ts';
import { pinnedChrome } from '../../tools/browser/chrome.ts';
import { type SlowSite, serveOverLine } from '../../tools/ride/line.ts';
import { rideAlong } from '../../tools/ride/rider.ts';
import type { Route } from '../../tools/ride/route.ts';
import { openSite, PATIENCE_AT_FIRST, type Site } from '../published.ts';

/* The ride listens in on the page and its workers from outside. A change of either could make it hear nothing. */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const ROUTE: Route = {
  widest: 3e7,
  narrowest: 1.4e7,
  running: [],
  secondsOfRunning: 0,
  runningFrom: '2020-06-01',
  dates: ['1900'],
  widths: [3e5],
};

let site: Site;
let slowed: SlowSite;
let browser: Browser;
beforeAll(async () => {
  site = await openSite(REPOSITORY, ['tests/worlds/one']);
  slowed = await serveOverLine(site.address, { megabitsASecond: 100, roundTrip: 20 });
  browser = await chromium.launch({
    executablePath: await pinnedChrome(),
    args: [...FLAGS, ...slowed.flags],
  });
}, PATIENCE_AT_FIRST);
afterAll(async () => {
  await browser?.close();
  await slowed?.close();
  await site?.close();
});

test('the ride hears of pictures, of the chip, of its room and of what comes over the line', async () => {
  // The middle of an odd height lies between two pixels.
  const window = { width: 160, height: 91 };
  const address = new URL('/omnia/?world=one', slowed.address).href;
  const { opening, built, legs, jumps, isSoftware, faults } = await rideAlong(
    browser,
    address,
    { route: ROUTE, window, isFirst: true },
    () => undefined,
  );
  expect(isSoftware).toBe(true);
  expect(faults.filter((fault) => !fault.startsWith('No picture came'))).toEqual([]);
  expect(opening.seen).toBeGreaterThan(0);
  expect(opening.sharp).toBeGreaterThanOrEqual(opening.seen ?? 0);
  expect(opening.bytes).toBeGreaterThan(1000);
  expect(built.map(([, , shader]) => shader)).toContain('light');
  expect(jumps.map(({ jump }) => jump)).toEqual(['To the date 1900', 'To 300 km by a link']);
  const leg = legs.find(({ thread }) => thread !== undefined);
  expect(leg?.chip?.most).toBeGreaterThan(0);
  // A slow chip may tell the times of a short leg only after that leg is over.
  const timed = legs.find(({ passes }) => passes !== undefined)?.passes;
  expect(timed?.whole?.most).toBeGreaterThan(0);
  expect(timed?.surfaces?.most).toBeGreaterThan(0);
  expect(leg?.onChip).toBeGreaterThan(1e6);
}, 120_000);
