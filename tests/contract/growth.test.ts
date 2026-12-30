import { describe, expect, test } from 'vitest';
import {
  type Grows,
  type Growth,
  growthInRecipe,
  growthOf,
  largestOf,
  reachAt,
} from '../../contract/growth.ts';
import { andThen, read } from '../../contract/reading.ts';
import { addSpan, compareDates, type ExactDate, spanOfSteps } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { sizeAt } from '../oracles/growth.ts';
import { toNumber } from '../oracles/precise.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { gregorianFrom, RELEASE } from './time/made-up.ts';

const YEAR = 31_556_952n * 10n ** 9n;
/** How long the made-up release lasts, from its first day to its present. */
const WHOLE = inOne(RELEASE.present) - inOne(RELEASE.first);

/** What is rounded off of a size, as a share of it. Between two sizes that lie the whole ruler apart it is the most. */
const HAIR = 1e-13;

const WAYS = ['evenly', 'by doubling', 'with its age', 'in steps'] as const;
/** Some of its sizes go on to the next in ways of their own. */
const EACH_ITS_OWN = 'in more than one way';
type Way = Grows | typeof EACH_ITS_OWN;

/** Something that grows, with the date on which it starts. */
interface Grown {
  readonly start: ExactDate;
  readonly growth: Growth;
}

/** Things that grow this way, over some 50 years or over 13.8 billion, by a little or by the length of the ruler. */
function* grownAt(way: Way, seed: bigint): Generator<Grown & { readonly random: (to: number) => number }> {
  const whole = randomWholes(seed);
  const random = (to: number) => whole(0, to);
  const any = () => WAYS[random(WAYS.length)] ?? 'evenly';
  for (let round = 0; round < 300; round += 1) {
    const lasts = WHOLE / 2n ** BigInt(random(28));
    const start = inOne(RELEASE.present) - lasts;
    const steps = Array.from({ length: 2 + random(4) }, () => BigInt(1 + random(1000)));
    const all = steps.reduce((sum, step) => sum + step, 1n);
    let at = start;
    const isMixed = way === EACH_ITS_OWN;
    const grows = isMixed ? any() : way;
    const sizes = steps.map((step) => {
      at += (step * lasts) / all;
      const metres = 10 ** (random(2) === 0 ? random(620) / 10 - 35 : 20 + random(1000) / 1000);
      const date = { date: dateIn(at), doubt: { days: 0, nanoseconds: 0 } };
      return { date, metres, ...(isMixed && random(4) > 0 && { grows: any() }) };
    });
    // One that starts with a size has none to grow from by its age.
    const [first, ...later] = sizes;
    const isFromStart = (first?.grows ?? grows) !== 'with its age' && random(3) === 0;
    const { date: _d, ...undated } = first ?? { metres: 1 };
    yield {
      start: dateIn(start),
      growth: { grows, sizes: isFromStart ? [undated, ...later] : sizes },
      random,
    };
  }
}

function dateOf({ start, growth: { sizes } }: Grown, at: number): bigint {
  return inOne(sizes[at]?.date?.date ?? start);
}

