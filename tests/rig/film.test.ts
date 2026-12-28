import { afterEach, describe, expect, test, vi } from 'vitest';
import { type Filming, film } from '../../apps/rig/film.ts';
import { shown, smoothnessOf, stepsIn } from '../../apps/rig/pictures.ts';
import type { Pass } from '../../engine/gpu/passes.ts';
import { randomWholes } from '../random.ts';
import { type Pretend, pretendLaptop, screenOf, type Truth } from './pretend.ts';

/** From one refresh of an ordinary screen to the next. */
const REFRESH = 1000 / 60;

afterEach(() => vi.unstubAllGlobals());

/** Films so many pictures of some passes on a made-up laptop. */
function filmed(laptop: Pretend, pictures: number, more: Partial<Filming> = {}) {
  const passes = more.passes ?? [pass('work')];
  return laptop.live(film(laptop.bench, { passes, enough: (drawn) => drawn >= pictures, ...more }));
}

function pass(name: string): Pass {
  return { name, onto: () => ({ colorAttachments: [] }), draw() {} };
}

test('a laptop that keeps up shows a picture at every refresh, and each pass has the time that it took', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: (name) => (name === 'work' ? 8 : 2.5) });
  const pictures = await filmed(laptop, 100, { passes: [pass('work'), pass('ink')] });
  expect(pictures).toHaveLength(100);
  for (const { chip, leftOut } of pictures) {
    expect(leftOut).toBe(0);
    expect(chip?.whole).toBeCloseTo(10.5, 5);
    expect(chip?.passes.work).toBeCloseTo(8, 5);
    expect(chip?.passes.ink).toBeCloseTo(2.5, 5);
  }
  const { punctual, interval, gaps } = smoothnessOf(pictures, laptop.bench.rhythm);
  expect(punctual).toBe(100);
  expect(interval.most).toBeCloseTo(REFRESH, 5);
  expect(gaps).toEqual([]);
});

describe('on many laptops that do not keep up', () => {
  /** Films a laptop with a random chip, whose thread is sometimes stalled. Gives what the rig says and what is true. */
  async function compared(random: ReturnType<typeof randomWholes>, stall: number) {
    const slow = random(2, 40);
    const truth: Truth = { refresh: REFRESH, works: () => random(1, 1000 * slow) / 1000 + 0.0003 };
    const laptop = pretendLaptop(truth);
    const pictures = await filmed(laptop, 80, {
      before: () => laptop.spend(random(0, 9) === 0 ? random(0, 1 + stall) + 0.0007 : 0.4),
    });
    vi.unstubAllGlobals();
    const turns = (instants: Iterable<number>) => [...instants].map((at) => Math.round(at / REFRESH));
    return {
      said: turns(new Set(shown(pictures, laptop.bench.rhythm).map(({ at }) => at))),
      seen: turns(screenOf(laptop.made, REFRESH)),
    };
  }

  test('each picture is said to be shown when the screen shows it', async () => {
    const random = randomWholes(5n);
    for (let round = 0; round < 60; round += 1) {
      const { said, seen } = await compared(random, 0);
      expect(said, `round ${round}`).toEqual(seen);
    }
  });

  test('and never before that, where the thread is stalled and hears of its chip too late', async () => {
    const random = randomWholes(6n);
    let late = 0;
    for (let round = 0; round < 60; round += 1) {
      const { said, seen } = await compared(random, 3 * REFRESH);
      expect(said, `round ${round}`).toHaveLength(seen.length);
      for (const [at, turn] of said.entries()) {
        expect(turn, `round ${round}, picture ${at}`).toBeGreaterThanOrEqual(seen[at] ?? 0);
        if (turn > (seen[at] ?? 0)) late += 1;
      }
    }
    // It happens, and it is rare.
    expect(late).toBeGreaterThan(0);
    expect(late).toBeLessThan(0.05 * 60 * 80);
  });
});

test('no moment of the chip counts for two pictures, where it starts on one before the last is done', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 20, overlap: 6, hears: 3 });
  const pictures = await filmed(laptop, 60);
  // The next picture nearly always waits already. By its own stamps it then took 6 ms more.
  const { made } = laptop;
  expect(made.filter(({ sent }, at) => sent < (made[at - 1]?.done ?? 0) - 6).length).toBeGreaterThan(40);
  for (const { chip } of pictures) expect(chip?.whole).toBeCloseTo(20, 5);
});

test('a screen of 120 refreshes a second gets 60 pictures', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH / 2, works: () => 6 });
  const rhythm = { refresh: REFRESH / 2, every: 2 };
  const pictures = await laptop.live(
    film({ ...laptop.bench, rhythm }, { passes: [pass('work')], enough: (drawn) => drawn >= 50 }),
  );
  for (const step of stepsIn(pictures.map(({ refresh }) => refresh))) expect(step).toBeCloseTo(REFRESH, 5);
  expect(smoothnessOf(pictures, rhythm)).toMatchObject({ punctual: 100, causes: { engine: 0, system: 0 } });
});

test('a chip that is too slow is given no more than waits for it, and what was left out is counted', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 2.5 * REFRESH });
  const pictures = await filmed(laptop, 40);
  const { made } = laptop;
  for (const [at, { sent }] of made.entries()) {
    expect(made.slice(0, at).filter(({ done }) => done > sent).length).toBeLessThan(2);
  }
  const [first, last] = [pictures[0]?.refresh ?? 0, pictures.at(-1)?.refresh ?? 0];
  const leftOut = pictures.reduce((sum, picture) => sum + picture.leftOut, 0);
  expect(leftOut + pictures.length).toBe(Math.round((last - first) / REFRESH) + 1);
});

test('the pictures of the warm-up are drawn, and not given back', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: (_, picture) => (picture < 10 ? 60 : 5) });
  const numbers: number[] = [];
  const pictures = await filmed(laptop, 20, { warm: 10, before: (picture) => numbers.push(picture) });
  expect(laptop.made).toHaveLength(30);
  expect(numbers).toEqual(Array.from({ length: 30 }, (_, at) => at - 10));
  expect(pictures).toHaveLength(20);
  for (const { chip } of pictures) expect(chip?.whole).toBeCloseTo(5, 5);
});

test('without a timer on the chip no picture has a time', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 5, hasTimer: false });
  const pictures = await filmed(laptop, 5);
  expect(pictures).toHaveLength(5);
  for (const picture of pictures) expect(picture).not.toHaveProperty('chip');
});

test('what the engine does for a picture is written down by its name', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 5 });
  const pictures = await filmed(laptop, 5, {
    before(picture, doing) {
      doing('thinking', () => laptop.spend(picture));
      doing('thinking', () => laptop.spend(1));
    },
  });
  expect(pictures.map(({ doings }) => doings.thinking)).toEqual([1, 2, 3, 4, 5]);
});

test('a chip that is lost ends the film, and nothing goes on drawing', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 5 });
  laptop.at(200, laptop.loseChip);
  await expect(filmed(laptop, 1000)).rejects.toThrow('The chip was lost. It is gone.');
  expect(laptop.isAsked()).toBe(false);
});

test('a fault in the drawing of one picture ends the film with its words', async () => {
  const laptop = pretendLaptop({ refresh: REFRESH, works: () => 5 });
  const film = filmed(laptop, 1000, {
    before(picture) {
      if (picture === 7) throw new Error('Picture 7 cannot be drawn.');
    },
  });
  await expect(film).rejects.toThrow('Picture 7 cannot be drawn.');
  expect(laptop.isAsked()).toBe(false);
});
