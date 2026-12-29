import { NO_MODEL, STAY_BYTES, type Stays } from '../../../contract/lives.ts';
import type { Offset } from '../../../contract/plane.ts';
import { coverAt, MOST_DOUBLED, type PieceOfCover, shapeAt, stepOf } from './packed.ts';
import { trianglesIn } from './triangles.ts';

/*
 * What the chip gets for the cover on a page: a row for each triangle of a patch, and for each stretch of a way. All that
 * belongs to one layer of the ground stands together, first its triangles and then its stretches. A row takes 16 bytes in
 * four numbers of 32 bits, the lowest byte first, and `engine/stages/ground/cover.wgsl` reads it on the chip:
 *
 *   two numbers    the first two corners, or both ends of the stretch: how far east and how far north of the place of the
 *                  stay, each in 16 bits and in steps
 *   one number     the third corner. Or, of a way: in 12 bits how wide it is, in steps twice as long as those of its ends.
 *                  Then in 20 how far its first end lies along the whole way, in steps of 1/16 m
 *   one number     from the lowest bit: in 9 the row of the stay in the table of the page, in 1 whether it is a stretch, in
 *                  3 how often the step of 1/32 m is doubled. Then, of a triangle, 1 bit for each of its three sides that
 *                  lies on the outline. Or, of a way, in 19 how long the whole of it is, in steps of 1/16 m
 */

export const BYTES_A_ROW = 16;

/** So many bits, from the lowest one on, and their steps. */
const [ROW_BITS, STRETCH_BIT, DOUBLED_AT, REST_AT] = [9, 9, 10, 13] as const;
const LENGTH_STEP = 1 / 16;
const [MOST_WIDE, MOST_ALONG, MOST_LONG] = [2 ** 12 - 1, 2 ** 20 - 1, 2 ** 19 - 1] as const;
const FURTHEST = 32_767;

/** Where the two bytes of a stay stand that say what its cover looks like, and which layer it belongs to. */
const [LOOK_AT, LAYER_AT] = [27, 28] as const;

/** All that a page holds of one layer of a ground. */
export interface LayerOnPage {
  /** Which layer it is, counted from the lowest. */
  readonly order: number;
  /** Its look, by its place in GROUNDS. */
  readonly look: number;
  /** The first of its rows, how many triangles follow from there, and how many stretches after those. */
  readonly first: number;
  readonly triangles: number;
  readonly stretches: number;
}

export interface CoverForChip {
  readonly rows: Uint8Array<ArrayBuffer>;
  /** From the lowest to the highest. */
  readonly layers: readonly LayerOnPage[];
}

/** So many rows a piece of cover takes at most. */
export function rowsOfCover({ line, width }: PieceOfCover): number {
  return Math.max(0, line.length - (width === undefined ? 2 : 1));
}

interface Piece extends PieceOfCover {
  readonly row: number;
  readonly look: number;
  readonly order: number;
}

/** Makes all that the chip needs to draw the cover on a page. */
export function coverForChip({ table, shapes }: Pick<Stays, 'table' | 'shapes'>): CoverForChip {
  const byLayer = new Map<number, Piece[]>();
  for (const piece of coverIn(table, shapes)) {
    const key = piece.order * 256 + piece.look;
    const others = byLayer.get(key);
    if (others) others.push(piece);
    else byLayer.set(key, [piece]);
  }
  const pieces = [...byLayer.values()].flat();
  const rows = new Uint8Array(pieces.reduce((sum, piece) => sum + rowsOfCover(piece), 0) * BYTES_A_ROW);
  const into = new RowsOfCover(rows);
  const layers = [...byLayer]
    .sort(([one], [other]) => one - other)
    .map(([, [first, ...others]]): LayerOnPage => {
      const all = [first as Piece, ...others];
      const { order, look } = all[0] as Piece;
      const start = into.count;
      for (const piece of all) if (piece.width === undefined) into.addPatch(piece);
      const triangles = into.count - start;
      for (const piece of all) if (piece.width !== undefined) into.addWay(piece, piece.width);
      return { order, look, first: start, triangles, stretches: into.count - start - triangles };
    });
  return { rows: rows.slice(0, into.count * BYTES_A_ROW), layers };
}

