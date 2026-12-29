import { mapsOf } from '../../contract/climate-page.ts';
import type {
  Entries,
  NameEntry,
  Piece,
  RootEntry,
  ThingEntry,
  TileEntry,
  TimeEntry,
} from '../../contract/directory.ts';
import { NUMBERS_IN_TILE } from '../../contract/grids.ts';
import type { KnownOnPage } from '../../contract/known-ground.ts';
import { type LivesEntry, STAY_BYTES, STAYS_A_PAGE } from '../../contract/lives.ts';
import type { HereMade } from '../../contract/made.ts';
import type { Id } from '../../contract/names.ts';
import type { LayerOutlines } from '../../contract/outlines.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import type { Content } from '../../contract/page-file.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import { BYTES_ON_CHIP, type Picture, partsOf } from '../../contract/pictures.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { WayDown } from '../../contract/way-down.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { HearStays } from '../act/stays.ts';
import { COMES_OUT } from '../brain/coming.ts';
import { isNamed } from '../brain/named.ts';
import type { Held, Pools } from '../draw/draw.ts';
import {
  type CookedDirectory,
  type CookedPage,
  forTheChip,
  type SpecimenPage,
  type StaysPage,
} from '../load/fetcher/cooked.ts';
import { keyOf, type Wanted } from '../load/fetching.ts';
import type { Room } from '../load/loader.ts';
import type { HeightsHeld, Known, PageOfThings, StaysHeld } from '../plan/known.ts';
import { MOST_LANDS } from '../plan/land.ts';
import type { RestsOn, StaysSeen } from '../plan/plan.ts';
import type { CoverOnPage } from '../stages/ground/cover.ts';
import type { CrowdsInSlot } from '../stages/ground/crowds.ts';
import { type FacesOfPage, MOST_BYTES_OF_FACES, piecesFor, ROOM_FOR_FACES } from '../stages/ground/faces.ts';
import { formsOf } from '../stages/ground/forms.ts';
import { shapesOf } from '../stages/ground/shapes.ts';
import { NOTHING_CHANGES } from '../stages/surface/grids.ts';
import { streetNetOf } from '../stages/surface/settlements.ts';
import { type Grid, LooksOnChip } from './looks.ts';
import { PiecedPool, Pool, WeighedPool } from './pool.ts';

/** How much there is room for, by the role of the pages. Those of the directory go by their bytes, and all others by number. */
export interface Places {
  readonly tiles: number;
  /** Tiles of the pictures that lie under the layers of maps. */
  readonly pictures: number;
  /**
   * Pages with all that lies in a thing, with the coarse look or the outlines of a map, with a climate, or with the rules
   * for the ground of a globe. A picture rests on one of the first sort for each thing on its two ways at most, on one of
   * the second for each map with a long history, and on one of each of the last two. The third is asked for only until it is
   * known which plate lies under a place.
   */
  readonly outsides: number;
  /** Pages with the heights of the ground. */
  readonly heights: number;
  /** Pages with what stands on the ground. */
  readonly stays: number;
  /** Pages with what a sample of matter is built from. */
  readonly specimens: number;
  /** Pages with the lights of a catalogue. A picture shows one of them. */
  readonly catalogues: number;
  /** How many bytes the pages of the directory may take, as they lie in the memory of the page. */
  readonly directory: number;
  /** How many bytes may wait there for a chip while none is open, where that is not what the limits give. */
  readonly waiting?: number;
}

/**
 * The tiles have the slots that the design gives the ground, on the chip. Only one picture lies under all the layers. So
 * there is room for the 200 tiles or so that a globe has at one level where it has just filled the picture, and for the
 * coarser ones over them (D-0172). Of the heights and of what stands on the ground there is room for two pictures, so that
 * the next one can come while this one stands. The pages of the others lie in the memory of the page, and share what the
 * limits give the directory. The 32 with things or outlines take 6 MB in the two tiny worlds, at most (D-0054), and have
 * 8 MiB of it. One with looks takes 256 KiB at most (D-0155), and one with a climate 486 KiB (D-0250). One of the 8 with
 * samples of matter takes 480 KiB at most with the triangles of its solids (D-0119), and they have 4 MiB. One of the two
 * with the lights of a catalogue takes 256 KiB. All the rest is for the directory (D-0163).
 */
