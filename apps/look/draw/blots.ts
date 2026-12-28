import { chances } from './packing.ts';

/** The side of the picture of blots, in pixels. It joins on to itself on every side. */
export const BLOTS = 256;

/**
 * What makes a wash look laid by hand: large soft blots, a ragged edge, and the grain of the paper. Each is a channel
 * of one small picture, which is made once.
 */
export function makeBlots(): Uint8Array<ArrayBuffer> {
  const layers = [
    spread([4, 8, 16], [0.55, 0.3, 0.15], 11),
    spread([12, 24, 48], [0.5, 0.3, 0.2], 23),
    spread([64, 128, 256], [0.3, 0.35, 0.35], 37),
    spread([3, 6], [0.7, 0.3], 41),
  ];
  const pixels = new Uint8Array(4 * BLOTS * BLOTS);
  for (const [channel, layer] of layers.entries()) {
    const sorted = [...layer].sort((a, b) => a - b);
    const [low = 0, high = 1] = [
      sorted[Math.floor(sorted.length * 0.02)],
      sorted[Math.floor(sorted.length * 0.98)],
    ];
    for (const [at, value] of layer.entries()) {
      pixels[4 * at + channel] = Math.round(255 * Math.max(0, Math.min(1, (value - low) / (high - low))));
    }
  }
  return pixels;
}

/** Adds up soft noise of several sizes. Each size is counted in how many blots lie side by side. */
function spread(sizes: readonly number[], shares: readonly number[], seed: number): Float32Array {
  const sum = new Float32Array(BLOTS * BLOTS);
  for (const [nth, size] of sizes.entries()) {
    const next = chances(seed + 101 * nth);
    const knots = Float32Array.from({ length: size * size }, next);
    const knot = (x: number, y: number) => knots[(y % size) * size + (x % size)] ?? 0;
    for (let y = 0; y < BLOTS; y += 1) {
      for (let x = 0; x < BLOTS; x += 1) {
        const [u, v] = [(x / BLOTS) * size, (y / BLOTS) * size];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [s, t] = [soft(u - i), soft(v - j)];
        const top = knot(i, j) * (1 - s) + knot(i + 1, j) * s;
        const low = knot(i, j + 1) * (1 - s) + knot(i + 1, j + 1) * s;
        const at = y * BLOTS + x;
        sum[at] = (sum[at] ?? 0) + (shares[nth] ?? 0) * (top * (1 - t) + low * t);
      }
    }
  }
  return sum;
}

function soft(share: number): number {
  return share * share * share * (share * (share * 6 - 15) + 10);
}
