import { expect, test } from 'vitest';
import type { StaysPage } from '../../contract/lives.ts';
import { asRows } from '../../contract/lives-rows.ts';
import { compareDates, type ExactDate, type Stretch } from '../../contract/time/dates.ts';
import { atMost, together, weightOf } from '../../cook/lives/weights.ts';
import { randomWholes } from '../random.ts';

const whole = randomWholes(1581n);

const DAYS = 60;

function on(day: number): ExactDate {
  return { day, nanoseconds: 0 };
}

/** Random pages of stays on a few dates, which share a few models. */
function randomPages(): StaysPage[] {
  const models = Array.from({ length: whole(1, 40) }, (_, at) => ({
    page: `${at}`.padStart(32, '0'),
    bytes: 900,
  }));
  return Array.from({ length: whole(1, 80) }, (_, at): StaysPage => {
    const from = whole(0, DAYS);
    return {
      page: `${at}`.padStart(32, 'f'),
      bytes: whole(1, 60_000),
      tile: { face: 3, level: 14, x: whole(0, 16_384), y: whole(0, 16_384) },
      heights: [0, whole(0, 90)],
      dates: { from: on(from), to: on(from + whole(1, DAYS)) },
      largest: 8,
      reach: whole(1, 90_000) / 1_000,
      ...(whole(0, 2) && { longest: { days: whole(1, 9), nanoseconds: 0 } }),
      models: models.filter(() => whole(0, 8) === 0),
    };
  });
}

const share = ({ from, to }: Stretch, other: Stretch) => {
  return compareDates(from, other.to) < 0 && compareDates(other.from, to) < 0;
};

test('the weights of the pages in any stretch of dates are no less than what the directory takes for them', () => {
  for (let round = 0; round < 300; round += 1) {
    const pages = randomPages();
    const weights = pages.map(weightOf);
    const named = together(weights);
    const from = whole(0, DAYS);
    const during = { from: on(from), to: on(from + whole(1, DAYS)) };
    const there = pages.filter(({ dates }) => share(dates, during));
    const { rows, dates, spans, models } = asRows({
      pages: there,
      heights: [0, 0],
      below: [false, false, false, false],
    });
    const written = [rows, dates, spans, models]
      .flat()
      .reduce((sum: number, one) => sum + JSON.stringify(one).length + 1, 0);
    const weighed = named.reduce((sum, one) => sum + (share(one.dates, during) ? one.bytes : 0), 0);
    expect(weighed).toBeGreaterThanOrEqual(written);
    expect(atMost(weights)).toBeGreaterThanOrEqual(named.reduce((sum, { bytes }) => sum + bytes, 0));
  }
});

test('on one date the weights are little more than what the directory takes', () => {
  for (let round = 0; round < 100; round += 1) {
    const pages = randomPages();
    const named = together(pages.map(weightOf));
    const day = whole(0, DAYS);
    const during = { from: on(day), to: on(day + 1) };
    const there = pages.filter(({ dates }) => share(dates, during));
    if (there.length === 0) continue;
    const written = JSON.stringify(
      asRows({ pages: there, heights: [0, 0], below: [false, false, false, false] }),
    ).length;
    const weighed = named.reduce((sum, one) => sum + (share(one.dates, during) ? one.bytes : 0), 0);
    const places = there.reduce((sum, { models }) => sum + 3 + models.length, 0);
    expect(weighed).toBeLessThanOrEqual(written + 3 * places);
  }
});
