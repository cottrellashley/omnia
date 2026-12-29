import { type ListedLight, NUMBERS_A_LIGHT } from './catalogues.ts';
import type { Checked } from './checked.ts';
import type { CatalogueOutside } from './outside.ts';
import type { CatalogueHeader } from './pages.ts';

/*
 * The lights of a catalogue, as its page holds them.
 *
 * A light has its eight numbers in the order of its row. Its place and its way are given in shares of how far the furthest
 * light stood, and what it gives out is a share of what the brightest does. The outside of the catalogue says how much both
 * of those are.
 *
 * On the page each number has 32 bits, and keeps only so many of its bytes as anybody could see: 3 for each length, so that
 * no light leaves its place in the sky by more than 4 seconds of arc, and 2 for each of the others, which are right to a
 * 250th.
 *
 * The bytes do not stand light by light. First comes the highest byte of the first number of every light, then the next byte
 * of that number, and so on. What is alike then stands side by side, and packs well.
 */

/** How many bytes the page keeps of each number of a light. */
const KEPT = [3, 3, 3, 2, 2, 2, 2, 2] as const;

/** How many bytes a light takes on the page. */
export const BYTES_A_LIGHT = KEPT.reduce((sum, bytes) => sum + bytes, 0);

/** Writes the lights of a page. */
export function asPlanes(
  lights: readonly ListedLight[],
  { radius, watts }: Pick<CatalogueOutside, 'radius' | 'watts'>,
): Uint8Array<ArrayBuffer> {
  const wholes = [radius, radius, radius, radius, radius, radius, watts, 1];
  const planes = new Uint8Array(lights.length * BYTES_A_LIGHT);
  const one = new DataView(new ArrayBuffer(4));
  let plane = 0;
  for (const [which, bytes] of KEPT.entries()) {
    for (const [at, light] of lights.entries()) {
      one.setFloat32(0, (light[which] as number) / (wholes[which] as number));
      // Half of the last step that is kept, so that a number goes to the nearest one, and not always down.
      one.setUint32(0, one.getUint32(0) + 2 ** (8 * (4 - bytes) - 1));
      for (let byte = 0; byte < bytes; byte += 1) {
        planes[(plane + byte) * lights.length + at] = one.getUint8(byte);
      }
    }
    plane += bytes;
  }
  return planes;
}

/** The lights of a page: `NUMBERS_A_LIGHT` numbers for each, one light after another. */
export function lightsIn(
  { entries }: CatalogueHeader,
  planes: Uint8Array<ArrayBuffer>,
): Checked<Float32Array<ArrayBuffer>> {
  if (planes.length !== entries * BYTES_A_LIGHT) {
    const fault = `This page should hold ${entries} lights of ${BYTES_A_LIGHT} bytes, and it holds ${planes.length} bytes. Ask again.`;
    return { fault };
  }
  const lights = new Float32Array(entries * NUMBERS_A_LIGHT);
  const bits = new Uint32Array(lights.buffer);
  let plane = 0;
  for (const [which, bytes] of KEPT.entries()) {
    for (let byte = 0; byte < bytes; byte += 1, plane += 1) {
      const by = 8 * (3 - byte);
      for (let at = 0; at < entries; at += 1) {
        const number = at * NUMBERS_A_LIGHT + which;
        bits[number] = (bits[number] as number) | ((planes[plane * entries + at] as number) << by);
      }
    }
  }
  return { value: lights };
}
