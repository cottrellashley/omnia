import { expect, test } from 'vitest';
import { type Climate, climateAt } from '../../contract/climates.ts';
import type { Pair } from '../../contract/places.ts';
import type { TypicalGround } from '../../contract/typical.ts';
import { climateTooLarge, pageOfClimate } from '../../cook/outside/climate.ts';
import { kindsAt, standingOn } from '../../kit/typical.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { randomWholes } from '../random.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/*
 * The ground that the rule lays on the Earth, held against what anybody can look up: what grows at a place today, and what
 * geologists tell of the land at a latitude long ago.
 */

const typical = cosmos.typicalGrounds[0] as TypicalGround;
const climate = cosmos.climates[0] as Climate;

function kindsOnLand(place: Pair, year: number) {
  const date = dateOf(`${year}`);
  return kindsAt(typical, { surface: 'land', climate: climateAt(climate, date, place), date });
}

const TODAY: readonly (readonly [string, Pair, readonly string[]])[] = [
  ['the Sahara', [10, 24], ['sand desert']],
  ['the Amazon', [-62, -5], ['rain forest']],
  ['the Congo', [22, 0], ['rain forest']],
  ['New York', [-74, 41], ['broadleaf wood']],
  ['Siberia', [100, 60], ['needle wood']],
  ['the inner lands of Greenland', [-40, 72], ['snow field']],
  ['Antarctica', [60, -80], ['snow field']],
  ['the Serengeti', [35, -3], ['savanna', 'dry tropical wood']],
  ['the Gobi', [103, 43], ['stony desert']],
  ['Kazakhstan', [68, 50], ['grassland', 'dry shrub']],
  ['the north of Siberia', [100, 73], ['tundra']],
];

test.for(TODAY)('%s has the ground that it has today', ([, place, kinds]) => {
  expect(kinds).toContain(kindsOnLand(place, 2000)[0]?.of.name);
});

/**
 * Old lands whose climate is known from what was found in them, each at the place where it lies today: coal that grew in
 * swamps at the equator, sands that the wind has laid, and the pollen of a warm wood on the shore of Antarctica.
 */
const LONG_AGO: readonly (readonly [string, number, Pair, readonly string[]])[] = [
  ['Pennsylvania', -310_000_001, [-78, 41], ['fern swamp']],
  ['the Ruhr', -310_000_001, [7.5, 51.5], ['fern swamp']],
  ['Utah', -190_000_000, [-111, 37], ['stony desert', 'sand desert']],
  ['the south of Brazil', -135_000_000, [-50, -25], ['stony desert', 'sand desert']],
  ['the shore of Wilkes Land', -52_000_000, [136, -67], ['evergreen wood']],
  [
    'the shore of West Antarctica',
    -90_000_000,
    [-107, -73.6],
    ['evergreen wood', 'broadleaf wood', 'conifer wood'],
  ],
  ['Axel Heiberg Island', -45_000_000, [-89, 79.9], ['broadleaf wood', 'needle wood', 'conifer wood']],
  ['Ellesmere Island', -4_000_000, [-82, 78.5], ['needle wood']],
  ['the middle of the mountains of Antarctica', -240_000_000, [160, -84], ['conifer wood', 'needle wood']],
  ['Siberia', -20_000_000, [120, 62], ['needle wood', 'broadleaf wood']],
];

test.for(LONG_AGO)('%s had the ground of its climate then, wherever it lay', ([, year, place, kinds]) => {
  expect(kinds).toContain(kindsOnLand(place, year)[0]?.of.name);
});

