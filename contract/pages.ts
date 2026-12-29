import type { CellsAcross } from './known-ground.ts';
import { type Id, id } from './names.ts';
import type { HeightsLevels, OfOneColour, Substance } from './outside.ts';
import {
  andThen,
  list,
  name,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  under,
  words,
} from './reading.ts';
import { type Tile, tile } from './tiles.ts';
import type { ExactDate } from './time/dates.ts';
import { exactDate } from './time/exact.ts';

/*
 * There are two sorts of page, and each is one file.
 *
 * A page of content is named by the hash of what it holds. It never changes, and it is checked against its name.
 *
 * A page of the directory says which pages of content there are, and from when to when each serves. It is named by the
 * hash of its address: the release, and what it speaks of. Whoever knows what to look up can work out where it lies, so
 * no page has to list all the others, and the root of a release stays small however much is in the block.
 *
 * Every page begins with a head, which says what the page is. `page-file.ts` says how a page is laid out in its file.
 */

/** The version of the contract that this code speaks. A page of another version is refused, and never guessed at. */
export const VERSION = 0;

/** The name of a page, which says where it lies: a hash of 128 bits, in 32 digits. */
export type PageName = string;

export const pageName: Reader<PageName> = words(
  'the hash of the page, as 32 digits from 0 to 9 and a to f',
  /^[\da-f]{32}$/,
);

export const count = number(
  'a whole number, 0 or more',
  (count) => Number.isSafeInteger(count) && count >= 0,
);

const version: Reader<typeof VERSION> = (given) => {
  if (given.value === VERSION) return VERSION;
  return refuse(given, `This code reads version ${VERSION} of the contract. Cook the page again.`);
};

/** What stands at the head of a page of content. */
export type ContentHeader =
  | TileHeader
  | HeightsHeader
  | PictureHeader
  | OutsidesHeader
  | LooksHeader
  | OutlinesHeader
  | ClimateHeader
  | KnownGroundHeader
  | StaysHeader
  | SpecimenHeader
  | CatalogueHeader
  | TypicalHeader;

/**
 * The head of a page that holds one tile of one layer, as it is at one date. The page does not say when that is. The
 * directory does, because one page can serve more than one stretch of dates.
 */
export interface TileHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'tile';
  /** The thing that it belongs to. */
  readonly of: Id;
  /** The map of that thing, by its name, and what the tile is cut from: a layer, and the plate that carries its outlines. */
  readonly part: string;
  readonly layer: string;
  readonly plate?: string;
  readonly tile: Tile;
}

/**
 * The head of a page that says how high the ground lies under one tile. `heights.ts` says how such a page is read. The
 * directory names it as it names the tiles of the cover of that ground, under the layer `heights`.
 */
export interface HeightsHeader extends Omit<TileHeader, 'holds' | 'layer'> {
  readonly holds: 'heights';
  /** The length of a step of height, in metres. */
  readonly step: number;
  /** The lowest height, in steps over the ball. It is less than 0 where the ground lies under it. */
  readonly lowest: number;
}

/**
 * The head of a page that holds one tile of the picture under the layers of a map. `pictures.ts` says how such a page is
 * read. The directory names it as it names the tiles of those layers, under the layer `picture`.
 */
export interface PictureHeader extends Omit<TileHeader, 'holds' | 'layer' | 'plate'> {
  readonly holds: 'picture';
}

/** The head of a page that holds the outsides of everything that lies directly in a thing. */
export interface OutsidesHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'outsides';
  readonly of: Id;
  /** How many children there are. */
  readonly entries: number;
  /** How many grids of their coarse looks follow. */
  readonly grids: number;
}

/**
 * The head of a page that holds the coarse look of a map for a stretch of dates. The page of what its thing lies in names
 * it, and gives those dates. `looks.ts` says when there are such pages.
 */
export interface LooksHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'looks';
  readonly of: Id;
  readonly part: string;
  /** How many faces of its layers there are. */
  readonly entries: number;
  /** How many grids follow. */
  readonly grids: number;
}

/**
 * The head of a page that holds the outlines of a map, whole, in all its layers that move and are always shown. It holds
 * them for a stretch of dates, which the outside of the map gives.
 */
export interface OutlinesHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'outlines';
  readonly of: Id;
  readonly part: string;
  /** How many layers there are. */
  readonly entries: number;
}

/** The head of a page that holds the climate of a globe on all dates. `climate-page.ts` says how. */
export interface ClimateHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'climate';
  readonly of: Id;
  /** How many maps there are. */
  readonly entries: number;
}

