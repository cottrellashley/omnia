import { resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { BROKEN, dateInWords, lengthInWords } from '../../apps/omnia/words.ts';
import { directionOf } from '../../contract/directions.ts';
import type { Happening } from '../../contract/happenings.ts';
import { linkOf, readLink } from '../../contract/link.ts';
import type { Pair } from '../../contract/places.ts';
import { THEMES } from '../../contract/theme.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { Notice } from '../../engine/act/notices.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { draggedBy } from '../oracles/hand.ts';
import { clicked } from '../oracles/moves.ts';
import { type TinyWorld, tinyWorld, WORLDS } from '../worlds/worlds.ts';

/*
 * The plain page in a browser. All of it is as a person gets it, but for the worker of the engine. The one here finds
 * every view with the oracles, and draws nothing.
 */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 800, height: 600 };
/** What the oracles take the window for. */
const SIZE = { across: WINDOW.width, down: WINDOW.height };
const PICTURE = { ...SIZE, quality: { ...SIZE, pictures: 60 }, beat: 0 };
/** Where the worker says that a mark stands in every picture of the first world, in pixels of the page. */
const MARK = [400 - 0.2 * WINDOW.height, 300 + 0.1 * WINDOW.height] as const;
/** How long a page may take on a busy machine, in milliseconds. */
const PATIENCE = 20_000;

const ON_ORACLES = "import '/tests/run/oracles/worker.ts';";
/** A worker that tells the page one thing, and nothing after it. */
const saying = (notice: Notice) => {
  return `onmessage = ({ data }) => data.port.postMessage(${JSON.stringify(notice)});`;
};

let browser: PinnedBrowser;
let address: string;
const open: OpenPage[] = [];
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
  const { page } = await browser.open('', WINDOW);
  address = new URL('apps/omnia/index.html', page.url()).href;
  await page.close();
});
afterEach(async () => {
  const pages = open.splice(0);
  await Promise.all(pages.map(({ page }) => page.close()));
  expect(pages.flatMap(({ faults }) => faults)).toEqual([]);
});
afterAll(() => browser?.close());

/** In each tiny world another thing to choose, what the panel says of it, and what it says of it at another date. */
const OTHERS = {
  one: {
    thing: 'block:one/town',
    now: 'It is there.',
    date: '-0800-01-01 06:00',
    once: 'It is not there yet.',
  },
  two: {
    thing: 'block:two/왼쪽',
    now: 'It has become another thing, block:two/하나.',
    date: '0988-01-01 06:00',
    once: 'It is there.',
  },
};

describe.for(WORLDS)('in tiny world %s', { timeout: PATIENCE }, (name) => {
  const world = tinyWorld(name);
  const { firstView } = world.release;
  const { thing, now, date, once } = OTHERS[name];

  test('the page opens at the first view, and says what is shown', async () => {
    const page = await openPage(name);
    await untilSaid(page, saidOf(name, firstView));
    await untilSaid(page, { state: 'It is there.', settled: 'It is settled.' });
    expect(await page.isVisible('#opening')).toBe(false);
    // Only Home and any required credits sit over the scene before a tool is chosen.
    expect(await page.isVisible('#home-open')).toBe(true);
    const controls = page.locator('button:visible, [role=slider]:visible, select:visible, summary:visible');
    expect(
      await controls.evaluateAll((all) => all.filter((el) => !el.closest('#owed')).map((el) => el.id)),
    ).toEqual(['home-open']);
    expect(await page.isVisible('#width')).toBe(false);
    await page.click('#home-open');
    expect(await page.isVisible('#home')).toBe(true);
    expect(await page.isVisible('#find-words')).toBe(false);
    expect(await page.isVisible('#home-width')).toBe(true);
    expect(await page.locator('#panel, dialog').count()).toBe(0);
    await fold(page);
    expect(await page.isVisible('#home-open')).toBe(true);
  });

  test('the wheel zooms, and a drag takes the picture with the hand', async () => {
    const page = await openPage(name);
    await untilSaid(page, saidOf(name, firstView));
    await page.mouse.move(500, 300);
    await page.mouse.wheel(0, -240);
    const zoomed = await untilLinked(page, isAsWide(firstView.width * Math.exp(-0.000477 * 240)));
    await untilSaid(page, saidOf(name, zoomed));
    await page.mouse.down();
    await page.mouse.move(560, 270);
    await page.mouse.up();
    const turned = await untilLinked(page, (view) => linkOf(view) !== linkOf(zoomed));
    // It glides there by some turns, which come to nearly the same as a single one. How many, the machine decides.
    const wanted = draggedBy(world, zoomed, [0.1, 0.05], PICTURE);
    for (const at of [0, 1] as const) {
      const [from = 0, to = 0, is = 0] = [zoomed, wanted, turned].map(({ angles }) => {
        return (angles.ground ?? angles.stars)[at];
      });
      expect(Math.abs(is - to), `from ${from} to ${to}`).toBeLessThan(0.1 * Math.abs(to - from));
    }
  });

  test('the fields choose a thing, go to a date and set a pace', async () => {
    const page = await openPage(name);
    await untilSaid(page, saidOf(name, firstView));
    await enter(page, 'thing', thing);
    await untilSaid(page, { ...saidOf(name, clicked(world, firstView, thing)), state: now });
    await enter(page, 'when', date);
    await untilSaid(page, { chosen: thing, state: once, date: `${date}:00`, end: '' });
    await runAt(page, '1 day on each second');
    await untilSaid(page, {
      pace: '1 day on each second.',
      settled: 'It is not settled, because time runs.',
    });
    await until(() => said(page, 'date')).not.toBe(`${date}:00`);
    await runAt(page, 'It stands still');
    await untilSaid(page, { pace: 'It stands still.', settled: 'It is settled.' });
  });

  test('the link that the page writes opens the same view again', async () => {
    const page = await openPage(name, linkOf({ ...firstView, chosen: thing }));
    await untilSaid(page, { ...saidOf(name, firstView), chosen: thing });
    await page.keyboard.press('-');
    await page.keyboard.press('ArrowLeft');
    const view = await untilLinked(page, isAsWide(firstView.width * Math.SQRT2));
    const again = await openPage(name, new URL(page.url()).hash.slice(1));
    await untilSaid(again, saidOf(name, view));
    // Once a view has stood for a moment, its link is written, and then the panel is read aloud.
    await until(() => said(again, 'said')).not.toBe('');
    expect(again.url()).toBe(page.url());
  });
});

const FIRST = tinyWorld('one').release.firstView;
const OFF_THE_RULER =
  'This width lies off the ruler, which runs from 1.6e-35 to 8.8e+26 metres. Give one on it.';
const OUTSIDE =
  'This date lies outside the release, which runs from -13800000000-07-02 00:00:00 to 2027-01-01 00:00:00. Give one within it.';

