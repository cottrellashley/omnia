import { tangent } from '../../contract/angles.ts';
import { asCoarse, COARSE_LIGHT, type Shares, type SharesAt } from '../../contract/coarse-pictures.ts';
import { distanceOf, GUTTER } from '../../contract/grids.ts';
import type { Id } from '../../contract/names.ts';
import type { CoarseEntry } from '../../contract/outside.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import { ACROSS_COLOUR, type Picture, type PictureSheet } from '../../contract/pictures.ts';
import { type Direction, directionIn, FACES, TILE_PIXELS } from '../../contract/tiles.ts';
import { cutPicture } from '../map/pictures.ts';
import { lightAt } from '../specimen/colours.ts';
import type { Memory } from '../work/record.ts';

/*
 * The coarse picture of a map, as the parent of its body holds it. It is made out of the tiles of the coarsest level, which
 * are the mean of all that is finer.
 */

/** A coarse picture on its way to a page, which knows by itself where its grid stands. */
export interface CoarseToHold extends Omit<CoarseEntry, 'grid'> {
  readonly grid: Uint8Array;
}

/** The picture of a map, as far as a coarse one follows from it: the sheet of each face of the globe. */
export interface PictureToTell {
  readonly of: Id;
  readonly part: string;
  readonly sheets: readonly PictureSheet[];
}

/** What a step gives of a coarse picture. The grid is told in letters, so that it can lie in the record of a cook. */
export interface CoarseTold {
  readonly told?: { readonly grid: string; readonly tone: Shares };
}

/**
 * The coarse picture of a map, or nothing where it has none. One picture has to stand for all dates, so none of the sheets
 * may have years of its own. And its body has to be land all over: a coast is told by the layers of a map, and far more
 * finely.
 */
export async function coarseOf(map: MapOnGlobe, memory: Memory): Promise<CoarseToHold | undefined> {
  const { of, name: part, picture } = map;
  const sheets = (picture?.sheets ?? []).filter(({ level }) => level === 0);
  if (sheets.length !== FACES.length || sheets.some(({ life }) => life)) return undefined;
  const { told } = await memory.work('tell a picture coarsely', { of, part, sheets });
  return told && { map: part, grid: new Uint8Array(Buffer.from(told.grid, 'base64')), tone: told.tone };
}

/** Tells a picture coarsely. */
export async function tellCoarsely({ of, part, sheets }: PictureToTell): Promise<CoarseTold> {
  const colours = new Map<number, Picture['colour']>();
  for (const sheet of sheets) colours.set(sheet.face, await coloursOf({ of, part, sheet }));
  const faces = Array.from(FACES.keys(), (face) => colours.get(face) as Picture['colour']);
  if (!faces.every(isLand)) return {};
  const sharesAt = meansOf(faces);
  return { told: { grid: Buffer.from(asCoarse(sharesAt)).toString('base64'), tone: toneOf(sharesAt) } };
}

/** The colours of a sheet with one tile, as whoever opens the page of that finds them. */
async function coloursOf(sheet: Parameters<typeof cutPicture>[0]): Promise<Picture['colour']> {
  const [page] = (await cutPicture(sheet)).files;
  const { value: opened } = page ? await unpacked(page.file) : {};
  const { value: content } = page && opened ? await contentIn(page.name, opened) : {};
  if (content && 'picture' in content) return content.picture.colour;
  throw new Error('The page of a tile of a picture cannot be opened.');
}

/** Where the four numbers of a pixel of a tile stand. */
function placeOf(column: number, row: number): number {
  return 4 * ((GUTTER + row) * ACROSS_COLOUR + GUTTER + column);
}

/** Whether no water shows anywhere on a tile. */
function isLand(colour: Picture['colour']): boolean {
  for (let row = 0; row < TILE_PIXELS; row += 1) {
    for (let column = 0; column < TILE_PIXELS; column += 1) {
      if (distanceOf(colour[placeOf(column, row) + 3] as number) < 0) return false;
    }
  }
  return true;
}

