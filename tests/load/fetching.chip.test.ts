import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import type { PageAddress } from '../../contract/pages.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { FetchingPage, Ran } from './fetching/page.ts';
import { contentPage, directoryPage, type MadeUpPage } from './made-up-pages.ts';

/*
 * This needs no chip. It needs the browser: its workers, its own store, and its record of each request.
 */

const ADDRESS: PageAddress = { release: 'pretend', holds: 'names' };
/** More pages than the browser keeps records of. */
const PAGES = 300;

let browser: PinnedBrowser;
let shown: OpenPage;
let host: Server;
let base: string;
let content: MadeUpPage[];
/** What the host has. */
let held: Map<string, MadeUpPage>;
/** How often the host was asked for each page. */
const asked = new Map<string, number>();

beforeAll(async () => {
  content = await Promise.all(Array.from({ length: PAGES }, (_, at) => contentPage(`page ${at}`)));
  held = new Map(
    [...content, await directoryPage(ADDRESS, 'all the names')].map((page) => [page.name, page]),
  );
  host = createServer(({ url = '' }, answer) => {
    const name = url.slice(url.lastIndexOf('/') + 1);
    asked.set(name, (asked.get(name) ?? 0) + 1);
    const page = held.get(name);
    answer.writeHead(page ? 200 : 404, {
      'Access-Control-Allow-Origin': '*',
      'Timing-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    answer.end(page?.bytes);
  });
  await new Promise<void>((go) => host.listen(0, '127.0.0.1', go));
  base = `http://127.0.0.1:${(host.address() as AddressInfo).port}/pages/`;
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/load/fetching/index.html', { width: 100, height: 100 });
  await shown.page.waitForFunction(() => 'fetching' in globalThis);
});
beforeEach(async () => {
  asked.clear();
  await shown.page.evaluate((base) => globalThis.fetching.start(base, 3), base);
});
afterAll(async () => {
  await browser?.close();
  host?.close();
});

/** Runs an errand for each page, and says what became of them. */
function run(pages: readonly MadeUpPage[], how: Parameters<FetchingPage['run']>[1] = {}): Promise<Ran> {
  const gets = pages.map(({ name }) => ({ page: name }));
  return shown.page.evaluate(({ gets, how }) => globalThis.fetching.run(gets, how), { gets, how });
}

const times = () => [...asked.values()].reduce((sum, count) => sum + count, 0);

test('pages come from workers of their own, and each is what was asked for', async () => {
  const { outcomes } = await run(content);
  expect(outcomes.map(({ words }) => words)).toEqual(content.map((_, at) => `page ${at}`));
  const names = await shown.page.evaluate((address) => globalThis.fetching.run([{ address }]), ADDRESS);
  expect(names.outcomes).toMatchObject([{ words: 'all the names' }]);
  expect(shown.faults).toEqual([]);
});

test('it knows of each page whether that came over the line, or the browser still had it', async () => {
  const fresh = await Promise.all(Array.from({ length: PAGES }, (_, at) => contentPage(`page ${at}`)));
  // Copies that the browser may have from another test are passed over.
  const first = await run(fresh, { from: 'host' });
  expect(first.outcomes.every(({ cameOverLine }) => cameOverLine === true)).toBe(true);
  expect(times()).toBe(PAGES);
  // Fresh workers have kept nothing, so the browser has to look for itself.
  await shown.page.evaluate((base) => globalThis.fetching.start(base, 2), base);
  const again = await run(fresh);
  expect(again.outcomes.every(({ cameOverLine }) => cameOverLine === false)).toBe(true);
  expect(again.outcomes.map(({ words }) => words)).toEqual(first.outcomes.map(({ words }) => words));
  expect(times()).toBe(PAGES);
});

test('all that has come is handed over in one go, however long the engine was busy', async () => {
  const some = content.slice(0, 60);
  await run(some);
  const { firstNews } = await run(some, { holdMs: 300 });
  // There is news twice for each page: that it is here, and that it is unpacked.
  expect(firstNews).toBe(120);
});

test('an engine that takes the place of another finds all that the workers had kept, without the line', async () => {
  const some = content.slice(0, 60);
  expect((await run(some, { from: 'kept' })).outcomes.map(({ failed }) => failed)).toEqual(
    some.map(() => 'not kept'),
  );
  await run(some);
  asked.clear();
  await shown.page.evaluate((base) => globalThis.fetching.replaceEngine(base), base);
  const { outcomes } = await run(some, { from: 'kept' });
  expect(outcomes.map(({ words }) => words)).toEqual(some.map((_, at) => `page ${at}`));
  expect(times()).toBe(0);
});

test('faults are switched on and off while the workers run', async () => {
  await shown.page.evaluate(() => globalThis.fetching.set({ answers: 'changed', oneIn: 1 }));
  const { outcomes } = await run(content.slice(0, 10));
  expect(outcomes.map(({ failed }) => failed)).toEqual(Array(10).fill('wrong'));
  await shown.page.evaluate(() => globalThis.fetching.set({ line: 'silent' }));
  const coming = run(content.slice(10, 20));
  await new Promise((go) => setTimeout(go, 200));
  expect(await shown.page.evaluate(() => globalThis.fetching.open())).toBe(10);
  await shown.page.evaluate(() => globalThis.fetching.set({}));
  expect((await coming).outcomes.map(({ words }) => words)).toEqual(
    content.slice(10, 20).map((_, at) => `page ${10 + at}`),
  );
});

test('a page that the host lacked before comes as soon as it has it, though the browser kept the word', async () => {
  const late = await contentPage('a page that comes with the next world');
  expect((await run([late])).outcomes).toMatchObject([{ failed: 'not there' }]);
  // The host itself has said so, and is asked no more than once.
  expect(times()).toBe(1);
  held.set(late.name, late);
  await shown.page.evaluate((base) => globalThis.fetching.start(base, 1), base);
  const words = 'a page that comes with the next world';
  expect((await run([late])).outcomes).toMatchObject([{ words, cameOverLine: true }]);
  // From then on the browser has the page, and not the old word.
  await shown.page.evaluate((base) => globalThis.fetching.start(base, 1), base);
  expect((await run([late])).outcomes).toMatchObject([{ words, cameOverLine: false }]);
  expect(times()).toBe(2);
});

test('a page that the host lacks is not there, and a host that is gone gives no answer', async () => {
  const lacking = await contentPage('a page that was never cooked');
  expect((await run([lacking])).outcomes).toMatchObject([{ failed: 'not there' }]);
  await shown.page.evaluate((base) => globalThis.fetching.start(base, 1), 'http://127.0.0.1:9/');
  expect((await run([lacking])).outcomes).toMatchObject([{ failed: 'no answer' }]);
});
