import { expect, test } from 'vitest';
import { directionOf, dot } from '../../contract/directions.ts';
import type { Direction } from '../../contract/tiles.ts';
import { awayFromEye, axesOnGround, axesOver, TILT, tiltingOf } from '../../contract/tilt.ts';
import { randomPlace } from '../cook/shapes.ts';
import { randomWholes } from '../random.ts';

test('the axes of a picture are 1 long and lie at right angles, at every place, heading and tilt', () => {
  const random = randomWholes(1511n);
  for (let round = 0; round < 500; round += 1) {
    const facing = { heading: random(0, 359), tilt: random(0, TILT) };
    const { right, up, toward } = axesOver({ middle: randomPlace(random) }, facing);
    for (const axis of [right, up, toward]) expect(dot(axis, axis)).toBeCloseTo(1, 12);
    for (const [one, other] of [
      [right, up],
      [up, toward],
      [toward, right],
    ] as const) {
      expect(Math.abs(dot(one, other))).toBeLessThan(1e-12);
    }
    // Seen from the end of the way to the eye, up lies a quarter of a turn against the clock from right.
    expect(
      right[0] * (up[1] * toward[2] - up[2] * toward[1]) +
        right[1] * (up[2] * toward[0] - up[0] * toward[2]) +
        right[2] * (up[0] * toward[1] - up[1] * toward[0]),
    ).toBeCloseTo(1, 12);
  }
});

test('from straight above, the heading alone says which way is up, and the eye lies over the place', () => {
  const place = [12, 41] as const;
  expect(axesOver({ middle: place }, { heading: 0, tilt: 0 }).toward).toEqual(directionOf(place));
  expect(axesOnGround({ heading: 0, tilt: 0 })).toEqual({
    right: [1, 0, 0],
    up: [0, 1, 0],
    toward: [0, 0, 1],
  });
  expect(axesOnGround({ heading: 90, tilt: 0 })).toEqual({
    right: [0, -1, 0],
    up: [1, 0, 0],
    toward: [0, 0, 1],
  });
});

test('at the fixed tilt a wall that faces the eye and the ground before it are seen alike', () => {
  for (const heading of [0, 20, 90, 200, 359]) {
    const { toward, up } = axesOnGround({ heading, tilt: TILT });
    const [east, north] = awayFromEye(heading);
    const [wall, level]: Direction[] = [
      [0 - east, 0 - north, 0],
      [0, 0, 1],
    ];
    expect(dot(toward, wall as Direction)).toBeCloseTo(Math.SQRT1_2, 12);
    expect(dot(toward, level as Direction)).toBeCloseTo(Math.SQRT1_2, 12);
    // What stands up goes up in the picture, and so does what lies further off.
    expect(dot(up, level as Direction)).toBeGreaterThan(0);
    expect(dot(up, [east, north, 0])).toBeGreaterThan(0);
  }
});

test('the eye has leaned back before the edge of a globe could come into the picture', () => {
  for (const radius of [1e3, 1.7e6, 6.4e6, 7e8]) {
    const { from, to } = tiltingOf(radius);
    expect(to).toBeLessThan(from);
    expect(to).toBeLessThan(0.29 * radius);
  }
});
