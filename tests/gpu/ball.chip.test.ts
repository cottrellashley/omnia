import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import type { Thread } from '../../engine/act/threads.ts';
import type { ChipNotice } from '../../engine/gpu/keep.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { Happened } from './ball/run.ts';

const REPOSITORY = resolve(import.meta.dirname, '../..');
/** The pictures are small, because a software chip is slow. */
const WINDOW = { width: 320, height: 180 };
const THREADS = ['worker', 'page'] as const satisfies readonly Thread[];
/** How long the software chip may take over a few pictures on a busy machine, in milliseconds. */
const PATIENCE = 20_000;

let browser: PinnedBrowser;
const open: OpenPage[] = [];
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
});
// A ball goes on being drawn for as long as its page is open, and would slow the next test.
afterEach(() => Promise.all(open.splice(0).map(({ page }) => page.close())));
afterAll(() => browser?.close());

describe('the lit ball', { timeout: PATIENCE }, () => {
  test('is lit by its lamp, and stands where its numbers say', async () => {
    const { data } = PNG.sync.read(await pictureOf(await openBall('worker')));
    /** The colour at a place that is counted from the middle of the ball in radii: to the right, and up. */
    const at = (right: number, up: number) => {
      const radius = 0.38 * WINDOW.height;
      const across = Math.floor(WINDOW.width / 2 + right * radius);
      const down = Math.floor(WINDOW.height / 2 - up * radius);
      return [...data.subarray(4 * (down * WINDOW.width + across)).subarray(0, 3)];
    };
    const [towardLamp = 0] = at(-0.48, 0.6);
    const [awayFromLamp = 0] = at(0.62, -0.72);
    expect(towardLamp).toBeGreaterThan(150);
    expect(awayFromLamp).toBeLessThan(75);
    const behind = [16, 20, 29];
    for (const [right, up] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      expect(at(0.96 * right, 0.96 * up)).not.toEqual(behind);
      expect(at(1.04 * right, 1.04 * up)).toEqual(behind);
    }
  });

  test('is the same picture from a worker and from the page', async () => {
    const [fromWorker, fromPage] = [await openBall('worker'), await openBall('page')];
    expect(sameBytes(await pictureOf(fromPage), await pictureOf(fromWorker))).toBe(true);
  });

  test('is the same picture in a second launch of the browser', async () => {
    const second = await startBrowser(REPOSITORY);
    try {
      const [once, again] = [await openBall('worker'), await openBall('worker', second)];
      expect(sameBytes(await pictureOf(again), await pictureOf(once))).toBe(true);
    } finally {
      await second.close();
    }
  });

  test.for(THREADS)('comes back the same after its chip was lost, drawn from the %s', async (thread) => {
    const ball = await openBall(thread);
    const before = await pictureOf(ball);
    await ball.page.evaluate(() => globalThis.ball.loseTheChip());
    const happened = await gather(
      ball,
      (all) => noticesIn(all).length === 2 && 'drawn' in (all.at(-1) ?? {}),
    );
    expect(noticesIn(happened)).toMatchObject([{ chip: 'lost' }, { chip: 'open' }]);
    expect(sameBytes(await pictureOf(ball), before)).toBe(true);
  });
});

test.for(THREADS)(
  'the lit ball comes back the same after the graphics process of the browser broke down, drawn from the %s',
  { timeout: 2 * PATIENCE },
  async (thread) => {
    const own = await startBrowser(REPOSITORY);
    try {
      const ball = await openBall(thread, own);
      const before = await pictureOf(ball);
      await own.breakDown();
      // The browser itself complains of what it has lost. Some pictures may still come from a worker that is given up.
      const happened = await gather(ball, (all) => drawnIn(sinceOpen(all)).length > 20, { isBroken: true });
      expect(noticesIn(happened)).toMatchObject([{ chip: 'lost' }, { chip: 'open' }]);
      expect(sameBytes(await ball.page.screenshot(), before)).toBe(true);
    } finally {
      await own.close();
    }
  },
);

