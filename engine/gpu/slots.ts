/** The places of a pool, by their numbers, and which of them are free. */
export class Slots {
  readonly count: number;
  readonly #free: number[];
  readonly #taken = new Set<number>();

  constructor(count: number) {
    this.count = count;
    // The last in the list is taken first, so a fresh pool fills from slot 0.
    this.#free = Array.from({ length: count }, (_, at) => count - 1 - at);
  }

  /** How many are free. */
  get free(): number {
    return this.#free.length;
  }

  /** A free slot, or nothing when all are taken. The pool never grows, so its user decides what goes out. */
  take(): number | undefined {
    const slot = this.#free.pop();
    if (slot !== undefined) this.#taken.add(slot);
    return slot;
  }

  giveBack(slot: number): void {
    if (!this.#taken.delete(slot)) throw new Error(`Slot ${slot} was given back, and nobody had taken it.`);
    this.#free.push(slot);
  }
}
