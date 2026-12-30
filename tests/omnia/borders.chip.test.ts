import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import type { borderView } from '../../apps/omnia/borders/view.ts';
import { earth } from '../../apps/omnia/history/chronicle.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt } from '../../contract/plane.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';

/** The real View and its styles. The test supplies pictures and records calls at the two public boundaries. */
const START = `
  import { borderView } from '/apps/omnia/borders/view.ts';
  import { catalogue } from '/apps/omnia/borders/load.ts';
  import { gregorian } from '/contract/time/gregorian.ts';
  const universe = document.getElementById('universe');
  const trigger = document.getElementById('borders');
  if (location.search === '?inline') {
    const tile = document.getElementById('pages');
    tile.hidden = false;
    Object.assign(tile.style, { position: 'fixed', top: '0px', right: '0px', width: '265px', height: '470px' });
    document.getElementById('borders-page').hidden = false;
  } else document.body.replaceChildren(universe);
  universe.replaceChildren(trigger,document.getElementById('names'));
  trigger.hidden = false;
  const actions = [], reads = [], replies = [];
  const view = borderView(gregorian('2000-01-01').value, await catalogue(), (a,answer) => { actions.push(a); if (answer) replies.push(answer.picture); }, id => reads.push(id));
  trigger.onclick = view.toggle;
  globalThis.visit = { view, actions, reads, replies };
`;

declare const visit: {
  view: ReturnType<typeof borderView>;
  actions: Action[];
  reads: string[];
  replies: number[];
};
const size = { width: 1200, height: 760 };
let browser: PinnedBrowser;
let address: string;
let opened: OpenPage;
let picture = 0;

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
  await opened.page.waitForFunction(() => Boolean(globalThis.document.querySelector('#border-panel')));
});
afterEach(async () => {
  await opened.page.close();
  expect(opened.faults).toEqual([]);
});
afterAll(() => browser?.close());

const day = (date: string) => (Date.parse(date) - Date.parse('2000-01-01')) / 86_400_000;
const philadelphia: Pair = [-75.16, 39.95];
const sumer: Pair = [45.93, 31.53];

/** A north-up globe centred on the specified point. Only a new notice can move a mark or change its date. */
async function show(
  date: string,
  ground = philadelphia,
  width = 6_400_000,
  settled: Shown['settled'] = 'yes',
): Promise<View> {
  const view: View = {
    release: 'cosmos',
    chosen: earth,
    pin: { follows: 'place' },
    angles: { stars: [0, 0], ground },
    width,
    date: { day: day(date), nanoseconds: 0 },
    pace: STILL,
    layers: [],
    marks: [],
  };
  const { east, north, up } = compassAt(ground);
  const axis = (i: 0 | 1 | 2) => [east[i], north[i], up[i]] as const;
  const radius = 6_371_008 / width;
  const shown: Shown = {
    picture: ++picture,
    view,
    settled,
    chosen: { about: earth, state: 'there' },
    quality: { across: size.width, down: size.height, pictures: 60 },
    pace: STILL,
    names: [],
    around: [],
    done: [],
    surface: {
      thing: earth,
      radius,
      at: [0, 0, -radius],
      axes: [axis(0), axis(1), axis(2)],
      perspective: 0.8,
    },
  };
  await opened.page.evaluate((notice) => visit.view.shown(notice), shown);
  return view;
}

const actions = () => opened.page.evaluate(() => visit.actions.splice(0));

test('the first city-states open in Pages and disappear before the first year of evidence', async () => {
  const { page } = opened;
  const ink = page.locator('#border-ink');
  await show('-003399-09-22', sumer, 800_000);
  await page.evaluate(() => visit.view.restore('sumerian-city-states'));
  await ink.waitFor();
  expect(await page.locator('#border-date').textContent()).toBe('3400 BC');
  expect(await actions()).toEqual([]);
  await page.locator('#border-selection button').first().click();
  expect(await page.evaluate(() => visit.reads)).toEqual(['border/sumerian-city-states']);
  expect(await page.evaluate(() => visit.view.click(600, 380))).toBe(true);
  expect(await page.locator('#border-selection').isVisible()).toBe(false);
  expect(await page.evaluate(() => visit.view.click(600, 380))).toBe(true);
  expect(new URL(page.url()).searchParams.get('borders')).toBe('sumerian-city-states');
  await show('-003400-12-31', sumer, 800_000);
  expect(await ink.isVisible()).toBe(false);
  expect(await page.evaluate(() => visit.view.click(600, 380))).toBe(false);
  expect(await page.locator('#border-selection').isVisible()).toBe(false);
  expect(await actions()).toEqual([]);
  await page.getByRole('button', { name: 'Next border change' }).click();
  await page.waitForFunction(() => visit.actions.length >= 2);
  expect(await actions()).toEqual([
    { pace: STILL },
    { date: { day: day('-003399-09-22'), nanoseconds: 9 * 3_600_000_000_000 } },
  ]);
  await show('2026-09-22');
  await ink.waitFor();
  expect(await page.locator('#border-note').textContent()).toContain('2024 map');
  await show('2026-09-22', philadelphia, 8000);
  expect(await ink.isVisible()).toBe(false);
});

