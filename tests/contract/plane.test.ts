import { expect, test } from 'vitest';
import { directionOf, dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt, degreesOf, offsetOf, pairOf, wayTo } from '../../contract/plane.ts';
import { randomPlace } from '../cook/shapes.ts';
import { randomWholes } from '../random.ts';

const RADIUS = 6e6;

test('a place in metres comes back the same through its longitude and latitude, on the poles too', () => {
  const random = randomWholes(1501n);
  const middles: Pair[] = [
    [0, 90],
    [70, 90],
    [-180, -90],
    ...Array.from({ length: 60 }, () => randomPlace(random)),
  ];
  for (const middle of middles) {
    const compass = compassAt(middle);
    for (let round = 0; round < 20; round += 1) {
      const place = [random(-20_000, 20_000), random(-20_000, 20_000)] as const;
      const pair = pairOf(wayTo(compass, place, RADIUS));
      const [east, north] = offsetOf(compass, directionOf(pair), RADIUS);
      expect(Math.hypot(east - place[0], north - place[1]), `${middle} ${place}`).toBeLessThan(1e-6);
    }
  }
});

test('east, north and up are the ways that the longitude, the latitude and the height grow', () => {
  const random = randomWholes(1502n);
  for (let round = 0; round < 100; round += 1) {
    const [longitude, latitude] = [random(-179, 179), random(-88, 88)];
    const { east, north, up } = compassAt([longitude, latitude]);
    const here = directionOf([longitude, latitude]);
    const [further, higher] = [
      directionOf([longitude + 0.001, latitude]),
      directionOf([longitude, latitude + 0.001]),
    ];
    expect(dot(up, here)).toBeCloseTo(1, 12);
    expect(dot(east, further)).toBeGreaterThan(0);
    expect(Math.abs(dot(north, further))).toBeLessThan(1e-9);
    expect(dot(north, higher)).toBeCloseTo((0.001 * Math.PI) / 180, 12);
  }
});

test('a straight road on the sheet is the shortest way on the ball', () => {
  const compass = compassAt([12, 41]);
  const [from, half, to] = [
    wayTo(compass, [-9000, 400], RADIUS),
    wayTo(compass, [1000, 2400], RADIUS),
    wayTo(compass, [11_000, 4400], RADIUS),
  ];
  // Three places lie on one great circle where the box that they span has no volume.
  const volume =
    from[0] * (half[1] * to[2] - half[2] * to[1]) -
    from[1] * (half[0] * to[2] - half[2] * to[0]) +
    from[2] * (half[0] * to[1] - half[1] * to[0]);
  expect(Math.abs(volume)).toBeLessThan(1e-15);
});

test('an angle comes out as the oracle of the language has it, to within the last digits', () => {
  const random = randomWholes(1503n);
  for (let round = 0; round < 20_000; round += 1) {
    const [height, width] = [random(-1000, 1000), random(-1000, 1000)];
    expect(degreesOf(height, width)).toBeCloseTo((Math.atan2(height, width) * 180) / Math.PI, 11);
  }
  expect([degreesOf(0, 0), degreesOf(0, -5), degreesOf(3, 3), degreesOf(-2, 0)]).toEqual([0, 180, 45, -90]);
});
