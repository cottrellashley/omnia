import type { Place } from './places.ts';

const scratch = new DataView(new ArrayBuffer(4));

/** The same bytes read in four ways: as fractions, as whole numbers, as fractions of half the size, and one by one. */
export interface Words {
  readonly floats: Float32Array;
  readonly wholes: Uint32Array;
  readonly halves: Uint16Array;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

export function wordsOf(bytes: ArrayBuffer): Words {
  return {
    floats: new Float32Array(bytes),
    wholes: new Uint32Array(bytes),
    halves: new Uint16Array(bytes),
    bytes: new Uint8Array(bytes),
  };
}

/** A number in 16 bits, as `unpack2x16float` reads it. Too small a number becomes 0. */
export function half(value: number): number {
  scratch.setFloat32(0, value);
  const bits = scratch.getUint32(0);
  const sign = (bits >>> 16) & 0x8000;
  const power = ((bits >>> 23) & 0xff) - 112;
  if (power <= 0) return sign;
  if (power >= 31) return sign | 0x7bff;
  return sign | (power << 10) | ((bits >>> 13) & 0x3ff);
}

/** A direction as two numbers from -1 to 1, folded out of the eight sides of a diamond. `from_two` undoes it. */
export function inTwo([x, y, z]: Place): readonly [number, number] {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  const [a, b] = [x / sum, y / sum];
  if (z >= 0) return [a, b];
  return [(1 - Math.abs(b)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (b >= 0 ? 1 : -1)];
}

/** Two numbers from -1 to 1 in one whole number, as `unpack2x16snorm` reads them. */
export function packTwo([a, b]: readonly [number, number]): number {
  const short = (value: number) => Math.round(Math.max(-1, Math.min(1, value)) * 32767) & 0xffff;
  return (short(a) | (short(b) << 16)) >>> 0;
}

/** Makes numbers from 0 to 1 that look like chance, and are the same on every run. */
export function chances(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
