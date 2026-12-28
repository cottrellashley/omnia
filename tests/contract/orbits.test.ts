import { expect, test } from 'vitest';
import { type Axes, turnedOnZ, UPRIGHT, type Vector } from '../../contract/axes.ts';
import { type OnOrbit, onOrbit } from '../../contract/orbits.ts';
import type { Orbit } from '../../contract/places.ts';
import { chances } from '../brain/views.ts';
import { exactly, toNumber } from '../oracles/precise.ts';
import { placeOnEllipse } from '../oracles/rounds.ts';

/* What goes round on an ellipse: where it is, and how the whole of its orbit lies round it. */

type Shape = Pick<Orbit, 'eccentricity' | 'nearest'>;

/** Where something is after a share of its time since it was nearest, on an orbit whose long half is 1 unless it is given. */
function after(share: number, shape: Shape, radius = 1, circle: Axes = UPRIGHT): OnOrbit {
  const orbit: Orbit = {
    ...shape,
    radius,
    period: { days: 1, nanoseconds: 0 },
    zero: { day: 0, nanoseconds: 0 },
  };
  return onOrbit(orbit, circle, share * 360, radius);
}

const plus = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (by: number, [x, y, z]: Vector): Vector => [by * x, by * y, by * z];
const long = (way: Vector) => Math.hypot(...way);

/** The ellipse of a triangle with sides of 3, 4 and 5: its middle lies 60 aside of the parent, and it is 80 wide each way. */
const STRETCHED = { eccentricity: 0.6 };
const TO_THE_SIDE = 1 / 4 - 0.6 / (2 * Math.PI);

test.for([
  [0, [40, 0, 0]],
  [TO_THE_SIDE, [-60, 80, 0]],
  [1 / 2, [-160, 0, 0]],
  [1 - TO_THE_SIDE, [-60, -80, 0]],
] as const)('by hand, after a share of %f of its time', ([share, place]) => {
  for (const [on, part] of after(share, STRETCHED, 100).way.entries())
    expect(part).toBeCloseTo(place[on] ?? 9, 9);
  // The nearest place may lie toward any longitude, and all of the orbit turns with it.
  const turned = after(share, { ...STRETCHED, nearest: 90 }, 100).way;
  expect(turned[0]).toBeCloseTo(-place[1], 9);
  expect(turned[1]).toBeCloseTo(place[0], 9);
});

test('a circle is gone round evenly, and is the same as an ellipse that is not stretched', () => {
  for (const share of [0, 0.1, 0.25, 0.7, 0.999]) {
    const [out, along] = turnedOnZ(UPRIGHT, share * 360);
    for (const shape of [{}, { eccentricity: 0 }]) {
      const on = after(share, shape);
      expect(on.way).toEqual(on.out);
      expect(long(minus(on.out, out))).toBeLessThan(1e-15);
      expect(long(minus(on.along, along))).toBeLessThan(1e-15);
    }
  }
});

/** Orbits by lot, from nearly round ones to those of comets. */
function* byLot(seed: bigint, many: number) {
  const lot = chances(seed);
  for (let at = 0; at < many; at += 1) {
    const eccentricity = lot.isSo() ? lot.share() * 0.95 : 1 - 10 ** lot.between(-5, -1);
    yield { lot, shape: { eccentricity, nearest: lot.between(-180, 180) } };
  }
}

test('it is an ellipse, and the parent lies in one of the two points that this is drawn round', () => {
  for (const { lot, shape } of byLot(148n, 200)) {
    const words = JSON.stringify(shape);
    // The other point lies as far beyond the middle, away from the nearest place.
    const [nearest] = turnedOnZ(UPRIGHT, shape.nearest);
    const other = times(-2 * shape.eccentricity, nearest);
    for (let at = 0; at < 20; at += 1) {
      const { way, out, along } = after(lot.share(), shape);
      expect(long(way) + long(minus(way, other)), words).toBeCloseTo(2, 12);
      // So does every other place on it, as the two ways from its middle tell the whole of it.
      const angle = lot.between(0, 2 * Math.PI);
      const any = plus(minus(way, out), plus(times(Math.cos(angle), out), times(Math.sin(angle), along)));
      expect(long(any) + long(minus(any, other)), words).toBeCloseTo(2, 12);
    }
  }
});

test('the line to it sweeps over equal areas in equal times, eastward', () => {
  const STEPS = 20_000;
  for (const eccentricity of [0, 0.0167, 0.2, 0.6, 0.9]) {
    const whole = Math.PI * Math.sqrt(1 - eccentricity ** 2);
    const places = Array.from({ length: STEPS + 1 }, (_, at) => after(at / STEPS, { eccentricity }).way);
    const swept = places.slice(1).map(([x, y], at) => {
      const [fromX, fromY] = places[at] as Vector;
      return (fromX * y - fromY * x) / 2;
    });
    for (let tenth = 0; tenth < 10; tenth += 1) {
      const part = swept.slice((tenth * STEPS) / 10, ((tenth + 1) * STEPS) / 10);
      expect(part.reduce((sum, area) => sum + area, 0) / whole, `${eccentricity}`).toBeCloseTo(0.1, 6);
    }
  }
});

test('it goes the way that is told beside its place', () => {
  for (const { lot, shape } of byLot(149n, 200)) {
    const share = lot.between(0.01, 0.99);
    const [before, on, next] = [-1e-7, 0, 1e-7].map((by) => after(share + by, shape)) as [
      OnOrbit,
      OnOrbit,
      OnOrbit,
    ];
    const goes = minus(next.way, before.way);
    const way = times(1 / long(goes), goes);
    expect(
      long(minus(way, times(1 / long(on.along), on.along))),
      JSON.stringify([share, shape]),
    ).toBeLessThan(1e-5);
  }
});

test('any place on any orbit is where the slow and exact oracle says', () => {
  let count = 0;
  for (const { lot, shape } of byLot(150n, 1000)) {
    // Close to the nearest place it goes fastest, and there it is found the hardest.
    const share = lot.isSo() ? lot.share() : 10 ** lot.between(-12, -1);
    for (const gone of [share, 1 - share]) {
      const { way } = after(gone, shape);
      const exact = placeOnEllipse(exactly((gone * 360) / 360), exactly(shape.eccentricity)).map(toNumber);
      const [toNearest, on] = turnedOnZ(UPRIGHT, shape.nearest);
      const place = plus(times(exact[0] ?? 9, toNearest), times(exact[1] ?? 9, on));
      expect(long(minus(way, place)), JSON.stringify([gone, shape])).toBeLessThan(1e-12);
      count += 1;
    }
  }
  expect(count).toBe(2000);
});
