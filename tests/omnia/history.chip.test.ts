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
  if (location.search === '?inline') {
    const tile = document.getElementById('pages');
    tile.hidden = false;
    Object.assign(tile.style, { position: 'fixed', top: '0px', right: '0px', width: '265px', height: '470px' });
    document.getElementById('history-page').hidden = false;
  } else document.body.replaceChildren(universe);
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

test('a region changes on the chosen day, rewinds exactly and leaves the globe outside its range', async () => {
  const { page } = opened;
  const frame: Pair = [-77.054, 38.875];
  const canvas = page.locator('#historical-places canvas');
  const ink = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const shape = async (date: string) => {
    await show(date, frame, 46_000);
    return ink();
  };
  await show('1847-03-12', frame, 46_000);
  await page.evaluate(() => visit.view.restore('district'));
  const before = await ink();
  expect(await page.isVisible('[data-portal="district/square"]')).toBe(true);
  const after = await shape('1847-03-13');
  expect(before === after).toBe(false);
  expect(await page.locator('[data-portal]:visible').count()).toBe(2);
  expect(await page.isVisible('[data-portal="district/square"]')).toBe(false);
  expect((await shape('1847-03-12')) === before).toBe(true);
  expect((await shape('1847-03-13')) === after).toBe(true);
  await show('1847-03-13', frame, 5000);
  expect(await canvas.isVisible()).toBe(false);
  await show('1847-03-13', [100, -38], 46_000);
  expect(await page.locator('[data-portal]:visible').count()).toBe(0);
  const blank = await ink();
  expect((await shape('1848-01-01')) === blank).toBe(true);
  expect(await actions()).toEqual([]);
});

test('two groups approach, the line expires, and the coincident event opens its own article', async () => {
  const { page } = opened;
  const frame: Pair = [6.03, 46.16];
  await show('1710-05-03', frame, 190_000);
  await page.evaluate(() => visit.view.restore('crossing'));
  const marker = page.locator('[data-portal="crossing/west"]');
  const x = () => marker.evaluate((el) => el.getBoundingClientRect().x);
  const previous = await x();
  await show('1710-05-04', frame, 190_000);
  expect(await x()).toBeGreaterThan(previous);
  expect(await page.isVisible('[data-portal="crossing/defence"]')).toBe(true);
  await page.getByRole('button', { name: 'Next date in history' }).click();
  expect((await actions())[2]).toMatchObject({ date: { day: day('1710-05-06') } });
  await show('1710-05-06', frame, 190_000);
  expect(await page.isVisible('[data-portal="crossing/defence"]')).toBe(false);
  await page.click('[data-portal="crossing/ford"]');
  expect(await page.evaluate(() => visit.reads)).toEqual(['crossing/ford']);
  await show('1710-05-03', frame, 190_000);
  expect(await x()).toBe(previous);
});

