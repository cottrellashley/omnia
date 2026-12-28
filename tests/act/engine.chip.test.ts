import { resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest';
import type { View } from '../../contract/view.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Engine } from '../../engine/act/engine.ts';
import type { Notice, Shown } from '../../engine/act/notices.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { tinyWorld } from '../worlds/worlds.ts';

/*
 * The door to the engine in a browser, with a real worker behind it and a real breakdown of the chip. The oracles stand
 * where the loader and the brain do, and nothing is drawn. The worker writes down when it works out each picture.
 */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 400, height: 300 };
/** How long a page may take on a busy machine, in milliseconds. */
const PATIENCE = 20_000;
const FIRST = tinyWorld('one').release.firstView;
const RUNNING: View = {
  ...FIRST,
  date: { day: 0, nanoseconds: 0 },
  pace: { days: 0, nanoseconds: 1_000_000_000 },
};

/** A page with one place in it, that has the door to the engine and nothing else. */
const PAGE = `<!doctype html><title>The door</title><div id="place" style="width:400px;height:300px"></div>
<script type="module">
  import { openEngine } from '/engine/act/engine.ts';
  globalThis.held = { openEngine, heard: [], slow: [] };
</script>`;

/** What the page of a test holds. Only what runs in the page can use it. */
declare const held: {
  openEngine(place: Element | null, wanted: { release: string; view?: View }): Engine;
  engine: Engine;
  /** All that was heard. */
  heard: Notice[];
  /** The pictures that a slow listener was told of. */
  slow: number[];
};

let browser: PinnedBrowser;
const open: OpenPage[] = [];
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
});
afterEach(async () => {
  const pages = open.splice(0);
  await Promise.all(pages.map(({ page }) => page.close()));
  expect(pages.flatMap(({ faults }) => faults)).toEqual([]);
});
afterAll(() => browser?.close());

