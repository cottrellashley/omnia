import type { Plan } from '../plan/plan.ts';

/*
 * What draws is built in parts. The first of them can draw every globe, and only that one has to be there before the
 * first picture. All others are built behind the pictures.
 */

/** A part of what draws, which pictures do without until it is built. */
export interface Part {
  /** Whether a plan asks for it. */
  isIn(plan: Plan): boolean;
  /** Whether few pictures ever ask for it. Then it is built only once one does. */
  readonly isRare?: true;
  build(): Promise<void>;
}

/** Builds the parts of a drawing behind its pictures. `watch` is given each piece of that work, to hear of a fault in it. */
export class Behind {
  readonly #parts: readonly Part[];
  readonly #watch: (work: Promise<void>) => void;
  readonly #begun = new Map<Part, Promise<void>>();
  readonly #built = new Set<Part>();

  /** The parts come in the order in which they are built where no plan asks for any. */
  constructor(parts: readonly Part[], watch: (work: Promise<void>) => void) {
    this.#parts = parts;
    this.#watch = watch;
  }

  /** Whether all is built that a plan asks for. */
  has(plan: Plan): boolean {
    return this.#parts.every((part) => this.#built.has(part) || !part.isIn(plan));
  }

  /**
   * Begins at once with what a plan asks for. While nobody asks for anything, the others are built one after the other, so
   * that whatever is asked for next does not stand behind all of them. What is rare is left out of that.
   */
  wants(plan: Plan): void {
    if (this.#begun.size === this.#parts.length) return;
    for (const part of this.#parts) if (!this.#begun.has(part) && part.isIn(plan)) this.#begin(part);
    this.#goOn();
  }

  /** Builds all that is not built yet and is not rare. It waits for that, and for whatever a plan has asked for. */
  async all(): Promise<void> {
    for (const part of this.#parts) if (!part.isRare && !this.#begun.has(part)) this.#begin(part);
    await Promise.all(this.#begun.values());
  }

  #begin(part: Part): void {
    const work = part.build().then(() => {
      this.#built.add(part);
      this.#goOn();
    });
    this.#begun.set(part, work);
    this.#watch(work);
  }

  #goOn(): void {
    if (this.#begun.size > this.#built.size) return;
    const next = this.#parts.find((part) => !part.isRare && !this.#begun.has(part));
    if (next) this.#begin(next);
  }
}
