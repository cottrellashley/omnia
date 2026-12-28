/*
 * Whole numbers in the shapes of a page. Seven bits go into a byte, the lowest first, and the top bit of a byte says that
 * more follow. A number that may be less than 0 lies between the others: 0, -1, 1, -2, 2 and so on.
 */

export function pushWhole(bytes: number[], number: number): void {
  let left = number;
  while (left > 127) {
    bytes.push(128 + (left % 128));
    left = Math.floor(left / 128);
  }
  bytes.push(left);
}

/** Writes a number that may be less than 0. */
export function pushSigned(bytes: number[], number: number): void {
  pushWhole(bytes, number < 0 ? -2 * number - 1 : 2 * number);
}

/** The whole number that begins at a place, and where the next one does. */
export function wholeAt(bytes: Uint8Array, at: number): readonly [number: number, next: number] {
  let [sum, worth, here] = [0, 1, at];
  for (;;) {
    const next = byteAt(bytes, here);
    here += 1;
    if (next < 128) return [sum + next * worth, here];
    sum += (next - 128) * worth;
    worth *= 128;
  }
}

/** A byte of a page. Where a page ends too early, reading on would find nothing for ever, so it is refused. */
function byteAt(bytes: Uint8Array, at: number): number {
  const byte = bytes[at];
  if (byte === undefined) throw new Error('A shape goes on beyond the end of its page.');
  return byte;
}

/** Reads numbers one after the other. */
export class Wholes {
  readonly #bytes: Uint8Array;
  #at: number;

  constructor(bytes: Uint8Array, at: number) {
    this.#bytes = bytes;
    this.#at = at;
  }

  byte(): number {
    const byte = byteAt(this.#bytes, this.#at);
    this.#at += 1;
    return byte;
  }

  whole(): number {
    const [number, next] = wholeAt(this.#bytes, this.#at);
    this.#at = next;
    return number;
  }

  signed(): number {
    const number = this.whole();
    return number % 2 === 1 ? 0 - (number + 1) / 2 : number / 2;
  }
}
