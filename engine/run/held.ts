import type { Entries, RootEntry, ThingEntry, TileEntry } from '../../contract/directory.ts';
import type { LivesEntry } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { LayerOutlines } from '../../contract/outlines.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import type { Content } from '../../contract/page-file.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type CookedPage, forTheChip } from '../load/fetcher/cooked.ts';
import { keyOf, type Wanted } from '../load/fetching.ts';
import type { Room } from '../load/loader.ts';
import type { Known, PageOfThings } from '../plan/known.ts';
import type { RestsOn } from '../plan/plan.ts';
import { Pool } from './pool.ts';

/** How many pages there is a slot for, by their role. */
export interface Places {
  readonly tiles: number;
  /**
   * Pages with all that lies in a thing, or with the outlines of a map. A picture rests on one of the first sort for each
   * thing on its two ways at most. The second sort is asked for only until it is known which plate lies under a place.
   */
  readonly outsides: number;
  /** Pages with what stands on the ground. */
  readonly stays: number;
  readonly directory: number;
}

/**
 * The tiles have the slots that the design gives the ground. The pages of the other two lie in the memory of the page. So
 * many of the heaviest in the two tiny worlds stay inside the 48 MiB that the limits give the directory (D-0054). Of what
 * stands on the ground there is room for two pictures, so that the next one can come while this one stands.
 */
export const PLACES: Places = {
  tiles: 384,
  outsides: 32,
  stays: 2 * limits.line.stays.atMostPages,
  directory: 128,
};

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

/**
 * Every page that the engine holds of a release. The loader fills it as its room, and the brain asks it what is known.
 *
 * The root of the release never goes out. Of all else, what was in use the longest time ago does.
 */
export class HeldPages implements Room<CookedPage> {
  readonly places: Places;
  readonly #root: string;
  readonly #tiles: Pool<PageOf<'tile'>>;
  readonly #outsides: Pool<PageOf<'outsides'> | PageOf<'outlines'>>;
  readonly #stays: Pool<PageOf<'stays'>>;
  readonly #directory: Pool<Said>;
  /**
   * Everything that a page which is held says of a thing from outside, by the thing. The pages stand in the order of their
   * keys, so that an answer follows from what is held, and never from the order in which it came.
   */
  readonly #said = new Map<Id, OutsideOn[]>();
  #known: Known | undefined;
  #hasNoRoot = false;
  #hasNews = false;

  /** Every pool, whatever it holds. */
  get #pools(): readonly Pool<unknown>[] {
    return [this.#directory, this.#outsides, this.#stays, this.#tiles];
  }

  constructor(release: string, places = PLACES) {
    this.#root = keyOf({ address: { release, holds: 'root' } });
    this.places = places;
    this.#tiles = new Pool(places.tiles);
    this.#outsides = new Pool(places.outsides);
    this.#stays = new Pool(places.stays);
    this.#directory = new Pool(places.directory);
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
    for (const pool of [this.#outsides, this.#stays, this.#tiles]) pool.start(pages);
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
    if (wanted.holds === 'stays') return this.#stays.hasPlaceFor(key);
    return (wanted.holds === undefined ? this.#tiles : this.#outsides).hasPlaceFor(key);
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
    // Nothing asks for heights before change 0020.
    if ('numbers' in page) return 0;
    if ('grid' in page) this.#tiles.letIn(key, page);
    else if ('stays' in page) this.#stays.letIn(key, page);
    else {
      const out = this.#outsides.letIn(key, page);
      if (out && 'children' in out) this.#forget(outsidesOn(out.children));
      if ('children' in page) this.#note({ outsides: key }, outsidesOn(page.children));
    }
    return forTheChip(page).reduce((sum, { byteLength }) => sum + byteLength, 0);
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
      tiles: (of, part, tile) => {
        const page = said({ holds: 'tiles', of, part, tile });
        return page && 'tiles' in page ? page.tiles : undefined;
      },
      lives: (of, part, tile, piece) => {
        const page = said({ holds: 'lives', of, part, tile, piece });
        return page && 'lives' in page ? page.lives : undefined;
      },
      stays: (page) => this.#stays.get(page),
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
