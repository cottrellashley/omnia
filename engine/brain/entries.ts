import type { TileEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { MapOutside } from '../../contract/outside.ts';
import { type PageAddress, tileOver } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import { pieceAt } from '../../contract/tiles-by-date.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Known } from '../plan/known.ts';
import { cutAt } from './cuts.ts';

/*
 * What the directory says of the tiles of a map.
 *
 * The page of a tile lies two levels above it. It tells every layer of each of its tiles. Where no layer has a grid on
 * the level between, there is no page, and each of its tiles looks like the tile over it. `contract/pages.ts` has the rule.
 *
 * It is asked for every tile of every layer in every picture, so what a page says is sorted once, beside that page.
 */

/** What a page says of one tile, in one layer or of what one plate carries in it. */
export interface OfTile {
  /** What it shows at which dates, by level in time. A level that is left out says the same as the next finer one. */
  readonly entries: readonly TileEntry[];
  /** Whether a grid is named on any date. Where none is, every tile that lies in this one looks like it. */
  readonly isCut: boolean;
}

/** What the directory says of a tile, as far as it is held. */
export interface Said {
  /** What stands for it. Without it, the layer shows nothing there. */
  readonly of?: OfTile;
  /** The tile over it that this is said of, where a picture has none of its own there. */
  readonly from?: Tile;
  /** The pages that may say more and are not held, the coarsest first. While there are any, that is not all. */
  readonly missing: readonly PageAddress[];
}

const NONE: readonly PageAddress[] = [];

const NOTHING_THERE: Said = { missing: NONE };

/** For each layer, the tiles of a page by their place in it. */
type Sorted = ReadonlyMap<string, readonly (Said | undefined)[]>;

const SORTED = new WeakMap<readonly TileEntry[], Sorted>();

function sorted(entries: readonly TileEntry[]): Sorted {
  const known = SORTED.get(entries);
  if (known) return known;
  const layers = new Map<string, (Said | undefined)[]>();
  for (const entry of entries) {
    const key = layerKey(entry.layer, entry.plate);
    const tiles = layers.get(key) ?? [];
    layers.set(key, tiles);
    const at = placeInPage(entry.tile);
    const { entries = [], isCut = false } = tiles[at]?.of ?? {};
    const of = {
      entries: [...entries, entry].sort((a, b) => a.halved - b.halved),
      isCut: isCut || entry.cuts.some((cut) => 'page' in cut),
    };
    tiles[at] = { of, missing: NONE };
  }
  SORTED.set(entries, layers);
  return layers;
}

/** Whether a page says of a tile that any layer has a grid on it. Then there is more to say of its quarters. */
export function isCutIn(entries: readonly TileEntry[], tile: Tile): boolean {
  const place = placeInPage(tile);
  return [...sorted(entries).values()].some((tiles) => tiles[place]?.of?.isCut);
}

/** What tells the layers of a map apart, and what each plate carries in them. No name holds a line break. */
function layerKey(layer: string, plate = ''): string {
  return `${layer}\n${plate}`;
}

/** How many tiles of the page of a face come before the first of each of its levels. */
const BEFORE = [0, 1, 5];

/** The place of a tile among those that its page speaks of. The page of a face speaks of three levels, and any other of one. */
function placeInPage({ level, x, y }: Tile): number {
  const deep = Math.min(level, BEFORE.length - 1);
  const last = (1 << deep) - 1;
  return (BEFORE[deep] ?? 0) + ((y & last) << deep) + (x & last);
}

/** The tile whose quarter a tile is. Those of level 0 have none. */
export function quarterOf({ face, level, x, y }: Tile): Tile | undefined {
  return level === 0 ? undefined : { face, level: level - 1, x: x >> 1, y: y >> 1 };
}

/** The tile of a coarser level that lies over a tile. At its own level that is the tile itself. */
export function overAt({ face, level, x, y }: Tile, coarser: number): Tile {
  const wider = 2 ** (level - coarser);
  return { face, level: coarser, x: Math.floor(x / wider), y: Math.floor(y / wider) };
}

/** One page of the directory, as a picture meets it. */
interface PageMet {
  readonly address: PageAddress;
  readonly over: Tile;
  readonly sorted: Sorted | undefined;
  isAsked: boolean;
}

/** What is said of the tiles of one layer, or of what one plate carries in it. */
export interface Says {
  /** The picture asks for the pages that say it. */
  ask(tile: Tile): Said;
  /** As far as it is held anyway. The picture asks for nothing. */
  look(tile: Tile): Said;
}

/** The directory of one map at one date, for one picture. It notes which pages the picture asks for. */
export interface Directory {
  /** On a tile that is not near what lies in the layer nothing shows. No page has to say so, and none is asked for. */
  tilesOf(layer: string, plate?: string, isNear?: (tile: Tile) => boolean): Says;
  /** The pages that were asked for: those that were read, or those that are not held. The coarsest comes first. */
  asked(isHeld: boolean): PageAddress[];
}

/**
 * A map with very many dates has pages for each piece of them. Every page that is asked for here is the one that speaks
 * of the date. Both the picture and the order of loading come here for it.
 */
export function directoryOf(
  known: Known,
  of: Id,
  map: Pick<MapOutside, 'name' | 'pieces'>,
  date: ExactDate,
): Directory {
  const { name: part } = map;
  /** The pages by the level of the tile that they are named by. */
  const pages: PageMet[][] = [];

  function pageOf(tile: Tile): PageMet {
    const over = tileOver(tile);
    const level = pages[over.level] ?? [];
    pages[over.level] = level;
    const met = level.find(({ over: { x, y, face } }) => x === over.x && y === over.y && face === over.face);
    if (met) return met;
    const piece = pieceAt(map, over, date);
    const entries = known.tiles(of, part, over, piece);
    const address: PageAddress = {
      release: known.release.name,
      holds: 'tiles',
      of,
      part,
      tile: over,
      ...(piece !== undefined && { piece }),
    };
    const page = { address, over, sorted: entries && sorted(entries), isAsked: false };
    level.push(page);
    return page;
  }

  function saidOf(tile: Tile, key: string, isAsked: boolean): Said {
    const page = pageOf(tile);
    const said = page.sorted?.get(key)?.[placeInPage(tile)];
    const over = quarterOf(tile);
    // A tile with a grid lies in tiles with grids, so nobody has to ask about those.
    const above = over && !said?.of?.isCut ? saidOf(over, key, isAsked) : undefined;
    // Where no grid is named over a tile, it looks like the tile over it. Its own page is not asked for, even if it is
    // held. So a settled picture rests on the same pages, whatever has come before.
    if (above?.missing.length === 0 && !above.of?.isCut) return above;
    page.isAsked ||= isAsked;
    if (!page.sorted) return { ...above, missing: withPage(above?.missing ?? NONE, page.address) };
    if (above && page.sorted.size === 0) return above;
    return said ?? NOTHING_THERE;
  }

  return {
    tilesOf(layer, plate, isNear = () => true) {
      const key = layerKey(layer, plate);
      return {
        ask: (tile) => (isNear(tile) ? saidOf(tile, key, true) : NOTHING_THERE),
        look: (tile) => (isNear(tile) ? saidOf(tile, key, false) : NOTHING_THERE),
      };
    },
    asked(isHeld) {
      const asked = pages
        .flat()
        .filter(({ isAsked, sorted }) => isAsked && (sorted !== undefined) === isHeld);
      return asked.map(({ address }) => address);
    },
  };
}

/** The coarsest levels share one page, which counts once. */
function withPage(pages: readonly PageAddress[], page: PageAddress): readonly PageAddress[] {
  return pages.at(-1) === page ? pages : [...pages, page];
}

/**
 * What is said of the tiles of a picture at a date. It is finer in some places than in others, and on some dates than on
 * others. So where it has no tile then, that is not because nothing is there, and the nearest tile over it that it has
 * shows in its place.
 */
export function saysOfPicture(says: Says, date: ExactDate): Says {
  const isThere = ({ of }: Said) => of?.isCut && !isEmptyAt(of, date);
  const climbing = (read: (tile: Tile) => Said) => {
    // Many tiles lie in one that stands for all of them.
    const known = new Map<string, Said>();
    const saidOf = (tile: Tile): Said => {
      const said = read(tile);
      const over = said.missing.length === 0 && !isThere(said) ? quarterOf(tile) : undefined;
      if (!over) return said;
      const word = `${over.face} ${over.level} ${over.x} ${over.y}`;
      const found = known.get(word);
      if (found) return found;
      const above = saidOf(over);
      const climbed = above.from || !isThere(above) ? above : { ...above, from: over };
      known.set(word, climbed);
      return climbed;
    };
    return saidOf;
  };
  return { ask: climbing(says.ask), look: climbing(says.look) };
}

/** Whether nothing is named of a tile at a date. The first of its levels in time tells every change. */
function isEmptyAt({ entries: [entry] }: OfTile, date: ExactDate): boolean {
  const cut = entry?.cuts[cutAt(entry, date)];
  return !cut || ('nothing' in cut && !cut.blends);
}