/** The pieces of cover on a page. Their shapes stand among those of the buildings, in the order of the table. */
function* coverIn(table: Uint8Array, shapes: Uint8Array): Generator<Piece> {
  let at = 0;
  for (let row = 0; row * STAY_BYTES < table.length; row += 1) {
    const from = row * STAY_BYTES;
    if (table[from + 7] !== NO_MODEL) continue;
    const { isCover, next } = shapeAt(shapes, at);
    if (isCover) {
      const [look, order] = [table[from + LOOK_AT] as number, table[from + LAYER_AT] as number];
      yield { ...coverAt(shapes, at), row, look, order };
    }
    at = next;
  }
}

/** Writes rows, one after the other. */
class RowsOfCover {
  count = 0;
  readonly #into: DataView;

  constructor(rows: Uint8Array<ArrayBuffer>) {
    this.#into = new DataView(rows.buffer);
  }

  addPatch({ line, row }: Piece): void {
    const doubled = doubledFor(line);
    const corners = inSteps(line, doubled);
    for (const { corners: three, onLine } of trianglesIn(corners)) {
      const sides = onLine.reduce((sum, isOn, side) => sum + (isOn ? 2 ** side : 0), 0);
      const [a, b, c] = three.map((at) => corners[at]) as [Offset, Offset, Offset];
      this.#add(a, b, pair(c), row + doubled * 2 ** DOUBLED_AT + sides * 2 ** REST_AT);
    }
  }

  addWay({ line, row }: Piece, width: number): void {
    const doubled = doubledFor(line, width);
    const corners = inSteps(line, doubled);
    const step = stepOf(doubled);
    const lengths = corners.slice(1).map((corner, at) => lengthOf(corners[at] as Offset, corner) * step);
    const long = lengths.reduce((sum, length) => sum + length, 0);
    const about =
      row +
      2 ** STRETCH_BIT +
      doubled * 2 ** DOUBLED_AT +
      Math.min(MOST_LONG, Math.round(long / LENGTH_STEP)) * 2 ** REST_AT;
    const wide = Math.max(1, Math.min(MOST_WIDE, Math.round(width / (2 * step))));
    let along = 0;
    for (const [at, length] of lengths.entries()) {
      const far = Math.min(MOST_ALONG, Math.round(along / LENGTH_STEP));
      along += length;
      if (length > 0)
        this.#add(corners[at] as Offset, corners[at + 1] as Offset, wide + far * 2 ** 12, about);
    }
  }

  #add(one: Offset, other: Offset, third: number, about: number): void {
    const at = this.count * BYTES_A_ROW;
    for (const [place, number] of [pair(one), pair(other), third, about].entries()) {
      this.#into.setUint32(at + 4 * place, number, true);
    }
    this.count += 1;
  }
}

/** Two numbers from -32,768 to 32,767 in one of 32 bits. The first has the lower half. */
function pair([x, y]: Offset): number {
  const half = (number: number) => (number < 0 ? number + 65_536 : number);
  return half(x) + half(y) * 65_536;
}

/** How often the shortest step has to be doubled for all corners to be told in 16 bits, and the width of a way in 12. */
function doubledFor(line: readonly Offset[], width = 0): number {
  const far = line.reduce((most, [x, y]) => Math.max(most, Math.abs(x), Math.abs(y)), 0);
  const steps = Math.max(far / FURTHEST, width / (2 * MOST_WIDE));
  let doubled = 0;
  while (doubled < MOST_DOUBLED && steps > stepOf(doubled)) doubled += 1;
  return doubled;
}

function inSteps(line: readonly Offset[], doubled: number): readonly Offset[] {
  const step = stepOf(doubled);
  const steps = (length: number) => Math.max(-FURTHEST, Math.min(FURTHEST, Math.round(length / step))) + 0;
  return line.map(([x, y]) => [steps(x), steps(y)]);
}

function lengthOf([aX, aY]: Offset, [bX, bY]: Offset): number {
  return Math.sqrt((bX - aX) * (bX - aX) + (bY - aY) * (bY - aY));
}

/** How many of the lowest bits of the last number say the row of the stay. */
export const BITS_OF_ROW = ROW_BITS;