describe.for([...WAYS, EACH_ITS_OWN] as const)('what grows %s', (grows) => {
  test('has each of its sizes on the date of that, and keeps the first before and the last after', () => {
    for (const grown of grownAt(grows, 101n)) {
      const { start, growth } = grown;
      for (const [at, { metres }] of growth.sizes.entries()) {
        expect(reachAt(growth, start, dateIn(dateOf(grown, at)))).toBe(metres);
      }
      const [first, last] = [growth.sizes[0], growth.sizes.at(-1)];
      expect(reachAt(growth, start, start)).toBe(first?.metres);
      expect(reachAt(growth, start, dateIn(dateOf(grown, 0) - 7n * YEAR))).toBe(first?.metres);
      expect(reachAt(growth, start, dateIn(dateOf(grown, growth.sizes.length - 1) + 7n * YEAR))).toBe(
        last?.metres,
      );
      expect(largestOf(growth)).toBe(Math.max(...growth.sizes.map(({ metres }) => metres)));
    }
  });

  test('goes one way between two sizes, and never beyond either', () => {
    for (const grown of grownAt(grows, 102n)) {
      const { start, growth, random } = grown;
      for (const [at, { metres: to }] of growth.sizes.slice(1).entries()) {
        const [from, until] = [dateOf(grown, at), dateOf(grown, at + 1)];
        const { metres } = growth.sizes[at] as { metres: number };
        const shares = Array.from({ length: 12 }, () => BigInt(random(1e9))).sort((a, b) => Number(a - b));
        let before = metres;
        for (const share of shares) {
          const size = reachAt(growth, start, dateIn(from + ((until - from) * share) / 10n ** 9n));
          const [least, most] = metres < to ? [before, to] : [to, before];
          expect(size).toBeGreaterThanOrEqual(least * (1 - HAIR));
          expect(size).toBeLessThanOrEqual(most * (1 + HAIR));
          before = size;
        }
      }
    }
  });

  test('is as large as the oracle says, on any date', () => {
    for (const { start, growth, random } of grownAt(grows, 103n)) {
      const world = { things: [{ id: 'block:any/thing', life: { start: { date: start } }, reach: growth }] };
      const from = inOne(start);
      const all = inOne(RELEASE.present) - from;
      for (let look = 0; look < 12; look += 1) {
        const date = dateIn(from + (all * BigInt(random(1e9))) / 10n ** 9n + BigInt(random(1e9)));
        const exact = toNumber(sizeAt(world as unknown as World, 'block:any/thing', date));
        expect(Math.abs(reachAt(growth, start, date) / exact - 1)).toBeLessThan(HAIR);
      }
    }
  });
});

test('a jump to any age reads only a search path and its two neighbours, even on the finest clock', () => {
  const start = RELEASE.first;
  const tick = (at: number) => addSpan(start, spanOfSteps(BigInt(at)));
  const count = 2 ** 14 + 1;
  let reads = 0;
  // Each pair of ticks adds two metres. Count dates read even on the very first jump.
  const sizes = Array.from({ length: count }, (_, at) => ({
    metres: 1 + 2 * at,
    get date() {
      reads += 1;
      return { date: tick(2 * at), doubt: { days: 0, nanoseconds: 0 } };
    },
  }));
  const growth: Growth = { grows: 'evenly', sizes };
  const last = 2 * (count - 1);
  const jumps = [last - 1, 1, last, 0, 731, 732, last + 1, 21, -1];
  for (const at of [...jumps, ...jumps.toReversed()]) {
    reads = 0;
    expect(reachAt(growth, start, tick(at))).toBe(1 + Math.min(last, Math.max(0, at)));
    expect(reads).toBeLessThanOrEqual(Math.ceil(Math.log2(count + 1)) + 2);
  }
});

test('finds a peak in a history too long to pass as arguments to one call', () => {
  const count = 2 ** 18;
  const peak = 100_000;
  const doubt = { days: 0, nanoseconds: 0 };
  const sizes = Array.from({ length: count }, (_, day) => ({
    metres: count - Math.abs(day - peak),
    date: { date: { day, nanoseconds: 0 }, doubt },
  }));
  expect(largestOf({ grows: 'evenly', sizes })).toBe(count);
});

test('only what grows in steps ever jumps', () => {
  /** How much changes in the last nanosecond before each size, as a share of the larger of the two that lie round it. */
  const jumps = (grows: Grows) => {
    return [...grownAt(grows, 104n)].flatMap((grown) => {
      const { start, growth } = grown;
      return growth.sizes.slice(1).map(({ metres }, at) => {
        const last = reachAt(growth, start, dateIn(dateOf(grown, at + 1) - 1n));
        return Math.abs(metres - last) / Math.max(metres, growth.sizes[at]?.metres ?? 0);
      });
    });
  };
  // Even the shortest way from one size to the next takes hours here.
  for (const way of WAYS) {
    if (way === 'in steps') expect(Math.max(...jumps(way))).toBeGreaterThan(0.9);
    else expect(Math.max(...jumps(way)), way).toBeLessThan(1e-9);
  }
});

