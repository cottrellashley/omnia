import { dot } from '../../contract/directions.ts';
import { hasGround, largestGround } from '../../contract/fit/ground.ts';
import { EDGE, type Ground, type Heights, heightAt, heightShownAt } from '../../contract/ground.ts';
import {
  ACROSS_HEIGHTS,
  apartAt,
  asGuesses,
  HEIGHTS,
  MOST_STEPS,
  NUMBERS_IN_HEIGHTS,
  ROUND_IT,
  SQUARES,
  stepUp,
} from '../../contract/heights.ts';
import type { HeightsLevels } from '../../contract/outside.ts';
import { type HeightsHeader, VERSION } from '../../contract/pages.ts';
import type { Body } from '../../contract/parts.ts';
import { NO_PLATE, type Pair } from '../../contract/places.ts';
import { type Compass, compassAt, type Offset, offsetOf } from '../../contract/plane.ts';
import type { Release } from '../../contract/release.ts';
import type { Thing } from '../../contract/things.ts';
import { directionIn, FACES, type Face, levelFor, type Tile } from '../../contract/tiles.ts';
import { type Block, ballUnder } from '../block.ts';
import { CannotCook } from '../cannot.ts';
import { tangentAlong } from '../globe/square.ts';
import { type DrawnKey, type DrawnTile, GLOBE } from '../map/drawing.ts';
import type { DrawnLayer } from '../map/entries.ts';
import { endOf, type Key, stretchOf } from '../map/keys.ts';
import { contentPage, type PageFile } from '../page.ts';
import { calledPart, calledRelease, calledThing, fieldsIn } from '../pieces.ts';
import type { Memory } from '../work/record.ts';

/*
 * How high a piece of ground lies, cut into tiles.
 *
 * The heights of a recipe are first read at even steps on the flat sheet of that ground, as far apart as those of its
 * finest tiles. That is its relief, and whatever is built on the ground stands on it. Each coarser level has heights twice
 * as far apart. Each of them is the mean of the ground as far as its neighbours, and what lies near to it counts for more.
 * So a hill that is too small for a level lies low in it, and none comes and goes as the picture moves.
 *
 * A height follows from its place on the globe alone, and not from the tile that asks for it. So two tiles that meet hold
 * the same heights along their edge to the last bit, also where two faces of the cube meet.
 */

/** How many heights there are at least over that edge, so that it stays round and even. */
const OVER_THE_EDGE = 6;

/** Relief shows where it moves a point by this share of a pixel, at the fixed tilt or under a low sun. */
const SHOWS = 0.5;

/** The levels at which the heights of a ground show, or nothing where it lies as flat as the ball does. */
export function levelsOfHeights(
  block: Block,
  ground: Ground,
): Pick<HeightsLevels, 'coarsest' | 'finest'> | undefined {
  const { across, heights } = ground;
  const radius = radiusUnder(block, ground);
  const apart = Math.min(heights?.apart ?? across, (across * EDGE) / OVER_THE_EDGE);
  const finest = levelFor(radius, (apart * SQUARES) / TILE_ACROSS);
  const highest = (heights?.rows ?? [[flatOf(block, ground)]]).reduce((most, row) => {
    return row.reduce((most, height) => Math.max(most, Math.abs(height)), most);
  }, 0);
  if (highest === 0) return undefined;
  const coarsest = levelFor(radius, highest / SHOWS);
  return coarsest > finest ? undefined : { coarsest, finest };
}

const TILE_ACROSS = 2 * SQUARES;

/** The height at which a ground lies that gives none. It is that of its thing. */
function flatOf(block: Block, { of }: Ground): number {
  const { place } = block.thing(of);
  return (place && 'ground' in place && place.height) || 0;
}

function radiusUnder(block: Block, { of }: Ground): number {
  const { phases } = ballUnder(block, of) ?? { phases: [] };
  if (hasGround(phases)) return largestGround(phases);
  throw new Error(`"${of}" has a ground, and lies on none. The check of the recipes refuses that.`);
}

