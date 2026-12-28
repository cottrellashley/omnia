import { describe, expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { MapOutside } from '../../contract/outside.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { timesRound } from '../../contract/shapes.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { isDuring } from '../oracles/exists.ts';
import { carried, plateUnder } from '../oracles/plates.ts';
import { inDegrees, type Side, side } from '../oracles/sides.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, entriesAt, smallWorld } from './cooked.ts';
import { opened } from './loader.ts';
import { randomDate, randomSide } from './places.ts';
import { type Sheet, sheetsIn } from './truth.ts';

/*
 * The outlines of a map, whole, on a page of their own. The place under the eye takes up the plate that lies under it
 * (decision note D-0047), and no tile can say which that is.
 */

/** The maps of a body, as its page in the directory has them. */
async function mapsOf({ directory }: Cooked, of: Id): Promise<readonly MapOutside[]> {
  const [entry] = await entriesAt(directory, { holds: 'thing', of });
  return entry?.way.at(-1)?.maps ?? [];
}

/**
 * The plate under a place on a date, found as the engine is to find it: in the pages of outlines that the outside of the
 * body names, from the highest layer down. Only what a plate does comes from an oracle.
 */
async function plateFrom(whole: Cooked, body: Id, place: Side, date: ExactDate): Promise<string | undefined> {
  const { world, block, shelf } = whole;
  for (const map of (await mapsOf(whole, body)).toReversed()) {
    if (map.outlines === undefined || !isDuring(map.life ?? block.thing(body).life, date)) continue;
    const page = await opened(shelf, map.outlines);
    if (!('layers' in page)) throw new Error(`Page ${map.outlines} holds no outlines.`);
    for (const { keys } of page.layers.toReversed()) {
      const { shapes = [] } = keys.findLast(({ from }) => compareDates(from, date) <= 0) ?? {};
      const there = shapes.find(({ outline, plate }) => {
        const atRest = inDegrees(carried(world, body, place, plate, date, 'back'));
        return timesRound(outline.map(directionOf), directionOf(atRest)) !== 0;
      });
      if (there) return there.plate;
    }
  }
  return undefined;
}

describe.each(WORLDS)('in world %s', (name) => {
  test('the outlines give the plate that the oracle names, at 1,000 places and dates', async () => {
    const world = tinyWorld(name);
    const whole = await cooked(coarser(world, 8));
    const moving = sheetsIn(world).filter(({ layer }) => layer.change === 'moves');
    const random = randomWholes(67n);
    const found = new Map<string | undefined, number>();
    for (let round = 0; round < 1000; round += 1) {
      const sheet = moving[random(0, moving.length)] as Sheet;
      const { of } = sheet.map;
      const date = randomDate(random, sheet);
      const place = randomSide(random, world, sheet, date, random(0, 4));
      const plate = await plateFrom(whole, of, place, date);
      expect(plate, `at ${inDegrees(place)} on day ${date.day}`).toBe(plateUnder(world, of, place, date));
      found.set(plate, (found.get(plate) ?? 0) + 1);
    }
    expect(new Set(found.keys())).toEqual(new Set([undefined, ...moving.map(({ plate }) => plate)]));
    expect(Math.min(...found.values())).toBeGreaterThan(100);
  });
});

/** The small world with land on two rafts. Each of the two lies over the other in one corner, and neither turns yet. */
function rafts(layer: Partial<MapOnGlobe['layers'][number]> = {}): World {
  const world = smallWorld();
  const start = { date: { day: -1000, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } };
  const square = (plate: string, [west, south]: Pair) => {
    const [east, north] = [west + 20, south + 20];
    return {
      plate,
      outline: [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
      ] as const,
    };
  };
  const [one, other] = [square('one', [0, 0]), square('other', [10, 10])];
  const keys = [{ shapes: [one, other] }, { date: start, shapes: [other, one] }];
  const parts = world.parts.map((part) => {
    if (part.kind !== 'map on a globe') return part;
    const plates = ['one', 'other'].map((name) => ({
      name,
      pole: [0, 90] as const,
      turns: [{ date: start, by: 0 }],
    }));
    const land = { name: 'land', look: 'land', shown: 'always', change: 'moves', keys } as const;
    return { ...part, detail: 5e4, plates, layers: [{ ...land, ...layer }] };
  });
  return { ...world, parts };
}

const GLOBE = 'block:small/globe';

test('of two outlines that lie over each other the first counts, which no tile can say', async () => {
  const world = rafts();
  const whole = await cooked(world);
  const both = side([15, 15]);
  const plateOn = async (day: number, place = both) => {
    const date = { day, nanoseconds: 0 };
    const plate = await plateFrom(whole, GLOBE, place, date);
    expect(plate).toBe(plateUnder(world, GLOBE, place, date));
    return plate;
  };
  expect([await plateOn(-1001), await plateOn(-1000)]).toEqual(['one', 'other']);
  expect([await plateOn(0, side([5, 5])), await plateOn(0, side([25, 25]))]).toEqual(['one', 'other']);
  expect(await plateOn(0, side([5, 25]))).toBeUndefined();
});

test.each<[why: string, layer: Parameters<typeof rafts>[0]]>([
  ['only jumps', { change: 'jumps' }],
  ['is shown only when asked', { shown: 'when asked' }],
])('a map whose one layer %s has no such page, and its outside names none', async (_, layer) => {
  const whole = await cooked(rafts(layer));
  expect(whole.record.makings.filter(({ sort }) => sort === 'outlines')).toEqual([]);
  expect((await mapsOf(whole, GLOBE)).map(({ outlines }) => outlines)).toEqual([undefined]);
});