describe('a link', { timeout: PATIENCE }, () => {
  test.for([
    ['a width off the ruler', { width: 1e27 }, OFF_THE_RULER],
    ['a click that was made nowhere', { away: { since: 1e27, by: [0, 0, 0], turned: 0 } }, OFF_THE_RULER],
    ['a date after the present', { date: { day: 9863, nanoseconds: 0 } }, OUTSIDE],
    ['a date before the start', { date: { day: -6e12, nanoseconds: 0 } }, OUTSIDE],
    [
      'a thing that is not in the release',
      { chosen: 'block:one/nowhere' },
      'This release holds no "block:one/nowhere". Correct the id, or choose another thing.',
    ],
    [
      'a place where there is no ground',
      { chosen: 'block:one/galaxy', pin: { follows: 'place' } },
      '"block:one/galaxy" has no ground, so the pin can follow no place on it. Let it follow the body.',
    ],
    [
      'a plate that no map has',
      { pin: { follows: 'place', rides: 'west' } },
      'No map of "block:one/home" has a plate "west". Correct the name, or let the place ride none.',
    ],
  ] as [what: string, wrong: Partial<View>, words: string][])(
    'with %s opens the first view, and the page says what is wrong with it',
    async ([, wrong, words]) => {
      const page = await openPage('one', linkOf({ ...FIRST, ...wrong }));
      await untilWarned(page, 'The link could not be opened, so this is the first view.', words);
      await untilSaid(page, saidOf('one', FIRST));
    },
  );

  test('that cannot be read opens the first view, and the page says what is wrong with it', async () => {
    const page = await openPage('one', linkOf(FIRST).replace(/width=[^&]*/, 'width=wide'));
    const words = '"width" is "wide". Give metres, more than 0.';
    await untilWarned(page, 'The link could not be opened, so this is the first view.', words);
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('of another release opens, and names the release at hand from then on', async () => {
    const page = await openPage('one', linkOf({ ...FIRST, release: 'last year', width: 2e7 }));
    await untilSaid(page, saidOf('one', { ...FIRST, width: 2e7 }));
    await untilLinked(page, ({ release }) => release === 'one');
    await untilWarned(page);
  });

  test('that somebody puts into the address of an open page opens there as well', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    const go = (view: View) => {
      return page.evaluate((link) => {
        location.hash = link;
      }, linkOf(view));
    };
    await go({ ...FIRST, width: 2e7 });
    await untilSaid(page, saidOf('one', { ...FIRST, width: 2e7 }));
    await go({ ...FIRST, width: 1e27 });
    await untilWarned(page, 'The link could not be opened, so nothing has changed.', OFF_THE_RULER);
    await untilSaid(page, saidOf('one', { ...FIRST, width: 2e7 }));
    await go({ ...FIRST, width: 1e7 });
    await untilSaid(page, saidOf('one', { ...FIRST, width: 1e7 }));
    await untilWarned(page);
  });

  test('of a world that is not here opens the first one, and the page says all that is wrong', async () => {
    const page = await openPage('three', linkOf({ ...FIRST, width: 1e27 }));
    await untilWarned(
      page,
      'There is no world "three" here, so this is the world "one".',
      'The link could not be opened, so this is the first view.',
      OFF_THE_RULER,
    );
    await untilSaid(page, saidOf('one', FIRST));
  });
});

describe('round the picture', { timeout: PATIENCE }, () => {
  test('Home previews a row of destinations and travels only on Enter or a click', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await untilLinked(page, isAsWide(FIRST.width));
    const view = new URL(page.url()).hash;
    await page.click('#home-open');
    const steps = await page.locator('#steps-around button').allTextContents();
    const stops = page.locator('#home #space-stops button');
    expect(steps).toHaveLength(4);
    await until(() => stops.count()).toBe(steps.length);
    const horizontal = await stops.evaluateAll((all) => {
      const boxes = all.map((button) => button.getBoundingClientRect());
      return boxes.every(({ left, top, bottom, width }, at) => {
        const previous = boxes[at - 1];
        return (
          width > 0 && (!previous || (left > previous.left && top < previous.bottom && bottom > previous.top))
        );
      });
    });
    expect(horizontal).toBe(true);
    const current = () =>
      stops.evaluateAll((all) => all.map((button) => button.matches('[aria-pressed=true]')));
    expect(await current()).toEqual([false, false, false, true]);
    await stops.first().hover();
    await untilSaid(page, { 'stop-name': steps[0] ?? '', ...saidOf('one', FIRST) });
    await stops.nth(1).focus();
    await page.keyboard.press('ArrowLeft');
    expect(await stops.first().evaluate((button) => button === document.activeElement)).toBe(true);
    expect(await current()).toEqual([false, false, false, true]);
    await untilSaid(page, { ...saidOf('one', FIRST), settled: 'It is settled.' });
    expect(new URL(page.url()).hash).toBe(view);

    await page.keyboard.press('Enter');
    await untilSaid(page, { title: steps[0] ?? '', settled: 'It is settled.', chosen: FIRST.chosen });
    await until(current).toEqual([true, false, false, false]);
    await stops.last().click();
    await untilSaid(page, { title: steps.at(-1) ?? '', settled: 'It is settled.' });
    await until(current).toEqual([false, false, false, true]);
  });

  test('the portrait in Home draws a hovered destination and returns to the current one without travelling', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await untilLinked(page, isAsWide(FIRST.width));
    const view = new URL(page.url()).hash;
    await page.click('#home-open');
    const portrait = page.locator('#pages canvas#portrait');
    const current = await page.locator('#space-stops [aria-pressed=true]').textContent();
    const first = page.locator('#space-stops button').first();
    const subject = () => portrait.getAttribute('data-subject');
    const picture = () =>
      portrait.evaluate((canvas: HTMLCanvasElement) => {
        // Sample a copy so the live preview remains a drawing surface.
        const copy = document.createElement('canvas');
        copy.width = copy.height = 48;
        const context = copy.getContext('2d', { willReadFrequently: true });
        if (!context || !canvas.width || !canvas.height) return '';
        context.drawImage(canvas, 0, 0, copy.width, copy.height);
        const { data } = context.getImageData(0, 0, copy.width, copy.height);
        return new Set(new Uint32Array(data.buffer)).size > 8 ? copy.toDataURL() : '';
      });
    await until(() => portrait.isVisible()).toBe(true);
    await until(subject).toBe(current);
    await until(picture).not.toBe('');
    const original = await picture();

    await first.hover();
    await until(subject).toBe(await first.textContent());
    await until(async () => {
      const preview = await picture();
      return preview !== '' && preview !== original;
    }).toBe(true);
    await untilSaid(page, saidOf('one', FIRST));
    expect(new URL(page.url()).hash).toBe(view);

    await page.hover('#tab-home');
    await until(subject).toBe(current);
    await until(async () => (await picture()) === original).toBe(true);
    await untilSaid(page, { ...saidOf('one', FIRST), settled: 'It is settled.' });
    expect(new URL(page.url()).hash).toBe(view);
  });

  test('Home previews places and moments together and visits the chosen date', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await untilLinked(page, isAsWide(FIRST.width));
    const view = new URL(page.url()).hash;
    await page.click('#home-open');
    expect(await page.isVisible('#space-stops')).toBe(true);
    await page.locator('#time-stops').waitFor();
    expect(await overlapping(page, ['#space-stops', '#time-stops'])).toEqual([]);
    const names = () => page.locator('#moments button').allTextContents();
    await until(names).toContain('The collision');
    const moments = await names();
    const stops = page.locator('#home #time-stops button');
    await until(() => stops.count()).toBe(moments.length);
    const collision = stops.nth(moments.indexOf('The collision'));
    await collision.hover();
    await untilSaid(page, { 'stop-name': 'The collision', ...saidOf('one', FIRST) });
    await collision.focus();
    const first = page.locator('#space-stops button').first();
    await first.hover();
    expect(await page.isVisible('#time-stops')).toBe(true);
    expect(await page.getAttribute('#destination', 'hidden')).toBeNull();
    expect(await said(page, 'stop-name')).not.toBe('The collision');
    await untilSaid(page, saidOf('one', FIRST));
    expect(new URL(page.url()).hash).toBe(view);

    await collision.click();
    await untilSaid(page, { happens: 'The collision', pace: 'It stands still.' });
    const changed = await untilLinked(page, ({ date }) => compareDates(date, FIRST.date) < 0);
    expect(changed.width).toBe(FIRST.width);
    expect(changed.chosen).toBe(FIRST.chosen);
  });

  test('Views uses the actual switches and style. Tile size is a separate, local choice', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await page.click('#home-open');
    expect(await page.getAttribute('#pages', 'data-text')).toBe('compact');
    const size = () =>
      page.locator('#home-title').evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
    const compact = await size();
    await page.click('#open-views');
    expect(await page.isVisible('#view-layers')).toBe(false);
    expect(await page.locator('#style-choices button').count()).toBe(THEMES.length);
    await page.click('[data-swatch="sunbeam"]');
    expect(await themeOf(page)).toBe('sunbeam');
    await page.click('#views #show-zoom');
    await until(() => page.isVisible('#world-zoom')).toBe(true);
    await unfold(page);
    expect(await page.getAttribute('#view-options #show-zoom', 'aria-pressed')).toBe('true');
    await page.click('#show-zoom');
    await page.click('[data-size="large"]');
    await page.click('#view-menu');
    expect(await page.getAttribute('#views #show-zoom', 'aria-pressed')).toBe('false');
    await page.click('#tab-home');
    expect(await size()).toBeGreaterThan(compact);
    await page.reload();
    await untilSaid(page, saidOf('one', FIRST));
    expect(await page.getAttribute('#pages', 'data-text')).toBe('large');
    await page.click('#home-open');
    await page.click('#open-views');
    expect(await page.getAttribute('[data-swatch="sunbeam"]', 'aria-pressed')).toBe('true');
  });

  test('Library and Search resume the same simulation without changing the picture', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await untilLinked(page, isAsWide(FIRST.width));
    const view = new URL(page.url()).hash;
    await page.click('#home-open');
    await page.click('#open-library');
    await page.fill('#library-words', 'mirror');
    expect(await page.isVisible('[data-activity="daylight"]')).toBe(false);
    await page.click('[data-activity="echo"]');
    await selectTask(page, 'library');
    expect(await page.textContent('[data-activity="echo"] small')).toBe('Continue');
    expect(await page.inputValue('#library-words')).toBe('mirror');
    await page.click('#new-tab');
    await page.fill('#find-words', 'simulation mirror');
    await page.click('#read-results [data-entry="echo"]');
    expect(await page.locator('#tab-echo').count()).toBe(1);
    expect(await page.isVisible('#echo')).toBe(true);
    expect(new URL(page.url()).hash).toBe(view);
  });

  test('Back follows the route to Home and Pages keeps the work available', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await fromHome(page, 'open-library');
    await page.click('[data-activity="echo"]');
    await page.click('#echo-send');
    await until(() => said(page, 'echo-seconds')).not.toBe('0 s');
    await page.click('#tasks');
    expect(await page.getAttribute('#echo-send', 'data-playing')).toBeNull();
    const elapsed = await said(page, 'echo-seconds');
    await page.keyboard.press('Escape');
    await page.click('#open-views');
    for (const panel of ['echo', 'library', 'home']) {
      await page.click('#return-page');
      expect(await page.isVisible(`#${panel}`)).toBe(true);
    }
    expect(await page.isVisible('#return-page')).toBe(false);
    expect(await said(page, 'task-count')).toBe('3');
    await selectTask(page, 'echo');
    expect(await said(page, 'echo-seconds')).toBe(elapsed);
    expect(await page.getAttribute('#echo-send', 'data-playing')).toBeNull();
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('the tile menu follows both scales when they are removed from the world', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await untilLinked(page, isAsWide(FIRST.width));
    const view = new URL(page.url()).hash;
    await unfold(page);
    expect(await page.locator('#home [aria-controls^="world-"]').count()).toBe(0);
    const check = async (kind: 'time' | 'zoom', on: boolean) => {
      await until(() => page.isVisible(`#world-${kind}`)).toBe(on);
      const menu = page.locator(`#on-world [data-world-scale="${kind}"]`);
      expect(await menu.getAttribute('id')).toBe(`show-${kind}`);
      expect(await menu.getAttribute('aria-pressed')).toBe(String(on));
      const tool = page.locator(`#tile-body [data-world-scale="${kind}"]`);
      expect(await tool.getAttribute('aria-pressed')).toBe(String(on));
      expect(new URL(page.url()).hash).toBe(view);
    };
    await check('time', false);
    await check('zoom', false);
    await page.click('#show-time');
    await check('time', true);
    await check('zoom', false);
    if (!(await page.isVisible('#show-zoom'))) await unfold(page);
    await page.click('#show-zoom');
    await check('zoom', true);
    await page.click('#world-time-remove');
    await check('time', false);
    await check('zoom', true);
    await page.click('#world-zoom-remove');
    await check('zoom', false);
    if (!(await page.isVisible('#show-time'))) await unfold(page);
    await page.click('#on-world [data-world-scale="time"]');
    await check('time', true);
  });

  test('the echo lesson waits for an answer and a mirror position, then pauses away from its tab', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await untilLinked(page, isAsWide(FIRST.width));
    const view = new URL(page.url()).hash;
    await fromHome(page, 'open-library');
    await page.click('#library [data-activity="echo"]');
    expect(await page.getAttribute('#tab-echo', 'aria-selected')).toBe('true');
    expect(await page.isVisible('#echo')).toBe(true);
    expect(new URL(page.url()).hash).toBe(view);
    // In this world one span is 22,000 km. Both legs of the trip take d / c.
    const returnTime = (fraction: number) => {
      const seconds = (2 * fraction * FIRST.width) / 299_792_458;
      return `${Number((seconds * 1000).toPrecision(3))} ms`;
    };
    expect(await page.isVisible('#echo-elapsed')).toBe(true);
    expect(await said(page, 'echo-seconds')).toBe('0 s');
    expect(await page.isVisible('#echo-round-trip')).toBe(false);
    const answers = page.locator('#echo-answers button');
    expect(await answers.count()).toBe(3);
    expect(await page.isVisible('#echo-next')).toBe(false);
    await answers.first().click();
    expect(await page.isVisible('#echo-next')).toBe(false);
    await answers.nth(1).click();
    await page.click('#echo-next');
    expect(await page.inputValue('#echo-mirror')).toBe('50');
    expect(await page.isVisible('#echo-round-trip')).toBe(true);
    expect(await said(page, 'echo-time')).toBe(returnTime(0.5));
    expect(await page.isVisible('#echo-next')).toBe(false);
    await page.press('#echo-mirror', 'Home');
    expect(await page.inputValue('#echo-mirror')).toBe('5');
    expect(await said(page, 'echo-time')).toBe(returnTime(0.05));
    for (let step = 0; step < 20; step++) await page.keyboard.press('ArrowRight');
    expect(await page.inputValue('#echo-mirror')).toBe('25');
    expect(await said(page, 'echo-time')).toBe(returnTime(0.25));
    await page.click('#echo-next');
    expect(new URL(page.url()).hash).toBe(view);
    await page.click('#echo-send');
    const playing = page.locator('#echo-send[data-playing]');
    await until(() => playing.count()).toBe(1);
    await until(() => said(page, 'echo-seconds')).not.toBe('0 s');
    await page.click('#tab-home');
    const paused = await said(page, 'echo-seconds');
    expect(await page.isVisible('#echo')).toBe(false);
    expect(await page.getAttribute('#echo-send', 'data-playing')).toBeNull();
    expect(new URL(page.url()).hash).toBe(view);
    await selectTask(page, 'echo');
    expect(await page.inputValue('#echo-mirror')).toBe('25');
    expect(await page.getAttribute('#echo-send', 'data-playing')).toBeNull();
    expect(await said(page, 'echo-seconds')).toBe(paused);
    await page.click('#echo-send');
    await until(() => playing.count()).toBe(0);
    await untilSaid(page, { 'echo-seconds': returnTime(0.25), 'echo-time': returnTime(0.25) });
    await page.press('#echo-mirror', 'End');
    await untilSaid(page, { 'echo-seconds': '0 s', 'echo-time': returnTime(1) });
    expect(new URL(page.url()).hash).toBe(view);
  });

  test('a lesson can be interrupted, explored freely and completed without moving the world', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await untilLinked(page, isAsWide(FIRST.width));
    const view = new URL(page.url()).hash;
    await fromHome(page, 'open-library');
    await page.click('#library [data-activity="daylight"]');
    expect(new URL(page.url()).searchParams.get('page')).toBe('daylight');
    await page.click('#light-choices button:first-child');
    await untilSaid(page, { 'light-total': '0h of daylight' });
    expect(await page.isVisible('#light-next')).toBe(false);
    await page.click('#light-choices button:last-child');
    await untilSaid(page, { 'light-total': '24h of daylight' });
    await page.click('#light-next');
    await page.press('#light-latitude', 'Home');
    expect(await page.isVisible('#light-next')).toBe(false);
    await page.press('#light-latitude', 'End');
    await page.press('#light-latitude', 'ArrowLeft');
    await page.click('#light-play');
    await until(() => page.inputValue('#light-clock')).not.toBe('0');
    await page.click('#tab-home');
    expect(await page.getAttribute('#light-play', 'aria-label')).toBe('Play a day');
    expect(new URL(page.url()).searchParams.has('page')).toBe(false);
    await selectTask(page, 'daylight');
    expect(await page.inputValue('#light-latitude')).toBe('89');
    await page.click('#light-mode');
    await page.press('#light-month', 'End');
    await untilSaid(page, { 'light-total': '0h of daylight' });
    await page.press('#light-clock', 'Home');
    await page.press('#light-clock', 'ArrowRight');
    await untilSaid(page, { 'light-time': '00:01 solar time' });
    await page.click('#light-mode');
    await untilSaid(page, { 'light-total': '24h of daylight', 'light-title': 'Find the Arctic Circle' });
    await page.click('#light-next');
    await page.click('#light-choices button:nth-child(2)');
    expect(await page.isVisible('#light-next')).toBe(false);
    await page.click('#light-choices button:last-child');
    await page.click('#light-next');
    await untilSaid(page, { 'light-total': '24h of daylight', 'light-title': 'Two summers, one tilt' });
    expect(await page.inputValue('#light-latitude')).toBe('-70');
    expect(await page.inputValue('#light-month')).toBe('11');
    await page.click('#light-read');
    await untilSaid(page, { 'page-title': 'The Earth' });
    await selectTask(page, 'daylight');
    expect(new URL(page.url()).hash).toBe(view);
    await page.reload();
    await until(() => page.isVisible('#daylight')).toBe(true);
    await untilSaid(page, { 'light-title': 'Catch the midnight Sun', ...saidOf('one', FIRST) });
    await page.click('#tasks');
    await page.click('[data-close="daylight"]');
    expect(new URL(page.url()).searchParams.has('page')).toBe(false);
  });

  test('Home previews a mark and its label, then keeps a selection after the pointer moves on', async () => {
    const page = await openPage('one');
    await untilSaid(page, { ...saidOf('one', FIRST), 'rest-title': 'Home' });
    await page.mouse.move(...MARK);
    await untilSaid(page, { 'rest-title': 'A mark' });
    await page.mouse.move(760, 180);
    await untilSaid(page, { 'rest-title': 'Home' });

    // Dock Home so the mark and its label both have room beside it.
    await unfold(page);
    await page.click('[data-layout="left"]');
    const label = page.locator('#names span').filter({ hasText: 'A mark' });
    // The dock shifts the old labels before the worker paints the narrower view.
    // In that view the mark sits between the dock edge and the picture's centre.
    await until(async () => {
      const box = await label.boundingBox();
      return box && box.x > WINDOW.width / 2 && box.x < (3 * WINDOW.width) / 4;
    }).toBe(true);
    const { x, y, width, height } = (await label.boundingBox()) as Box;
    await page.mouse.move(x + width / 2, y + height / 2);
    await untilSaid(page, { 'attention-label': 'Pointing at', 'home-title': 'A mark' });
    expect(await page.isVisible('#card')).toBe(false);
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.mouse.move(780, 500);
    await untilSaid(page, { 'attention-label': 'Selected', 'home-title': 'A mark', chosen: FIRST.chosen });
    await page.click('#let-go');
    await untilSaid(page, { 'attention-label': 'In view', 'home-title': 'Home', ...saidOf('one', FIRST) });
  });

  test('the time and zoom scales work independently on the world and remember which one remains', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    const scales = async (time: boolean, zoom: boolean) => {
      for (const [kind, on] of [
        ['time', time],
        ['zoom', zoom],
      ] as const) {
        await until(() => page.isVisible(`#world-${kind}`)).toBe(on);
        const buttons = page.locator(`[data-world-scale="${kind}"]`);
        const values = await buttons.evaluateAll((all) => all.map((el) => el.getAttribute('aria-pressed')));
        expect(values).toEqual([String(on), String(on)]);
      }
    };
    await scales(false, false);
    await unfold(page);
    await page.click('#view-options [data-world-scale="time"]');
    await scales(true, false);
    await fromHome(page, 'home-scale');
    await page.click('#scale-page [data-world-scale="zoom"]');
    await scales(true, true);
    expect(await overlapping(page, ['#world-time', '#world-zoom', '#pages'])).toEqual([]);
    await fold(page);
    await scales(true, true);

    await page.press('#world-time-slider', 'ArrowLeft');
    const earlier = await untilLinked(page, ({ date }) => compareDates(date, FIRST.date) < 0);
    expect(earlier.width).toBe(FIRST.width);
    await untilSaid(page, { 'world-time-value': (await said(page, 'moment')) as string });
    await page.press('#world-zoom-slider', 'ArrowUp');
    const wider = await untilLinked(page, isAsWide(FIRST.width * Math.SQRT2));
    expect(wider.date).toEqual(earlier.date);
    expect(await page.getAttribute('#world-zoom-slider', 'aria-valuetext')).toBe(lengthInWords(wider.width));

    await page.click('#world-time-remove');
    await scales(false, true);
    await page.reload();
    await untilSaid(page, saidOf('one', wider));
    await scales(false, true);
    await page.click('#world-zoom-remove');
    await scales(false, false);
    await untilSaid(page, saidOf('one', wider));
  });

  test('a click on a thing picks it, and its card flies there', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    const labels = () => page.locator('#names span').allTextContents();
    await until(labels).toContain('A mark');
    const others = (await labels()).filter((name) => name !== 'A mark');
    expect(await page.isVisible('#ring')).toBe(false);
    await page.mouse.click(...MARK);
    await until(() => page.isVisible('#card')).toBe(true);
    await untilSaid(page, { 'card-name': 'A mark' });
    // Its card says what it is called, so its name does not stand there twice.
    expect(await labels()).toEqual(others);
    const { x = 0, y = 0, width = 0, height = 0 } = (await page.locator('#ring').boundingBox()) ?? {};
    expect([x + width / 2, y + height / 2]).toEqual([expect.closeTo(MARK[0], 0), expect.closeTo(MARK[1], 0)]);
    // A pick moves nothing.
    await untilSaid(page, saidOf('one', FIRST));
    await page.click('#fly');
    await untilSaid(page, { chosen: 'block:one/moon', settled: 'It is settled.' });
    expect(await page.isVisible('#card')).toBe(false);
  });

  test('the card stands still while time runs, and goes back to its thing once that rests', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await page.mouse.click(...MARK);
    await until(() => page.isVisible('#card')).toBe(true);
    const boxOf = async (id: string) => {
      const { x = 0, y = 0, width = 0 } = (await page.locator(id).boundingBox()) ?? {};
      return { x, y, width };
    };
    const [card, ring] = [await boxOf('#card'), await boxOf('#ring')];
    await runAt(page, '1 day back each second');
    await until(async () => Math.abs((await boxOf('#ring')).x - ring.x)).toBeGreaterThan(5);
    expect(await boxOf('#card')).toEqual(card);
    await runAt(page, 'It stands still');
    await untilSaid(page, { settled: 'It is settled.' });
    const besideBy = async () => {
      const [card, ring] = [await boxOf('#card'), await boxOf('#ring')];
      return card.x > ring.x ? card.x - ring.x - ring.width : ring.x - card.x - card.width;
    };
    await until(besideBy).toBeCloseTo(14, 0);
  });

  test('a click on nothing, the cross and Escape let go of what is picked', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    for (const letGo of [
      () => page.mouse.click(200, 480),
      () => page.click('#let-go'),
      () => page.keyboard.press('Escape'),
    ]) {
      await page.mouse.click(...MARK);
      await until(() => page.isVisible('#card')).toBe(true);
      await letGo();
      await until(() => page.isVisible('#card')).toBe(false);
    }
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('two clicks fly to a thing at once', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await page.mouse.dblclick(...MARK);
    await untilSaid(page, { chosen: 'block:one/moon', settled: 'It is settled.' });
  });

  describe('over a town', () => {
    const world = tinyWorld('one');
    const place = [0.35, -0.2] as const;
    const at = [400 + place[0] * WINDOW.height, 300 - place[1] * WINDOW.height] as const;
    const town: Pair = [12.4913, 41.8931];
    const over: View = {
      ...FIRST,
      chosen: 'block:one/town',
      pin: { follows: 'body' },
      angles: { stars: town, ground: town },
      width: 400,
    };

    /**
     * How far a view has gone over the ground, as a share of the way to the place. This worker reads no town, so it does not
     * know which way is up.
     */
    function goneTo(view: View): number {
      const dragged = draggedBy(world, over, [-place[0], -place[1]], PICTURE);
      const [start, wanted] = [over, dragged].map((view) => clicked(world, view, 'block:one/home'));
      return apartOnBall(start, view) / apartOnBall(start, wanted);
    }

    /** So many times as wide does the picture get by the wheel in these tests. */
    const times = Math.exp(-0.000477 * 1000);

    test('a click on a wall flies there, the wheel goes on into it, and two clicks come closer', async () => {
      const page = await openPage('one', linkOf(over));
      await untilSaid(page, saidOf('one', over));
      await page.mouse.click(...at);
      const there = await untilLinked(page, isAsWide(28));
      expect(there.chosen).toBe('block:one/home');
      expect(goneTo(there)).toBeCloseTo(1, 3);
      // What was clicked is in the middle now, and the pointer still stands beside that.
      await page.mouse.wheel(0, -1000);
      const inside = await untilLinked(page, isAsWide(28 * times));
      expect(apartOnBall(there, inside)).toBeLessThan(1e-9);
      await page.mouse.dblclick(...at);
      await untilLinked(page, isAsWide(0.36 * 28 * times));
    });

    test('the wheel goes where the pointer is', async () => {
      const page = await openPage('one', linkOf(over));
      await untilSaid(page, saidOf('one', over));
      await page.mouse.move(...at);
      await page.mouse.wheel(0, -1000);
      const closer = await untilLinked(page, isAsWide(over.width * times));
      expect(closer.chosen).toBe('block:one/home');
      // What lies at the spot stays there. So the middle comes nearer to it by as much as the picture gets narrower.
      expect(goneTo(closer)).toBeCloseTo(1 - times, 3);
    });
  });

  test('wheel gestures on instruments never zoom the world underneath them', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    const scroll = async (selector: string) => {
      await page.hover(selector);
      await page.mouse.wheel(0, 240);
    };
    await fromHome(page, 'home-time');
    await scroll('#pause');
    await scroll('#ages');
    await fromHome(page, 'home-scale');
    await scroll('#ruler');
    await fold(page);
    await scroll('#home-open');
    await untilLinked(page, isAsWide(FIRST.width * Math.exp(0.000477 * 240)));
  });

  test('the wheel scrolls search results without zooming through Home', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await page.keyboard.press('/');
    const list = page.locator('#find');
    await until(() => list.evaluate((all) => all.scrollHeight > all.clientHeight)).toBe(true);
    await page.hover('#index');
    await page.mouse.wheel(0, 240);
    await until(() => list.evaluate(({ scrollTop }) => scrollTop)).toBeGreaterThan(0);
    // The field above the list and the Home tab also keep the wheel.
    await page.hover('#find-words');
    await page.mouse.wheel(0, 240);
    await page.keyboard.press('Escape');
    await page.hover('#home-time');
    await page.mouse.wheel(0, 240);
    await page.keyboard.press('Escape');
    await page.locator('#home').waitFor({ state: 'hidden' });
    await page.mouse.move(400, 300);
    await page.mouse.wheel(0, 240);
    await untilLinked(page, isAsWide(FIRST.width * Math.exp(0.000477 * 240)));
  });

  test('the steps at its head lead out to all that lies round it', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await fromHome(page, 'home-scale');
    const steps = page.locator('#steps-around button');
    const names = await steps.allTextContents();
    // The world calls two of them "The galaxy" and "The system".
    expect(names).toEqual(['Our part of the universe', 'galaxy', 'system', 'Home']);
    await untilSaid(page, { title: names.at(-1) ?? '' });
    await steps.first().click();
    await untilSaid(page, { title: names[0] ?? '', settled: 'It is settled.', chosen: FIRST.chosen });
    await until(() => steps.first().getAttribute('aria-pressed')).toBe('true');
    // The way back in is still there.
    await steps.last().click();
    await untilSaid(page, { title: names.at(-1) ?? '', settled: 'It is settled.' });
  });

  test('whoever types a name flies to that place, and to the date of a moment as well', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    const names = page.locator('#found strong');
    expect(await page.isVisible('#find')).toBe(false);
    await fromHome(page, 'new-tab');
    // Nothing is typed yet, so it names what there is to see.
    await until(() => names.count()).toBeGreaterThan(8);
    await page.keyboard.type('moon');
    await until(() => names.allTextContents()).toEqual(['The moon']);
    await page.keyboard.press('Enter');
    await untilSaid(page, { chosen: 'block:one/moon', settled: 'It is settled.' });
    expect(await page.isVisible('#find')).toBe(false);
    expect(await page.isVisible('#home')).toBe(true);
    const { date } = saidOf('one', FIRST);
    expect(await said(page, 'date')).toBe(date);
    // The keys belong to the picture again.
    await page.keyboard.press('/');
    await page.keyboard.type('coll');
    await until(() => page.locator('#found > div').allTextContents()).toEqual([
      expect.stringMatching(/^The collision.*4\.51 billion years ago$/),
    ]);
    await page.click('#found > div');
    await untilSaid(page, { chosen: 'block:one/home', settled: 'It is settled.' });
    expect(await said(page, 'date')).not.toBe(date);
    expect(await page.isVisible('#find')).toBe(false);
    expect(await page.isVisible('#home')).toBe(true);
  });

  test('the arrows go along the names, and Escape puts the search away and changes nothing', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await page.keyboard.press('Control+k');
    await until(() => page.evaluate(() => document.activeElement?.id)).toBe('find-words');
    const marked = page.locator('#found [aria-selected="true"] strong');
    await page.keyboard.type('the');
    await until(() => marked.count()).toBe(1);
    const names = await page.locator('#found strong').allTextContents();
    expect(names.length).toBeGreaterThan(3);
    expect(await marked.allTextContents()).toEqual(names.slice(0, 1));
    await page.keyboard.press('ArrowDown');
    await until(() => marked.allTextContents()).toEqual(names.slice(1, 2));
    // Before the first comes the last.
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await until(() => marked.allTextContents()).toEqual(names.slice(-1));
    await page.keyboard.type(' nobody');
    await until(() => page.isVisible('#none-found')).toBe(true);
    expect(await marked.count()).toBe(0);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await until(() => page.isVisible('#find')).toBe(false);
    expect(await page.isVisible('#home')).toBe(true);
    await page.keyboard.press('Escape');
    await until(() => page.isVisible('#home')).toBe(false);
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('Up from an empty search marks the last suggestion and Down wraps to the first', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await page.keyboard.press('/');
    const names = page.locator('#found [role=option]');
    const field = page.locator('#find-words');
    await until(() => names.count()).toBeGreaterThan(2);
    expect(await field.getAttribute('aria-activedescendant')).toBeNull();
    await field.press('ArrowUp');
    expect(await field.getAttribute('aria-activedescendant')).toBe(await names.last().getAttribute('id'));
    await field.press('ArrowDown');
    expect(await field.getAttribute('aria-activedescendant')).toBe(await names.first().getAttribute('id'));
  });

  test('Enter before the next answer cannot fly to the previous search result', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await page.keyboard.press('/');
    const field = page.locator('#find-words');
    await field.fill('moon');
    await until(() => page.locator('#found [aria-selected=true] strong').textContent()).toBe('The moon');
    // In one task, so the worker cannot deliver a new answer between the two events.
    const active = await field.evaluate((input) => {
      (input as HTMLInputElement).value = 'nobody';
      input.dispatchEvent(new InputEvent('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      return input.getAttribute('aria-activedescendant');
    });
    expect(active).toBeNull();
    await until(() => page.isVisible('#none-found')).toBe(true);
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('while composing a name the input method keeps the arrows and Enter', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await page.keyboard.press('/');
    const field = page.locator('#find-words');
    await field.fill('the');
    await until(() => field.getAttribute('aria-activedescendant')).toBe('found-0');
    for (const key of ['ArrowDown', 'ArrowUp', 'Enter']) {
      await field.dispatchEvent('keydown', { key, isComposing: true });
      expect(await field.getAttribute('aria-activedescendant')).toBe('found-0');
    }
    expect(await field.isVisible()).toBe(true);
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('a click on the ruler flies to a width, and a drag takes the picture along', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await fromHome(page, 'home-scale');
    const { x = 0, y = 0, height = 0 } = (await page.locator('#ruler').boundingBox()) ?? {};
    await page.mouse.click(x + 60, y + 0.25 * height);
    const { smallest, largest } = tinyWorld('one').release.ruler;
    const wanted = largest * (smallest / largest) ** 0.25;
    const flown = await untilLinked(page, ({ width }) => Math.abs(Math.log2(width / wanted)) < 0.6);
    await page.mouse.move(x + 60, y + 0.25 * height);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 0.25 * height + 20);
    await page.mouse.up();
    // One pixel of the ruler is as many doublings everywhere.
    const doublings = (20 / height) * Math.log2(largest / smallest);
    await untilLinked(page, ({ width }) => Math.abs(Math.log2(flown.width / width) - doublings) < 0.1);
  });

  test('Home describes the current view, follows a flight and keeps its keys to itself', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await page.click('#home-open');
    const matchesPicture = async () => {
      for (const [tile, label] of [
        ['home-title', 'scale-subject'],
        ['home-date', 'moment'],
        ['home-width', 'width-now'],
        ['home-speed', 'speed'],
      ] as const) {
        const words = await said(page, label);
        expect(words).toBeTruthy();
        expect(await said(page, tile)).toBe(words);
      }
    };
    await matchesPicture();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('+');
    await page.keyboard.press('/');
    await page.keyboard.type('moon');
    await until(() => page.locator('#found [aria-selected="true"] strong').allTextContents()).toEqual([
      'The moon',
    ]);
    await untilSaid(page, saidOf('one', FIRST));
    await page.keyboard.press('Enter');
    await untilSaid(page, { chosen: 'block:one/moon', settled: 'It is settled.' });
    await matchesPicture();
    await page.click('#page-close');
    expect(await page.isVisible('#home')).toBe(false);
    expect(await page.isVisible('#home-open')).toBe(true);
  });

  test('the guide and search share the tile and leave punctuation in a field', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    const guide = page.locator('#guide');
    await page.focus('#place');
    await page.keyboard.press('?');
    await guide.waitFor();
    await page.keyboard.press('/');
    await page.keyboard.press('ArrowUp');
    expect(await page.isVisible('#find')).toBe(true);
    await page.keyboard.press('Escape');
    await guide.waitFor();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('place');
    await fromHome(page, 'guide-open');
    await page.click('#tasks');
    await page.click('[data-close="guide"]');
    expect(await guide.isVisible()).toBe(false);
    expect(await page.isVisible('#home')).toBe(true);
    await page.keyboard.press('/');
    await page.locator('#find-words').press('?');
    expect(await guide.isVisible()).toBe(false);
    expect(await page.inputValue('#find-words')).toBe('?');
    await page.click('#tasks');
    await page.click('[data-close="find"]');
    expect(await page.isVisible('#home')).toBe(true);
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('an unfinished date survives other tabs, keyboard selection and minimising', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await fromHome(page, 'home-time');
    await page.fill('#when', '1995-02');
    await fromHome(page, 'home-scale');
    const focus = () => page.evaluate(() => document.activeElement?.id);
    expect(await focus()).toBe('scale-page');
    await page.click('#tasks');
    expect(await focus()).toBe('tab-scale');
    await page.keyboard.press('ArrowUp');
    expect(await focus()).toBe('tab-time');
    expect(await page.getAttribute('#tab-scale', 'aria-selected')).toBe('true');
    expect(await page.getAttribute('#tab-time', 'aria-selected')).toBe('false');
    await page.keyboard.press('Enter');
    expect(await focus()).toBe('time-page');
    expect(await page.getAttribute('#tab-time', 'aria-selected')).toBe('true');
    expect(await page.isVisible('#page-tabs')).toBe(false);
    expect(await page.inputValue('#when')).toBe('1995-02');
    await page.click('#tasks');
    await page.keyboard.press('End');
    expect(await focus()).toBe('tab-scale');
    await page.keyboard.press('Delete');
    expect(await page.locator('#tab-scale').count()).toBe(0);
    expect(await focus()).toBe('tab-time');
    await page.keyboard.press('Escape');
    expect(await focus()).toBe('tasks');
    expect(await page.isVisible('#time-page')).toBe(true);
    await fold(page);
    await page.click('#home-open');
    expect(await page.isVisible('#when')).toBe(true);
    expect(await page.inputValue('#when')).toBe('1995-02');
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('a date preview stays in the window and leaves the clock alone', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await fromHome(page, 'home-time');
    const line = page.locator('#ages');
    const preview = page.locator('#preview-date');
    const width = await line.evaluate((node) => node.clientWidth);
    const hover = async (x: number) => {
      await line.hover({ position: { x, y: 2 } });
      await preview.waitFor();
      const box = await preview.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(WINDOW.width);
    };
    await hover(1);
    const first = await preview.textContent();
    await hover(width - 1);
    await until(() => preview.textContent()).not.toBe(first);
    await page.mouse.move(400, 300);
    await until(() => preview.isVisible()).toBe(false);
    const event = page.getByRole('button', { name: /^The collision,/ });
    await event.focus();
    await until(() => preview.textContent()).toBe('4.51 billion years ago');
    expect(await preview.isVisible()).toBe(true);
    await page.focus('#place');
    expect(await preview.isVisible()).toBe(false);
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('Home, time and scale each leave room for their own controls on a small screen', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    const screens = [
      [1200, 650],
      [640, 400],
      [390, 844],
      [390, 400],
      [667, 188],
      [320, 568],
    ] as const;
    const check = async (mode: 'Home' | 'Time' | 'Scale', ids: string[]) => {
      for (const [width, height] of screens) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
        const faults = await page.evaluate(
          ({ mode, ids }) => {
            const item = (id: string) => document.getElementById(id) as HTMLElement;
            if (mode === 'Time') {
              item('flow').hidden = false;
              item('period').hidden = false;
              (item('period') as HTMLSelectElement).value = 'Civilisations';
              item('moment').textContent = '22 September 2026, 19:00 UTC';
            }
            const results: string[] = [];
            const panel = item('tile-body').getBoundingClientRect();
            // Each destination should be reachable even when its whole list is longer than the tile.
            if (mode === 'Scale') {
              const steps = item('steps-around').querySelectorAll('button');
              if (!steps.length) results.push('missing destinations');
              for (const step of steps) {
                step.scrollIntoView({ block: 'nearest' });
                const rect = step.getBoundingClientRect();
                if (
                  rect.top < panel.top - 1 ||
                  rect.bottom > panel.bottom + 1 ||
                  rect.left < panel.left ||
                  rect.right > panel.right
                )
                  results.push(step.textContent ?? 'destination');
              }
            }
            for (const id of ids) {
              item(id).scrollIntoView({ block: 'nearest', behavior: 'instant' });
              const box = item(id).getBoundingClientRect();
              if (
                !box.width ||
                !box.height ||
                box.left < 0 ||
                box.right > innerWidth ||
                box.top < 0 ||
                box.bottom > innerHeight
              )
                results.push(id);
              for (const other of ids) {
                if (other >= id) continue;
                const b = item(other).getBoundingClientRect();
                if (b.left < box.right && box.left < b.right && b.top < box.bottom && box.top < b.bottom)
                  results.push(`${id} overlaps ${other}`);
              }
            }
            return results;
          },
          { mode, ids },
        );
        expect(faults, `${mode} at ${width} × ${height}`).toEqual([]);
      }
    };
    await page.click('#home-open');
    await check('Home', ['open-pages', 'home-time', 'home-scale', 'open-views', 'open-library']);
    await page.click('#home-time');
    expect(await page.isVisible('#side')).toBe(false);
    await check('Time', [
      'back',
      'pause',
      'now',
      'slower',
      'faster',
      'flow',
      'period',
      'moment',
      'ages',
      'when',
    ]);
    await page.click('#tab-home');
    expect(await page.isVisible('#ages')).toBe(false);
    await fromHome(page, 'home-scale');
    await check('Scale', ['closer', 'further', 'ruler', 'destinations-heading']);
    await page.press('#scale-page', 'Escape');
    expect(await page.isVisible('#side')).toBe(false);
    expect(await page.isVisible('#pages')).toBe(false);
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('the line of time goes to a date, and its ends are those of what is shown', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await fromHome(page, 'home-time');
    const line = page.locator('#ages');
    const { x = 0, y = 0, width = 0 } = (await line.boundingBox()) ?? {};
    const latest = await said(page, 'moment');
    await page.mouse.click(x + 0.5 * width, y + 12);
    await until(() => said(page, 'moment')).not.toBe(latest);
    const { left = 0 } = await page.evaluate(() => {
      return { left: document.querySelector('#date-here')?.getBoundingClientRect().left };
    });
    expect(left).toBeCloseTo(x + 0.5 * width, -1);
    await line.press('End');
    await untilSaid(page, { end: 'This is the latest date.' });
    expect(await page.isVisible('#now')).toBe(false);
    const words = await page.locator('#ticks span').allTextContents();
    expect(words.at(-1)).toBe('Now');
  });

  test('the line of time names what took place, and a click on a name goes there and stays', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await fromHome(page, 'home-time');
    const name = page.getByRole('button', { name: /^The collision, 4\.51 billion years ago$/ });
    await name.waitFor();
    await page.click('#back');
    await until(() => page.getAttribute('#back', 'aria-pressed')).toBe('true');
    await name.click();
    const { life } = tinyWorld('one').happenings.find(({ id }) => id === 'block:one/collision') as Happening;
    const { date } = await untilLinked(page, ({ date }) => {
      return compareDates(date, life.start.date) >= 0 && compareDates(date, life.end?.date as ExactDate) < 0;
    });
    await untilSaid(page, { happens: 'The collision' });
    expect(await page.getAttribute('#back', 'aria-pressed')).toBe('false');
    expect((await untilLinked(page, () => true)).date).toEqual(date);
    // The event name has a full line above playback.
    await page.setViewportSize({ width: 1200, height: 600 });
    expect(await overlapping(page, ['#happens', '#back', '#pause', '#ages'])).toEqual([]);
    // On a phone, upright or on its side, it keeps clear of the buttons, and they of each other.
    for (const [width, height] of [
      [390, 844],
      [667, 375],
    ] as const) {
      await page.setViewportSize({ width, height });
      expect(await overlapping(page, ['#happens', '#back', '#pause', '#slower', '#faster'])).toEqual([]);
    }
    await page.setViewportSize(WINDOW);
    // Long before it nothing went on.
    await page.locator('#ages').press('Home');
    await untilSaid(page, { happens: '' });
  });
});