/**
 * How high a ground lies as its tiles show it, on its flat sheet: `heightAt` reads it. Toward its edge it goes over to
 * the ball. Whatever stands on the ground takes its height from here, and so it neither floats nor sinks.
 */
export function reliefOf(block: Block, ground: Ground): Heights | undefined {
  const levels = levelsOfHeights(block, ground);
  if (!levels) return undefined;
  const { across, heights } = ground;
  const [apart, flat] = [apartAt(radiusUnder(block, ground), levels.finest), flatOf(block, ground)];
  const shape = { across, ...(heights && { heights }) };
  if (!heights) return drawnOut(shape, apart, flat);
  const [called, known] = [`${across} ${apart} ${flat}`, RELIEFS.get(heights)];
  if (known?.called === called) return known.relief;
  const relief = drawnOut(shape, apart, flat);
  RELIEFS.set(heights, { called, relief });
  return relief;
}

/** The relief of each ground with heights. That of a city takes seconds, and is asked for again and again. */
const RELIEFS = new WeakMap<Heights, { readonly called: string; readonly relief: Heights }>();

function drawnOut(ground: Pick<Ground, 'across' | 'heights'>, apart: number, flat: number): Heights {
  const { across } = ground;
  // The last row on each side lies past the edge, so it is level with the ball, and so is everything beyond it.
  const half = Math.ceil(across / 2 / apart) + 1;
  const places = Array.from({ length: 2 * half + 1 }, (_, at) => (at - half) * apart);
  const rows = places.toReversed().map((north) => {
    return places.map((east) => toMillimetres(heightShownAt(ground, flat, [east, north])));
  });
  return { apart, rows };
}

function toMillimetres(height: number): number {
  return Math.round(height * 1000) / 1000 + 0;
}

/**
 * How low and how high the ground can lie at most, in metres. Between the heights of a relief it follows a curve, and that
 * goes over the 16 heights round it by no more than 9/32 of what lies between the highest and the lowest of them.
 */
export function rangeOf({ rows }: Heights): Pick<HeightsLevels, 'lowest' | 'highest'> {
  let [lowest, highest] = [0, 0];
  for (let row = 3; row < rows.length; row += 1) {
    const four = rows.slice(row - 3, row + 1);
    for (let column = 3; column < rows.length; column += 1) {
      let [most, least] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
      for (const held of four) {
        for (let at = column - 3; at <= column; at += 1) {
          most = Math.max(most, held[at] as number);
          least = Math.min(least, held[at] as number);
        }
      }
      const over = (9 / 32) * (most - least);
      lowest = Math.min(lowest, least - over);
      highest = Math.max(highest, most + over);
    }
  }
  return { lowest, highest };
}

/** Heights twice as far apart: each counts twice in its own mean, and its neighbours count once. */
function halved({ apart, rows }: Heights): Heights {
  const half = (rows.length - 1) / 2;
  const next = Math.floor(half / 2) + 1;
  /** The mean round a place of the next heights, across a row or down a column of these. Past the last there is none. */
  const inOne = (at: number, read: (place: number) => number) => {
    const middle = half + 2 * (at - next);
    const readIn = (place: number) => (place < 0 || place > 2 * half ? 0 : read(place));
    return (readIn(middle - 1) + 2 * readIn(middle) + readIn(middle + 1)) / 4;
  };
  const across = [...Array(2 * next + 1).keys()];
  const narrowed = rows.map((row) => across.map((at) => inOne(at, (place) => row[place] as number)));
  return {
    apart: 2 * apart,
    rows: across.map((at) => {
      return across.map((column) => {
        return toMillimetres(inOne(at, (place) => (narrowed[place] as number[])[column] as number));
      });
    }),
  };
}

/**
 * So many heights past its edge a ground can still lie over the ball: one because of the mean, and two more because of the
 * curve that goes through the heights.
 */
const FURTHER = 3;

/** The heights of a ground, to be drawn on the tiles of one level. */
export interface HeightsToDraw extends Pick<HeightsHeader, 'of' | 'part' | 'plate'> {
  /** The middle of the ground, and how far it reaches from there. */
  readonly middle: Pair;
  readonly reach: number;
  readonly radius: number;
  readonly level: number;
  /** Its heights on the flat sheet, as far apart as they are on the tiles of this level. */
  readonly heights: Heights;
}