describe('the thread that draws', { timeout: PATIENCE }, () => {
  /** For how long something keeps the page busy, in milliseconds. */
  const HELD = 1_000;

  test.for([
    { thread: 'worker', least: 0, most: HELD / 2 },
    { thread: 'page', least: HELD, most: 2 * HELD },
  ] as const)(
    'leaves a gap of $least to $most ms from the $thread, when the page is held for a second',
    async ({ thread, least, most }) => {
      const ball = await openBall(thread);
      await pictureOf(ball);
      const during = await ball.page.evaluate((held) => {
        const end = performance.now() + held;
        while (performance.now() < end);
        return globalThis.ball.whatHappened();
      }, HELD);
      const after = await gather(ball, (all) => drawnIn(all).length > 1);
      const drawn = drawnIn([...during, ...after]);
      const longest = Math.max(...drawn.slice(1).map((now, before) => now - (drawn[before] ?? now)));
      console.log(`Drawn from the ${thread}, with the page held for ${HELD} ms: ${Math.round(longest)} ms`);
      expect(longest).toBeGreaterThan(least);
      expect(longest).toBeLessThan(most);
    },
  );
});

describe('the timers', { timeout: PATIENCE }, () => {
  test('time each pass, and the whole picture', async () => {
    const happened = await gather(await openBall('worker'), (all) => timesIn(all).length > 2);
    for (const { whole, passes } of timesIn(happened)) {
      expect(Object.keys(passes)).toEqual(['ball', 'tone']);
      for (const pass of Object.values(passes)) expect(pass).toBeGreaterThan(0);
      expect(whole).toBeGreaterThanOrEqual(Math.max(...Object.values(passes)));
    }
  });

  test('are told of when the browser has none, and the picture is the same', async () => {
    const ball = await openBall('page', browser, () => {
      GPUSupportedFeatures.prototype.has = () => false;
    });
    const happened = await gather(ball, (all) => drawnIn(all).length > 9);
    expect(noticesIn(happened)).toMatchObject([{ chip: 'open', about: { hasTimer: false } }]);
    expect(timesIn(happened)).toEqual([]);
    expect(sameBytes(await pictureOf(ball), await pictureOf(await openBall('page')))).toBe(true);
  });
});

test('a machine with no graphics chip is told so', { timeout: PATIENCE }, async () => {
  const { page } = await openBall('page', browser, () => {
    GPU.prototype.requestAdapter = async () => null;
  });
  await expect
    .poll(() => page.evaluate(() => globalThis.ball.whatHappened()))
    .toEqual([
      { chip: 'missing', why: 'This browser offers WebGPU, and found no graphics chip to run it on.' },
    ]);
});

async function openBall(thread: Thread, from = browser, first?: () => void): Promise<OpenPage> {
  const ball = await from.open(`tests/gpu/ball/index.html?thread=${thread}`, WINDOW, first);
  open.push(ball);
  return ball;
}

/** What the page looks like, once the ball is on it. */
async function pictureOf(ball: OpenPage): Promise<Buffer> {
  await gather(ball, (all) => drawnIn(all).length > 1);
  return ball.page.screenshot();
}

/** Gathers what happens on the page until there is enough of it. A fault there fails the test at once. */
async function gather(
  ball: OpenPage,
  isEnough: (all: readonly Happened[]) => boolean,
  { isBroken = false } = {},
): Promise<Happened[]> {
  const all: Happened[] = [];
  for (const end = performance.now() + PATIENCE / 2; !isEnough(all); ) {
    all.push(...(await ball.page.evaluate(() => globalThis.ball.whatHappened())));
    const wrong = noticesIn(all).filter(({ chip }) => chip === 'misused' || chip === 'missing');
    expect([...(isBroken ? [] : ball.faults), ...wrong]).toEqual([]);
    if (performance.now() > end) throw new Error(`The page told only this: ${JSON.stringify(all)}`);
  }
  return all;
}

/** What happened since a chip was last told to be open. */
function sinceOpen(all: readonly Happened[]): readonly Happened[] {
  const at = all.findLastIndex((one) => 'chip' in one && one.chip === 'open');
  return at < 0 ? [] : all.slice(at);
}

function noticesIn(all: readonly Happened[]): ChipNotice[] {
  return all.filter((one) => 'chip' in one);
}

function drawnIn(all: readonly Happened[]): number[] {
  return all.flatMap((one) => ('drawn' in one ? one.drawn : []));
}

function timesIn(all: readonly Happened[]) {
  return all.flatMap((one) => ('timed' in one ? one.timed : []));
}

/** Whether two pictures are the same to the last bit. A test that fails on this prints no picture. */
function sameBytes(one: Buffer, other: Buffer): boolean {
  return one.equals(other);
}
