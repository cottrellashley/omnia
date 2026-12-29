import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { ballAt, thingIn } from '../oracles/ground.ts';
import { axesOf, between, cosmos, dateOf, inCosmos, seen, type Way } from './sky.ts';

/* The nearest stars that have a name, held against the sky as it is seen from the Earth. */

const TODAY = dateOf('2026-09-22');
const LIGHT_YEAR = 9.4607304725808e15;
/** The mean distance of the Earth from the Sun, in metres, and a year in days. */
const [UNIT, YEAR] = [1.495978707e11, 365.25];
/** How bright the Sun looks from the Earth, on the scale of the old star lists: 5 less is a hundred times as bright. */
const SUN_LOOKS = -26.74;

const turned = (hours: number, minutes: number) => 15 * (hours + minutes / 60);
const above = (degrees: number, minutes: number) => degrees + minutes / 60;
const below = (degrees: number, minutes: number) => -above(degrees, minutes);

/**
 * Where each stands in the sky of the year 2000: how far round the sky from where the Sun stands at the start of spring, and
 * how far north of the line right over the equator, in degrees. Then how far off it is, in light-years, and how bright it
 * looks. A pair counts as one light. As the star lists have them.
 */
const SKY: Readonly<Record<string, readonly [round: number, north: number, far: number, looks: number]>> = {
  proxima: [turned(14, 29.7), below(62, 40.7), 4.25, 11.13],
  'alpha-centauri': [turned(14, 39.6), below(60, 50.0), 4.34, -0.27],
  'barnards-star': [turned(17, 57.8), above(4, 41.6), 5.96, 9.51],
  sirius: [turned(6, 45.1), below(16, 43.0), 8.61, -1.46],
  'epsilon-eridani': [turned(3, 32.9), below(9, 27.5), 10.5, 3.74],
  '61-cygni': [turned(21, 6.9), above(38, 45.0), 11.4, 5.21],
  procyon: [turned(7, 39.3), above(5, 13.5), 11.5, 0.34],
  'tau-ceti': [turned(1, 44.1), below(15, 56.2), 11.9, 3.5],
  altair: [turned(19, 50.8), above(8, 52.1), 16.7, 0.76],
  vega: [turned(18, 36.9), above(38, 47.0), 25.0, 0.03],
  fomalhaut: [turned(22, 57.7), below(29, 37.3), 25.1, 1.16],
  pollux: [turned(7, 45.3), above(28, 1.6), 33.8, 1.14],
  arcturus: [turned(14, 15.7), above(19, 10.9), 36.7, -0.05],
  capella: [turned(5, 16.7), above(45, 59.9), 42.9, 0.08],
  castor: [turned(7, 34.6), above(31, 53.3), 49.2, 1.58],
  aldebaran: [turned(4, 35.9), above(16, 30.6), 67, 0.86],
  regulus: [turned(10, 8.4), above(11, 58.0), 79.3, 1.4],
  achernar: [turned(1, 37.7), below(57, 14.2), 139, 0.46],
};

const dot = (one: Way, other: Way) => one.reduce((sum, part, at) => sum + part * (other[at] as number), 0);
const cross = ([a, b, c]: Way, [x, y, z]: Way): Way => [b * z - c * y, c * x - a * z, a * y - b * x];
const scaled = (way: Way, by: number) => way.map((part) => part * by) as unknown as Way;
const minus = (one: Way, other: Way) => {
  return one.map((part, at) => part - (other[at] as number)) as unknown as Way;
};
const unit = (way: Way) => scaled(way, 1 / Math.hypot(...way));

/** The north pole of the sky, along the axes of the Solar System. It stands right over that of the Earth. */
const [, , AXIS] = axesOf(inCosmos('earth'));
const POLE = unit(axesOf(inCosmos('solar-system')).map((axis) => dot(axis, AXIS)) as unknown as Way);
/** Where the Sun stands at the start of spring. It is there on the 20th of March in 2000, at 7:35. */
const SPRING = seen('earth', 'sun', dateOf('2000-03-20 07:35')).out;

/** Where something stands in the sky over the Earth, in degrees round it and north. */
function placeInSky(name: string, date: ExactDate): readonly [round: number, north: number] {
  const { out } = seen('earth', name, date);
  const round = Math.atan2(dot(out, cross(POLE, SPRING)), dot(out, SPRING));
  return [round, Math.asin(dot(out, POLE))].map((angle) => (angle * 180) / Math.PI) as unknown as [
    number,
    number,
  ];
}

const wattsOf = (id: Id) => ballAt(cosmos, id, TODAY)?.light?.watts ?? 0;

/** The light of a star, or of all the stars in a pair. */
function lightOf(name: string): number {
  const id = inCosmos(name);
  return (
    wattsOf(id) +
    cosmos.things.reduce((sum, { id: other, parent }) => (parent === id ? sum + wattsOf(other) : sum), 0)
  );
}

