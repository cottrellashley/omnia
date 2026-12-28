import { beforeAll, describe, expect, test } from 'vitest';
import { GUTTER } from '../../contract/grids.ts';
import type { Ground, GroundLayer, GroundShape } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import { pixelAt, TILE_PIXELS } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { MOST_STRAY } from '../../cook/globe/growth.ts';
import { FURTHEST } from '../../cook/globe/square.ts';
import { faultsIn } from '../../cook/prove.ts';
import { largestRadius, placeOnGround } from '../oracles/ground.ts';
import { type Covering, coveringOf, onGlobe } from '../oracles/sheet.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Cooked, cooked, entriesAt, withLargerTown } from './cooked.ts';
import { distanceAt, entryOf, gridsOf, placeIn, shownAt } from './loader.ts';
import { type Random, spotUnder } from './shapes.ts';

/*
 * What covers the ground of the towns in both tiny worlds, on the map that a wide picture is drawn from. The pages are read
 * as the engine will read them, and held against an oracle that walks along the lines of the recipe on a flat sheet, and
 * knows of no tile. The towns are made larger first, so that all their streets are on that map.
 */

/** So many times as large. The narrowest way in the tiny towns is 4 m wide, and the map shows nothing below 80 m. */
const LARGER = 24;

/** How far a pixel may lie from the place that it is read for, and the line in it from the true one, in pixels. */
const TOO_NEAR = Math.SQRT1_2 + MOST_STRAY + 1 / 16;

describe.each(WORLDS)('the ground of the town in world %s', (name) => {
  const world = withLargerTown(withoutMaps(tinyWorld(name)), LARGER);
  const ground = world.parts.find((part) => part.kind === 'ground') as Ground;
  const middle = placeOnGround(world, ground.of)?.ground ?? [0, 0];
  const radius = largestRadius(world, ground.of);
  let whole: Cooked;
  beforeAll(async () => {
    whole = await cooked(world);
  });

  test('nothing is wrong with its pages', async () => {
    expect(await faultsIn(world, whole.shelf)).toEqual([]);
  });

  test('at 1,000 places and dates its pages tell how far each layer goes on, as if its shapes were one', async () => {
    const random = randomWholes(151n);
    const covering = remembered((layer: string, date: ExactDate) => coveringOf(ground, layer, date));
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of: ground.of });
    const map = entry?.way.at(-1)?.maps.find((map) => map.name === ground.name);
    const count = { inside: 0, outside: 0 };
    for (let round = 0; round < 1000; round += 1) {
      const layer = ground.layers[random(0, ground.layers.length)]?.name ?? '';
      const date = randomDate(random, world, ground);
      const place = randomPlace(random, ground, layer);
      const level = (map?.finest ?? 0) - random(0, 3);
      const plate = map?.layers.find(({ name }) => name === layer)?.carriers[0]?.plate;
      const { tile, across, up } = spotUnder(onGlobe(middle, place, radius), level);
      const key = { layer, ...(plate !== undefined && plate !== 'none' && { plate }), tile, halved: 0 };
      const { cuts } = await entryOf(whole.directory, { of: ground.of, name: ground.name }, key);
      const shown = shownAt(cuts, date);
      const read = distanceAt(shown, await gridsOf(whole.shelf, shown));
      const [column, row] = [across, 1 - up].map((share) => GUTTER + Math.floor(share * TILE_PIXELS));
      const told = read(placeIn(TILE_PIXELS, column ?? 0, row ?? 0));
      const truth = covering(layer, date).depth(place) / pixelAt(radius, level);
      const where = `layer "${layer}" at ${place} on day ${date.day}, level ${level}`;
      expect(Math.abs(within(told) - within(truth)), where).toBeLessThan(TOO_NEAR);
      if (within(truth) === truth) count[truth > 0 ? 'inside' : 'outside'] += 1;
    }
    expect(count.inside).toBeGreaterThan(100);
    expect(count.outside).toBeGreaterThan(100);
  });
});

describe('the proof of the ground of the town in world one', () => {
  const world = withLargerTown(withoutMaps(tinyWorld('one')), LARGER);
  const ground = world.parts.find((part) => part.kind === 'ground') as Ground;
  const roads = ground.layers.find(({ name }) => name === 'roads') as GroundLayer;
  let whole: Cooked;
  beforeAll(async () => {
    whole = await cooked(world);
  });

  const across: GroundShape = {
    along: [
      [-150 * LARGER, -150 * LARGER],
      [150 * LARGER, 150 * LARGER],
    ],
    width: 12 * LARGER,
    bends: 'sharply',
  };
  const late = { date: { day: -1000, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } };
  test.each<[string, readonly GroundShape[]]>([
    ['one road more', [...roads.shapes, across]],
    ['far wider roads', roads.shapes.map((shape) => ({ ...shape, width: 900 * LARGER }))],
    ['roads from a later date', roads.shapes.map((shape) => ({ ...shape, life: { start: late } }))],
  ])('it finds that the pages do not show %s', async (_, shapes) => {
    const layers = ground.layers.map((layer) => (layer === roads ? { ...roads, shapes } : layer));
    const parts = world.parts.map((part) => (part === ground ? { ...ground, layers } : part));
    const faults = await faultsIn({ ...world, parts }, whole.shelf);
    expect(faults.join('\n')).toMatch(/Tile .* of face .*, layer "roads"/);
  });
});

