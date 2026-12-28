import { resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { tinyWorld } from '../worlds/worlds.ts';

const PATIENCE = 60_000;
let browser: PinnedBrowser;

beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
}, PATIENCE);
afterAll(async () => {
  await browser?.close();
});

/** What the journey needs to begin. Its pages and its pictures are missing, and the canvas is there all the same. */
function journey(): string {
  const { release } = tinyWorld('one');
  const whole = { west: -180, south: -90, east: 180, north: 90, span: 1e8, credit: 'Made up' };
  return JSON.stringify({
    body: 'none',
    name: 'one',
    center: [0, 0],
    radius: 6e6,
    calendar: release.calendar,
    first: release.present,
    present: release.present,
    across: 600,
    sources: [],
    surfaces: {},
    levels: [{ ...whole, file: 'images/none.png' }],
  });
}

/** Opens a journey, marks its page, and waits until it hears of a lost chip. `age` is how long it says it has stood. */
async function opened(age: number): Promise<Page> {
  const { page } = await browser.open('tests/draw/page/index.html', { width: 400, height: 300 });
  await page.route('**/cooked/one/journey.json', (route) =>
    route.fulfill({ contentType: 'application/json', body: journey() }),
  );
  await page.addInitScript((age) => {
    const listen = HTMLCanvasElement.prototype.addEventListener;
    HTMLCanvasElement.prototype.addEventListener = function (type: string, ...rest: [never]) {
      if (type === 'webglcontextlost') Object.assign(globalThis, { isListening: true });
      return listen.call(this, type, ...rest);
    };
    performance.now = () => age;
  }, age);
  await page.goto(new URL('/apps/omnia/index.html?journey=one#width=5000000', page.url()).href);
  await page.waitForFunction(() => 'isListening' in globalThis, undefined, { timeout: PATIENCE });
  await page.evaluate(() => Object.assign(globalThis, { isFirst: true }));
  return page;
}

function loseChip(page: Page) {
  return page.evaluate(() => {
    const land = document.querySelector<HTMLCanvasElement>('#land');
    land?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  });
}

function isLoadedAgain(page: Page) {
  return page.waitForFunction(() => 'isListening' in globalThis && !('isFirst' in globalThis), undefined, {
    timeout: PATIENCE,
  });
}

test('a journey that loses the chip loads its page again at the same address', {
  timeout: PATIENCE,
}, async () => {
  const page = await opened(60_000);
  const address = page.url();
  await loseChip(page);
  await isLoadedAgain(page);
  expect(page.url()).toBe(address);
  await page.close();
});

test('a journey that has only just begun says so in place of loading for ever', {
  timeout: PATIENCE,
}, async () => {
  const page = await opened(500);
  await loseChip(page);
  await page.waitForFunction(() =>
    document.querySelector('#failure')?.textContent?.includes('stopped drawing'),
  );
  expect(await page.isVisible('#failure')).toBe(true);
  expect(await page.evaluate(() => 'isFirst' in globalThis)).toBe(true);
  await page.close();
});

test('a journey that the browser kept and brings back loads again, because its engine has ended', {
  timeout: PATIENCE,
}, async () => {
  const page = await opened(60_000);
  // The browser of the tests keeps no page that was left. So it is told here in the words of the browser.
  await page.evaluate(() => {
    dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await isLoadedAgain(page);
  await page.close();
});
