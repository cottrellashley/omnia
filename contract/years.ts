import type { Checked } from './checked.ts';
import { NUMBERS_IN_TILE } from './grids.ts';
import type { ExactDate } from './time/dates.ts';
import { type Notches, notchAt, shareGone } from './time/notches.ts';

/*
 * A page of years says of the ground under each pixel of a tile from when until when a layer covers it.
 *
 * A town changes a little almost every year. A grid of distances shows it at one date, so a grid would be needed for
 * every change. Here each pixel has years of its own. So the date moves inside a page, and nothing has to be fetched.
 *
 * Each pixel holds two whole numbers of one byte: the date from which on it is covered, and the date from which on it no
 * longer is. The dates stand in the head of the page and are counted from 0. The page serves from the first of them on, so
 * a pixel that is covered from 0 on may have been so for long. `NOT_YET` stands for a date that does not come while the
 * page serves. A pixel that is never covered has it twice.
 *
 * On each of its dates a page is exact. From one date to the next the outline moves evenly from where it was to where it
 * will be. So whoever cooks a page gives it a date wherever much changes, and two that are next to each other where it all
 * changes at once.
 *
 * A pixel is covered once in a page and not twice. Where ground was given up and taken again, one page ends between the
 * two, and the directory names another from then on.
 *
 * The rows run as those of a grid of distances do, and there is the same gutter round them. `grids.ts` has both. But each
 * number is written as it is. Next to each other they are alike or have nothing to do with each other, so as differences
 * they would take half as much again.
 */

/**
 * The map with all that is built on a ball, as one shape. The cook makes it out of the buildings that stand there, so no
 * recipe gives a map of this name.
 */
export const BUILT_UP = 'built up';

/** How many dates a page of years has room for. */
export const MOST_DATES = 255;

/** Stands for a date that does not come while the page serves. */
export const NOT_YET = 255;

/** What the pixels of a page of years say, row by row. */
export interface Years {
  readonly from: Uint8Array<ArrayBuffer>;
  readonly until: Uint8Array<ArrayBuffer>;
}

/** Reads what follows the head of a page of years. */
export function yearsIn(rest: Uint8Array): Checked<Years> {
  if (rest.length !== 2 * NUMBERS_IN_TILE) {
    const fault = `This page should hold 2 grids of ${NUMBERS_IN_TILE} bytes, and it holds ${rest.length} bytes.`;
    return { fault };
  }
  return { value: { from: rest.slice(0, NUMBERS_IN_TILE), until: rest.slice(NUMBERS_IN_TILE) } };
}

/**
 * Which of its dates a page has reached, and how much of the way to the next is gone. It is one small number, so the chip
 * can be given it for a whole page.
 */
export function reachedIn(dates: Notches, date: ExactDate): number {
  const at = Math.max(0, notchAt(dates, date));
  const [last, next] = [dates[at], dates[at + 1]];
  return last && next ? at + shareGone(last, next, date) : at;
}

/**
 * How far a pixel lies inside of its years, from -1 to 1. Where it is more than 0, the layer covers the pixel. Read
 * smoothly between the middles of four pixels, it gives the outline.
 */
export function insideYears(from: number, until: number, reached: number): number {
  const inside = Math.min(2 * (reached - from) + 1, 2 * (until - reached) - 1);
  return Math.min(1, Math.max(-1, inside));
}
