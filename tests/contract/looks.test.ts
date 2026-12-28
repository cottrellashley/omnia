import { expect, test } from 'vitest';
import { type LooksLink, pageOfLooksAt } from '../../contract/looks.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { randomWholes } from '../random.ts';

test('every date has the last page that has begun by then, and before all of them the first one', () => {
  const whole = randomWholes(163n);
  let before = 0;
  for (let round = 0; round < 2_000; round += 1) {
    const days = new Set(Array.from({ length: whole(1, 12) }, () => whole(-40, 40)));
    const links = [...days]
      .sort((one, other) => one - other)
      .map((day): LooksLink => ({ from: { day, nanoseconds: 0 }, page: `the page of day ${day}` }));
    const date: ExactDate = { day: whole(-50, 50), nanoseconds: whole(0, 2) };
    const begun = links.filter(({ from }) => compareDates(from, date) <= 0);
    if (begun.length === 0) before += 1;
    const link = begun.at(-1) ?? links[0];
    const next = links[Math.max(1, begun.length)];
    expect(pageOfLooksAt(links, date)).toEqual({ ...link, ...(next && { to: next.from }) });
  }
  expect(before).toBeGreaterThan(50);
});

test('where there is no page, there is none for any date', () => {
  expect(pageOfLooksAt([], { day: 0, nanoseconds: 0 })).toBeUndefined();
});
