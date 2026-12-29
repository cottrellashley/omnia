import { afterEach, describe, expect, test, vi } from 'vitest';
import { film } from '../../apps/rig/film.ts';
import { spreadOf } from '../../apps/rig/spread.ts';
import { again, timeOne, timeScene, timesToFill } from '../../apps/rig/timing.ts';
import type { Pass } from '../../engine/gpu/passes.ts';
import { randomWholes } from '../random.ts';
import { type Governor, pretendLaptop, type Truth } from './pretend.ts';

const REFRESH = 1000 / 60;
const BY_THREAD = 'ms by the clock of the thread';

afterEach(() => vi.unstubAllGlobals());

function pass(name: string): Pass {
  return { name, onto: () => ({ colorAttachments: [] }), draw() {} };
}

/** Times a pass on a made-up laptop, and says how long the trial took there. */
async function timed(truth: Omit<Truth, 'refresh'>) {
  const laptop = pretendLaptop({ refresh: REFRESH, ...truth });
  const took = await laptop.live(timeOne(laptop.bench, again(pass('gas'))));
  return { took, lasted: performance.now() };
}

test('the time of one pass is found, whether it is long or short', async () => {
  const random = randomWholes(7n);
  for (const longest of [200, 2_000, 30_000]) {
    for (let round = 0; round < 5; round += 1) {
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

test('the slowest loads count, and not only the ones in the middle', async () => {
  const { took } = await timed({ works: (_, load) => (load % 10 === 0 ? 5 : 2) });
  expect(took.ms?.middle).toBeCloseTo(2, 5);
  expect(took.ms?.p95).toBeCloseTo(5, 5);
});

test('a slow laptop is let go after some seconds, with fewer loads', async () => {
  const { took, lasted } = await timed({ works: () => 400 });
  expect(took.ms?.count).toBeGreaterThanOrEqual(20);
  expect(took.ms?.p95).toBeCloseTo(400, 5);
  expect(lasted).toBeLessThan(25_000);
});

test('a chip that is never twice the same is let go as well', async () => {
  const works = () => (Math.floor(performance.now() / 130) % 2 === 0 ? 1 : 5);
  const laptop = pretendLaptop({ refresh: REFRESH, works });
  await laptop.live(timeOne(laptop.bench, again(pass('gas')))).catch(() => {});
  expect(performance.now()).toBeLessThan(15_000);
});

test('a tiny run does each piece of work once, and times two loads of it', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 2 });
  const [bench, work] = [{ ...laptop.bench, isTiny: true }, pass('gas')];
  const { ms } = await laptop.live(timeOne(bench, again(work)));
  expect(ms).toMatchObject({ count: 2, middle: expect.closeTo(2, 5) });
  await laptop.live(timeScene(bench, [work], () => {}));
  expect(laptop.made.length).toBeLessThan(20);
  expect(Math.max(...laptop.made.map(({ worked }) => worked))).toBe(2);
});

test('the chip has nothing left to do when the timing ends', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 2 });
  await laptop.live(timeOne(laptop.bench, again(pass('gas'))));
  expect(laptop.made.at(-1)?.done).toBeLessThanOrEqual(performance.now());
});

test('a chip is asked for few timers, however often the thread is held up', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 0.3, hears: 1 });
  let sets = 0;
  Object.assign(laptop.bench.chip.device, {
    createQuerySet() {
      sets += 1;
      return new Map();
    },
  });
  for (let at = 50; at < 9000; at += 450) laptop.at(at, () => laptop.spend(150));
  await laptop.live(timeOne(laptop.bench, again(pass('gas')))).catch(() => {});
  expect(sets).toBeGreaterThan(1);
  expect(sets).toBeLessThan(10);
});

test('a chip that grows slower while it is timed is seen to', async () => {
  const { took } = await timed({ works: (_, load) => (load < 80 ? 1 : load < 170 ? 2 : 3) });
  expect(took.ms?.middle).toBeCloseTo(2, 5);
  expect(took.also['ms when the timing began']).toBeCloseTo(1, 5);
  expect(took.also['ms when the timing ended']).toBeCloseTo(3, 5);
});

test('no moment counts for two loads, where the chip starts on one before the last is done', async () => {
  const { took } = await timed({ works: () => 2, overlap: 5 });
  expect(took.ms?.middle).toBeCloseTo(2, 5);
  expect(took.ms?.most).toBeCloseTo(2, 5);
});

