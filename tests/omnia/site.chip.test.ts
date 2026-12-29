import { resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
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
  await page.waitForFunction(
    () => document.querySelector('#settled')?.textContent === 'It is settled.' && location.hash !== '',
    undefined,
    { timeout: PATIENCE },
  );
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
  await page.click('#panel > summary');
  await page.getByText('Sources and credits').click();
  const credits = page.locator('#sources li');
  await credits.first().waitFor();
  expect(await credits.first().textContent()).toMatch(/\w.*\. .*\w/);
  await page.close();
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

  // The list lies within the details, which are folded away until somebody opens them.
  const credits = page.locator('#sources li');
  expect(await credits.count()).toBe(0);
  await owed.getByRole('button').click();
  await credits.first().waitFor();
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
