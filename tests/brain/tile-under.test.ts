import { expect, test } from 'vitest';
import { type Direction, directionIn, FACES } from '../../contract/tiles.ts';
import { placeIn, tileUnder } from '../../engine/brain/tiles.ts';
import { chances } from './views.ts';

/* Which tile lies under a place, and where in it. */

const lot = chances(77n);

function anyWay(): Direction {
  const [height, round] = [lot.between(-1, 1), lot.between(-Math.PI, Math.PI)];
  const wide = Math.sqrt(1 - height * height);
  return [wide * Math.cos(round), wide * Math.sin(round), height];
}

test('the tile under a place holds it, and says where in it that lies', () => {
  for (let round = 0; round < 500; round += 1) {
    const [way, level] = [anyWay(), lot.whole(0, 24)];
    const tile = tileUnder(level, way);
    const [across, up] = placeIn(tile, way) as readonly [number, number];
    for (const share of [across, up]) {
      expect(share).toBeGreaterThanOrEqual(-1e-7);
      expect(share).toBeLessThanOrEqual(1 + 1e-7);
    }
    const there = directionIn(tile, across, up);
    expect(Math.hypot(...there.map((part, axis) => part - (way[axis] as number)))).toBeLessThan(1e-12);
  }
});

test('it lies in the tile under that place at the level before', () => {
  for (let round = 0; round < 100; round += 1) {
    const [way, level] = [anyWay(), lot.whole(1, 24)];
    const { face, x, y } = tileUnder(level, way);
    expect(tileUnder(level - 1, way)).toEqual({ face, level: level - 1, x: x >> 1, y: y >> 1 });
  }
});

test('a place on the far side of the globe is none in a tile', () => {
  for (const { middle } of FACES) {
    const tile = tileUnder(3, middle);
    expect(placeIn(tile, middle)).toBeDefined();
    expect(placeIn(tile, [-middle[0], -middle[1], -middle[2]])).toBeUndefined();
  }
});
