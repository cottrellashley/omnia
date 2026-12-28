import type { TileEntry } from '../../contract/directory.ts';
import { STEPS_KEPT } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { MapOutside } from '../../contract/outside.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { compassAt, type Offset, wayTo } from '../../contract/plane.ts';
import type { Direction, Tile } from '../../contract/tiles.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { addSpan, compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { BUILT_UP } from '../../contract/years.ts';
import type { Block } from '../block.ts';
import type { Directory } from '../directory/reader.ts';
import { tilePagesOf } from '../directory/tiles.ts';
import { placeOnFace } from '../lives/place.ts';
import { wordOf } from '../map/entries.ts';
import type { Builds, BuiltUp } from './plans.ts';
import { lastsOn, shapesOn } from './years.ts';

/* What the directory says of all that is built as one shape, held against the recipes. */

/** The map of that shape as the outside of a ball in the directory tells of it, or nothing where it tells of none. */
export async function builtUpTold(directory: Directory, of: Id): Promise<MapOutside | undefined> {
  const { value } = await directory.read({ holds: 'thing', of });
  return value?.[0]?.way.at(-1)?.maps.find(({ name }) => name === BUILT_UP);
}

/**
 * Says what the directory leaves out of all that is built. For each plan, the finest tile under one of its corners has to
 * name a page on the first of its dates and on the last. That tile is only found through all those over it.
 */
export async function plansUntold(block: Block, directory: Directory, builds: Builds): Promise<string[]> {
  const { value: calendar } = calendarOf(block.release.calendar);
  const untold: string[] = [];
  for (const of of block.things) {
    const shapes = shapesOn(block, of, builds);
    if (shapes.length === 0) continue;
    const map = await builtUpTold(directory, of);
    if (!map) {
      untold.push(
        `The outside of "${of}" does not name the map "${BUILT_UP}", and buildings on it show as one shape.`,
      );
      continue;
    }
    const lasts = lastsOn(block, of);
    const read = await tilePagesOf(directory, { of, name: map.name, finest: map.finest });
    const entries = read.flatMap(({ entries = [] }) => entries);
    const late = entries.filter(({ cuts: [first], end }) => {
      return !first || compareDates(lasts.from, first.from) < 0 || compareDates(end, lasts.to) < 0;
    });
    if (late.length > 0) {
      untold.push(
        `The map "${BUILT_UP}" of "${of}" does not tell of ${late.length} tiles on all of its dates.`,
      );
    }
    const byTile = new Map(entries.map((entry) => [wordFor(entry), entry]));
    for (const { shape, from: _, ...sheet } of shapes) {
      const starts = startsUntold(shape, map.finest, (tile) => byTile.get(wordFor({ ...sheet, tile })));
      const [first] = starts.sort(compareDates);
      if (!first) continue;
      untold.push(
        [
          `The map "${BUILT_UP}" of "${of}" names no page for ${starts.length} buildings where they stand.`,
          `  The first of them stands from ${calendar?.inWords(first)} on.`,
        ].join('\n'),
      );
    }
  }
  return untold;
}

/** One tile of one layer on one plate, in one word. */
function wordFor({ layer, plate = NO_PLATE, tile }: Pick<TileEntry, 'layer' | 'plate' | 'tile'>): string {
  return JSON.stringify([layer, plate, wordOf(tile)]);
}

/** From when on each of those plans stands that no page is named for. */
function startsUntold(
  { radius, sheets }: BuiltUp,
  finest: number,
  entryOf: (tile: Tile) => TileEntry | undefined,
): ExactDate[] {
  return sheets.flatMap(({ middle, plans }) => {
    const compass = compassAt(middle);
    return plans.flatMap(({ outline, from, to }) => {
      const way = wayTo(compass, outline[0] as Offset, radius);
      const [cuts, last] = [entryOf(tileUnder(way, finest))?.cuts ?? [], addSpan(to, AN_INSTANT_BACK)];
      const dates = cuts.map(({ from }) => from);
      const isTold = [from, last].every((date) => {
        const cut = cuts[notchAt(dates, date)];
        return cut && 'page' in cut;
      });
      return isTold ? [] : [from];
    });
  });
}

const AN_INSTANT_BACK = { days: 0, nanoseconds: -1 };

/** The tile of a level that lies in a direction. */
function tileUnder(way: Direction, level: number): Tile {
  const { face, across, up } = placeOnFace(way, level);
  return { face, level, x: Math.floor(across / STEPS_KEPT), y: Math.floor(up / STEPS_KEPT) };
}
