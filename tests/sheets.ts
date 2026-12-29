import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { GUTTER, STEPS_A_PIXEL } from '../contract/grids.ts';
import { UNCHANGING } from '../contract/ground-by-date.ts';
import {
  type DrawnSheet,
  LINE_STEPS_A_PIXEL,
  numberOfChange,
  numberOfSlope,
  type PictureSheet,
  type TilesOfSheet,
} from '../contract/pictures.ts';
import { type Direction, directionIn, TILE_PIXELS } from '../contract/tiles.ts';
import type { RecipeFile } from '../contract/world.ts';

/* A made-up ground as it is seen from above, and the sheets that show it, so that no test needs a picture of the Earth. */

/** What a ground shows in some direction from the middle of its globe. */
export interface Seen {
  /** Red, green and blue, from 0 to 255. */
  readonly colour: readonly [red: number, green: number, blue: number];
  /** How far the shore, a river and a road are, as angles in radians. The shore is less than 0 away over water. */
  readonly shore: number;
  readonly river: number;
  readonly road: number;
  /** How many metres the ground rises for each metre to the right on its face, and for each metre up. */
  readonly lean: readonly [right: number, up: number];
  /** What of it changes with the date, in the four numbers that a file tells it in. */
  readonly dated?: readonly [snow: number, leaves: number, deep: number, ice: number];
  /** For a sheet that tells how the ground was before. It takes the place of the river and of the road. */
  readonly before?: SeenBefore;
}

/** What share of the time is gone when the shore of a spot, and its colours, are half changed. Left out where they never do. */
export interface SeenBefore {
  readonly shoreCame?: number | undefined;
  readonly coloursCame?: number | undefined;
}

export type MadeUpGround = (way: Direction) => Seen;

/** The tiles that a sheet holds. */
export type OnSheet = TilesOfSheet;

/** The angle that a pixel of a level takes, in radians. */
export function angleOfPixel(level: number): number {
  return Math.PI / 2 / TILE_PIXELS / 2 ** level;
}

/** The files of a sheet, as numbers: four for a pixel, in rows from the top down. */
function drawnOn({ across, up, ...first }: OnSheet, ground: MadeUpGround) {
  const angle = angleOfPixel(first.level);
  const inBytes = (distance: number) => Math.min(255, Math.max(0, Math.round(distance)));
  /** Pixels that are each so many pixels of a tile wide. */
  const inPixels = (size: number, of: (seen: Seen) => readonly number[]) => {
    const round = GUTTER / size;
    const pixels = TILE_PIXELS / size;
    const [wide, high] = [across * pixels + 2 * round, up * pixels + 2 * round];
    const png = new PNG({ width: wide, height: high });
    for (let row = 0; row < high; row += 1) {
      for (let column = 0; column < wide; column += 1) {
        const way = directionIn(first, (column - round + 0.5) / pixels, up - (row - round + 0.5) / pixels);
        png.data.set(of(ground(way)).map(inBytes), 4 * (row * wide + column));
      }
    }
    return new Uint8Array(PNG.sync.write(png));
  };
  const here = ground(directionIn(first, 0, 0));
  return {
    colour: inPixels(1, ({ colour, shore }) => [...colour, 127.5 + (STEPS_A_PIXEL * shore) / angle]),
    ground: inPixels(2, ({ lean: [right, up], river, road, before }) => [
      numberOfSlope(right),
      numberOfSlope(up),
      ...(before
        ? [before.shoreCame, before.coloursCame].map((gone) =>
            gone === undefined ? 0 : numberOfChange(gone),
          )
        : [(LINE_STEPS_A_PIXEL * river) / angle, (LINE_STEPS_A_PIXEL * road) / angle]),
    ]),
    // How the ground was before says nothing of what goes by the date.
    ...(here.dated && !here.before && { times: inPixels(2, ({ dated = UNCHANGING }) => dated) }),
  };
}