describe('Pages beside the world', { timeout: PATIENCE }, () => {
  async function opened(item = 'open-pages') {
    const page = await openPage('one', linkOf(FIRST));
    await untilSaid(page, { ...saidOf('one', FIRST), settled: 'It is settled.' });
    await fromHome(page, item);
    await page.locator(item === 'open-library' ? '#library-words' : '#page-title').waitFor();
    return page;
  }

  async function layout(page: Page, mode: string) {
    await page.click('#view-menu');
    await page.click(`[data-layout="${mode}"]`);
    await until(() => page.getAttribute('#pages', 'data-mode')).toBe(mode);
  }

  test('a compact tile leaves the picture whole and docking shares it across or down', async () => {
    const page = await opened();
    const scene = () => page.locator('#place').boundingBox();
    expect(await page.getAttribute('#pages', 'data-mode')).toBe('tile');
    expect(await scene()).toEqual({ x: 0, y: 0, ...WINDOW });
    await layout(page, 'right');
    expect(await scene()).toEqual({ x: 0, y: 0, width: 400, height: 600 });
    expect(await overlapping(page, ['#place', '#pages'])).toEqual([]);
    await layout(page, 'left');
    expect(await scene()).toEqual({ x: 400, y: 0, width: 400, height: 600 });
    await page.setViewportSize({ width: 390, height: 800 });
    await until(scene).toEqual({ x: 0, y: 400, width: 390, height: 400 });
    await fromHome(page, 'home-time');
    expect(await page.isVisible('#pause')).toBe(true);
    expect(await overlapping(page, ['#place', '#pause'])).toEqual([]);
    await layout(page, 'right');
    expect(await scene()).toEqual({ x: 0, y: 0, width: 390, height: 400 });
    expect(await overlapping(page, ['#place', '#pages'])).toEqual([]);
    await selectTask(page, 'read-1');
    expect(await page.isVisible('#page-title')).toBe(true);
    await selectTask(page, 'time');
    expect(await page.isVisible('#pause')).toBe(true);
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('covering a dock leaves the world at the same size until the tile is minimised', async () => {
    const page = await opened();
    await layout(page, 'right');
    const canvas = page.locator('#place canvas').first();
    const docked = await canvas.boundingBox();
    expect(docked?.width).toBe(WINDOW.width / 2);
    expect(await canvas.evaluate((frame) => getComputedStyle(frame).objectFit)).toBe('cover');
    await layout(page, 'full');
    expect(await page.locator('#universe').evaluate((world) => world.hasAttribute('inert'))).toBe(true);
    expect(await canvas.boundingBox()).toEqual(docked);
    expect(await page.locator('#pages').boundingBox()).toEqual({ x: 0, y: 0, ...WINDOW });
    await page.click('#page-close');
    expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, ...WINDOW });
    expect(await page.locator('#universe').evaluate((world) => world.hasAttribute('inert'))).toBe(false);
  });

  test('Home keeps both routes, open pages and window controls separate on a phone', async () => {
    const page = await opened();
    await fromHome(page, 'home-time');
    await page.click('#tab-home');
    const row = [
      '#tab-home',
      '#new-tab',
      '#open-library',
      '#open-views',
      '#tasks',
      '#view-menu',
      '#page-close',
    ];
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await until(() => page.locator('#pages').evaluate((node) => node.clientWidth)).toBeLessThan(width);
      for (const id of row) expect(await page.isVisible(id), id).toBe(true);
      expect(await overlapping(page, [...row, '#readout', '#space-stops', '#time-stops'])).toEqual([]);
      const routes = page.locator('#finder .stops');
      expect(
        await routes.evaluateAll((all) => all.map((node) => getComputedStyle(node).flexDirection)),
      ).toEqual(['row', 'row']);
      expect(await said(page, 'task-count')).toBe('2');
      await page.click('#tasks');
      expect(await page.isVisible('#home')).toBe(false);
      expect(await overlapping(page, [...row, '#page-tabs'])).toEqual([]);
      expect(
        await overlapping(page, ['#tab-read-1', '[data-close="read-1"]', '#tab-time', '[data-close="time"]']),
      ).toEqual([]);
      await page.click('#tab-time');
      expect(await page.isVisible('#time-page')).toBe(true);
      await page.click('#tab-home');
      expect(await page.isVisible('#space-stops')).toBe(true);
      expect(await page.isVisible('#time-stops')).toBe(true);
    }
  });

  test('expanded Home previews scale across the page and dates down the timeline without travelling', async () => {
    // The universe spans both the Bang and the collision. Home alone starts after the Bang.
    const wide = { ...FIRST, width: tinyWorld('one').release.ruler.largest };
    const page = await openPage('one', linkOf(wide));
    await untilSaid(page, saidOf('one', wide));
    await untilLinked(page, isAsWide(wide.width));
    await page.click('#home-open');
    await page.setViewportSize({ width: 390, height: 520 });
    const dates = page.locator('#time-stops button');
    await until(() => dates.count()).toBeGreaterThan(1);
    const view = new URL(page.url()).hash;
    const first = await dates.first().boundingBox();
    const beside = await dates.nth(1).boundingBox();
    if (!first || !beside) throw new Error('Missing dates');
    expect(beside.x).toBeGreaterThan(first.x);
    expect(beside.y).toBe(first.y);
    await dates.first().focus();
    await page.keyboard.press('ArrowRight');
    expect(await dates.nth(1).evaluate((node) => node === document.activeElement)).toBe(true);

    await layout(page, 'full');
    const space = page.locator('#space-stops button');
    const start = await space.first().boundingBox();
    const across = await space.nth(1).boundingBox();
    const top = await dates.first().boundingBox();
    const below = await dates.nth(1).boundingBox();
    if (!start || !across || !top || !below) throw new Error('Missing destinations');
    expect(across.x).toBeGreaterThan(start.x);
    expect(across.y).toBe(start.y);
    expect(below.x).toBe(top.x);
    expect(below.y).toBeGreaterThanOrEqual(top.y + top.height);
    await space.first().focus();
    await page.keyboard.press('ArrowRight');
    expect(await space.nth(1).evaluate((node) => node === document.activeElement)).toBe(true);
    await dates.first().focus();
    await page.keyboard.press('ArrowDown');
    expect(await dates.nth(1).evaluate((node) => node === document.activeElement)).toBe(true);
    await untilSaid(page, { 'stop-name': 'The collision' });
    await page.keyboard.press('ArrowUp');
    expect(await dates.first().evaluate((node) => node === document.activeElement)).toBe(true);
    await untilSaid(page, { 'stop-name': 'The Bang', ...saidOf('one', wide) });
    expect(new URL(page.url()).hash).toBe(view);
  });

  test('a floating tile keeps its position and size through full screen and reopening', async () => {
    const page = await opened();
    const box = async (selector = '#pages') => (await page.locator(selector).boundingBox()) as Box;
    await layout(page, 'free');
    expect(await box('#place')).toEqual({ x: 0, y: 0, ...WINDOW });
    const start = await box();
    const handle = page.locator('#page-handle');
    await handle.press('ArrowLeft');
    await handle.press('ArrowDown');
    await handle.press('Shift+ArrowUp');
    const moved = { ...start, x: start.x - 16, y: start.y + 16, height: start.height - 16 };
    expect(await box()).toEqual(moved);
    const gap = await box('#page-handle .handle-space');
    const from = gap.x + gap.width / 2;
    const top = gap.y + gap.height / 2;
    await page.mouse.move(from, top);
    await page.mouse.down();
    await page.mouse.move(from - 32, top + 12, { steps: 3 });
    await page.mouse.up();
    expect(await box()).toEqual({ ...moved, x: moved.x - 32, y: moved.y + 12 });
    const corner = await box('.page-resize[data-edge=se]');
    const x = corner.x + corner.width / 2;
    const y = corner.y + corner.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y - 32, { steps: 3 });
    await page.mouse.up();
    const resized = { x: moved.x - 32, y: moved.y + 12, width: moved.width + 40, height: moved.height - 32 };
    expect(await box()).toEqual(resized);
    await layout(page, 'full');
    expect(await box()).toEqual({ x: 0, y: 0, ...WINDOW });
    await layout(page, 'free');
    expect(await box()).toEqual(resized);
    await page.click('#page-close');
    expect(await page.isVisible('#pages')).toBe(false);
    await page.click('#home-open');
    expect(await page.getAttribute('#pages', 'data-mode')).toBe('free');
    expect(await box()).toEqual(resized);
    await layout(page, 'tile');
    expect((await box()).width).toBeLessThan(WINDOW.width / 2);
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('links, the wheel and arrows in a reading page leave the world to its own wheel', async () => {
    const page = await opened();
    await layout(page, 'right');
    const scroll = page.locator('.reading:visible');
    const next = scroll.locator('.page-link').first();
    const name = await next.innerText();
    await next.click();
    await untilSaid(page, { 'page-title': name });
    await page.click('#page-back');
    await untilSaid(page, { 'page-title': 'Home' });
    await page.click('#page-ahead');
    await untilSaid(page, { 'page-title': name });
    await scroll.focus();
    expect(await scroll.evaluate((part) => document.activeElement === part)).toBe(true);
    await page.keyboard.press('ArrowRight');
    await scroll.hover();
    await page.mouse.wheel(0, -240);
    // Zoom over the centre of the world. A leaked wheel changes the width and a leaked arrow turns it.
    await page.hover('#place');
    await page.mouse.wheel(0, 180);
    const zoomed = await untilLinked(page, isAsWide(FIRST.width * Math.exp(0.000477 * 180)));
    expect(zoomed.angles).toEqual(FIRST.angles);
    expect(zoomed.chosen).toBe(FIRST.chosen);
    await untilSaid(page, { 'page-title': name });
    await scroll.press('Escape');
    expect(await page.isVisible('#pages')).toBe(false);
    expect(await page.locator('#place').boundingBox()).toEqual({ x: 0, y: 0, ...WINDOW });
  });

  test('the library reaches a battle and an idea without any Earth in the release', async () => {
    const page = await opened('open-library');
    const article = () => new URL(page.url()).searchParams.get('page');
    const find = page.locator('#library-words');
    const entries = page.locator('#catalog button[data-entry]');
    await until(() => entries.count()).toBeGreaterThan(1);
    await find.fill('nonsense words');
    await until(() => entries.count()).toBe(0);
    await find.fill('saratoga');
    await page.click('#catalog button[data-entry="saratoga-surrender"]');
    await untilSaid(page, { 'page-title': 'The Battles of Saratoga' });
    expect(await page.innerText('.account-scene h2')).toBe('Burgoyne surrenders');
    expect(await page.locator('.account-visit').count()).toBe(0);
    expect(article()).toBe('saratoga-surrender');
    await page.click('[data-stop="bemis-heights"]');
    expect(article()).toBe('bemis-heights');
    await page.locator('.page-link').filter({ hasText: 'Alliances' }).click();
    expect(article()).toBe('alliances');
    expect(await page.getAttribute('#page-follow', 'aria-pressed')).toBe('false');
    const words = () => page.innerText('.alliance figcaption');
    expect(await words()).toContain('Neither ally may');
    await page.click('.alliance-independence');
    expect(await words()).toContain('The allies have met');
    await page.click('.alliance-consent');
    expect(await words()).toContain('France still needs');
    await page.click('#page-back');
    expect(article()).toBe('bemis-heights');
    await page.click('#page-ahead');
    expect(await words()).toContain('France still needs');
    expect(await words()).toContain('The allies have met');
    const before = await untilLinked(page, (v) => v.width === FIRST.width);
    expect(before).toEqual(FIRST);
    await page.reload();
    await untilSaid(page, { 'page-title': 'Alliances' });
    expect(await page.getAttribute('#page-follow', 'aria-pressed')).toBe('false');
    await page.click('#page-close');
    expect(article()).toBe(null);
    expect(readLink(new URL(page.url()).hash.slice(1)).value).toEqual(FIRST);
  });

  test('opening a related page separately keeps both readings, the scroll and a changed figure', async () => {
    const page = await opened('open-library');
    const article = () => new URL(page.url()).searchParams.get('page');
    await page.fill('#library-words', 'alliances');
    await page.click('#catalog button[data-entry="alliances"]');
    const first = page.locator('.reading[data-subject="alliances"]');
    await first.locator('.alliance-independence').click();
    const next = first.locator('.page-link').filter({ hasText: 'Benjamin Franklin' });
    await next.scrollIntoViewIfNeeded();
    const position = () => first.evaluate((panel) => panel.scrollTop);
    const before = await position();
    expect(before).toBeGreaterThan(0);
    await next.click({ modifiers: ['ControlOrMeta'] });
    await untilSaid(page, { 'page-title': 'Benjamin Franklin' });
    expect(await page.isDisabled('#page-back')).toBe(true);
    expect(await page.locator('#page-title').count()).toBe(1);
    expect(article()).toBe('benjamin-franklin');
    await selectTask(page, 'read-1');
    expect(article()).toBe('alliances');
    expect(await position()).toBe(before);
    expect(await first.locator('figcaption').innerText()).toContain('The allies have met');
    // Opening the same link again selects the existing second reading.
    await next.click({ modifiers: ['ControlOrMeta'] });
    expect(await page.locator('.reading').count()).toBe(2);
    expect(article()).toBe('benjamin-franklin');
    await page.click('#new-tab');
    expect(await page.isVisible('#find-words')).toBe(true);
    expect(article()).toBeNull();
    await selectTask(page, 'read-1');
    await page.click('#page-close');
    expect(article()).toBeNull();
    await page.click('#home-open');
    await untilSaid(page, { 'page-title': 'Alliances' });
    expect(article()).toBe('alliances');
    expect(await first.locator('figcaption').innerText()).toContain('The allies have met');
    await selectTask(page, 'read-2');
    await page.click('#tasks');
    await page.click('[data-close="read-2"]');
    expect(await page.locator('.reading').count()).toBe(1);
    await selectTask(page, 'read-1');
    await untilSaid(page, { 'page-title': 'Alliances' });
    await untilSaid(page, saidOf('one', FIRST));
  });

  test('Home can start a second reading of a nearby subject without moving the world', async () => {
    const page = await opened('follow-view');
    await page.click('#tab-home');
    await page.click('#open-pages');
    await untilSaid(page, { 'page-title': 'Home' });
    expect(await page.getAttribute('#page-follow', 'aria-pressed')).toBe('false');
    expect(await page.locator('.reading').count()).toBe(2);
    await fromHome(page, 'new-tab');
    const nearby = page.locator('#connections button[data-entry]').first();
    const id = await nearby.getAttribute('data-entry');
    expect(id).not.toBe(FIRST.chosen);
    await nearby.click();
    await until(() => page.getAttribute('.reading:visible', 'data-subject')).toBe(id);
    await selectTask(page, 'read-1');
    expect(await page.getAttribute('#page-follow', 'aria-pressed')).toBe('true');
    await untilSaid(page, { ...saidOf('one', FIRST), 'page-title': 'Home' });
  });

  test('a pinned page waits while a mark is picked on the other side, then catches up', async () => {
    const page = await opened('follow-view');
    const follows = () => page.getAttribute('#page-follow', 'aria-pressed');
    const subject = () => page.getAttribute('.reading:visible', 'data-subject');
    expect(await follows()).toBe('true');
    await until(subject).toBe(FIRST.chosen);
    await untilSaid(page, { 'page-title': 'Home' });
    await layout(page, 'left');
    await page.click('#page-follow');
    expect(await follows()).toBe('false');
    // The same mark as MARK, now in the right half of the window.
    await page.mouse.click(600 - 0.2 * 400, 300 + 0.1 * 400);
    await untilSaid(page, { chosen: FIRST.chosen, 'card-name': 'A mark' });
    expect(await subject()).toBe(FIRST.chosen);
    await page.click('#page-follow');
    expect(await follows()).toBe('true');
    await until(subject).toBe('block:one/moon');
    await untilSaid(page, { 'page-title': 'A mark' });
    await page.click('#let-go');
    await until(subject).toBe(FIRST.chosen);
    await untilSaid(page, { ...saidOf('one', FIRST), 'page-title': 'Home' });
  });
});