/** The head of a page that says which kinds of ground lay where on a globe, for all dates. `known-ground.ts` says how. */
export interface KnownGroundHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'known ground';
  readonly of: Id;
  /** How many cells lie across its maps. */
  readonly across: CellsAcross;
}

/** The head of a page that holds some of what stands on the ground, each with its years. `lives.ts` says how. */
export interface StaysHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'stays';
  /** The body that they stand on, and the plate that carries them, or `none`. */
  readonly of: Id;
  readonly plate: string;
  /** A tile that all of them stand in, and that their places are counted in. */
  readonly tile: Tile;
  /** How many stays there are. */
  readonly entries: number;
  /** How many dates they name, and the day of the first. */
  readonly dates: number;
  readonly first: number;
  /** The height that the heights of the ground under them count from, in whole metres above the ball of the body. */
  readonly base: number;
  /** The pages of the models that they are copies of. */
  readonly models: readonly PageName[];
  /** How many of them are one of several stays that tell of one thing. Left out where none is. */
  readonly wholes?: number;
  /** Which things of the tree some of them are. Left out where none is one, as in most pages. */
  readonly things?: readonly StayOfThing[];
  /** How many bytes their own shapes take. */
  readonly shapes: number;
}

/** Which thing a stay is: its place in the table of its page, counted from 0, and the id of the thing. */
export interface StayOfThing {
  readonly row: number;
  readonly id: Id;
}

/** The head of a page that holds a specimen. `specimen-page.ts` says how. */
export interface SpecimenHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'specimen';
  readonly of: Id;
  /** How many of each there are: forms, flat sides, copies, grains, and cells of the block that the grains fill. */
  readonly forms: number;
  readonly sides: number;
  readonly copies: number;
  readonly grains: number;
  readonly cells: number;
}

/** The head of a page that holds the lights of a catalogue. `catalogue-page.ts` says how. */
export interface CatalogueHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'catalogue';
  /** The thing that they lie round. */
  readonly of: Id;
  /** How many lights there are. */
  readonly entries: number;
}

/**
 * The head of a page with the rules for all ground of a globe that nobody has described. It says all that has to be known to
 * ask for the pages that are made from them (`made.ts`).
 */
export interface TypicalHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'typical';
  readonly of: Id;
  /** The radius of the globe in metres. */
  readonly radius: number;
  /** A date that lies before all such ground. */
  readonly since: ExactDate;
  /** The dates on which the rules change, in order: something that they tell of begins or ends there. */
  readonly steps: readonly ExactDate[];
  /** The layers of its maps that say what is there, by their names. */
  readonly layers: readonly string[];
  /** The day on which the year 0 begins, as exact dates count them. Its towns and its fields are told in years. */
  readonly zero: number;
  readonly heights: HeightsLevels;
  /** Under which levels its covers are told, and what stands on it is kept, each from the coarsest on. */
  readonly levels: Readonly<Record<'covers' | 'crowds' | 'houses', readonly TypicalSet[]>>;
  /** What each of its covers is made of, in the order of the rules. `coverOfLayer` finds the one that a layer shows. */
  readonly covers: readonly Substance[];
  /** What the parts of all that stands on it are made of, such as the leaves of a tree. */
  readonly parts: readonly PartOnPage[];
  /** What the houses of its towns are made of. Left out where it has none. */
  readonly built?: BuiltOnPage;
}

/** What walls and roofs are made of, as `BuiltOutside` says it, each by the name that the kit has for its look. */
export interface BuiltOnPage {
  readonly walls: readonly PartOnPage[];
  readonly roofs: readonly PartOnPage[];
  /** Those that a dye gives away, as `byColour` there. */
  readonly dyed: readonly OfOneColour[];
}

export interface PartOnPage extends Substance {
  readonly name: string;
}

/** The head of a page that says what is there on a piece of a globe (`made.ts`). It is made by the visitor's machine alone. */
export interface HereHeader {
  readonly contract: typeof VERSION;
  readonly holds: 'here';
  readonly of: Id;
  readonly tile: Tile;
}

/** What of such a ground is kept under the tiles of one level. */
export interface TypicalSet {
  readonly level: number;
  /** The size in metres of the largest of it, and how far any of it reaches out of its tile. */
  readonly largest: number;
  readonly reach: number;
  /** Said of what stands in for others that are kept as so many metres large, as a page of the directory says it. */
  readonly for?: number;
}

const contentSort = oneOf(
  'tile',
  'heights',
  'picture',
  'outsides',
  'looks',
  'outlines',
  'climate',
  'known ground',
  'stays',
  'specimen',
  'catalogue',
  'typical',
);

const tileHeader = record<TileHeader>({
  contract: version,
  holds: oneOf('tile'),
  of: id,
  part: name,
  layer: name,
  plate: optional(name),
  tile,
});

