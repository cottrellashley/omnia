import type { Offset } from '../../../contract/plane.ts';

/*
 * A piece of the cover of a ground as bytes, for a page: a park, a stretch of a street or a pool. It stands among the
 * shapes of the buildings of that page, and begins as they do, with how many bytes follow. The top bit of the next byte
 * tells the two apart: a building never has it.
 *
 *   how many bytes follow
 *   1 byte    128, and FLAGS, and in three bits how long a step is: 1/32 m, or that doubled up to seven times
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

/** A piece of cover. All of it is told in metres to the east and to the north of its place. */
export interface PieceOfCover {
  /** The line round it, or the line through the middle of a way. */
  readonly line: readonly Offset[];
  /** How wide a way is, in metres. A piece without it lies inside its line. */
  readonly width?: number;
  /** Whether its line goes round its corners smoothly. */
  readonly isSmooth: boolean;
}

const COVER = 128;
const FLAGS = { way: 1, smooth: 2 } as const;
/** In the head byte, the length of a step stands from this bit on. */
const STEPS_AT = 4;
const SHORTEST = 1 / 32;

/** The longest step that a line may be told in, as how often the shortest is doubled. */
export const MOST_DOUBLED = 7;

export function stepOf(doubled: number): number {
  return SHORTEST * 2 ** doubled;
}

/** Writes a piece of cover. Its corners are rounded to steps that are doubled so often. */
export function bytesOfCover({ line, width, isSmooth }: PieceOfCover, doubled: number): Uint8Array {
  const step = stepOf(doubled);
  const bytes: number[] = [];
  bytes.push(
    COVER + (width === undefined ? 0 : FLAGS.way) + (isSmooth ? FLAGS.smooth : 0) + STEPS_AT * doubled,
  );
  if (width !== undefined) pushWhole(bytes, Math.max(1, Math.round(width / SHORTEST)));
  pushWhole(bytes, line.length);
  let before: Offset = [0, 0];
  for (const corner of line) {
    const steps = [Math.round(corner[0] / step), Math.round(corner[1] / step)] as const;
    for (const axis of [0, 1] as const) {
      const further = steps[axis] - before[axis];
      pushWhole(bytes, further < 0 ? -2 * further - 1 : 2 * further);
    }
    before = steps;
  }
  const head: number[] = [];
  pushWhole(head, bytes.length);
  return Uint8Array.from([...head, ...bytes]);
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
  const step = stepOf(Math.floor(head / STEPS_AT) % 8);
  const width = head % 2 === 1 ? whole() * SHORTEST : undefined;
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
  return { line, ...(width !== undefined && { width }), isSmooth: Math.floor(head / FLAGS.smooth) % 2 === 1 };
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
    const next = bytes[here] as number;
    here += 1;
    if (next < 128) return [sum + next * worth, here];
    sum += (next - 128) * worth;
    worth *= 128;
  }
}
