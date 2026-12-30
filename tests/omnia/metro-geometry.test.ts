import { describe, expect, test } from 'vitest';
import { mesh } from '../../apps/omnia/metro/geometry.ts';
import { landmarks } from '../../apps/omnia/metro/landmarks.ts';
import { roman } from '../../apps/omnia/metro/londinium.ts';
import { circumference, plan, type Request, regions, tileOrigin } from '../../apps/omnia/metro/region.ts';
import type { Feature } from '../../apps/omnia/metro/source.ts';

const extent = 4096;
const stride = 8;
const square = (x: number, y: number, w: number, h = w) => [x, y, x + w, y, x + w, y + h, x, y + h, x, y];
const plaza = [25, 25, 25, 75, 75, 75, 75, 25, 25, 25];
const shape = (kind: Feature['kind'], rings: number[][], style = 0, size = 12): Feature => ({
  id: 2026,
  kind,
  rings,
  size,
  style,
});
const draw = (features: Feature[], z = 14, x = 2 ** (z - 1), y = 2 ** (z - 1)) => mesh(features, z, x, y);
const units = (z = 14) => circumference / 2 ** z / Math.cosh(Math.PI / 2 ** z) / extent;
const field = (data: Float32Array, index: number) => data.filter((_, i) => i % stride === index);
const count = (data: Float32Array, kind: number) => field(data, 3).filter((n) => n === kind).length;
function area(data: Float32Array, kind: number) {
  let area = 0;
  for (let i = 0; i < data.length; i += 3 * stride) {
    if (data[i + 3] !== kind) continue;
    const x = data[i] as number,
      y = data[i + 1] as number;
    const ax = (data[i + stride] as number) - x,
      ay = (data[i + stride + 1] as number) - y;
    const bx = (data[i + 2 * stride] as number) - x,
      by = (data[i + 2 * stride + 1] as number) - y;
    area += Math.abs(ax * by - bx * ay) / 2;
  }
  return area;
}

