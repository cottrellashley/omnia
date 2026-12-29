import { describe, expect, test } from 'vitest';
import { agesOf } from '../../apps/omnia/ages.ts';
import { meant, meantOn } from '../../apps/omnia/meant.ts';
import { addSpan, inNanoseconds, type Span, spanBetween, spanOf } from '../../contract/time/dates.ts';
import type { LineOfTime } from '../../engine/act/notices.ts';

/* How exactly somebody means a date that was picked by hand. */

const DAY = { day: -500, nanoseconds: 0 };
const years = (count: number): Span => spanOf(BigInt(Math.round(count * 365.25)) * 86_400_000_000_000n);

describe('a date that is picked', () => {
  test('is that very instant where nobody doubts it', () => {
    expect(meant(DAY)).toEqual({ date: DAY });
    expect(meant(DAY, { days: 0, nanoseconds: 0 })).toEqual({ date: DAY });
  });

  test('comes with its doubt, but with no more than would move the date that the page tells', () => {
    expect(meant(DAY, years(1))).toEqual({ date: DAY, doubt: years(1) });
    const { doubt } = meant(DAY, years(2e8));
    expect(inNanoseconds(doubt as Span)).toBeLessThan(inNanoseconds(years(1001)));
  });
});

describe('a place on the line of time', () => {
  const from = { day: -1_000_000, nanoseconds: 0 };
  const line: LineOfTime = {
    of: 'block:made/planet',
    within: [],
    from,
    to: addSpan(from, years(1000)),
    flow: [{ date: from, pace: years(10) }],
  };
  const [ages, wide] = [agesOf(line), 800];

  test('is meant to within what one pixel holds', () => {
    // A thousand years on 800 pixels.
    for (const share of [0.001, 0.3, 0.9]) {
      const { date, doubt } = meantOn(ages, share, 1 / wide);
      expect(date).toEqual(ages.dateAt(share));
      expect(inNanoseconds(doubt as Span) / inNanoseconds(years(1.25))).toBeCloseTo(1, 2);
    }
    // Right before its end the line holds less than a pixel.
    const { date, doubt } = meantOn(ages, 1 - 0.25 / wide, 1 / wide);
    expect(doubt).toEqual(spanBetween(date, line.to));
  });

  test('is that very date at either end', () => {
    for (const share of [-1, 0]) expect(meantOn(ages, share, 1 / wide)).toEqual({ date: line.from });
    for (const share of [1, 2]) expect(meantOn(ages, share, 1 / wide)).toEqual({ date: line.to });
  });
});