test('two sizes that lie a second apart after billions of years are as even a way as any', () => {
  const { first: start, present } = RELEASE;
  const second = (at: bigint) => dateIn(inOne(present) + (at * 10n ** 9n) / 4n);
  const [from, to] = [second(0n), second(4n)].map((date) => ({ date, doubt: { days: 0, nanoseconds: 0 } }));
  const sizes = [
    { date: from, metres: 1e20 },
    { date: to, metres: 4e20 },
  ] as Growth['sizes'];
  const sizesWith = (grows: Grows) => [1n, 2n, 3n].map((at) => reachAt({ grows, sizes }, start, second(at)));
  expect(sizesWith('evenly')).toEqual([1.75e20, 2.5e20, 3.25e20]);
  // The age goes by next to nothing, so each quarter of the way makes the size larger by the same number.
  const root = Math.SQRT2 * 1e20;
  const doubled = [root, 2e20, 2 * root].map((size) => expect.closeTo(size, -6));
  expect(sizesWith('with its age')).toEqual(doubled);
  expect(sizesWith('by doubling')).toEqual(doubled);
});

/** How something grows by its recipe that starts with the release, within a year or so. */
function growthFrom(recipe: unknown): Growth | undefined {
  const start = { date: RELEASE.first, doubt: { days: 365, nanoseconds: 0 } };
  const inRecipe = growthInRecipe({ calendar: gregorianFrom('2000-01-01') });
  return read(
    andThen(inRecipe, (growth, given) => growthOf(start, growth, given)),
    recipe,
  ).value;
}

test('a size may say how long after the start it comes, and is known no better than that', () => {
  const growth = growthFrom({
    grows: 'with its age',
    sizes: [
      { after: '10^-36 seconds', metres: 6e-26 },
      { after: '3 x 10^-32 seconds', metres: 7 },
      { after: '400 years', metres: 1e22 },
    ],
  });
  const { day, nanoseconds } = RELEASE.first;
  const [first, second, third] = growth?.sizes ?? [];
  expect(first?.date?.date).toEqual({ day, nanoseconds, finer: `${'0'.repeat(26)}1` });
  expect(second?.date?.date).toEqual({ day, nanoseconds, finer: `${'0'.repeat(22)}3` });
  // 400 years of this calendar have 146,097 days.
  expect(third?.date?.date).toEqual({ day: day + 146_097, nanoseconds });
  expect(growth?.sizes.map(({ date }) => date?.doubt.days)).toEqual([365, 365, 365]);
});

test('a size may go on to the next in a way of its own, as the universe does in inflation', () => {
  const growth = growthFrom({
    grows: 'with its age',
    sizes: [
      { metres: 6.25e-26, grows: 'by doubling' },
      { after: '10^-32 seconds', metres: 16 },
      { after: '4 x 10^-32 seconds', metres: 32 },
    ],
  }) as Growth;
  expect(growth.sizes[0]).toEqual({ metres: 6.25e-26, grows: 'by doubling' });
  const { first: start } = RELEASE;
  const sizeAfter = (steps: bigint) => reachAt(growth, start, addSpan(start, spanOfSteps(steps)));
  const quarter = 10n ** 22n / 4n;
  expect([0n, 2n, 4n, 16n].map((quarters) => sizeAfter(quarters * quarter))).toEqual(
    [6.25e-26, 1e-12, 16, 32].map((metres) => expect.closeTo(metres, metres < 1 ? 24 : 12)),
  );
});

test('one size stands for a whole life, and a recipe gives it by itself', () => {
  const value = growthFrom(2000);
  expect(value).toEqual({ sizes: [{ metres: 2000 }] });
  for (const date of [RELEASE.first, RELEASE.present]) {
    expect(reachAt(value as Growth, RELEASE.present, date)).toBe(2000);
  }
  expect(compareDates(RELEASE.first, RELEASE.present)).toBeLessThan(0);
});
