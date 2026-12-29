import type { Offset } from '../../../contract/plane.ts';
import { pushSigned, pushWhole, Wholes, wholeAt } from '../whole.ts';

/*
 * A piece of the cover of a ground as bytes, for a page: a park, a stretch of a street or a pool. It stands among the
 * shapes of the buildings of that page, and begins as they do, with how many bytes follow. The top bit of the next byte
 * tells the two apart: a building never has it. Where the bit after it is set too, it is some of a crowd
 * (`../crowd/packed.ts`). A stretch of a bridge has neither, and is told from a building by its lowest three bits
 * (`../bridge/packed.ts`).
 *
 *   how many bytes follow
 *   1 byte    128, and 1 for a way, or 2 for a patch with cuts, and in three bits from the third on how long a step is:
 *             1/32 m, or that doubled up to seven times
 *             how wide it is, in steps of 1/32 m, if it is a way
 *             how many corners, and the corners in steps, each told from the one before it
 *             of a patch with cuts one bit for each corner, the lowest of a byte first: 1 where the side to the next is one
 *
 * Whole numbers are written as `../whole.ts` has them.
 *
 * What it looks like stands in the five bytes that the table of a page leaves to whoever draws it: its look, by its place
 * in the list of the looks of a ground, and then in two bytes, the lower one first, which layer of its ground it belongs to,
 * counted from the lowest. The next says in which part of the way it comes out: in its lower four bits after how many of the
 * steps of that way it begins, and in the others how many are left once it is out. The last is 0.
 */

/** A piece of cover. All of it is told in metres from its place: to the right of the way that it faces, and ahead. */
export interface PieceOfCover {
  /**
   * The corners of the line round it, or of the line through the middle of a way. The line round it goes leftward, and its
   * last corner is joined to the first.
   */
  readonly line: readonly Offset[];
  /** How wide a way is, in metres. Its ends are round. A piece without it lies inside its line. */
  readonly width?: number;
  /**
   * For each corner of the line round it, whether the side from there to the next one is a cut. Behind that the same cover
   * goes on, so no edge is drawn there. Without it no side is one.
   */
  readonly cuts?: readonly boolean[];
}

/** The way on which a piece of cover comes out has so many steps, so that it can be shared evenly by 2, 3 or 4. */
export const STEPS_OF_WAY = 12;

/** A part of that way, from one step to another. */
export interface PartOfWay {
  readonly from: number;
  readonly to: number;
}

/**
 * The part of the way in which the nth of so many covers comes out that lie over one another, counted from the lowest. The
 * highest is first, and each waits for the one over it. If all came out together, the lower ones would shine through the
 * higher ones until they are there: open water would turn the ice over it grey. `after` says which step the first begins at.
 */
export function partOfWay(nth: number, many: number, after = 0): PartOfWay {
  const step = (over: number) => after + Math.round(((STEPS_OF_WAY - after) * over) / many);
  return { from: step(many - 1 - nth), to: step(many - nth) };
}

/**
 * What people made of the ground lies over all that grew there. So it is the first to come out, in this part of the way. Its
 * pieces lie beside each other, and come together.
 */
export const MADE_BY_PEOPLE: PartOfWay = { from: 0, to: 4 };

/** What lies along a shore lies over all that grew there too, and comes in the same part of the way. */
export const ALONG_SHORES: PartOfWay = MADE_BY_PEOPLE;

/**
 * What the table of a page says of a piece of cover: its look, by its place in GROUNDS, its layer, and in which part of the
 * way it comes out, if not over all of it.
 */
export function ownOfCover(
  look: number,
  layer: number,
  { from, to }: PartOfWay = { from: 0, to: STEPS_OF_WAY },
): Uint8Array<ArrayBuffer> {
  return Uint8Array.of(look, layer % 256, Math.floor(layer / 256), from + 16 * (STEPS_OF_WAY - to), 0);
}

/**
 * The same of a field: its look, its layer, which way its rows run, in parts of 256 of half a round, and a number of its own
 * from 1 to 255. By that number the shader knows that it is one, and comes out with all that people made.
 */
export function ownOfField(
  look: number,
  layer: number,
  { rows, number }: { readonly rows: number; readonly number: number },
): Uint8Array<ArrayBuffer> {
  return Uint8Array.of(look, layer % 256, Math.floor(layer / 256), rows, number);
}

/** Which layer of its ground a piece of cover belongs to, out of its five bytes. They may begin further on. */
export function layerIn(own: Uint8Array, at = 0): number {
  return (own[at + 1] as number) + 256 * (own[at + 2] as number);
}

