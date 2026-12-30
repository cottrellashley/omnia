import type { Pair } from '../../../contract/places.ts';
import inventory from './crossings.json' with { type: 'json' };
import { local } from './region.ts';

type Bridge = {
  name: string;
  from: number;
  until?: number;
  north: Pair;
  south: Pair;
  width: number;
  piers: number;
  shopsUntil?: number;
  towerSpacing?: number;
  source: string;
};
const routes = inventory as unknown as Record<string, Bridge[]>;
// Approximate form in metres. Keep the dated spans separate from the visual recipe.
export function crossings(city: string, year: number) {
  return (routes[city] ?? [])
    .filter((b) => b.from <= year && (b.until === undefined || year < b.until))
    .map((b) => ({
      ...b,
      occupied: !!b.shopsUntil && year < b.shopsUntil,
    }));
}
export function crossingMesh(bridges: ReturnType<typeof crossings>, centre: Pair) {
  const vertices: number[] = [];
  for (const bridge of bridges) {
    const [x, y] = local(bridge.north, centre),
      [sx, sy] = local(bridge.south, centre);
    const length = Math.hypot(sx - x, sy - y),
      ux = (sx - x) / length,
      uy = (sy - y) / length;
    function box(
      t: number,
      side: number,
      len: number,
      width: number,
      base: number,
      top: number,
      style: number,
    ) {
      const a = t - len / 2,
        b = t + len / 2,
        c = side - width / 2,
        d = side + width / 2;
      const corners = [
        [a, c],
        [a, d],
        [b, d],
        [b, c],
      ] as const;
      const seed = Math.abs(Math.sin(t * 317 + side));
      function put(i: number, h: number, k: number, light: number) {
        const [along, off] = corners[i] ?? corners[0];
        vertices.push(x + ux * along - uy * off, y + uy * along + ux * off, h, k, style, seed, along, light);
      }
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4,
          light = i === 1 || i === 2 ? 0.98 : 0.36;
        put(i, base, 5, light);
        put(j, base, 5, light);
        put(i, top, 5, light);
        put(i, top, 5, light);
        put(j, base, 5, light);
        put(j, top, 5, light);
      }
      for (const i of [0, 1, 2, 2, 3, 0]) put(i, top, 6, i === 1 || i === 2 ? 1 : -1);
    }
    const w = bridge.width;
    box(length / 2, 0, length, w, 2.5, 4, 13);
    for (const side of [-1, 1]) box(length / 2, side * (w / 2 - 0.4), length, 0.9, 4, 5.3, 14);
    for (let i = 1; i <= bridge.piers; i++) {
      const t = bridge.towerSpacing
        ? length / 2 + (i - 1.5) * bridge.towerSpacing
        : (length * i) / (bridge.piers + 1);
      box(t, 0, bridge.towerSpacing ? 21 : 5, w + 5, 0, 3, 14);
      if (bridge.towerSpacing) {
        for (const side of [-1, 1]) {
          box(t, side * 10, 17, 7, 3, 48, 14);
          for (const end of [-1, 1]) {
            box(t + end * 7, side * 10, 4, 7, 45, 54, 14);
            box(t + end * 7, side * 10, 3, 5, 54, 58, 15);
          }
        }
        box(t, 0, 16, 23, 24, 50, 14);
        box(t, 0, 12, 18, 50, 55, 15);
        const end = i === 1 ? -1 : 1;
        for (const side of [-1, 1]) {
          for (let j = 0; j < 21; j++) {
            const h = 6 + 33 * (1 - j / 21) ** 2;
            box(t + end * j * 5, side * 9, 5.2, 1.3, h, h + 2, 15);
            if (j % 2 === 0) box(t + end * j * 5, side * 9, 0.85, 0.9, 4, h, 15);
          }
        }
      }
    }
    if (bridge.towerSpacing)
      for (const side of [-1, 1]) box(length / 2, side * 6, bridge.towerSpacing, 4, 39, 43, 15);
    if (bridge.occupied)
      for (let i = 1; i < length / 8 - 1; i++) {
        if (i % 8 === 0) continue;
        for (const side of [-1, 1]) box(i * 8, side * 6, 7.65, 6.5, 4, 12 + 4 * Math.sin(i * 6.6 + side), 1);
      }
  }
  return new Float32Array(vertices);
}
