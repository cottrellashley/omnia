import type { Ground, GroundShape, Heights } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import type { Life } from '../../contract/time/life.ts';
import { numberOfGround } from '../../kit/looks/grounds.ts';
import { areaOf } from '../../kit/templates/building/polygon.ts';
import {
  bytesOfCover,
  MOST_DOUBLED,
  ownOfCover,
  type PieceOfCover,
  partsOfCover,
  rounded,
  stepOf,
} from '../../kit/templates/cover/packed.ts';
import { joined, type Stands, type Standing as Stay } from '../lives/standing.ts';
import { calledPart, fieldsIn } from '../pieces.ts';
import { STRAY } from './cover.ts';
import { withoutDecks, yearsBesideDecks } from './decks.ts';
import { heightsRestOn } from './heights.ts';
import { breadthOf, cornersOf, lengthOf } from './lines.ts';
import { groundsOn, type Lying, placeOn, surenessOf } from './lying.ts';

/*
 * What covers a piece of ground close by, as something that lies there for some years.
 *
 * From far off the cover of a ground is a picture on tiles (`cover.ts`). Close by there would be too many of those. So there
 * the engine draws the cover itself, out of the lines that the recipe gives: a park by the line round it, and a street by
 * its middle and its width. Such a line takes some twenty bytes, and its edges are sharp in every view.
 *
 * So each shape of a layer lies on the pages of what stands on the ground, as the buildings do.
 */

/** A way that is longer than so many metres is cut. So a picture does not ask for much of what lies far beside it. */
const LONGEST = 400;

/**
 * What stands begins to come out at a size of a few pixels. A square on the ground does so when it is smaller by this, and
 * a way when it is smaller by twice as much, because a thin line is seen long before a dot of its width is.
 */
const FLAT = 1.8;

/**
 * A bridge that has a deck of its own is no longer drawn flat on the ground. The outline that a map has of it may lie so many
 * metres beside its deck.
 */
const BESIDE_A_DECK = 5;

/** A corner lies no further out of its place than this share of the size of its piece. */
const CLOSE = 1 / 128;

/**
 * A bend is told by so many corners that no part of it strays by more than this share of the size of its piece, or by more
 * than the smallest thing that its ground shows. A wood of 280 m is off by 1 m at most. A wide picture has thousands of such
 * pieces, and each corner is a face.
 */
const CLOSE_IN_A_BEND = 1 / 512;

/** The layers of a ground that every view shows, as pieces that lie there, by the plates that carry them. */
export const patchesOn: Stands = (block, of) => {
  const grounds = groundsOn(block, of);
  return [...Map.groupBy(grounds, ({ plate }) => plate)].map(([plate, all]) => ({
    value: {
      of,
      radius: (all[0] as Lying).radius,
      plate,
      standing: all.flatMap(piecesOf),
      join: joined,
    },
    from: all.flatMap(({ ground }) => [
      ...heightsRestOn(block, ground),
      ...fieldsIn<Ground>(calledPart(ground), 'detail', 'layers', 'bridges', 'evidence'),
    ]),
  }));
};

/** The pieces of each ground. A city has a hundred thousand, and the cook and its proof ask again and again. */
const PIECES = new WeakMap<Lying, readonly Stay[]>();

function piecesOf(lying: Lying): readonly Stay[] {
  const known = PIECES.get(lying);
  if (known) return known;
  const { ground } = lying;
  const usually = surenessOf(ground.evidence, 'layers');
  const pieces = ground.layers.flatMap(({ look, shown, shapes }, order) => {
    if (shown !== 'always') return [];
    const own = ownOfCover(numberOfGround(look), order);
    return shapes.flatMap((shape) => {
      const { life = lying.life, sure = usually } = shape;
      return piecesIn(lying, shape, look, life).flatMap(({ life: years, ...piece }) => {
        const laid = laidOn(lying, piece);
        return laid ? [{ ...laid, life: years, ...(years !== life && { whole: life }), sure, own }] : [];
      });
    });
  });
  PIECES.set(lying, pieces);
  return pieces;
}

/** A piece on the flat sheet of its ground, and how large it counts. */
interface OnSheet extends PieceOfCover {
  readonly size: number;
}

/** What one shape of a layer comes to: a patch as one piece, and a way in stretches that are not too long. */
function piecesIn(
  lying: Lying,
  shape: GroundShape,
  look: string,
  life: Life,
): (OnSheet & { readonly life: Life })[] {
  const { detail } = lying.ground;
  if ('along' in shape) {
    const { width } = shape;
    const size = 2 * FLAT * width;
    const whole = cornersOf(shape.along, {
      bends: shape.bends,
      isClosed: false,
      most: mayStray(size, detail),
    });
    return withoutDecks(lying, whole, life).flatMap(({ line, life }) => {
      return stretchesOf(line, LONGEST).map((line) => ({ line, width, size, life }));
    });
  }
  const line = lineRound(shape, detail);
  const size = FLAT * breadthOf(line);
  if (size <= 0) return [];
  const piece = { line: areaOf(line) < 0 ? line.toReversed() : line, size };
  const years = look === 'bridge' ? yearsBesideDecks(lying, line, life, BESIDE_A_DECK) : [life];
  return years.map((life) => ({ ...piece, life }));
}

