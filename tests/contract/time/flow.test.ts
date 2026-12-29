import { describe, expect, test } from 'vitest';
import { type ExactDate, spanOfSteps } from '../../../contract/time/dates.ts';
import { type Flow, paceAt } from '../../../contract/time/flow.ts';
import { dateAfter, secondsBetween } from '../../../contract/time/flowing.ts';
import { paceOn, walked } from '../../oracles/flow.ts';
import { dateInFinest, FINEST, inFinest } from '../../oracles/time.ts';
import { randomWholes } from '../../random.ts';

/* Every whole number here counts the finest steps of time. */
const A_SECOND = 1_000_000_000n * FINEST;
const YEAR = 365n * 86_400n * A_SECOND;

/** A flow from its first date on, by the pace at each step and by how many seconds of watching lie between two of them. */
function flowWith(first: bigint, paces: readonly bigint[], seconds: readonly number[]): Flow {
  let date = first;
  return paces.map((pace, at) => {
    const before = paces[at - 1];
    if (before !== undefined) date += apart(before, pace, seconds[at - 1] ?? 1);
    return { date: dateInFinest(date), pace: spanOfSteps(pace) };
  });
}

/**
 * How far two steps lie apart with so many seconds of watching between them. A pace that changes evenly with the date
 * grows by one share of itself in each second, so the time is the logarithm of how many times faster the one is.
 */
function apart(from: bigint, to: bigint, seconds: number): bigint {
  const [slow, fast] = [Number(from), Number(to)];
  const mean = slow === fast ? slow : (fast - slow) / Math.log(fast / slow);
  return BigInt(Math.round(mean * seconds));
}

/**
 * Any flow of up to five steps, with paces up to a billion years a second. The slowest is a millisecond a second in half of
 * them, and 10^-36 of a second in the others, as right after the start of a whole universe.
 */
function anyFlow(whole: (from: number, to: number) => number): { flow: Flow; seconds: number[] } {
  const share = () => whole(0, 2 ** 40) / 2 ** 40;
  const least = whole(0, 2) === 0 ? -3 : -36;
  const paces = Array.from({ length: whole(1, 6) }, () => {
    return BigInt(Math.round(10 ** (54 + least + (16.5 - least) * share())));
  });
  const seconds = paces.slice(1).map(() => 4 + 16 * share());
  const first = -BigInt(Math.round(share() * 1.38e10)) * YEAR;
  return { flow: flowWith(first, paces, seconds), seconds };
}

/** Any date in a flow, or a little before it or after it. */
function anyDate(flow: Flow, whole: (from: number, to: number) => number): ExactDate {
  const at = whole(0, flow.length);
  const step = flow[at] as Flow[number];
  const next = flow[at + 1];
  const reach = next ? inFinest(next.date) - inFinest(step.date) : inFinest(step.pace) * 5n;
  const share = BigInt(whole(0, 2 ** 40));
  const part = (reach * share) >> 40n;
  return dateInFinest(inFinest(step.date) + (at === 0 && share % 2n === 0n ? -part : part));
}

/** How far a date lies from the one that is meant, in seconds of watching at the pace there. */
function slip(flow: Flow, date: ExactDate, meant: ExactDate): number {
  return Math.abs(Number(inFinest(date) - inFinest(meant))) / Number(paceOn(flow, meant));
}

describe('the pace of a flow', () => {
  const flow = flowWith(0n, [10n * A_SECOND, 30n * A_SECOND], [2]);
  const [first, last] = flow.map(({ date }) => inFinest(date)) as [bigint, bigint];

  test('changes evenly with the date from one step to the next, and stays as it is beyond them', () => {
    expect(paceAt(flow, dateInFinest(first - YEAR))).toEqual(spanOfSteps(10n * A_SECOND));
    expect(paceAt(flow, dateInFinest(first))).toEqual(spanOfSteps(10n * A_SECOND));
    expect(inFinest(paceAt(flow, dateInFinest((first + last) / 2n)))).toBeLessThanOrEqual(20n * A_SECOND);
    expect(inFinest(paceAt(flow, dateInFinest((first + last) / 2n)))).toBeGreaterThan(
      20n * A_SECOND - 10n * FINEST,
    );
    expect(paceAt(flow, dateInFinest(last))).toEqual(spanOfSteps(30n * A_SECOND));
    expect(paceAt(flow, dateInFinest(last + YEAR))).toEqual(spanOfSteps(30n * A_SECOND));
  });

  test('is the one that the slow way gives, to the last digit', () => {
    const whole = randomWholes(271n);
    for (let count = 0; count < 2000; count += 1) {
      const { flow } = anyFlow(whole);
      const date = anyDate(flow, whole);
      expect(inFinest(paceAt(flow, date))).toBe(paceOn(flow, date));
    }
  });
});

