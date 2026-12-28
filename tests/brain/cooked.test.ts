import { beforeAll, describe, expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import { tilesByKey } from '../../contract/directory.ts';
import { distanceOf, GUTTER, LOOK_PIXELS } from '../../contract/grids.ts';
import type { Id } from '../../contract/names.ts';
import type { Cut } from '../../contract/outside.ts';
import type { Content } from '../../contract/page-file.ts';
import { type PageLink, type PageName, tileOver } from '../../contract/pages.ts';
import { NO_PLATE, type Pair } from '../../contract/places.ts';
import { type Direction, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import { pieceAt } from '../../contract/tiles-by-date.ts';
import { addSpan, compareDates, type ExactDate, spanBetween, spanOf } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { MOST_STRAY } from '../../cook/globe/growth.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Grid, LayerSeen, LookSeen, Plan, Shown, TiledLayer } from '../../engine/plan/plan.ts';
import { type Cooked, coarser, cooked, smallWorld } from '../cook/cooked.ts';
import { opened, placeIn } from '../cook/loader.ts';
import { restless } from '../cook/restless.ts';
import { type Spot as SpotInTile, spotUnder } from '../cook/shapes.ts';
import { angleFrom, type Sheet, shapesOn, sheetsIn } from '../cook/truth.ts';
import { type Ground, groundUnder } from '../oracles/ground.ts';
import { pictureOf, seenAt } from '../oracles/picture.ts';
import { groundAxes, middleOf } from '../oracles/pin.ts';
import { carried } from '../oracles/plates.ts';
import { toNumber } from '../oracles/precise.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { dot } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { quarterOver } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * The whole way from a recipe to a picture, with nothing of a chip in it. A world is cooked, and the brain plans from
 * the pages of the cook. This test reads the plans as the chip will, with nothing else to go by. Under any point of a
 * picture it has to find what the recipe draws there at the date of the view.
 */

const SMALL = 'the small world';
/** Its map has more dates than one page of the directory has room for, so its pages are cut by date. */
const RESTLESS = 'the small world with very many dates';
const CASES: readonly [string, () => World][] = [
  [SMALL, smallWorld],
  [RESTLESS, () => restless(100)],
  ...WORLDS.map((name): [string, () => World] => [`tiny world ${name}`, () => coarser(tinyWorld(name), 2)]),
];

/** A point of a picture, in widths from its middle. */
type Point = readonly [right: number, up: number];

/** How far a picture reaches from its middle, in widths. */
const [ASIDE, ABOVE] = [WINDOW.across, WINDOW.down].map((side) => side / WINDOW.down / 2) as [number, number];

/**
 * So near to an outline, nothing is asked: the middle of the nearest pixel may lie on its other side, and between two
 * dates of a layer that grows the outline may stray. In pixels of what is read.
 */
const NEAR = 1 + MOST_STRAY;

/** What a grid says of a place: how far inside an outline it lies, in pixels, and how large a pixel is there. */
interface Read {
  readonly told: number;
  readonly pixel: number;
  /** The date of the outline that it was made from, where that is not the date of the view. */
  readonly on?: ExactDate;
}

const NOTHING_THERE: Read = { told: distanceOf(0), pixel: Math.PI / 2 / TILE_PIXELS };

interface Count {
  inside: number;
  outside: number;
  /** How often a tile was read at a level in time that is not the finest. */
  'at another level in time'?: number;
}

describe.each(CASES)('%s', { timeout: 60_000 }, (name, worldOf) => {
  const world = worldOf();
  const sheets = sheetsIn(world);
  const contents = new Map<PageName, Promise<Content>>();
  let whole: Cooked;
  beforeAll(async () => {
    whole = await cooked(world);
  }, 60_000);

  test('under any point of a picture, its plan shows what the recipe draws there at the date', async () => {
    const known = await knownFrom(whole);
    const lots = lotsOf(world, 61n);
    const count = { inside: 0, outside: 0 };
    for (let at = 0; at < 300; at += 1) {
      const view = randomView(lots);
      const plan = planOf(known, view, WINDOW);
      expect(plan.needs, JSON.stringify(view)).toEqual([]);
      await holdToRecipes(known, plan, view, lots, count);
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(100);
  });

  // Its islands change in one step. For a layer like that nothing else stands in for a page that is missing.
  if (name === RESTLESS) return;

  /**
   * What another level in time shows of a layer that grows lies between two of its keys as well, and those are further
   * apart. So each of its grids is held against the recipe at the date of its key, and the way between the two by itself.
   */
  test('where pages are missing, what is drawn in their place is of the same date and the same ground', async () => {
    const lots = lotsOf(world, 62n);
    const count = { inside: 0, outside: 0, over: 0, behind: 0, bare: 0, 'at another level in time': 0 };
    for (const missing of ['8', 'c', 'f']) {
      const known = await knownFrom(whole, (page) => page < missing);
      for (let at = 0; at < 100; at += 1) {
        const view = randomView(lots);
        const plan = planOf(known, view, WINDOW);
        await holdToRecipes(known, plan, view, lots, count);
        for (const { shown, over, behind } of plan.globes.flatMap(({ layers }) =>
          layers.flatMap(({ tiles }) => tiles),
        )) {
          if (over) count.over += 1;
          if (behind) count.behind += 1;
          if (!shown) count.bare += 1;
        }
      }
    }
    const { 'at another level in time': other, ...rest } = count;
    expect(Math.min(...Object.values(rest))).toBeGreaterThan(20);
    expect(other).toBeGreaterThan(10);
  });

  // The islands of the small world are hardly larger than a pixel of a coarse look.
  if (name === SMALL) return;

  test('a ball shows the same by the coarse looks that its parent holds', async () => {
    const known = await knownFrom(whole);
    const lots = lotsOf(world, 63n);
    const count = { inside: 0, outside: 0 };
    for (let at = 0; at < 300; at += 1) {
      const { away: _, ...near } = randomView(lots);
      const { map } = lots.oneOf(sheets);
      const { radius } = groundUnder(world, map.of, near.date) ?? { radius: 1 };
      const view = { ...near, chosen: map.of, width: radius * 10 ** lots.between(0.3, 2.3) };
      const seen = planOf(known, view, WINDOW).things.find(({ thing }) => thing === map.of);
      if (!seen?.ball) throw new Error(`The plan of ${JSON.stringify(view)} shows no ball.`);
      if (seen.ball.layers.length === 0) continue;
      const read = async (sheet: Sheet, point: Point) => {
        const look = seen.ball?.layers.find((layer) => isOf(layer, sheet));
        return [look ? await byLooks(look, wayUnder(look, seen, point)) : NOTHING_THERE];
      };
      await holdPoints(view, map.of, pointsIn(lots, (Math.PI / 2 / LOOK_PIXELS) * seen.radius), count, read);
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(50);
  });

  /** A view of mapped ground. More often than not it has the corner of an outline in its middle. */
  function randomView(lots: Lots): View {
    const sheet = lots.oneOf(sheets);
    const { map, layer } = sheet;
    const view = { ...lots.viewOfGround(), date: dateOn(lots, sheet) };
    const corners = outlinesOn(sheet, view.date).flat();
    if (lots.isSo(4) || corners.length === 0) return view;
    const { away: _, ...rest } = view;
    return {
      ...rest,
      chosen: map.of,
      pin: { follows: 'place' },
      angles: { ...view.angles, ground: degreesOf(lots.oneOf(corners)) },
      layers: layer.shown === 'always' ? [] : [layer.name],
    };
  }

  /** Holds the tiles of a plan against the recipes, at some points of its picture. */
  async function holdToRecipes(
    known: Known,
    plan: Plan,
    view: View,
    lots: Lots,
    count: Count,
  ): Promise<void> {
    for (const globe of plan.globes) {
      const pixel = Math.max(...globe.layers.map(({ stretched }) => stretched), 1) / WINDOW.quality.down;
      await holdPoints(view, globe.of, pointsIn(lots, pixel), count, (sheet, point) => {
        const layer = globe.layers.find((layer) => isOf(layer, sheet));
        if (!layer) return Promise.resolve([NOTHING_THERE]);
        const cutsOf = (tile: Tile, halved: number) => {
          return cutsIn(known, globe.of, layer, tile, halved, view.date);
        };
        return byTiles(layer, wayUnder(layer, globe, point), view.date, cutsOf, count);
      });
    }
  }

  async function holdPoints(
    view: View,
    body: string,
    points: readonly Point[],
    count: Count,
    read: (sheet: Sheet, point: Point) => Promise<readonly Read[]>,
  ): Promise<void> {
    const places = points.map(placeUnder(view, groundUnder(world, body, view.date) as Ground));
    for (const sheet of sheets.filter(({ map }) => map.of === body)) {
      const { layer, plate = '' } = sheet;
      const isShown = isThere(sheet, view.date) && isAskedFor(sheet, view);
      const outlines = isShown ? outlinesOn(sheet, view.date) : [];
      const earlier = (on: ExactDate) => (isShown ? outlinesOn(sheet, view.date, on) : []);
      for (const [at, place] of places.entries()) {
        const point = points[at] as Point;
        if (!place) continue;
        for (const { told, pixel, on } of await read(sheet, point)) {
          const far = angleFrom(on ? earlier(on) : outlines, place) / pixel;
          if (Math.abs(far) < NEAR) continue;
          const where = `${layer.name} ${plate} at ${point}: ${told} and not ${far} in ${JSON.stringify(view)}`;
          expect(told > 0, where).toBe(far > 0);
          count[far > 0 ? 'inside' : 'outside'] += 1;
        }
      }
    }
  }

  /** What the tiles of a layer show in one direction from the middle of the globe, by each grid that counts there. */
  async function byTiles(
    { tiles, level, counts }: TiledLayer,
    way: Direction,
    date: ExactDate,
    cutsOf: (tile: Tile, halved: number) => readonly Cut<PageLink>[],
    count: Count,
  ): Promise<Read[]> {
    const { face, x, y } = spotUnder(way, level).tile;
    const seen = tiles.find(({ tile }) => tile.face === face && tile.x === x && tile.y === y);
    // A tile that the layer does not touch is left out.
    if (!seen) return [NOTHING_THERE];
    const { shown, over, behind } = seen;
    if (over) expect(spotUnder(way, over.level).tile).toEqual(over);
    if (behind) expect(counts).toBeLessThan(1);
    const reads: Read[] = [];
    for (const [one, at] of [[shown, over?.level ?? level] as const, [behind, level - 1] as const]) {
      if (!one) continue;
      const [pixel, spot] = [Math.PI / 2 / TILE_PIXELS / 2 ** at, spotUnder(way, at)];
      const { halved, cut, next } = keysOf(one, date, (halved) => cutsOf(spot.tile, halved));
      if (halved === 0) {
        reads.push({ told: await distanceIn(one, TILE_PIXELS, spot), pixel });
        continue;
      }
      count['at another level in time'] = (count['at another level in time'] ?? 0) + 1;
      reads.push({ told: await distanceIn({ now: one.now }, TILE_PIXELS, spot), pixel, on: cut.from });
      if (!one.next || !next) continue;
      expect(one.next.gone).toBeCloseTo(shareGone(cut.from, next.from, date), 12);
      reads.push({ told: await distanceIn({ now: one.next.grid }, TILE_PIXELS, spot), pixel, on: next.from });
    }
    return reads;
  }

  async function byLooks({ faces }: LookSeen, way: Direction): Promise<Read> {
    const spot = spotUnder(way, 0);
    const shown = faces[spot.tile.face];
    if (!shown) throw new Error('A ball has six faces.');
    return { told: await distanceIn(shown, LOOK_PIXELS, spot), pixel: Math.PI / 2 / LOOK_PIXELS };
  }

  /** How far inside an outline a spot lies by the pixel that it falls on. Less than 0 is outside. */
  async function distanceIn(
    { now, next }: Shown,
    pixels: number,
    { across, up }: SpotInTile,
  ): Promise<number> {
    const [column, row] = [across, 1 - up].map((share) => GUTTER + Math.floor(share * pixels));
    const place = placeIn(pixels, column ?? 0, row ?? 0);
    const first = await numberAt(now, place);
    return next ? (1 - next.gone) * first + next.gone * (await numberAt(next.grid, place)) : first;
  }

  async function numberAt(grid: Grid, place: number): Promise<number> {
    if (typeof grid === 'string') return distanceOf(grid === 'whole' ? 255 : 0);
    const content = contents.get(grid.page) ?? opened(whole.shelf, grid.page);
    contents.set(grid.page, content);
    const page = await content;
    if (!('grid' in page || 'grids' in page)) throw new Error(`Page ${grid.page} holds no grid.`);
    const numbers = 'grid' in page ? page.grid : page.grids[grid.grid];
    return distanceOf(numbers?.[place] as number);
  }

  /** The place on the ground that a picture shows at a point, by the precise oracle. Beside the body there is none. */
  function placeUnder(view: View, { body, radius }: Ground): (point: Point) => Direction | undefined {
    const { date } = view;
    const picture = pictureOf(world, view);
    const [aside, above] = seenAt(picture, middleOf(world, body, date));
    const axes = groundAxes(world, body, date).map((axis) => {
      return picture.eye.map((way) => toNumber(dot(axis, way)));
    });
    return (point) => {
      const seen = onBall(point, [aside, above], radius / picture.width);
      return seen && (axes.map((axis) => sum(axis, seen)) as unknown as Direction);
    };
  }

  /**
   * The outlines of a recipe as they lie on the ground at a date. A plate has carried its own there. They may be those
   * of another date, on the ground of this one.
   */
  function outlinesOn(sheet: Sheet, date: ExactDate, of = date): Direction[][] {
    const { map, plate } = sheet;
    return shapesOn(sheet, of).map(({ outline }) => {
      return outline.map((corner) => {
        return directionOf(inDegrees(carried(world, map.of, side(corner), plate, date)));
      });
    });
  }
});

/** By which level in time a tile shows what it does, and between which two keys of that level the date lies. */
function keysOf(shown: Shown, date: ExactDate, cutsAt: (halved: number) => readonly Cut<PageLink>[]) {
  for (let halved = 0; halved < 40; halved += 1) {
    const cuts = cutsAt(halved);
    const at = cuts.findLastIndex(({ from }) => compareDates(from, date) <= 0);
    const [cut, next] = [cuts[at], cuts[at + 1]];
    const named = [cut, cut?.blends ? next : undefined].map((cut) => cut && nameOf(cut));
    // From an empty grid to an empty one there is no way, and from one that is covered to another there is none.
    if (named[0] === named[1]) named.pop();
    const [now, then] = [shown.now, shown.next?.grid].map((grid) =>
      typeof grid === 'object' ? grid.page : grid,
    );
    if (cut && named[0] === now && named[1] === then) return { halved, cut, next };
  }
  throw new Error(`The directory names ${JSON.stringify(shown)} at no level in time.`);
}

function nameOf(cut: Cut<PageLink>): string {
  if ('page' in cut) return cut.page;
  return 'whole' in cut ? 'whole' : 'nothing';
}

/**
 * What the directory says of a tile at a level in time, on the page that speaks of the date. A tile without a word of its
 * own looks like the one over it.
 */
function cutsIn(
  known: Known,
  of: Id,
  seen: LayerSeen,
  tile: Tile,
  halved: number,
  date: ExactDate,
): readonly Cut<PageLink>[] {
  const { map, layer, plate = NO_PLATE } = seen;
  const told = known.outside(of)?.maps.find(({ name }) => name === map) ?? {};
  const over = tileOver(tile);
  const entries = known.tiles(of, map, over, pieceAt(told, over, date)) ?? [];
  const said = tilesByKey(entries)({ layer, plate, tile, halved });
  if (said || tile.level === 0) return said?.cuts ?? [];
  return cutsIn(known, of, seen, quarterOver(tile), halved, date);
}

/** Some points of a picture: its middle, some that lie a few pixels of what is read there away from it, and others. */
function pointsIn(lots: Lots, pixel: number): Point[] {
  return Array.from({ length: 8 }, (_, at): Point => {
    if (at === 0) return [0, 0];
    const [aside, above] = at > 4 ? [ASIDE, ABOVE] : [Math.min(8 * pixel, ASIDE), Math.min(8 * pixel, ABOVE)];
    return [lots.between(-aside, aside), lots.between(-above, above)];
  });
}

/** By a plan alone: the direction under a point of its picture, along the axes that the tiles of a layer are cut along. */
function wayUnder(
  { axes }: LayerSeen,
  { at, radius }: { readonly at: readonly [number, number, number]; readonly radius: number },
  point: Point,
): Direction {
  const seen = onBall(point, [at[0], at[1]], radius) ?? [0, 0, 1];
  return axes.map((axis) => sum(axis, seen)) as unknown as Direction;
}

/** Where a ball is hit at a point of a picture, in radii from its middle: to the right, up and toward the eye. */
function onBall([right, up]: Point, [aside, above]: Point, radius: number): Direction | undefined {
  const [x, y] = [(right - aside) / radius, (up - above) / radius];
  const rest = 1 - x * x - y * y;
  return rest > 0 ? [x, y, Math.sqrt(rest)] : undefined;
}

function sum(a: readonly number[], b: readonly number[]): number {
  return a.reduce((all, share, at) => all + share * (b[at] ?? 0), 0);
}

function isOf({ map, layer, plate }: LayerSeen, sheet: Sheet): boolean {
  return map === sheet.map.name && layer === sheet.layer.name && plate === sheet.plate;
}

function isThere({ lasts: { from, to } }: Sheet, date: ExactDate): boolean {
  return compareDates(from, date) <= 0 && compareDates(date, to) < 0;
}

/** A date on which a layer is there: at one of its keys, right before one, or anywhere between two. */
function dateOn(lots: Lots, { layer, lasts }: Sheet): ExactDate {
  const keys = layer.keys.flatMap(({ date }) => (date ? [date.date] : []));
  const dates = [lasts.from, ...keys.filter((date) => compareDates(date, lasts.from) > 0), lasts.to];
  const at = lots.whole(0, dates.length - 1);
  const [from, to] = [dates[at], dates[at + 1]] as [ExactDate, ExactDate];
  if (lots.isSo(3)) return lots.isSo() ? from : addSpan(to, spanOf(-1n));
  const share = lots.share();
  return addSpan(from, { days: Math.floor(share * spanBetween(from, to).days), nanoseconds: 0 });
}

function isAskedFor({ layer }: Sheet, { layers }: View): boolean {
  return layer.shown === 'always' || layers.includes(layer.name);
}

function degreesOf([x, y, z]: Direction): Pair {
  return [(Math.atan2(y, x) * 180) / Math.PI, (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI];
}