describe('Metro tile geometry', () => {
  test('packs land, parks, water, roads and bridges in compositing order', () => {
    const flat = draw([
      shape('road', [[200, 30, 200, 130]], 7, 8),
      shape('water', [square(0, 0, 200)]),
      shape('park', [square(0, 0, 110)]),
      shape('road', [[100, 20, 100, 20, 200, 20, 200, 80]], 1, 6),
      shape('land', [square(0, 0, 4096)]),
    ]).flat;
    expect(Array.from(new Set(field(flat, 3)))).toEqual([1, 2, 3, 4]);
    expect(count(flat, 4)).toBe(18);
    expect(flat.at(-4)).toBe(7);
    const first = 18 * stride;
    expect(flat[first + 1]).toBeCloseTo(20 * units() - 3);
    expect(flat[first + 6]).toBe(0);
    expect(flat[first + stride + 6]).toBeCloseTo(100 * units());
    expect(flat[first + 6 * stride + 6]).toBeCloseTo(100 * units());
    expect(new Set(field(flat.subarray(first), 7))).toEqual(new Set([-1, 1]));
    expect(flat.every(Number.isFinite)).toBe(true);
  });

  test('a courtyard stays open and both shells extrude exactly once, with one GPU shadow source', () => {
    const building = shape('building', [square(0, 0, 100), plaza, square(150, 0, 20)], 5);
    const { houses } = draw([building]);
    expect(houses.length % (3 * stride)).toBe(0);
    expect(count(houses, 5)).toBe(12 * 6);
    expect(count(houses, 7)).toBe(0);
    expect(area(houses, 6) / units() ** 2).toBeCloseTo(10000 - 2500 + 400, 2);
    expect(new Set(field(houses, 2))).toEqual(new Set([0, 12]));
    expect(new Set(field(houses, 5)).size).toBe(1);
    for (let i = 0; i < houses.length; i += stride) {
      if (houses[i + 3] === 5) {
        expect(houses[i + 7]).toBeGreaterThanOrEqual(0);
        expect(houses[i + 7]).toBeLessThanOrEqual(1);
      }
    }
    const distant = draw([building], 13).houses;
    expect(new Set(field(distant, 3))).toEqual(new Set([6]));
    expect(new Set(field(distant, 2))).toEqual(new Set([0]));
    expect(area(distant, 6) / units(13) ** 2).toBeCloseTo(7900, 2);
    expect(distant[5]).toBe(houses[5]);
  });

  test('only the tile owning the centroid draws an ordinary buffered building on the seam', () => {
    const left = draw([shape('building', [square(extent - 8, 40, 16)])]).houses;
    const right = draw([shape('building', [square(-8, 40, 16)])], 14, 8193).houses;
    expect(left).toHaveLength(0);
    expect(count(right, 5)).toBe(24);
    expect(Math.min(...field(right, 0))).toBeLessThan(0);
    expect(area(right, 6) / units() ** 2).toBeCloseTo(16 ** 2);
  });

  test('wide footprints truncated differently at both source buffers meet without duplicates or artificial walls', () => {
    const west = draw([shape('building', [square(extent - 100, 40, 164, 30)])]).houses;
    const east = draw([shape('building', [square(-64, 40, 154, 30)])], 14, 8193).houses;
    expect(count(west, 5)).toBe(3 * 6);
    expect(count(east, 5)).toBe(3 * 6);
    expect(west[5]).toBe(east[5]);
    expect(Math.max(...field(west, 0))).toBeCloseTo(extent * units());
    expect(Math.min(...field(east, 0))).toBe(0);
    expect((area(west, 6) + area(east, 6)) / units() ** 2).toBeCloseTo(190 * 30, 1);
  });

  test('woodland samples persist across source zooms, respect holes and leave playing fields clear', () => {
    const rings = [square(0, 0, 512), plaza.map((v) => v * 5)];
    const park = shape('park', rings, 1);
    const coarse = draw([park], 13).houses;
    const fine = draw([
      shape(
        'park',
        rings.map((r) => r.map((n) => n * 2)),
        1,
      ),
    ]).houses;
    expect(coarse.length).toBeGreaterThan(100 * 6 * stride);
    expect(coarse.length % (stride * 6)).toBe(0);
    expect(field(coarse, 5)).toEqual(field(fine, 5));
    expect(draw([park, park], 13).houses).toEqual(coarse);
    expect(draw([shape('park', rings, 2)], 13).houses.length).toBe(0);
    expect(draw([park], 12).houses.length).toBe(0);
    for (let i = 0; i < coarse.length; i += stride * 6) {
      const x = (coarse[i] as number) / units(13),
        y = (coarse[i + 1] as number) / units(13);
      expect(x >= 0 && x < 512 && y >= 0 && y < 512).toBe(true);
      expect(x > 125 && x < 375 && y > 125 && y < 375).toBe(false);
      expect(coarse[i + 3]).toBe(8);
      expect(coarse[i + 2]).toBe(coarse[i + 5 * stride + 2]);
    }
  });

  test('a park overlapping water, a playing field and a path stays clear of all three', () => {
    const park = shape('park', [square(0, 0, 960)], 1);
    const lake = shape('water', [square(0, 0, 480, 960)]);
    const pitch = shape('park', [square(480, 0, 480)], 2);
    const path = shape('road', [[0, 700, 960, 700]], 0, 40 * units());
    const trees = draw([park, lake, pitch, path]).houses;
    expect(trees.length).toBeGreaterThan(0);
    expect(trees).toEqual(draw([path, pitch, lake, park]).houses);
    for (let i = 0; i < trees.length; i += 6 * stride) {
      expect((trees[i] as number) / units()).toBeGreaterThan(480);
      expect((trees[i + 1] as number) / units()).toBeGreaterThan(480);
      expect(Math.abs((trees[i + 1] as number) / units() - 700)).toBeGreaterThan(20);
    }
  });

  test('traffic is bounded, moves along the street, and avoids footways and distant tiles', () => {
    const segments = Array.from({ length: 32 }, (_, i) => [20, 40 + 100 * i, 4000, 40 + 100 * i]);
    const road = shape('road', segments, 3, 10);
    const cars = draw([road]).houses;
    expect(draw([road], 13).houses).toHaveLength(0);
    expect(draw([shape('road', segments, 0, 10)]).houses).toHaveLength(0);
    expect(cars.length % (30 * stride)).toBe(0);
    expect(cars.length / (30 * stride)).toBeGreaterThan(100);
    expect(cars.length / (30 * stride)).toBeLessThanOrEqual(384);
    expect(new Set(field(cars, 3))).toEqual(new Set([9]));
    expect(new Set(field(cars, 4))).toEqual(new Set([0, 1, 2, 3]));
    expect(field(cars, 7).every((n) => n === 0)).toBe(true);
    expect(field(cars, 6).some((n) => n > 0) && field(cars, 6).some((n) => n < 0)).toBe(true);
    expect(draw([road]).houses).toEqual(cars);
  });

  test('empty geometry, duplicate vertices and zero area never produce non-finite vertices', () => {
    const { flat, houses } = draw([
      shape('building', [[0, 0, 1, 1, 2, 2]]),
      shape('road', [[0, 0, 0, 0]], 1),
      shape('water', []),
    ]);
    expect(flat.length + houses.length).toBe(0);
  });
});