/**
 * Draws the heights of a ground on the tiles of every level, from that of a whole face down to its finest. The coarsest of
 * them show nothing yet. They are there because the directory leads down to a tile only by those over it.
 */
export async function drawnHeights(block: Block, ground: Ground, memory: Memory): Promise<DrawnLayer[]> {
  const [levels, relief] = [levelsOfHeights(block, ground), reliefOf(block, ground)];
  const { of, name: part, across } = ground;
  const { place, life } = block.thing(of);
  if (!levels || !relief || !place || !('ground' in place)) return [];
  const lasts = stretchOf(ground.life ?? life, block.release.present);
  const keys: Key[] = [{ from: lasts.from, given: 0, shows: { from: [], gone: 0 }, blends: false }];
  const carried = place.plate === undefined || place.plate === NO_PLATE ? {} : { plate: place.plate };
  const byLevel = [relief];
  for (let level = levels.finest; level > 0; level -= 1) byLevel.unshift(halved(byLevel[0] as Heights));
  return Promise.all(
    byLevel.map(async (heights, level): Promise<DrawnLayer> => {
      const drawn = await memory.work('draw heights', {
        of,
        part,
        ...carried,
        middle: place.ground,
        reach: across / 2,
        radius: radiusUnder(block, ground),
        level,
        heights,
      });
      return { layer: HEIGHTS, ...carried, keys, end: endOf(keys, lasts), drawn: [drawn] };
    }),
  );
}

/** The pieces of recipes that settle the heights of a ground on its tiles. */
export function heightsRestOn(block: Block, ground: Ground): string[] {
  const ball = ballUnder(block, ground.of);
  return [
    ...fieldsIn<Ground>(calledPart(ground), 'across', 'heights', 'life'),
    ...fieldsIn<Thing>(calledThing(ground.of), 'place', 'life'),
    ...fieldsIn<Release>(calledRelease(), 'present'),
    ...(ball ? fieldsIn<Body>(calledPart(ball), 'phases') : []),
  ];
}

/** Draws the heights of a ground on the tiles of a level, and gives the files of their pages with them. */
export async function drawHeights({
  middle,
  reach,
  radius,
  level,
  heights,
  ...head
}: HeightsToDraw): Promise<{ drawn: DrawnKey; files: readonly PageFile[] }> {
  const compass = compassAt(middle);
  const step = stepUp(radius, level);
  const [tiles, files]: [DrawnTile[], PageFile[]] = [[], []];
  for (const tile of tilesUnder(compass, radius, reach + FURTHER * heights.apart, level)) {
    const { lowest, numbers } = numbersOn(tile, compass, radius, heights, step);
    const header: HeightsHeader = { contract: VERSION, holds: 'heights', ...head, tile, step, lowest };
    const page = await contentPage(header, [], [asGuesses(numbers)]);
    tiles.push({ tile, page: page.name, bytes: page.file.length });
    files.push(page);
  }
  return { drawn: { tiles, whole: [] }, files };
}

/** The heights of a tile, each as so many steps over the lowest of them. */
function numbersOn(tile: Tile, compass: Compass, radius: number, heights: Heights, step: number) {
  const { middle, right, up } = FACES[tile.face] as Face;
  const tangents = (at: number) => {
    return Array.from({ length: ACROSS_HEIGHTS }, (_, place) => {
      return tangentAlong((at + (place - ROUND_IT) / SQUARES) / 2 ** tile.level);
    });
  };
  const [columns, rows] = [tangents(tile.x), tangents(tile.y).reverse()];
  const steps = new Int32Array(NUMBERS_IN_HEIGHTS);
  let [lowest, highest] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const [row, v] of rows.entries()) {
    for (const [column, u] of columns.entries()) {
      // The place on the side of the cube. Two faces give the same one for a point of the edge between them.
      const x = middle[0] + u * right[0] + v * up[0];
      const y = middle[1] + u * right[1] + v * up[1];
      const z = middle[2] + u * right[2] + v * up[2];
      const isOver = x * compass.up[0] + y * compass.up[1] + z * compass.up[2] > 0;
      const height = isOver ? heightOn(heights, offsetOf(compass, [x, y, z], radius)) : 0;
      const count = Math.round(height / step);
      steps[row * ACROSS_HEIGHTS + column] = count;
      lowest = Math.min(lowest, count);
      highest = Math.max(highest, count);
    }
  }
  if (highest - lowest > MOST_STEPS) throw new CannotCook(tooSteep((highest - lowest) * step, tile, step));
  return { lowest: lowest + 0, numbers: Uint16Array.from(steps, (count) => count - lowest) };
}

