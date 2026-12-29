import type { PageName } from '../../contract/pages.ts';
import type { TexturePool } from '../gpu/pools.ts';

/** A grid of distances, as a page holds it. */
export type Grid = Uint8Array<ArrayBuffer>;

/**
 * The coarse looks that pages hold, each in a slot on the chip. Those of one page go in together and out together. A look
 * that went out is still in the memory of the page, and goes in again when a picture shows it. The maps of climates stand
 * on the chip in the same way, in slots of their own.
 */
export class LooksOnChip {
  readonly #pool: TexturePool;
  /** The slots of the looks of each page, in their order in it. The page that was shown the longest time ago comes first. */
  readonly #slots = new Map<PageName, readonly number[]>();

  constructor(pool: TexturePool) {
    this.#pool = pool;
  }

  slotOf(page: PageName, at: number): number | undefined {
    return this.#slots.get(page)?.[at];
  }

  /** Puts in the looks of all pages that a picture rests on, as far as they are not there. Those of others may go out. */
  show(pages: ReadonlyMap<PageName, readonly Grid[]>): void {
    for (const [page, grids] of pages) {
      const slots = this.#slots.get(page) ?? this.#letIn(grids, pages);
      if (!slots) continue;
      this.#slots.delete(page);
      this.#slots.set(page, slots);
    }
  }

  /** The slots for some looks, or nothing where the picture itself takes all of them. */
  #letIn(grids: readonly Grid[], shown: ReadonlyMap<PageName, unknown>): readonly number[] | undefined {
    const { slots: all } = this.#pool;
    for (const [page, slots] of this.#slots) {
      if (all.free >= grids.length) break;
      if (shown.has(page)) continue;
      for (const slot of slots) all.giveBack(slot);
      this.#slots.delete(page);
    }
    if (all.free < grids.length) return undefined;
    return grids.map((grid) => {
      const slot = all.take() as number;
      this.#pool.write(slot, grid);
      return slot;
    });
  }
}