test.for([10, 25, 50])('a thread may hear of several loads at once, every %i ms', async (hearsEvery) => {
  const { took } = await timed({ works: () => 2, hearsEvery });
  expect(took.ms?.p95).toBeCloseTo(2, 5);
  expect(took.also[BY_THREAD]).toBeGreaterThan(1.8);
  expect(took.also[BY_THREAD]).toBeLessThan(2.2);
});

test('a chip that works for another program as well gives no number, unless that is next to nothing', async () => {
  await expect(timed({ works: () => 2, lends: 5 })).rejects.toThrow(
    /^Again and again the chip had nothing to do, or it worked for another program: before \d+ of \d+ loads, for 5\.0 ms in the middle case, where a load takes it 16\.0 ms\. .* no number is given\.$/,
  );
  const { took } = await timed({ works: () => 2, lends: 2 });
  expect(took.ms?.p95).toBeCloseTo(2, 5);
});

test('a chip that is lost ends the timing at once', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 2 });
  laptop.at(2000, laptop.loseChip);
  await expect(laptop.live(timeOne(laptop.bench, again(pass('gas'))))).rejects.toThrow(
    'The chip was lost. It is gone.',
  );
  expect(performance.now()).toBeLessThan(2100);
});

test('a chip that is left with nothing to do again and again gives no number', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 2 });
  let times = 0;
  const holdUp = () => {
    times += 1;
    laptop.spend(100);
  };
  for (let at = 0; at < 30_000; at += 700) laptop.at(at, holdUp);
  const why = await laptop.live(timeOne(laptop.bench, again(pass('gas')))).catch(({ message }) => message);
  expect(why).toMatch(/^Again and again the chip had nothing to do, .* and no number is given\.$/);
  expect(why).toContain(`: before ${times} of `);
  expect(why).toContain('for 28.0 ms in the middle case, where a load takes it 32.0 ms.');
});

test('a pass onto the screen always has a whole screen to fill, also where nothing is shown', async () => {
  const seen = new Set<string>();
  const ink: Pass = {
    ...pass('ink'),
    onto(screen) {
      seen.add(JSON.stringify(screen));
      return { colorAttachments: [] };
    },
  };
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 2 });
  await laptop.live(timeOne(laptop.bench, again(ink)));
  expect([...seen]).toEqual(['{"size":[320,200],"format":"bgra8unorm"}']);
});

test('without a timer there is no number, and the clock of the thread is still told', async () => {
  const { took, lasted } = await timed({ works: () => 2, hasTimer: false });
  expect(took).not.toHaveProperty('ms');
  expect(took.also[BY_THREAD]).toBeCloseTo(2, 1);
  expect(lasted).toBeLessThan(3000);
});

test.for([
  { what: 'counts in ticks that nobody turned into nanoseconds', timerSays: (ms: number) => ms / 41.67 },
  { what: 'counts far too fast', timerSays: (ms: number) => ms * 24 },
  // One family of chips counts in steps of 83.33 nanoseconds and another in steps of 52.08, and they are easily mixed up.
  { what: 'is taken for a faster one', timerSays: (ms: number) => ms * (52.08 / 83.33) },
  { what: 'is taken for a slower one', timerSays: (ms: number) => ms * (83.33 / 52.08) },
])('a timer that $what gives no number', async ({ timerSays }) => {
  await expect(timed({ works: () => 2, timerSays })).rejects.toThrow(
    /^The timer of the chip says .* One of the two is wrong, so no number is given\.$/,
  );
});

// An instant that was there already in the last picture is taken for one that nobody wrote down.
test.each([
  { what: 'runs backwards', timerSays: (ms: number) => 1e6 - ms },
  { what: 'stands still', timerSays: () => 0 },
])('a timer that $what tells too few times to give a number', async ({ timerSays }) => {
  await expect(timed({ works: () => 2, timerSays })).rejects.toThrow(
    /^The timer of the chip told a time for \d of \d+ loads only\.$/,
  );
});

