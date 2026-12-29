import { tangent } from '../../contract/angles.ts';
import { asCoarse, COARSE_LIGHT, type Shares, type SharesAt } from '../../contract/coarse-pictures.ts';
import { acrossGrid, distanceOf, GUTTER, LOOK_PIXELS, STEPS_A_PIXEL } from '../../contract/grids.ts';
import type { Id } from '../../contract/names.ts';
import type { CoarseEntry } from '../../contract/outside.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import type { MapOnGlobe } from '../../contract/parts.ts';
import { ACROSS_COLOUR, type Picture, type PictureSheet } from '../../contract/pictures.ts';
import { type Direction, directionIn, FACES, TILE_PIXELS } from '../../contract/tiles.ts';
import type { Shown } from '../map/cuts.ts';
import { cutPicture } from '../map/pictures.ts';
import { lightAt } from '../specimen/colours.ts';
import type { Memory } from '../work/record.ts';

/*
 * The coarse picture of a map, as the parent of its body holds it. It is made out of the tiles of the coarsest level, which
 * are the mean of all that is finer.
 */

/** A coarse picture on its way to a page, which knows by itself where its grids stand. */
export interface CoarseToHold extends Omit<CoarseEntry, 'grid' | 'land'>, Told<Uint8Array> {}

/** The grids of a coarse picture. */
interface Told<Grid> {
  readonly grid: Grid;
  /** What a coarse look would say of its land on each face. Left out where it has no water. */
  readonly land?: readonly Shown<{ readonly grid: Grid }>[];
}

/** The picture of a map, as far as a coarse one follows from it: the sheet of each face of the globe. */
export interface PictureToTell {
  readonly of: Id;
  readonly part: string;
  readonly sheets: readonly PictureSheet[];
}

/** What a step gives of a coarse picture. The grids are told in letters, so that they can lie in the record of a cook. */
export interface CoarseTold {
  readonly told?: Told<string> & Pick<CoarseEntry, 'tone'>;
}

/**
 * The coarse picture of a map, or nothing where it has none. One picture has to stand for all dates, so none of the sheets
 * may have years of its own. It shows the ground as it usually looks. How each spot was before that is told by tiles alone.
 */
export async function coarseOf(map: MapOnGlobe, memory: Memory): Promise<CoarseToHold | undefined> {
  const { of, name: part, picture } = map;
  const sheets = (picture?.sheets ?? []).filter(({ level, before }) => level === 0 && !before);
  if (sheets.length !== FACES.length || sheets.some(({ life }) => life)) return undefined;
  const { told } = await memory.work('tell a picture coarsely', { of, part, sheets });
  if (!told) return undefined;
  const { grid, land, tone } = told;
  const onFaces = land?.map((face) => ('grid' in face ? { grid: fromLetters(face.grid) } : face));
  return { map: part, grid: fromLetters(grid), ...(onFaces && { land: onFaces }), ...(tone && { tone }) };
}

function inLetters(grid: Uint8Array): string {
  return Buffer.from(grid).toString('base64');
}

function fromLetters(letters: string): Uint8Array {
  return new Uint8Array(Buffer.from(letters, 'base64'));
}

/** Tells a picture coarsely. */
export async function tellCoarsely({ of, part, sheets }: PictureToTell): Promise<CoarseTold> {
  const colours = new Map<number, Picture['colour']>();
  for (const sheet of sheets) colours.set(sheet.face, await coloursOf({ of, part, sheet }));
  const faces = Array.from(FACES.keys(), (face) => colours.get(face) as Picture['colour']);
  const land = Array.from(FACES.keys(), (face) => landOn(face, faces));
  if (land.every((face) => 'nothing' in face)) return {};
  const sharesAt = meansOf(faces);
  const grid = inLetters(asCoarse(sharesAt));
  const isDry = land.every((face) => 'whole' in face);
  return { told: { grid, ...(isDry ? { tone: toneOf(sharesAt) } : { land }) } };
}

/** The colours of a sheet with one tile, as whoever opens the page of that finds them. */
async function coloursOf(sheet: Parameters<typeof cutPicture>[0]): Promise<Picture['colour']> {
  const [page] = (await cutPicture(sheet)).files;
  const { value: opened } = page ? await unpacked(page.file) : {};
  const { value: content } = page && opened ? await contentIn(page.name, opened) : {};
  if (content && 'picture' in content) return content.picture.colour;
  throw new Error('The page of a tile of a picture cannot be opened.');
}