const heightsHeader = record<HeightsHeader>({
  contract: version,
  holds: oneOf('heights'),
  of: id,
  part: name,
  plate: optional(name),
  tile,
  step: number('metres, more than 0', (length) => length > 0),
  lowest: number('a whole number of steps', Number.isSafeInteger),
});

const pictureHeader = record<PictureHeader>({
  contract: version,
  holds: oneOf('picture'),
  of: id,
  part: name,
  tile,
});

const outsidesHeader = record<OutsidesHeader>({
  contract: version,
  holds: oneOf('outsides'),
  of: id,
  entries: count,
  grids: count,
});

const looksHeader = record<LooksHeader>({
  contract: version,
  holds: oneOf('looks'),
  of: id,
  part: name,
  entries: count,
  grids: count,
});

const outlinesHeader = record<OutlinesHeader>({
  contract: version,
  holds: oneOf('outlines'),
  of: id,
  part: name,
  entries: count,
});

const climateHeader = record<ClimateHeader>({
  contract: version,
  holds: oneOf('climate'),
  of: id,
  entries: count,
});

const knownGroundHeader = record<KnownGroundHeader>({
  contract: version,
  holds: oneOf('known ground'),
  of: id,
  across: record<CellsAcross>({ kinds: count, used: count, climate: count }),
});

const stayOfThing = record<StayOfThing>({ row: count, id });

const staysHeader = record<StaysHeader>({
  contract: version,
  holds: oneOf('stays'),
  of: id,
  plate: name,
  tile,
  entries: count,
  dates: count,
  first: number('a whole number of days', Number.isSafeInteger),
  base: number('a whole number of metres', Number.isSafeInteger),
  models: list(pageName, 0),
  wholes: optional(count),
  things: optional(list(stayOfThing)),
  shapes: count,
});

const specimenHeader = record<SpecimenHeader>({
  contract: version,
  holds: oneOf('specimen'),
  of: id,
  forms: count,
  sides: count,
  copies: count,
  grains: count,
  cells: count,
});

const catalogueHeader = record<CatalogueHeader>({
  contract: version,
  holds: oneOf('catalogue'),
  of: id,
  entries: count,
});

// The head of a page is written as it stands, so a name of two words has no space there.
const typicalSet = record<TypicalSet>({
  level: count,
  largest: number('metres, more than 0', (length) => length > 0),
  reach: number('metres, 0 or more', (length) => length >= 0),
  for: optional(number('metres, more than 0', (length) => length > 0)),
});

const partOnPage = record<PartOnPage>({ name, material: name, state: optional(name) });

const ofOneColour: Reader<OfOneColour> = andThen(
  record<Substance & { readonly walls?: string; readonly roof?: string; readonly dye: number }>({
    walls: optional(name),
    roof: optional(name),
    dye: count,
    material: name,
    state: optional(name),
  }),
  ({ walls, roof, ...of }, given) => {
    if (walls !== undefined && roof === undefined) return { walls, ...of };
    if (roof !== undefined && walls === undefined) return { roof, ...of };
    return refuse(given, 'Give the look of a wall in "walls", or that of a roof in "roof".');
  },
);

const typicalHeader = record<TypicalHeader>({
  contract: version,
  holds: oneOf('typical'),
  of: id,
  radius: number('metres, more than 0', (length) => length > 0),
  since: exactDate,
  steps: list(exactDate, 0),
  layers: list(name, 0),
  zero: number('a whole day', Number.isSafeInteger),
  heights: record<HeightsLevels>({
    coarsest: count,
    finest: count,
    lowest: number('metres', Number.isFinite),
    highest: number('metres', Number.isFinite),
  }),
  levels: record<TypicalHeader['levels']>({
    covers: list(typicalSet, 0),
    crowds: list(typicalSet, 0),
    houses: list(typicalSet, 0),
  }),
  covers: list(record<Substance>({ material: name, state: optional(name) }), 0),
  parts: list(partOnPage, 0),
  built: optional(
    record<BuiltOnPage>({
      walls: list(partOnPage, 0),
      roofs: list(partOnPage, 0),
      dyed: list(ofOneColour, 0),
    }),
  ),
});

const contentHeaders = {
  tile: tileHeader,
  heights: heightsHeader,
  picture: pictureHeader,
  outsides: outsidesHeader,
  looks: looksHeader,
  outlines: outlinesHeader,
  climate: climateHeader,
  'known ground': knownGroundHeader,
  stays: staysHeader,
  specimen: specimenHeader,
  catalogue: catalogueHeader,
  typical: typicalHeader,
};