test('a timer that starts anew now and then gives the right number, or none', async () => {
  const told: number[] = [];
  for (const every of [20, 66, 134, 165, 1000, 5000]) {
    const timerSays = (ms: number) => ms % every;
    const tried = await timed({ works: () => 2, lends: 1, timerSays }).catch(() => undefined);
    vi.unstubAllGlobals();
    if (tried === undefined) continue;
    told.push(every);
    expect(tried.took.ms).toMatchObject({ middle: expect.closeTo(2, 5), p95: expect.closeTo(2, 5) });
  }
  expect(told).toEqual([134, 165, 1000, 5000]);
});

test('a chip that leaves out what is drawn over gives no number', async () => {
  await expect(timed({ works: (name) => (name === 'gas 1' ? 4 : 0.001) })).rejects.toThrow(
    /^Most passes took .* The chip has left some of them out, so no number is given\.$/,
  );
});

/** Ways in which a chip may set its speed. No browser tells which of them a real one has. */
const GOVERNORS: readonly (Governor & { readonly what: string })[] = [
  {
    what: 'speeds up when it is nearly always busy, and slows down when it rests a good deal',
    ...{ every: 20, over: 50, least: 0.3 },
    next: (speed, busy) => (busy > 0.9 ? 1.25 * speed : busy < 0.7 ? speed / 1.25 : speed),
  },
  {
    what: 'aims to be busy for 85 of every hundred moments',
    ...{ every: 10, over: 30, least: 0.3 },
    next: (speed, busy) => (busy > 0.99 ? 1.3 * speed : (speed * busy) / 0.85),
  },
  {
    what: 'takes a second to reach its full speed',
    ...{ every: 100, over: 200, least: 0.3 },
    next: (speed, busy) => (busy > 0.9 ? 1.15 * speed : busy < 0.6 ? speed / 1.3 : speed),
  },
];

describe.for(GOVERNORS)('a chip that $what', ({ what: _, ...governor }) => {
  test('is timed at its full speed', async () => {
    const random = randomWholes(9n);
    for (const longest of [400, 3_000, 30_000]) {
      for (let round = 0; round < 5; round += 1) {
        const [ms, hears] = [random(200, longest) / 1000, random(2, 300) / 10];
        const { took } = await timed({ works: () => ms, hears, governor });
        expect(took.ms?.p95, `${ms} ms, heard of after ${hears}`).toBeCloseTo(ms, 5);
        vi.unstubAllGlobals();
      }
    }
  });

  test('is given as much work as it does in some time at its full speed', async () => {
    for (let instant = 0; instant < 3000; instant += 200) {
      const laptop = pretendLaptop({ refresh: REFRESH, works: () => 0.45, hears: 1, governor });
      laptop.at(instant, () => laptop.spend(400));
      const times = await laptop.live(timesToFill(laptop.bench, again(pass('gas')), 13.5));
      expect(times, `held up after ${instant} ms`).toBe(30);
      vi.unstubAllGlobals();
    }
  });

  test('is timed at its full speed by the clock of the thread, where it has no timer', async () => {
    const { took } = await timed({ works: () => 2, hears: 1, governor, hasTimer: false });
    expect(took.also[BY_THREAD]).toBeCloseTo(2, 5);
  });

  test('is timed at its full speed also where the thread is held up at some moment', async () => {
    for (const length of [40, 400]) {
      for (let instant = 50; instant < 5000; instant += 345) {
        const laptop = pretendLaptop({ refresh: REFRESH, works: () => 0.8, hears: 1, governor });
        laptop.at(instant, () => laptop.spend(length));
        const { ms } = await laptop.live(timeOne(laptop.bench, again(pass('gas'))));
        expect(ms?.p95, `held up for ${length} ms after ${instant}`).toBeCloseTo(0.8, 5);
        vi.unstubAllGlobals();
      }
    }
  });

  test('is timed at its full speed also where the thread is held up all the time, and never for long', async () => {
    const laptop = pretendLaptop({ refresh: REFRESH, works: () => 0.8, hears: 1, governor });
    for (let at = 50; at < 9000; at += 90) laptop.at(at, () => laptop.spend(30));
    const { ms } = await laptop.live(timeOne(laptop.bench, again(pass('gas'))));
    expect(ms).toMatchObject({ count: 150, p95: expect.closeTo(0.8, 5) });
  });

  test('is timed at its full speed at each view of a scene, also where the thread is held up', async () => {
    for (let instant = 50; instant < 6000; instant += 245) {
      let share = 0;
      const works = () => 0.5 + 0.5 * share;
      const laptop = pretendLaptop({ refresh: REFRESH, works, hears: 1, governor });
      laptop.at(instant, () => laptop.spend(400));
      const needed = await laptop.live(
        timeScene(laptop.bench, [pass('surfaces'), pass('gas')], (at) => {
          share = at;
        }),
      );
      expect(needed?.count, `held up after ${instant} ms`).toBeGreaterThanOrEqual(160);
      expect(needed?.most, `held up after ${instant} ms`).toBeCloseTo(1 + 15 / 16, 5);
      vi.unstubAllGlobals();
    }
  });

  test('takes longer over pictures with room to spare than it needs, and what it needs is told', async () => {
    const passes = [pass('surfaces'), pass('gas'), pass('ink')];
    /** The surfaces have more to do the further the eye is along the way. */
    let share = 0;
    const works = (name: string) =>
      name.startsWith('surfaces') ? 1 + 4 * share : /gas/.test(name) ? 0.7 : 0.2;
    const laptop = pretendLaptop({ refresh: REFRESH, works, hears: 1, governor });
    const { needed, ridden } = await laptop.live(
      (async () => {
        const ridden = await film(laptop.bench, {
          passes,
          warm: 60,
          enough: (drawn) => drawn >= 200,
          before(picture) {
            share = Math.max(0, picture) / 200;
          },
        });
        const needed = await timeScene(laptop.bench, passes, (at) => {
          share = at;
        });
        return { needed, ridden };
      })(),
    );
    const views = Array.from({ length: 8 }, (_, at) => 1.9 + 4 * ((at + 0.5) / 8));
    expect(needed?.count).toBeGreaterThanOrEqual(160);
    expect(needed?.middle).toBeCloseTo(views[3] ?? 0, 5);
    expect(needed?.p95).toBeCloseTo(views[7] ?? 0, 5);
    expect(needed?.most).toBeCloseTo(views[7] ?? 0, 5);
    // The timer alone would say that this chip has hardly any room, and it has a great deal.
    const asItWent = spreadOf(ridden.flatMap(({ chip }) => (chip ? [chip.whole] : [])));
    expect(asItWent.middle).toBeGreaterThan(2 * (needed?.middle ?? 0));
  });
});

