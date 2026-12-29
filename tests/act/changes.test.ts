import { expect, test } from 'vitest';
import { compareDates, rightBefore } from '../../contract/time/dates.ts';
import { crossed, notchAt } from '../../contract/time/notches.ts';
import { activeAt, changesBetween, indexIntervals } from '../../engine/act/intervals.ts';

test('same-day replacements are atomic and include both edges of a brief episode', () => {
  const span = (from: number, until: number, value: string) => ({ from, until, value });
  const index = indexIntervals([
    span(1893, Infinity, 'A'),
    span(1800, 1891, 'A'),
    span(1891, 1893, 'B'),
    span(1800, Infinity, 'independent'),
  ]);
  expect(activeAt(index, 1890)).toEqual(['A', 'independent']);
  expect(activeAt(index, 1900)).toEqual(activeAt(index, 1890));
  const play = changesBetween(index, 1890, 1900);
  expect(play.map((x) => [x.at, x.before[0], x.after[0]])).toEqual([
    [1891, 'A', 'B'],
    [1893, 'B', 'A'],
  ]);
  expect(changesBetween(index, 1900, 1890)).toEqual(
    play.toReversed().map(({ at, before, after }) => ({ at, before: after, after: before })),
  );
  expect(changesBetween(index, 1891, 1891)).toEqual([]);
  expect(changesBetween(index, 1893, 1891)).toHaveLength(1);
  expect(activeAt(index, 1799)).toEqual([]);
  expect(changesBetween(index, 1800, 1700)[0]?.after).toEqual([]);
  expect(() => indexIntervals([span(1, 1, 'X')])).toThrow();
});

test('a direct scan and each step in both directions agree, including gaps and overlap', () => {
  const spans = Array.from({ length: 187 }, (_, i) => {
    const from = ((i * 31) % 107) - 30;
    return { from, until: from + 1 + (i % 12), value: i };
  });
  const index = indexIntervals(spans);
  const scan = (t: number) => spans.filter((s) => s.from <= t && t < s.until).map((s) => s.value);
  for (let t = -34; t <= 96; t++) {
    expect(activeAt(index, t)).toEqual(scan(t));
    for (const stop of [t - 10, t - 1, t + 1, t + 9]) {
      let state = activeAt(index, t);
      for (const event of changesBetween(index, t, stop)) {
        expect(event.before).toEqual(state);
        state = event.after;
      }
      expect(state).toEqual(scan(stop));
    }
  }
});

test('ordered crossings retain the finest instants in the release clock', () => {
  const d = { day: -99, nanoseconds: 100 };
  const ticks = [rightBefore(d), d, { ...d, finer: `${'0'.repeat(44)}1` }];
  const dates = [rightBefore(ticks[0] ?? d), ...ticks, { day: 0, nanoseconds: 0 }];
  for (const a of dates)
    for (const b of dates) {
      const backwards = compareDates(a, b) > 0;
      const [from, to] = backwards ? [b, a] : [a, b];
      const exact = ticks.filter((t) => compareDates(from, t) < 0 && compareDates(t, to) <= 0);
      expect(crossed(ticks, notchAt(ticks, a), notchAt(ticks, b))).toEqual(
        backwards ? exact.reverse() : exact,
      );
    }
});
