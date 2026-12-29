import { inflateSync } from 'node:zlib';
import type { Checked } from '../../contract/checked.ts';

/** A picture out of a PNG file. Each pixel is one or four numbers of 8 bits, and the rows run from the top down. */
export interface Raster {
  readonly across: number;
  readonly down: number;
  readonly numbers: Uint8Array;
}

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

/**
 * How a pixel is laid out, by how many bytes it takes. The numbers stand in the head of a file: 8 bits each, one shade of
 * grey or red, green, blue and alpha, and no two passes.
 */
const LAID_OUT = {
  1: { numbers: [8, 0, 0, 0, 0], words: 'shades of grey of 8 bits' },
  4: { numbers: [8, 6, 0, 0, 0], words: 'red, green, blue and alpha of 8 bits each' },
} as const;

/**
 * Reads a PNG file whose pixels have four numbers of 8 bits each, or one. Those are the two forms in which a recipe gives a
 * picture, because the numbers of one are measures and not only colours.
 */
export function rasterIn(file: Uint8Array, each: keyof typeof LAID_OUT = 4): Checked<Raster> {
  if (SIGNATURE.some((byte, at) => file[at] !== byte)) return { fault: 'It is no PNG file.' };
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const packed: Uint8Array[] = [];
  let [across, down] = [0, 0];
  for (let at = SIGNATURE.length; at + 12 <= file.length; ) {
    const [length, sort] = [view.getUint32(at), String.fromCharCode(...file.subarray(at + 4, at + 8))];
    const held = file.subarray(at + 8, at + 8 + length);
    if (sort === 'IHDR') {
      const { numbers, words } = LAID_OUT[each];
      if (numbers.some((number, place) => held[8 + place] !== number)) {
        return { fault: `Write it with ${words}, and not interlaced.` };
      }
      [across, down] = [view.getUint32(at + 8), view.getUint32(at + 12)];
    } else if (sort === 'IDAT') packed.push(held);
    at += 12 + length;
  }
  const lines = unpackedFrom(packed);
  if (lines?.length !== down * (1 + each * across)) return { fault: 'It is cut short or damaged.' };
  return { value: { across, down, numbers: withoutFilters(lines, each, each * across, down) } };
}

function unpackedFrom(packed: readonly Uint8Array[]): Uint8Array | undefined {
  try {
    return inflateSync(Buffer.concat(packed));
  } catch {
    return undefined;
  }
}

/** Each row of the file begins with a number that says from which of its neighbours the bytes of that row were guessed. */
function withoutFilters(lines: Uint8Array, each: number, length: number, down: number): Uint8Array {
  const numbers = new Uint8Array(length * down);
  for (let row = 0; row < down; row += 1) {
    const [filter, from, to] = [lines[row * (length + 1)], row * (length + 1) + 1, row * length];
    for (let at = 0; at < length; at += 1) {
      const left = at < each ? 0 : (numbers[to + at - each] as number);
      const over = row === 0 ? 0 : (numbers[to + at - length] as number);
      const both = at < each || row === 0 ? 0 : (numbers[to + at - length - each] as number);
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
