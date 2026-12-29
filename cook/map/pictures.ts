import { existsSync, readFileSync } from 'node:fs';
import { hashOf, type PictureHeader, VERSION } from '../../contract/pages.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import {
  ACROSS_COLOUR,
  ACROSS_GROUND,
  ALWAYS,
  asFolded,
  BYTES_IN_PICTURE,
  BYTES_IN_SMOOTH_TIMES,
  BYTES_IN_TIMES,
  type DrawnSheet,
  PICTURE,
  type Picture,
  type PictureSheet,
  type TilesOfSheet,
  timesAsFolded,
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
import { type FoldedTile, foldedFile, type TilesTold, tilesInFolded } from './folded.ts';
import { endOf, type Key } from './keys.ts';
import { type Before, type Holder, type Lot, lotsOf } from './lots.ts';
import { type Raster, rasterIn } from './png.ts';
import type { MapToCut } from './sheets.ts';

/*
 * The picture under the layers of a map, cut into tiles.
 *
 * A recipe gives it in sheets, and each sheet is some tiles of one level side by side. So the cook only cuts, and makes no
 * pixel of its own. Whoever makes a sheet has seen to it that each level shows the mean of the next.
 *
 * Some sheets tell how the ground was before it came to its usual look. Each of their tiles serves the finer tiles under it,
 * so a visitor who looks at the past loads a quarter more, and not twice as much. A tile goes by the finest of those over it.
 * It goes by one of its own level only where nothing coarser tells of it. Where such a sheet leaves a tile out, that tile and
 * all in it has had its usual look on all dates.
 */

/** A tile of the ground before, as a tile of that level or of a finer one goes by it. */
interface OldTile extends DrawnTile, Before {}

/** Said of a tile whose ground has had its usual look on all dates. */
const UNCHANGED = 'unchanged';

