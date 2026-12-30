import { expect, test } from 'vitest';
import { GROUPS, infallAt } from '../../engine/stages/space/infall.ts';

test('infall transfers one budget from gas to bound groups, their debris and back to gas', () => {
  for (const seed of [1, 17, 101, 389, 27466]) {
    let inclined = 0;
    let peak = 0;
    let stripped = 0;
    let leftover = 1;
    let furthest = 0;
    let error = 0;
    let count = 0;
    for (let tick = 0; tick <= 200; tick += 1) {
      const groups = infallAt(seed, tick / 200);
      count = Math.max(count, groups.length);
      let light = 0;
      for (const { bound, stripped: tail, centre, along, core, long, wide } of groups) {
        const [x, y, z] = centre;
        const [a, b, c] = along;
        error = Math.max(error, Math.abs(Math.hypot(a, b, c) - 1), Math.abs(x * a + y * b + z * c));
        // A complete ellipsoid inside the support has the full integral at every inclination.
        furthest = Math.max(furthest, Math.hypot(x, y, z) + Math.max(2.25 * core, long, wide));
        inclined = Math.max(inclined, Math.abs(z));
        stripped = Math.max(stripped, tail);
        peak = Math.max(peak, bound);
        light += bound + tail;
        if (Math.min(core, long, wide) <= 0 || Math.min(bound, tail) < 0) throw new Error('Invalid kernel');
      }
      leftover = Math.min(leftover, 1 - light);
    }
    expect(count).toBeLessThanOrEqual(GROUPS);
    expect(peak).toBeGreaterThan(0.1);
    expect(stripped).toBeGreaterThan(0.05);
    expect(leftover).toBeGreaterThan(0);
    expect(inclined).toBeGreaterThan(0.1);
    expect(furthest).toBeLessThan(1);
    expect(error).toBeLessThan(1e-12);
    expect(infallAt(seed, 0)).toEqual([]);
    expect(infallAt(seed, 1)).toEqual([]);
  }
});

test('the first and last groups join the diffuse disc without a jump', () => {
  for (const t of [1e-6, 1 - 1e-6]) {
    const groups = infallAt(17, t);
    expect(groups.length).toBe(1);
    expect(groups.reduce((sum, group) => sum + group.bound + group.stripped, 0)).toBeLessThan(1e-8);
  }
});