/** Beyond the last row lies the ball, so there is nothing to work out. */
function heightOn(heights: Heights, at: Offset): number {
  const reach = ((heights.rows.length - 1) / 2) * heights.apart;
  return Math.abs(at[0]) >= reach || Math.abs(at[1]) >= reach ? 0 : heightAt(heights, at);
}

function tooSteep(rises: number, { level }: Tile, step: number): string {
  const most = Math.floor(MOST_STEPS * step);
  return `Within one tile of level ${level} a ground rises by ${Math.round(rises)} m, and a page of its heights can tell no more than ${most} m. Give its heights further apart, or correct those that stand out.`;
}

/** The tiles of a level that a circle on the flat sheet touches. */
function* tilesUnder(compass: Compass, radius: number, reach: number, level: number): Generator<Tile> {
  for (const face of GLOBE) yield* within(face);
  function* within(tile: Tile): Generator<Tile> {
    if (!isUnder(tile, compass, radius, reach)) return;
    if (tile.level === level) {
      yield tile;
      return;
    }
    const { face, x, y } = tile;
    for (const [right, up] of CORNERS) {
      yield* within({ face, level: tile.level + 1, x: 2 * x + right, y: 2 * y + up });
    }
  }
}

/** The corners of a tile, one after another on the way round it. */
const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
] as const;

/** So far from the middle of the sheet a direction still has a place on it that is worth working out. */
const IN_FRONT = 0.1;

/**
 * Whether a circle on the flat sheet touches a tile. The edges of a tile are straight on the sheet. A tile so large that
 * one of its corners lies past the edge of the sheet counts as touched, unless the circle lies on the far side of an edge.
 */
function isUnder(tile: Tile, compass: Compass, radius: number, reach: number): boolean {
  const { middle, right, up } = FACES[tile.face] as Face;
  const [depth, aside, above] = [dot(compass.up, middle), dot(compass.up, right), dot(compass.up, up)];
  /** How far the middle of the sheet lies inside of an edge, as a sine. Each edge is a piece of a great circle. */
  const inside = (at: number, along: number) => {
    const edge = tangentAlong(at / 2 ** tile.level);
    return (along - edge * depth) / Math.sqrt(1 + edge * edge);
  };
  const { x, y } = tile;
  const ways = [inside(x, aside), -inside(x + 1, aside), inside(y, above), -inside(y + 1, above)];
  if (ways.every((way) => way >= 0)) return true;
  const sine = reach / Math.sqrt(radius * radius + reach * reach);
  if (ways.some((way) => way < -sine)) return false;
  const corners = CORNERS.map(([across, up]) => directionIn(tile, across, up));
  if (corners.some((corner) => dot(corner, compass.up) < IN_FRONT)) return true;
  const places = corners.map((corner) => offsetOf(compass, corner, radius));
  return places.some((place, at) => comesWithin(reach, place, places[(at + 1) % places.length] as Offset));
}

/** Whether a straight line from one place on the sheet to another comes within reach of the middle. */
function comesWithin(reach: number, [east, north]: Offset, to: Offset): boolean {
  const [e, n] = [to[0] - east, to[1] - north];
  const share = Math.min(1, Math.max(0, -(east * e + north * n) / (e * e + n * n)));
  const [x, y] = [east + share * e, north + share * n];
  return x * x + y * y <= reach * reach;
}