/** The corners of the line round a patch, on a ground that shows nothing smaller than `detail`. */
export function lineRound({ outline, bends }: Extract<GroundShape, { outline: unknown }>, detail: number) {
  return cornersOf(outline, { bends, isClosed: true, most: mayStray(FLAT * breadthOf(outline), detail) });
}

/** How far a bend of a piece may stray, in metres, by how large the piece counts. */
export function mayStray(size: number, detail: number): number {
  return Math.max(detail * STRAY, Math.min(detail, size * CLOSE_IN_A_BEND));
}

/** Lays a piece on its ground, with its corners told from its place. One that is too small to have a form is left out. */
function laidOn(
  lying: Lying,
  { line, width, size }: OnSheet,
): Pick<Stay, 'way' | 'facing' | 'height' | 'size' | 'reach' | 'shape'> | undefined {
  const { relief, ground } = lying;
  const box = boxOf(line);
  const middle: Offset = [(box.west + box.east) / 2, (box.south + box.north) / 2];
  const far = lengthOf([
    [box.west, box.south],
    [box.east, box.north],
  ]);
  const flat = (far + (width ?? 0)) / 2;
  const height = lying.heightAt(middle);
  const rise = relief ? mostRise(relief, box, height) : 0;
  const reach = Math.sqrt(flat * flat + rise * rise) + ground.detail;
  const { way, facing, seen } = placeOn(lying, middle, size, reach);
  const told = line.map(seen);
  const doubled = doubledFor(Math.min(2 * ground.detail * STRAY, 2 * size * CLOSE));
  const piece = rounded({ line: told, ...(width !== undefined && { width }) }, doubled);
  if (piece.line.length < (width === undefined ? 3 : 2)) return undefined;
  const shape = { bytes: bytesOfCover(piece, doubled), faces: partsOfCover(piece) };
  return { way, facing, height, size, reach, shape };
}

/** The longest step that is no longer than so many metres, as how often the shortest is doubled. */
function doubledFor(most: number): number {
  let doubled = 0;
  while (doubled < MOST_DOUBLED && stepOf(doubled + 1) <= most) doubled += 1;
  return doubled;
}

/** Cuts a line into stretches of one length, which is no more than so much. Each begins where the one before it ends. */
export function stretchesOf(line: readonly Offset[], longest: number): Offset[][] {
  const whole = lengthOf(line);
  const count = Math.max(1, Math.ceil(whole / longest));
  const stretches: Offset[][] = [];
  let [own, left] = [line.slice(0, 1), whole / count];
  for (const [at, to] of line.slice(1).entries()) {
    let from = line[at] as Offset;
    let way = lengthOf([from, to]);
    while (stretches.length < count - 1 && way >= left) {
      const share = left / way;
      const cut: Offset = [from[0] + share * (to[0] - from[0]), from[1] + share * (to[1] - from[1])];
      stretches.push([...own, cut]);
      [own, from, way, left] = [[cut], cut, way - left, whole / count];
    }
    own.push(to);
    left -= way;
  }
  return [...stretches, own];
}

interface Box {
  readonly west: number;
  readonly east: number;
  readonly south: number;
  readonly north: number;
}

function boxOf(line: readonly Offset[]): Box {
  let [west, east, south, north] = [
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  for (const [e, n] of line) {
    [west, east] = [Math.min(west, e), Math.max(east, e)];
    [south, north] = [Math.min(south, n), Math.max(north, n)];
  }
  return { west, east, south, north };
}

/**
 * How far the ground anywhere in a box lies over or under a height, at most. Between its heights it follows a curve, and
 * that goes past the 16 heights round a place by no more than 9/32 of what lies between the highest and the lowest.
 */
function mostRise({ apart, rows }: Heights, { west, east, south, north }: Box, height: number): number {
  const last = rows.length - 1;
  const inside = (at: number) => Math.min(last, Math.max(0, at));
  const [left, right] = [
    inside(Math.floor(last / 2 + west / apart) - 1),
    inside(Math.floor(last / 2 + east / apart) + 2),
  ];
  const [top, bottom] = [
    inside(Math.floor(last / 2 - north / apart) - 1),
    inside(Math.floor(last / 2 - south / apart) + 2),
  ];
  let [least, most] = [height, height];
  for (let row = top; row <= bottom; row += 1) {
    const held = rows[row] as readonly number[];
    for (let column = left; column <= right; column += 1) {
      least = Math.min(least, held[column] as number);
      most = Math.max(most, held[column] as number);
    }
  }
  return Math.max(most - height, height - least) + (9 / 32) * (most - least);
}