describe('a date that runs by a flow', () => {
  test('goes on by exactly the pace where that does not change', () => {
    const flow = [{ date: dateInFinest(0n), pace: spanOfSteps(3n * A_SECOND) }];
    const from = 5n * FINEST;
    expect(dateAfter(flow, dateInFinest(from), 1)).toEqual(dateInFinest(from + 3n * A_SECOND));
    expect(dateAfter(flow, dateInFinest(from), -2)).toEqual(dateInFinest(from - 6n * A_SECOND));
    expect(dateAfter(flow, dateInFinest(from), 0)).toEqual(dateInFinest(from));
    expect(secondsBetween(flow, dateInFinest(from), dateInFinest(from + 3n * A_SECOND))).toBe(1);
  });

  test('keeps what is finer than a nanosecond for as long as it has run for less than a thousandth of a second', () => {
    const flow = [{ date: dateInFinest(0n), pace: spanOfSteps(3n * A_SECOND) }];
    const date = (nanoseconds: number, finer?: string) => ({ day: 0, nanoseconds, ...(finer && { finer }) });
    expect(dateAfter(flow, date(5, '25'), 0)).toEqual(date(5, '25'));
    expect(dateAfter(flow, date(5, '25'), 1e-4)).toEqual(date(300_005, '25'));
    expect(dateAfter(flow, date(5, '25'), 1)).toEqual(date(3_000_000_005));
    // A third of the pace of 10^-36 of a second, for as long as light takes over a proton and less.
    const slow = [{ date: dateInFinest(0n), pace: spanOfSteps(10n ** 18n) }];
    expect(dateAfter(slow, date(0), 1 / 3)).toEqual(date(0, `${'0'.repeat(27)}333333333333333`));
  });

  test('comes to where the slow way comes to, on and back', () => {
    const whole = randomWholes(272n);
    for (let count = 0; count < 150; count += 1) {
      const { flow } = anyFlow(whole);
      const from = anyDate(flow, whole);
      const seconds = (whole(0, 2) === 0 ? 1 : -1) * (whole(1, 1200) / 60);
      const slow = walked(() => flow, from, seconds, 1200);
      expect(
        slip(flow, dateAfter(flow, from, seconds), slow),
        JSON.stringify({ flow, from, seconds }),
      ).toBeLessThan(1e-2);
    }
  });

  test('takes as long from step to step as the flow was made for, whichever way it runs', () => {
    const whole = randomWholes(273n);
    for (let count = 0; count < 1000; count += 1) {
      const { flow, seconds } = anyFlow(whole);
      const [first, last] = [flow[0], flow.at(-1)] as [Flow[number], Flow[number]];
      const all = seconds.reduce((sum, one) => sum + one, 0);
      expect(secondsBetween(flow, first.date, last.date)).toBeCloseTo(all, 4);
      expect(secondsBetween(flow, last.date, first.date)).toBeCloseTo(all, 4);
      expect(slip(flow, dateAfter(flow, first.date, all), last.date)).toBeLessThan(1e-4);
      expect(slip(flow, dateAfter(flow, last.date, -all), first.date)).toBeLessThan(1e-4);
    }
  });

  test('comes as far in two runs as in one, and back to where it was', () => {
    const whole = randomWholes(274n);
    for (let count = 0; count < 2000; count += 1) {
      const { flow } = anyFlow(whole);
      const from = anyDate(flow, whole);
      const [one, other] = [whole(-3000, 3000) / 100, whole(-3000, 3000) / 100];
      const there = dateAfter(flow, from, one);
      expect(slip(flow, dateAfter(flow, there, other), dateAfter(flow, from, one + other))).toBeLessThan(
        1e-3,
      );
      expect(slip(flow, dateAfter(flow, there, -one), from)).toBeLessThan(1e-3);
      expect(secondsBetween(flow, from, there)).toBeCloseTo(Math.abs(one), 3);
    }
  });

  test('never runs backward and never jumps, picture by picture', () => {
    const whole = randomWholes(275n);
    for (let count = 0; count < 200; count += 1) {
      const { flow } = anyFlow(whole);
      const from = anyDate(flow, whole);
      let [before, covered] = [inFinest(from), 0n];
      for (let picture = 1; picture <= 600; picture += 1) {
        const now = inFinest(dateAfter(flow, from, picture / 60));
        const step = now - before;
        expect(step).toBeGreaterThanOrEqual(0n);
        // Within a 60th of a second the pace grows by far less than half where two steps lie 4 seconds apart or more.
        if (covered > 1000n) {
          const times = Number(step) / Number(covered);
          expect(times).toBeGreaterThan(0.2);
          expect(times).toBeLessThan(5);
        }
        [before, covered] = [now, step];
      }
    }
  });

  test('passes 25 powers of ten in a minute with two steps, and slows down again as evenly', () => {
    // From a nanosecond a second right after a beginning, up to 300 million years a second.
    const age = 300_000_000n * YEAR;
    const up: Flow = [
      { date: dateInFinest(0n), pace: spanOfSteps(1n) },
      { date: dateInFinest(age), pace: spanOfSteps(age) },
    ];
    const whole = Math.log(Number(age));
    expect(secondsBetween(up, dateInFinest(0n), dateInFinest(age))).toBeCloseTo(whole, 6);
    // In each second of watching the age grows by the same factor.
    for (let second = 1; second < 57; second += 1) {
      const ages = [second, second + 1].map((time) =>
        Number(inFinest(dateAfter(up, dateInFinest(0n), time))),
      );
      if ((ages[0] ?? 0) > 1e6) expect((ages[1] ?? 0) / (ages[0] ?? 1)).toBeCloseTo(Math.E, 4);
    }
    // The same the other way round: the last nanosecond before an end is as finely shared out as the first.
    const down: Flow = [
      { date: dateInFinest(0n), pace: spanOfSteps(age) },
      { date: dateInFinest(age), pace: spanOfSteps(1n) },
    ];
    for (let second = 0; second < 57; second += 1) {
      const left = age - inFinest(dateAfter(down, dateInFinest(0n), second));
      const passed = inFinest(dateAfter(up, dateInFinest(0n), whole - second));
      expect(Math.abs(Number(left - passed))).toBeLessThanOrEqual(1 + Number(passed) * 1e-9);
    }
  });
});
