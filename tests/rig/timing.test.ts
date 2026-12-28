import { afterEach, expect, test, vi } from 'vitest';
import { again, timeOne } from '../../apps/rig/timing.ts';
import { randomWholes } from '../random.ts';
import { pretendLaptop, type Truth } from './pretend.ts';

const REFRESH = 1000 / 60;
const BY_THREAD = 'ms by the clock of the thread, with the chip kept busy';

afterEach(() => vi.unstubAllGlobals());

/** Times a pass on a made-up laptop, and says how long the trial took there. */
async function timed(truth: Omit<Truth, 'refresh'>) {
  const laptop = pretendLaptop({ refresh: REFRESH, ...truth });
  const work = again((name) => ({ name, onto: () => ({ colorAttachments: [] }), draw() {} }), 'gas');
  const took = await laptop.live(timeOne(laptop.bench, work));
  return { took, lasted: performance.now() };
}

test('the time of one pass is found, whether it is long or short', async () => {
  const random = randomWholes(7n);
  for (const longest of [200, 2_000, 30_000]) {
    for (let round = 0; round < 10; round += 1) {
      const ms = random(40, longest) / 1000;
      const { took } = await timed({ works: () => ms, hears: 0.4 });
      expect(took.ms?.middle).toBeCloseTo(ms, 5);
      expect(took.ms?.p95).toBeCloseTo(ms, 5);
      expect(took.also[BY_THREAD]).toBeGreaterThan(0.999 * ms);
      expect(took.also[BY_THREAD]).toBeLessThan(1.1 * ms + 0.05);
      vi.unstubAllGlobals();
    }
  }
});

test('the slowest pictures count, and not only the ones in the middle', async () => {
  const { took } = await timed({ works: (_, picture) => (picture % 10 === 0 ? 5 : 2) });
  expect(took.ms?.middle).toBeCloseTo(2, 5);
  expect(took.ms?.p95).toBeCloseTo(5, 5);
});

test('a slow laptop is let go after some seconds, with fewer pictures', async () => {
  const { took, lasted } = await timed({ works: () => 400 });
  expect(took.ms).toMatchObject({ count: 20 });
  expect(took.ms?.p95).toBeCloseTo(400, 5);
  expect(lasted).toBeLessThan(25_000);
});

test('without a timer there is no number, and the clock of the thread is still told', async () => {
  const { took } = await timed({ works: () => 2, hasTimer: false });
  expect(took).not.toHaveProperty('ms');
  expect(took.also[BY_THREAD]).toBeCloseTo(2, 1);
});

test.for([
  { what: 'counts in ticks that nobody turned into nanoseconds', timerSays: (ms: number) => ms / 41.67 },
  { what: 'counts far too fast', timerSays: (ms: number) => ms * 24 },
  { what: 'stands still', timerSays: () => 0 },
])('a timer that $what gives no number', async ({ timerSays }) => {
  await expect(timed({ works: () => 2, timerSays })).rejects.toThrow(
    /^The timer of the chip says .* One of the two is wrong, so no number is given\.$/,
  );
});

test('a timer that runs backwards gives no number', async () => {
  await expect(timed({ works: () => 2, timerSays: (ms) => 1e6 - ms })).rejects.toThrow(
    'The timer of the chip told a time for 0 of 150 pictures only.',
  );
});

test('a chip that leaves out what is drawn over gives no number', async () => {
  await expect(timed({ works: (name) => (name === 'gas 1' ? 4 : 0.001) })).rejects.toThrow(
    /^Most passes took .* The chip has left some of them out, so no number is given\.$/,
  );
});
