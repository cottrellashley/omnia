import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { earth } from '../../apps/omnia/history/chronicle.ts';
import type { historyView } from '../../apps/omnia/history/view.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt } from '../../contract/plane.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';

/** The real View and its styles. The test supplies pictures and records calls at the two public boundaries. */
const START = `
  import { historyView } from '/apps/omnia/history/view.ts';
  import { gregorian } from '/contract/time/gregorian.ts';
  const universe = document.getElementById('universe');
  const trigger = document.getElementById('history');
  document.body.replaceChildren(universe);
  universe.replaceChildren(trigger);
  trigger.hidden = false;
  const actions = [], reads = [], replies = [];
  const view = historyView(gregorian('2000-01-01').value, (a,answer) => { actions.push(a); if (answer) replies.push(answer.picture); }, id => reads.push(id));
  trigger.onclick = view.menu;
  globalThis.visit = { view, actions, reads, replies };
`;

declare const visit: {
  view: ReturnType<typeof historyView>;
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
});
afterEach(async () => {
  await opened.page.close();
  expect(opened.faults).toEqual([]);
});
afterAll(() => browser?.close());

const day = (date: string) => (Date.parse(date) - Date.parse('2000-01-01')) / 86_400_000;
const philadelphia: Pair = [-75.16, 39.95];
const farm: Pair = [-73.64, 43.01];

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

test('a day has a current mark, a trail of earlier places and no mark beyond the horizon', async () => {
  const { page } = opened;
  const marks = page.locator('[data-portal]:visible');
  const stop = page.locator('[data-portal="franklin-philadelphia"]');
  const battle = page.locator('[data-portal="freemans-farm"]');
  await show('1776-09-25');
  await page.evaluate(() => visit.view.restore());
  expect(await marks.count()).toBe(0);
  await show('1776-09-26');
  expect(await marks.count()).toBe(1);
  expect(await stop.getAttribute('data-today')).toBe('true');
  expect(await stop.locator('span').isVisible()).toBe(true);
  const centre = () =>
    stop.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return [box.x + box.width / 2, box.y + box.height / 2];
    });
  expect(await centre()).toEqual([size.width / 2, size.height / 2]);
  await show('1776-09-26', [-80, 40]);
  expect((await centre())[0]).toBeGreaterThan(size.width / 2);
  await show('1776-09-26', [-65, 40], 720_000);
  expect(await marks.count()).toBe(0);
  await show('1776-09-26', [104.84, -39.95]);
  expect(await marks.count()).toBe(0);
  await show('1776-09-26', philadelphia, 31_000_000);
  expect(await marks.count()).toBe(0);
  await show('1777-09-19', farm, 720_000);
  expect(await marks.count()).toBe(2);
  expect(await stop.getAttribute('data-today')).toBe('false');
  expect(await stop.locator('span').isVisible()).toBe(false);
  expect(await battle.getAttribute('data-today')).toBe('true');
  await battle.click();
  await stop.click();
  expect(await page.evaluate(() => visit.reads)).toEqual(['freemans-farm', 'franklin-philadelphia']);
  await show('1777-10-07', farm, 720_000);
  expect(await battle.isVisible()).toBe(false);
  expect(await page.isVisible('[data-portal="bemis-heights"]')).toBe(true);
  await show('1778-02-07', farm);
  expect(await marks.count()).toBe(0);
  expect(await actions()).toEqual([]);
});

test('the date controls travel, Return restores the original view and Hide leaves the world alone', async () => {
  const { page } = opened;
  const previous = page.getByRole('button', { name: 'Previous date in history' });
  const next = page.getByRole('button', { name: 'Next date in history' });
  const origin = await show('2026-09-22', [12, 13], 22_000_000);
  await page.click('#history');
  expect(await actions()).toEqual([]);
  await page.click('[data-event="franklin-philadelphia"]');
  expect(await actions()).toMatchObject([
    { pace: STILL },
    { pick: 'nothing' },
    { date: { day: day('1776-09-26') } },
    { fly: { place: { on: earth, at: philadelphia } } },
  ]);
  await show('1776-09-26');
  expect(await previous.isDisabled()).toBe(true);
  await next.click();
  expect((await actions()).at(-1)).toMatchObject({ fly: { place: { at: [-2.98, 47.67] } } });
  await show('1776-12-04', [-2.98, 47.67]);
  await previous.click();
  expect((await actions()).at(-1)).toMatchObject({ fly: { place: { at: philadelphia } } });
  await show('1776-09-26');
  await page.click('#history-return');
  expect(await actions()).toEqual([{ open: origin }]);
  expect(await page.isVisible('#history-bar')).toBe(false);
  await page.click('#history');
  await page.click('[data-event="paris-treaties"]');
  expect((await actions()).at(-1)).toMatchObject({ fly: { place: { at: [2.35, 48.85] } } });
  await show('1778-02-06', [2.35, 48.85]);
  expect(await next.isDisabled()).toBe(true);
  await page.getByRole('button', { name: 'Hide History' }).click();
  expect(await page.isVisible('#historical-places')).toBe(false);
  expect(await page.getAttribute('#history', 'aria-pressed')).toBe('false');
  expect(await actions()).toEqual([]);
});

test('a visit from inside a sample leaves it at its own date and changes time only on arrival', async () => {
  const { page } = opened;
  const today = '2026-09-22';
  const begin = async () => {
    await show(today, philadelphia, 0.001);
    await page.evaluate(() => visit.view.visit('freemans-farm'));
    expect(await actions()).toEqual([
      { pace: STILL },
      { pick: 'nothing' },
      { fly: { place: { on: earth, at: farm, width: 720_000 } } },
    ]);
  };
  await begin();
  await show(today, farm, 2400);
  await show(today, philadelphia, 720_000);
  await show(today, farm, 720_000, 'on its way');
  await show(today, farm, 720_000, 'still coarse');
  expect(await actions()).toEqual([]);
  await show(today, farm, 720_000);
  expect(await actions()).toEqual([
    { date: { day: day('1777-09-19'), nanoseconds: 17 * 3_600_000_000_000 } },
  ]);
  expect(await page.evaluate(() => visit.replies)).toEqual([picture]);
  await show(today, farm, 720_000);
  expect(await actions()).toEqual([]);
  await begin();
  await page.evaluate(() => visit.view.interrupt());
  await show(today, farm, 720_000);
  expect(await actions()).toEqual([]);
  await begin();
  await page.getByRole('button', { name: 'Hide History' }).click();
  await show(today, farm, 720_000);
  expect(await actions()).toEqual([]);
});

test('a visit from before an event establishes its date before asking for a place on Earth', async () => {
  await show('1300-01-01', philadelphia, 0.001);
  await opened.page.evaluate(() => visit.view.visit('freemans-farm'));
  expect(await actions()).toMatchObject([
    { pace: STILL },
    { pick: 'nothing' },
    { date: { day: day('1777-09-19') } },
    { fly: { place: { on: earth, at: farm } } },
  ]);
});
