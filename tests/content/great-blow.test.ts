import { expect, test } from 'vitest';
import { addSpan, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { ballAt } from '../oracles/ground.ts';
import { carriedAlong } from '../oracles/plates.ts';
import { toNumber } from '../oracles/precise.ts';
import { side, wayTo } from '../oracles/sides.ts';
import { cosmos, dateOf, inCosmos, placeUnder, seen } from './sky.ts';

/*
 * The day of the great blow, held against what was found: where the rock came down, how fast and from which side, and how
 * soon what it threw up was all round the Earth.
 */

const ROCK = 'chicxulub-asteroid';
const BLOW = dateOf('-66052000-05-05 11:15');
const DEGREE = Math.PI / 180;

type Pair = readonly [longitude: number, latitude: number];

/** So many seconds after the blow. */
function after(seconds: number): ExactDate {
  return addSpan(BLOW, spanOf(BigInt(seconds) * 1_000_000_000n));
}

/** Where the scar lies on the ground of that date, which a plate has carried since. */
function placeOfTheScar(): Pair {
  const way = carriedAlong(cosmos, inCosmos('earth'), wayTo(side([-89.5, 21.3])), 'north america', BLOW);
  const [x = 0, y = 0, z = 0] = way.map(toNumber);
  return [Math.atan2(y, x) / DEGREE, Math.asin(z) / DEGREE];
}

/** How many degrees of the ground lie between two places. */
function apart([longitude, latitude]: Pair, [toLongitude, toLatitude]: Pair): number {
  const [here, there] = [latitude * DEGREE, toLatitude * DEGREE];
  const across = Math.cos((toLongitude - longitude) * DEGREE);
  const cosine = Math.sin(here) * Math.sin(there) + Math.cos(here) * Math.cos(there) * across;
  return Math.acos(Math.min(1, cosine)) / DEGREE;
}

test('the rock comes down at the hour and at the place of the blow, steeply, from the northeast, and is gone', () => {
  const radius = (ballAt(cosmos, inCosmos('earth'), BLOW)?.radius ?? 0) / 1000;
  const high = (date: ExactDate) => seen('earth', ROCK, date).distance / 1000 - radius;
  expect(Math.abs(high(BLOW))).toBeLessThan(30);
  expect(apart(placeUnder('earth', ROCK, BLOW), placeOfTheScar())).toBeLessThan(0.5);

  // A minute before, it is some 800 km off, and has come down at a slant of 45 to 60 degrees against the ground.
  const [before, under] = [high(after(-60)), placeUnder('earth', ROCK, after(-60))];
  const beside = apart(under, placeOfTheScar()) * 111.2;
  const steep = Math.atan2(before, beside) / DEGREE;
  expect(steep).toBeGreaterThan(45);
  expect(steep).toBeLessThan(62);
  const speed = Math.hypot(before, beside) / 60;
  expect(speed).toBeGreaterThan(11);
  expect(speed).toBeLessThan(20);
  const [east, north] = [under[0] - placeOfTheScar()[0], under[1] - placeOfTheScar()[1]];
  expect(east).toBeGreaterThan(0);
  expect(north).toBeGreaterThan(0);

  const end = cosmos.things.find(({ id }) => id === inCosmos(ROCK))?.life.end?.date;
  expect(end).toEqual(BLOW);
});

test('the fire is all round the Earth within five hours, and the smoke soon after it', () => {
  const map = cosmos.parts.find(
    (part) => part.kind === 'map on a globe' && part.name === 'smoke of the great blow',
  );
  if (map?.kind !== 'map on a globe') throw new Error('There is no map of the smoke.');
  const scar = placeOfTheScar();
  /** How far off the nearest and the farthest part of the front of a layer lie, in degrees, by the hours since the blow. */
  const frontOf = (name: string) => {
    const layer = map.layers.find((layer) => layer.name === name);
    if (!layer || !('keys' in layer)) throw new Error(`The map has no layer "${name}" that grows.`);
    return layer.keys.map(({ date, shapes }) => {
      const far = shapes.map((shape) => {
        if (!('outline' in shape)) throw new Error('A piece of the front has no outline.');
        return Math.max(...shape.outline.map((place) => apart(place as unknown as Pair, scar)));
      });
      const hours = date
        ? (Number(date.date.day - BLOW.day) * 86_400e9 + Number(date.date.nanoseconds - BLOW.nanoseconds)) /
          3600e9
        : 0;
      return { hours, nearest: Math.min(...far), farthest: Math.max(...far) };
    });
  };
  const [fire, smoke] = [frontOf('ring of fire'), frontOf('smoke')];
  for (const front of [fire, smoke]) {
    for (const [at, { farthest }] of front.entries()) {
      expect(farthest).toBeGreaterThanOrEqual(front[at - 1]?.farthest ?? 0);
    }
    expect(front.at(-1)?.nearest).toBeGreaterThan(179);
  }
  expect(fire.at(-1)?.hours).toBeGreaterThanOrEqual(4);
  expect(fire.at(-1)?.hours).toBeLessThanOrEqual(5);
  expect(smoke.at(-1)?.hours).toBeLessThan(6);
  // The smoke never overtakes the fire.
  for (const { hours, farthest } of smoke) {
    const later = fire.find((one) => one.hours >= hours);
    if (later) expect(farthest, `${hours} hours`).toBeLessThanOrEqual(later.farthest + 0.1);
  }
});
