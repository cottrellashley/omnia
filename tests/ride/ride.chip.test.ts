import { resolve } from 'node:path';
import { type Browser, chromium } from 'playwright-core';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { FLAGS } from '../../tools/browser/browser.ts';
import { pinnedChrome } from '../../tools/browser/chrome.ts';
import { slowInWorker } from '../../tools/ride/listen.ts';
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
let browser: Browser;
beforeAll(async () => {
  site = await openSite(REPOSITORY, ['tests/worlds/one']);
  browser = await chromium.launch({ executablePath: await pinnedChrome(), args: [...FLAGS] });
}, PATIENCE_AT_FIRST);
afterAll(async () => {
  await browser?.close();
  await site?.close();
});

test('the ride hears of pictures, of the chip, of its room and of what comes over the line', async () => {
  const window = { width: 160, height: 90 };
  const address = new URL('/omnia/?world=one', site.address).href;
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

test('over a slow line each answer takes a round trip, and all of them share the line', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(new URL('/omnia/', site.address).href, { waitUntil: 'commit' });
    // 1,000 bytes take 10 ms.
    await page.evaluate(`(${slowInWorker})({ megabitsASecond: 0.8, roundTrip: 100 })`);
    const { told, tooEarly } = await page.evaluate(async () => {
      const at = performance.now();
      const ask = async (name: string) => {
        const answer = await fetch(`/omnia/?${name}`, { cache: 'reload' });
        const { length } = await answer.text();
        const took = performance.now() - at;
        const recordOf = () =>
          performance.getEntriesByType('resource').find(({ name }) => name === answer.url);
        // The browser may write its record of a request a while after the answer.
        while (!recordOf()) await new Promise((then) => setTimeout(then, 5));
        return { length, took, end: (recordOf() as PerformanceResourceTiming).responseEnd - at };
      };
      const both = Promise.all([ask('one'), ask('two')]);
      // Whoever looks for one record finds all of them. None may show the time of this machine for an answer still to come.
      await new Promise((then) => setTimeout(then, 80));
      const tooEarly = performance.getEntriesByType('resource').length;
      return { tooEarly, told: await both };
    });
    expect(tooEarly).toBe(0);
    const [first = Number.NaN, last = Number.NaN] = told.map(({ took }) => took).toSorted((a, b) => a - b);
    const alone = (told[0]?.length ?? 0) / 100;
    expect(alone).toBeGreaterThan(5);
    expect(first).toBeGreaterThan(100 + alone);
    expect(last).toBeGreaterThan(100 + 2 * alone);
    // The engine learns the speed of the line from when an answer had come.
    for (const { took, end } of told) expect(Math.abs(took - end)).toBeLessThan(50);
  } finally {
    await page.close();
  }
});

test('a host can take another time for each answer', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(new URL('/omnia/', site.address).href, { waitUntil: 'commit' });
    await page.evaluate(`(${slowInWorker})({ megabitsASecond: 1000, roundTrip: 10, host: 200 })`);
    const took = await page.evaluate(async () => {
      const ask = async (_: unknown, number: number) => {
        const at = performance.now();
        await (await fetch(`/omnia/?${number}`, { cache: 'reload' })).text();
        return performance.now() - at;
      };
      return (await Promise.all(Array.from({ length: 41 }, ask))).toSorted((one, other) => one - other);
    });
    const [least = 0, middle = 0, most = 0] = [took[0], took[20], took[40]];
    expect(middle).toBeGreaterThan(120);
    expect(middle).toBeLessThan(400);
    expect(most / least).toBeGreaterThan(3);
  } finally {
    await page.close();
  }
}, 60_000);