test('a local file cannot replace a catalogue page or execute markup, and an invalid file changes nothing', async () => {
  const { page } = opened;
  await show('2000-01-01');
  await page.click('#history');
  const file = page.locator('#history-list input[type=file]');
  const load = (data: unknown) =>
    file.setInputFiles({
      name: 'test.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
  const input = {
    version: 1,
    id: 'district',
    title: 'Local name',
    description: 'From a file',
    features: [
      {
        kind: 'point',
        id: 'river',
        title: '<img src=x onerror="alert(1)">',
        from: '2000-01-01',
        at: philadelphia,
        text: 'Local text',
      },
    ],
  };
  await load({ ...input, script: 'invalid' });
  await page.locator('.history-files [role=alert]').waitFor({ state: 'visible' });
  expect(await page.inputValue('#history-collection')).toBe('on');
  await load(input);
  const row = page.locator('[data-event="local/river"]');
  await row.waitFor();
  expect(await page.locator('#history-list img').count()).toBe(0);
  expect(await actions()).toEqual([]);
  await row.click();
  await show('2000-01-01', philadelphia, 720_000);
  await page.click('[data-portal="local/river"]');
  expect(await page.evaluate(() => visit.reads)).toEqual(['local/river']);
  expect(new URL(page.url()).searchParams.has('history')).toBe(false);
  await page.getByRole('button', { name: 'Hide History' }).click();
  await page.click('#history');
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  expect(await page.locator('[data-portal^="local/"]').count()).toBe(0);
  expect(await page.textContent('#history-bar')).not.toContain('Local name');
  await page.evaluate(() => visit.view.visit('district/river'));
  expect((await actions()).at(-2)).toMatchObject({ date: { day: day('1847-03-13') } });
});

test('an author can centre the Earth, keep a draft, visit the first memory and reopen it for editing', async () => {
  const { page } = opened;
  await show('1990-05-12');
  await page.click('#history');
  await page.getByRole('button', { name: 'Map a life' }).click();
  await page.fill('#life-title', 'My travels');
  await page.fill('#life-editor [name=title]', 'First train');
  await page.click('#life-editor .here');
  await page.keyboard.press('Escape');
  await page.evaluate(() => visit.view.visit('district/river'));
  await actions();
  await show('2001-01-01', farm);
  await page.click('#history');
  expect(await page.inputValue('#life-title')).toBe('My travels');
  await page.click('#life-editor .add');
  await page.locator('#life-editor [name=title]').last().fill('Arrival');
  await page.locator('#life-editor .here').last().click();
  expect(await page.isChecked('#life-connect')).toBe(false);
  await page.check('#life-connect');
  expect(await actions()).toEqual([]);
  await page.getByRole('button', { name: 'Show on globe' }).click();
  const commands = await actions();
  expect(commands[2]).toMatchObject({ date: { day: day('1990-05-12') } });
  expect(commands[3]).toMatchObject({ fly: { place: { at: philadelphia } } });
  await show('1990-05-12', philadelphia, 720_000);
  await page.click('[data-portal="local/memory-1"]');
  expect(await page.evaluate(() => visit.reads)).toEqual(['local/memory-1']);
  await page.click('#history');
  await page.getByRole('button', { name: 'Edit life' }).click();
  expect(await page.isChecked('#life-connect')).toBe(true);
  expect(await page.locator('#life-editor [name=date]').allTextContents()).toHaveLength(2);
  expect(await page.locator('#life-editor [name=date]').last().inputValue()).toBe('2001-01-01');
});

test('a long imported track has bounded date controls and each visit hits the actual stop', async () => {
  const { page } = opened;
  await show('2001-01-01');
  await page.click('#history');
  const stops = Array.from({ length: 125 }, (_, i) => ({
    date: new Date(Date.UTC(2000, 0, i + 1)).toISOString().slice(0, 10),
    at: [i % 2 ? 120 : 0, 0],
  }));
  const input = {
    version: 1,
    id: 'long',
    title: 'Route',
    description: 'Many dated positions',
    features: [{ id: 'ship', title: 'An express', text: 'Illustrative route', kind: 'track', stops }],
  };
  await page.locator('#history-list input[type=file]').setInputFiles({
    name: 'trip.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(input)),
  });
  const rows = page.locator('[data-event="local/ship"]');
  await rows.first().waitFor();
  expect(await rows.count()).toBe(40);
  await page.getByRole('button', { name: 'Later dates' }).click();
  await rows.first().click();
  expect((await actions()).slice(-2)).toEqual([
    { date: { day: 40, nanoseconds: 0 } },
    { fly: { place: { at: [0, 0], on: earth, width: 6_400_000 } } },
  ]);
  await show('2000-04-30', [0, 0]);
  await page.click('#history');
  expect(await rows.count()).toBe(5);
  expect(await rows.first().getAttribute('aria-current')).toBe('date');
});

test('a retained History page keeps the list, view and local draft across tab switches', async () => {
  const { page } = opened;
  await page.goto(`${address}?inline`);
  await page.waitForSelector('#history-page #history-list');
  await show('2026-09-22');
  await page.evaluate(() => visit.view.page());
  const history = page.locator('#history-page');
  expect(await page.locator('#universe #history-list, #universe #history-bar').count()).toBe(0);
  expect(await history.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const stop = history.locator('[data-event="franklin-philadelphia"]');
  await stop.click();
  await show('1776-09-26');
  expect(await stop.getAttribute('aria-current')).toBe('date');
  expect(await history.locator('#history-bar').isVisible()).toBe(true);
  expect(await page.isVisible('#historical-places')).toBe(true);
  await actions();
  await history.evaluate((el) => {
    el.setAttribute('hidden', '');
  });
  await page.mouse.click(100, 100);
  await history.evaluate((el) => {
    el.removeAttribute('hidden');
    visit.view.page();
  });
  expect(await stop.isVisible()).toBe(true);
  expect(await stop.getAttribute('aria-current')).toBe('date');
  expect(await actions()).toEqual([]);
  await history.getByRole('button', { name: 'Places on the map' }).click();
  expect(await page.isVisible('#historical-places')).toBe(false);
  await history.getByRole('button', { name: 'Map a life' }).click();
  await history.locator('#life-title').fill('My journey');
  await page.evaluate(() => visit.view.page());
  expect(await history.locator('#life-title').inputValue()).toBe('My journey');
  await history.getByRole('button', { name: 'Cancel' }).click();
  await stop.click();
  expect(new URL(page.url()).searchParams.get('history')).toBe('on');
  await page.evaluate(() => visit.view.leave());
  expect(await page.isVisible('#historical-places')).toBe(false);
  expect(new URL(page.url()).searchParams.has('history')).toBe(false);
});
