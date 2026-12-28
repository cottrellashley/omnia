import type { Offset } from '../../../contract/plane.ts';

/*
 * A piece of the cover of a ground as bytes, for a page: a park, a stretch of a street or a pool. It stands among the
 * shapes of the buildings of that page, and begins as they do, with how many bytes follow. The top bit of the next byte
 * tells the two apart: a building never has it.
 *
 *   how many bytes follow
 *   1 byte    128, and 1 for a way, and in three bits from the third on how long a step is: 1/32 m, or that doubled up to
 *             seven times
 *             how wide it is, in steps of 1/32 m, if it is a way
 *             how many corners, and the corners in steps, each told from the one before it
 *
 * Numbers that may grow large take one byte for each seven bits, and the top bit says whether more follow. A number that
 * may be less than 0 lies between the others: 0, -1, 1, -2, 2 and so on.
 *
 * What it looks like stands in the five bytes that the table of a page leaves to whoever draws it: its look, by its place
 * in the list of the looks of a ground, and then which layer of its ground it belongs to, counted from the lowest. The
 * other three are 0.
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
}

const COVER = 128;
const WAY = 1;
/** In the head byte, the length of a step stands from this bit on. */
const STEPS_AT = 4;
const SHORTEST = 1 / 32;

/** The longest step that a line may be told in, as how often the shortest is doubled. */
export const MOST_DOUBLED = 7;

export function stepOf(doubled: number): number {
  return SHORTEST * 2 ** doubled;
}

/** A piece of cover with its corners and its width as a page can hold them. No two corners after one another are the same. */
export function rounded({ line, width }: PieceOfCover, doubled: number): PieceOfCover {
  const step = stepOf(doubled);
  const corners = line.map(([right, ahead]): Offset => [toStep(right, step), toStep(ahead, step)]);
  const isAnother = (one: Offset | undefined, [right, ahead]: Offset) => {
    return !one || one[0] !== right || one[1] !== ahead;
  };
  const apart = corners.filter((corner, at) => isAnother(corners[at - 1], corner));
  if (width !== undefined) return { line: apart, width: Math.max(SHORTEST, toStep(width, SHORTEST)) };
  while (apart.length > 1 && !isAnother(apart[0], apart.at(-1) as Offset)) apart.pop();
  return { line: apart };
}

function toStep(length: number, step: number): number {
  return Math.round(length / step) * step + 0;
}

/** Writes a piece of cover that is rounded to steps which are doubled so often. */
export function bytesOfCover({ line, width }: PieceOfCover, doubled: number): Uint8Array {
  const step = stepOf(doubled);
  const bytes: number[] = [COVER + (width === undefined ? 0 : WAY) + STEPS_AT * doubled];
  if (width !== undefined) pushWhole(bytes, width / SHORTEST);
  pushWhole(bytes, line.length);
  let before: Offset = [0, 0];
  for (const corner of line) {
    for (const axis of [0, 1] as const) {
      const steps = (corner[axis] - before[axis]) / step;
      pushWhole(bytes, steps < 0 ? -2 * steps - 1 : 2 * steps);
    }
    before = corner;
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

/** Whether the shape that begins at a place in some bytes is a piece of cover, and where the next shape begins. */
export function shapeAt(bytes: Uint8Array, at: number): { readonly isCover: boolean; readonly next: number } {
  const [length, from] = wholeAt(bytes, at);
  return { isCover: (bytes[from] as number) >= COVER, next: from + length };
}

/** The piece of cover that begins at a place in some bytes. */
export function coverAt(bytes: Uint8Array, at: number): PieceOfCover {
  let [, here] = wholeAt(bytes, at);
  const head = bytes[here] as number;
  here += 1;
  const whole = () => {
    const [number, next] = wholeAt(bytes, here);
    here = next;
    return number;
  };
  const step = stepOf(Math.floor(head / STEPS_AT) % (MOST_DOUBLED + 1));
  const width = head % 2 === WAY ? whole() * SHORTEST : undefined;
  let [x, y] = [0, 0];
  const further = () => {
    const number = whole();
    return number % 2 === 1 ? 0 - (number + 1) / 2 : number / 2;
  };
  const line = Array.from({ length: whole() }, (): Offset => {
    x += further();
    y += further();
    return [x * step, y * step];
  });
  return { line, ...(width !== undefined && { width }) };
}

/** Seven bits a byte, the lowest first. The top bit of a byte says that more follow. */
function pushWhole(bytes: number[], number: number): void {
  let left = number;
  while (left > 127) {
    bytes.push(128 + (left % 128));
    left = Math.floor(left / 128);
  }
  bytes.push(left);
}

/** The whole number that begins at a place, and where the next one does. */
function wholeAt(bytes: Uint8Array, at: number): readonly [number: number, next: number] {
  let [sum, worth, here] = [0, 1, at];
  for (;;) {
    const next = bytes[here];
    if (next === undefined) throw new Error('What covers the ground goes on beyond the end of its page.');
    here += 1;
    if (next < 128) return [sum + next * worth, here];
    sum += (next - 128) * worth;
    worth *= 128;
  }
}