test('the map of a whole city is light enough for a steady zoom, however much lies in it', async () => {
  const random = randomWholes(200n);
  const [ground] = tinyWorld('one').parts.filter((part) => part.kind === 'ground') as Ground[];
  const across = 60_000;
  const layers = (ground as Ground).layers.map((layer): GroundLayer => {
    // Many small parks and ponds, and a few that a wide picture can show.
    const shapes = Array.from({ length: 1_500 }, (_, at): GroundShape => {
      const [east, north] = [random(-20_000, 20_000), random(-20_000, 20_000)];
      const large = at % 75 === 0 ? 10 : 1;
      const outline = Array.from({ length: 9 }, (_, at): Offset => {
        const [far, angle] = [random(90, 250) * large, (at / 9) * 2 * Math.PI];
        return [east + far * Math.cos(angle), north + far * Math.sin(angle)];
      });
      return { outline, bends: 'sharply' };
    });
    return { ...layer, shapes };
  });
  const world = withoutMaps(tinyWorld('one'));
  const parts = world.parts.map((part) => {
    if (part.kind !== 'ground') return part;
    const { heights: _, ...flat } = part;
    return { ...flat, across, layers, buildings: [] };
  });
  const city = { ...world, parts };
  const { shelf } = await cooked(city);
  expect((await faultsIn(city, shelf)).filter((fault) => fault.includes('over the line'))).toEqual([]);
});

/** Cuts a distance off where a grid no longer tells it. */
function within(pixels: number): number {
  return Math.min(FURTHEST, Math.max(-FURTHEST, pixels));
}

/** The same world without the maps of its bodies, which take the longest to cook. */
function withoutMaps(world: World): World {
  return { ...world, parts: world.parts.filter(({ kind }) => kind !== 'map on a globe') };
}

/** A date on which the ground is there: at a date on which one of its shapes comes or goes, just before, or between. */
function randomDate(random: Random, { things, release }: World, { of, life, layers }: Ground): ExactDate {
  const lasts = life ?? things.find(({ id }) => id === of)?.life;
  if (!lasts) throw new Error(`Nothing tells when "${of}" is there.`);
  const [start, end] = [inOne(lasts.start.date), inOne(lasts.end?.date ?? release.present)];
  const changes = layers.flatMap(({ shapes }) => {
    return shapes.flatMap(({ life }) => (life ? [life.start, ...(life.end ? [life.end] : [])] : []));
  });
  const later = changes.map(({ date }) => inOne(date)).filter((time) => time > start && time < end);
  const times = [start, ...later.sort((a, b) => (a < b ? -1 : 1)), end];
  const at = random(0, times.length - 1);
  const [from, to] = [times[at], times[at + 1]] as [bigint, bigint];
  const between = from + ((to - from) * BigInt(random(0, 1_000_000))) / 1_000_000n;
  return dateIn([between, from, to - 1n][random(0, 3)] as bigint);
}

/** A place anywhere on a ground, or more often one near a line of a layer. */
function randomPlace(random: Random, { across, detail, layers }: Ground, layer: string): Offset {
  const anywhere = () => ((random(0, 10_001) - 5000) / 10_000) * across;
  if (random(0, 5) === 0) return [anywhere(), anywhere()];
  const shapes = layers.find(({ name }) => name === layer)?.shapes ?? [];
  const shape = shapes[random(0, shapes.length)];
  const line = shape && ('outline' in shape ? shape.outline : shape.along);
  if (!line) return [anywhere(), anywhere()];
  const at = random(0, line.length - 1);
  const [from, to] = [line[at], line[at + 1]] as [Offset, Offset];
  const beside = () => (random(-1000, 1001) / 200) * detail;
  const [share, east, north] = [random(0, 1001) / 1000, beside(), beside()];
  return [from[0] + share * (to[0] - from[0]) + east, from[1] + share * (to[1] - from[1]) + north];
}

function remembered(make: (layer: string, date: ExactDate) => Covering) {
  const known = new Map<string, Covering>();
  return (layer: string, date: ExactDate) => {
    const word = `${layer} ${date.day} ${date.nanoseconds}`;
    const covering = known.get(word) ?? make(layer, date);
    known.set(word, covering);
    return covering;
  };
}
