import { describe, expect, test } from 'vitest';
import { type Ends, isAtEnd, stopOrGoOnFrom, timeIn } from '../../apps/omnia/ends.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { type ByFlow, type Pace, STILL } from '../../contract/time/pace.ts';
import type { LineOfTime, Shown } from '../../engine/act/notices.ts';

/* What the button that stops time does, above all where time ends. */

const dayOf = (day: number): ExactDate => ({ day, nanoseconds: 0 });
const [START, BORN, MIDDLE, PRESENT] = [dayOf(-5000), dayOf(-800), dayOf(12), dayOf(9000)] as const;
const ENDS: Ends = { start: START, present: PRESENT };
const [ON, BACK]: Pace[] = [
  { days: 1, nanoseconds: 0 },
  { days: -1, nanoseconds: 0 },
] as const;

/** A picture of a thing that began after the first instant. */
function shownAt(date: ExactDate, pace: Pace | ByFlow): Pick<Shown, 'view' | 'time'> {
  const time = { of: 'block:one/home', from: BORN, to: PRESENT, flow: [] } as unknown as LineOfTime;
  return { view: { date, pace } as Shown['view'], time };
}

test('time ends at the present on the way on, and at the first instant on the way back', () => {
  const ways = [ON, 'flow', BACK, 'flow back'] as (Pace | ByFlow)[];
  const endsAt = (date: ExactDate) => ways.map((way) => isAtEnd(date, way, ENDS));
  expect(endsAt(PRESENT)).toEqual([true, true, false, false]);
  expect(endsAt(START)).toEqual([false, false, true, true]);
  expect(endsAt(MIDDLE)).toEqual([false, false, false, false]);
});

describe('the button', () => {
  test('stops time wherever it runs, and lets it go on as it ran before', () => {
    for (const pace of [ON, BACK, 'flow', 'flow back'] as (Pace | ByFlow)[]) {
      expect(timeIn(shownAt(MIDDLE, pace), pace, ENDS)).toBe('runs');
      expect(stopOrGoOnFrom(shownAt(MIDDLE, pace), pace, ENDS)).toEqual([{ glide: { pace: STILL } }]);
      expect(timeIn(shownAt(MIDDLE, STILL), pace, ENDS)).toBe('still');
      expect(stopOrGoOnFrom(shownAt(MIDDLE, STILL), pace, ENDS)).toEqual([{ glide: { pace } }]);
    }
  });

  test('tells the life of what is in front again at the present, by itself whatever the pace was', () => {
    for (const going of [ON, 'flow'] as (Pace | ByFlow)[]) {
      const shown = shownAt(PRESENT, STILL);
      expect(timeIn(shown, going, ENDS)).toBe('over');
      expect(stopOrGoOnFrom(shown, going, ENDS)).toEqual([{ date: BORN }, { glide: { pace: 'flow' } }]);
      // While nobody knows what is in front, there is no life to tell.
      expect(stopOrGoOnFrom({ view: shown.view }, going, ENDS)).toEqual([]);
    }
  });

  test('goes back from the present as before, and only on from the first instant', () => {
    for (const going of [BACK, 'flow back'] as (Pace | ByFlow)[]) {
      expect(timeIn(shownAt(PRESENT, STILL), going, ENDS)).toBe('still');
      expect(stopOrGoOnFrom(shownAt(PRESENT, STILL), going, ENDS)).toEqual([{ glide: { pace: going } }]);
      expect(timeIn(shownAt(START, STILL), going, ENDS)).toBe('still');
      expect(stopOrGoOnFrom(shownAt(START, STILL), going, ENDS)).toEqual([{ glide: { pace: 'flow' } }]);
    }
  });
});
