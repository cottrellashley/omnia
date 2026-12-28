import type { Entries, RootEntry, ThingEntry, TileEntry } from '../../contract/directory.ts';
import { NUMBERS_IN_TILE } from '../../contract/grids.ts';
import type { LivesEntry } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { LayerOutlines } from '../../contract/outlines.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import type { Content } from '../../contract/page-file.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { HearStays } from '../act/stays.ts';
import type { Held, Pools } from '../draw/draw.ts';
import { type CookedPage, forTheChip, type StaysPage } from '../load/fetcher/cooked.ts';
import { keyOf, type Wanted } from '../load/fetching.ts';
import type { Room } from '../load/loader.ts';
import type { HeightsHeld, Known, PageOfThings, StaysHeld } from '../plan/known.ts';
import { MOST_LANDS } from '../plan/land.ts';
import type { RestsOn } from '../plan/plan.ts';
import type { CoverOnPage } from '../stages/ground/cover.ts';
import { formsOf } from '../stages/ground/forms.ts';
import { type Grid, LooksOnChip } from './looks.ts';
import { Pool } from './pool.ts';

/** How many pages there is a slot for, by their role. */
export interface Places {
  readonly tiles: number;
  /**
   * Pages with all that lies in a thing, or with the outlines of a map. A picture rests on one of the first sort for each
   * thing on its two ways at most. The second sort is asked for only until it is known which plate lies under a place.
   */
  readonly outsides: number;
  /** Pages with the heights of the ground. */
  readonly heights: number;
  /** Pages with what stands on the ground. */
  readonly stays: number;
  readonly directory: number;
}

/**
 * The tiles have the slots that the design gives the ground, on the chip. Of the heights and of what stands on the ground
 * there is room for two pictures, so that the next one can come while this one stands. The pages of the other two lie in the memory of the
 * page. So many of the heaviest in the two tiny worlds stay inside the 48 MiB that the limits give the directory (D-0054).
 */
export const PLACES: Places = {
  tiles: 1024,
  outsides: 32,
  heights: 2 * MOST_LANDS,
  stays: 2 * limits.line.stays.atMostPages,
  directory: 128,
};

/** So many bytes may wait in the memory of the page while no chip is open. */
const WAITING = limits.memory.page.waitingMiB * 2 ** 20;

/** What a page of the directory says, or that nothing lies at its address. */
type Said =
  | { readonly thing: ThingEntry | 'none' }
  | { readonly tiles: readonly TileEntry[] }
  | { readonly lives: LivesEntry | 'none' }
  | { readonly other: readonly Entries[keyof Entries][] };

/** Where the cook writes no page for some tiles, each looks like the tile over it. An empty page says so. */
const NO_TILES: Said = { tiles: [] };

/** The same for what stands in a tile. */
const NO_LIVES: Said = { lives: 'none' };

/** A thing from outside, and the page that says it. */
interface OutsideOn {
  readonly outside: Outside;
  readonly page: PageOfThings;
  /** The key of that page. The root of the release never goes out, so it comes before all others. */
  readonly key: string;
}

type PageOf<Holds extends Content['header']['holds']> = Extract<
  Content,
  { readonly header: { readonly holds: Holds } }
>;

/** A tile that is held. Its grid stands on the chip, in the slot of the tile. It is kept here until there is a chip. */
interface HeldTile {
  readonly waits: Grid | undefined;
}

/** The heights of a tile. The numbers are kept here in the same way. */
interface HeldHeights extends HeightsHeld {
  readonly waits: Uint16Array<ArrayBuffer> | undefined;
}

/** A page with what stands on the ground. Its table and its faces are kept here in the same way. */
interface HeldStays extends StaysHeld {
  readonly page: PageName;
  readonly faces: { readonly seen: number; readonly all: number; readonly high: number };
  readonly cover: CoverOnPage;
  readonly waits: StaysPage | undefined;
}

/**
 * Every page that the engine holds of a release. The loader fills it as its room, the brain asks it what is known, and
 * the chip side asks it where on the chip a grid stands.
 *
 * The root of the release never goes out. Of all else, what was in use the longest time ago does.
 */