/** So many times each way the ground is looked at in a pixel of a coarse picture. */
const LOOKS = 12;

const LIGHT = Array.from({ length: 256 }, (_, number) => lightAt(number / 255));

/** What the ground throws back on the whole in each pixel of a face. */
function meansOf(faces: readonly Picture['colour'][]): SharesAt {
  return (face, across, column, row) => {
    const sum: [number, number, number] = [0, 0, 0];
    for (let down = 0.5; down < LOOKS; down += 1) {
      for (let aside = 0.5; aside < LOOKS; aside += 1) {
        const at = pixelAt(face, (column + aside / LOOKS) / across, (row + down / LOOKS) / across);
        const colour = faces[at.face] as Picture['colour'];
        const place = placeOf(at.column, at.row);
        for (const part of [0, 1, 2] as const) sum[part] += LIGHT[colour[place + part] as number] as number;
      }
    }
    const [red, green, blue] = sum;
    return [red / LOOKS ** 2, green / LOOKS ** 2, blue / LOOKS ** 2];
  };
}

/** A pixel of the coarsest tile of a face, counted from the left and from the top. */
interface PixelAt {
  readonly face: number;
  readonly column: number;
  readonly row: number;
}

/** How far a place lies from the middle of a face, on a cube that is two across. Equal steps along the face are equal angles. */
function onCube(share: number): number {
  return tangent((share - 0.5) * 90);
}

/** The pixel at a place on a face, by shares of that from its left and its top. Beyond its edge lies one of another face. */
function pixelAt(face: number, right: number, down: number): PixelAt {
  if (Math.min(right, down) >= 0 && Math.max(right, down) < 1) {
    return { face, column: Math.floor(right * TILE_PIXELS), row: Math.floor(down * TILE_PIXELS) };
  }
  const way = directionIn({ face, level: 0, x: 0, y: 0 }, right, 1 - down);
  const toward = FACES.map(({ middle }) => dot(way, middle));
  const nearest = toward.indexOf(Math.max(...toward));
  const next = FACES[nearest] as (typeof FACES)[number];
  const far = toward[nearest] as number;
  return {
    face: nearest,
    column: pixelWith(dot(way, next.right) / far),
    row: TILE_PIXELS - 1 - pixelWith(dot(way, next.up) / far),
  };
}

function dot(one: Direction, other: Direction): number {
  return one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
}

/** Where each pixel along a face ends, but for the last one. */
const ENDS = Array.from({ length: TILE_PIXELS - 1 }, (_, at) => onCube((at + 1) / TILE_PIXELS));

/** Which pixel along a face lies so far from its middle. */
function pixelWith(far: number): number {
  let [from, to] = [0, ENDS.length];
  while (from < to) {
    const middle = (from + to) >> 1;
    if ((ENDS[middle] as number) <= far) from = middle + 1;
    else to = middle;
  }
  return from;
}

/** What the whole globe throws back. Toward the corners of a face its pixels cover less of the ground. */
function toneOf(sharesAt: SharesAt): Shares {
  const sum: [number, number, number] = [0, 0, 0];
  let all = 0;
  for (let row = 0; row < COARSE_LIGHT; row += 1) {
    for (let column = 0; column < COARSE_LIGHT; column += 1) {
      const [u, v] = [onCube((column + 0.5) / COARSE_LIGHT), onCube((row + 0.5) / COARSE_LIGHT)];
      const far = 1 + u * u + v * v;
      const covers = ((1 + u * u) * (1 + v * v)) / (far * Math.sqrt(far));
      for (const face of FACES.keys()) {
        const shares = sharesAt(face, COARSE_LIGHT, column, row);
        for (const part of [0, 1, 2] as const) sum[part] += covers * shares[part];
        all += covers;
      }
    }
  }
  const [red, green, blue] = sum;
  return [thousandths(red / all), thousandths(green / all), thousandths(blue / all)];
}

function thousandths(share: number): number {
  return Math.round(1000 * share) / 1000;
}
