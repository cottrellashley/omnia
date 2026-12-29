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

/** The town whose middle lies at a place, or within so many metres of it. */
function townAt([longitude, latitude]: Pair, within = 5_000): Settled {
  const [town] = settledNear(towns, RADIUS, [longitude, latitude], 0).filter(({ at }) => {
    const across = (at[0] - longitude) * Math.cos((latitude * Math.PI) / 180);
    return Math.hypot(across, at[1] - latitude) * 111_195 < within;
  });
  if (!town) throw new Error(`No town lies at ${longitude}, ${latitude}.`);
  return town;
}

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

test('there is no town in the middle of the Sahara, of Greenland or of the Amazon', () => {
  for (const place of [
    [10, 24],
    [-40, 72],
    [-65, -6],
  ] as const) {
    expect(settledNear(towns, RADIUS, place, 50_000)).toEqual([]);
  }
});

test('the towns of 3000 BC stood from the Nile to the Indus', () => {
  const first = new Set<string>();
  for (let longitude = -175; longitude < 180; longitude += 10) {
    for (let latitude = -55; latitude < 75; latitude += 10) {
      for (const town of settledNear(towns, RADIUS, [longitude, latitude], 800_000)) {
        if (reachIn(town, -3050) > 0) first.add(town.part);
      }
    }
  }
  expect([...first].sort()).toEqual(['northern africa', 'southern asia', 'southern europe', 'western asia']);
});
