import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { PNG } from 'pngjs';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { linkOf, readLink } from '../../contract/link.ts';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { openSite, PATIENCE_AT_FIRST, type Site } from '../published.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';

/* The plain page as it is published, on the worlds that were cooked beside it. */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 640, height: 400 };
const PATIENCE = 60_000;

let site: Site;
let browser: PinnedBrowser;
beforeAll(async () => {
  site = await openSite(
    REPOSITORY,
    WORLDS.map((name) => `tests/worlds/${name}`),
  );
  browser = await startBrowser(site.address);
}, PATIENCE_AT_FIRST);
afterAll(async () => {
  await browser?.close();
  await site?.close();
});

/** Opens the page, and waits until all that it shows is here and its address holds a link to that. */
async function opened(path: string) {
  const { page, faults } = await browser.open(path, WINDOW);
  try {
    await page.waitForFunction(
      () => document.querySelector('#settled')?.textContent === 'It is settled.' && location.hash !== '',
      undefined,
      { timeout: PATIENCE },
    );
  } catch (cause) {
    const says = await page.locator('#told').innerText();
    throw new Error(`${path} did not settle. It says: "${says}" The browser says: "${faults.join(' ')}"`, {
      cause,
    });
  }
  const { value: view } = readLink(new URL(page.url()).hash.slice(1));
  return { page, faults, view };
}

/** The middle of the picture, where nothing of the page lies over it. */
const MIDDLE = { x: 220, y: 100, width: 200, height: 160 };

/**
 * What the middle of the picture shows, as a person sees it: how much of it is light enough to be seen, and how many
 * colours it has.
 */
async function seen(page: Page): Promise<{ light: number; colours: number }> {
  const { width, height, data } = PNG.sync.read(await page.screenshot({ clip: MIDDLE }));
  const colours = new Set<number>();
  let light = 0;
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const [red = 0, green = 0, blue = 0] = data.subarray(4 * pixel);
    colours.add((red << 16) | (green << 8) | blue);
    if (Math.max(red, green, blue) >= 48) light += 1;
  }
  return { light: light / (width * height), colours: colours.size };
}

test.for(WORLDS)(
  'the plain page opens tiny world %s, at a first view that is neither dark nor empty, and at a link',
  {
    timeout: 2 * PATIENCE,
  },
  async (name) => {
    const { firstView } = tinyWorld(name).release;
    const first = await opened(`omnia/?world=${name}`);
    expect(first.view).toEqual(firstView);
    // The chip may still be drawing. The middle is a globe of which a good half lies in the light.
    await expect
      .poll(async () => (await seen(first.page)).light, { timeout: PATIENCE / 2 })
      .toBeGreaterThan(0.2);
    expect((await seen(first.page)).colours).toBeGreaterThan(1000);
    expect(first.faults).toEqual([]);
    await first.page.close();

    const wanted = { ...firstView, width: 2 * firstView.width };
    // The link says which world it was made in.
    const linked = await opened(`omnia/#${linkOf(wanted)}`);
    expect(linked.view).toEqual(wanted);
    expect(linked.faults).toEqual([]);
    await linked.page.close();
  },
);

test('without a name the plain page opens the first world of the site', {
  timeout: 2 * PATIENCE,
}, async () => {
  const { page, view } = await opened('omnia/');
  expect(view?.release).toBe(site.worlds[0]);
  expect(await page.locator('#wrong').textContent()).toBe('');

  // Whoever made what is shown is named on the page itself.
  if (!(await page.isVisible('#pages'))) await page.click('#home-open');
  await page.click('#view-menu');
  await page.click('[data-go="credits"]');
  const credits = page.locator('#sources li');
  await credits.first().waitFor();
  expect(await credits.first().textContent()).toMatch(/\w.*\. .*\w/);

  // The author module costs no request until imported. Let Chrome resolve the
  // published URL. A dynamic import in the test source would go through Vite.
  const url = new URL('/omnia/change.js', site.address).href;
  expect(await page.evaluate((url) => performance.getEntriesByName(url).length, url)).toBe(0);
  const api = await page.evaluateHandle<typeof import('../../apps/omnia/change-api.ts')>(
    'import("/omnia/change.js")',
  );
  const answer = await api.evaluate((api) => {
    const here = api.readLink(location.hash.slice(1)).value;
    return {
      here,
      property: api.earthProcesses['river.bend']?.input,
      sites: api
        .quarters(api.wholePlot({ plot: 'bank', family: 'tree', frame: 'plate', seed: 32 }, 173))
        .map((p) => p.count),
    };
  });
  expect(answer).toEqual({ here: view, property: 'bank survey', sites: [44, 43, 43, 43] });
  await page.close();
});

