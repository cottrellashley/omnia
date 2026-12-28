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
  const bend = 2 * ((east - west) * (east - west) + (north - south) * (north - south));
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
  const all = {
    under: tile,
    outlines: Array.from(laid.outlines.corners.keys()),
    borders: Array.from(laid.borders.corners.keys()),
  };
  yield* quartered(all, laid, level, most);
}

function* quartered(piece: Piece, laid: Laid, level: number, most: number): Generator<Piece> {
  const { under } = piece;
  const outlines = nearTo(under, level, laid.outlines, piece.outlines);
  const borders = nearTo(under, level, laid.borders, piece.borders);
  if (outlines.length === 0 && borders.length === 0) return;
  const corners = outlines.reduce((sum, at) => sum + (laid.outlines.corners[at] as number), borders.length);
  if (corners <= most || under.level === level) yield { under, outlines, borders };
  else {
    for (const quarter of quartersOf(under)) {
      yield* quartered({ under: quarter, outlines, borders }, laid, level, most);
    }
  }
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
