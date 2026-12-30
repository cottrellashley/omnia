import { resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { doublingsOf } from '../../apps/omnia/hand.ts';
import { lengthInWords } from '../../apps/omnia/words.ts';
import { linkOf, readLink } from '../../contract/link.ts';
import type { View } from '../../contract/view.ts';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { JUMP, pixelsApart } from '../brain/apart.ts';
import { type Cooked, coarser, cooked, fileOf } from '../cook/cooked.ts';
import { draggedBy } from '../oracles/hand.ts';
import { clicked, dated, zoomed } from '../oracles/moves.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';

/*
 * The plain page on a cooked world, with every part of the engine as a person gets it: the page, the worker of the
 * engine, and the workers that fetch. Only the host is made up. Nothing is drawn yet, so the page tells in words what
 * there would be to see.
 */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 400, height: 300 };
/** What the oracles take the window for. */
const SIZE = { across: WINDOW.width, down: WINDOW.height };
const PICTURE = { ...SIZE, quality: { ...SIZE, pictures: 60 }, beat: 0 };
/** A glide is many pictures long, and a software chip can take seconds for each of them. */
const PATIENCE = 45_000;
/** A software chip builds every shader of the engine before the first picture, and that takes it many seconds. */
const PATIENCE_AT_FIRST = 60_000;
/** What the browser says by itself where the host has no such page. Some tiles have none, and that is an answer. */
const NOT_THERE = /^Failed to load resource: the server responded with a status of 404/;

let browser: PinnedBrowser;
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
}, 60_000);
afterAll(() => browser?.close());