describe('date, pace and view controls', { timeout: PATIENCE }, () => {
  test('says what is wrong with a date or an id, and leaves it to be put right', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    await enter(page, 'when', '2000-13-01');
    await untilWarned(page, 'That date could not be read.', 'The month is 13. Give one from 1 to 12.');
    expect(await page.inputValue('#when')).toBe('2000-13-01');
    await enter(page, 'thing', 'block:one/nowhere');
    const words = 'This release holds no "block:one/nowhere". Correct the id, or choose another thing.';
    await untilWarned(page, 'That thing could not be chosen.', words);
    expect(await page.inputValue('#find-words')).toBe('block:one/nowhere');
    await untilSaid(page, saidOf('one', FIRST));
    await enter(page, 'when', '2000-12-01 06:00');
    await untilSaid(page, { date: '2000-12-01 06:00:00' });
    await untilWarned(page);
  });

  test('leaves alone a field that somebody types in, and is not read aloud while time runs', async () => {
    const page = await openPage('one', linkOf({ ...FIRST, date: { day: 0, nanoseconds: 0 } }));
    await until(() => said(page, 'said')).toMatch('Date: 2000-01-01 00:00:00.');
    await runAt(page, '1 day on each second');
    await untilSaid(page, { settled: 'It is not settled, because time runs.' });
    await page.focus('#when');
    expect(await page.inputValue('#when')).toMatch(/^2000-01-0/);
    await page.keyboard.type('1999');
    const date = await said(page, 'date');
    await until(() => said(page, 'date')).not.toBe(date);
    expect(await page.inputValue('#when')).toBe('1999');
    expect(await said(page, 'said')).toBe('Time: 1 day on each second.');
  });

  test('says how time runs when the space bar stops it and lets it run on', async () => {
    const page = await openPage('one', linkOf({ ...FIRST, date: { day: 0, nanoseconds: 0 } }));
    await untilSaid(page, { date: '2000-01-01 00:00:00' });
    // Over the first view of the world, the flow of time is that of its planet.
    await page.keyboard.press('Space');
    await until(() => said(page, 'pace')).toMatch(/ on each second, by itself\.$/);
    await runAt(page, 'By itself, back');
    await until(() => said(page, 'pace')).toMatch(/ back each second, by itself\.$/);
    await runAt(page, '1 year back each second');
    await untilSaid(page, { pace: '1 year back each second.' });
    await page.focus('#place');
    await page.keyboard.press('Space');
    await untilSaid(page, { pace: 'It stands still.', settled: 'It is settled.' });
    await page.keyboard.press('Space');
    await untilSaid(page, { pace: '1 year back each second.' });
  });

  test('has buttons for faster and slower, for a pause, and for the present', async () => {
    const page = await openPage('one', linkOf({ ...FIRST, date: { day: 0, nanoseconds: 0 } }));
    await untilSaid(page, { pause: 'Go on', pace: 'It stands still.' });
    await fromHome(page, 'home-time');
    expect(await page.isDisabled('#slower')).toBe(true);
    for (const step of ['1 second', '1 minute', '1 hour']) {
      await page.click('#faster');
      await untilSaid(page, { pause: 'Pause', pace: `${step} on each second.` });
    }
    await page.click('#slower');
    await untilSaid(page, { pace: '1 minute on each second.' });
    await page.click('#pause');
    await untilSaid(page, { pause: 'Go on', pace: 'It stands still.' });
    await page.click('#pause');
    await untilSaid(page, { pause: 'Pause', pace: '1 minute on each second.' });
    // Nothing is later than the present, so there time stands still.
    await page.click('#now');
    const over = 'Play again from the beginning';
    await untilSaid(page, { pause: over, pace: 'It stands still.', end: 'This is the latest date.' });
    expect(await page.isDisabled('#faster')).toBe(true);
    await runAt(page, '1 day back each second');
    await fold(page);
    await fromHome(page, 'home-time');
    await page.click('#faster');
    await untilSaid(page, { pace: '1 week back each second.', end: '' });
  });

  test('tells the life of what is in front again to whoever lets time go on at the present', async () => {
    const page = await openPage('one', linkOf(FIRST));
    await untilSaid(page, saidOf('one', FIRST));
    await fromHome(page, 'home-time');
    await page.click('#now');
    await untilSaid(page, { pause: 'Play again from the beginning', end: 'This is the latest date.' });
    const gone = () =>
      page.evaluate(() => Number.parseFloat(document.getElementById('date-here')?.style.left ?? ''));
    expect(await gone()).toBe(100);
    await page.click('#pause');
    await untilSaid(page, { pause: 'Pause', end: '' });
    expect(await gone()).toBeLessThan(50);
    await until(() => said(page, 'pace')).toMatch(/ on each second, by itself\.$/);
  });

  test('goes nowhere but on from the first instant', async () => {
    const { release } = tinyWorld('one');
    const view = { ...FIRST, chosen: 'block:one/all', width: 1e24, date: release.start } as const;
    const page = await openPage('one', linkOf(view));
    await untilSaid(page, { pause: 'Go on', end: 'This is the earliest date.' });
    await fromHome(page, 'home-time');
    expect(await page.isDisabled('#back')).toBe(true);
    await page.click('#pause');
    await untilSaid(page, { pause: 'Pause', end: '' });
    expect(await page.isDisabled('#back')).toBe(false);
  });

  test('says nothing of a thing that somebody no longer wants', async () => {
    // The way to each thing takes a second to come.
    const page = await openPage('one', '', ON_ORACLES.replace('.ts', '.ts?way=60'));
    await untilSaid(page, saidOf('one', FIRST));
    await enter(page, 'thing', 'block:one/town');
    await enter(page, 'thing', 'block:one/moon');
    await untilSaid(page, { chosen: 'block:one/moon' });
    await untilWarned(page);
  });

  test('offers every theme, and remembers the one that somebody chose', async () => {
    const page = await openPage('one');
    await untilSaid(page, saidOf('one', FIRST));
    const themes = ['Ink and colour', 'Survey', 'Sunbeam', 'Diorama', 'Nocturne'];
    expect(await page.locator('#themes option').allTextContents()).toEqual(themes);
    expect(await themeOf(page)).toBe('ink');
    await unfold(page);
    await page.selectOption('#themes', 'Sunbeam');
    await until(() => new URL(page.url()).hash).toMatch(/&style=sunbeam$/);
    // The view is the same one. A link names the theme that somebody saw, and it changes no choice.
    await untilSaid(page, saidOf('one', FIRST));
    await page.goto('about:blank');
    await page.goto(`${address}?world=one#style=nocturne`);
    await untilSaid(page, saidOf('one', FIRST));
    expect(await themeOf(page)).toBe('nocturne');
    await page.goto('about:blank');
    await page.goto(`${address}?world=one`);
    await untilSaid(page, saidOf('one', FIRST));
    expect(await themeOf(page)).toBe('sunbeam');
  });

  test('copies the link of the view that stands', async () => {
    const page = await openPage('one', linkOf({ ...FIRST, width: 2e7 }));
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await untilSaid(page, saidOf('one', { ...FIRST, width: 2e7 }));
    await unfold(page);
    await page.click('#copy');
    await untilSaid(page, { copy: 'The link is copied' });
    // The address holds the same link once the view has stood for a moment.
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    await until(() => page.url()).toBe(copied);
    expect(readLink(new URL(copied).hash.slice(1))).toEqual({ value: { ...FIRST, width: 2e7 } });
  });

  test('says that the world is being opened until there is something else to say', async () => {
    const waiting = await openPage('one', '', '');
    expect(await said(waiting, 'opening')).toBe('The world is being opened.');
    expect(await waiting.isVisible('#opening')).toBe(true);

    const why = 'There is no adapter.';
    const chipless = await openPage('one', '', saying({ chip: 'missing', why }));
    await until(() => said(chipless, 'chip')).toMatch(
      /^This browser offers no graphics chip, .* no adapter\.$/,
    );
    expect(await chipless.isVisible('#opening')).toBe(false);

    const broken = 'The engine could not be started. No worker may be started here.';
    const engineless = await openPage('one', '', saying({ broken }));
    await untilWarned(engineless, BROKEN, broken);
    expect(await engineless.isVisible('#opening')).toBe(false);

    const cut = await openPage('one', '', saying({ line: 'dead', why: 'No answer came' }));
    await until(() => said(cut, 'line')).toMatch(/^Nothing comes over the line .* No answer came\.$/);
    expect(await cut.isVisible('#opening')).toBe(false);

    // The first one still waits. After a while the page says what for.
    await until(() => said(waiting, 'opening')).toMatch(/ the graphics chip .* and for the first page /);
    expect(await waiting.isVisible('#opening')).toBe(true);
  });

  test('says that the page has not started where its script does nothing', async () => {
    const started = await openPage('one');
    await untilSaid(started, saidOf('one', FIRST));
    expect(await started.locator('#unstarted').count()).toBe(0);

    const page = await openBlank();
    await page.route('**/apps/omnia/page.ts*', (route) => {
      return route.fulfill({ contentType: 'text/javascript', body: '' });
    });
    await page.goto(address);
    const words = page.locator('#unstarted');
    expect(await words.isVisible()).toBe(false);
    // Nobody waits here for the ten seconds after which it shows itself.
    await words.evaluate((shown) => shown.getAnimations()[0]?.finish());
    expect(await words.isVisible()).toBe(true);
  });
});

