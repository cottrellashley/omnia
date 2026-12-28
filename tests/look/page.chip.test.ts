import { resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';

/* The page that shows the look to a person, drawn small on the software chip. How the look looks is for the eye alone. */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 480, height: 300 };
/** How long a scene may take to be made and drawn on a busy machine, in milliseconds. */
const PATIENCE = 40_000;

let browser: PinnedBrowser;
let open: OpenPage | undefined;
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
});
afterEach(() => open?.page.close());
afterAll(() => browser?.close());

/** Opens the page with some words after its address, and waits for the first picture. */
async function look(asked: string): Promise<Page> {
  open = await browser.open(`apps/look/index.html?size=tiny${asked}`, WINDOW);
  await shows(open.page, /./);
  return open.page;
}

/** Waits until the page has drawn a picture of a scene, and gives back the second that it shows. */
async function shows(page: Page, scene: RegExp): Promise<number> {
  const words = await page.waitForFunction(
    (wanted) => {
      const { shown } = document.body.dataset;
      return shown !== undefined && new RegExp(wanted).test(shown) && shown;
    },
    scene.source,
    { timeout: PATIENCE },
  );
  return Number(String(await words.jsonValue()).split(' ')[1]);
}

describe('the page of the look', { timeout: PATIENCE }, () => {
  test('draws each of its scenes when it is chosen, and nothing goes wrong', async () => {
    const page = await look('&show=sky');
    for (const [name, scene] of [
      ['The cloud of the Sun', /^cloud /],
      ['The globe', /^globe /],
      ['The marks', /^marks /],
      ['The town', /^town /],
    ] as const) {
      await page.getByRole('button', { name }).click();
      await shows(page, scene);
    }
    await page.getByRole('checkbox', { name: 'Ink at the size of the screen' }).uncheck();
    await shows(page, /^town-enlarged /);
    expect(await page.textContent('#said')).toBe('');
    expect(open?.faults).toEqual([]);
  });

  test('opens a film at a second, stands still there, and goes on when it is told to', async () => {
    const page = await look('&show=cloud&at=32');
    expect(await shows(page, /^cloud /)).toBe(32);
    expect(await page.textContent('#says')).toMatch(/^planets gather/);
    const still = await page.locator('canvas').screenshot();
    expect((await page.locator('canvas').screenshot()).equals(still)).toBe(true);
    await page.getByRole('button', { name: 'Play' }).click();
    await shows(page, /^cloud 3[3-9]/);
    await page.getByRole('button', { name: 'Stop' }).click();
    expect((await page.locator('canvas').screenshot()).equals(still)).toBe(false);
  });

  test('turns the globe with a hand', async () => {
    const page = await look('&show=globe&at=0');
    const before = await page.locator('canvas').screenshot();
    await page.mouse.move(240, 120);
    await page.mouse.down();
    await page.mouse.move(300, 120, { steps: 3 });
    await page.mouse.up();
    await expect
      .poll(async () => (await page.locator('canvas').screenshot()).equals(before), { timeout: PATIENCE / 4 })
      .toBe(false);
  });
});
