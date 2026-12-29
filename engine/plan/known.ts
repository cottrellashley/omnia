import type { ClimateHeld } from '../../contract/climate-page.ts';
import type { NameEntry, Piece, ThingEntry, TileEntry } from '../../contract/directory.ts';
import type { KnownOnPage } from '../../contract/known-ground.ts';
import type { LivesEntry, Stays } from '../../contract/lives.ts';
import type { HereMade } from '../../contract/made.ts';
import type { Id } from '../../contract/names.ts';
import type { LayerOutlines } from '../../contract/outlines.ts';
import type { Child, LookEntry, Outside } from '../../contract/outside.ts';
import type {
  HeightsHeader,
  PageAddress,
  PageName,
  StaysHeader,
  TypicalHeader,
} from '../../contract/pages.ts';
import type { Carrier } from '../../contract/places.ts';
import type { Release } from '../../contract/release.ts';
import type { Settled } from '../../contract/settled.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { WayDown } from '../../contract/way-down.ts';
import type { StreetNet } from './plan.ts';
import type { ShapeOnGround } from './shapes.ts';

/** A page that says what is there: that of a thing in the directory, or the one with all that lies in a thing. */
export type PageOfThings = { readonly directory: PageAddress } | { readonly outsides: PageName };

/** What the brain has to know of a page with some of what stands on the ground. Its faces and its rows lie on the chip. */
export interface StaysHeld {
  readonly header: Pick<StaysHeader, 'base' | 'entries'>;
  readonly stays: Pick<Stays, 'dates' | 'table'>;
  /** For each row of its table how far the furthest part of that stay lies from its place, along the ground, in metres. */
  readonly far: Float32Array<ArrayBuffer>;
  /** And how high it reaches over that place at most. What only covers the ground has 0. */
  readonly high: Float32Array<ArrayBuffer>;
  /**
   * What stands in a row, for whoever asks what a line meets there. A page has hundreds of rows and a line comes near a few
   * of them, so each is unpacked when it is first asked about.
   */
  shapeOf(row: number): ShapeOnGround | undefined;
}

/** What the brain has to know of a page with the heights of a tile. */
export interface HeightsHeld {
  readonly header: Pick<HeightsHeader, 'step' | 'lowest'>;
  /** The largest number on it. */
  readonly most: number;
  /** All of them, as `contract/heights.ts` has them. The chip has the same. */
  readonly numbers: Uint16Array<ArrayBuffer>;
}

/**
 * What the brain may ask of the block. The loader answers, and a test answers from a world directly.
 *
 * Every question is answered at once, from what is held. `undefined` says that the page with the answer is not here, and
 * the plan then says which page that is.
 *
 * The answers hold still while a plan is made. Between two plans a page may come or go, and what it says never changes,
 * so the same question gets the same record for as long as its page is held. The brain keeps what it has worked out from
 * a record beside that record.
 */
export interface Known {
  readonly release: Omit<Release, 'clocks'>;
  /** What the directory says of a thing, or `none` where the release holds no such thing. */
  thing(id: Id): ThingEntry | 'none' | undefined;
  /** A thing from outside, out of any page that is held: that of its parent, or that of a thing whose way it is on. */
  outside(id: Id): Outside | undefined;
  /** The page that this answer is read from. A plan that is made from it names it, so that it does not go out. */
  outsideFrom(id: Id): PageOfThings | undefined;
  /** All that lies directly in a thing, out of the page that the outside of that thing names. */
  children(inside: PageName): readonly Child[] | undefined;
  /** The coarse looks of a map on some of its dates, out of a page that its parent names for them. */
  looks(page: PageName): readonly LookEntry[] | undefined;
  /** How warm and how wet a globe is on all dates, out of the page that its outside names. */
  climate(page: PageName): ClimateHeld | undefined;
  /** Which kinds of ground lay where on a globe, and its towns, out of the page that its outside names. */
  knownGround(page: PageName): KnownOnPage | undefined;
  /** The outlines of a map, whole, from the lowest layer up, out of a page that it names. */
  outlines(page: PageName): readonly LayerOutlines[] | undefined;
  /** What has to be known of the rules for all ground of a globe that nobody has described, out of the page with them. */
  typical(page: PageName): TypicalHeader | undefined;
  /** Name of the farmed fraction, from that same page's rules for villages. */
  farmed?(page: PageName): string | undefined;
  /** The net laid out by a town's rules before the picture asks for individual blocks. */
  streetNet?(
    page: PageName,
    town: Settled,
    climate: ClimateHeld | undefined,
    day: number,
    reach: number,
  ): StreetNet | undefined;
  /** What is there on a piece of such ground, out of a page that was made for it. */
  here(page: PageName): HereMade | undefined;
  /**
   * What the directory says of the tiles of a map: all that the page over one tile says, by `tileOver`. Where the map is
   * cut by date, `piece` says which piece of the dates that page speaks of, by `pieceAt`.
   */
  tiles(of: Id, map: string, over: Tile, piece?: number): readonly TileEntry[] | undefined;
  /**
   * What the directory says of all that stands on a plate, in a tile and in a piece of the dates, or `none` where it has
   * no page for that. `contract/lives.ts` says what holds there then.
   */
  lives(of: Id, plate: Carrier, tile: Tile, piece: number): LivesEntry | 'none' | undefined;
  /** A page with some of what stands on the ground. */
  stays(page: PageName): StaysHeld | undefined;
  /** A page with the heights of a tile. */
  heights(page: PageName): HeightsHeld | undefined;
  /**
   * What the directory says of a material that some thing is made of: the way down from each of its states, in their order.
   */
  material(name: string): readonly WayDown[] | undefined;
  /** A piece of the index of names, counted from 0. */
  names(piece: number): Piece<NameEntry, string> | undefined;
  /**
   * Whether the page of a tile, that of a sample of matter, or that of a catalogue is held, so that the chip can read it in
   * this picture.
   */
  isHeld(page: PageName): boolean;
  /**
   * The pages of tiles, those of what stands on the ground, and those of catalogues that a picture has had to do without
   * and that have only just come, each with the seconds that have gone by since then. Such a tile comes out over what was
   * drawn in its place, as do the lights of such a catalogue, and such a house rises out of the ground. All others were
   * there all along.
   */
  readonly late?: ReadonlyMap<PageName, number>;
  /** How far whatever stands in for others had gone in the picture before, by the page that it lies in. */
  readonly gone?: ReadonlyMap<PageName, number>;
  /**
   * Of the ground that is made by rules: the page that the picture before showed for each tile, as `RestsOn.made` has it.
   * It stands in for the one that is asked for now, until that has been made.
   */
  readonly made?: ReadonlyMap<string, PageName>;
}
