import type { PageName } from '../../../contract/pages.ts';

/**
 * Pages that were fetched before, still packed, as many as there is room for. The one that was wanted longest ago goes
 * first. So what a lost chip held comes back without the line.
 */
export class Kept {
  readonly #most: number;
  /** In the order in which they were wanted last. */
  readonly #pages = new Map<PageName, Uint8Array<ArrayBuffer>>();
  #bytes = 0;

  constructor(most: number) {
    this.#most = most;
  }

  /** The bytes of all that is kept. */
  get bytes(): number {
    return this.#bytes;
  }

  get(name: PageName): Uint8Array<ArrayBuffer> | undefined {
    const page = this.#pages.get(name);
    if (page) {
      this.#pages.delete(name);
      this.#pages.set(name, page);
    }
    return page;
  }

  keep(name: PageName, page: Uint8Array<ArrayBuffer>): void {
    if (page.byteLength > this.#most) return;
    this.#drop(name);
    this.#pages.set(name, page);
    this.#bytes += page.byteLength;
    for (const oldest of this.#pages.keys()) {
      if (this.#bytes <= this.#most) return;
      this.#drop(oldest);
    }
  }

  #drop(name: PageName): void {
    this.#bytes -= this.#pages.get(name)?.byteLength ?? 0;
    this.#pages.delete(name);
  }
}
