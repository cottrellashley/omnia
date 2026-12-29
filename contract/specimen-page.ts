import type { Checked } from './checked.ts';
import type { Colour } from './forms.ts';
import type { SpecimenHeader } from './pages.ts';
import type { Point } from './places.ts';
import type { Moves } from './specimens.ts';

/*
 * A specimen as its page holds it.
 *
 * Every length is a share of the reach of the specimen. Every place is counted from the pin, which is where the way down
 * goes on, or the middle where it ends. So what lies near the pin keeps its place however close the view comes.
 *
 * After the list come rows of four numbers, 16 bytes each, just as the chip reads them. So nobody has to unpack them.
 *
 * | Rows | What |
 * |---|---|
 * | 3 for each form | Its one end and its radius there. Its other end and its radius there. How far along its thread it starts and ends, its sort and its surface, and the sides that it has |
 * | 1 for each flat side | The way out of it, and how far it lies from the middle of its solid |
 * | 2 for each copy | Its place and its size, and its turn |
 * | 2 for each grain | Its seed and how far it has grown, and its sort |
 * | The cells of a block of grains | Twelve bytes and four empty ones for each: the grains that lie near it |
 */

/** Which form a row speaks of. The number stands in the row, and the surface stands beside it. */
export const FORMS = { ball: 0, egg: 1, rod: 2, solid: 3, grains: 4 } as const;

/** How many rows each of them takes. */
export const ROWS = { form: 3, side: 1, copy: 2, grain: 2, cell: 1 } as const;

/** How many bytes a row takes, and how many rows a page holds at most. */
export const BYTES_A_ROW = 16;
export const MOST_ROWS = 16_384;

/** How many more things a page holds at most: pieces, clouds of dots, surfaces that differ, and sorts of grain. */
export const MOST_OF = { pieces: 32, clouds: 16, surfaces: 64, sorts: 64 } as const;

/** The one entry of a page of a specimen. */
export interface SpecimenOnPage {
  readonly shows: 'picture' | 'diagram';
  /** Where the middle of the specimen lies. */
  readonly middle: Point;
  readonly medium: { readonly dark: Colour; readonly light: Colour; readonly sight?: number };
  readonly surfaces: readonly SurfaceOnPage[];
  readonly pieces: readonly PieceOnPage[];
  readonly block?: BlockOnPage;
  /**
   * The block that was cut out of a surface, where there is one: which piece it is in, and which form of that piece it is.
   * Its fifth flat side lies in that surface.
   */
  readonly cutOut?: readonly [piece: number, form: number];
  /** Which of its surfaces the one looks like that goes on round it, where the recipe tells that. */
  readonly round?: number;
}

export interface SurfaceOnPage {
  readonly wash: Colour;
  readonly rough: number;
  readonly clear: number;
  readonly glow: number;
  readonly look?: string;
  readonly wide?: number;
}

/** Which rows a piece has: the first of them, and how many. Both count what is meant, and not rows. */
export type Some = readonly [first: number, count: number];

export interface PieceOnPage {
  readonly forms: Some;
  readonly copies: Some;
  readonly repeat?: {
    readonly steps: readonly [Point, Point, Point];
    readonly counts: readonly [number, number, number];
    readonly within: number;
  };
  readonly dots: readonly DotsOnPage[];
  readonly moves: Moves;
  readonly inTheWay: 'stays' | 'makes way' | 'is cut';
  /** Whether any of its forms is clear, and whether any is not. Each is drawn by a pass of its own. */
  readonly hasClear: boolean;
  readonly hasSolid: boolean;
}

export interface DotsOnPage {
  readonly count: number;
  readonly at: Point;
  readonly pixels: number;
  /** How far they reach, or the shell round which they lie. */
  readonly within?: number;
  readonly shell?: { readonly radius: number; readonly number: number };
  readonly seed: number;
  readonly surface: number;
}

/** A block of grains: how far it reaches, how many cells it has along each axis, and the surface of each sort. */
export interface BlockOnPage {
  readonly box: Point;
  readonly cells: Point;
  /** How wide a grain is on the whole. */
  readonly each: number;
  readonly sorts: readonly number[];
}

/** A specimen, out of its page. */
export interface OpenSpecimen {
  readonly entry: SpecimenOnPage;
  /** All the rows, as they go to the chip. */
  readonly rows: Uint8Array<ArrayBuffer>;
}

export function specimenIn(
  { forms, sides, copies, grains, cells }: SpecimenHeader,
  entries: readonly SpecimenOnPage[],
  rest: Uint8Array<ArrayBuffer>,
): Checked<OpenSpecimen> {
  const rows =
    forms * ROWS.form + sides * ROWS.side + copies * ROWS.copy + grains * ROWS.grain + cells * ROWS.cell;
  const [entry] = entries;
  if (!entry || rest.length !== rows * BYTES_A_ROW) {
    const fault = `This page should hold a specimen of ${rows} rows, and it holds ${rest.length} bytes. Ask again.`;
    return { fault };
  }
  // A copy of its own, so that it can be handed to another thread and starts at a whole word.
  return { value: { entry, rows: rest.slice() } };
}
