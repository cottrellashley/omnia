import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { lengthInWords } from '../../apps/omnia/words.ts';
import type { Action } from '../../engine/act/actions.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';

const size = { width: 1200, height: 700 };
const limits = { smallest: 1.6e-9, largest: 8.8e9 };
const around = Array.from({ length: 18 }, (_, index) => ({
  thing: `block:test/place-${index}`,
  name: `Place number ${index}`,
  width: 10 ** (9 - index),
}));

// Supply widths independently of the actions so a flight can arrive while a visitor is still tabbing.
const START = `
  import { setUpHome } from '/apps/omnia/home.ts';
  import { makeRuler } from '/apps/omnia/ruler.ts';
  import { makeSteps } from '/apps/omnia/steps.ts';
  setUpHome();
  const actions = [];
  const act = (action) => actions.push(action);
  const ruler = makeRuler(act);
  ruler.opened(${JSON.stringify(limits)});
  const steps = makeSteps(act);
  const around = ${JSON.stringify(around)};
  const show = (width) => {
    const notice = { view: { width }, around };
    ruler.shown(notice);
    steps(notice);
  };
  globalThis.controls = { actions, show };
  show(1e9);
`;
declare const controls: { actions: Action[]; show(width: number): void };

let browser: PinnedBrowser;
let address: string;
let opened: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const { page } = await browser.open('', size);
  address = new URL('apps/omnia/index.html', page.url()).href;
  await page.close();
});
beforeEach(async () => {
  opened = await browser.open('about:blank', size);
  await opened.page.route('**/apps/omnia/start.ts*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: START }),
  );
  await opened.page.goto(address);
  await opened.page.locator('#steps-around button').first().waitFor({ state: 'attached' });
});
afterEach(async () => {
  await opened.page.close();
  expect(opened.faults).toEqual([]);
});
afterAll(() => browser?.close());

async function openScale() {
  await opened.page.click('#home-open');
  await opened.page.click('#home #home-scale');
  await opened.page.locator('#steps-around button').first().waitFor();
}

test('Home opens one tool at a time and Done or Escape returns to the picture', async () => {
  const { page } = opened;
  const tools = async (mode: 'scale' | 'time' | 'none') => {
    expect(await page.isVisible('#home-open')).toBe(true);
    expect(await page.isVisible('#home')).toBe(false);
    for (const part of ['#side', '#ruler', '#closer', '#further', '#steps-around']) {
      expect(await page.isVisible(part), part).toBe(mode === 'scale');
    }
    expect(await page.isVisible('#ages')).toBe(mode === 'time');
    expect(await page.isVisible('#tool-done')).toBe(mode !== 'none');
  };
  await tools('none');
  await openScale();
  await tools('scale');
  await page.click('#home-open');
  await page.click('#home #home-time');
  await tools('time');
  await page.keyboard.press('Escape');
  await tools('none');
  await openScale();
  await page.click('#tool-done');
  await tools('none');
  expect(await page.evaluate(() => controls.actions)).toEqual([]);
});

test('the ruler reports the release limits and the width, and the keyboard reaches both ends', async () => {
  const { page } = opened;
  await openScale();
  const ruler = page.locator('#ruler');
  expect(Number(await ruler.getAttribute('aria-valuemin'))).toBe(Math.log10(limits.smallest));
  expect(Number(await ruler.getAttribute('aria-valuemax'))).toBe(Math.log10(limits.largest));
  for (const width of [limits.smallest, 1240, 1240.1, limits.largest]) {
    await page.evaluate((value) => controls.show(value), width);
    expect(Number(await ruler.getAttribute('aria-valuenow'))).toBeCloseTo(Math.log10(width), 10);
    expect(await ruler.getAttribute('aria-valuetext')).toBe(lengthInWords(width));
  }
  for (const key of ['Home', 'ArrowUp', 'ArrowRight', 'End', 'ArrowDown', 'ArrowLeft'])
    await ruler.press(key);
  expect(await page.evaluate(() => controls.actions)).toEqual([
    { fly: { width: limits.smallest } },
    { glide: { zoom: Math.SQRT2 } },
    { glide: { zoom: Math.SQRT2 } },
    { fly: { width: limits.largest } },
    { glide: { zoom: 1 / Math.SQRT2 } },
    { glide: { zoom: 1 / Math.SQRT2 } },
  ]);
});

test.for([390, 1200])('Tab reveals each step without shifting a pointer target at %i px', async (width) => {
  const { page } = opened;
  await page.setViewportSize({ ...size, width });
  await openScale();
  const row = page.locator('#steps-around');
  const steps = row.locator('button');
  await expect.poll(() => steps.last().getAttribute('data-cut')).toBe('true');
  await steps.first().focus();
  for (let at = 1; at < around.length; at++) {
    await page.keyboard.press('Tab');
    const focused = steps.nth(at);
    const view = await focused.evaluate((step) => {
      const row = step.parentElement as HTMLElement;
      const bounds = row.getBoundingClientRect();
      const inset = Number.parseFloat(getComputedStyle(row).paddingLeft);
      const { left, right } = step.getBoundingClientRect();
      return {
        focus: step === document.activeElement,
        cut: step.dataset.cut,
        space: Math.min(left - bounds.left, bounds.right - right) - inset,
      };
    });
    expect(view.focus).toBe(true);
    expect(view.cut).toBe('false');
    expect(view.space, `Step ${at} lies in the fade`).toBeGreaterThanOrEqual(-1);
  }
  await page.evaluate(() => controls.show(0.01));
  await expect.poll(() => steps.last().evaluate((step) => getComputedStyle(step).opacity)).toBe('1');
  expect(await steps.last().getAttribute('data-cut')).toBe('false');
  expect(await page.evaluate(() => controls.actions)).toEqual([]);

  const before = await row.evaluate((line) => line.scrollLeft);
  expect(before).toBeGreaterThan(0);
  await steps.nth(around.length - 2).click();
  expect(await row.evaluate((line) => line.scrollLeft)).toBe(before);
  expect(await page.evaluate(() => controls.actions)).toEqual([{ fly: { width: around.at(-2)?.width } }]);
});