/** A page of the browser with nothing in it yet. It is closed after the test, and nothing may go wrong on it. */
async function openBlank(): Promise<Page> {
  const opened = await browser.open('about:blank', WINDOW);
  open.push(opened);
  return opened.page;
}

/** Where a part of the page lies, in pixels. */
interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The pairs of these parts of the page that lie over each other. */
async function overlapping(page: Page, parts: readonly string[]): Promise<readonly string[]> {
  const boxes = await Promise.all(
    parts.map(async (part) => ({ part, ...((await page.locator(part).boundingBox()) as Box) })),
  );
  const beside = (a: Box, b: Box) => a.x + a.width <= b.x || a.y + a.height <= b.y;
  return boxes.flatMap((a, at) =>
    boxes.slice(at + 1).flatMap((b) => (beside(a, b) || beside(b, a) ? [] : [`${a.part} and ${b.part}`])),
  );
}

/** Opens the page on a tiny world, and at a link where one is given. */
async function openPage(world: string, link = '', worker = ON_ORACLES): Promise<Page> {
  const page = await openBlank();
  // The page has no hook for tests. Where it asks for the worker of the engine, the browser is given another file.
  await page.route('**/engine/run/worker.ts*', (route) => {
    return route.fulfill({ contentType: 'text/javascript', body: worker });
  });
  // The build lays the sources of a world beside its pages. Nothing was built here.
  await page.route('**/worlds/*/sources.json', (route) => {
    const name = WORLDS.find((one) => route.request().url().includes(`/worlds/${one}/`));
    return route.fulfill({ json: name === undefined ? [] : tinyWorld(name).sources });
  });
  await page.goto(`${address}?world=${world}#${link}`);
  return page;
}

