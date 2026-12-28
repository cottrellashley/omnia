import { describe, expect, test } from 'vitest';
import { type Planet, tilesFor } from '../../apps/omnia/atlas.ts';
import { between, distance, hold, pinAt, position, under, wrap } from '../../apps/omnia/globe.ts';
import type { Pair } from '../../contract/places.ts';

const radius = 97_000;
const source: Planet = { credit: 'Made up', local: 5, finest: 15, tiles: 'https://survey.invalid/' };
const widthAt = (level: number) => (1.42 * 2 * Math.PI * radius) / 2 ** level;
const side = 16;
const tables = 4;

// The geographic grid has twice as many columns as rows. Longitude wraps, latitude ends.
function tileAt([lon, lat]: Pair, level: number) {
  const rows = 2 ** level;
  const row = Math.min(rows - 1, Math.floor(((90 - lat) / 180) * rows));
  const col = Math.floor(((lon + 180) / 360) * (2 * rows)) % (2 * rows);
  return `${level}/${row}/${col}`;
}

/** Follow a ray through the shader's RG lookup table. There are two bytes per entry. */
function sampled(plan: ReturnType<typeof tilesFor>, i: number, longitude: number, latitude: number) {
  const [east = 0, south = 0, scale = 0] = plan.grids.subarray(4 * i);
  const x = side / 2 + Math.floor(east + scale * longitude);
  const y = side / 2 + Math.floor(south - scale * latitude);
  const at = 2 * (x + side * (y + side * i));
  return plan.targets.find((tile) => tile.at === at)?.key;
}

describe('the photographic atlas', () => {
  test('the overview stands alone, then the disk level fades in before any remote request', () => {
    const view = (z: number) => tilesFor([0, 0], widthAt(z), radius, 1, source);
    expect(view(2).targets).toEqual([]);
    const middle = view(4.5);
    expect(middle.grids[3]).toBeCloseTo(0.5);
    expect(middle.targets.length).toBeGreaterThan(0);
    for (const { key, z, url } of middle.targets) {
      expect(z).toBe(source.local);
      expect(url).toBe(`images/globe/${key.slice(2)}.jpg`);
    }
    const near = view(5.5);
    expect(near.grids[3]).toBe(1);
    expect(near.grids[7]).toBeCloseTo(0.5);
    expect(near.targets.some((t) => t.z === 6)).toBe(true);
    for (const tile of near.targets)
      if (tile.z === 6) expect(tile.url).toBe(`${source.tiles}${tile.key}.jpg`);
  });

  test('a point on either side of the date line resolves into its geographic tile at every level', () => {
    for (const eye of [
      [179.99, 17],
      [-179.99, -17],
    ] as const) {
      const plan = tilesFor(eye, widthAt(9.5), radius, 1.4, source);
      for (const [i, z] of [5, 8, 9, 10].entries()) {
        expect(plan.grids[i * 4 + 2]).toBeCloseTo(2 ** z / 180);
        for (const dx of [-0.08, 0, 0.08])
          for (const dy of [-0.08, 0, 0.08]) {
            expect(sampled(plan, i, dx, dy)).toBe(tileAt([wrap(eye[0] + dx), eye[1] + dy], z));
          }
      }
    }
  });

  test('the poles stay in their last valid row and a rounded longitude never crosses early', () => {
    for (const eye of [
      [-180, 90],
      [180, -90],
      [179.9999999, 17.3],
      [0, -89.9999999],
    ] as const) {
      const plan = tilesFor(eye, widthAt(18), radius, 1, source);
      for (const [i, z] of [5, 13, 14, 15].entries()) {
        expect(sampled(plan, i, 0, 0)).toBe(tileAt(eye, z));
      }
    }
  });

  test('even a tall or wide screen at a pole asks for a bounded set of distinct, addressable tiles', () => {
    let busiest = 0;
    for (const lat of [-90, -76, 0, 89.99, 90])
      for (const aspect of [0.2, 1, 5])
        for (const level of [4.5, 7.5, 13.7, 15, 22]) {
          const eye: Pair = [-180, lat];
          const plan = tilesFor(eye, widthAt(level), radius, aspect, source);
          const { targets, grids } = plan;
          busiest = Math.max(busiest, targets.length);
          expect(targets.length).toBeLessThanOrEqual(156);
          expect(grids.length).toBe(4 * tables);
          expect(new Set(targets.map((t) => t.key)).size).toBe(targets.length);
          expect(new Set(targets.map((t) => t.at)).size).toBe(targets.length);
          expect(
            targets.every(({ at }) => at % 2 === 0 && at >= 0 && at + 1 < 2 * side * side * tables),
          ).toBe(true);
          expect(
            targets.every(({ key, z, score }) => {
              const [, row = -1, col = -1] = key.split('/').map(Number);
              const n = 2 ** z;
              return (
                z >= source.local &&
                z <= source.finest &&
                row >= 0 &&
                row < n &&
                col >= 0 &&
                col < 2 * n &&
                Number.isFinite(score)
              );
            }),
          ).toBe(true);
          const finest = Math.min(source.finest, Math.ceil(level));
          // A very narrow view can exhaust all slots at the pole. Its disk fallback has to survive.
          const levels =
            finest === source.local ? [source.local] : [source.local, finest - 2, finest - 1, finest];
          for (const [i, z] of levels.entries()) {
            expect(sampled(plan, i, 0, 0)).toBe(tileAt(eye, z));
          }
        }
    expect(busiest).toBe(156);
  });

  test('returning to a view asks for the same pages in the same order, with no extra level past the limit', () => {
    const first = tilesFor([3, 58], widthAt(19), radius, 1.5, source);
    tilesFor([-31, -85], widthAt(4), radius, 0.95, source);
    expect(tilesFor([3, 58], widthAt(19), radius, 1.5, source)).toEqual(first);
    expect(new Set(first.targets.map((t) => t.z))).toEqual(new Set([5, 13, 14, 15]));
    const disk = tilesFor([3, 58], widthAt(19), radius, 1.5, { ...source, finest: 5 });
    expect(new Set(disk.targets.map((t) => t.z))).toEqual(new Set([5]));
  });
});

