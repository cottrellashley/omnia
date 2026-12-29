import { beforeAll, describe, expect, test } from 'vitest';
import type { KnownGround } from '../../contract/known-ground.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import type { Pair } from '../../contract/places.ts';
import { reachIn, type Settled, settledNear, type TownsOnPage } from '../../contract/settled.ts';
import { pageOfKnown } from '../../cook/ground/known.ts';
import { cosmos } from './sky.ts';

/*
 * The towns of the Earth, held against what anybody can look up: which stood when, how large the well-known ones were, and
 * which part of the world they lie in.
 */

const RADIUS = 6_371_000;

let towns: TownsOnPage;

beforeAll(async () => {
  const { name, file } = await pageOfKnown(cosmos.knownGrounds[0] as KnownGround);
  const { value: page } = await unpacked(file);
  const { value } = page ? await contentIn(name, page) : {};
  if (!value || !('known' in value) || !value.known.towns) throw new Error('This page has no towns.');
  towns = value.known.towns;
});

/** How many metres lie between two places that are near each other. */
function between([longitude, latitude]: Pair, other: Pair): number {
  const across = (other[0] - longitude) * Math.cos((latitude * Math.PI) / 180);
  return Math.hypot(across, other[1] - latitude) * 111_195;
}

/** The town whose middle lies at a place, or within so many metres of it. */
function townAt(place: Pair, within = 5_000): Settled {
  const [town] = settledNear(towns, RADIUS, place, 0).filter(({ at }) => between(place, at) < within);
  if (!town) throw new Error(`No town lies at ${place.join(', ')}.`);
  return town;
}

/** Whether houses stood at a place in a year: a town had grown as far as there. */
const hasHouses = (place: Pair, year: number) =>
  settledNear(towns, RADIUS, place, 0).some((town) => between(place, town.at) < reachIn(town, year));

const PLACES = {
  Rome: [12.48, 41.9],
  Baghdad: [44.37, 33.32],
  'New York': [-74.006, 40.713],
  London: [-0.128, 51.507],
  Uruk: [45.64, 31.32],
  Teotihuacan: [-98.844, 19.692],
  Kyoto: [135.77, 35.01],
  Sydney: [151.21, -33.87],
} as const satisfies Record<string, Pair>;

describe('a town of the Earth', () => {
  /** How far out its houses stood, from a measure of its walls or its ground. Half as much or twice as much still fits. */
  const KNOWN: readonly (readonly [keyof typeof PLACES, number, number])[] = [
    ['Rome', 200, 2_100], // 13.7 square kilometres within the wall of Aurelian
    ['London', 1300, 1_000], // about 3 square kilometres, with Southwark and the ground outside the wall
    ['London', 1900, 10_500], // about 350 square kilometres
    ['Uruk', -3000, 1_300], // 5.5 square kilometres within its wall
    ['Teotihuacan', 400, 2_500], // about 20 square kilometres
    ['New York', 2000, 52_000], // 8,700 square kilometres with all that has grown together with it
  ];

  test.for(KNOWN)('%s of the year %i reached about as far as it is known to have', ([name, year, reach]) => {
    const told = reachIn(townAt(PLACES[name]), year);
    expect(told / reach).toBeGreaterThan(0.5);
    expect(told / reach).toBeLessThan(2);
  });

  test('is not there before it began, nor after everybody had left', () => {
    expect(reachIn(townAt(PLACES.Rome), -800)).toBe(0);
    expect(reachIn(townAt(PLACES.Baghdad), 700)).toBe(0);
    expect(reachIn(townAt(PLACES['New York']), 1600)).toBe(0);
    expect(reachIn(townAt(PLACES.Sydney), 1700)).toBe(0);
    expect(reachIn(townAt(PLACES.Teotihuacan), 500)).toBeGreaterThan(1_000);
    expect(reachIn(townAt(PLACES.Teotihuacan), 900)).toBe(0);
    expect(reachIn(townAt(PLACES.Uruk), 1500)).toBe(0);
  });

  test('lies in its part of the world', () => {
    const parts = Object.entries(PLACES).map(([name, at]) => [name, townAt(at).part]);
    expect(Object.fromEntries(parts)).toEqual({
      Rome: 'southern europe',
      Baghdad: 'western asia',
      'New York': 'northern america',
      London: 'northern europe',
      Uruk: 'western asia',
      Teotihuacan: 'central america',
      Kyoto: 'eastern asia',
      Sydney: 'australia and new zealand',
    });
  });
});