/** The id of the theme that the panel shows as chosen. */
async function themeOf(page: Page): Promise<string | undefined> {
  return THEMES[await page.locator('#themes').evaluate((list) => (list as HTMLSelectElement).selectedIndex)];
}

/** What one line of the page says now, by its id. */
function said(page: Page, id: string): Promise<string | null> {
  return page.textContent(`#${id}`);
}

/** What the panel says of a view that stands. */
function saidOf(world: TinyWorld, { chosen, width, date }: View): Record<string, string> {
  const { value } = calendarOf(tinyWorld(world).release.calendar);
  return { chosen, width: lengthInWords(width), date: dateInWords(date, value as Calendar) };
}

function until<Value>(what: () => Value) {
  return expect.poll(what, { timeout: PATIENCE / 2 });
}

/** Waits until the page says all of this, by the ids of its lines. */
async function untilSaid(page: Page, lines: Readonly<Record<string, string>>): Promise<void> {
  const now = async () => {
    const all = Object.keys(lines).map(async (id) => [id, await said(page, id)]);
    return Object.fromEntries(await Promise.all(all));
  };
  await until(now).toEqual(lines);
}

/** Waits until the page says that something went wrong, in these sentences and no others. */
async function untilWarned(page: Page, ...sentences: readonly string[]): Promise<void> {
  await until(() => page.locator('#wrong p').allTextContents()).toEqual(sentences);
}