describe('the north-up globe', () => {
  test('a ray in the sky and a pin on the hidden hemisphere have no position', () => {
    expect(under([0, 0], radius, 1, radius)).toBeUndefined();
    expect(pinAt([0, 0], [180, 0], radius)).toBeUndefined();
    expect(pinAt([0, 0], [0, 0], radius)).toEqual([0, 0]);
    expect(under([0, 0], radius, 0, radius)).toEqual([90, 0]);
    expect(pinAt([0, 0], [0, 30], radius)?.[1]).toBeCloseTo(radius / 2);
    expect(pinAt([0, 0], [-30, 0], radius)?.[0]).toBeCloseTo(-radius / 2);
  });

  test('the chosen point stays under the pointer as the camera moves and zooms', () => {
    // Stay on the front branch of the inverse, before a ray can cross a pole.
    let error = 0;
    for (const lon of [-180, -175, -24, 0, 152, 179.99])
      for (const lat of [-55, -23, 0, 12, 55]) {
        const eye: Pair = [lon, lat];
        for (let i = -7; i <= 7; i++)
          for (let j = -4; j <= 4; j++) {
            const x = (i * radius) / 10,
              y = (j * radius) / 10;
            const point = under(eye, x, y, radius);
            if (!point) throw new Error('An interior ray missed the globe.');
            const projected = pinAt(eye, point, radius);
            if (!projected) throw new Error('A point became hidden on the visible side.');
            const recovered = hold(point, x, y, radius);
            const closer = hold(point, x / 2, y / 2, radius);
            const again = under(closer, x / 2, y / 2, radius);
            if (!again) throw new Error('A zoom left the globe.');
            error = Math.max(
              error,
              Math.hypot(projected[0] - x, projected[1] - y),
              distance(eye, recovered, radius),
              distance(point, again, radius),
            );
          }
      }
    expect(error).toBeLessThan(1e-6);
  });

  test('a flight and a distance take the short way over the date line', () => {
    const from: Pair = [179, 0],
      to: Pair = [-179, 0];
    expect(between(from, to, 0)).toEqual(from);
    expect(between(from, to, 0.5)).toEqual([-180, 0]);
    expect(between(to, from, 0.25)).toEqual([-179.5, 0]);
    expect(between(from, to, 1)).toEqual(to);
    expect(distance(from, to, radius)).toBeCloseTo((Math.PI * radius) / 90);
    expect(distance(from, to, radius)).toBe(distance(to, from, radius));
    expect(distance([0, 0], [180, 0], radius)).toBeCloseTo(Math.PI * radius);
    expect(position(721, 93)[0]).toBe(1);
    expect(position(-721, -93)[0]).toBe(-1);
    expect(position(0, 93)[1]).toBeLessThan(90);
    expect(position(0, -93)[1]).toBeGreaterThan(-90);
  });
});
