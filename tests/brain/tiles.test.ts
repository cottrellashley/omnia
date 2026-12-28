import { expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { type Direction, directionIn, levelFor, type Tile } from '../../contract/tiles.ts';
import { type Sight, tilesIn } from '../../engine/brain/tiles.ts';
import { type Axes, eachInto, lookingFrom, turnedLeft, UPRIGHT } from '../../engine/brain/vectors.ts';
import { type Sight as SightOfOracle, tilesSeen } from '../oracles/tiles.ts';
import { type Chances, chances } from './views.ts';

/** The latitude at which three faces of the cube round a globe meet, at longitude 45. */
const CORNER = (Math.atan(Math.SQRT1_2) * 180) / Math.PI;

/** A globe in a picture, once as the brain is told of it and once as the oracle is. */
interface Sights {
  readonly mine: Sight;
  readonly exact: SightOfOracle;
  /** The level that is as sharp as the picture. */
  readonly level: number;
}

/** Any globe in any picture: from any side, larger or smaller than the picture, in its middle or beside it. */
function randomSights(lot: Chances): Sights {
  const side: Pair = [
    lot.isSo(4) ? lot.oneOf([-180, -90, -45, 0, 45, 90]) : lot.between(-180, 180),
    lot.isSo(4) ? lot.oneOf([-90, -45, 0, CORNER, 45, 90]) : (Math.asin(lot.between(-1, 1)) * 180) / Math.PI,
  ];
  const eye = turnedLeft(lookingFrom(side), lot.isSo(3) ? 0 : lot.between(-180, 180));
  const radius = 10 ** lot.between(-1.7, 4);
  const halves = lot.oneOf<Pair>([
    [8 / 9, 1 / 2],
    [1 / 2, 1 / 2],
    [1 / 2, 1.1],
    [1.2, 1 / 2],
  ]);
  const [aside, up] = [0, 1].map(() => (lot.isSo() ? 0 : lot.between(-0.6, 0.6))) as [number, number];
  const pixel = 1 / 720;
  return {
    mine: { axes: eachInto(eye, UPRIGHT), at: [aside, up, -radius], radius, halves },
    exact: {
      eye: eye as Axes,
      edges: {
        left: (-halves[0] - aside) / radius,
        right: (halves[0] - aside) / radius,
        bottom: (-halves[1] - up) / radius,
        top: (halves[1] - up) / radius,
      },
    },
    level: Math.min(levelFor(radius, pixel), lot.whole(0, 24)),
  };
}

test('the tiles that a picture shows are those of the oracle, on its own level and on coarser ones', {
  timeout: 60_000,
}, () => {
  const lot = chances(91n);
  let [tiles, touched] = [0, 0];
  for (let at = 0; at < 1500; at += 1) {
    const { mine, exact, level } = randomSights(lot);
    for (const one of new Set([level, lot.whole(0, level + 1)])) {
      const found = tilesIn(mine, one);
      const [names, others] = [found, tilesSeen(exact, one)].map((all) => new Set(all.map(inShort)));
      const words = `${JSON.stringify(mine)} at level ${one}`;
      expect(
        [...(names ?? [])].filter((name) => !others?.has(name)),
        words,
      ).toEqual([]);
      expect(names?.size).toBe(found.length);
      for (const tile of tilesSeen(exact, one)) {
        tiles += 1;
        if (names?.has(inShort(tile))) continue;
        // The oracle lists what the picture only touches as well. Nothing of such a tile can be seen.
        expect(deepest(exact, tile), `${inShort(tile)} of ${words}`).toBeLessThan(1e-9);
        touched += 1;
      }
    }
  }
  expect(tiles).toBeGreaterThan(30_000);
  expect(touched).toBeLessThan(tiles / 100);
});

test('the tiles come from the middle of the picture outward, so what matters most is asked for first', () => {
  const lot = chances(92n);
  for (let at = 0; at < 300; at += 1) {
    const { mine, exact, level } = randomSights(lot);
    const { left, right, bottom, top } = exact.edges;
    const far = tilesIn(mine, level).map((tile) => {
      const [aside, up] = seenFrom(exact, directionIn(tile, 0.5, 0.5));
      return Math.hypot(aside - (left + right) / 2, up - (bottom + top) / 2);
    });
    for (const [at, next] of far.slice(1).entries()) expect(next).toBeGreaterThan((far[at] ?? 0) - 1e-9);
  }
});

function inShort({ face, level, x, y }: Tile): string {
  return `${face} ${level} ${x} ${y}`;
}

/** Where a point of a globe is seen, in radii: to the right, up, and toward the eye. */
function seenFrom({ eye }: SightOfOracle, point: Direction): Direction {
  return eye.map((way) => way[0] * point[0] + way[1] * point[1] + way[2] * point[2]) as unknown as Direction;
}

/** How far inside a picture the point of a tile lies that lies furthest inside, in radii. Less than 0 is outside. */
function deepest(sight: SightOfOracle, tile: Tile): number {
  const { left, right, bottom, top } = sight.edges;
  const within = (across: number, up: number) => {
    const [x, y, z] = seenFrom(sight, directionIn(tile, across, up));
    return Math.min(z, x - left, right - x, y - bottom, top - y);
  };
  // It is looked for on a net of points, and then on a finer one round the best of them, and so on.
  let [across, up, wide] = [0.5, 0.5, 0.5];
  let best = Number.NEGATIVE_INFINITY;
  for (; wide > 1e-9; wide /= 3) {
    const [middle, height] = [across, up];
    for (let step = 0; step < 17 * 17; step += 1) {
      const inTile = (from: number, at: number) => Math.min(1, Math.max(0, from + (wide * (at - 8)) / 8));
      const [x, y] = [inTile(middle, step % 17), inTile(height, Math.floor(step / 17))];
      const far = within(x, y);
      if (far > best) [best, across, up] = [far, x, y];
    }
  }
  return best;
}