describe.each(WORLDS)('tiny world %s', { timeout: 3 * PATIENCE_AT_FIRST }, (name) => {
  const world = coarser(tinyWorld(name), 4);
  const { firstView } = world.release;
  let whole: Cooked;
  beforeAll(async () => {
    whole = await cooked(world);
  }, 60_000);

  interface AtHost {
    readonly page: Page;
    /** The files that came over the line, and those that are not there. */
    readonly sent: string[];
    readonly missed: string[];
    /** What went wrong on the page, but for a file that is not there. */
    faults(): string[];
  }

  /** Opens the page at a link, on a host that has the pages of this world and nothing else. */
  async function openPage(link = '', from = browser): Promise<AtHost> {
    const { page, faults } = await from.open('', WINDOW);
    const [sent, missed]: [string[], string[]] = [[], []];
    await page.context().route(/\/worlds\/[^/]+\/pages\//, async (route) => {
      const { pathname } = new URL(route.request().url());
      const file = pathname.slice(pathname.lastIndexOf('/') + 1);
      const isThere = pathname === `/worlds/${name}/pages/${file}` && whole.shelf.has(file);
      (isThere ? sent : missed).push(file);
      if (isThere) await route.fulfill({ status: 200, body: Buffer.from(fileOf(whole.shelf, file)) });
      else await route.fulfill({ status: 404 });
    });
    await page.goto(new URL(`/apps/omnia/index.html?world=${name}#${link}`, page.url()).href);
    return { page, sent, missed, faults: () => faults.filter((fault) => !NOT_THERE.test(fault)) };
  }

  /** Waits until all that is shown is here, and the page has written a link that is wanted. It gives the view of it. */
  async function settled(page: Page, isWanted: (view: View) => boolean, timeout = PATIENCE): Promise<View> {
    let accepted: View | undefined;
    const isSettled = async () => {
      // Read the panel and its link together. The worker can publish another view during a round trip.
      const hash = await page.evaluate(() =>
        document.querySelector('#settled')?.textContent === 'It is settled.' ? location.hash.slice(1) : '',
      );
      const view = hash && readLink(hash).value;
      if (!view || !isWanted(view)) return false;
      accepted = view;
      return true;
    };
    await expect.poll(isSettled, { timeout }).toBe(true);
    return accepted as View;
  }

  /**
   * Turns the wheel over the first view, with the pointer in the middle of that, and waits until the picture has glided the
   * whole of that way.
   */
  async function wheeled(page: Page, pixels: number): Promise<View> {
    await page.mouse.move(WINDOW.width / 2, WINDOW.height / 2);
    await page.mouse.wheel(0, pixels);
    const turn = { deltaY: pixels, deltaMode: 0, ctrlKey: false };
    const there = firstView.width * 2 ** doublingsOf(turn, WINDOW.height);
    return settled(page, ({ width }) => Math.abs(width / there - 1) < 1e-9);
  }

  /** The brain works in round numbers of its own, so its picture may be off by what nobody can see. */
  function expectSame(view: View, exact: View): void {
    expect([view.chosen, view.date]).toEqual([exact.chosen, exact.date]);
    expect(pixelsApart(world, view, exact)).toBeLessThan(JUMP);
  }

  async function enter(page: Page, id: string, words: string): Promise<void> {
    // The two fields share the Details panel. Open it from Home only when needed.
    if (!(await page.isVisible(`#${id}`))) {
      await page.click('#home-open');
      await page.click('#home-details');
    }
    await page.fill(`#${id}`, words);
    await page.press(`#${id}`, 'Enter');
  }

  test('the page opens on the pages of the cook, and follows whatever a person does', async () => {
    const { page, faults } = await openPage();
    let view = await settled(page, () => true, PATIENCE_AT_FIRST);
    expect(view).toEqual(firstView);
    expect(await page.textContent('#width')).toBe(lengthInWords(firstView.width));

    const closer = await wheeled(page, -240);
    expectSame(closer, zoomed(world, view, closer.width));

    await page.mouse.down();
    await page.mouse.move(230, 135);
    await page.mouse.up();
    const turned = await settled(page, ({ angles }) => angles.ground?.[0] !== closer.angles.ground?.[0]);
    // It glides there by some turns, which come to nearly the same as a single one. How many, the machine decides.
    const wanted = draggedBy(world, closer, [0.1, 0.05], PICTURE);
    for (const at of [0, 1] as const) {
      const [from = 0, to = 0, is = 0] = [closer, wanted, turned].map(({ angles }) => angles.ground?.[at]);
      expect(Math.abs(is - to), `from ${from} to ${to}`).toBeLessThan(0.1 * Math.abs(to - from));
    }

    // A thing that is there at the date, so that nothing stands in for it.
    const other = firstView.chosen === `block:${name}/sun` ? `block:${name}/home` : `block:${name}/sun`;
    const id = world.things.some((thing) => thing.id === other) ? other : (world.things[0]?.id ?? '');
    await enter(page, 'thing', id);
    view = await settled(page, ({ chosen }) => chosen === id);
    expectSame(view, clicked(world, turned, id));

    await enter(page, 'when', '1900-01-01 06:00');
    const earlier = await settled(page, ({ date }) => date.day < 0);
    expectSame(earlier, dated(world, view, earlier.date));
    expect(faults()).toEqual([]);
    await page.close();
  });

  test('a link to a thing that is not there opens the first view, and the page says so', async () => {
    const { page, missed, faults } = await openPage(linkOf({ ...firstView, chosen: 'block:nobody' }));
    const isFirst = ({ chosen }: View) => chosen === firstView.chosen;
    expect(await settled(page, isFirst, PATIENCE_AT_FIRST)).toEqual(firstView);
    expect(await page.locator('#wrong p').allTextContents()).toEqual([
      'The link could not be opened, so this is the first view.',
      'This release holds no "block:nobody". Correct the id, or choose another thing.',
    ]);
    expect(missed.length).toBe(new Set(missed).size);
    expect(faults()).toEqual([]);
    await page.close();
  });

  test('after a breakdown of the chip the same view is back, and no page comes over the line again', async () => {
    // After a second breakdown Chrome gives no chip for a while, so this browser is used for nothing else.
    const breaking = await startBrowser(REPOSITORY);
    try {
      const { page, sent } = await openPage('', breaking);
      await settled(page, () => true, PATIENCE_AT_FIRST);
      const stood = await wheeled(page, -480);
      const before = sent.length;
      const first = page.workers();
      await breaking.breakDown();
      const isAnother = () => page.workers().some((worker) => !first.includes(worker));
      await expect.poll(isAnother, { timeout: PATIENCE }).toBe(true);
      await enter(page, 'when', '1900-01-01 06:00');
      const back = await settled(page, ({ date }) => date.day < 0, PATIENCE_AT_FIRST);
      expectSame(back, dated(world, stood, back.date));
      const again = sent.slice(before).filter((file) => sent.indexOf(file) < before);
      expect(again).toEqual([]);
      expect(page.workers()).toHaveLength(first.length);
    } finally {
      await breaking.close();
    }
  });
});