describe('each star stands in our sky where it does, and looks as bright', () => {
  test('all of them are held against the sky here', () => {
    const near = cosmos.things.flatMap(({ id, parent }) => (parent === inCosmos('near-stars') ? [id] : []));
    const known = [...Object.keys(SKY), 'oort-cloud'].map(inCosmos);
    expect(near.toSorted()).toEqual(known.toSorted());
  });

  for (const [name, [round, north, far, looks]] of Object.entries(SKY)) {
    test(name, () => {
      const [found, high] = placeInSky(name, TODAY);
      const off = [found - round, high - north].map((by) => ((((by + 180) % 360) + 360) % 360) - 180);
      // The axis of the Earth has swung on by a seventh of a degree since the year of those lists.
      expect(Math.abs(off[0] ?? 90) * Math.cos((north * Math.PI) / 180)).toBeLessThan(0.15);
      expect(Math.abs(off[1] ?? 90)).toBeLessThan(0.15);
      const { distance } = seen('earth', name, TODAY);
      expect(distance / LIGHT_YEAR / far).toBeCloseTo(1, 1.7);
      const sun = seen('earth', 'sun', TODAY).distance;
      const share = lightOf(name) / distance ** 2 / (wattsOf(inCosmos('sun')) / sun ** 2);
      expect(Math.abs(SUN_LOOKS - 2.5 * Math.log10(share) - looks)).toBeLessThan(0.12);
    });
  }
});

/** How far one star stands from another in the sky, in seconds of arc, and which way: from north over east, in degrees. */
function apart(from: string, to: string, date: ExactDate): readonly [far: number, way: number] {
  const [one, other] = [seen('sun', from, date).out, seen('sun', to, date).out];
  const by = minus(other, one);
  const east = unit(cross(POLE, one));
  const north = cross(one, east);
  const way = (Math.atan2(dot(by, east), dot(by, north)) * 180) / Math.PI;
  return [(Math.hypot(...by) * 180 * 3600) / Math.PI, (way + 360) % 360];
}

describe('the stars of a pair go round each other as they are seen to', () => {
  test('Alpha Centauri B stands beside the other one where it was seen at the start of two years', () => {
    for (const [year, far, way] of [
      ['2019-01-01', 4.92, 337.1],
      ['2020-01-01', 5.49, 345.3],
    ] as const) {
      const [found, round] = apart('alpha-centauri-a', 'alpha-centauri-b', dateOf(year));
      expect(Math.abs(found - far), year).toBeLessThan(0.1);
      expect(Math.abs(round - way), year).toBeLessThan(3);
    }
  });

  /** From how near to how far two stars come, in distances of the Earth from the Sun, over so many days. */
  function rangeOf(from: string, to: string, days: number): readonly [near: number, far: number] {
    const all = Array.from({ length: 800 }, (_, at) => {
      const date = { day: TODAY.day - Math.round((at / 800) * days), nanoseconds: 0 };
      return seen(from, to, date).distance / UNIT;
    });
    return [Math.min(...all), Math.max(...all)];
  }

  test('they come as near to each other, and go as far, as was worked out from what was seen', () => {
    for (const [name, one, other, days, near, far] of [
      ['alpha-centauri', 'a', 'b', 79.762 * YEAR, 11.2, 35.4],
      ['sirius', 'a', 'b', 50.1284 * YEAR, 8.1, 31.5],
      ['capella', 'aa', 'ab', 104.02128, 0.742, 0.7434],
    ] as const) {
      const [nearest, furthest] = rangeOf(`${name}-${one}`, `${name}-${other}`, days);
      expect(nearest / near, name).toBeCloseTo(1, 1.7);
      expect(furthest / far, name).toBeCloseTo(1, 1.7);
      // The point between them lies as much nearer to the heavier one, and stays where it is.
      const [heavy, light] = [`${name}-${one}`, `${name}-${other}`].map((star) =>
        seen(name, star, TODAY),
      ) as [ReturnType<typeof seen>, ReturnType<typeof seen>];
      expect(between(heavy.out, light.out), name).toBeGreaterThan(179.9);
      expect(heavy.distance, name).toBeLessThan(light.distance);
    }
  });
});

test('they range from a cool red star smaller than the Sun to hot ones that are flat because they spin so fast', () => {
  const phaseOf = (name: string) => ballAt(cosmos, inCosmos(name), TODAY)?.phase;
  const kelvinOf = (name: string) => phaseOf(name)?.light?.kelvin ?? 0;
  const inOrder = ['proxima', 'aldebaran', 'arcturus', 'sun', 'altair', 'vega', 'sirius-a', 'achernar'];
  expect(inOrder.toSorted((one, other) => kelvinOf(one) - kelvinOf(other))).toEqual(inOrder);
  for (const name of ['altair', 'vega', 'regulus', 'achernar']) {
    expect(phaseOf(name)?.flat, name).toBeGreaterThan(0.1);
    // None of those needs two days to turn once.
    const { turn } = thingIn(cosmos, inCosmos(name)).frame ?? {};
    expect(turn && 'period' in turn ? turn.period.days : 9, name).toBeLessThan(2);
  }
  // Vega looks round from here, because one of its poles points nearly at us.
  const [, , pole] = axesOf(inCosmos('vega'));
  const toUs = axesOf(inCosmos('solar-system')).map((axis) => dot(axis, pole)) as unknown as Way;
  expect(between(seen('vega', 'sun', TODAY).out, toUs)).toBeLessThan(10);
});