export const PLACES: Places = {
  tiles: 1024,
  pictures: 256,
  outsides: 32,
  heights: 2 * MOST_LANDS,
  stays: 2 * limits.line.stays.atMostPages,
  specimens: 8,
  catalogues: 2,
  directory: (limits.memory.page.indexesMiB - 12.5) * 2 ** 20,
};

/**
 * There is room for so many pages that say what is there on a piece of a globe whose ground is made by rules. A picture
 * rests on four at most, and so does each of the dozen that lie ahead. One takes a few KiB.
 */
const PLACES_HERE = 64;

/** A page of the directory that is read into objects takes so many times the bytes that it had, unpacked. */
const AS_OBJECTS = 1.8;
/** So many bytes the heaviest takes. The cook writes none that is larger. */
const HEAVIEST = AS_OBJECTS * limits.line.pageOfDirectory.atMostKiB * 1024;
/** And so many the word that nothing lies at an address. */
const NOTHING = 1024;

/** So many bytes may wait in the memory of the page while no chip is open. */
const WAITING = limits.memory.page.waitingMiB * 2 ** 20;
/** And so many of them the heaviest page with what stands on the ground takes. */
const HEAVIEST_STAYS = STAYS_A_PAGE * STAY_BYTES + MOST_BYTES_OF_FACES;

/** For so many seconds it is known when a page came, however many others keep on coming out in its place. */
const KNOWN_LATE = 8 * COMES_OUT;

/** What an index of names says in which nothing has any. */
const NO_NAMES: Piece<NameEntry, string> = { entries: [], further: [] };

/** What a page of the directory says, or that nothing lies at an address. Then that address stands beside it. */
type Said = { readonly nothingAt?: PageAddress } & (
  | { readonly thing: ThingEntry | 'none' }
  | { readonly tiles: readonly TileEntry[] }
  | { readonly lives: LivesEntry | 'none' }
  | { readonly material: readonly WayDown[] }
  | { readonly names: Piece<NameEntry, string> }
  | { readonly other: readonly Entries[keyof Entries][] }
);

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

/** What some pages hold for the chip, by page. */
type GridsOfPages = ReadonlyMap<PageName, readonly Grid[]>;

/** A tile that is held. Its grid stands on the chip, in the slot of the tile. It is kept here until there is a chip. */
interface HeldTile {
  readonly waits: Grid | undefined;
}

/** A tile of a picture that is held, in the same way. */
interface HeldPicture {
  readonly waits: Picture | undefined;
}

/** The heights of a tile. The numbers are kept here in the same way. */
interface HeldHeights extends HeightsHeld {
  readonly waits: Uint16Array<ArrayBuffer> | undefined;
}

/** A page with what stands on the ground. Its table and its faces are kept here in the same way. */
interface HeldStays extends StaysHeld {
  readonly page: PageName;
  readonly faces: Omit<FacesOfPage, 'first' | 'pieces'>;
  readonly cover: CoverOnPage;
  readonly crowds: CrowdsInSlot;
  readonly waits: StaysPage | undefined;
}

/**
 * Every page that the engine holds of a release. The loader fills it as its room, the brain asks it what is known, and
 * the chip side asks it where on the chip a grid stands.
 *
 * The root of the release never goes out, nor does the first piece of the index of times. Of all else, what was in use the
 * longest time ago does.
 */
