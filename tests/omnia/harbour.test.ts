import { expect, test } from 'vitest';
import { type Harbour, portAt } from '../../apps/omnia/harbour.ts';

const wharf: Harbour['ports'][number] = {
  from: [-200, 0],
  to: [200, 0],
  out: [0, 1],
  length: 100,
  count: 4,
  since: 1700,
  until: 1980,
};
const ferry: Harbour['routes'][number] = {
  line: [
    [0, 0],
    [1000, 0],
  ],
  since: 1750,
  density: 1,
};
const harbour: Harbour = { ports: [wharf], routes: [{ ...ferry, density: 2 }] };

test('piers arrive in stages and leave on the closing date while the ferry continues', () => {
  const schedule = [
    [1699, 0, 0],
    [1700, 1, 0],
    [1702, 2, 0],
    [1713, 3, 0],
    [1715, 4, 0],
    [1749, 4, 0],
    [1750, 4, 1],
    [1822, 4, 1],
    [1823, 4, 2],
    [1979, 4, 2],
    [1980, 0, 2],
  ] as const;
  for (const [year, piers, boats] of schedule) {
    const result = portAt(harbour, year);
    expect([result.piers, result.boats], String(year)).toEqual([piers, boats]);
    expect(result.vertices.length === 0).toBe(piers + boats === 0);
  }
});

test('a fresh date, a return from the future and a return from the past give the same triangles', () => {
  const frame = (year: number) => portAt(harbour, year).vertices;
  const original = frame(1880).slice();
  expect(frame(1881)).not.toEqual(original);
  frame(2025);
  expect(frame(1880)).toEqual(original);
  frame(1680);
  expect(frame(1880)).toEqual(original);
  expect(original.length % 15).toBe(0);
  expect(original.every((v, i) => Number.isFinite(v) && (i % 5 < 2 || (v >= 0 && v <= 1)))).toBe(true);
});

test('the first pier extends out from the middle of its own section of waterfront', () => {
  const { vertices } = portAt(harbour, 1700);
  const east = vertices.filter((_, i) => i % 5 === 0);
  const north = vertices.filter((_, i) => i % 5 === 1);
  expect(Math.max(...east.map((x) => Math.abs(x + 150)))).toBeLessThan(20);
  expect(Math.min(...north)).toBeLessThan(0);
  expect(Math.max(...north)).toBeGreaterThan(60);
});

function boat(year: number, line = ferry.line) {
  return portAt({ ports: [], routes: [{ ...ferry, line }] }, year);
}

test('a ferry follows distance along the route, even with repeated points or a bend', () => {
  const east = boat(1800).vertices;
  expect(
    boat(1800, [
      [0, 0],
      [0, 0],
      [50, 0],
      [1000, 0],
    ]).vertices,
  ).toEqual(east);
  // At this date the ferry lies on the second leg, 50 m east and then north.
  const bent = boat(1800, [
    [0, 0],
    [50, 0],
    [50, 950],
  ]).vertices;
  expect(bent.length).toBeGreaterThan(0);
  expect(bent.length).toBe(east.length);
  for (let i = 0; i < east.length; i += 5) {
    const [x = 0, y = 0] = east.subarray(i, i + 2);
    expect(bent[i]).toBeCloseTo(50 - y, 3);
    expect(bent[i + 1]).toBeCloseTo(x - 50, 3);
  }
  expect(
    boat(1800, [
      [7, 9],
      [7, 9],
    ]),
  ).toEqual({ vertices: new Float32Array(), piers: 0, boats: 0 });
});

test('sail, steam and motor eras change the vessel and its wake on the same route', () => {
  const beam = (year: number) => {
    const north = boat(year).vertices.filter((_, i) => i % 5 === 1);
    return Math.max(...north) - Math.min(...north);
  };
  expect(beam(1829)).toBeLessThan(beam(1830));
  expect(beam(1830)).toBe(beam(1959));
  expect(beam(1959)).toBeGreaterThan(beam(1960));
});