/** Where the four numbers of a pixel of a tile stand: its red, green and blue, and how far inside the land it lies. */
function placeOf({ column, row }: Omit<PixelAt, 'face'>): number {
  return 4 * ((GUTTER + row) * ACROSS_COLOUR + GUTTER + column);
}

/** So many pixels of a tile lie side by side in one of a coarse look. */
const IN_LOOK = TILE_PIXELS / LOOK_PIXELS;

/** So far from a shore, in pixels of a coarse look, it is told how far off that is. Nothing asks for more, and it packs well. */
const FROM_SHORE = 2;

/**
 * What a coarse look says of the land on a face, with the strip of ground round that. The middle of each of its pixels is a
 * corner where four pixels of the tile meet, and what those say is taken together.
 */
function landOn(face: number, faces: readonly Picture['colour'][]): Shown<{ readonly grid: string }> {
  const across = acrossGrid(LOOK_PIXELS);
  const numbers = new Uint8Array(across * across);
  for (let row = 0; row < across; row += 1) {
    for (let column = 0; column < across; column += 1) {
      let sum = 0;
      for (const [aside, down] of [
        [-0.5, -0.5],
        [0.5, -0.5],
        [-0.5, 0.5],
        [0.5, 0.5],
      ] as const) {
        const right = (IN_LOOK * (column - GUTTER + 0.5) + aside) / TILE_PIXELS;
        const at = pixelAt(face, right, (IN_LOOK * (row - GUTTER + 0.5) + down) / TILE_PIXELS);
        sum += distanceOf((faces[at.face] as Picture['colour'])[placeOf(at) + 3] as number);
      }
      const far = Math.min(FROM_SHORE, Math.max(-FROM_SHORE, sum / 4 / IN_LOOK));
      numbers[row * across + column] = Math.floor(128 + STEPS_A_PIXEL * far);
    }
  }
  if (numbers.every((number) => distanceOf(number) > 0)) return { whole: true };
  return numbers.every((number) => distanceOf(number) < 0) ? { nothing: true } : { grid: inLetters(numbers) };
}

/** So many times each way the ground is looked at in a pixel of a coarse picture. */
const LOOKS = 12;

/** A pixel without land takes after the land that lies so many pixels off at most. */
const AFTER = 2;

const LIGHT = Array.from({ length: 256 }, (_, number) => lightAt(number / 255));

/**
 * What the land throws back on the whole in each pixel of a face. Under water a picture has no colour of its own, and yet a
 * pixel there is mixed into the coast beside it. So it has the colour of the nearest land. Far out it does not matter, and
 * there it is what the tiles have.
 */
function meansOf(faces: readonly Picture['colour'][]): SharesAt {
  return (face, across, column, row) => {
    /** The mean of some pixels each way beside this one, over those places in them that count. */
    const meanOf = (beside: number, counts: (colour: Picture['colour'], place: number) => boolean) => {
      const sum: [number, number, number] = [0, 0, 0];
      let all = 0;
      const looks = LOOKS * (1 + 2 * beside);
      for (let down = 0.5; down < looks; down += 1) {
        for (let aside = 0.5; aside < looks; aside += 1) {
          const right = (column - beside + aside / LOOKS) / across;
          const at = pixelAt(face, right, (row - beside + down / LOOKS) / across);
          const colour = faces[at.face] as Picture['colour'];
          const place = placeOf(at);
          if (!counts(colour, place)) continue;
          for (const part of [0, 1, 2] as const) sum[part] += LIGHT[colour[place + part] as number] as number;
          all += 1;
        }
      }
      const [red, green, blue] = sum;
      return all > 0 ? ([red / all, green / all, blue / all] as const) : undefined;
    };
    for (let beside = 0; beside <= AFTER; beside += 1) {
      const mean = meanOf(beside, (colour, place) => distanceOf(colour[place + 3] as number) > 0);
      if (mean) return mean;
    }
    return meanOf(0, () => true) as Shares;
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