test('the page names all the code that it opens with, and whoever comes back fetches none of it', {
  timeout: 2 * PATIENCE,
}, async () => {
  const { page } = await opened('omnia/?world=one');
  /** The code that this visit has used, and how many bytes of it came over the line. */
  const code = async () => {
    const files = await page.evaluate(() => {
      const all = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      return all.map(({ name, transferSize }) => ({ name, transferSize }));
    });
    return files.filter(({ name }) => name.endsWith('.js'));
  };
  const used = await code();
  // The page and its two workers.
  expect(used.filter(({ name }) => name.includes('/worker')).length).toBeGreaterThanOrEqual(2);
  const words = await (await fetch(new URL('omnia/', site.address))).text();
  for (const { name } of used) expect(words).toContain(`"${new URL(name).pathname}"`);

  await page.goto(new URL('omnia/?world=two', site.address).href);
  await page.waitForFunction(() => document.querySelector('#settled')?.textContent === 'It is settled.');
  const again = await code();
  expect(again.length).toBeGreaterThan(0);
  for (const { name, transferSize } of again) expect(transferSize, name).toBe(0);
  await page.close();
});

test('the page itself asks for what its world opens with, and for nothing where a link leads elsewhere', {
  timeout: 2 * PATIENCE,
}, async () => {
  /** The pages of worlds that the page asked for itself. What its workers ask for does not count here. */
  const askedBy = (page: Page) => {
    return page.evaluate(() => {
      const names = performance.getEntriesByType('resource').map(({ name }) => new URL(name));
      return names
        .filter(({ pathname }) => pathname.includes('/pages/'))
        .map(({ pathname, search }) => pathname + search);
    });
  };
  const first = await opened('omnia/');
  const asked = await askedBy(first.page);
  expect(asked.length).toBeGreaterThan(5);
  for (const page of asked) expect(page).toMatch(new RegExp(`^/worlds/${site.worlds[0]}/pages/`));
  for (const page of asked) expect((await fetch(new URL(page, site.address))).status, page).toBe(200);
  expect(first.faults).toEqual([]);
  await first.page.close();

  const linked = await opened(`omnia/#${linkOf({ ...tinyWorld('two').release.firstView, release: 'two' })}`);
  expect(await askedBy(linked.page)).toEqual([]);
  await linked.page.close();
});

test('the picture itself names whoever asks for that, and leads to all the others', {
  timeout: 2 * PATIENCE,
}, async () => {
  const { page } = await opened('omnia/?world=one');
  const owed = page.locator('#owed');
  await owed.waitFor();
  const asked = tinyWorld('one').sources.flatMap(({ onPicture }) => onPicture ?? []);
  expect(asked).not.toEqual([]);
  expect(await owed.textContent()).toBe(`${asked.join('. ')}. All sources`);

  // The credits are only listed once the Sources tab opens.
  const credits = page.locator('#sources li');
  expect(await credits.count()).toBe(0);
  await owed.getByRole('button').click();
  await credits.first().waitFor();
  await page.click('#page-close');
  expect(await page.isVisible('#pages')).toBe(false);
  await page.click('#home-open');
  expect(await credits.first().isVisible()).toBe(true);
  await page.close();

  const { page: other } = await opened('omnia/?world=two');
  expect(tinyWorld('two').sources.flatMap(({ onPicture }) => onPicture ?? [])).toEqual([]);
  expect(await other.locator('#owed').isVisible()).toBe(false);
  await other.close();
});

