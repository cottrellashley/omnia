import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { linkOf, readLink } from '../../contract/link.ts';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { openSite, PATIENCE_AT_FIRST, type Site } from '../published.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/* The plain page as it is published, on a world that was cooked beside it. */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 1280, height: 720 };
const PATIENCE = 60_000;
const { firstView } = tinyWorld('one').release;

let site: Site;
let browser: PinnedBrowser;
beforeAll(async () => {
  site = await openSite(REPOSITORY, ['tests/worlds/one']);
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

test('the plain page opens the world that was cooked beside it, at its first view and at a link', {
  timeout: 2 * PATIENCE,
}, async () => {
  const first = await opened('omnia/');
  expect(first.view).toEqual(firstView);
  expect(first.faults).toEqual([]);
  await first.page.close();

  const wanted = { ...firstView, width: 2e6 };
  const linked = await opened(`omnia/?world=one#${linkOf(wanted)}`);
  expect(linked.view).toEqual(wanted);
  expect(linked.faults).toEqual([]);
  await linked.page.close();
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
