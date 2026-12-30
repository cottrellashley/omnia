import { expect, test } from 'vitest';
import { agesOf } from '../../apps/omnia/ages.ts';
import { periodBack, periodLine, periodOf, periodPlay, periodsIn } from '../../apps/omnia/periods.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { reversed } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';

const calendar = calendarOf({ name: 'gregorian', dayZero: '2000-01-01' }).value as Calendar;
const date = (year: number) => {
  const given = calendar.read(`${year}-01-01`).value;
  if (!given) throw new Error('year');
  return given.from;
};
const periods = periodsIn(calendar);
const [city] = periods;
if (!city) throw new Error('No urban period');
const present = date(2026);
test('the city ruler allocates pixels to centuries and keeps the whole lifetime reachable', () => {
  expect(periods).toHaveLength(4);
  const line = periodLine(
    { of: 'block:sample/body', within: [], from: date(-4500000000), to: present, flow: [] },
    city,
  );
  const ages = agesOf(line);
  expect(ages.dateAt(0)).toEqual(city.from);
  expect(ages.shareOf(date(1813))).toBeCloseTo(0.5, 4);
  expect(ages.dateAt(1)).toEqual(present);
  expect(periodOf(periods, { date: present, width: 500 })).toBe(city);
  expect(periodOf(periods, { date: present, width: 500 }, 'all')).toBeUndefined();
  expect(periodOf(periods, { date: present, width: 10_000_000 })).toBeUndefined();
  expect(periodOf(periods, { date: present, width: 10_000_000 }, 'Cities')).toBe(city);
  expect(periodOf(periods, { date: date(1500), width: 2000 }, 'Cities')?.label).toBe('Civilisations');
  expect(periodOf(periods, { date: date(-40000), width: 2000 })?.label).toBe('Ice ages');
});
test('a press runs decades in either direction, pausing preserves the chosen direction and manual speed', () => {
  const still = { date: present, pace: STILL };
  expect(periodBack(city)).toEqual({ glide: { pace: reversed(city.pace) } });
  expect(periodPlay(city, still, 'flow', present)).toEqual([
    { date: city.from },
    { glide: { pace: city.pace } },
  ]);
  expect(periodPlay(city, still, reversed(city.pace), present)).toEqual([periodBack(city)]);
  expect(periodPlay(city, { date: date(1920), pace: city.pace }, city.pace, present)).toEqual([
    { glide: { pace: STILL } },
  ]);
  const minute = { days: 0, nanoseconds: 60_000_000_000 };
  expect(periodPlay(city, { date: date(1920), pace: STILL }, minute, present)).toEqual([
    { glide: { pace: minute } },
  ]);
});