export const contentHeader: Reader<ContentHeader> = inThisVersion((given) => {
  return contentHeaders[contentSort(under(given, 'holds'))](given);
});

/** What a page of the directory speaks of. Its name follows from this alone. */
export interface PageAddress {
  readonly release: string;
  /**
   * The root of the release, one thing in the tree, the tiles of a map, what stands on the ground, what the zoom has to
   * show of one thing, the way down into a material, or a piece of one of the two indexes, which are of times and of
   * names.
   */
  readonly holds: 'root' | 'thing' | 'tiles' | 'lives' | 'cover' | 'material' | 'times' | 'names';
  readonly of?: Id;
  /** The map that the tiles are of, the plate that carries what stands on the ground, or the material by its name. */
  readonly part?: string;
  /** For tiles and for what stands on the ground, the tile that stands over all that the page speaks of. */
  readonly tile?: Tile;
  /** Which piece of an index, or of the dates of a map or of what stands on the ground, counted from 0. */
  readonly piece?: number;
}

const pageAddress = record<PageAddress>({
  release: name,
  holds: oneOf('root', 'thing', 'tiles', 'lives', 'cover', 'material', 'times', 'names'),
  of: optional(id),
  part: optional(name),
  tile: optional(tile),
  piece: optional(count),
});

/** What stands at the head of a page of the directory. It proves that an answer is what was asked for, and all of it. */
export interface DirectoryHeader {
  readonly contract: typeof VERSION;
  readonly address: PageAddress;
  /** The hash of everything that follows the head. */
  readonly hash: PageName;
  /** How many entries follow. */
  readonly entries: number;
}

export const directoryHeader: Reader<DirectoryHeader> = inThisVersion(
  record<DirectoryHeader>({ contract: version, address: pageAddress, hash: pageName, entries: count }),
);

/**
 * Reads the version of a head before anything else in it. In another version the same words may mean something else, so
 * nothing of such a page is looked at, and no other fault in it is told.
 */
function inThisVersion<Header>(reader: Reader<Header>): Reader<Header> {
  return (given) => {
    if (typeof given.value !== 'object' || given.value === null) {
      refuse(given, 'Give a record that says which version of the "contract" it speaks.');
    }
    version(under(given, 'contract'));
    return reader(given);
  };
}

/** The name of the page that lies at an address. */
export function nameAt({
  release,
  holds,
  of = '',
  part = '',
  tile,
  piece = 0,
}: PageAddress): Promise<PageName> {
  const place = tile ? [tile.face, tile.level, tile.x, tile.y] : [];
  return hashOf(new TextEncoder().encode(JSON.stringify([release, holds, of, part, place, piece])));
}

/**
 * How many bytes of a hash are kept. Names are most of what the directory holds, and they do not pack. The chance that
 * two of a million million pages share a name of this length is about one in 10 ** 15.
 */
const HASH_BYTES = 16;

/** The hash of some bytes: the first half of their SHA-256. */
export async function hashOf(bytes: Uint8Array<ArrayBuffer>): Promise<PageName> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes), 0, HASH_BYTES);
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** A page of the directory speaks of the tiles that lie so many levels below its own. */
const LEVELS_BELOW = 2;

/**
 * The tile whose page of the directory speaks of this one, which lies two levels above it. Nothing lies above a whole
 * face, so the page of a face speaks of the face and of its quarters too.
 *
 * The page of a face is always there. Any other is there only where some layer has a grid on a tile of the level between.
 * Where it is not, each tile that it would speak of looks like the tile over it, and what stands of that one holds for it.
 * A page that is there tells every layer of each of its tiles, so whoever holds it needs no other to read it.
 */
export function tileOver({ face, level, x, y }: Tile): Tile {
  const up = Math.min(level, LEVELS_BELOW);
  return { face, level: level - up, x: x >> up, y: y >> up };
}

/** All the tiles that the page of the directory for a tile speaks of, from the coarsest to the finest. */
export function tilesUnder({ face, level, x, y }: Tile): Tile[] {
  const levels = Array.from({ length: LEVELS_BELOW + 1 }, (_, below) => below);
  return levels.slice(level === 0 ? 0 : LEVELS_BELOW).flatMap((below) => {
    const across = 2 ** below;
    return Array.from({ length: across * across }, (_, at) => ({
      face,
      level: level + below,
      x: x * across + (at % across),
      y: y * across + Math.floor(at / across),
    }));
  });
}

/** A page of content, and how many bytes come over the line for it. */
export interface PageLink {
  readonly page: PageName;
  readonly bytes: number;
}

export const pageLink = record<PageLink>({ page: pageName, bytes: count });
