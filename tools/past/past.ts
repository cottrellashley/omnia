import type { Cells } from './cells.ts';
import { Cells as Sheet } from './cells.ts';
import type { Box, Region, Square, Way } from './facts.ts';
import { farmsIn } from './farms.ts';
import type { Habits } from './habits.ts';
import { Happenings } from './happenings.ts';
import { Dates } from './made-ground.ts';
import { type Pier, piersOf } from './piers.ts';
import { type Gone, housesGone, type Rules } from './plots.ts';
import { markAlong, type Reach, reachOf } from './reach.ts';
import { type Road, roadsBetween } from './roads.ts';
import { Middles, Years } from './standing.ts';
import { largeBlocks, type Street, streetsGone, streetsOfToday } from './streets.ts';

/*
 * The past of a region: what is known of it today and at a few dates goes in, and out comes all that ever stood there,
 * each thing with the years in which it did.
 *
 * To see a date, take what had come by then and had not gone. No date is worked out from another one, so it is the same
 * world whichever way somebody came to it.
 */

/** The side of the cells in which the towns grow. */
const COARSE = 25;
/** The side of the cells in which ground is filled. */
const FINE = 10;
/** What happens in a square depends on so many metres round it. */
export const ROOM = 400;

/**
 * What these rules are called, and which version of them this is. One version gives the same past from the same facts for
 * ever. So whoever changes what comes out gives them the next number. A recipe names both in the source that it keeps for
 * what they worked out, by decision note D-0240.
 */
export const RULES = { name: 'the past of a region', version: 1 } as const;

export class Past {
  readonly region: Region;
  readonly rules: Rules;
  readonly roads: readonly Road[];
  /** All streets, those of today first. */
  readonly streets: readonly Street[];
  readonly piers: readonly Pier[];
  readonly #years: Years;

  constructor(region: Region, habits: Habits, ways: readonly Way[], isTown: (cells: Cells) => Uint8Array) {
    this.region = region;
    const cells = new Sheet(region.box, COARSE);
    const isRoad = new Uint8Array(cells.count);
    for (const { sort, line, bridge } of ways) {
      if (!bridge && (sort === 'main road' || sort === 'road')) markAlong(isRoad, cells, line, 0);
    }
    const reach: Reach = reachOf(region, habits, cells, isTown(cells), isRoad);
    const dates = new Dates(region, new Sheet(region.box, FINE), reach);
    this.roads = roadsBetween(region, ways, dates);
    const blocks = largeBlocks(region, habits, ways, dates);
    const happenings = new Happenings(region, dates.cells);
    const middles = new Middles(region.towns, habits.centre);
    this.rules = { today: region.today, habits, dates, blocks, happenings, middles };
    this.streets = [
      ...streetsOfToday(region, habits, ways, this.roads, dates),
      ...streetsGone(ways, blocks, dates),
    ];
    this.piers = piersOf(region, habits, dates);
    this.#years = new Years(region, habits, dates, blocks, happenings);
  }

  /** What stands and stood in one square. The square has to hold all that lies within `ROOM` of its box. */
  in(box: Box, { buildings }: Square): { readonly years: readonly number[]; readonly gone: readonly Gone[] } {
    const { open, lost } = this.region;
    const years = this.#years.of(buildings);
    const streets = this.streets.filter(({ line }) => meets(line, box, ROOM));
    const around = {
      buildings,
      years,
      streets,
      open: open.filter(({ ring }) => meets(ring, box, ROOM)),
      lost: lost.filter(({ ring }) => meets(ring, box, ROOM)),
    };
    return { years, gone: [...housesGone(box, ROOM, around, this.rules), ...farmsIn(box, this.rules)] };
  }
}

/** Whether the box round a line comes within so many metres of another box. */
export function meets(
  line: readonly (readonly [number, number])[],
  [west, south, east, north]: Box,
  room: number,
): boolean {
  let [left, low] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  let [right, top] = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const [x, y] of line) {
    [left, low] = [Math.min(left, x), Math.min(low, y)];
    [right, top] = [Math.max(right, x), Math.max(top, y)];
  }
  return left < east + room && right > west - room && low < north + room && top > south - room;
}