/** Opens the engine on a page of its own, at a view, and writes down all that a listener hears. */
async function openDoor(view: View, from = browser): Promise<Page> {
  const opened = await from.open('about:blank', WINDOW);
  open.push(opened);
  const { page } = opened;
  await page.route('**/door.html', (route) => route.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.route('**/engine/run/worker.ts*', (route) => {
    return route.fulfill({ contentType: 'text/javascript', body: "import '/tests/run/oracles/worker.ts';" });
  });
  const { page: any } = await from.open('', WINDOW);
  await page.goto(new URL('door.html', any.url()).href);
  await any.close();
  await page.waitForFunction(() => 'held' in globalThis);
  await page.evaluate((view) => {
    const place = document.getElementById('place');
    held.engine = held.openEngine(place, { release: '/worlds/one/', view });
    held.engine.listen((notice) => held.heard.push(notice));
  }, view);
  await until(page, ({ settled }) => settled === 'yes' || settled === 'time runs');
  return page;
}

/** The last picture that the page has heard of, once it is as wanted. */
async function until(page: Page, isWanted: (shown: Shown) => boolean): Promise<Shown> {
  let last: Shown | undefined;
  await expect
    .poll(
      async () => {
        last = await page.evaluate(() => {
          return held.heard.filter((notice): notice is Shown => 'view' in notice).at(-1);
        });
        return last !== undefined && isWanted(last);
      },
      { timeout: PATIENCE / 2 },
    )
    .toBe(true);
  return last as Shown;
}

const act = (page: Page, action: Action) => page.evaluate((action) => held.engine.act(action), action);

/** How many pictures the worker has worked out so far. */
async function plansOf(page: Page): Promise<number> {
  // The workers that fetch pages stand beside it.
  const worker = page.workers().find((worker) => worker.url().includes('/engine/run/worker.ts'));
  return (await worker?.evaluate(() => (globalThis as unknown as { plans: number[] }).plans.length)) ?? 0;
}

function pause(ms: number): Promise<void> {
  return new Promise((go) => setTimeout(go, ms));
}

/** How many pictures are worked out in a second and a half. */
async function plansIn(page: Page): Promise<number> {
  const before = await plansOf(page);
  await pause(1500);
  return (await plansOf(page)) - before;
}

test('a listener that takes a second makes no plan late, and hears the last picture', {
  timeout: PATIENCE,
}, async () => {
  const page = await openDoor(RUNNING);
  const free = await plansIn(page);
  await page.evaluate(() => {
    held.engine.listen(async (notice) => {
      if ('view' in notice) held.slow.push(notice.picture);
      await new Promise((go) => setTimeout(go, 1000));
    });
  });
  const beside = await plansIn(page);
  expect(beside).toBeGreaterThan(0.8 * free);
  await pause(1500);
  const heard = await page.evaluate(() => held.slow);
  // It hears a picture in each second, and never one that lies far back.
  expect(heard.length).toBeLessThanOrEqual(5);
  const gaps = heard.slice(1).map((picture, at) => picture - (heard[at] ?? 0));
  expect(Math.min(...gaps)).toBeGreaterThan(free / 3);
});

test('plans go on while the page is held for a second, and what is asked meanwhile waits', {
  timeout: PATIENCE,
}, async () => {
  const page = await openDoor(RUNNING);
  const free = await plansIn(page);
  const { width } = FIRST;
  const pictures = await page.evaluate((width) => {
    const last = () => held.heard.filter((notice): notice is Shown => 'view' in notice).at(-1)?.picture ?? 0;
    const before = last();
    const from = performance.now();
    while (performance.now() - from < 1000) {
      // The thread of the page does nothing else.
    }
    held.engine.act({ zoom: 0.5 });
    return new Promise<number>((go) => {
      const leave = held.engine.listen((notice) => {
        if (!('view' in notice) || notice.view.width === width) return;
        leave();
        go(notice.picture - before);
      });
    });
  }, width);
  // As many pictures went by as in any other second, and the zoom is in one of the first after it.
  expect(pictures).toBeGreaterThan((0.8 * free) / 1.5);
  await until(page, ({ view }) => view.width === width / 2);
});

test('a view that stands makes no plan in two seconds, and what is asked then has its plan at once', {
  timeout: PATIENCE,
}, async () => {
  const page = await openDoor(FIRST);
  await pause(200);
  const before = await plansOf(page);
  await pause(2000);
  expect(await plansOf(page)).toBe(before);
  // The least of several, because this machine may be busy with something else.
  const waits: number[] = [];
  let { width: stood } = FIRST;
  for (let at = 0; at < 6; at += 1) {
    const { wait, width } = await page.evaluate((stood) => {
      const from = performance.now();
      return new Promise<{ wait: number; width: number }>((go) => {
        const leave = held.engine.listen((notice) => {
          // It hears first what stands already. If the page is held meanwhile, it hears the new picture in its place.
          if (!('view' in notice) || notice.view.width === stood) return;
          leave();
          go({ wait: performance.now() - from, width: notice.view.width });
        });
        held.engine.act({ zoom: 0.9 });
      });
    }, stood);
    waits.push(wait);
    stood = width;
    await pause(100);
  }
  expect(await plansOf(page)).toBe(before + 6);
  // Two refreshes: the one that is under way as the hand moves, and the next.
  expect(Math.min(...waits)).toBeLessThan(2000 / 60 + 10);
});

test('after a breakdown the view that stood is back, with all that was asked since', {
  timeout: 2 * PATIENCE,
}, async () => {
  // After a second breakdown Chrome gives no chip for a while, so this browser is used for nothing else.
  const breaking = await startBrowser(REPOSITORY);
  try {
    const page = await openDoor(FIRST, breaking);
    await act(page, { zoom: 0.5 });
    const stood = await until(page, ({ view }) => view.width === FIRST.width / 2);
    await page.evaluate(() => {
      held.engine.listen((notice) => {
        // Nobody is there to do it at this moment.
        if ('chip' in notice && notice.chip === 'lost') held.engine.act({ zoom: 0.5 });
      });
    });
    await breaking.breakDown();
    const back = await until(page, ({ view }) => view.width === FIRST.width / 4);
    expect(back.view).toEqual({ ...stood.view, width: FIRST.width / 4 });
    expect(back.picture).toBeGreaterThan(stood.picture);
    const chips = () =>
      page.evaluate(() => held.heard.flatMap((notice) => ('chip' in notice ? notice.chip : [])));
    await expect.poll(chips, { timeout: PATIENCE / 2 }).toEqual(['open', 'lost', 'open']);
    // One engine, and the three workers that fetched for the last one as well.
    expect(page.workers()).toHaveLength(4);
    // The browser itself says that its chip broke down.
    open.pop();
    await page.close();
  } finally {
    await breaking.close();
  }
});
