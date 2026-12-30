import { expect, test } from 'vitest';
import { daylight, solarMoment } from '../../apps/omnia/daylight.ts';
import { gregorian } from '../../contract/time/gregorian.ts';

const calendar = gregorian('2000-01-01').value;
function moment(words: string, east = 0) {
  const date = calendar?.read(words).value?.from;
  if (!date) throw new Error(`Cannot read the date ${words}.`);
  return solarMoment(date, east);
}

test('the equatorial Sun goes from nadir to zenith and back on either equinox', () => {
  for (const month of [2, 8]) {
    for (const hour of [0, 3, 6, 9, 12, 15, 18, 21, 24]) {
      const sun = daylight(0, month, hour);
      expect(sun.declination).toBeCloseTo(0, 12);
      expect(sun.altitude).toBeCloseTo(90 - Math.abs(hour - 12) * 15, 10);
      expect(sun.noon).toBe(90);
      expect(sun.hours).toBe(12);
    }
  }
});

test('the subsolar point reaches the two tropics and takes the same path as the seasons figure', () => {
  for (const [month, latitude] of [
    [5, 23.4],
    [11, -23.4],
  ] as const) {
    const sun = daylight(latitude, month, 12);
    expect(sun.declination).toBeCloseTo(latitude, 12);
    expect(sun.altitude).toBe(90);
    expect(daylight(-latitude, month, 0).altitude).toBe(-90);
    expect(daylight(0, month, 12).hours).toBe(12);
  }
  // At 45 degrees along the orbit the seasons figure reads 16.3 degrees north.
  expect(daylight(0, 3.5, 12).declination).toBeCloseTo(16.3, 1);
});

test('the polar circles touch the horizon and the poles have no daily change in altitude', () => {
  for (const side of [1, -1]) {
    const summer = side === 1 ? 5 : 11;
    expect(daylight(side * 66.6, summer, 0)).toMatchObject({ hours: 24, altitude: 0 });
    expect(daylight(-side * 66.6, summer, 12)).toMatchObject({ hours: 0, altitude: 0 });
    expect(daylight(side * 66.59, summer, 0).hours).toBeLessThan(24);
    expect(daylight(-side * 66.59, summer, 12).hours).toBeGreaterThan(0);
    for (const hour of [0, 4.5, 12, 21, 24]) {
      const lit = daylight(side * 90, summer, hour);
      expect(lit.hours).toBe(24);
      expect(lit.altitude).toBeCloseTo(23.4, 12);
      const dark = daylight(-side * 90, summer, hour);
      expect(dark.hours).toBe(0);
      expect(dark.altitude).toBeCloseTo(-23.4, 12);
      const horizon = daylight(side * 90, 2, hour);
      expect(horizon.altitude).toBeCloseTo(0, 12);
      expect(horizon.hours).toBe(12);
    }
  }
});

test('sunrise and sunset bound the reported day length in both hemispheres', () => {
  for (const latitude of [-63.25, -40, 0, 23.4, 51.5, 65]) {
    for (const month of [0, 2.125, 5, 8, 11.75]) {
      const { noon, hours } = daylight(latitude, month, 12);
      const rise = 12 - hours / 2;
      const set = 12 + hours / 2;
      expect(daylight(latitude, month, rise).altitude).toBeCloseTo(0, 9);
      expect(daylight(latitude, month, set).altitude).toBeCloseTo(0, 9);
      expect(daylight(latitude, month, rise + 0.01).altitude).toBeGreaterThan(0);
      expect(daylight(latitude, month, set + 0.01).altitude).toBeLessThan(0);
      expect(daylight(-latitude, month, 12).hours + hours).toBeCloseTo(24, 10);
      expect(daylight(-latitude, month + 6, 12).noon).toBeCloseTo(noon, 10);
    }
  }
});

test('each season begins at its 21st and the phase accounts for leap days and the year boundary', () => {
  for (const month of [1, 3, 6, 9, 12]) {
    expect(moment(`2026-${month}-21 00:00`)).toEqual({ month: month - 1, hour: 0 });
  }
  expect(moment('2024-03-06 12:00')?.month).toBe(1.5);
  expect(moment('2025-03-07 00:00')?.month).toBe(1.5);
  expect(moment('2000-01-01 00:00')?.month).toBeCloseTo(11 + 11 / 31, 12);
  expect(moment('2026-01-20 23:59')?.month).toBeCloseTo(12, 4);
  expect(moment('2026-01-21 00:00')?.month).toBe(0);
});

test('east is later than Greenwich and crossing midnight changes only the local hour', () => {
  const start = '2026-06-21 01:15';
  const { month } = moment(start) ?? {};
  expect(moment(start, -75)).toEqual({ month, hour: 20.25 });
  expect(moment(start, 75)).toEqual({ month, hour: 6.25 });
  expect(moment(start, 180)).toEqual(moment(start, -180));
  expect(moment('2026-12-31 23:30', 7.5)?.hour).toBe(0);
  expect(moment('2026-09-22 19:00', -74.0040023)?.hour).toBeCloseTo(14.0664, 4);
});

test('dates outside the modern calendar leave the lesson free to use an example', () => {
  expect(moment('-4566000000-01-01')).toBeUndefined();
  expect(moment('1582-12-31 23:59')).toBeUndefined();
  expect(moment('1583-01-01')).toBeDefined();
  expect(moment('10000-01-01')).toBeUndefined();
});