test('no kind of ground is there before the plants that make it', () => {
  const seen = (year: number) => {
    const names = everywhere().flatMap((place) => kindsOnLand(place, year).map(({ of }) => of.name));
    return [...new Set(names)].sort();
  };
  expect(seen(-1_000_000_000)).toEqual(['bare ground', 'sand desert', 'stony desert']);
  expect(seen(-430_000_000)).toContain('moss ground');
  expect(seen(-430_000_000)).not.toContain('first wood');
  expect(seen(-310_000_001)).toContain('fern swamp');
  expect(seen(-310_000_001)).not.toContain('conifer wood');
  for (const late of ['grassland', 'savanna', 'rain forest', 'broadleaf wood']) {
    expect(seen(-250_000_000)).not.toContain(late);
    expect(seen(2000)).toContain(late);
  }
});

test('every piece of land has a kind of ground on every date, and the shares are the whole of it', () => {
  const random = randomWholes(5n);
  const years = Array.from({ length: 40 }, () => -random(10_000, random(0, 2) ? 540_000_000 : 4_000_000_000));
  for (const year of [...years, -10_000, 2000]) {
    for (const place of everywhere()) {
      const kinds = kindsOnLand(place, year);
      expect(kinds.length, `at ${place} in ${year}`).toBeGreaterThan(0);
      expect(kinds.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1, 9);
    }
  }
});

/** When there is the first thing of a sort, as a day. */
function firstOf(sort: string): number {
  const all = typical.things.filter((thing) => thing.sort === sort);
  return Math.min(...all.map(({ life }) => life?.start.date.day ?? Number.NEGATIVE_INFINITY));
}

/** Whether some things of a sort are not kept to a part of the globe. No cactus is there outside of the Americas. */
function isEverywhere(sort: string): boolean {
  return typical.things.some((thing) => thing.sort === sort && !thing.onlyIn);
}

test('a kind of ground gets what it asks for, wherever it lies, as soon as there is any of that sort', () => {
  const years = [-450, -410, -389, -385, -370, -340, -320, -300, -260, -200, -120, -80, -50, -30, -10];
  for (const year of [...years.map((millions) => 1_000_000 * millions), 2000]) {
    const date = dateOf(`${year}`);
    for (const place of everywhere()) {
      const here = climateAt(climate, date, place);
      for (const { of, share } of kindsOnLand(place, year)) {
        if (share < 0.5) continue;
        for (const stands of of.stands.filter(
          ({ sort }) => isEverywhere(sort) && firstOf(sort) <= date.day,
        )) {
          const things = standingOn(typical, stands, { climate: here, date });
          const told = `${stands.sort} of ${of.name} at ${place} in ${year}`;
          expect(things.length, told).toBeGreaterThan(0);
        }
      }
    }
  }
});

test('a wood of any age has trees from its first day to its last', () => {
  const [first] = typical.kinds.filter(({ stands }) => stands.some(({ sort }) => sort === 'tree'));
  expect(firstOf('tree')).toBe(first?.life?.start.date.day);
});

/** Everything that stands at a place in a year, by its name. The land may have carried the place there from another one. */
function growingAt(place: Pair, year: number, today = place): string[] {
  const date = dateOf(`${year}`);
  const here = { climate: climateAt(climate, date, place), date, place: today };
  return kindsOnLand(place, year).flatMap(({ of }) => {
    return of.stands.flatMap((stands) => standingOn(typical, stands, here).map(({ of }) => of.name));
  });
}

/** Everything that stands somewhere on land in a year, as though no land had moved since. */
function growingIn(year: number): string[] {
  return [...new Set(everywhere().flatMap((place) => growingAt(place, year)))];
}

const AGES: readonly (readonly [string, number, readonly string[], readonly string[]])[] = [
  ['the first stalks', -420_000_000, ['first stalks', 'moss'], ['first tree', 'fern']],
  ['the first woods', -385_000_000, ['first tree', 'archaeopteris'], ['scale tree', 'fern']],
  ['the coal swamps', -315_000_000, ['scale tree', 'giant horsetail', 'fern'], ['broadleaf', 'grass']],
  ['the far south before the great dying', -260_000_000, ['glossopteris'], ['ginkgo', 'palm']],
  ['the age of the dinosaurs', -160_000_000, ['conifer of old', 'ginkgo', 'cycad of old'], ['broadleaf']],
  ['the first broad leaves', -85_000_000, ['broadleaf', 'palm', 'tree fern of old'], ['grass']],
  ['our own time', 2000, ['umbrella tree', 'palm', 'rain forest tree', 'grass'], ['ginkgo', 'scale tree']],
];

