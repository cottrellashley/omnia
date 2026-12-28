import { tableOf } from '../brain/room.ts';
import type { Table } from '../plan/room.ts';

/**
 * The pages of one role, each in a slot of its own. The table of the brain settles which of them goes out for another.
 * What goes to the chip stands there in the slot of the same number.
 */
export class Pool<Page> {
  readonly #table: Table;
  /** What stands in each slot. */
  readonly #slots: { readonly key: string; readonly page: Page | undefined }[] = [];

  constructor(count: number) {
    this.#table = tableOf(count);
  }

  /** How many pages are held. */
  get size(): number {
    return this.#slots.length;
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  slotOf(key: string): number | undefined {
    return this.#table.slotOf(key);
  }

  get(key: string): Page | undefined {
    const slot = this.slotOf(key);
    return slot === undefined ? undefined : this.#slots[slot]?.page;
  }

  /** All that are held, by their slots. */
  get all(): readonly { readonly key: string; readonly page: Page }[] {
    return this.#slots.flatMap(({ key, page }) => (page === undefined ? [] : [{ key, page }]));
  }

  /** Starts a picture. What it rests on stays for as long as it stands, and so does what is used from now on. */
  start(restsOn: readonly string[]): void {
    this.#table.start(restsOn);
  }

  /** Says of a page that is held that a picture still wants it. */
  use(key: string): void {
    if (this.has(key)) this.#table.letIn(key);
  }

  /** Drops a page before its time. Its slot waits for it, until another page needs one. */
  drop(key: string): void {
    const slot = this.slotOf(key);
    if (slot !== undefined) this.#slots[slot] = { key, page: undefined };
  }

  hasPlaceFor(key: string): boolean {
    return this.#table.hasPlaceFor(key);
  }

  /** Lets a page in where there is a place for it, and says which page went out for it. */
  letIn(key: string, page: Page): Page | undefined {
    const isHeld = this.has(key);
    const slot = this.#table.letIn(key);
    if (slot === undefined) return undefined;
    const before = isHeld ? undefined : this.#slots[slot];
    if (!isHeld) this.#slots[slot] = { key, page };
    return before?.page;
  }
}
