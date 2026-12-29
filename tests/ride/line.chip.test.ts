import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { type Browser, chromium, type Page } from 'playwright-core';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { pinnedChrome } from '../../tools/browser/chrome.ts';
import { type Line, serveOverLine } from '../../tools/ride/line.ts';

/* Over the slow line of the ride a browser must be served as the host of the public page serves it, only later. */

/** It answers `/500/…` with 500 bytes, and has them kept. Everything else is an empty page. */
let near: Server;
beforeAll(async () => {
  near = createServer((asked, answer) => {
    const length = Number(asked.url?.split('/')[1]);
    if (!length) return answer.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html>');
    const headers = { 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=31536000, immutable' };
    return answer.writeHead(200, headers).end('x'.repeat(length));
  });
  await new Promise<void>((ready) => near.listen(0, '127.0.0.1', ready));
});
afterAll(() => new Promise((closed) => near.close(closed)));

async function over<T>(line: Line, look: (page: Page) => Promise<T>): Promise<T> {
  const slowed = await serveOverLine(`http://127.0.0.1:${(near.address() as AddressInfo).port}/`, line);
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch({ executablePath: await pinnedChrome(), args: [...slowed.flags] });
    const page = await browser.newPage();
    await page.goto(slowed.address);
    return await look(page);
  } finally {
    await browser?.close();
    await slowed.close();
  }
}

/** Asks for all of these at once, and says how many milliseconds each of them took, and how many bytes came for it. */
function askFor(page: Page, paths: readonly string[]): Promise<{ took: number; bytes: number }[]> {
  return page.evaluate(async (paths) => {
    const at = performance.now();
    return Promise.all(
      paths.map(async (path) => {
        const answer = await fetch(path);
        await answer.text();
        const took = performance.now() - at;
        const record = () =>
          performance.getEntriesByType('resource').find(({ name }) => name === answer.url) as
            | PerformanceResourceTiming
            | undefined;
        // The browser may write its record of a request a while after the answer.
        while (!record()) await new Promise((then) => setTimeout(then, 5));
        return { took, bytes: record()?.transferSize ?? Number.NaN };
      }),
    );
  }, paths);
}

const many = (count: number, length: number) =>
  Array.from({ length: count }, (_, number) => `/${length}/${number}`);

test('any number of files can be on their way at once', async () => {
  const told = await over({ megabitsASecond: 1000, roundTrip: 200 }, (page) => askFor(page, many(100, 500)));
  const took = told.map(({ took }) => took);
  expect(Math.min(...took)).toBeGreaterThan(190);
  // Six at a time would take 17 round trips.
  expect(Math.max(...took)).toBeLessThan(800);
}, 30_000);

test('all answers share the line', async () => {
  // Each of them takes 100 ms alone.
  const line = { megabitsASecond: 1.6, roundTrip: 50 };
  const told = await over(line, (page) => askFor(page, many(3, 20_000)));
  const took = told.map(({ took }) => took).toSorted((one, other) => one - other);
  expect(took[0]).toBeGreaterThan(230);
  expect(took[2]).toBeGreaterThan(340);
  expect(took[2]).toBeLessThan(700);
}, 30_000);

test('a host can take another time for each answer', async () => {
  const line = { megabitsASecond: 1000, roundTrip: 10, host: 200 };
  const told = await over(line, (page) => askFor(page, many(101, 500)));
  const took = told.map(({ took }) => took).toSorted((one, other) => one - other);
  const [least = 0, middle = 0, most = 0] = [took[0], took[50], took[100]];
  expect(middle).toBeGreaterThan(150);
  expect(middle).toBeLessThan(350);
  expect(most / least).toBeGreaterThan(3);
}, 30_000);

test('the browser keeps what it is sent, as it does for the public page', async () => {
  const [first, again] = await over({ megabitsASecond: 100, roundTrip: 200 }, async (page) => {
    const first = await askFor(page, ['/500/kept']);
    await page.goto(`${new URL(page.url()).origin}/another`);
    return [first[0], (await askFor(page, ['/500/kept']))[0]];
  });
  expect(first?.bytes).toBeGreaterThan(500);
  expect(first?.took).toBeGreaterThan(190);
  expect(again?.bytes).toBe(0);
  expect(again?.took).toBeLessThan(100);
}, 30_000);