test.for(AGES)('%s have the plants of their age and none of another', ([, year, some, none]) => {
  const growing = growingIn(year);
  for (const name of some) expect(growing).toContain(name);
  for (const name of none) expect(growing).not.toContain(name);
});

const LANDS: readonly (readonly [string, Pair, string, boolean])[] = [
  ['India', [79, 21], 'india', true],
  ['South Africa', [27, -29], 'kalahari', true],
  ['Brazil', [-53, -25], 'sao francisco', true],
  ['Queensland', [148, -24], 'australia', true],
  ['Antarctica', [70, -72], 'rayner', true],
  ['Siberia', [88, 65], 'siberia', false],
  ['Poland', [20, 52], 'baltica', false],
  ['Kansas', [-97, 38], 'great plains', false],
  ['the south of China', [112, 27], 'cathaysia', false],
];

test.for(LANDS)(
  'the leaves like tongues grew on the lands of the south alone: %s',
  ([, today, plate, has]) => {
    const year = -280_000_000;
    const then = inDegrees(carried(cosmos, inCosmos('earth'), side(today), plate, dateOf(`${year}`)));
    expect(growingAt(then, year, today).includes('glossopteris')).toBe(has);
  },
);

const CACTI: readonly (readonly [string, Pair, boolean])[] = [
  ['Sonora', [-112, 30], true],
  ['the north of Chile', [-70, -28], true],
  ['the edge of the Sahara', [10, 34], false],
  ['the Kalahari', [22, -25], false],
  ['the middle of Australia', [134, -25], false],
];

test.for(CACTI)('cacti stand in the Americas alone: %s', ([, place, has]) => {
  expect(growingAt(place, 2000).includes('cactus')).toBe(has);
  expect(growingAt(place, -50_000_000)).not.toContain('cactus');
});

test('every plant of the list stands somewhere at some time', () => {
  const years = Array.from({ length: 48 }, (_, at) => -470_000_000 + 10_000_000 * at);
  const seen = new Set([...years, 2000].flatMap(growingIn));
  expect(typical.things.map(({ name }) => name).filter((name) => !seen.has(name))).toEqual([]);
});

function everywhere(): Pair[] {
  const latitudes = Array.from({ length: 17 }, (_, at) => -80 + 10 * at);
  return latitudes.flatMap((latitude) => {
    return Array.from({ length: 24 }, (_, at): Pair => [-180 + 15 * at, latitude]);
  });
}

test('the page of the climate has room for all of its dates', async () => {
  const { file } = await pageOfClimate(climate.of, climate.maps);
  expect(climateTooLarge(climate.of, climate.maps, { name: '', file })).toBeUndefined();
});

test('the sea leads to other life before there were animals that swam, and looks the same', () => {
  const seaIn = (year: number) => {
    const date = dateOf(`${year}`);
    const [most] = kindsAt(typical, { surface: 'sea', climate: climateAt(climate, date, [-150, 10]), date });
    return typical.covers.find(({ name }) => name === most?.of.covers[0]?.cover);
  };
  const today = seaIn(2000);
  expect(today).toMatchObject({ look: 'open sea', material: 'sea-water' });
  expect(today?.state).toBeUndefined();
  expect(seaIn(-510_000_000)).toEqual(today);
  for (const year of [-530_000_000, -1_500_000_000, -4_000_000_000]) {
    expect(seaIn(year), `${year}`).toMatchObject({ look: 'open sea', material: 'sea-water', state: 'early' });
  }
});
