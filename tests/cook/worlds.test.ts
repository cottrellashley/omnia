import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import type { NameEntry, Piece, TileEntry, TimeEntry } from '../../contract/directory.ts';
import { LOOK_PIXELS } from '../../contract/grids.ts';
import { heightIn } from '../../contract/heights.ts';
import type { Id } from '../../contract/names.ts';
import type { GroundOutside, HeightsLevels, Outside } from '../../contract/outside.ts';
import { compassAt, wayTo } from '../../contract/plane.ts';
import { TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { stretchOf } from '../../cook/map/keys.ts';
import { faultsIn } from '../../cook/prove.ts';
import { type Crew, gatherCrew } from '../../cook/work/crew.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { namesIn } from '../oracles/names.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { wayTo as wayDownTo } from '../worlds/way.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Cooked, cooked, entriesAt, fileOf } from './cooked.ts';
import { holdToRecipe } from './held.ts';
import { heightsOn, type Laid, laidIn, randomOffset } from './laid.ts';
import { distanceAt, entryOf, gridsOf, lookAt, shownAt } from './loader.ts';
import { namesOn } from './names.ts';
import { holdPlaces, randomDate } from './places.ts';
import { type Random, randomPlace, spotUnder } from './shapes.ts';
import { cornersOn, type Sheet, sheetsIn } from './truth.ts';

/* Both tiny worlds, each cooked whole and once, and then held against its recipes. */

let crew: Crew;
beforeAll(() => {
  crew = gatherCrew();
});
afterAll(() => crew.dismiss());

describe.each(WORLDS)('world %s', (name) => {
  const world = tinyWorld(name);
  const sheets = sheetsIn(world);
  let whole: Cooked;
  beforeAll(async () => {
    whole = await cooked(world, crew);
  });

  test('nothing is wrong with it', async () => {
    expect(await faultsIn(world, whole.shelf)).toEqual([]);
  });

  test('its pages have the names that they had on every other machine', async () => {
    await expect(namesOn(whole.shelf)).toMatchFileSnapshot(`names/${name}.txt`);
  });

  test('what the directory finds for a tile at any date is what the recipe draws there', async () => {
    const random = randomWholes(31n);
    for (let round = 0; round < 300; round += 1) {
      const sheet = sheets[random(0, sheets.length)] as Sheet;
      const { map, layer, plate } = sheet;
      const date = randomDate(random, sheet);
      const tile = randomTile(random, sheet, date);
      const halved = random(0, 4) === 0 ? random(1, 9) : 0;
      const key = { layer: layer.name, ...(plate !== undefined && { plate }), tile, halved };
      const entry = await entryOf(whole.directory, map, key);
      const asShown = shownAt(entry.cuts, date);
      // A coarser level in time leaves dates out. What it keeps is true on its own date.
      const shown = halved === 0 ? asShown : { cut: asShown.cut, share: 0 };
      const read = distanceAt(shown, await gridsOf(whole.shelf, shown));
      holdToRecipe(random, sheet, halved === 0 ? date : shown.cut.from, {
        tile,
        pixels: TILE_PIXELS,
        shown,
        read,
      });
    }
  });

  test('the directory leads to the heights of its ground at every level, for as long as that is there', async () => {
    const random = randomWholes(43n);
    const [laid] = laidIn(whole.block) as [Laid];
    const { block, ground, middle, radius } = laid;
    const lasts = stretchOf(ground.life ?? block.thing(ground.of).life, block.release.present);
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of: ground.of });
    const outside = entry?.way.at(-1) as Outside;
    const { highest, heights } = outside.ground as GroundOutside;
    const { coarsest, finest } = heights as HeightsLevels;
    const { plate } = block.thing(ground.of).place as { plate?: string };
    for (let round = 0; round < 40; round += 1) {
      const way = wayTo(compassAt(middle), randomOffset(random, laid), radius);
      const { tile, across, up } = spotUnder(way, random(coarsest, finest + 1));
      const key = { layer: 'heights', ...(plate !== undefined && { plate }), tile, halved: 0 };
      const { cuts, end } = await entryOf(whole.directory, ground, key);
      expect(cuts).toHaveLength(1);
      expect(cuts[0]?.from).toEqual(lasts.from);
      expect(end).toEqual(lasts.to);
      const page = cuts[0] && 'page' in cuts[0] ? cuts[0].page : '';
      const height = heightIn(await heightsOn(whole.shelf, page), across, up);
      expect(Math.abs(height)).toBeLessThan(highest);
    }
  });

  test('at each level in time one thing serves a tile on every date, and in the end one key does', async () => {
    const random = randomWholes(41n);
    for (let round = 0; round < 200; round += 1) {
      const sheet = sheets[random(0, sheets.length)] as Sheet;
      const { map, layer, plate, lasts } = sheet;
      const tile = randomTile(random, sheet, randomDate(random, sheet));
      const key = { layer: layer.name, ...(plate !== undefined && { plate }), tile };
      let cuts: TileEntry['cuts'] = [];
      for (let halved = 0; halved === 0 || cuts.length > 1; halved += 1) {
        const entry = await entryOf(whole.directory, map, { ...key, halved });
        cuts = entry.cuts;
        for (const cut of cuts) {
          expect(['page', 'whole', 'nothing'].filter((answer) => answer in cut)).toHaveLength(1);
        }
        const dates = [...cuts.map(({ from }) => from), entry.end].map(inOne);
        expect(dates.slice(1).every((date, at) => date > (dates[at] as bigint))).toBe(true);
        expect(dates[0]).toBeLessThanOrEqual(inOne(lasts.from));
        expect(dates.at(-1)).toBeGreaterThanOrEqual(inOne(lasts.to));
        // Of 136 keys, the most that any layer has here, eight halvings leave one.
        expect(halved).toBeLessThanOrEqual(8);
      }
    }
  });

  test('at 1,000 places and dates its pages show the layers that the recipes have there', async () => {
    const { besideAnOutline, betweenTwoKeys } = await holdPlaces(whole, randomWholes(49n), 1000);
    expect(besideAnOutline).toBeGreaterThan(300);
    expect(betweenTwoKeys).toBeGreaterThan(100);
  });

  test('the coarse look that a parent holds is what the recipe draws, made smaller', async () => {
    const random = randomWholes(37n);
    for (let round = 0; round < 150; round += 1) {
      const sheet = sheets[random(0, sheets.length)] as Sheet;
      const face = random(0, 6);
      const date = randomDate(random, sheet);
      const look = await lookAt(whole, sheet, face, date);
      holdToRecipe(random, sheet, date, {
        tile: { face, level: 0, x: 0, y: 0 },
        pixels: LOOK_PIXELS,
        ...look,
      });
    }
  });

  test('the page of each thing holds whatever a view of it is about, on any date', async () => {
    const { present } = world.release;
    const births = world.things.flatMap(({ life }) => [life.start.date, life.end?.date ?? present]);
    const dates = births.flatMap((date) => [-1n, 0n, 1n].map((tick) => dateIn(inOne(date) + tick)));
    for (const { id } of world.things) {
      const [entry] = await entriesAt(whole.directory, { holds: 'thing', of: id });
      const held = new Map(
        [...(entry?.way ?? []), ...(entry?.standIns ?? [])].map((outside) => [outside.id, outside]),
      );
      for (const date of dates) {
        for (let about: Id | undefined = aboutAt(world, id, date).about; about !== undefined; ) {
          const outside: Outside | undefined = held.get(about);
          expect(outside, `"${about}", which stands in for "${id}"`).toBeDefined();
          about = outside?.parent;
        }
      }
    }
  });

  test('the indexes hold every name that anything has had, and every happening with its clock', async () => {
    const { directory } = whole;
    const names = await allOf<NameEntry>((piece) => entriesAt(directory, { holds: 'names', piece }));
    const inOrder = (names: readonly NameEntry[]) => {
      return names.toSorted((one, other) => (asOne(one) < asOne(other) ? -1 : 1));
    };
    const asOne = ({ of, name }: NameEntry) => JSON.stringify([of, name]);
    expect(inOrder(names)).toEqual(inOrder(namesIn(world)));
    expect(names.length).toBeGreaterThan(5);
    const times = await allOf<TimeEntry>((piece) => entriesAt(directory, { holds: 'times', piece }));
    expect(times.map(({ id, life, clock }) => [id, life, clock]).sort(byFirst)).toEqual(
      world.happenings.map(({ id, life, clock }) => [id, life, clock]).sort(byFirst),
    );
    // Whoever reads the index can tell from it alone in what each of them took place.
    for (const { id, where, way } of times) {
      const meant = where === 'everywhere' ? undefined : wayDownTo(world, where.thing).map(({ id }) => id);
      expect(way, id).toEqual(meant);
    }
  });

  test('the first pages of a thing just chosen are no larger than the limit', async () => {
    const most = limits.line.firstPage.atMostKiB * 1024;
    for (const { id } of world.things) {
      const [entry] = await entriesAt(whole.directory, { holds: 'thing', of: id });
      const pages = (entry?.way ?? []).flatMap(({ inside }) => (inside === undefined ? [] : [inside]));
      for (const page of pages) expect(fileOf(whole.shelf, page).length).toBeLessThanOrEqual(most);
    }
  });
});

function byFirst([one]: readonly unknown[], [other]: readonly unknown[]): number {
  return String(one) < String(other) ? -1 : 1;
}

/** All the entries of an index, from its first piece and those that this one names. */
async function allOf<Entry>(
  read: (piece: number) => Promise<readonly Piece<Entry, unknown>[]>,
): Promise<Entry[]> {
  const [first] = await read(0);
  const further = await Promise.all((first?.further ?? []).map(({ piece }) => read(piece)));
  return [first, ...further.flat()].flatMap((piece) => piece?.entries ?? []);
}

/** A tile that an outline passes through, or now and then any other. */
function randomTile(random: Random, sheet: Sheet, date: ExactDate): Tile {
  const rings = cornersOn(sheet, date);
  const ring = rings[random(0, Math.max(1, rings.length))] ?? [];
  const corner = random(0, 5) === 0 ? undefined : ring[random(0, Math.max(1, ring.length))];
  return spotUnder(corner ?? directionOf(randomPlace(random)), random(0, 4)).tile;
}