export class HeldPages implements Room<CookedPage>, Held {
  readonly places: Places;
  readonly #root: string;
  #tiles: Pool<HeldTile>;
  readonly #outsides: Pool<PageOf<'outsides'> | PageOf<'outlines'>>;
  #heights: Pool<HeldHeights>;
  #stays: Pool<HeldStays>;
  readonly #onStays: HearStays | undefined;
  /** A worker that will never open a chip need not save grids and tables to send to it. */
  readonly #usesChip: boolean;
  readonly #directory: Pool<Said>;
  /**
   * Everything that a page which is held says of a thing from outside, by the thing. The pages stand in the order of their
   * keys, so that an answer follows from what is held, and never from the order in which it came.
   */
  readonly #said = new Map<Id, OutsideOn[]>();
  /** The pools of the chip, while one is open. */
  #onChip: Pools | undefined;
  #looks: LooksOnChip | undefined;
  /** How many bytes wait for one. */
  #waiting = 0;
  #known: Known | undefined;
  #hasNoRoot = false;
  #hasNews = false;

  constructor(release: string, places = PLACES, onStays?: HearStays, usesChip = true) {
    this.#onStays = onStays;
    this.#usesChip = usesChip;
    this.#root = keyOf({ address: { release, holds: 'root' } });
    this.places = places;
    this.#tiles = new Pool(places.tiles);
    this.#outsides = new Pool(places.outsides);
    this.#heights = new Pool(places.heights);
    this.#stays = new Pool(places.stays);
    this.#directory = new Pool(places.directory);
  }

  /** Every pool, whatever it holds. */
  get #pools(): readonly Pool<unknown>[] {
    return [this.#directory, this.#outsides, this.#heights, this.#stays, this.#tiles];
  }

