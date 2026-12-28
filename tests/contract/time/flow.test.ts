import { describe, expect, test } from 'vitest';
import { type ExactDate, spanOf } from '../../../contract/time/dates.ts';
import { type Flow, paceAt } from '../../../contract/time/flow.ts';
import { dateAfter, secondsBetween } from '../../../contract/time/flowing.ts';
import { paceOn, walked } from '../../oracles/flow.ts';
import { dateIn, inOne } from '../../oracles/time.ts';
import { randomWholes } from '../../random.ts';

const A_SECOND = 1_000_000_000n;
const YEAR = 365n * 86_400n * A_SECOND;

/** A flow from its first date on, by the pace at each step and by how many seconds of watching lie between two of them. */
function flowWith(first: bigint, paces: readonly bigint[], seconds: readonly number[]): Flow {
  let date = first;
  return paces.map((pace, at) => {
    const before = paces[at - 1];
    if (before !== undefined) date += apart(before, pace, seconds[at - 1] ?? 1);
    return { date: dateIn(date), pace: spanOf(pace) };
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

/** Any flow of up to five steps, with paces from a millisecond a second up to a billion years. */
function anyFlow(whole: (from: number, to: number) => number): { flow: Flow; seconds: number[] } {
  const share = () => whole(0, 2 ** 40) / 2 ** 40;
  const paces = Array.from({ length: whole(1, 6) }, () => BigInt(Math.round(10 ** (6 + 19.5 * share()))));
  const seconds = paces.slice(1).map(() => 4 + 16 * share());
  const first = -BigInt(Math.round(share() * 1.38e10)) * YEAR;
  return { flow: flowWith(first, paces, seconds), seconds };
}

/** Any date in a flow, or a little before it or after it. */
function anyDate(flow: Flow, whole: (from: number, to: number) => number): ExactDate {
  const at = whole(0, flow.length);
  const step = flow[at] as Flow[number];
  const next = flow[at + 1];
  const reach = next ? inOne(next.date) - inOne(step.date) : inOne(step.pace) * 5n;
  const share = BigInt(whole(0, 2 ** 40));
  const part = (reach * share) >> 40n;
  return dateIn(inOne(step.date) + (at === 0 && share % 2n === 0n ? -part : part));
}

/** How far a date lies from the one that is meant, in seconds of watching at the pace there. */
function slip(flow: Flow, date: ExactDate, meant: ExactDate): number {
  return Math.abs(Number(inOne(date) - inOne(meant))) / Number(paceOn(flow, meant));
}

describe('the pace of a flow', () => {
  const flow = flowWith(0n, [10n * A_SECOND, 30n * A_SECOND], [2]);
  const [first, last] = flow.map(({ date }) => inOne(date)) as [bigint, bigint];

  test('changes evenly with the date from one step to the next, and stays as it is beyond them', () => {
    expect(paceAt(flow, dateIn(first - YEAR))).toEqual(spanOf(10n * A_SECOND));
    expect(paceAt(flow, dateIn(first))).toEqual(spanOf(10n * A_SECOND));
    expect(inOne(paceAt(flow, dateIn((first + last) / 2n)))).toBeLessThanOrEqual(20n * A_SECOND);
    expect(inOne(paceAt(flow, dateIn((first + last) / 2n)))).toBeGreaterThan(20n * A_SECOND - 10n);
    expect(paceAt(flow, dateIn(last))).toEqual(spanOf(30n * A_SECOND));
    expect(paceAt(flow, dateIn(last + YEAR))).toEqual(spanOf(30n * A_SECOND));
  });

  test('is the one that the slow way gives, to the nanosecond', () => {
    const whole = randomWholes(271n);
    for (let count = 0; count < 2000; count += 1) {
      const { flow } = anyFlow(whole);
      const date = anyDate(flow, whole);
      expect(inOne(paceAt(flow, date))).toBe(paceOn(flow, date));
    }
  });
});

describe('a date that runs by a flow', () => {
  test('goes on by exactly the pace where that does not change', () => {
    const flow = [{ date: dateIn(0n), pace: spanOf(3n * A_SECOND) }];
    expect(dateAfter(flow, dateIn(5n), 1)).toEqual(dateIn(5n + 3n * A_SECOND));
    expect(dateAfter(flow, dateIn(5n), -2)).toEqual(dateIn(5n - 6n * A_SECOND));
    expect(dateAfter(flow, dateIn(5n), 0)).toEqual(dateIn(5n));
    expect(secondsBetween(flow, dateIn(5n), dateIn(5n + 3n * A_SECOND))).toBe(1);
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
      let [before, covered] = [inOne(from), 0n];
      for (let picture = 1; picture <= 600; picture += 1) {
        const now = inOne(dateAfter(flow, from, picture / 60));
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
      { date: dateIn(0n), pace: spanOf(1n) },
      { date: dateIn(age), pace: spanOf(age) },
    ];
    const whole = Math.log(Number(age));
    expect(secondsBetween(up, dateIn(0n), dateIn(age))).toBeCloseTo(whole, 6);
    // In each second of watching the age grows by the same factor.
    for (let second = 1; second < 57; second += 1) {
      const ages = [second, second + 1].map((time) => Number(inOne(dateAfter(up, dateIn(0n), time))));
      if ((ages[0] ?? 0) > 1e6) expect((ages[1] ?? 0) / (ages[0] ?? 1)).toBeCloseTo(Math.E, 4);
    }
    // The same the other way round: the last nanosecond before an end is as finely shared out as the first.
    const down: Flow = [
      { date: dateIn(0n), pace: spanOf(age) },
      { date: dateIn(age), pace: spanOf(1n) },
    ];
    for (let second = 0; second < 57; second += 1) {
      const left = age - inOne(dateAfter(down, dateIn(0n), second));
      const passed = inOne(dateAfter(up, dateIn(0n), whole - second));
      expect(Math.abs(Number(left - passed))).toBeLessThanOrEqual(1 + Number(passed) * 1e-9);
    }
  });
});
