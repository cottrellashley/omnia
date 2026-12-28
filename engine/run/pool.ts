import { piecedTableOf, tableOf, weighedTableOf } from '../brain/room.ts';
import type { PiecedRoom, PiecedTable, Stand, Table, WeighedTable } from '../plan/room.ts';

/**
 * The pages of one role, each in a slot of its own. The table of the brain settles which of them goes out for another.
 * What goes to the chip stands there in the slot of the same number.
 */
export class Pool<Page> {
  readonly #table: Table;
  /** What stands in each slot. */
  readonly #slots: { readonly key: string; readonly page: Page }[] = [];

  constructor(count: number) {
    this.#table = tableOf(count);
  }

  /** How many pages are held. */
  get size(): number {
    return this.#slots.length;
  }

  has(key: string): boolean {
    return this.#table.slotOf(key) !== undefined;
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
    return this.#slots;
  }

  /** Starts a picture. What it rests on stays for as long as it stands, and so does what is used from now on. */
  start(restsOn: readonly string[]): void {
    this.#table.start(restsOn);
  }

  /** Says of a page that is held that a picture still wants it. */
  use(key: string): void {
    if (this.has(key)) this.#table.letIn(key);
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

/** The pages of a role that goes by bytes. They stand in no slots, and nothing of them goes to the chip. */
export class WeighedPool<Page> {
  readonly #table: WeighedTable;
  readonly #pages = new Map<string, Page>();

  constructor(most: number, heaviest: number) {
    this.#table = weighedTableOf(most, heaviest);
  }

  /** How many bytes the pages take that are held. */
  get bytes(): number {
    return this.#table.bytes;
  }

  has(key: string): boolean {
    return this.#pages.has(key);
  }

  get(key: string): Page | undefined {
    return this.#pages.get(key);
  }

  /** Starts a picture. What it rests on stays for as long as it stands, and so does what is used from now on. */
  start(restsOn: readonly string[]): void {
    this.#table.start(restsOn);
  }

  /** Says of a page that is held that a picture still wants it. */
  use(key: string): void {
    this.#table.use(key);
  }

  hasPlaceFor(key: string): boolean {
    return this.#table.hasPlaceFor(key);
  }

  /** Lets a page in where there is a place for it, and gives back those that went out for it. */
  letIn(key: string, page: Page, bytes: number): readonly Page[] {
    const out = this.#table.letIn(key, bytes)?.map((gone) => {
      const page = this.#pages.get(gone) as Page;
      this.#pages.delete(gone);
      return page;
    });
    if (out) this.#pages.set(key, page);
    return out ?? [];
  }

  /** All that are held. */
  get all(): Iterable<readonly [key: string, page: Page]> {
    return this.#pages;
  }

  /** Lets go of a page before its time. */
  drop(key: string): void {
    this.#table.drop(key);
    this.#pages.delete(key);
  }
}

/**
 * The pages of a role that each have a slot, and besides as many pieces as they need. What goes to the chip stands there in
 * the slot and on the pieces of the same numbers.
 */
export class PiecedPool<Page> {
  readonly #table: PiecedTable;
  readonly #pages = new Map<string, Page>();

  constructor(room: PiecedRoom) {
    this.#table = piecedTableOf(room);
  }

  /** How many pages are held. */
  get size(): number {
    return this.#pages.size;
  }

  has(key: string): boolean {
    return this.#pages.has(key);
  }

  get(key: string): Page | undefined {
    return this.#pages.get(key);
  }

  standOf(key: string): Stand | undefined {
    return this.#table.standOf(key);
  }

  /** All that are held. */
  get all(): Iterable<readonly [key: string, page: Page]> {
    return this.#pages;
  }

  /** Starts a picture. What it rests on stays for as long as it stands, and so does what is used from now on. */
  start(restsOn: readonly string[]): void {
    this.#table.start(restsOn);
  }

  /** Says of a page that is held that a picture still wants it. */
  use(key: string): void {
    this.#table.use(key);
  }

  hasPlaceFor(key: string): boolean {
    return this.#table.hasPlaceFor(key);
  }

  /** Lets a page in where there is a place for it, and gives back those that went out for it. */
  letIn(key: string, page: Page, pieces: number): readonly Page[] {
    const out = this.#table.letIn(key, pieces)?.map((gone) => {
      const page = this.#pages.get(gone) as Page;
      this.#pages.delete(gone);
      return page;
    });
    if (out && !this.#pages.has(key)) this.#pages.set(key, page);
    return out ?? [];
  }
}
