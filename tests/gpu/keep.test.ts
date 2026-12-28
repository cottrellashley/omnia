import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type ChipNotice, keepChip } from '../../engine/gpu/keep.ts';

/*
 * What the page is told of a chip that fails, and how often another is asked for. The browser is made up. It has a chip
 * to give when a test says so, and its time is made up as well, so that a minute of it is over at once.
 */

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function madeUp() {
  const alive = new Set<() => void>();
  const browser = {
    hasChip: true,
    /** How often it was asked for a chip. */
    asked: 0,
    alive,
    /** Takes away every chip that it gave. The engine hears of it so many milliseconds later. */
    breakDown(heardAfter: number) {
      for (const go of alive) setTimeout(go, heardAfter);
      alive.clear();
    },
  };
  const requestDevice = async () => {
    const { promise: lost, resolve } = Promise.withResolvers<{ message: string }>();
    const go = () => resolve({ message: 'It is gone.' });
    alive.add(go);
    const destroy = () => {
      alive.delete(go);
      go();
    };
    const createBuffer = () => ({ getMappedRange: () => new ArrayBuffer(8) });
    return { lost, destroy, addEventListener() {}, createBuffer };
  };
  const requestAdapter = async () => {
    browser.asked += 1;
    return browser.hasChip ? { info: {}, features: new Set(), limits: {}, requestDevice } : null;
  };
  vi.stubGlobal('GPUBufferUsage', { MAP_WRITE: 1, COPY_SRC: 2 });
  vi.stubGlobal('navigator', { gpu: { requestAdapter } });
  return browser;
}

/** Keeps a chip, and writes down what the page is told of it. */
function keepOne(build: () => Promise<string> = async () => 'a picture') {
  const told: ChipNotice['chip'][] = [];
  return { kept: keepChip(build, ({ chip }) => told.push(chip)), told };
}

const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

test('a first chip that fails for a moment is asked for again, and there is a picture', async () => {
  const browser = madeUp();
  browser.hasChip = false;
  const { kept, told } = keepOne();
  await pass(20);
  expect(told).toEqual(['missing']);
  browser.hasChip = true;
  await pass(1_000);
  expect(told).toEqual(['missing', 'open']);
  expect(kept.built).toBe('a picture');
});

test('a machine without a chip is told so at once, and only once', async () => {
  madeUp().hasChip = false;
  const { told } = keepOne();
  await pass(1);
  expect(told).toEqual(['missing']);
  await pass(60_000);
  expect(told).toEqual(['missing']);
});

test('a chip that comes back within a second is told as lost and then as open', async () => {
  const browser = madeUp();
  const { told } = keepOne();
  await pass(100);
  browser.hasChip = false;
  browser.breakDown(0);
  await pass(700);
  browser.hasChip = true;
  await pass(2_000);
  expect(told).toEqual(['open', 'lost', 'open']);
});

test('where no other comes for some seconds the page is told, and told again when one does', async () => {
  const browser = madeUp();
  const { kept, told } = keepOne();
  await pass(100);
  browser.hasChip = false;
  browser.breakDown(0);
  await pass(60_000);
  expect(told).toEqual(['open', 'lost', 'missing']);
  browser.hasChip = true;
  await pass(2_000);
  expect(told).toEqual(['open', 'lost', 'missing', 'open']);
  expect(kept.built).toBe('a picture');
});

describe('a build that fails', () => {
  test.for([0, 50])(
    'because its chip was lost is told as a loss, with word of it %i ms later',
    async (heardAfter) => {
      const browser = madeUp();
      let builds = 0;
      const { kept, told } = keepOne(async () => {
        builds += 1;
        if (builds > 1) return 'a picture';
        browser.breakDown(heardAfter);
        throw new Error('A valid external Instance reference no longer exists.');
      });
      await pass(2_000);
      expect(told).toEqual(['lost', 'open']);
      expect(kept.built).toBe('a picture');
    },
  );

  test('on a sound chip is told as a mistake of the engine, once', async () => {
    madeUp();
    const { kept, told } = keepOne(async () => {
      throw new Error('This is no shader.');
    });
    await pass(60_000);
    expect(told).toEqual(['misused']);
    expect(kept.built).toBeUndefined();
  });
});

test.for([
  { when: 'before there is a chip', hasOne: false },
  { when: 'while another one is awaited', hasOne: true },
])('once it is closed $when, nothing more is asked for or told, and no chip is left', async ({ hasOne }) => {
  const browser = madeUp();
  browser.hasChip = hasOne;
  const { kept, told } = keepOne();
  await pass(100);
  browser.hasChip = false;
  browser.breakDown(0);
  await pass(10_000);
  kept.close();
  const [asked, before] = [browser.asked, [...told]];
  browser.hasChip = true;
  await pass(60_000);
  expect([browser.asked, told, browser.alive.size]).toEqual([asked, before, 0]);
});