export class HeldPages implements Room<CookedPage>, Held {
  readonly places: Places;
  readonly #root: string;
  /** The first piece of the index of times, by its key. It is small, and a visit asks for it once. */
  readonly #times: string;
  #happened: readonly TimeEntry[] | undefined;
  #tiles: Pool<HeldTile>;
  #pictures: Pool<HeldPicture>;
  /** The slots of pictures on the chip where nothing changes. Nothing has to be sent there for one more such tile. */
  readonly #unchanging = new Set<number>();
  readonly #outsides: Pool<
    PageOf<'outsides' | 'looks' | 'outlines' | 'climate' | 'known ground' | 'typical'>
  >;
  readonly #here = new Pool<HereMade>(PLACES_HERE);
  #heights: Pool<HeldHeights>;
  #stays: PiecedPool<HeldStays>;
  readonly #specimens: Pool<SpecimenPage>;
  readonly #catalogues: Pool<PageOf<'catalogue'>>;
  readonly #onStays: HearStays | undefined;
  readonly #deferForms: boolean;
  /** A worker that will never open a chip need not save grids and tables to send to it. */
  readonly #usesChip: boolean;
  readonly #directory: WeighedPool<Said>;
  /**
   * Everything that a page which is held says of a thing from outside, by the thing. The pages stand in the order of their
   * keys, so that an answer follows from what is held, and never from the order in which it came.
   */
  readonly #said = new Map<Id, OutsideOn[]>();
  /** The pools of the chip, while one is open. */
  #onChip: Pools | undefined;
  #looks: LooksOnChip | undefined;
  #climates: LooksOnChip | undefined;
  /** How many bytes wait for one. */
  #waiting = 0;
  #known: Known | undefined;
  #hasNoRoot = false;
  #hasNews = false;
  /** The instant of this turn, in ms. */
  #now = 0;
  /** When each page came that the picture has had to do without, until all of it has come out in full. */
  readonly #came = new Map<PageName, number>();
  /** The same pages, each with the seconds that have gone by since then. */
  readonly #late = new Map<PageName, number>();
  /** How far what stands in for others had gone in the last picture, by its page. */
  readonly #gone = new Map<PageName, number>();
  /** Which page stood in the place of each one that the last picture had to do without, where any did. */
  readonly #instead = new Map<PageName, PageName>();
  /** Which page of a ground that is made by rules the last picture showed for each tile. */
  readonly #made = new Map<string, PageName>();

  constructor(release: string, places = PLACES, onStays?: HearStays, usesChip = true, deferForms = false) {
    this.#deferForms = deferForms;
    this.#onStays = onStays;
    this.#usesChip = usesChip;
    this.#root = keyOf({ address: { release, holds: 'root' } });
    this.#times = keyOf({ address: { release, holds: 'times', piece: 0 } });
    this.places = places;
    this.#tiles = new Pool(places.tiles);
    this.#pictures = new Pool(places.pictures);
    this.#outsides = new Pool(places.outsides);
    this.#heights = new Pool(places.heights);
    this.#stays = roomForStays(places);
    this.#specimens = new Pool(places.specimens);
    this.#catalogues = new Pool(places.catalogues);
    this.#directory = new WeighedPool(places.directory, HEAVIEST);
  }

