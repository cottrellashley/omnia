import { expect, test } from 'vitest';
import { earth } from '../../apps/omnia/history/chronicle.ts';
import { latitudeLines, lensAvailable, lightRings, overheadSun } from '../../apps/omnia/lenses.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import { project } from '../../engine/act/geography.ts';
import type { Shown, Surface } from '../../engine/act/notices.ts';

const surface: Surface = {
  thing: earth,
  at: [0, 0, -0.3],
  radius: 0.3,
  perspective: 0.8,
  axes: [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
};

test('latitude lines need the visible globe, while light can measure a picture at every scale', () => {
  for (const width of [1.6e-35, 1e-9, 12e3, 6e6, 22e6, 32e6, 1.5e11, 1.2e27]) {
    const shown = { surface, view: { width } } as Shown;
    expect(lensAvailable('sunlight', shown)).toBe(width >= 6e6 && width <= 32e6);
    expect(lensAvailable('sunlight', { ...shown, surface: { ...surface, thing: 'elsewhere' } })).toBe(false);
    expect(lensAvailable('sunlight', { view: shown.view } as Shown)).toBe(false);
    expect(lensAvailable('light-time', { view: shown.view } as Shown)).toBe(true);
    for (const id of ['sunlight', 'light-time'] as const) {
      expect(lensAvailable(id, { ...shown, settled: 'not here yet' })).toBe(false);
      expect(lensAvailable(id, { view: { width: Number.NaN } } as Shown)).toBe(false);
    }
  }
});

test('the radius of every ring is its vacuum distance scaled to the short side', () => {
  const year = 365.25 * 86400;
  const units: Record<string, number> = {
    s: 1,
    ms: 1e-3,
    µs: 1e-6,
    ns: 1e-9,
    ps: 1e-12,
    fs: 1e-15,
    as: 1e-18,
    min: 60,
    hour: 3600,
    hours: 3600,
    day: 86400,
    days: 86400,
    year,
    years: year,
    'million years': year * 1e6,
    'billion years': year * 1e9,
  };
  for (let power = -35; power <= 27; power++) {
    const width = 1.6 * 10 ** power;
    const rings = lightRings(width, 800);
    expect(rings.length).toBeGreaterThanOrEqual(2);
    expect(rings.length).toBeLessThanOrEqual(4);
    for (const { radius, metres, time } of rings) {
      expect(radius).toBeGreaterThan(60);
      expect(radius).toBeLessThanOrEqual(360);
      expect((metres / width) * 800).toBeCloseTo(radius);
      const [n, ...unit] = time.replaceAll(',', '').split(' ');
      const seconds = Number(n) * (units[unit.join(' ')] ?? Number.NaN);
      // The lesson rounds time to three significant digits.
      expect(Math.abs((seconds * 299_792_458) / metres - 1)).toBeLessThan(0.005);
    }
  }
});

test('the estimated overhead Sun follows the calendar and disappears on the far side', () => {
  const calendar = gregorian('2000-01-01').value;
  function sun(words: string) {
    const date = calendar?.read(words).value?.from;
    if (!date) throw new Error(words);
    return overheadSun(date);
  }
  const noon = sun('2026-06-21 12:00');
  const midnight = sun('2026-06-21 00:00');
  if (!noon || !midnight) throw new Error('No Sun in June.');
  expect(noon[0]).toBe(0);
  expect(noon[1]).toBeCloseTo(23.4, 2);
  expect(project({ surface }, earth, noon, 800, 600)?.y).toBeLessThan(300);
  expect(project({ surface }, earth, midnight, 800, 600)).toBeUndefined();
  expect(sun('2026-12-21 00:00')?.[1]).toBeCloseTo(-23.4);
  expect(sun('2026-03-21 00:00')?.[1]).toBe(0);
  expect(sun('1582-01-01')).toBeUndefined();
});

test('the five parallels follow the globe to its limb and vanish behind the pole', () => {
  const flat = { ...surface, perspective: 0 };
  const lines = latitudeLines({ surface: flat } as Shown, 800, 600);
  expect(lines).toHaveLength(5);
  for (const { latitude, paths } of lines) {
    // For an equatorial observer in parallel projection, every latitude is
    // horizontal, and its half length is the globe radius times the cosine.
    const angle = (latitude * Math.PI) / 180;
    const half = 180 * Math.cos(angle);
    const xs = paths.flat().map(({ x }) => x);
    expect(Math.max(...xs)).toBeCloseTo(400 + half);
    expect(Math.min(...xs)).toBeCloseTo(400 - half);
    expect(paths.flat().every(({ y }) => Math.abs(y - (300 - 180 * Math.sin(angle))) < 0.03)).toBe(true);
  }
  const pole: Surface = {
    ...surface,
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
  };
  expect(latitudeLines({ surface: pole } as Shown, 800, 600).map((line) => line.name)).toEqual([
    'Tropic of Cancer',
    'Arctic Circle',
  ]);
});
