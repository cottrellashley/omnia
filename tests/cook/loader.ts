import { type TileEntry, type TileKey, tilesByKey } from '../../contract/directory.ts';
import { acrossGrid, distanceOf } from '../../contract/grids.ts';
import type { LivesOutside, StaysPage } from '../../contract/lives.ts';
import { pageOfLooksAt } from '../../contract/looks.ts';
import type { Id } from '../../contract/names.ts';
import type { Cut, MapOutside } from '../../contract/outside.ts';
import { type Content, contentIn, unpacked } from '../../contract/page-file.ts';
import { type PageLink, type PageName, tileOver } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import { pieceAt } from '../../contract/tiles-by-date.ts';
import { compareDates, type ExactDate, isDuring } from '../../contract/time/dates.ts';
import { notchAt, shareGone } from '../../contract/time/notches.ts';
import type { Directory } from '../../cook/directory/reader.ts';
import type { Shelf } from '../../cook/shelf.ts';
import { type Cooked, entriesAt, fileOf } from './cooked.ts';
import type { Sheet } from './truth.ts';

/*
 * Reads a cooked world as the engine will: by the contract alone. It knows nothing of how the cook works, so what it
 * finds can be held against the recipes.
 */

/** Opens a page of content, and proves that it is the one that bears this name. */
export async function opened(shelf: Shelf, name: PageName): Promise<Content> {
  const { value: page, fault } = await unpacked(fileOf(shelf, name));
  const { value: content, fault: other } = page ? await contentIn(name, page) : { fault };
  if (content) return content;
  throw new Error(other);
}

/**
 * Finds what the directory says of a tile at a date. Where no page speaks of it, what stands of the tile over it holds
 * for it. A map that is not cut by date says the same at every date.
 */
export async function entryOf(
  directory: Directory,
  map: { readonly of: Id; readonly name: string } & Pick<MapOutside, 'pieces'>,
  key: TileKey,
  date?: ExactDate,
): Promise<TileEntry> {
  const { of, name: part } = map;
  const over = tileOver(key.tile);
  const piece = date && pieceAt(map, over, date);
  const address = { holds: 'tiles', of, part, tile: over, ...(piece !== undefined && { piece }) } as const;
  const { value: entries } = await directory.read(address);
  const entry = entries && tilesByKey(entries)(key);
  if (entry) return entry;
  const { face, level, x, y } = key.tile;
  // A page that is there tells every layer of each of its tiles, and each face has one.
  if (entries || level === 0) throw new Error(`The directory says nothing of ${JSON.stringify(key)}.`);
  return entryOf(directory, map, { ...key, tile: { face, level: level - 1, x: x >> 1, y: y >> 1 } }, date);
}

/** What some cuts show at a date: one grid, or two and how far the first has gone over into the second. */
export interface Shown<Grid> {
  readonly cut: Cut<Grid>;
  readonly next?: Cut<Grid>;
  readonly share: number;
}

export function shownAt<Grid>(cuts: readonly Cut<Grid>[], date: ExactDate): Shown<Grid> {
  const at = notchAt(
    cuts.map(({ from }) => from),
    date,
  );
  const [cut, next] = [cuts[at], cuts[at + 1]];
  if (!cut) throw new Error('Nothing serves this date yet.');
  return cut.blends && next ? { cut, next, share: shareGone(cut.from, next.from, date) } : { cut, share: 0 };
}

/** Reads the distances of what is shown, in pixels, each by its place in the grid. The grids have to be at hand. */
export function distanceAt<Grid>(
  { cut, next, share }: Shown<Grid>,
  gridOf: (cut: Grid) => Uint8Array,
): (place: number) => number {
  const readerOf = (cut: Cut<Grid>) => {
    if ('whole' in cut) return () => distanceOf(255);
    if ('nothing' in cut) return () => distanceOf(0);
    const grid = gridOf(cut);
    return (place: number) => distanceOf(grid[place] as number);
  };
  const [first, second] = [readerOf(cut), next && readerOf(next)];
  return (place) => (second ? (1 - share) * first(place) + share * second(place) : first(place));
}

/**
 * Finds the coarse look of a sheet on a face at a date: on the page of all that lies in the same thing, or on the page of
 * a level in time that this one names for earlier dates.
 */
export async function lookAt(
  { directory, shelf }: Pick<Cooked, 'directory' | 'shelf'>,
  { map, layer, plate }: Sheet,
  face: number,
  date: ExactDate,
  halved = 0,
) {
  const [entry] = await entriesAt(directory, { holds: 'thing', of: map.of });
  const page = await opened(shelf, entry?.way.at(-2)?.inside ?? '');
  const child = 'children' in page && page.children.find(({ outside }) => outside.id === map.of);
  if (!child) throw new Error(`No page holds "${map.of}" for its parent.`);
  const earlier = child.earlier?.find((earlier) => earlier.map === map.name);
  const isEarlier = earlier && compareDates(date, earlier.until) < 0;
  const link = isEarlier && pageOfLooksAt(earlier.levels[halved] ?? [], date);
  const other = link && (await opened(shelf, link.page));
  const { looks, grids } = other && 'looks' in other ? other : { looks: child.looks, grids: page.grids };
  const look = looks.find((look) => {
    return look.map === map.name && look.layer === layer.name && look.plate === plate && look.face === face;
  });
  const shown = shownAt(look?.cuts ?? [], date);
  return { shown, read: distanceAt(shown, ({ grid }) => grids[grid] as Uint8Array) };
}

/** Every grid that some cuts name, opened. */
export async function gridsOf(
  shelf: Shelf,
  { cut, next }: Shown<PageLink>,
): Promise<(link: PageLink) => Uint8Array> {
  const grids = new Map<PageName, Uint8Array>();
  for (const one of [cut, next]) {
    if (!one || !('page' in one)) continue;
    const content = await opened(shelf, one.page);
    if (!('grid' in content)) throw new Error(`Page ${one.page} holds no grid.`);
    grids.set(one.page, content.grid);
  }
  return ({ page }) => grids.get(page) as Uint8Array;
}

export function placeIn(pixels: number, column: number, row: number): number {
  return row * acrossGrid(pixels) + column;
}

/**
 * Finds the pages of stays that the directory names for a tile on a date. A page of the directory stands for the finest
 * tile that has one, so where a tile has none, what stands of the tile over it holds for it.
 */
export async function staysNamed(
  directory: Directory,
  { of, plate, coarsest, finest, pieces }: LivesOutside & { readonly of: Id },
  { face, level, x, y }: Tile,
  date: ExactDate,
): Promise<readonly StaysPage[]> {
  if (notchAt(pieces.starts, date) < 0) return [];
  for (let up = Math.max(0, level - finest); level - up >= coarsest; up += 1) {
    const tile = { face, level: level - up, x: Math.floor(x / 2 ** up), y: Math.floor(y / 2 ** up) };
    const piece = pieceAt({ pieces }, tile, date) as number;
    const { value } = await directory.read({ holds: 'lives', of, part: plate, tile, piece });
    if (value) return value.flatMap(({ pages }) => pages.filter(({ dates }) => isDuring(date, dates)));
  }
  return [];
}