/** Draws sheets into a folder, and gives each as a recipe that lies in that folder names it. */
export function drawSheets(folder: string, ground: MadeUpGround, sheets: readonly OnSheet[]): DrawnSheet[] {
  mkdirSync(folder, { recursive: true });
  return sheets.map((sheet) => {
    const files = drawnOn(sheet, ground);
    const { face, level, x, y } = sheet;
    const put = (what: string, file: Uint8Array) => {
      const name = `${level}-${face}-${x}-${y}-${what}.png`;
      writeFileSync(join(folder, name), file);
      return [name, createHash('sha256').update(file).digest('hex').slice(0, 32)] as const;
    };
    const [colour, colourHash] = put('colour', files.colour);
    const [own, groundHash] = put('ground', files.ground);
    const [times, timesHash] = files.times ? put('times', files.times) : [];
    const drawn = { ...sheet, colour, colourHash, ground: own, groundHash };
    return times && timesHash ? { ...drawn, times, timesHash } : drawn;
  });
}

/** A folder of its own for whatever a test writes. */
export function ownFolder(): string {
  return mkdtempSync(join(tmpdir(), 'omnia-'));
}

/** When a sheet shows, and how long it takes to come in, in the words of a recipe. */
export interface InTime {
  readonly life?: { readonly start?: number; readonly end?: number };
  readonly takes?: string;
  /** For a sheet that tells how the ground was before each spot of it came to its usual look. */
  readonly before?: { readonly start: number; readonly end: number };
}

/** What of the ground in a picture goes by date, as a recipe writes it. A date is a year, or a day in words. */
export interface ListsByDate {
  readonly lamps?: readonly ToldShare[];
  readonly ice?: readonly (ToldShare | (InEvenSteps & { readonly shares: readonly number[] }))[];
  readonly sea?: readonly (ToldHeight | (InEvenSteps & { readonly heights: readonly number[] }))[];
}
interface Told {
  readonly date: number | string;
}
type ToldShare = Told & { readonly share: number };
type ToldHeight = Told & { readonly metres: number };
/** Many numbers that stand as far apart as `every` says, from a date on. */
interface InEvenSteps extends Told {
  readonly every: string;
}

/** What a recipe says of the dates of a picture. */
export interface Dated extends InTime, ListsByDate {
  /** When some of its sheets show, each by its place in the list. */
  readonly sheets?: Readonly<Record<number, InTime>>;
}

/** A recipe that lies in a folder, for a map with nothing but a picture. */
export function pictureRecipe(
  folder: string,
  map: { readonly of: string; readonly source: string; readonly detail: number },
  sheets: readonly PictureSheet[],
  { life, takes, sheets: inTime = {}, ...lists }: Dated = {},
): RecipeFile {
  const { of, source, detail } = map;
  const evidence = [{ source, sure: 'made up' }];
  const inWords = sheets.map(({ times, timesHash, ...sheet }, at) => {
    const dated = { ...(times && timesHash && { times, 'times hash': timesHash }), ...inTime[at] };
    if ('folded' in sheet) {
      const { foldedHash, ...rest } = sheet;
      return { ...rest, 'folded hash': foldedHash, ...dated };
    }
    const { colourHash, groundHash, ...rest } = sheet;
    return { ...rest, 'colour hash': colourHash, 'ground hash': groundHash, ...dated };
  });
  const part = {
    part: 'map on a globe',
    name: 'from above',
    of,
    ...(life && { life }),
    detail,
    picture: { sheets: inWords, ...(takes && { takes }), ...lists },
    evidence,
  };
  return { path: `${folder}/from-above.json`, text: JSON.stringify([part]) };
}

/** Every whole face of a globe, one sheet for each. */
export const FACES_WHOLE: readonly OnSheet[] = [0, 1, 2, 3, 4, 5].map((face) => {
  return { face, level: 0, x: 0, y: 0, across: 1, up: 1 };
});
