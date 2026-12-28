import { expect } from 'vitest';
import { acrossGrid, distanceOf } from '../../contract/grids.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { MOST_STRAY } from '../../cook/globe/growth.ts';
import { placeIn, type Shown } from './loader.ts';
import { middleOfPixel, type Random } from './shapes.ts';
import { angleFrom, cornersOn, type Sheet } from './truth.ts';

/** What the pages show of one square of a globe. */
export interface OnPage<Grid> {
  readonly tile: Tile;
  readonly pixels: number;
  readonly shown: Shown<Grid>;
  /** The distance at a place in the grid. */
  readonly read: (place: number) => number;
}

/** Holds some pixels of a grid against the outlines of the recipe at a date. With long outlines each takes a while. */
export function holdToRecipe<Grid>(
  random: Random,
  sheet: Sheet,
  date: ExactDate,
  page: OnPage<Grid>,
  pixelsHeld = 10,
): void {
  const { tile, pixels, shown, read } = page;
  const truth = cornersOn(sheet, date);
  const pixel = Math.PI / 2 / pixels / 2 ** tile.level;
  // Between two keys the outline may stray by so much. At a key it may not, and there the distance is held as well.
  const mayStray = shown.next && shown.share > 0 ? MOST_STRAY + 1 / 16 : 1e-6;
  for (let look = 0; look < pixelsHeld; look += 1) {
    const [column, row] = [random(0, acrossGrid(pixels)), random(0, acrossGrid(pixels))];
    const distance = angleFrom(truth, middleOfPixel(tile, pixels, column, row)) / pixel;
    const told = read(placeIn(pixels, column, row));
    const where = [
      `layer "${sheet.layer.name}", ${JSON.stringify(tile)} at ${column}, ${row} on day ${date.day}`,
      `the pages say ${told} pixels, and the recipe ${distance}`,
    ].join(': ');
    if (Math.abs(distance) > mayStray) expect(told > 0, where).toBe(distance > 0);
    if (shown.next && shown.share > 0) continue;
    const furthest = distanceOf(255);
    const held = Math.max(-furthest, Math.min(furthest, distance));
    expect(Math.abs(told - held), where).toBeLessThanOrEqual(1 / 16 + 1e-6);
  }
}