test('a page that stands open while the site is published anew gives way to the new one, at the same place and once', {
  timeout: 3 * PATIENCE,
}, async () => {
  const { firstView } = tinyWorld('one').release;
  const { page, faults } = await opened(`omnia/#${linkOf({ ...firstView, width: 4 * firstView.width })}`);
  // From now on the site has another page, and no longer the pages of the old world. Whoever opens it gets all of that.
  const site = { asked: 0, isGone: true };
  await page.route('**/omnia/', async (route) => {
    if (route.request().resourceType() !== 'fetch') {
      site.isGone = false;
      return route.continue();
    }
    site.asked += 1;
    const answer = await route.fetch();
    const body = (await answer.text()).replace(/(name="worlds" content=")[^"]*/, '$1one=0 two=0');
    return route.fulfill({ response: answer, body });
  });
  await page.route('**/worlds/one/pages/**', (route) => {
    return site.isGone ? route.fulfill({ status: 404 }) : route.continue();
  });
  const mark = () => page.evaluate(() => Object.assign(globalThis, { isMarked: true }));
  await mark();

  if (!(await page.isVisible('#pages'))) await page.click('#home-open');
  await page.click('#home-scale');
  for (let times = 0; times < 6; times += 1) await page.click('#closer');
  await page.waitForFunction(
    () => !('isMarked' in globalThis) && document.querySelector('#settled')?.textContent === 'It is settled.',
    undefined,
    { timeout: PATIENCE },
  );
  // It stands where they went, and not where the last whole picture was.
  const { value: view } = readLink(new URL(page.url()).hash.slice(1));
  expect(view?.width).toBeLessThan(firstView.width);
  expect(faults.filter((fault) => !fault.includes('404'))).toEqual([]);

  // The host goes on giving the old page here, as one that is behind does. Nobody is held up by that.
  await mark();
  const before = site.asked;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => site.asked).toBeGreaterThan(before);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => 'isMarked' in globalThis)).toBe(true);
  await page.close();
});

describe('a host that does not have the code of the page', () => {
  /** What it answers for a file, with one it has and with one it lacks. A browser keeps both for a year. */
  const TOLD = [
    'content-type',
    'cache-control',
    'cross-origin-opener-policy',
    'cross-origin-embedder-policy',
  ];
  let close: () => void;
  afterEach(() => close());

  /** The site behind a host that lacks some of its files. It notes all that it is asked for. */
  async function hostThat(lacks: (path: string) => boolean): Promise<{ address: string; asked: string[] }> {
    const asked: string[] = [];
    const host = createServer(async ({ url = '/' }, response) => {
      const isLacking = lacks(url);
      asked.push(url);
      const answer = await fetch(new URL(url, site.address));
      const headers = TOLD.flatMap((name): [string, string][] => {
        const value = answer.headers.get(name);
        return value === null ? [] : [[name, value]];
      });
      const bytes = Buffer.from(await answer.arrayBuffer());
      response.writeHead(isLacking ? 404 : answer.status, Object.fromEntries(headers));
      response.end(isLacking ? undefined : bytes);
    });
    await new Promise<void>((ready) => host.listen(0, '127.0.0.1', ready));
    close = () => {
      host.close();
      host.closeAllConnections();
    };
    return { address: `http://127.0.0.1:${(host.address() as AddressInfo).port}/`, asked };
  }

  test.for([
    ['the workers', /^\/assets\/worker/],
    ['everything', /^\/assets\//],
  ] as const)(
    'opens it by itself once it has the code of %s',
    { timeout: 2 * PATIENCE },
    async ([, files]) => {
      const lacked = new Set<string>();
      const { address, asked } = await hostThat((path) => {
        if (!files.test(path) || lacked.has(path)) return false;
        lacked.add(path);
        return true;
      });
      const wanted = { ...tinyWorld('one').release.firstView, width: 1e9 };
      const { page, view } = await opened(`${address}omnia/#${linkOf(wanted)}`);
      expect(lacked.size).toBeGreaterThan(0);
      // Whatever was missed was asked for at the host once more, though the browser had been told to keep the word.
      for (const file of lacked)
        expect(asked.filter((path) => path === file).length, file).toBeGreaterThan(1);
      expect(view).toEqual(wanted);
      await page.close();
    },
  );

  test('says that it has not started where the code never comes, and is not opened for ever', {
    timeout: PATIENCE,
  }, async () => {
    const { address, asked } = await hostThat((path) => path.startsWith('/assets/page-'));
    const { page } = await browser.open(`${address}omnia/?world=one`, WINDOW);
    await page.locator('#unstarted').waitFor({ timeout: PATIENCE / 2 });
    await page.waitForTimeout(2000);
    expect(asked.filter((path) => path.startsWith('/omnia/'))).toHaveLength(5);
    await page.close();
  });
});

describe('the host', () => {
  test.for(['omnia', 'rig', 'rig/first', 'look'])(
    'sends "/%s" on to the folder of that page',
    async (page) => {
      const answer = await fetch(new URL(page, site.address), { redirect: 'manual' });
      expect(answer.status).toBe(307);
      const to = new URL(answer.headers.get('location') ?? '', site.address).href;
      expect(to).toBe(new URL(`${page}/`, site.address).href);
    },
  );

  test('says at once that a page of a world is not there, and sends nobody on', async () => {
    const nowhere = new URL('worlds/one/pages/00000000000000000000000000000000', site.address);
    expect((await fetch(nowhere, { redirect: 'manual' })).status).toBe(404);
  });
});