describe('Metro projection', () => {
  test('adjacent Mercator rows share an exact ground seam after the renderer applies tile scale', () => {
    const centre = [18.9, 69.6] as const;
    const tile: Request = { layer: 'buildings', key: 'n', z: 14, x: 9052, y: 3679 };
    const top = tileOrigin(tile, centre),
      lower = tileOrigin({ ...tile, y: tile.y + 1 }, centre);
    const { flat } = mesh([shape('land', [square(0, 0, extent)])], tile.z, tile.x, tile.y);
    const maxY = Math.max(...field(flat, 1));
    expect(top.y + maxY * top.scale).toBeCloseTo(lower.y, 3);
    expect(top.x).toBe(lower.x);
  });

  test('each installed city has an unbroken central tile for every layer from overview to street', () => {
    let gaps = 0;
    for (const r of Object.values(regions))
      for (const width of [13500, 3200, 175])
        for (const aspect of [0.5, 1.6]) {
          const tasks = plan(r.ground, width, aspect);
          const visible = new Set<string>();
          for (const task of tasks) {
            const { x, y, size } = tileOrigin(task, r.ground);
            if (x <= 0 && y <= 0 && x + size > 0 && y + size > 0) visible.add(task.layer);
          }
          if (visible.size !== 3 || new Set(tasks.map((t) => t.key)).size !== tasks.length) gaps++;
        }
    expect(gaps).toBe(0);
  });
});

