import type { Cut } from '../../contract/outside.ts';
import { type PageLink, VERSION, type YearsHeader } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import type { Offset } from '../../contract/plane.ts';
import { TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Notches } from '../../contract/time/notches.ts';
import { GLOBE } from '../map/drawing.ts';
import { contentPage, type PageFile } from '../page.ts';
import { closedIn, nearTo, type PlanOnFace, roundATile } from './closing.ts';
import { coarserOf, withGutter } from './coarser.ts';
import { cutByDate, type Lasting } from './cut.ts';
import { type Box, boxOf, lieOf, pixelsOf } from './face.ts';
import { isBare, type Runs } from './runs.ts';

/** All that shows as one shape, to be drawn on the tiles of every level. */
export interface YearsToDraw extends Pick<YearsHeader, 'of' | 'part' | 'layer' | 'plate'> {
  readonly radius: number;
  /** Up to this width, in metres, the ground between two plans belongs to the shape. */
  readonly gaps: number;
  /** The finest level of the tiles. */
  readonly finest: number;
  /** About how many bytes each page of them may take over the line. */
  readonly room: number;
  /** Every date on which anything is begun or gone, in order. */
  readonly dates: Notches;
  readonly sheets: readonly SheetToDraw[];
}

/** The plans on one flat sheet, which touches the ball in its middle, in the order of their starts. */
export interface SheetToDraw {
  readonly middle: Pair;
  readonly plans: readonly PlanToDraw[];
}

/** The line round a plan, and when it stands, as places in the list of dates. What stays has the length of that list. */
export interface PlanToDraw extends Lasting {
  readonly outline: readonly Offset[];
}

/** What the tiles show, each with its cuts. Those that are not named never show anything. */
export interface DrawnYears {
  readonly told: readonly { readonly tile: Tile; readonly cuts: readonly Cut<PageLink>[] }[];
  /** Every page that was made. */
  readonly tiles: readonly PageLink[];
}

/** Draws the shape on the tiles of every level, and gives the files of their pages with them. */
export async function drawYears(given: YearsToDraw): Promise<{ drawn: DrawnYears; files: PageFile[] }> {
  const { radius, gaps, finest, room, dates, sheets, ...head } = given;
  const [told, files]: [DrawnYears['told'][number][], PageFile[]] = [[], []];
  for (const { face } of GLOBE) {
    let squares = finestSquares(face, given);
    for (let level = finest; level >= 0 && squares.size > 0; level -= 1) {
      for (const tile of tilesWith(squares, face, level)) {
        const cuts: Cut<PageLink>[] = [];
        const { runs, lasting } = tile;
        for (const { dates: chosen, years } of cutByDate(runs, lasting, dates, room)) {
          const header: YearsHeader = {
            contract: VERSION,
            holds: 'years',
            ...head,
            tile: tile.tile,
            dates: chosen,
          };
          const page = await contentPage(header, [], [years.from, years.until]);
          files.push(page);
          cuts.push({ from: chosen[0] as ExactDate, page: page.name, bytes: page.file.length });
        }
        const gone = dates[lasting.until];
        if (gone) cuts.push({ from: gone, nothing: true });
        told.push({ tile: tile.tile, cuts });
      }
      squares = nextSquares(squares);
    }
  }
  return {
    drawn: { told, tiles: files.map(({ name, file }) => ({ page: name, bytes: file.length })) },
    files,
  };
}

/**
 * A square of a face as large as a tile, in which something stands. It can lie past the edge of the face. Then it is no
 * tile, and is there for the grids of those beside it.
 */
interface Square {
  readonly x: number;
  readonly y: number;
  /** From when on anything stands in it, even if it is too small for any pixel, and until when. */
  readonly lasting: Lasting;
  /** When each of its pixels is covered. Left out where none ever is. */
  readonly runs?: Runs;
}

type Squares = Map<string, Square>;

const wordFor = (x: number, y: number) => `${x} ${y}`;