  /** Every pool, whatever it holds. */
  get #pools(): readonly Pick<Pool<unknown>, 'has' | 'use'>[] {
    const inPage = [this.#directory, this.#outsides, this.#here, this.#specimens, this.#catalogues];
    return [...inPage, this.#heights, this.#stays, this.#tiles, this.#pictures];
  }

  /**
   * Says which pools the pages stand in, or that no chip is open. Whatever has waited goes to the chip at once. What stood
   * on one that is lost stood nowhere else, so it is asked for again.
   */
  onto(pools: Pools | undefined): void {
    if (pools === this.#onChip) return;
    this.#onChip = pools;
    this.#looks = pools && new LooksOnChip(pools.looks.pool);
    this.#climates = pools && new LooksOnChip(pools.climates);
    this.#waiting = 0;
    const [tiles, pictures] = [this.#tiles.all, this.#pictures.all];
    const [heights, stays] = [this.#heights.all, this.#stays.all];
    this.#tiles = new Pool(this.places.tiles);
    this.#pictures = new Pool(this.places.pictures);
    this.#unchanging.clear();
    this.#heights = new Pool(this.places.heights);
    this.#stays = roomForStays(this.places);
    for (const { key, page } of tiles) if (page.waits) this.#letInTile(key, page.waits);
    for (const { key, page } of pictures) if (page.waits) this.#letInPicture(key, page.waits);
    for (const { key, page } of heights) if (page.waits) this.#letInHeights(key, page.header, page.waits);
    for (const [key, page] of stays) {
      if (page.waits) this.#letInStays(key, page.waits);
      else this.#onStays?.({ evicted: key });
    }
    this.#hasNews = true;
  }

  /** The slot of a tile on the chip. */
  tile(page: PageName): number | undefined {
    return this.#tiles.slotOf(page);
  }

  /** The slot of a tile of a picture. */
  picture(page: PageName): number | undefined {
    return this.#pictures.slotOf(page);
  }

  /** The slot of the heights of a tile. */
  heights(page: PageName): number | undefined {
    return this.#heights.slotOf(page);
  }

  /** The slot of a table of what stands on the ground. */
  stays(page: PageName): number | undefined {
    return this.#stays.standOf(page)?.slot;
  }

  /** How many faces of buildings a page has, and where they stand. */
  faces(page: PageName): FacesOfPage | undefined {
    const [held, stand] = [this.#stays.get(page), this.#stays.standOf(page)];
    return held && stand && { ...held.faces, first: stand.first, pieces: stand.pieces };
  }

  /** What a page holds of the cover of the ground. */
  cover(page: PageName): CoverOnPage | undefined {
    return this.#stays.get(page)?.cover;
  }

  /** What a page holds of trees, cars and all else that is there by the many. */
  crowds(page: PageName): CrowdsInSlot | undefined {
    return this.#stays.get(page)?.crowds;
  }

  /** The slot of a coarse look on the chip. A picture finds there what its plan rests on. */
  look(page: PageName, grid: number): number | undefined {
    return this.#looks?.slotOf(page, grid);
  }

  /** The slot of a map of a climate, in the same way. */
  climate(page: PageName, map: number): number | undefined {
    return this.#climates?.slotOf(page, map);
  }

  /** What a sample of matter is built from. It stays here, because the chip has room for only a few. */
  specimen(page: PageName): SpecimenPage | undefined {
    return this.#specimens.get(page);
  }

  /** The lights of a catalogue, eight numbers for each. They stay here, because the chip has room for those of one page. */
  catalogue(page: PageName): Float32Array<ArrayBuffer> | undefined {
    return this.#catalogues.get(page)?.lights;
  }

  /** The samples of matter that are held, so that a picture may come to them. */
  get specimens(): readonly { readonly key: PageName; readonly page: SpecimenPage }[] {
    return this.#specimens.all;
  }

  /** What the brain may ask. There is nothing to ask before the root of the release is here. */
  get known(): Known | undefined {
    return this.#known;
  }

  /** What took place in the block, in order of date, or what matters most of it. Nothing, until that is here. */
  get happened(): readonly TimeEntry[] | undefined {
    return this.#happened;
  }

  /** Whether the host has answered that no such release lies there. */
  get hasNoRoot(): boolean {
    return this.#hasNoRoot;
  }

  /** Begins a turn, at an instant in ms. Whatever comes from now on came then. */
  begin(now: number): void {
    this.#now = now;
    for (const [page, came] of this.#came) {
      const seconds = (now - came) / 1000;
      if (seconds < KNOWN_LATE) this.#late.set(page, seconds);
      else this.#isOut(page);
    }
  }

  /** Notes that a page has come only now. Where another one stood in its place, it goes on from there. */
  #comesNow(page: PageName): void {
    const other = this.#instead.get(page);
    const gone = other === undefined ? undefined : this.#gone.get(other);
    if (gone !== undefined) this.#gone.set(page, gone);
    const came = other === undefined ? this.#now : this.#came.get(other);
    if (came === undefined) return;
    this.#came.set(page, came);
    this.#late.set(page, (this.#now - came) / 1000);
  }

  /** From now on a page counts as one that was there all along. */
  #isOut(page: PageName): void {
    this.#came.delete(page);
    this.#late.delete(page);
  }

  /** Says whether anything has come since this was last asked. */
  takeNews(): boolean {
    const had = this.#hasNews;
    this.#hasNews = false;
    return had;
  }

  /** How much is held, by the role of the pages, counted as in `Places`. */
  get count(): Places {
    return {
      tiles: this.#tiles.size,
      pictures: this.#pictures.size,
      outsides: this.#outsides.size,
      heights: this.#heights.size,
      stays: this.#stays.size,
      specimens: this.#specimens.size,
      catalogues: this.#catalogues.size,
      directory: this.#directory.bytes,
    };
  }

  /** The outlines of a map, whole, from the lowest layer up. */
  outlines(page: PageName): readonly LayerOutlines[] | undefined {
    const held = this.#outsides.get(page);
    return held && 'layers' in held ? held.layers : undefined;
  }

  /** Which kinds of ground lay where on a globe. */
  knownGround(page: PageName): KnownOnPage | undefined {
    const held = this.#outsides.get(page);
    return held && 'known' in held ? held.known : undefined;
  }

  /**
   * Starts a picture. Nothing that it rests on goes out while it stands. A page that has just come and that it does not
   * show came in time. And once nothing in a picture is still coming out, all has come out in full.
   */
  start({ directory, pages, made }: RestsOn, isComingOut = false, stays: readonly StaysSeen[] = []): void {
    this.#gone.clear();
    this.#instead.clear();
    this.#made.clear();
    for (const [tile, page] of made ?? []) this.#made.set(tile, page);
    for (const { page, gone, instead = [] } of stays.flatMap(({ pages }) => pages)) {
      if (gone !== undefined) this.#gone.set(page, gone);
      // Where several stood in its place, it goes on from the one that has risen least.
      for (const missing of instead) {
        const other = this.#came.get(this.#instead.get(missing) ?? page) ?? Number.NEGATIVE_INFINITY;
        if ((this.#came.get(page) ?? Number.NEGATIVE_INFINITY) >= other) this.#instead.set(missing, page);
      }
    }
    const shown = new Set(isComingOut ? pages : []);
    for (const [page, came] of this.#came) {
      if (!isComingOut || (came === this.#now && !shown.has(page))) this.#isOut(page);
    }
    this.#directory.start(directory.map((address) => keyOf({ address })));
    const onGround = [this.#heights, this.#stays, this.#tiles, this.#pictures];
    for (const pool of [this.#outsides, this.#here, this.#specimens, this.#catalogues, ...onGround])
      pool.start(pages);
    const [looks, climates] = this.#gridsIn(pages);
    this.#looks?.show(looks);
    this.#climates?.show(climates);
  }

  /** The coarse looks in each of these pages that has any, and in the same way the maps of climates. */
  #gridsIn(pages: readonly PageName[]): readonly [looks: GridsOfPages, climates: GridsOfPages] {
    const [looks, climates] = [new Map<PageName, readonly Grid[]>(), new Map<PageName, readonly Grid[]>()];
    for (const page of pages) {
      const held = this.#outsides.get(page);
      if (held && 'grids' in held) looks.set(page, held.grids);
      if (held && 'climate' in held) climates.set(page, mapsOf(held.climate));
    }
    return [looks, climates];
  }

  /** Says of a page that a picture which lies ahead wants it. */
  use(key: string): void {
    for (const pool of this.#pools) pool.use(key);
  }

  has(key: string): boolean {
    if (key === this.#root) return this.#known !== undefined || this.#hasNoRoot;
    if (key === this.#times) return this.#happened !== undefined;
    return this.#pools.some((pool) => pool.has(key));
  }

  hasPlaceFor(key: string, wanted: Wanted): boolean {
    if ('address' in wanted) return key === this.#root || this.#directory.hasPlaceFor(key);
    const { holds = 'tile' } = wanted;
    const inPage = {
      outsides: this.#outsides,
      looks: this.#outsides,
      outlines: this.#outsides,
      climate: this.#outsides,
      'known ground': this.#outsides,
      typical: this.#outsides,
      here: this.#here,
      specimen: this.#specimens,
      catalogue: this.#catalogues,
    };
    if (holds in inPage) return inPage[holds as keyof typeof inPage].hasPlaceFor(key);
    const { pool, heaviest } = {
      tile: { pool: this.#tiles, heaviest: NUMBERS_IN_TILE },
      heights: { pool: this.#heights, heaviest: NUMBERS_IN_TILE },
      picture: { pool: this.#pictures, heaviest: BYTES_ON_CHIP },
      stays: { pool: this.#stays, heaviest: HEAVIEST_STAYS },
    }[holds as Exclude<typeof holds, keyof typeof inPage>];
    if (!this.#onChip && this.#waiting + heaviest > (this.places.waiting ?? WAITING)) return false;
    return pool.hasPlaceFor(key);
  }

  /** Says how many bytes went to the chip. */
  letIn(key: string, wanted: Wanted, page: CookedPage): number {
    // The loader takes a page of the directory in without asking first.
    if (this.has(key) || !this.hasPlaceFor(key, wanted)) return 0;
    this.#hasNews = true;
    if ('entries' in page) {
      if ('address' in wanted) this.#letInDirectory(wanted.address, page);
      this.#doubtNothing();
      return 0;
    }
    // It goes to the chip once a picture shows it.
    if ('specimen' in page) {
      this.#specimens.letIn(key, page);
      return 0;
    }
    if ('here' in page) {
      this.#here.letIn(key, page.here);
      return 0;
    }
    if (['grid', 'picture', 'stays', 'climate', 'lights'].some((sort) => sort in page)) this.#comesNow(key);
    // So do these. But they come out over what a picture showed in their place, as a tile does.
    if ('lights' in page) {
      this.#catalogues.letIn(key, page);
      return 0;
    }
    if ('grid' in page) this.#letInTile(key, page.grid);
    else if ('picture' in page) this.#letInPicture(key, page.picture);
    else if ('numbers' in page) this.#letInHeights(key, page.header, page.numbers);
    else if ('stays' in page) {
      this.#letInStays(key, page);
      const { header, stays } = page;
      // Nobody makes the forms where nobody hears of them.
      this.#onStays?.({
        page: key,
        header,
        stays,
        forms: this.#deferForms ? [] : formsOf(header, stays),
      });
    } else {
      const out = this.#outsides.letIn(key, page);
      if (out && 'children' in out) this.#forget(outsidesOn(out.children));
      if ('children' in page) this.#note({ outsides: key }, outsidesOn(page.children));
      this.#doubtNothing();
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

  #letInPicture(page: PageName, picture: Picture): void {
    const waits = this.#usesChip && !this.#onChip ? picture : undefined;
    const out = this.#pictures.letIn(page, { waits })?.waits;
    this.#changedPlaces(waits ? partsOf(waits) : [], out ? partsOf(out) : []);
    const slot = this.#pictures.slotOf(page);
    const pools = this.#onChip?.pictures;
    if (slot === undefined || !pools) return;
    pools.colour.write(slot, picture.colour);
    pools.ground.write(slot, picture.ground);
    if (picture.times || !this.#unchanging.has(slot))
      pools.times.write(slot, picture.times ?? NOTHING_CHANGES);
    if (picture.times) this.#unchanging.delete(slot);
    else this.#unchanging.add(slot);
  }

  /** They stay here as well, because the brain asks how high the ground lies under the middle of a picture. */
  #letInHeights(page: PageName, header: HeldHeights['header'], numbers: Uint16Array<ArrayBuffer>): void {
    const waits = this.#usesChip && !this.#onChip ? numbers : undefined;
    const most = numbers.reduce((most, number) => Math.max(most, number), 0);
    const out = this.#heights.letIn(page, { header, most, numbers, waits });
    this.#changedPlaces(waits ? [waits] : [], out?.waits ? [out.waits] : []);
    const slot = this.#heights.slotOf(page);
    if (slot !== undefined) this.#onChip?.heights.write(slot, numbers);
  }

  /** Its table and its shapes stay here for the brain, and how many faces it has. The faces themselves do not. */
  #letInStays(page: PageName, content: StaysPage): void {
    const { header, stays, buildings, cover: layers, crowds, reaches } = content;
    const { dates, table } = stays;
    const { seen, many: all, onRoofs, high } = buildings;
    const faces = { seen, all, onRoofs, high };
    const cover = { behind: all, layers };
    const waits = this.#usesChip && !this.#onChip ? content : undefined;
    const held: HeldStays = {
      page,
      header,
      stays: { dates, table },
      far: reaches.far,
      high: reaches.high,
      shapeOf: shapesOf(stays, reaches),
      faces,
      cover,
      crowds,
      waits,
    };
    const gone = this.#stays.letIn(page, held, piecesFor(buildings.faces));
    this.#changedPlaces(
      waits ? forTheChip(waits) : [],
      gone.flatMap((out) => (out.waits ? forTheChip(out.waits) : [])),
    );
    for (const out of gone) this.#onStays?.({ evicted: out.page });
    const stand = this.#stays.standOf(page);
    if (!stand || !this.#onChip) return;
    this.#onChip.stays.write(stand.slot, table);
    this.#onChip.faces.write(stand.first, buildings.faces);
    if (buildings.solids.length > 0) this.#onChip.solids.write(stand.slot, buildings.solids);
  }

  /** Counts what waits for a chip, as one page has come in and another has gone out for it. */
  #changedPlaces(comes: readonly ArrayBufferView[], goes: readonly ArrayBufferView[]): void {
    const bytesOf = (some: typeof comes) => some.reduce((sum, { byteLength }) => sum + byteLength, 0);
    this.#waiting += bytesOf(comes) - bytesOf(goes);
  }

  nothingAt(key: string, address: PageAddress): boolean {
    if (this.#known && isNamed(this.#known, address)) return false;
    this.#hasNews = true;
    const nothingAt = address;
    if (key === this.#root) this.#hasNoRoot = true;
    else if (key === this.#times) this.#happened = [];
    else if (address.holds === 'thing') this.#hold(address, { thing: 'none', nothingAt }, NOTHING);
    // Where the cook writes no page for some tiles, each looks like the tile over it. An empty page says so.
    else if (address.holds === 'tiles') this.#hold(address, { tiles: [], nothingAt }, NOTHING);
    else if (address.holds === 'lives') this.#hold(address, { lives: 'none', nothingAt }, NOTHING);
    else if (address.holds === 'names') this.#hold(address, { names: NO_NAMES, nothingAt }, NOTHING);
    else this.#hold(address, { other: [], nothingAt }, NOTHING);
    return true;
  }

  /** Lets go of each "nothing" that a page which has come since says is not so. That page is then asked for again. */
  #doubtNothing(): void {
    for (const [key, page] of this.#directory.all) {
      if (page.nothingAt && this.#known && isNamed(this.#known, page.nothingAt)) this.#directory.drop(key);
    }
  }

  #letInDirectory(address: PageAddress, { entries, size }: CookedDirectory): void {
    const { holds } = address;
    const bytes = AS_OBJECTS * size;
    if (keyOf({ address }) === this.#times) {
      this.#happened = (entries as readonly Piece<TimeEntry, ExactDate>[]).flatMap(({ entries }) => entries);
    } else if (holds === 'root') {
      const [root] = entries as readonly RootEntry[];
      if (root) this.#openWith(root);
    } else if (holds === 'thing') {
      const [thing] = entries as readonly ThingEntry[];
      if (thing) this.#hold(address, { thing }, bytes);
    } else if (holds === 'lives') {
      const [lives] = entries as readonly LivesEntry[];
      if (lives) this.#hold(address, { lives }, bytes);
    } else if (holds === 'tiles') this.#hold(address, { tiles: entries as readonly TileEntry[] }, bytes);
    else if (holds === 'material') this.#hold(address, { material: entries as readonly WayDown[] }, bytes);
    else if (holds === 'names') {
      const [names = NO_NAMES] = entries as readonly Piece<NameEntry, string>[];
      this.#hold(address, { names }, bytes);
    } else this.#hold(address, { other: entries }, bytes);
  }

  #hold(directory: PageAddress, said: Said, bytes: number): void {
    const key = keyOf({ address: directory });
    for (const out of this.#directory.letIn(key, said, bytes)) this.#forget(outsidesIn(out));
    if (this.#directory.has(key)) this.#note({ directory }, outsidesIn(said));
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
      looks: (name) => {
        const page = this.#outsides.get(name);
        return page && 'looks' in page ? page.looks : undefined;
      },
      climate: (name) => {
        const page = this.#outsides.get(name);
        return page && 'climate' in page ? page.climate : undefined;
      },
      knownGround: (name) => this.knownGround(name),
      outlines: (name) => this.outlines(name),
      farmed: (name) => {
        const page = this.#outsides.get(name);
        return page && 'typical' in page ? page.typical.land?.farmed : undefined;
      },
      streetNet: (name, town, climate, day, reach) => {
        const page = this.#outsides.get(name);
        if (!page || !('typical' in page) || !page.typical.towns) return;
        return streetNetOf(page.typical.towns, town, climate, page.header, day, reach);
      },
      typical: (name) => {
        const page = this.#outsides.get(name);
        return page && 'typical' in page ? page.header : undefined;
      },
      here: (name) => this.#here.get(name),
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
      material: (part) => {
        const page = said({ holds: 'material', part });
        return page && 'material' in page ? page.material : undefined;
      },
      names: (piece) => {
        const page = said({ holds: 'names', piece });
        return page && 'names' in page ? page.names : undefined;
      },
      isHeld: (page) => {
        const pools = [this.#tiles, this.#pictures, this.#specimens, this.#catalogues];
        return pools.some((pool) => pool.has(page));
      },
      late: this.#late,
      gone: this.#gone,
      made: this.#made,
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

/** The room for what stands on the ground. Each page has a slot for its table, and pieces of a shelf for its faces. */
function roomForStays({ stays }: Places): PiecedPool<HeldStays> {
  return new PiecedPool({ slots: stays, ...ROOM_FOR_FACES });
}
