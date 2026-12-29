import { resolve } from 'node:path';
import { type Browser, chromium } from 'playwright-core';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { FLAGS } from '../../tools/browser/browser.ts';
import { pinnedChrome } from '../../tools/browser/chrome.ts';
import { filmOf } from '../../tools/film/camera.ts';
import { sheetsOf } from '../../tools/film/sheet.ts';
import { zoomOf } from '../../tools/film/way.ts';
import { openSite, PATIENCE_AT_FIRST, type Site } from '../published.ts';

/* A film goes by the links of the page and by what the page tells of its pictures. A change of either could blind it. */

const REPOSITORY = resolve(import.meta.dirname, '../..');

const WINDOW = { width: 160, height: 120 };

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

test('a film shows each view of a way, says how far each is from the last, and lays all of them out', async () => {
  const address = new URL('/omnia/?world=one', site.address).href;
  const shots = zoomOf(3e7, 7.5e6, 1);
  const { drawn, faults } = await filmOf(browser, address, { shots, window: WINDOW }, () => undefined);
  expect(faults).toEqual([]);
  expect(drawn.map(({ label }) => label)).toEqual(['30,000 km', '15,000 km', '7,500 km']);
  expect(drawn.every(({ isSettled }) => isSettled)).toBe(true);
  // The planet fills more and more of the picture, and there is black around it.
  const [far, , near] = drawn.map(({ light }) => light) as [number, number, number];
  expect(near).toBeGreaterThan(2 * far);
  expect(drawn[0]?.step).toBeUndefined();
  for (const { step } of drawn.slice(1)) expect(step).toBeGreaterThan(0.5);
  const sheets = await sheetsOf(browser, drawn);
  expect(sheets).toHaveLength(1);
  // These two bytes begin every file in JPEG.
  expect([...(sheets[0]?.subarray(0, 2) ?? [])]).toEqual([0xff, 0xd8]);
}, 120_000);

test('a view that asks for more than there was on its date comes to rest, as wide as all there was', async () => {
  const address = new URL('/omnia/?world=one', site.address).href;
  // 1,000 million years after the start, all there is was 6.7 times smaller than it is now.
  const words = { chosen: 'block:one/all', width: '8.8e26', date: '-4675104000000,0' };
  const { drawn, faults } = await filmOf(
    browser,
    address,
    { shots: [{ label: 'early', words }], window: WINDOW },
    () => undefined,
  );
  expect(faults).toEqual([]);
  expect(drawn.map(({ isSettled }) => isSettled)).toEqual([true]);
  expect(drawn[0]?.width).toBeGreaterThan(1.2e26);
  expect(drawn[0]?.width).toBeLessThan(1.4e26);
}, 120_000);

test('a film of time looks at the picture ten times a second, and keeps one a second', async () => {
  const address = new URL('/omnia/?world=one', site.address).href;
  const [far] = zoomOf(3e7, 7.5e6, 1);
  if (!far) throw new Error('A way has no first view.');
  const { drawn, faults } = await filmOf(
    browser,
    address,
    { shots: [far], runs: 1, window: WINDOW },
    () => undefined,
  );
  expect(faults).toEqual([]);
  const [still, ...running] = drawn;
  expect(still?.at).toBeUndefined();
  const seconds = running.map(({ at }) => at ?? Number.NaN);
  expect(seconds).toEqual([...seconds].sort((a, b) => a - b));
  expect(seconds.at(-1)).toBeGreaterThanOrEqual(1);
  // A slow machine may miss a second. Each one in which it looked has left one picture.
  expect(running.filter(({ picture }) => picture)).toHaveLength(new Set(seconds.map(Math.floor)).size);
  // The words of the page say at which date and pace each was drawn, and the date has moved.
  expect(new Set(running.map(({ label }) => label)).size).toBeGreaterThan(1);
}, 120_000);

test('on a screen that waits, a film of time leaves out no tenth of a second, however slow the chip is', async () => {
  const address = new URL('/omnia/?world=one', site.address).href;
  const [far] = zoomOf(3e7, 7.5e6, 1);
  if (!far) throw new Error('A way has no first view.');
  const { drawn, faults } = await filmOf(
    browser,
    address,
    { shots: [far], runs: 1, aSecond: 20, window: WINDOW },
    () => undefined,
  );
  expect(faults).toEqual([]);
  const running = drawn.slice(1);
  expect(running.map(({ at }) => at)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
  expect(running.filter(({ picture }) => picture)).toHaveLength(2);
  // Time runs in the engine too, and not in the words of the film alone.
  expect(new Set(running.map(({ label }) => label)).size).toBeGreaterThan(1);
}, 120_000);