/** Waits until the page has written the link of a view that is wanted, and gives that view. */
async function untilLinked(page: Page, isWanted: (view: View) => boolean): Promise<View> {
  const linked = () => readLink(new URL(page.url()).hash.slice(1)).value as View;
  await until(() => page.url().includes('#release=') && isWanted(linked())).toBe(true);
  return linked();
}

/** How far two views lie apart on one ball, in radii of it. */
function apartOnBall(one: View | undefined, other: View | undefined): number {
  const [from, to] = [one, other].map((view) => directionOf(view?.angles.ground ?? [0, 0]));
  return Math.hypot(...[0, 1, 2].map((axis) => (from?.[axis] ?? 0) - (to?.[axis] ?? 0)));
}

function isAsWide(width: number): (view: View) => boolean {
  return (view) => Math.abs(view.width / width - 1) < 1e-9;
}

async function enter(page: Page, id: string, words: string): Promise<void> {
  if (id === 'thing') {
    await page.keyboard.press('Control+k');
    await page.fill('#find-words', words);
    await page.press('#find-words', 'Enter');
  } else {
    if (!(await page.isVisible('#when'))) await fromHome(page, 'home-time');
    await page.fill('#when', words);
    await page.press('#when', 'Enter');
  }
}

async function runAt(page: Page, pace: string): Promise<void> {
  if (!(await page.isVisible('#paces'))) await fromHome(page, 'home-time');
  await page.selectOption('#paces', pace);
}

async function fromHome(page: Page, id: string): Promise<void> {
  if (await page.isVisible('#home-open')) await page.click('#home-open');
  await page.click('#tab-home');
  if (id === 'guide-open') await page.click('#view-menu');
  if (id === 'follow-view') await page.click('#new-tab');
  await page.click(`#${id}`);
}

async function selectTask(page: Page, id: string): Promise<void> {
  await page.click('#tasks');
  await page.click(`#tab-${id}`);
  expect(await page.isVisible('#page-tabs')).toBe(false);
}

async function unfold(page: Page): Promise<void> {
  if (await page.isVisible('#home-open')) await page.click('#home-open');
  await page.click('#view-menu');
}

async function fold(page: Page): Promise<void> {
  if (await page.isVisible('#pages')) await page.click('#page-close');
}
