import { dot } from '../../contract/directions.ts';
import { GUTTER } from '../../contract/grids.ts';
import { degreesOf } from '../../contract/plane.ts';
import type { Outline } from '../../contract/shapes.ts';
import { type Direction, FACES, type Face, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { OnTheWay } from '../globe/growth.ts';
import { ringOf } from '../globe/ring.ts';
import { FURTHEST } from '../globe/square.ts';
import { type DrawnKey, type KeyToDraw, quartersOf } from './drawing.ts';

/*
 * How the drawing of a key is cut up into steps.
 *
 * What covers a city has more than a million edges. Not every step can carry them all, and a change in one street should
 * not have the whole city drawn anew. So the tiles of a level are drawn piece by piece, and each step is given only what
 * comes near to its piece. Each tile comes out as it would if one step drew them all, because whatever is left out is
 * too far from it to change any number.
 */

/** About how many corners a step is given at most. */
const MOST_CORNERS = 20_000;

/** Draws a key of a layer whose shapes run into one another, in as many steps as it takes. */
export async function drawnInSteps(
  key: KeyToDraw,
  draw: (piece: KeyToDraw) => Promise<DrawnKey>,
  most = MOST_CORNERS,
): Promise<DrawnKey> {
  const { shows, level } = key;
  const steps: Promise<DrawnKey>[] = [];
  for (const [face, laid] of laidOut(shows).entries()) {
    const whole = { face, level: 0, x: 0, y: 0 };
    for (const { under, outlines, borders } of cutUp(whole, laid, level, most)) {
      const near = {
        gone: 0,
        from: outlines.map((at) => shows.from[at] as Outline),
        borders: borders.map((at) => shows.borders?.[at] as Outline),
      };
      steps.push(draw({ ...key, shows: near, under }));
    }
  }
  const drawn = await Promise.all(steps);
  return { tiles: drawn.flatMap(({ tiles }) => tiles), whole: drawn.flatMap(({ whole }) => whole) };
}

/** The outlines and the borders of a key as they lie on one face: a box round each of them. */
interface Laid {
  readonly outlines: Boxes;
  readonly borders: Boxes;
}

/** Left, bottom, right and top of one thing after another, as shares of the width of a face, and how many corners it has. */
interface Boxes {
  readonly sides: Float64Array;
  readonly corners: Int32Array;
}

/** A key is asked for once for each level, and lies on the faces the same way every time. */
const LAID = new WeakMap<OnTheWay, readonly Laid[]>();

function laidOut(shows: OnTheWay): readonly Laid[] {
  const known = LAID.get(shows);
  if (known) return known;
  const [outlines, borders] = [boxesOn(shows.from), boxesOn(shows.borders ?? [])];
  const laid = [...FACES.keys()].map((face) => ({
    outlines: outlines[face] as Boxes,
    borders: borders[face] as Boxes,
  }));
  LAID.set(shows, laid);
  return laid;
}

/** The boxes of some lines, on each of the faces. */
function boxesOn(lines: readonly Outline[]): Boxes[] {
  const corners = Int32Array.from(lines, ({ length }) => length);
  const all = FACES.map(() => ({ sides: new Float64Array(4 * lines.length), corners }));
  for (const [at, line] of lines.entries()) {
    const ring = ringOf(line);
    for (const [face, { sides }] of all.entries()) sides.set(boxOn(FACES[face] as Face, ring), 4 * at);
  }
  return all;
}

/** A line this near to the plane through the middle of the globe that lies along a face may reach anywhere on that. */
const LEVEL = 0.2;

/** More than any number here is rounded by, as a share of the width of a face. */
const HAIR = 1e-12;

function boxOn({ middle, right, up }: Face, ring: readonly Direction[]): [number, number, number, number] {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  let [nearest, furthest] = [Infinity, -Infinity];
  for (const corner of ring) {
    const depth = dot(corner, middle);
    [nearest, furthest] = [Math.min(nearest, depth), Math.max(furthest, depth)];
    if (depth <= LEVEL) continue;
    const [x, y] = [
      degreesOf(dot(corner, right), depth) / 90 + 0.5,
      degreesOf(dot(corner, up), depth) / 90 + 0.5,
    ];
    [west, east] = [Math.min(west, x), Math.max(east, x)];
    [south, north] = [Math.min(south, y), Math.max(north, y)];
  }
  if (furthest <= LEVEL) return [Infinity, Infinity, -Infinity, -Infinity];
  if (nearest <= LEVEL) return [-Infinity, -Infinity, Infinity, Infinity];
  // The shortest way between two places is bent on a face, the more so the longer it is.
  const bend = 2 * ((east - west) * (east - west) + (north - south) * (north - south)) + HAIR;
  return [west - bend, south - bend, east + bend, north + bend];
}

/** A piece of a level: its tiles under one tile, with the places in the lists of all that comes near to it. */
interface Piece {
  readonly under: Tile;
  readonly outlines: readonly number[];
  readonly borders: readonly number[];
}

/** Cuts a tile up until each piece has few enough corners near it. A piece with nothing near it shows nothing. */
function* cutUp(tile: Tile, laid: Laid, level: number, most: number): Generator<Piece> {
  const outlines = nearTo(tile, level, laid.outlines, thatHold(laid.outlines, level));
  const borders = nearTo(tile, level, laid.borders, thatShow(laid.borders, level));
  if (outlines.length + borders.length > 0)
    yield* quartered({ under: tile, outlines, borders }, laid, level, most);
}

function* quartered(piece: Piece, laid: Laid, level: number, most: number): Generator<Piece> {
  const { under, outlines, borders } = piece;
  const corners = outlines.reduce((sum, at) => sum + (laid.outlines.corners[at] as number), borders.length);
  const quarters = under.level === level ? [] : quartersOf(under);
  const inEach = quarters.map((quarter) => ({
    under: quarter,
    outlines: nearTo(quarter, level, laid.outlines, outlines),
    borders: nearTo(quarter, level, laid.borders, borders),
  }));
  const busy = inEach.filter(({ outlines, borders }) => outlines.length + borders.length > 0);
  // A piece with something in one of its quarters alone is no more than that quarter.
  if (busy.length === 0 || (corners <= most && busy.length > 1)) yield { under, outlines, borders };
  else for (const quarter of busy) yield* quartered(quarter, laid, level, most);
}

/**
 * The outlines that can go round the middle of any pixel of a level, or of any tile. The others change no number: from
 * far away most houses and streets lie between two pixels.
 */
function thatHold({ sides, corners }: Boxes, level: number): number[] {
  const pixel = 1 / TILE_PIXELS / 2 ** level;
  const holds = (at: number, apart: number, first: number) => {
    const isBetween = (from: number, to: number) => {
      return Math.ceil((from - first) / apart) <= Math.floor((to - first) / apart);
    };
    const [left, bottom, right, top] = [0, 1, 2, 3].map((side) => sides[4 * at + side] as number) as Four;
    return isBetween(left, right) && isBetween(bottom, top);
  };
  return [...corners.keys()].filter((at) => {
    return holds(at, pixel, pixel / 2) || holds(at, (TILE_PIXELS / 2) * pixel, 0);
  });
}

type Four = [number, number, number, number];

/** Of all the borders in a square this many times narrower than a pixel, one stands for the others. */
const PARTS_OF_A_PIXEL = 8;

/**
 * The borders that count on a level. A border shorter than a small part of a pixel cannot be told from another one that
 * lies beside it, so one of them is enough. No line is further away than a third of a pixel from one that is kept.
 */
function thatShow({ sides, corners }: Boxes, level: number): number[] {
  const part = 1 / PARTS_OF_A_PIXEL / TILE_PIXELS / 2 ** level;
  const across = Math.ceil(1 / part) + 1;
  const taken = new Set<number>();
  return [...corners.keys()].filter((at) => {
    const [left, bottom, right, top] = [0, 1, 2, 3].map((side) => sides[4 * at + side] as number) as Four;
    // What is not on this face, or reaches over all of it, is no small thing.
    if (!(right - left <= part && top - bottom <= part)) return true;
    const place = Math.floor((left + right) / 2 / part) * across + Math.floor((bottom + top) / 2 / part);
    if (taken.has(place)) return false;
    taken.add(place);
    return true;
  });
}

/** How far from a tile a line can still count, in pixels. On a face they are narrower beside its middle than there. */
const REACH = 1.5 * (FURTHEST + GUTTER + 1);

function nearTo(
  { level: over, x, y }: Tile,
  level: number,
  { sides }: Boxes,
  among: readonly number[],
): number[] {
  const [size, reach] = [1 / 2 ** over, REACH / TILE_PIXELS / 2 ** level];
  const [left, right] = [x * size - reach, (x + 1) * size + reach];
  const [bottom, top] = [y * size - reach, (y + 1) * size + reach];
  return among.filter((at) => {
    return (
      (sides[4 * at] as number) <= right &&
      (sides[4 * at + 1] as number) <= top &&
      (sides[4 * at + 2] as number) >= left &&
      (sides[4 * at + 3] as number) >= bottom
    );
  });
}
