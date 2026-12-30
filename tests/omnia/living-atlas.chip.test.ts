import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { earth } from '../../apps/omnia/atlas/paint.ts';
import type { createAtlas } from '../../apps/omnia/atlas/view.ts';
import { compassAt } from '../../contract/plane.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';

const size = { width: 1080, height: 720 };
const calendar = gregorian('2000-01-01').value;
const launch = `
  import { createAtlas } from '/apps/omnia/atlas/view.ts';
  import { gregorian } from '/contract/time/gregorian.ts';
  const cal = gregorian('2000-01-01').value;
  const actions = [];
  const atlas = createAtlas(cal,cal.read('2026-12-01').value.from,a=>actions.push(a),()=> 'ink');
  globalThis.earthVisit = {atlas,actions};
`;
declare const earthVisit: { atlas: ReturnType<typeof createAtlas>; actions: Action[] };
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
  const { page } = opened;
  await page.route('**/apps/omnia/start.ts*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: launch }),
  );
  await page.goto(address);
});
afterEach(async () => {
  await opened.page.close();
  expect(opened.faults).toEqual([]);
});
afterAll(() => browser?.close());

/** For this test every arrival is over raised ground. Supply only the reference globe. */
function notice(view: View): Shown {
  const { east, north, up } = compassAt(view.angles.ground ?? [0, 0]);
  const axis = (i: 0 | 1 | 2) => [east[i], north[i], up[i]] as const;
  const radius = 6_371_008 / view.width;
  return {
    picture: 1,
    view,
    settled: 'yes',
    chosen: { about: earth, state: 'there' },
    quality: { across: size.width, down: size.height, pictures: 60 },
    pace: STILL,
    names: [],
    around: [],
    done: [],
    referenceSurface: {
      thing: earth,
      radius,
      at: [0, 0, -radius],
      axes: [axis(0), axis(1), axis(2)],
      perspective: 0,
    },
  };
}
async function go(id: string) {
  const first = notice({
    release: 'cosmos',
    chosen: earth,
    pin: { follows: 'place' },
    angles: { stars: [0, 0], ground: [0, 0] },
    width: 75_000_000,
    date: { day: 0, nanoseconds: 0 },
    pace: STILL,
    layers: [],
    marks: [],
  });
  const action = await opened.page.evaluate(
    ({ first, id }) => {
      earthVisit.atlas.shown(first);
      earthVisit.atlas.visit(id);
      return earthVisit.actions.pop();
    },
    { first, id },
  );
  if (!action || !('open' in action)) throw Error('A visit did not use the public camera.');
  await opened.page.evaluate((shown) => earthVisit.atlas.shown(shown), notice(action.open));
}
test('a small event remains visible over relief and its overlay can be hidden without touching the world', async () => {
  await go('barringer-impact');
  const { page } = opened;
  await page.locator('#earth-ink:visible').waitFor({ timeout: 6000 });
  expect(await page.locator('#atlas-focus output').textContent()).toContain('BC');
  await page.locator('.atlas-enable input').uncheck();
  expect(await page.locator('#earth-ink').isHidden()).toBe(true);
  expect(await page.evaluate(() => earthVisit.actions)).toEqual([]);
});
test('a visitor interrupting a trip owns the clock again and a subday endpoint keeps its exact minute', async () => {
  await go('tohoku-tsunami');
  const { page } = opened;
  expect(await page.locator('.atlas-ends button').allTextContents()).toEqual(['05:46 UTC', '06:47 UTC']);
  await page.locator('.atlas-play button').first().click();
  const actions = await page.evaluate(() => {
    earthVisit.atlas.interrupt();
    earthVisit.atlas.interrupt();
    return earthVisit.actions.splice(0);
  });
  expect(actions).toHaveLength(2);
  expect(actions[0]).not.toEqual({ pace: STILL });
  expect(actions[1]).toEqual({ pace: STILL });
  await page.locator('.atlas-ends button').last().click();
  expect(await page.evaluate(() => earthVisit.actions.at(-1))).toEqual({
    date: calendar?.read('2011-03-11 06:47').value?.from,
  });
});

test('a delayed earlier frame cannot clear a source-linked stop, and moving time away clears it', async () => {
  const { page } = opened;
  const overview = notice({
    release: 'cosmos',
    chosen: earth,
    pin: { follows: 'place' },
    angles: { stars: [0, 0], ground: [0, 0] },
    width: 75_000_000,
    date: { day: 0, nanoseconds: 0 },
    pace: STILL,
    layers: [],
    marks: [],
  });
  const action = await page.evaluate((first) => {
    earthVisit.atlas.shown(first);
    history.replaceState(null, '', '?atlas=london&year=210');
    earthVisit.atlas.visit('london');
    earthVisit.atlas.shown(first);
    return earthVisit.actions.pop();
  }, overview);
  if (!action || !('open' in action)) throw Error('Expected a historical camera visit.');
  const stop = page.locator('.metro-moments');
  expect(await stop.inputValue()).toBe('210');
  await page.evaluate(
    (shown) => earthVisit.atlas.shown(shown),
    notice({ ...overview.view, date: action.open.date }),
  );
  expect(await page.locator('.metro-story').isVisible()).toBe(true);
  expect(await page.locator('.metro-story a').getAttribute('href')).toContain('historicengland.org.uk');
  await page.evaluate((shown) => earthVisit.atlas.shown(shown), overview);
  expect(await stop.inputValue()).toBe('');
  expect(await page.locator('.metro-story').isVisible()).toBe(false);
});