const COVER = 128;
/** The head byte of some of a crowd is this or more. */
export const CROWD = 192;
/** The lowest three bits in the head byte of a stretch of a bridge. A building has the shape of its roof there. */
export const BRIDGE = 7;
const WAY = 1;
const CUTS = 2;
/** In the head byte, the length of a step stands from this bit on. */
const STEPS_AT = 4;
const SHORTEST = 1 / 32;

/** The longest step that a line may be told in, as how often the shortest is doubled. */
export const MOST_DOUBLED = 7;

export function stepOf(doubled: number): number {
  return SHORTEST * 2 ** doubled;
}

/** A piece of cover with its corners and its width as a page can hold them. No two corners after one another are the same. */
export function rounded({ line, width, cuts }: PieceOfCover, doubled: number): PieceOfCover {
  const step = stepOf(doubled);
  const corners = line.map(([right, ahead]): Offset => [toStep(right, step), toStep(ahead, step)]);
  const isAnother = (one: Offset | undefined, [right, ahead]: Offset) => {
    return !one || one[0] !== right || one[1] !== ahead;
  };
  // Of some corners on one place the last one stays, because the way to the next begins at that.
  const isLast = (_: unknown, at: number) => isAnother(corners[at + 1], corners[at] as Offset);
  const apart = corners.filter(isLast);
  if (width !== undefined) return { line: apart, width: Math.max(SHORTEST, toStep(width, SHORTEST)) };
  const kept = cuts?.filter(isLast);
  while (apart.length > 1 && !isAnother(apart[0], apart.at(-1) as Offset)) {
    apart.pop();
    kept?.pop();
  }
  return { line: apart, ...(kept?.some(Boolean) && { cuts: kept }) };
}

function toStep(length: number, step: number): number {
  return Math.round(length / step) * step + 0;
}

/** Writes a piece of cover that is rounded to steps which are doubled so often. */
export function bytesOfCover({ line, width, cuts }: PieceOfCover, doubled: number): Uint8Array {
  const step = stepOf(doubled);
  const bytes: number[] = [COVER + (width === undefined ? 0 : WAY) + (cuts ? CUTS : 0) + STEPS_AT * doubled];
  if (width !== undefined) pushWhole(bytes, width / SHORTEST);
  pushWhole(bytes, line.length);
  let before: Offset = [0, 0];
  for (const corner of line) {
    for (const axis of [0, 1] as const) {
      pushSigned(bytes, (corner[axis] - before[axis]) / step);
    }
    before = corner;
  }
  for (let from = 0; cuts && from < cuts.length; from += 8) {
    bytes.push(cuts.slice(from, from + 8).reduce((sum, isCut, bit) => sum + (isCut ? 2 ** bit : 0), 0));
  }
  const head: number[] = [];
  pushWhole(head, bytes.length);
  return Uint8Array.from([...head, ...bytes]);
}

/**
 * How many flat pieces the chip draws a piece of cover with, at most: a triangle for every corner but two, or a straight
 * stretch of a way between two corners. The faces of the buildings of a page and these are no more than `FACES_A_PAGE`.
 */
export function partsOfCover({ line, width }: PieceOfCover): number {
  return Math.max(1, width === undefined ? line.length - 2 : line.length - 1);
}

/** What a shape is, among those of a page, and where the next one begins. One that is none of the three is a building. */
export interface ShapeOnPage {
  readonly isCover: boolean;
  /** Whether it is some of a crowd. */
  readonly isCrowd?: true;
  /** Whether it is a stretch of a bridge. */
  readonly isBridge?: true;
  readonly next: number;
}

export function shapeAt(bytes: Uint8Array, at: number): ShapeOnPage {
  const [length, from] = wholeAt(bytes, at);
  const [head, next] = [bytes[from] as number, from + length];
  if (head >= CROWD) return { isCover: false, isCrowd: true, next };
  if (head < COVER && head % 8 === BRIDGE) return { isCover: false, isBridge: true, next };
  return { isCover: head >= COVER, next };
}

/** The piece of cover that begins at a place in some bytes. */
export function coverAt(bytes: Uint8Array, at: number): PieceOfCover {
  const [, from] = wholeAt(bytes, at);
  const told = new Wholes(bytes, from);
  const head = told.byte();
  const step = stepOf(Math.floor(head / STEPS_AT) % (MOST_DOUBLED + 1));
  const width = head % 2 === WAY ? told.whole() * SHORTEST : undefined;
  let [x, y] = [0, 0];
  const line = Array.from({ length: told.whole() }, (): Offset => {
    x += told.signed();
    y += told.signed();
    return [x * step, y * step];
  });
  if (Math.floor(head / CUTS) % 2 === 0) return { line, ...(width !== undefined && { width }) };
  const bits = Array.from({ length: Math.ceil(line.length / 8) }, () => told.byte());
  return { line, cuts: line.map((_, at) => ((bits[at >> 3] as number) >> (at % 8)) % 2 === 1) };
}
