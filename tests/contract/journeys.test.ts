import { expect, test } from 'vitest';
import { type Journey, progressAt, type Stop } from '../../contract/journeys.ts';
import { type ExactDate, spanBetween, toNanoseconds } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';

const HOUR = 3_600_000_000_000;

test('a leg at one speed takes as long for each doubling, and as long for each day', () => {
  const [wide, close] = [viewOf(1024, { day: 0, nanoseconds: 0 }), viewOf(1, { day: 100, nanoseconds: 0 })];
  const journey = journeyOf([wide, 0], [close, 10, 'steady']);
  expect(progressAt(journey, 0)).toEqual(progress(wide, close, 0, 1024, wide.date, 10));
  expect(progressAt(journey, 2.5)).toMatchObject({ share: 1 / 4, date: { day: 25, nanoseconds: 0 } });
  expect(progressAt(journey, 5)).toEqual(progress(wide, close, 1 / 2, 32, { day: 50, nanoseconds: 0 }, 10));
  expect(progressAt(journey, 2.5).width).toBeCloseTo(1024 / 2 ** 2.5, 9);
});

test('a gentle leg sets off from a standstill and comes to one, and is fastest halfway', () => {
  const [wide, close] = [viewOf(1024, { day: 0, nanoseconds: 0 }), viewOf(1, { day: 64, nanoseconds: 0 })];
  const journey = journeyOf([wide, 0], [close, 8, 'gentle']);
  expect(progressAt(journey, 0)).toMatchObject({ share: 0, pace: STILL });
  // A quarter of the time gives 5 parts of 32, or 10 days of the 64. The pace is then 9 eighths of 8 days a second.
  const quarter = progressAt(journey, 2);
  expect(quarter).toMatchObject({ share: 5 / 32, date: { day: 10, nanoseconds: 0 }, pace: days(9) });
  expect(progressAt(journey, 4)).toMatchObject({ share: 1 / 2, width: 32, pace: days(12) });
  expect(progressAt(journey, 6)).toMatchObject({ share: 27 / 32, pace: days(9) });
});

test('a leg may run back in time', () => {
  const [later, earlier] = [
    viewOf(1, { day: 3, nanoseconds: 0 }),
    viewOf(1, { day: 1, nanoseconds: 12 * HOUR }),
  ];
  const { date, pace } = progressAt(journeyOf([later, 0], [earlier, 3, 'steady']), 1);
  expect(date).toEqual({ day: 2, nanoseconds: 12 * HOUR });
  expect(pace).toEqual({ days: -1, nanoseconds: 12 * HOUR });
});

test('a journey waits at its first stop, passes each stop as it is, and goes on in time from its last', () => {
  const [first, second] = [viewOf(8, { day: 0, nanoseconds: 7 }), viewOf(2, { day: 9, nanoseconds: 3 })];
  const last = { ...viewOf(4, { day: 9, nanoseconds: 3 }), pace: days(-2) };
  const journey = journeyOf([first, 0], [second, 3, 'steady'], [last, 5, 'gentle']);
  const standing = (view: View, pace: Pace) => {
    return { from: view, to: view, share: 1, width: view.width, date: view.date, pace };
  };
  expect(progressAt(journey, -1)).toEqual(standing(first, STILL));
  expect(progressAt(journey, 3)).toEqual({
    from: second,
    to: last,
    share: 0,
    width: 2,
    date: second.date,
    pace: STILL,
  });
  expect(progressAt(journey, 8)).toEqual(standing(last, days(-2)));
  expect(progressAt(journey, 1_000)).toEqual(standing(last, days(-2)));
});

test('through the whole of time the date stays exact, and never runs the wrong way', () => {
  const [bang, now] = [
    viewOf(1, { day: -5_040_347_000_000, nanoseconds: 1 }),
    viewOf(1, { day: 9_861, nanoseconds: 0 }),
  ];
  const journey = journeyOf([bang, 0], [now, 60, 'gentle']);
  const way = toNanoseconds(spanBetween(bang.date, now.date));
  const gone = Array.from({ length: 601 }, (_, tenth) => {
    return toNanoseconds(spanBetween(bang.date, progressAt(journey, tenth / 10).date));
  });
  expect(gone[0]).toBe(0n);
  expect(gone[300]).toBe(way / 2n);
  expect(gone[600]).toBe(way);
  expect(gone.every((time, at) => at === 0 || time > (gone[at - 1] ?? 0n))).toBe(true);
});

function journeyOf(...stops: [view: View, leg: number, ease?: Stop['ease']][]): Journey {
  return { name: 'made up', stops: stops.map(([view, leg, ease = 'gentle']) => ({ view, leg, ease })) };
}

function progress(from: View, to: View, share: number, width: number, date: ExactDate, aSecond: number) {
  return { from, to, share, width, date, pace: days(aSecond) };
}

function days(count: number): Pace {
  return { days: count, nanoseconds: 0 };
}

function viewOf(width: number, date: ExactDate): View {
  return {
    release: 'made up',
    chosen: 'block:made/up',
    pin: { follows: 'body' },
    angles: { stars: [0, 0] },
    width,
    date,
    pace: STILL,
    layers: [],
    marks: [],
  };
}