test('Londinium keeps one street plan across levels, with its own historic bank and no motors', () => {
  const london = [-0.09, 51.513] as const;
  const gather = (z: number) => {
    const n = 2 ** z;
    const x0 = Math.floor((n * (180 + london[0])) / 360);
    const y0 = Math.floor((n * (1 - Math.asinh(Math.tan((london[1] * Math.PI) / 180)) / Math.PI)) / 2);
    const parcels = new Map<number, Feature>();
    for (let x = x0 - 2; x <= x0 + 2; x++)
      for (let y = y0 - 2; y <= y0 + 2; y++) {
        const rows = roman(z, x, y);
        if (!rows.length) continue;
        const at = tileOrigin({ x, y, z, key: '', layer: 'buildings' }, london);
        const { houses } = mesh(rows, z, x, y);
        expect(houses.every(Number.isFinite)).toBe(true);
        expect(count(houses, 9)).toBe(0);
        for (const f of rows)
          parcels.set(f.id as number, {
            ...f,
            rings: f.rings.map((r) => r.map((v, i) => (v * at.size) / extent + (i % 2 ? at.y : at.x))),
          });
      }
    return parcels;
  };
  expect(gather(10).size).toBe(0);
  expect(roman(14, 8192, 8192)).toEqual([]);
  const close = gather(14),
    far = gather(11);
  expect(close.size).toBeGreaterThan(2000);
  expect(new Set(close.keys())).toEqual(new Set(far.keys()));
  let drift = 0;
  for (const [id, f] of close) {
    const other = far.get(id)?.rings.flat() as number[];
    for (const [i, x] of f.rings.flat().entries())
      drift = Math.max(drift, Math.abs(x - (other[i] as number)));
  }
  expect(drift).toBeLessThan(0.001);
  const bank = Array.from(close.values())
    .filter((f) => f.kind === 'water')
    .flatMap((f) => f.rings);
  expect(bank).toHaveLength(2);
  function submerged(x: number, y: number, ring: number[]) {
    let inside = false;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const a = ring[i] as number,
        b = ring[i + 1] as number,
        c = ring[j] as number,
        d = ring[j + 1] as number;
      if (b > y !== d > y && x < a + ((y - b) * (c - a)) / (d - b)) inside = !inside;
    }
    return inside;
  }
  const wet = new Set<number>();
  for (const [id, f] of close) {
    // Quays, moored boats and the bridge sit over the Thames.
    if (f.kind !== 'building' || f.style >= 8) continue;
    for (const line of f.rings)
      for (let i = 0; i < line.length; i += 2)
        if (bank.some((r) => submerged(line[i] as number, line[i + 1] as number, r))) wet.add(id);
  }
  expect(wet.size).toBe(0);
});

test('a registered elliptical landmark opens a solid roof only at the matching geographic anchor', () => {
  const centre = [12.49232, 41.89021] as const;
  for (const z of [11, 12, 13, 14]) {
    const n = 2 ** z;
    const x = Math.floor((n * (180 + centre[0])) / 360);
    const y = Math.floor((n * (1 - Math.asinh(Math.tan((centre[1] * Math.PI) / 180)) / Math.PI)) / 2);
    const at = tileOrigin({ x, y, z, key: '', layer: 'buildings' }, centre);
    const ring = Array.from({ length: 28 }, (_, i) => {
      const t = (i * Math.PI) / 14;
      return [((88 * Math.cos(t) - at.x) * extent) / at.size, ((73 * Math.sin(t) - at.y) * extent) / at.size];
    }).flat();
    const source = [shape('building', [ring])];
    const refined = landmarks(source, z, x, y);
    expect(source).toHaveLength(1);
    expect(landmarks(source, z, x + 1, y)).toBe(source);
    expect(refined.length).toBeGreaterThan(12);
    expect(new Set(refined.map((r) => r.style))).toEqual(new Set([11, 12]));
    expect(Math.max(...refined.map((r) => r.size))).toBe(48);
    const observed = [shape('building', [ring, ring.toReversed()])];
    expect(landmarks(observed, z, x, y)).toBe(observed);
    const smallHouse = [
      shape('building', [
        square(((-at.x - 6) * extent) / at.size, ((-at.y - 6) * extent) / at.size, (12 * extent) / at.size),
      ]),
    ];
    expect(landmarks(smallHouse, z, x, y)).toBe(smallHouse);
    // The open arena survives tessellation at every level of detail.
    const { houses } = mesh(source, z, x, y);
    let nearest = Infinity;
    for (let i = 0; i < houses.length; i += stride)
      nearest = Math.min(
        nearest,
        Math.hypot(at.x + at.scale * (houses[i] as number), at.y + at.scale * (houses[i + 1] as number)),
      );
    expect(nearest).toBeCloseTo(23, 2);
    expect(houses.byteLength).toBeLessThan(650000);
  }
});
