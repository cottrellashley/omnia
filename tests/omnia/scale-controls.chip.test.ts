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
  import { mountInstruments } from '/apps/omnia/instruments.ts';
  import { makeRuler } from '/apps/omnia/ruler.ts';
  import { makeSteps } from '/apps/omnia/steps.ts';
  mountInstruments();
  const pages = document.getElementById('pages');
  pages.hidden = false;
  Object.assign(pages.style, { top: '0', left: '0', width: '330px', height: '560px' });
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

// The full page tests cover opening and minimising the workspace. Here we change only
// which of its mounted pages is visible, leaving each instrument's own state intact.
async function display(name: 'time' | 'scale', width = 330) {
  await opened.page.evaluate(
    ({ name, width }) => {
      const tile = document.getElementById('pages') as HTMLElement;
      tile.style.width = `${width}px`;
      for (const id of ['time', 'scale']) {
        const section = document.getElementById(`${id}-page`) as HTMLElement;
        section.hidden = id !== name;
      }
    },
    { name, width },
  );
  await opened.page.locator(`#${name}-page`).waitFor();
}

test('the two pages retain a date draft and scroll position while a new width arrives', async () => {
  const { page } = opened;
  await display('time');
  await page.fill('#when', '1800-07');
  expect(await page.isVisible('#ages')).toBe(true);
  expect(await page.isVisible('#side')).toBe(false);
  await display('scale');
  const scale = page.locator('#scale-page');
  const scroll = await scale.evaluate((panel) => {
    panel.scrollTop = 130;
    return panel.scrollTop;
  });
  expect(scroll).toBeGreaterThan(0);
  await display('time');
  await page.evaluate(() => controls.show(1000));
  expect(await page.inputValue('#when')).toBe('1800-07');
  await display('scale');
  expect(await page.isVisible('#ages')).toBe(false);
  expect(await page.textContent('#width-now')).toBe('1 km');
  expect(await page.textContent('#steps-around [aria-pressed="true"]')).toBe('Place number 6');
  expect(await scale.evaluate((panel) => panel.scrollTop)).toBe(scroll);
  expect(await page.evaluate(() => controls.actions)).toEqual([]);
});

test('the ruler reports the release limits and the width, and the keyboard reaches both ends', async () => {
  const { page } = opened;
  await display('scale');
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

test.for([265, 330])('Tab reveals each destination and its position on a %i px page', async (width) => {
  const { page } = opened;
  await display('scale', width);
  const panel = page.locator('#scale-page');
  const steps = page.locator('#steps-around button');
  expect(await panel.evaluate((section) => section.scrollWidth <= section.clientWidth)).toBe(true);
  await steps.first().focus();
  for (let at = 1; at < around.length; at++) {
    await page.keyboard.press('Tab');
    const focused = steps.nth(at);
    const view = await focused.evaluate((step) => {
      const panel = step.closest('#scale-page') as HTMLElement;
      const bounds = panel.getBoundingClientRect();
      const { left, right, top, bottom } = step.getBoundingClientRect();
      return {
        focus: step === document.activeElement,
        inside:
          left >= bounds.left &&
          right <= bounds.right &&
          top >= bounds.top - 1 &&
          bottom <= bounds.bottom + 1,
      };
    });
    expect(view, `Destination ${at}`).toEqual({ focus: true, inside: true });
    const target = page.locator('#width-target');
    const expected =
      Math.log10(limits.largest / 10 ** (9 - at)) / Math.log10(limits.largest / limits.smallest);
    expect(await target.isVisible()).toBe(true);
    expect(await target.evaluate((mark) => Number.parseFloat(mark.style.top))).toBeCloseTo(expected * 100, 2);
  }
  const before = await panel.evaluate((section) => section.scrollTop);
  expect(before).toBeGreaterThan(0);
  await page.evaluate(() => controls.show(0.01));
  expect(await steps.last().evaluate((step) => step === document.activeElement)).toBe(true);
  expect(await page.evaluate(() => controls.actions)).toEqual([]);
  await steps.nth(around.length - 2).click();
  expect(await panel.evaluate((section) => section.scrollTop)).toBe(before);
  expect(await page.evaluate(() => controls.actions)).toEqual([{ fly: { width: around.at(-2)?.width } }]);
});
