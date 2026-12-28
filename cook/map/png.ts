import { inflateSync } from 'node:zlib';
import type { Checked } from '../../contract/checked.ts';

/** A picture out of a PNG file. Each pixel is four numbers of 8 bits, and the rows run from the top down. */
export interface Raster {
  readonly across: number;
  readonly down: number;
  readonly numbers: Uint8Array;
}

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

/** How many bytes a pixel takes. */
const EACH = 4;

/** The numbers in the head of a file that say how its pixels are laid out: four of 8 bits each, and no two passes. */
const LAID_OUT = [8, 6, 0, 0, 0];

/**
 * Reads a PNG file whose pixels have four numbers of 8 bits each. That is the one form in which a recipe gives a picture,
 * because the numbers of one are measures and not only colours.
 */
export function rasterIn(file: Uint8Array): Checked<Raster> {
  if (SIGNATURE.some((byte, at) => file[at] !== byte)) return { fault: 'It is no PNG file.' };
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const packed: Uint8Array[] = [];
  let [across, down] = [0, 0];
  for (let at = SIGNATURE.length; at + 12 <= file.length; ) {
    const [length, sort] = [view.getUint32(at), String.fromCharCode(...file.subarray(at + 4, at + 8))];
    const held = file.subarray(at + 8, at + 8 + length);
    if (sort === 'IHDR') {
      if (LAID_OUT.some((number, place) => held[8 + place] !== number)) {
        return { fault: 'Write it with red, green, blue and alpha of 8 bits each, and not interlaced.' };
      }
      [across, down] = [view.getUint32(at + 8), view.getUint32(at + 12)];
    } else if (sort === 'IDAT') packed.push(held);
    at += 12 + length;
  }
  const lines = unpackedFrom(packed);
  if (lines?.length !== down * (1 + EACH * across)) return { fault: 'It is cut short or damaged.' };
  return { value: { across, down, numbers: withoutFilters(lines, across, down) } };
}

function unpackedFrom(packed: readonly Uint8Array[]): Uint8Array | undefined {
  try {
    return inflateSync(Buffer.concat(packed));
  } catch {
    return undefined;
  }
}

/** Each row of the file begins with a number that says from which of its neighbours the bytes of that row were guessed. */
function withoutFilters(lines: Uint8Array, across: number, down: number): Uint8Array {
  const length = EACH * across;
  const numbers = new Uint8Array(length * down);
  for (let row = 0; row < down; row += 1) {
    const [filter, from, to] = [lines[row * (length + 1)], row * (length + 1) + 1, row * length];
    for (let at = 0; at < length; at += 1) {
      const left = at < EACH ? 0 : (numbers[to + at - EACH] as number);
      const over = row === 0 ? 0 : (numbers[to + at - length] as number);
      const both = at < EACH || row === 0 ? 0 : (numbers[to + at - length - EACH] as number);
      // A byte goes on from 0 after 255 by itself.
      numbers[to + at] = (lines[from + at] as number) + guess(filter, left, over, both);
    }
  }
  return numbers;
}

function guess(filter: number | undefined, left: number, over: number, both: number): number {
  if (filter === 1) return left;
  if (filter === 2) return over;
  if (filter === 3) return (left + over) >> 1;
  if (filter !== 4) return 0;
  const [ofLeft, ofOver, ofBoth] = [
    Math.abs(over - both),
    Math.abs(left - both),
    Math.abs(left + over - 2 * both),
  ];
  if (ofLeft <= ofOver && ofLeft <= ofBoth) return left;
  return ofOver <= ofBoth ? over : both;
}
