import { tableOf } from '../brain/room.ts';
import type { Table } from '../plan/room.ts';

/**
 * The pages of one role, each in a slot of its own. The table of the brain settles which of them goes out for another.
 *
 * Nothing is drawn before change 0012, so a slot holds the page itself. The pools of the chip come behind the same
 * interface.
 */
export class Pool<Page> {
  readonly #count: number;
  readonly #table: Table;
  /** What stands in each slot. */
  readonly #slots: { readonly key: string; readonly page: Page }[] = [];
  /** The pages that have been in use since the picture started. The table knows them too, and nobody can ask it. */
  readonly #inUse = new Set<string>();

  constructor(count: number) {
    this.#count = count;
    this.#table = tableOf(count);
  }

  get count(): number {
    return this.#count;
  }

  /** How many pages are held. */
  get size(): number {
    return this.#slots.length;
  }

  has(key: string): boolean {
    return this.#table.slotOf(key) !== undefined;
  }

  get(key: string): Page | undefined {
    const slot = this.#table.slotOf(key);
    return slot === undefined ? undefined : this.#slots[slot]?.page;
  }

  /** Starts a picture. What it rests on stays for as long as it stands, and so does what is used from now on. */
  start(restsOn: readonly string[]): void {
    const held = restsOn.filter((key) => this.has(key));
    this.#table.start(held);
    this.#inUse.clear();
    for (const key of held) this.#inUse.add(key);
  }

  /** Says of a page that is held that a picture still wants it. */
  use(key: string): void {
    if (!this.has(key)) return;
    this.#table.letIn(key);
    this.#inUse.add(key);
  }

  hasPlaceFor(key: string): boolean {
    return this.has(key) || this.#inUse.size < this.#count;
  }

  /** Lets a page in where there is a place for it, and says which page went out for it. */
  letIn(key: string, page: Page): Page | undefined {
    const isHeld = this.has(key);
    const slot = this.#table.letIn(key);
    if (slot === undefined) return undefined;
    this.#inUse.add(key);
    const before = isHeld ? undefined : this.#slots[slot];
    if (!isHeld) this.#slots[slot] = { key, page };
    return before?.page;
  }
}