test('a close reconstruction stays transparent at an interior pick, including when selected', async () => {
  const { page } = opened;
  await show('-003399-09-22', sumer, 40_000);
  await page.locator('#borders').click();
  const ink = page.locator('#border-ink');
  await ink.waitFor();
  expect(await page.locator('#border-note').innerText()).toContain('Approximate');
  // A third of the way across and down the picture, above the lettering.
  const opacity = () =>
    ink.evaluate((node) => {
      const canvas = node as HTMLCanvasElement;
      const pixel = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
      pixel?.drawImage(canvas, Math.floor(canvas.width / 3), Math.floor(canvas.height / 3), 1, 1, 0, 0, 1, 1);
      return pixel?.getImageData(0, 0, 1, 1).data[3];
    });
  expect(await opacity()).toBe(0);
  expect(await page.evaluate(() => visit.view.click(400, 760 / 3))).toBe(true);
  expect(await page.locator('#border-selection').innerText()).toContain('Sumerian City-States');
  expect(await opacity()).toBe(0);
});

test('a late map cannot replace or move the map at the new date', async () => {
  const { page } = opened;
  const gate = Promise.withResolvers<void>();
  const waiting = Promise.withResolvers<void>();
  await page.route('**/borders-01.atlas*', async (route) => {
    waiting.resolve();
    await gate.promise;
    await route.continue();
  });
  await show('-003399-09-22', sumer, 800_000);
  await page.locator('#borders').click();
  await waiting.promise;
  await page.locator('#border-ends button').first().click();
  await page.evaluate(() => visit.view.interrupt());
  await show('2024-09-22');
  await page.locator('#border-ink').waitFor();
  const finished = page.waitForResponse('**/borders-01.atlas*');
  gate.resolve();
  await (await finished).finished();
  // The delayed outline is cached for a rewind.
  await show('-003399-09-22', sumer, 800_000);
  await page.locator('#border-ink').waitFor();
  await show('2024-09-22');
  expect(await page.locator('#border-note').innerText()).toContain('193 reconstructed');
  expect(await actions()).toEqual([]);
  await page.locator('#borders').click();
  expect(new URL(page.url()).searchParams.has('borders')).toBe(false);
});

test('a year search changes time alone, and visiting from the street waits for the flight', async () => {
  const { page } = opened;
  await show('2026-09-22', sumer);
  await page.locator('#borders').click();
  await page.getByRole('button', { name: 'Find a territory or year' }).click();
  const input = page.locator('#border-query');
  await input.fill('1 BCE');
  await input.press('Enter');
  await page.waitForFunction(() => visit.actions.length >= 2);
  expect(await actions()).toEqual([
    { pace: STILL },
    { date: { day: day('0000-09-22'), nanoseconds: 9 * 3_600_000_000_000 } },
  ]);
  await show('2026-09-22', philadelphia, 700);
  await page.evaluate(() => visit.view.visit('sumerian-city-states'));
  const commands = await actions();
  const last = commands.at(-1);
  if (!last || !('fly' in last) || !('place' in last.fly)) throw new Error('Missing flight.');
  expect(commands.some((a) => 'date' in a)).toBe(false);
  const { at, width } = last.fly.place;
  await show('2026-09-22', at, width);
  expect(await actions()).toEqual([
    { date: { day: day('-003399-09-22'), nanoseconds: 9 * 3_600_000_000_000 } },
  ]);
  expect(await page.evaluate(() => visit.replies)).toEqual([picture]);
});

test('a flight that leaves Earth briefly keeps the destination on landing', async () => {
  await show('1250-09-22', philadelphia, 13_000_000);
  await opened.page.evaluate(() => visit.view.visit('inca-empire', 1500));
  const command = (await actions()).at(-1);
  if (!command || !('fly' in command) || !('place' in command.fly))
    throw new Error('Missing Inca destination.');
  const { at, width } = command.fly.place;
  await show('1500-09-22', philadelphia, 13_000_000);
  await show('1500-09-22', philadelphia, 36_000_000);
  await show('1500-09-22', at, width);
  expect(await opened.page.locator('#border-selection').innerText()).toContain('Inca Empire');
  expect(new URL(opened.page.url()).searchParams.get('borders')).toBe('inca-empire');
});

test('a retained Borders page keeps the query and layer choice until the tab closes', async () => {
  const { page } = opened;
  await page.goto(`${address}?inline`);
  await page.waitForSelector('#borders-page #border-panel', { state: 'attached' });
  await show('-003399-09-22', sumer, 800_000);
  await page.evaluate(() => visit.view.page());
  const borders = page.locator('#borders-page');
  const ink = page.locator('#border-ink');
  await ink.waitFor();
  expect(await page.locator('#universe #border-panel').count()).toBe(0);
  expect(await borders.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.evaluate(() => visit.view.restore('sumerian-city-states'));
  await borders.locator('#border-selection').waitFor();
  const query = borders.locator('#border-query');
  await query.fill('Rome');
  await borders.evaluate((el) => {
    el.setAttribute('hidden', '');
  });
  expect(await ink.isVisible()).toBe(true);
  await borders.evaluate((el) => {
    el.removeAttribute('hidden');
    visit.view.page();
  });
  expect(await query.inputValue()).toBe('Rome');
  expect(new URL(page.url()).searchParams.get('borders')).toBe('sumerian-city-states');
  const toggle = borders.getByRole('button', { name: 'Outlines on the map' });
  await toggle.click();
  await page.evaluate(() => visit.view.page());
  expect(await ink.isVisible()).toBe(false);
  expect(await query.isVisible()).toBe(true);
  expect(await actions()).toEqual([]);
  await toggle.click();
  await ink.waitFor();
  await page.evaluate(() => visit.view.leave());
  expect(await ink.isVisible()).toBe(false);
  expect(new URL(page.url()).searchParams.has('borders')).toBe(false);
  await page.evaluate(() => visit.view.page());
  await ink.waitFor();
});