describe('whoever stops in the old middle of a town stands between its houses', () => {
  /** A square, a temple or a gate that lay well within the walls, and two years in which the town stood. */
  const MIDDLES: readonly (readonly [string, Pair, number, number])[] = [
    ['London', [-0.09, 51.513], 1300, 1700],
    ['Paris', [2.3488, 48.8534], 1300, 1700],
    ['Venice', [12.339, 45.434], 1400, 1750],
    ['Granada', [-3.599, 37.176], 1400, 1600],
    ['Amsterdam', [4.898, 52.373], 1600, 1700],
    ['Prague', [14.421, 50.087], 1400, 1700],
    ['Moscow', [37.618, 55.752], 1500, 1750],
    ['Novgorod', [31.275, 58.521], 1200, 1400],
    ['Istanbul', [28.9784, 41.0082], 500, 1700],
    ['Jerusalem', [35.2332, 31.7767], 1, 1500],
    ['Damascus', [36.3064, 33.511], 1, 1500],
    ['Baghdad', [44.393, 33.34], 1200, 1800],
    ['Isfahan', [51.677, 32.657], 1650, 1800],
    ['Samarkand', [66.975, 39.655], 1400, 1700],
    ['Cairo', [31.2612, 30.0478], 1300, 1800],
    ['Fez', [-4.978, 34.065], 1300, 1800],
    ['Timbuktu', [-3.007, 16.774], 1500, 1700],
    ['Kano', [8.517, 12], 1500, 1850],
    ['Lagos', [3.393, 6.454], 1850, 1900],
    ['Cape Town', [18.421, -33.923], 1800, 1850],
    ['Delhi', [77.23, 28.656], 1660, 1800],
    ['Varanasi', [83.0104, 25.3109], 1500, 1800],
    ['Angkor', [103.867, 13.4125], 1100, 1200],
    ['Bangkok', [100.493, 13.752], 1800, 1900],
    ['Singapore', [103.85, 1.285], 1850, 1900],
    ['Jakarta', [106.8133, -6.1352], 1700, 1850],
    ['Manila', [120.974, 14.59], 1700, 1850],
    ['Beijing', [116.3913, 39.9163], 1500, 1750],
    ['Nanjing', [118.79, 32.045], 1400, 1800],
    ['Seoul', [126.978, 37.57], 1500, 1800],
    ['Kyoto', [135.7681, 35.0116], 1000, 1700],
    ['Tokyo', [139.757, 35.685], 1700, 1850],
    ['Sydney', [151.208, -33.862], 1850, 1900],
    ['Mexico', [-99.1332, 19.4326], 1500, 1800],
    ['Cusco', [-71.9787, -13.5167], 1500, 1700],
    ['Lima', [-77.03, -12.046], 1700, 1850],
    ['Rio de Janeiro', [-43.18, -22.904], 1750, 1850],
    ['Havana', [-82.35, 23.14], 1700, 1850],
    ['Boston', [-71.057, 42.358], 1750, 1850],
    ['Chicago', [-87.63, 41.882], 1860, 1900],
  ];

  test.for(MIDDLES)('%s', ([, middle, first, last]) => {
    expect([hasHouses(middle, first), hasHouses(middle, last)]).toEqual([true, true]);
  });
});

/** Towns that everybody has heard of, each in a year in which it stood at its height. */
const AT_ITS_HEIGHT: readonly (readonly [string, Pair, number])[] = [
  ['Mohenjo-daro', [68.139, 27.329], -2300],
  ['Knossos', [25.163, 35.298], -1600],
  ['Akhetaten', [30.897, 27.645], -1340],
  ['Mycenae', [22.756, 37.731], -1300],
  ['Persepolis', [52.892, 29.935], -450],
  ['Pompeii', [14.487, 40.75], 78],
  ['Petra', [35.444, 30.329], 50],
  ['Ephesus', [27.342, 37.94], 100],
  ['Palmyra', [38.267, 34.551], 200],
  ['Paris of the Romans', [2.345, 48.848], 200],
  ['Tikal', [-89.623, 17.222], 700],
  ['Basra of the caliphs', [47.73, 30.39], 900],
  ['Chichén Itzá', [-88.568, 20.684], 1000],
  ['Cahokia', [-90.062, 38.655], 1100],
  ['Angkor', [103.867, 13.413], 1100],
  ['Bagan', [94.86, 21.172], 1200],
  ['Karakorum', [102.842, 47.204], 1290],
  ['Great Zimbabwe', [30.934, -20.268], 1350],
  ['Machu Picchu', [-72.545, -13.163], 1500],
  ['Vijayanagara', [76.46, 15.335], 1500],
  ['Fatehpur Sikri', [77.661, 27.094], 1580],
  ['Pripyat', [30.057, 51.405], 1985],
];

describe('a town that everybody has heard of has houses at its height', () => {
  test.for(AT_ITS_HEIGHT)('%s', ([, middle, year]) => {
    expect(hasHouses(middle, year)).toBe(true);
  });
});

test('Pompeii stands whole until the mountain buries it in the year 79', () => {
  const pompeii = townAt([14.487, 40.75], 1_000);
  const beside: Pair = [14.4895, 40.7515];
  expect(
    [1, 60, 78, 80, 100, 500, 2000].map((year) => reachIn(pompeii, year) > 0 && hasHouses(beside, year)),
  ).toEqual([true, true, true, false, false, false, false]);
});

test('a town that a list had put into another land stands where it is', () => {
  const lost = {
    Tashkent: [69.24, 41.326],
    Minsk: [27.556, 53.904],
    Minneapolis: [-93.267, 44.98],
    Kathmandu: [85.307, 27.704],
    Fuji: [138.676, 35.161],
  } as const satisfies Record<string, Pair>;
  expect(Object.entries(lost).filter(([, place]) => !hasHouses(place, 1990))).toEqual([]);
});

test('there is no town in the middle of the Sahara, of Greenland or of the Amazon', () => {
  for (const place of [
    [10, 24],
    [-40, 72],
    [-65, -6],
  ] as const) {
    expect(settledNear(towns, RADIUS, place, 50_000)).toEqual([]);
  }
});

test('the towns of 3000 BC stood from the Nile to the Indus, with one by the Yangtze and a village in Orkney', () => {
  const first = new Set<string>();
  for (let longitude = -175; longitude < 180; longitude += 10) {
    for (let latitude = -55; latitude < 75; latitude += 10) {
      for (const town of settledNear(towns, RADIUS, [longitude, latitude], 800_000)) {
        if (reachIn(town, -3050) > 0) first.add(town.part);
      }
    }
  }
  const nileToIndus = ['northern africa', 'southern asia', 'southern europe', 'western asia'];
  // Liangzhu and Skara Brae.
  expect([...first].sort()).toEqual([...nileToIndus, 'eastern asia', 'northern europe'].sort());
});
