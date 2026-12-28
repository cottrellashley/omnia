import type { AxesSeen } from './plan.ts';

/** Rows of numbers for the chip. So many fit in, each of so many words of 4 bytes. */
export class Rows {
  /** How many are written. */
  count = 0;
  readonly bytes: number;
  readonly #most: number;
  readonly #each: number;
  readonly #whole: Uint32Array<ArrayBuffer>;
  readonly #broken: Float32Array<ArrayBuffer>;

  constructor(most: number, each: number) {
    this.#most = most;
    this.#each = each;
    this.#whole = new Uint32Array(most * each);
    this.#broken = new Float32Array(this.#whole.buffer);
    this.bytes = this.#whole.byteLength;
  }

  /** Makes room for some more rows, all of them 0. Gives the first word of them, or nothing when they do not fit. */
  add(more = 1): number | undefined {
    if (this.count + more > this.#most) return undefined;
    const at = this.count * this.#each;
    this.count += more;
    this.#whole.fill(0, at, this.count * this.#each);
    return at;
  }

  whole(at: number, ...numbers: readonly number[]): void {
    this.#whole.set(numbers, at);
  }

  broken(at: number, ...numbers: readonly number[]): void {
    this.#broken.set(numbers, at);
  }

  /** Three axes, each in the first three of four words, as a shader lays out a table of three columns. */
  axes(at: number, axes: AxesSeen): void {
    for (const [which, axis] of axes.entries()) this.#broken.set(axis, at + 4 * which);
  }

  /** All that is written. */
  get written(): Uint32Array<ArrayBuffer> {
    return this.#whole.subarray(0, this.count * this.#each);
  }
}