describe('a scene', () => {
  const passes = [pass('surfaces'), pass('gas'), pass('ink')];

  /** Times a scene on a made-up laptop, and says at which shares of the way the eye looked. */
  async function looked(truth: Omit<Truth, 'refresh'>) {
    const laptop = pretendLaptop({ refresh: REFRESH, ...truth });
    const shares: number[] = [];
    const needed = await laptop.live(timeScene(laptop.bench, passes, (share) => shares.push(share)));
    return { needed, shares, lasted: performance.now() };
  }

  test('is timed at views spread evenly along the way through it', async () => {
    const { shares } = await looked({ works: () => 2 });
    expect(shares.toSorted()).toEqual([1, 3, 5, 7, 9, 11, 13, 15].map((part) => part / 16));
  });

  test('is timed at a few views on a slow laptop, which still lie all along the way', async () => {
    const { needed, shares, lasted } = await looked({ works: () => 200 });
    expect(needed?.p95).toBeCloseTo(600, 5);
    expect(shares.length).toBeLessThan(8);
    expect(Math.min(...shares)).toBeLessThan(0.25);
    expect(Math.max(...shares)).toBeGreaterThan(0.75);
    expect(lasted).toBeLessThan(30_000);
  });

  test('may have one pass that takes nearly all of the time', async () => {
    const { needed } = await looked({ works: (name) => (name.startsWith('gas') ? 6 : 0.1) });
    expect(needed?.p95).toBeCloseTo(6.2, 5);
  });

  test('has no time without a timer on the chip', async () => {
    const { needed } = await looked({ works: () => 2, hasTimer: false });
    expect(needed).toBeUndefined();
  });

  test('of which the chip leaves out what is drawn over gives no number', async () => {
    const works = (name: string) => (/ 1$/.test(name) ? 4 : 0.001);
    await expect(looked({ works })).rejects.toThrow(
      'The chip has left some of them out, so no number is given.',
    );
  });
});