/** The squares of the finest level, from the plans themselves. */
function finestSquares(face: number, { radius, gaps, finest, sheets }: YearsToDraw): Squares {
  const margin = roundATile(pixelsOf(face, finest, radius, 0), gaps);
  const pixels = pixelsOf(face, finest, radius, margin);
  const plans = sheets.flatMap(({ middle, plans }) => {
    const lie = lieOf(middle, face);
    return plans.flatMap((plan): PlanOnFace[] => {
      const box = boxOf(pixels, lie, plan.outline, nearTo(gaps));
      return box ? [{ ...plan, lie, box }] : [];
    });
  });
  const near = new Map<string, { readonly x: number; readonly y: number; readonly plans: PlanOnFace[] }>();
  for (const plan of plans.sort((a, b) => a.from - b.from)) {
    for (const [x, y] of squaresNear(plan.box, margin)) {
      const square = near.get(wordFor(x, y)) ?? { x, y, plans: [] };
      near.set(wordFor(x, y), square);
      square.plans.push(plan);
    }
  }
  const squares: Squares = new Map();
  for (const [word, { x, y, plans }] of near) {
    const runs = closedIn({ x, y }, plans, pixels, gaps);
    const inIt = plans.filter(({ box }) => {
      return squaresNear(box, 0).some(([column, row]) => column === x && row === y);
    });
    const lasting = together([...inIt, ...lastingOf(runs)]);
    if (lasting) squares.set(word, { x, y, lasting, ...(!isBare(runs) && { runs }) });
  }
  return squares;
}

/** The squares that a box of pixels lies in, or comes so many pixels near to. */
function squaresNear({ left, right, bottom, top }: Box, margin: number): [x: number, y: number][] {
  const squareOf = (pixel: number) => Math.floor(pixel / TILE_PIXELS);
  const all: [number, number][] = [];
  for (let y = squareOf(bottom - margin); y <= squareOf(top - 1 + margin); y += 1) {
    for (let x = squareOf(left - margin); x <= squareOf(right - 1 + margin); x += 1) all.push([x, y]);
  }
  return all;
}

/** From the first of some starts to the last of the ends. */
function together(all: readonly Lasting[]): Lasting | undefined {
  if (all.length === 0) return undefined;
  return all.reduce(({ from, until }, next) => {
    return { from: Math.min(from, next.from), until: Math.max(until, next.until) };
  });
}

/** From when on any of some pixels is covered, and until when. It is a list of one, or of none where none ever is. */
function lastingOf(runs: Runs): readonly Lasting[] {
  if (isBare(runs)) return [];
  let [from, until] = [Number.POSITIVE_INFINITY, 0];
  for (let at = 0; at < runs.list.length; at += 2) {
    from = Math.min(from, runs.list[at] as number);
    until = Math.max(until, runs.list[at + 1] as number);
  }
  return [{ from, until }];
}

interface TileToCut {
  readonly tile: Tile;
  readonly runs: Runs;
  readonly lasting: Lasting;
}

/**
 * The tiles of a level that have anything to show, or that something stands in. A shape that ends at the edge of a tile
 * has its line drawn on both sides of that edge. So a tile counts where its grid holds anything, and that reaches a little
 * past its edges. Each of them is put among the squares, because the tiles over it have to lead there.
 */
function* tilesWith(squares: Squares, face: number, level: number): Generator<TileToCut> {
  const beside = new Map<string, readonly [x: number, y: number]>();
  for (const { x, y } of squares.values()) {
    for (const up of [-1, 0, 1]) {
      for (const right of [-1, 0, 1]) beside.set(wordFor(x + right, y + up), [x + right, y + up]);
    }
  }
  const across = 2 ** level;
  for (const [word, [x, y]] of beside) {
    if (x < 0 || y < 0 || x >= across || y >= across) continue;
    const own = squares.get(word);
    const runs = withGutter((right, up) => squares.get(wordFor(x + right, y + up))?.runs);
    const lasting = together([...(own ? [own.lasting] : []), ...lastingOf(runs)]);
    if (!lasting) continue;
    squares.set(word, { ...own, x, y, lasting });
    yield { tile: { face, level, x, y }, runs, lasting };
  }
}

/** The squares of the next coarser level. */
function nextSquares(squares: Squares): Squares {
  const next: Squares = new Map();
  const over = Map.groupBy(squares.values(), ({ x, y }) => wordFor(Math.floor(x / 2), Math.floor(y / 2)));
  for (const [word, inIt] of over) {
    const [first] = inIt as [Square];
    const [x, y] = [Math.floor(first.x / 2), Math.floor(first.y / 2)];
    const quarters = [0, 1, 2, 3].map((which) => {
      return squares.get(wordFor(2 * x + (which % 2), 2 * y + (which >> 1)))?.runs;
    });
    const runs = coarserOf(quarters);
    const lasting = together(inIt.map(({ lasting }) => lasting)) as Lasting;
    next.set(word, { x, y, lasting, ...(!isBare(runs) && { runs }) });
  }
  return next;
}
