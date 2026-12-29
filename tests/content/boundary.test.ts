import { expect, test } from 'vitest';
import { toDirection } from '../oracles/distances.ts';
import { covers, layersOn } from './covered.ts';
import { cosmos, dateOf } from './sky.ts';

const NAME = 'New Jersey state boundary';
const at = (when: string) => layersOn(dateOf(when), ({ name }) => name === NAME);

test('the two Census editions cover just the years that they describe', () => {
  const from = '2025-01-01 00:00';
  const until = '2027-01-01 00:00';
  expect(cosmos.release.firstView.layers).not.toContain(NAME);
  expect(cosmos.release.layers).toContain(NAME);
  expect(cosmos.release.layerDates).toContainEqual({ name: NAME, from: dateOf(from), until: dateOf(until) });
  expect(at('2024-12-31 23:59:59')).toEqual([]);
  expect(at(from)).toHaveLength(1);
  expect(at(until)).toEqual([]);
  expect(at('2026-12-31 23:59:59')).toEqual(at(from));
  expect(at('1850-01-01')).toEqual([]);
});

test('the Hudson separates Jersey City from Manhattan, and the line has no material', () => {
  const when = '2026-09-22 19:00';
  const layers = at(when);
  expect(layers[0]).toMatchObject({ shown: 'when asked', look: 'boundary', change: 'jumps' });
  expect(layers[0]?.material).toBeUndefined();
  expect(layers[0]?.keys[0]?.shapes).toHaveLength(3);
  for (const [lon, lat, inside] of [
    [-74.045, 40.72, true],
    [-74.005, 40.72, false],
    [-74.03, 40.75, true],
    [-73.998, 40.75, false],
    [-74.75, 40.22, true],
    [-75.16, 39.95, false],
  ] as const) {
    expect(covers(layers, toDirection([lon, lat]), dateOf(when)), `${lon},${lat}`).toBe(inside);
  }
});
