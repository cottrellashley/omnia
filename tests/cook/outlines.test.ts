import { beforeAll, describe, expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import { type OutlinesLink, pageOfOutlinesAt } from '../../contract/outlines.ts';
import type { MapOutside } from '../../contract/outside.ts';
import type { MapKey, MapLayer, MapShape } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { timesRound } from '../../contract/shapes.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../../cook/cannot.ts';
import { holesInCover } from '../../cook/cover/proof.ts';
import { directoryOn } from '../../cook/directory/reader.ts';
import { tilePagesOf } from '../../cook/directory/tiles.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { isDuring } from '../oracles/exists.ts';
import { carried, plateUnder } from '../oracles/plates.ts';
import { inDegrees, type Side, side } from '../oracles/sides.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, entriesAt, smallWorld, withPage } from './cooked.ts';
import { opened } from './loader.ts';
import { randomDate, randomSide } from './places.ts';
import { type Random, randomOutline } from './shapes.ts';
import { type Sheet, sheetsIn } from './truth.ts';

/*
 * The outlines of a map, whole, on pages of their own. The place under the eye takes up the plate that lies under it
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
    const name = pageOfOutlinesAt(map, date);
    if (name === undefined || !isDuring(map.life ?? block.thing(body).life, date)) continue;
    const page = await opened(shelf, name);
    if (!('layers' in page)) throw new Error(`Page ${name} holds no outlines.`);
    // The page holds the layers that say what the ground is made of as well, and those carry nothing.
    const carrying = map.layers.filter(({ change, shown }) => change === 'moves' && shown === 'always');
    for (const { keys } of page.layers.filter(isAmong(carrying)).toReversed()) {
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

function isAmong(layers: readonly { readonly name: string }[]) {
  return ({ layer }: { readonly layer: string }) => layers.some(({ name }) => name === layer);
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

/** The small world with other layers on its globe, and with two plates that do not turn yet. */
function onPlates(...layers: MapLayer[]): World {
  const world = smallWorld();
  const plates = ['one', 'other'].map((name) => ({
    name,
    turns: [{ date: onDay(-1000), pole: [0, 90] as const, by: 0 }],
  }));
  const parts = world.parts.map((part) => {
    return part.kind === 'map on a globe' ? { ...part, detail: 5e4, plates, layers } : part;
  });
  return { ...world, parts };
}

function onDay(day: number): DateWithDoubt {
  return { date: { day, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } };
}

const LAND = { name: 'land', look: 'land', shown: 'always', change: 'moves' } as const;

/** Land on two rafts. Each of the two lies over the other in one corner. */
function rafts(layer: Partial<MapLayer> = {}): World {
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
  const keys = [{ shapes: [one, other] }, { date: onDay(-1000), shapes: [other, one] }];
  return onPlates({ ...LAND, keys, ...layer });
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

/** A coast on the plate "one" with so many corners. Each takes about 38 bytes in a page before it is packed. */
function coast(random: Random, corners: number): MapShape {
  return { plate: 'one', outline: randomOutline(random, [0, 0], 30, corners) };
}

describe('the pages of outlines are cut by dates', () => {
  const random = randomWholes(83n);
  // The land has a new coast every 1,000 days, and the reefs lie as they are for most of that time.
  const land = Array.from({ length: 9 }, (_, at) => ({
    ...(at > 0 && { date: onDay(1000 * at - 9500) }),
    shapes: [coast(random, 1500)],
  }));
  const reefs = [{ shapes: [coast(random, 30)] }, { date: onDay(-4200), shapes: [coast(random, 40)] }];
  const layers: MapLayer[] = [
    { ...LAND, keys: land },
    { ...LAND, name: 'reefs', keys: reefs },
  ];
  let whole: Cooked;
  let map: MapOutside;
  beforeAll(async () => {
    whole = await cooked(onPlates(...layers));
    [map] = (await mapsOf(whole, GLOBE)) as [MapOutside];
  });

  test('none is larger than its limit, and the first starts with the map', () => {
    const { outlines = [] } = map;
    expect(outlines.length).toBeGreaterThan(3);
    expect(outlines.length).toBeLessThan(land.length);
    expect(outlines[0]?.from).toEqual(whole.block.thing(GLOBE).life.start.date);
    const weights = outlines.map(({ page }) => whole.shelf.bytes(page));
    expect(Math.max(...weights)).toBeLessThanOrEqual(limits.line.outlines.atMostKiB * 1024);
  });

  test('at every date the page for it holds what each layer shows then', async () => {
    const dates = layers.flatMap(({ keys }) => keys.flatMap(({ date }) => (date ? [date.date] : [])));
    const start = whole.block.thing(GLOBE).life.start.date;
    for (const date of [start, ...dates.flatMap((date) => [dateIn(inOne(date) - 1n), date])]) {
      const page = await opened(whole.shelf, pageOfOutlinesAt(map, date) ?? 'none');
      if (!('layers' in page)) throw new Error('This page holds no outlines.');
      const [found, true_] = [
        page.layers.map(({ layer, keys }) => [layer, keys.findLast(isUpTo(date))?.shapes]),
        layers.map(({ name, keys }) => [name, keys.findLast((key) => isUpTo(date)(startOf(key)))?.shapes]),
      ];
      expect(found, `on day ${date.day}`).toEqual(true_);
    }
    function startOf({ date }: MapKey) {
      return { from: date?.date ?? start };
    }
  });

  test('the proof finds a page that is not named, and one that is to serve from another date', async () => {
    const { block, directory } = whole;
    const [entry] = await entriesAt(directory, { holds: 'thing', of: GLOBE });
    const saidWith = async (outlines: readonly OutlinesLink[]) => {
      const way = (entry?.way ?? []).map((outside) => {
        return outside.id === GLOBE ? { ...outside, maps: [{ ...map, outlines }] } : outside;
      });
      const address = { holds: 'thing', of: GLOBE, release: directory.release } as const;
      const shelf = await withPage(whole, { address, entries: [{ way, standIns: entry?.standIns ?? [] }] });
      return (await holesInCover(block, directoryOn(shelf, directory.release))).map(({ said }) => said);
    };
    const links = map.outlines ?? [];
    const [first, second] = links as [OutlinesLink, OutlinesLink];
    const late = { ...second, from: dateIn(inOne(second.from) + 1n) };
    expect(await saidWith(links)).toEqual([]);
    const isOther = [`Its page does not hold "${GLOBE}" as the recipe of that has it.`];
    expect(await saidWith([first, ...links.slice(2)])).toEqual(isOther);
    expect(await saidWith(links.slice(0, -1))).toEqual(isOther);
    expect(await saidWith([first, late, ...links.slice(2)])).toEqual(isOther);
  });
});

const isUpTo = (date: ExactDate) => {
  return ({ from }: { readonly from: ExactDate }) => compareDates(from, date) <= 0;
};

test('light outlines lie in one page, however many keys they have', async () => {
  const random = randomWholes(89n);
  const keys = Array.from({ length: 40 }, (_, at) => ({
    ...(at > 0 && { date: onDay(100 * at - 9500) }),
    shapes: [coast(random, 20)],
  }));
  const [map] = await mapsOf(await cooked(onPlates({ ...LAND, keys })), GLOBE);
  expect(map?.outlines).toHaveLength(1);
});

test('outlines that are too heavy at one date are refused, with the date and what each layer weighs', async () => {
  const random = randomWholes(97n);
  const light = { shapes: [coast(random, 30)] };
  const heavy = { date: onDay(-4200), shapes: [coast(random, 8000)] };
  const world = onPlates(
    { ...LAND, name: 'reefs', keys: [light] },
    { ...LAND, keys: [light, heavy, { ...light, date: onDay(-4000) }] },
  );
  const said = await cooked(world).then(
    () => [],
    (error: Error) => {
      expect(error).toBeInstanceOf(CannotCook);
      return error.message.split('\n');
    },
  );
  expect(said[0]).toMatch(
    /^The outlines of the map "ground" of "block:small\/globe" take \d+\.\d KiB on 1988-07-02 00:00:00, and one page of them may take no more than 128 KiB\.$/,
  );
  expect(said.slice(2, -1).map((line) => line.replace(/^ +[\d.]+ KiB {2}/, ''))).toEqual([
    '"land"',
    '"reefs"',
  ]);
  // Nothing is wrong on any other date.
  expect(said.join('\n')).not.toContain('\n\n');
});

test('a layer that says what the ground is made of lies on the page too, the lowest where it is never shown', async () => {
  const keys = [{ shapes: [coast(randomWholes(101n), 12)] }];
  const layers: MapLayer[] = [
    { ...LAND, keys },
    { ...LAND, name: 'dunes', change: 'jumps', material: 'rock', keys },
    { ...LAND, name: 'roads', change: 'jumps', keys },
    { ...LAND, name: 'claims', change: 'jumps', material: 'rock', shown: 'when asked', keys },
    { ...LAND, name: 'soil', change: 'jumps', material: 'water', shown: 'never', keys },
  ];
  const whole = await cooked(onPlates(...layers));
  const [map] = (await mapsOf(whole, GLOBE)) as [MapOutside];
  const page = await opened(whole.shelf, map.outlines?.[0]?.page ?? 'none');
  if (!('layers' in page)) throw new Error('This page holds no outlines.');
  expect(page.layers.map(({ layer }) => layer)).toEqual(['soil', 'land', 'dunes']);
  // Its outside tells of all of them. Nothing is ever drawn of the one that is never shown.
  expect(map.layers.map(({ name }) => name)).toEqual(['soil', 'land', 'dunes', 'roads', 'claims']);
  const pages = await tilePagesOf(whole.directory, { of: GLOBE, ...map, pieces: map.pieces });
  const drawn = new Set(pages.flatMap(({ entries = [] }) => entries.map(({ layer }) => layer)));
  expect([...drawn].sort()).toEqual(['claims', 'dunes', 'land', 'roads']);
});

test('what covers a piece of ground says what it is made of as well, and needs no such page for that', async () => {
  const whole = await cooked(coarser(tinyWorld('one'), 8));
  const grounds = whole.world.parts.filter(({ kind }) => kind === 'ground').map(({ of }) => of);
  expect(grounds).not.toEqual([]);
  for (const ground of grounds) {
    const covers = whole.block.maps(ground);
    expect(covers.flatMap(({ layers }) => layers.flatMap(({ material = [] }) => material))).not.toEqual([]);
    expect((await mapsOf(whole, ground)).map(({ outlines }) => outlines)).toEqual(
      covers.map(() => undefined),
    );
  }
});

test('where a layer goes over from one key into the next, a page holds both of them at any date that it serves', async () => {
  const random = randomWholes(103n);
  const keys = Array.from({ length: 9 }, (_, at) => ({
    ...(at > 0 && { date: onDay(1000 * at - 9500) }),
    shapes: [coast(random, 1500)],
  }));
  const whole = await cooked(onPlates({ ...LAND, change: 'blends', material: 'rock', keys }));
  const [{ outlines = [] }] = (await mapsOf(whole, GLOBE)) as [MapOutside];
  expect(outlines.length).toBeGreaterThan(2);
  const weights = outlines.map(({ page }) => whole.shelf.bytes(page));
  expect(Math.max(...weights)).toBeLessThanOrEqual(limits.line.outlines.atMostKiB * 1024);
  for (let day = -9_400; day < 0; day += 250) {
    const date = { day, nanoseconds: 0 };
    const page = await opened(whole.shelf, pageOfOutlinesAt({ outlines }, date) ?? 'none');
    if (!('layers' in page)) throw new Error('This page holds no outlines.');
    const held = page.layers[0]?.keys ?? [];
    const [now, later] = [held.findLast(isUpTo(date)), held.find((key) => !isUpTo(date)(key))];
    const at = keys.findLastIndex((key) => !key.date || isUpTo(date)({ from: key.date.date }));
    expect([now?.shapes, later?.shapes], `on day ${day}`).toEqual([keys[at]?.shapes, keys[at + 1]?.shapes]);
  }
});

test.each<[why: string, layer: Parameters<typeof rafts>[0]]>([
  ['only jumps', { change: 'jumps' }],
  ['is shown only when asked', { shown: 'when asked' }],
  ['is shown only when asked, though it says what it is made of', { shown: 'when asked', material: 'rock' }],
])('a map whose one layer %s has no such page, and its outside names none', async (_, layer) => {
  const whole = await cooked(rafts(layer));
  expect(whole.record.makings.filter(({ sort }) => sort === 'outlines')).toEqual([]);
  expect((await mapsOf(whole, GLOBE)).map(({ outlines }) => outlines)).toEqual([undefined]);
});
