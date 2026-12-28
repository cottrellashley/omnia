import { existsSync, readFileSync } from 'node:fs';
import { hashOf, type PictureHeader, VERSION } from '../../contract/pages.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import {
  ACROSS_COLOUR,
  ACROSS_GROUND,
  asFolded,
  type DrawnSheet,
  type FoldedSheet,
  PICTURE,
  type Picture,
  type PictureSheet,
} from '../../contract/pictures.ts';
import type { Release } from '../../contract/release.ts';
import type { Thing } from '../../contract/things.ts';
import { TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { CannotCook } from '../cannot.ts';
import { contentPage, type PageFile } from '../page.ts';
import { calledPart, calledRelease, calledThing, fieldsIn } from '../pieces.ts';
import type { Memory } from '../work/record.ts';
import type { DrawnKey, DrawnTile } from './drawing.ts';
import { type DrawnLayer, wordOf } from './entries.ts';
import { foldedFile, tilesInFolded } from './folded.ts';
import { endOf, type Key } from './keys.ts';
import { type Holder, type Lot, lotsOf } from './lots.ts';
import { type Raster, rasterIn } from './png.ts';
import type { MapToCut } from './sheets.ts';

/*
 * The picture under the layers of a map, cut into tiles.
 *
 * A recipe gives it in sheets, and each sheet is some tiles of one level side by side. So the cook only cuts, and makes no
 * pixel of its own. Whoever makes a sheet has seen to it that each level shows the mean of the next.
 */

/** The finest level that any tile of a picture has. */
export function finestOfPicture(sheets: readonly PictureSheet[]): number {
  return sheets.reduce((finest, { level }) => Math.max(finest, level), 0);
}

/**
 * Cuts the picture of a map, and gives its tiles at every level from that of a whole face on. The tiles of a level that
 * change on the same dates are told together.
 */
export async function drawnPicture({ map, lasts }: MapToCut, memory: Memory): Promise<DrawnLayer[][]> {
  const { of, name: part, picture: { sheets } = { sheets: [] } } = map;
  if (sheets.length === 0) return [];
  // The pages of a sheet are the same, whenever it shows.
  const cut = await Promise.all(
    sheets.map(({ life: _, takes: __, ...sheet }) => memory.work('cut a picture', { of, part, sheet })),
  );
  /** The lot of each tile of the level before, by the tile in one word. */
  let over = new Map<string, Lot>();
  return Array.from({ length: finestOfPicture(sheets) + 1 }, (_, level): DrawnLayer[] => {
    const holders = new Map<string, Holder>();
    for (const [at, sheet] of sheets.entries()) {
      if (sheet.level !== level) continue;
      for (const tile of tilesOf(sheet)) {
        const { face, x, y } = tile;
        const lot = over.get(wordOf({ face, level: level - 1, x: x >> 1, y: y >> 1 }));
        const { sheets: others = [] } = holders.get(wordOf(tile)) ?? {};
        holders.set(wordOf(tile), { sheets: [...others, at], ...(lot && { over: lot }) });
      }
    }
    const lots = lotsOf(holders, sheets, lasts);
    over = new Map(lots.flatMap((lot) => lot.tiles.map((tile) => [tile, lot])));
    const changing = lots.filter(({ keys }) => keys.length > 1);
    const changes = new Set(changing.flatMap(({ tiles }) => tiles));
    /** What some tiles show at one of their keys. */
    const shownBy = ({ tiles, shows }: Lot, at: number): readonly DrawnTile[] => {
      const own = new Set(tiles);
      return (cut[shows[at] as number]?.tiles ?? []).filter(({ tile }) => own.has(wordOf(tile)));
    };
    const still = lots.filter(({ keys }) => keys.length === 1).flatMap((lot) => shownBy(lot, 0));
    const always = [{ from: lasts.from, blends: false }];
    return [
      {
        ...toldAt(always, lasts),
        drawn: [{ tiles: still, whole: [] }],
        ...(changes.size > 0 && { tells: (tile: string) => !changes.has(tile) }),
      },
      ...changing.map((lot): DrawnLayer => {
        const own = new Set(lot.tiles);
        return {
          ...toldAt(lot.keys, lasts),
          drawn: lot.keys.map((_, at) => ({ tiles: shownBy(lot, at), whole: [] })),
          tells: (tile) => own.has(tile),
        };
      }),
    ];
  });
}

/** The picture as a layer with some keys. It has no outlines, so a key only says when something changes. */
function toldAt(dates: Lot['keys'], lasts: Stretch): Pick<DrawnLayer, 'layer' | 'keys' | 'end'> {
  const keys = dates.map((key): Key => ({ ...key, given: 0, shows: { from: [], gone: 0 } }));
  return { layer: PICTURE, keys, end: endOf(keys, lasts) };
}

/** The pieces of recipes that settle the picture of a map on its tiles. A sheet names its files by their hashes. */
export function pictureRestsOn(map: MapOnGlobe): string[] {
  return [
    ...fieldsIn<MapOnGlobe>(calledPart(map), 'picture', 'life'),
    ...fieldsIn<Thing>(calledThing(map.of), 'life'),
    ...fieldsIn<Release>(calledRelease(), 'present'),
  ];
}

/** A sheet of the picture of a map. */
export interface SheetToCut extends Pick<PictureHeader, 'of' | 'part'> {
  readonly sheet: PictureSheet;
}

/** Cuts a sheet into its tiles, and gives the files of their pages with them. */
export async function cutPicture({
  sheet,
  ...head
}: SheetToCut): Promise<{ drawn: DrawnKey; files: readonly PageFile[] }> {
  const folded = 'folded' in sheet ? await foldedIn(sheet) : await foldedFrom(sheet, head);
  const [tiles, files]: [DrawnTile[], PageFile[]] = [[], []];
  for (const [at, tile] of tilesOf(sheet).entries()) {
    const page = await pageOf(
      { contract: VERSION, holds: 'picture', ...head, tile },
      folded[at] as Uint8Array,
    );
    tiles.push({ tile, page: page.name, bytes: page.file.length });
    files.push(page);
  }
  return { drawn: { tiles, whole: [] }, files };
}

function pageOf(header: PictureHeader, folded: Uint8Array): Promise<PageFile> {
  return contentPage(header, [], [folded]);
}

/** The tiles of a sheet in rows from the top down, each row from the left to the right. */
function tilesOf({ face, level, x, y, across, up }: PictureSheet): readonly Tile[] {
  // Tiles are counted from the bottom up.
  return Array.from({ length: across * up }, (_, at) => {
    return { face, level, x: x + (at % across), y: y + up - 1 - Math.floor(at / across) };
  });
}

/** A sheet that is drawn, with the map that it belongs to. */
export interface SheetToFold extends SheetToCut {
  readonly sheet: DrawnSheet;
}

/** Makes the one file of a sheet that is folded, named by its hash, out of the two of a sheet that is drawn. */
export async function foldSheet({ sheet, ...head }: SheetToFold): Promise<PageFile> {
  const file = foldedFile(await foldedFrom(sheet, head));
  return { name: await hashOf(file), file };
}

/** Cuts a sheet that is drawn into its tiles, and folds each of them, in the order of `tilesOf`. */
async function foldedFrom(
  sheet: DrawnSheet,
  head: Omit<SheetToCut, 'sheet'>,
): Promise<readonly Uint8Array[]> {
  const colour = await rasterOf(sheet.colour, sheet.colourHash, sheet, ACROSS_COLOUR);
  const ground = await rasterOf(sheet.ground, sheet.groundHash, sheet, ACROSS_GROUND);
  const folded: Uint8Array[] = [];
  for (const [at, tile] of tilesOf(sheet).entries()) {
    const [column, row] = [at % sheet.across, Math.floor(at / sheet.across)];
    folded.push(
      await lightEnough(
        { contract: VERSION, holds: 'picture', ...head, tile },
        {
          colour: squareIn(colour, column, row, ACROSS_COLOUR),
          ground: squareIn(ground, column, row, ACROSS_GROUND),
        },
      ),
    );
  }
  return folded;
}

/** The tiles of a sheet that was folded before. */
async function foldedIn({ folded, foldedHash, across, up }: FoldedSheet): Promise<readonly Uint8Array[]> {
  const { value, fault } = tilesInFolded(await fileOf(folded, foldedHash), across * up);
  if (!value) throw new CannotCook(`The file "${folded}" cannot be read as a sheet that is folded. ${fault}`);
  return value;
}

/** A page with a picture may take so many bytes over the line, so that there is still some room for the layers over it. */
const MOST_BYTES = 0.9 * limits.content.tile.aboutKB * 1000;
/** How many steps tell the finest pixels apart, at least, where a page would be too heavy. The first leaves nothing out. */
const LEAST = [1, 1.5, 2, 3, 4, 6] as const;

/** Folds a tile so that its page is light enough. Where very many small things lie in it, the faintest are left out. */
async function lightEnough(header: PictureHeader, picture: Picture): Promise<Uint8Array> {
  let folded = new Uint8Array();
  for (const least of LEAST) {
    folded = asFolded(picture, least);
    const { file } = await pageOf(header, folded);
    if (file.length <= MOST_BYTES) break;
  }
  return folded;
}

/** How many pixels one tile lies from the next in a sheet that has so many across a tile with what lies round it. */
function apartIn(acrossOne: number): number {
  return (TILE_PIXELS * acrossOne) / ACROSS_COLOUR;
}

/** Copies the pixels of one tile out of a sheet, with those that lie round it. */
function squareIn({ across, numbers }: Raster, column: number, row: number, acrossOne: number) {
  const square = new Uint8Array(4 * acrossOne * acrossOne);
  const [left, top] = [column * apartIn(acrossOne), row * apartIn(acrossOne)];
  for (let line = 0; line < acrossOne; line += 1) {
    const from = 4 * ((top + line) * across + left);
    square.set(numbers.subarray(from, from + 4 * acrossOne), 4 * line * acrossOne);
  }
  return square;
}

/** Opens a file of a sheet, which has to be the very one that the recipe means. */
async function fileOf(path: string, hash: string): Promise<Uint8Array<ArrayBuffer>> {
  const file = existsSync(path) ? new Uint8Array(readFileSync(path)) : undefined;
  if (!file) throw new CannotCook(`There is no file "${path}", and a map needs it for its picture.`);
  const own = await hashOf(file);
  if (own === hash) return file;
  const said = `The file "${path}" is not the one that its recipe means. Its hash is ${own}, and the recipe says ${hash}.`;
  throw new CannotCook(`${said} Put the right file there, or give the recipe the new hash.`);
}

/** The pixels in a file of a sheet that is drawn. */
async function rasterOf(path: string, hash: string, { across, up }: DrawnSheet, acrossOne: number) {
  const { value: raster, fault } = rasterIn(await fileOf(path, hash));
  if (!raster) throw new CannotCook(`The file "${path}" cannot be read as a picture. ${fault}`);
  const [apart, round] = [apartIn(acrossOne), acrossOne - apartIn(acrossOne)];
  const [wide, high] = [across * apart + round, up * apart + round];
  if (raster.across === wide && raster.down === high) return raster;
  const said = `The file "${path}" is ${raster.across} pixels wide and ${raster.down} high.`;
  throw new CannotCook(
    `${said} A sheet of ${across} by ${up} tiles needs ${wide} by ${high}: ${apart} for each tile, and ${round} for what lies round them.`,
  );
}