/** What the sheets of the ground before tell of a tile: the finest of their tiles that it lies in, or that nothing changed. */
type Told = OldTile | typeof UNCHANGED;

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
    sheets.map(({ life: _, takes: __, before, ...sheet }) => {
      return memory.work('cut a picture', { of, part, sheet, ...(before && { isBefore: true as const }) });
    }),
  );
  /** The lot of each tile of the level before, by the tile in one word, and what is told there of the ground before. */
  let [over, toldOver] = [new Map<string, Lot>(), new Map<string, Told>()];
  return Array.from({ length: finestOfPicture(sheets) + 1 }, (_, level): DrawnLayer[] => {
    const holders = new Map<string, Holder>();
    const ofLevel = [...sheets.entries()].filter(([, sheet]) => sheet.level === level);
    const told = new Map<string, Told>();
    for (const [at, sheet] of ofLevel) {
      const { before: time } = sheet;
      if (!time) continue;
      for (const tile of tilesOf(sheet)) told.set(wordOf(tile), UNCHANGED);
      for (const drawn of cut[at]?.tiles ?? [])
        told.set(wordOf(drawn.tile), { ...drawn, sheet: at, coarser: 0, time });
    }
    /** What each tile shows of the ground before. */
    const olds = new Map<string, OldTile>();
    for (const [at, sheet] of ofLevel) {
      if (sheet.before) continue;
      for (const tile of tilesOf(sheet)) {
        const [word, { face, x, y }] = [wordOf(tile), tile];
        const wordOver = wordOf({ face, level: level - 1, x: x >> 1, y: y >> 1 });
        const [lot, coarser] = [over.get(wordOver), coarserBy1(toldOver.get(wordOver), tile)];
        const own = told.get(word) ?? coarser;
        if (own) told.set(word, own);
        // Where the ground never changed at its own level or at the one over it, a tile needs nothing of the ground before.
        const before = own === UNCHANGED || coarser === UNCHANGED ? undefined : (coarser ?? own);
        if (before) olds.set(word, before);
        const { sheets: others = [] } = holders.get(word) ?? {};
        holders.set(word, { sheets: [...others, at], ...(before && { before }), ...(lot && { over: lot }) });
      }
    }
    const lots = lotsOf(holders, sheets, lasts);
    [over, toldOver] = [new Map(lots.flatMap((lot) => lot.tiles.map((tile) => [tile, lot]))), told];
    const changing = lots.filter(({ keys }) => keys.length > 1);
    const changes = new Set(changing.flatMap(({ tiles }) => tiles));
    /** What some tiles show at one of their keys. */
    const shownBy = ({ tiles, keys, shows }: Lot, at: number): readonly DrawnTile[] => {
      if (keys[at]?.bySpot) return tiles.flatMap((word) => olds.get(word) ?? []);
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

/** What is told of the tile over a tile, as it holds for the tile itself. */
function coarserBy1(over: Told | undefined, tile: Tile): Told | undefined {
  return over && over !== UNCHANGED ? { ...over, tile, coarser: over.coarser + 1 } : over;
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
  /** Whether it tells how the ground was before. Then it leaves out each tile whose ground was always as it is. */
  readonly isBefore?: true;
}

/** Cuts a sheet into its tiles, and gives the files of their pages with them. */
export async function cutPicture(cut: SheetToCut): Promise<{ drawn: DrawnKey; files: readonly PageFile[] }> {
  const { ground, times } = await partsOf(cut);
  const [tiles, files]: [DrawnTile[], PageFile[]] = [[], []];
  for (const [at, tile] of tilesOf(cut.sheet).entries()) {
    const own = ground[at];
    if (!own) continue;
    const page = await pageOf(headerOf(cut, tile), own, ...(times ? [partAt(times, at)] : []));
    tiles.push({ tile, page: page.name, bytes: page.file.length });
    files.push(page);
  }
  return { drawn: { tiles, whole: [] }, files };
}

/** One part of every tile of a sheet, folded, in the order of `tilesOf`. Only the ground before can leave a tile out. */
type PartOfTiles = readonly FoldedTile[];

/** The tiles of a sheet, folded: their ground, and what of it changes, where the sheet tells that. */
async function partsOf(asked: SheetToCut): Promise<{ ground: PartOfTiles; times?: PartOfTiles }> {
  const { sheet, isBefore = false } = asked;
  if ('folded' in sheet) {
    const told = { bytes: [BYTES_IN_PICTURE], canLack: isBefore };
    const ground = await foldedIn(sheet, sheet.folded, sheet.foldedHash, told);
    const times = await timesOf(asked, ground);
    return { ground, ...(times && { times }) };
  }
  // What changes takes little room, so it comes first, and the ground is made to fit beside it.
  const times = await timesOf(asked);
  return { ground: await groundOf(asked, sheet, times), ...(times && { times }) };
}

function partAt(part: PartOfTiles, at: number): Uint8Array {
  return part[at] as Uint8Array;
}

function pageOf(header: PictureHeader, ...parts: readonly Uint8Array[]): Promise<PageFile> {
  return contentPage(header, [], parts);
}

function headerOf({ of, part }: Pick<SheetToCut, 'of' | 'part'>, tile: Tile): PictureHeader {
  return { contract: VERSION, holds: 'picture', of, part, tile };
}

/** The tiles of a sheet in rows from the top down, each row from the left to the right. */
function tilesOf({ face, level, x, y, across, up }: TilesOfSheet): readonly Tile[] {
  // Tiles are counted from the bottom up.
  return Array.from({ length: across * up }, (_, at) => {
    return { face, level, x: x + (at % across), y: y + up - 1 - Math.floor(at / across) };
  });
}

/** Whether anything of a sheet is still as it was drawn. */
export function hasDrawn(sheet: PictureSheet): boolean {
  return 'colour' in sheet || isDrawn(sheet.times ?? '');
}

function isDrawn(file: string): boolean {
  return file.endsWith('.png');
}

/** The names of the files that a sheet has once it is folded, each its hash. What was folded already has none. */
export interface FoldedNow {
  readonly ground?: string;
  readonly times?: string;
}

/** Makes one file of the ground of a sheet, and one of what changes in it, where they are drawn. */
export async function foldSheet(asked: SheetToCut): Promise<{ now: FoldedNow; files: readonly PageFile[] }> {
  const { sheet } = asked;
  const { ground, times } = await partsOf(asked);
  const files: PageFile[] = [];
  const named = async (tiles: PartOfTiles) => {
    const file = foldedFile(tiles);
    const name = await hashOf(file);
    files.push({ name, file });
    return name;
  };
  const now = {
    ...('colour' in sheet && { ground: await named(ground) }),
    ...(times && isDrawn(sheet.times ?? '') && { times: await named(times) }),
  };
  return { now, files };
}

/** Folds the ground of each tile of a sheet that is drawn, so that its page has room for what lies beside it. */
async function groundOf(
  { isBefore, ...head }: SheetToCut,
  { colour, colourHash, ground, groundHash, ...sheet }: DrawnSheet,
  beside: PartOfTiles | undefined,
): Promise<PartOfTiles> {
  const first = await rasterOf(colour, colourHash, sheet, ACROSS_COLOUR);
  const second = await rasterOf(ground, groundHash, sheet, ACROSS_GROUND);
  const most = isBefore ? MOST_BEFORE : MOST_BYTES;
  return foldEach(sheet, async (tile, column, row, at) => {
    const picture: Picture = {
      colour: squareIn(first, column, row, ACROSS_COLOUR),
      ground: squareIn(second, column, row, ACROSS_GROUND),
    };
    if (isBefore && neverChanged(picture)) return undefined;
    const parts = beside ? [partAt(beside, at)] : [];
    return lightEnough(
      (least) => asFolded(picture, least),
      async (folded) => (await weightOf(headerOf(head, tile), folded, ...parts)) <= most,
    );
  });
}

/** What changes in each tile of a sheet, folded, or nothing where the sheet does not tell. */
async function timesOf(
  { sheet, ...head }: SheetToCut,
  beside?: PartOfTiles,
): Promise<PartOfTiles | undefined> {
  const { times, timesHash } = sheet;
  if (times === undefined || timesHash === undefined) return undefined;
  if (!isDrawn(times))
    return foldedIn(sheet, times, timesHash, { bytes: [BYTES_IN_TIMES, BYTES_IN_SMOOTH_TIMES] });
  const raster = await rasterOf(times, timesHash, sheet, ACROSS_GROUND);
  return foldEach(sheet, async (tile, column, row, at) => {
    const own = squareIn(raster, column, row, ACROSS_GROUND);
    return lightEnough(
      (least) => timesAsFolded(own, least),
      async (folded) => {
        const header = headerOf(head, tile);
        const isLittle = (await weightOf(header, folded)) <= MOST_OF_TIMES;
        if (!beside) return isLittle;
        // What the ground leaves over may all go to what changes in it.
        const both = await weightOf(header, partAt(beside, at), folded);
        return both <= (isLittle ? MOST_BESIDE : MOST_BYTES);
      },
    );
  });
}

/** How many bytes a page with these parts takes over the line. */
async function weightOf(header: PictureHeader, ...parts: readonly Uint8Array[]): Promise<number> {
  return (await pageOf(header, ...parts)).file.length;
}

async function foldEach(
  sheet: TilesOfSheet,
  fold: (tile: Tile, column: number, row: number, at: number) => Promise<FoldedTile>,
): Promise<PartOfTiles> {
  const folded: FoldedTile[] = [];
  for (const [at, tile] of tilesOf(sheet).entries()) {
    folded.push(await fold(tile, at % sheet.across, Math.floor(at / sheet.across), at));
  }
  return folded;
}

/** Whether each spot of a picture of the ground before has had its usual look on all dates. */
function neverChanged({ ground }: Picture): boolean {
  // Its last two numbers tell when its shore came to where it is, and when its colours came.
  return ground.every((number, at) => at % 4 < 2 || number <= ALWAYS);
}

/** One part of the tiles of a sheet, out of a file that was folded before. */
async function foldedIn(
  { across, up }: TilesOfSheet,
  path: string,
  hash: string,
  told: TilesTold,
): Promise<PartOfTiles> {
  const { value, fault } = tilesInFolded(await fileOf(path, hash), across * up, told);
  if (!value) throw new CannotCook(`The file "${path}" cannot be read as a sheet that is folded. ${fault}`);
  return value;
}

/** A page with a picture may take so many bytes over the line, so that there is still some room for the layers over it. */
const MOST_BYTES = 0.9 * limits.content.tile.aboutKB * 1000;
/**
 * A page of the ground before serves four tiles of the usual look or more, and each counts a quarter of it. So this much
 * fits in beside the heaviest of them.
 */
const MOST_BEFORE = 4 * (limits.content.tile.aboutKB * 1000 - MOST_BYTES);
/** What changes in a tile may take so many of them, and more where the ground leaves some over. */
const MOST_OF_TIMES = 0.2 * limits.content.tile.aboutKB * 1000;
/** And so many a page may take where its ground was folded before, and cannot be made any lighter. */
const MOST_BESIDE = 0.98 * limits.content.tile.aboutKB * 1000;
/** How many steps tell the finest pixels apart, at least, where a page would be too heavy. The first leaves nothing out. */
const LEAST = [1, 1.5, 2, 3, 4, 6, 9, 14, 20, 30, 45, 70, 100] as const;

/** Folds a part of a tile so that its page is light enough. Where very many small things lie in it, the faintest go. */
async function lightEnough(
  fold: (least: number) => Uint8Array<ArrayBuffer>,
  isLight: (folded: Uint8Array) => Promise<boolean>,
): Promise<Uint8Array> {
  let folded = new Uint8Array();
  for (const least of LEAST) {
    folded = fold(least);
    if (await isLight(folded)) break;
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
async function rasterOf(path: string, hash: string, { across, up }: TilesOfSheet, acrossOne: number) {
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
