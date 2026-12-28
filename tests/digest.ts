/*
 * The digest of some words, worked out here and at once. What the tests make up has to run in a browser as well, and there
 * is only one that has to be waited for.
 */

/** The first 32 bits of the broken part of a root of each of the first primes. */
function rootsOfPrimes(count: number, root: (prime: number) => number): Uint32Array {
  const primes: number[] = [];
  for (let next = 2; primes.length < count; next += 1) {
    if (primes.every((prime) => next % prime > 0)) primes.push(next);
  }
  return Uint32Array.from(primes, (prime) => Math.floor((root(prime) % 1) * 2 ** 32));
}

const START = rootsOfPrimes(8, Math.sqrt);
const ROUNDS = rootsOfPrimes(64, Math.cbrt);

/** The SHA-256 of a text, in hexadecimal digits. */
export function digestOf(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const blocks = new DataView(new ArrayBuffer(64 * Math.ceil((bytes.length + 9) / 64)));
  new Uint8Array(blocks.buffer).set(bytes);
  blocks.setUint8(bytes.length, 0x80);
  blocks.setUint32(blocks.byteLength - 4, 8 * bytes.length);
  const state = START.slice();
  const words = new Uint32Array(64);
  for (let from = 0; from < blocks.byteLength; from += 64) {
    for (let at = 0; at < 64; at += 1) {
      words[at] = at < 16 ? blocks.getUint32(from + 4 * at) : mixed(at);
    }
    let [a, b, c, d, e, f, g, h] = state as unknown as Eight;
    for (let at = 0; at < 64; at += 1) {
      const choice = (e & f) ^ (~e & g);
      const more =
        h + (turned(e, 6) ^ turned(e, 11) ^ turned(e, 25)) + choice + of(ROUNDS, at) + of(words, at);
      const most = (a & b) ^ (a & c) ^ (b & c);
      const last = (turned(a, 2) ^ turned(a, 13) ^ turned(a, 22)) + most;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + more) | 0, c, b, a, (more + last) | 0];
    }
    for (const [at, now] of [a, b, c, d, e, f, g, h].entries()) state[at] = of(state, at) + now;
  }
  return [...state].map((word) => word.toString(16).padStart(8, '0')).join('');

  function mixed(at: number): number {
    const [early, late] = [of(words, at - 15), of(words, at - 2)];
    const one = turned(early, 7) ^ turned(early, 18) ^ (early >>> 3);
    const other = turned(late, 17) ^ turned(late, 19) ^ (late >>> 10);
    return of(words, at - 16) + one + of(words, at - 7) + other;
  }
}

type Eight = [number, number, number, number, number, number, number, number];

function of(words: Uint32Array, at: number): number {
  return words[at] as number;
}

function turned(word: number, by: number): number {
  return (word >>> by) | (word << (32 - by));
}