  /**
   * Says which pools the pages stand in, or that no chip is open. Whatever has waited goes to the chip at once. What stood
   * on one that is lost stood nowhere else, so it is asked for again.
   */
  onto(pools: Pools | undefined): void {
    if (pools === this.#onChip) return;
    this.#onChip = pools;
    this.#looks = pools && new LooksOnChip(pools.looks.pool);
    this.#waiting = 0;
    const [tiles, heights, stays] = [this.#tiles.all, this.#heights.all, this.#stays.all];
    this.#tiles = new Pool(this.places.tiles);
    this.#heights = new Pool(this.places.heights);
    this.#stays = new Pool(this.places.stays);
    for (const { key, page } of tiles) if (page.waits) this.#letInTile(key, page.waits);
    for (const { key, page } of heights) if (page.waits) this.#letInHeights(key, page.header, page.waits);
    for (const { key, page } of stays) {
      if (page.waits) this.#letInStays(key, page.waits);
      else this.#onStays?.({ evicted: key });
    }
    this.#hasNews = true;
  }

  /** The slot of a tile on the chip. */
  tile(page: PageName): number | undefined {
    return this.#tiles.slotOf(page);
  }

  /** The slot of the heights of a tile. */
  heights(page: PageName): number | undefined {
    return this.#heights.slotOf(page);
  }

  /** The slot of a table of what stands on the ground. */
  stays(page: PageName): number | undefined {
    return this.#stays.slotOf(page);
  }

  /** How many faces of buildings a page has. */
  faces(page: PageName): HeldStays['faces'] | undefined {
    return this.#stays.get(page)?.faces;
  }

  /** What a page holds of the cover of the ground. */
  cover(page: PageName): CoverOnPage | undefined {
    return this.#stays.get(page)?.cover;
  }

  /** The slot of a coarse look on the chip. A picture finds there what its plan rests on. */
  look(page: PageName, grid: number): number | undefined {
    return this.#looks?.slotOf(page, grid);
  }

  /** What the brain may ask. There is nothing to ask before the root of the release is here. */
  get known(): Known | undefined {
    return this.#known;
  }

  /** Whether the host has answered that no such release lies there. */
  get hasNoRoot(): boolean {
    return this.#hasNoRoot;
  }

  /** Says whether anything has come since this was last asked. */
  takeNews(): boolean {
    const had = this.#hasNews;
    this.#hasNews = false;
    return had;
  }

  /** How many pages are held, by their role. */
  get count(): Places {
    return {
      tiles: this.#tiles.size,
      outsides: this.#outsides.size,
      heights: this.#heights.size,
      stays: this.#stays.size,
      directory: this.#directory.size,
    };
  }

  /** The outlines of a map, whole, from the lowest layer up. */
  outlines(page: PageName): readonly LayerOutlines[] | undefined {
    const held = this.#outsides.get(page);
    return held && 'layers' in held ? held.layers : undefined;
  }

  /** Starts a picture. Nothing that it rests on goes out while it stands. */
  start({ directory, pages }: RestsOn): void {
    this.#directory.start(directory.map((address) => keyOf({ address })));
    for (const pool of [this.#outsides, this.#heights, this.#stays, this.#tiles]) pool.start(pages);
    this.#looks?.show(this.#looksIn(pages));
  }

  /** The coarse looks in each of these pages that has any. */
  #looksIn(pages: readonly PageName[]): ReadonlyMap<PageName, readonly Grid[]> {
    const looks = new Map<PageName, readonly Grid[]>();
    for (const page of pages) {
      const held = this.#outsides.get(page);
      if (held && 'grids' in held) looks.set(page, held.grids);
    }
    return looks;
  }

  /** Says of a page that a picture which lies ahead wants it. */
  use(key: string): void {
    for (const pool of this.#pools) pool.use(key);
  }

  has(key: string): boolean {
    if (key === this.#root) return this.#known !== undefined || this.#hasNoRoot;
    return this.#pools.some((pool) => pool.has(key));
  }

  hasPlaceFor(key: string, wanted: Wanted): boolean {
    if ('address' in wanted) return key === this.#root || this.#directory.hasPlaceFor(key);
    const { holds } = wanted;
    if (holds === 'outsides' || holds === 'outlines') return this.#outsides.hasPlaceFor(key);
    if (!this.#onChip && this.#waiting + NUMBERS_IN_TILE > WAITING) return false;
    if (holds === 'heights') return this.#heights.hasPlaceFor(key);
    return (holds === 'stays' ? this.#stays : this.#tiles).hasPlaceFor(key);
  }

  /** Says how many bytes went to the chip. */
  letIn(key: string, wanted: Wanted, page: CookedPage): number {
    // The loader takes a page of the directory in without asking first.
    if (this.has(key) || !this.hasPlaceFor(key, wanted)) return 0;
    this.#hasNews = true;
    if ('entries' in page) {
      if ('address' in wanted) this.#letInDirectory(wanted.address, page.entries);
      return 0;
    }
    if ('grid' in page) this.#letInTile(key, page.grid);
    else if ('numbers' in page) this.#letInHeights(key, page.header, page.numbers);
    else if ('stays' in page) {
      this.#letInStays(key, page);
      const { header, stays } = page;
      this.#onStays?.({ page: key, header, stays, forms: formsOf(header, stays) });
    } else {
      const out = this.#outsides.letIn(key, page);
      if (out && 'children' in out) this.#forget(outsidesOn(out.children));
      if ('children' in page) this.#note({ outsides: key }, outsidesOn(page.children));
    }
    return forTheChip(page).reduce((sum, { byteLength }) => sum + byteLength, 0);
  }

  #letInTile(page: PageName, grid: Grid): void {
    const waits = this.#usesChip && !this.#onChip ? grid : undefined;
    const out = this.#tiles.letIn(page, { waits });
    this.#changedPlaces(waits ? [waits] : [], out?.waits ? [out.waits] : []);
    const slot = this.#tiles.slotOf(page);
    if (slot !== undefined) this.#onChip?.tiles.pool.write(slot, grid);
  }

  /** Only what the brain asks about stays here. */
  #letInHeights(page: PageName, header: HeldHeights['header'], numbers: Uint16Array<ArrayBuffer>): void {
    const waits = this.#usesChip && !this.#onChip ? numbers : undefined;
    const most = numbers.reduce((most, number) => Math.max(most, number), 0);
    const out = this.#heights.letIn(page, { header, most, waits });
    this.#changedPlaces(waits ? [waits] : [], out?.waits ? [out.waits] : []);
    const slot = this.#heights.slotOf(page);
    if (slot !== undefined) this.#onChip?.heights.write(slot, numbers);
  }

  /** Of the page itself, only what the brain asks about stays here, and how many faces it has. */
  #letInStays(page: PageName, content: StaysPage): void {
    const { header, stays, buildings, cover: layers } = content;
    const { dates, table } = stays;
    const faces = { seen: buildings.seen, all: buildings.many, high: buildings.high };
    const cover = { behind: buildings.many, layers };
    const waits = this.#usesChip && !this.#onChip ? content : undefined;
    const out = this.#stays.letIn(page, { page, header, stays: { dates }, faces, cover, waits });
    this.#changedPlaces(waits ? forTheChip(waits) : [], out?.waits ? forTheChip(out.waits) : []);
    if (out) this.#onStays?.({ evicted: out.page });
    const slot = this.#stays.slotOf(page);
    if (slot === undefined || !this.#onChip) return;
    this.#onChip.stays.write(slot, table);
    this.#onChip.faces.write(slot, buildings.faces);
    this.#onChip.solids.write(slot, buildings.solids);
  }

  /** Counts what waits for a chip, as one page has come in and another has gone out for it. */
  #changedPlaces(comes: readonly ArrayBufferView[], goes: readonly ArrayBufferView[]): void {
    const bytesOf = (some: typeof comes) => some.reduce((sum, { byteLength }) => sum + byteLength, 0);
    this.#waiting += bytesOf(comes) - bytesOf(goes);
  }

  nothingAt(key: string, address: PageAddress): void {
    this.#hasNews = true;
    if (key === this.#root) this.#hasNoRoot = true;
    else if (address.holds === 'thing') this.#hold(address, { thing: 'none' });
    else if (address.holds === 'tiles') this.#hold(address, NO_TILES);
    else this.#hold(address, address.holds === 'lives' ? NO_LIVES : { other: [] });
  }

  #letInDirectory(address: PageAddress, entries: readonly Entries[keyof Entries][]): void {
    const { holds } = address;
    if (holds === 'root') {
      const [root] = entries as readonly RootEntry[];
      if (root) this.#openWith(root);
    } else if (holds === 'thing') {
      const [thing] = entries as readonly ThingEntry[];
      if (thing) this.#hold(address, { thing });
    } else if (holds === 'lives') {
      const [lives] = entries as readonly LivesEntry[];
      if (lives) this.#hold(address, { lives });
    } else if (holds === 'tiles') this.#hold(address, { tiles: entries as readonly TileEntry[] });
    else this.#hold(address, { other: entries });
  }

  #hold(directory: PageAddress, said: Said): void {
    const out = this.#directory.letIn(keyOf({ address: directory }), said);
    if (out) this.#forget(outsidesIn(out));
    this.#note({ directory }, outsidesIn(said));
  }

  #note(page: PageOfThings, outsides: readonly Outside[]): void {
    const key = placeInOrder(page);
    for (const outside of outsides) {
      const all = [...(this.#said.get(outside.id) ?? []), { outside, page, key }];
      this.#said.set(
        outside.id,
        all.sort((one, other) => (one.key < other.key ? -1 : 1)),
      );
    }
  }

  #forget(outsides: readonly Outside[]): void {
    for (const outside of outsides) {
      const left = this.#said.get(outside.id)?.filter((one) => one.outside !== outside) ?? [];
      if (left.length > 0) this.#said.set(outside.id, left);
      else this.#said.delete(outside.id);
    }
  }

  #openWith({ release, first }: RootEntry): void {
    const { name } = release;
    const said = (address: Omit<PageAddress, 'release'>) => {
      return this.#directory.get(keyOf({ address: { release: name, ...address } }));
    };
    this.#note({ directory: { release: name, holds: 'root' } }, [...first.way, ...first.standIns]);
    this.#known = {
      release,
      thing: (id) => {
        // The root of the release speaks of the thing of the first view.
        if (id === release.firstView.chosen) return first;
        const page = said({ holds: 'thing', of: id });
        return page && 'thing' in page ? page.thing : undefined;
      },
      outside: (id) => this.#said.get(id)?.[0]?.outside,
      outsideFrom: (id) => this.#said.get(id)?.[0]?.page,
      children: (inside) => {
        const page = this.#outsides.get(inside);
        return page && 'children' in page ? page.children : undefined;
      },
      tiles: (of, part, tile, piece) => {
        const page = said({ holds: 'tiles', of, part, tile, ...(piece !== undefined && { piece }) });
        return page && 'tiles' in page ? page.tiles : undefined;
      },
      lives: (of, part, tile, piece) => {
        const page = said({ holds: 'lives', of, part, tile, piece });
        return page && 'lives' in page ? page.lives : undefined;
      },
      stays: (page) => this.#stays.get(page),
      heights: (page) => this.#heights.get(page),
      isHeld: (page) => this.#tiles.has(page),
    };
  }
}

function placeInOrder(page: PageOfThings): string {
  if ('outsides' in page) return page.outsides;
  return page.directory.holds === 'root' ? '' : keyOf({ address: page.directory });
}

function outsidesIn(said: Said): readonly Outside[] {
  if (!('thing' in said) || said.thing === 'none') return [];
  return [...said.thing.way, ...said.thing.standIns];
}

function outsidesOn(children: readonly Child[]): readonly Outside[] {
  return children.map(({ outside }) => outside);
}
