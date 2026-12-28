import { expect, test } from 'vitest';
import { type Drawn, type Gap, shown, smoothnessOf } from '../../apps/rig/pictures.ts';

const REFRESH = 1000 / 60;
const RHYTHM = { refresh: REFRESH, every: 1 };

/** What a picture went through, where it is not the ordinary: 1 ms in the thread and 5 ms on the chip, at once. */
interface Unlike {
  /** So many milliseconds passed before the thread took it up. */
  readonly late?: number;
  readonly thinking?: number;
  readonly chip?: number;
  readonly leftOut?: number;
}

/** A picture that was drawn for a refresh, which is given by its count. */
function pictureFor(turn: number, { late = 0, thinking = 1, chip = 5, leftOut = 0 }: Unlike = {}): Drawn {
  const refresh = 7000 + turn * REFRESH;
  const began = refresh + late;
  const sent = began + thinking;
  return {
    ...{ refresh, began, sent, done: sent + chip, leftOut },
    chip: { whole: chip, passes: { surfaces: chip } },
    doings: { thinking },
  };
}

/** Pictures for the refreshes from 0 up to one, without the ones that are left out, and with one that is unlike. */
function pictures(
  turns: number,
  unlike: Readonly<Record<number, Unlike>> = {},
  without: readonly number[] = [],
) {
  return Array.from({ length: turns }, (_, turn) => turn)
    .filter((turn) => !without.includes(turn))
    .map((turn) => pictureFor(turn, unlike[turn]));
}

const times = (refreshes: number) => expect.closeTo(refreshes * REFRESH, 5);

test('pictures that all come in time leave no gap', () => {
  expect(smoothnessOf(pictures(100), RHYTHM)).toEqual({
    punctual: 100,
    interval: { count: 99, middle: times(1), p95: times(1), p99: times(1), most: times(1) },
    asked: { count: 99, middle: times(1), p95: times(1), p99: times(1), most: times(1) },
    causes: { engine: 0, system: 0 },
    gaps: [],
  });
});

test.for<{ what: string; seen: readonly Drawn[]; gap: Partial<Gap> }>([
  {
    what: 'the thread of the engine worked too long',
    seen: pictures(30, { 10: { thinking: 24 } }),
    gap: { ms: times(2), cause: 'engine', doing: { thinking: 24, 'the chip': 5 } },
  },
  {
    what: 'the chip worked too long',
    seen: pictures(30, { 10: { chip: 40 } }, [12]),
    gap: { ms: times(3), cause: 'engine', doing: { thinking: 1, 'the chip': 40 } },
  },
  {
    what: 'the thread and the chip together worked too long, though neither did alone',
    seen: pictures(30, { 10: { thinking: 8, chip: 9 } }),
    gap: { ms: times(2), cause: 'engine', doing: { thinking: 8, 'the chip': 9 } },
  },
  {
    what: 'pictures were left out because the chip was behind',
    seen: pictures(30, { 12: { leftOut: 2 } }, [10, 11]),
    gap: {
      ms: times(3),
      cause: 'engine',
      doing: { 'waiting for the chip': 2 * REFRESH, thinking: 1, 'the chip': 5 },
    },
  },
  {
    what: 'the browser left refreshes out',
    seen: pictures(30, {}, [10, 11, 12]),
    gap: {
      ms: times(4),
      cause: 'system',
      doing: { 'refreshes that the browser left out': 3 * REFRESH, thinking: 1, 'the chip': 5 },
    },
  },
  {
    what: 'something else kept the thread',
    seen: pictures(30, { 10: { late: 15 } }),
    gap: {
      ms: times(2),
      cause: 'system',
      doing: { 'until the thread was free': 15, thinking: 1, 'the chip': 5 },
    },
  },
  {
    // A chip with room to spare slows itself down, until its work and that of the thread seem too long together.
    what: 'the browser left refreshes out while the chip took its time',
    seen: Array.from({ length: 30 }, (_, turn) => turn)
      .filter((turn) => ![10, 11, 12].includes(turn))
      .map((turn) => pictureFor(turn, { chip: 16 })),
    gap: {
      ms: times(4),
      cause: 'system',
      doing: { 'refreshes that the browser left out': 3 * REFRESH, thinking: 1, 'the chip': 16 },
    },
  },
])('a gap says who made it: $what', ({ seen, gap }) => {
  const { gaps, causes } = smoothnessOf(seen, RHYTHM);
  const near = (doing: Gap['doing']) => {
    return Object.fromEntries(Object.entries(doing).map(([name, ms]) => [name, expect.closeTo(ms, 5)]));
  };
  expect(gaps).toMatchObject([{ ...gap, doing: near(gap.doing ?? {}) }]);
  expect(Object.keys(gaps[0]?.doing ?? {})).toEqual(Object.keys(gap.doing ?? {}));
  expect(causes).toEqual({ engine: gap.cause === 'engine' ? 1 : 0, system: gap.cause === 'system' ? 1 : 0 });
});

test('a gap stands at the second in which it ended', () => {
  const { gaps } = smoothnessOf(pictures(200, {}, [120]), RHYTHM);
  expect(gaps.map(({ at }) => at)).toEqual([expect.closeTo(121 / 60, 5)]);
});

test('of many gaps the longest of each cause are told, and all are counted', () => {
  // Every fourth refresh is left out by the browser, and one time two more with it.
  const without = Array.from({ length: 300 }, (_, at) => 4 * at + 2);
  const { gaps, causes } = smoothnessOf(pictures(1200, {}, [...without, 703, 704]), RHYTHM);
  expect(causes).toEqual({ engine: 0, system: 300 });
  expect(gaps).toHaveLength(100);
  expect(Math.max(...gaps.map(({ ms }) => ms))).toEqual(times(4));
  expect(gaps.map(({ at }) => at)).toEqual(gaps.map(({ at }) => at).toSorted((one, other) => one - other));
});

test('a picture that is replaced before the screen takes it is seen with the one that took its place', () => {
  // The thread was so late with the third picture that the fourth was handed over before the next refresh.
  const seen = shown(pictures(6, { 2: { late: REFRESH + 1 }, 3: { late: 3 } }), RHYTHM);
  expect(seen.map(({ turn }) => turn)).toEqual([1, 2, 4, 4, 5, 6]);
});

test('no picture is seen before the soonest that the browser tells of, and the times between them stay', () => {
  const drawn = pictures(40, { 10: { chip: 30 } });
  const [told, untold] = [{ ...RHYTHM, soonest: 3 }, RHYTHM];
  for (const [at, { at: instant }] of shown(drawn, untold).entries()) {
    expect(shown(drawn, told)[at]?.at).toBeCloseTo(instant + 2 * REFRESH, 5);
  }
  expect(smoothnessOf(drawn, told).interval).toEqual(smoothnessOf(drawn, untold).interval);
});

test('a screen that is drawn on at every second refresh is late from the third', () => {
  const fast = { refresh: REFRESH / 2, every: 2 };
  const drawn = Array.from({ length: 50 }, (_, at) => pictureFor(at));
  const late = drawn.map((picture, at) => (at === 20 ? pictureFor(20, { thinking: 8, chip: 2 }) : picture));
  expect(smoothnessOf(drawn, fast)).toMatchObject({ punctual: 100, causes: { engine: 0, system: 0 } });
  expect(smoothnessOf(late, fast)).toMatchObject({ causes: { engine: 0, system: 1 } });
});

test('one picture alone says nothing of the time between two', () => {
  expect(() => smoothnessOf(pictures(1), RHYTHM)).toThrow(
    'Fewer than two pictures were shown, so no time lies between them.',
  );
});
