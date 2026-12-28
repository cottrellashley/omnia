import { along } from './cells.ts';
import { draw, numberOf } from './draws.ts';
import type { Point, Region, Shore } from './facts.ts';
import type { Habits } from './habits.ts';
import type { Dates } from './made-ground.ts';

/*
 * The piers of a harbour.
 *
 * A stretch of shore has a place for a pier every few metres, and the years decide which of the places are used. A pier
 * reaches out as far as was usual in its time, and as far as the water before it is free.
 */

export interface Pier {
  readonly id: string;
  readonly at: Point;
  /** The way in which its width runs, one metre long. */
  readonly way: Point;
  readonly width: number;
  readonly long: number;
  readonly shed: boolean;
  readonly from: number;
  readonly to: number;
}

/** The places for piers lie so far apart. */
const APART = 24;
/** So much water stays free before the end of a pier. */
const FREE = 90;
/** Ships in boxes of steel need no piers. From this year on they were given up, and all were within twenty years. */
const GIVEN_UP = 1974;

export function piersOf(region: Region, habits: Habits, dates: Dates): Pier[] {
  return region.shores.flatMap((shore, number) => piersAlong(shore, number, habits, dates));
}

function piersAlong(shore: Shore, number: number, habits: Habits, dates: Dates): Pier[] {
  const { line, from: start, to: end = Number.POSITIVE_INFINITY } = shore;
  const piers: Pier[] = [];
  let count = 0;
  along(line, APART, (onLine, way) => {
    count += 1;
    // The line is the shore once the ground behind it had been filled.
    const filled = Math.min(end - 1, start + 40);
    const into = toWater(onLine, way, filled, dates);
    if (!into) return;
    const place = `${number}/${count}`;
    const own = numberOf(`shore/${place}`);
    const at = atWater(onLine, into, filled, dates);
    const behind = dates.settledAt(at[0] - into[0] * 20, at[1] - into[1] * 20);
    let from = Math.max(start + 2, behind + 3, (habits.piers[0]?.[0] ?? Number.POSITIVE_INFINITY) as number);
    const until = Math.min(end, GIVEN_UP + 20 * draw(own, 1));
    for (let turn = 0; from < until && turn < 9; turn += 1) {
      const kind = habits.piers.findLastIndex(([year]) => year <= from);
      const [, apart, usual, width, sheds] = habits.piers[kind] as Habits['piers'][number];
      const next = habits.piers[kind + 1]?.[0] ?? until;
      const every = Math.max(1, Math.round(apart / APART));
      const isUsed = (count + number) % every === Math.floor(every / 2);
      const long = isUsed
        ? lengthFrom(at, into, usual * (0.82 + 0.3 * draw(own, 30 + turn)), from, dates)
        : 0;
      const to = isUsed ? Math.min(until, Math.max(next, from + 14 + 22 * draw(own, 10 + turn))) : next;
      if (long >= 18) {
        piers.push({
          id: `pier/${place}.${turn}`,
          at: [at[0] + into[0] * (long / 2 - 4), at[1] + into[1] * (long / 2 - 4)],
          way: [0 - into[1], into[0]],
          width,
          long: long + 8,
          shed: draw(own, 50 + turn) < sheds,
          from,
          to,
        });
      }
      from = to;
    }
  });
  return piers;
}

/** The way from a shore out to the water, or nothing where both sides are the same. */
function toWater([x, y]: Point, [east, north]: Point, year: number, dates: Dates): Point | undefined {
  const wetOn = (side: number) =>
    [35, 60, 90].filter((far) => dates.isWet(x - north * side * far, y + east * side * far, year)).length;
  const [left, right] = [wetOn(1), wetOn(-1)];
  if (left === right) return undefined;
  return left > right ? [0 - north, east] : [north, 0 - east];
}

/** Where the water begins. A quay can lie between the street and the water. */
function atWater([x, y]: Point, [east, north]: Point, year: number, dates: Dates): Point {
  let far = 0;
  while (far < 95 && !dates.isWet(x + east * far, y + north * far, year)) far += 5;
  return [x + east * far, y + north * far];
}

function lengthFrom([x, y]: Point, [east, north]: Point, usual: number, year: number, dates: Dates): number {
  let free = 0;
  for (let far = 12; far <= usual + FREE; far += 8) {
    if (!dates.isWet(x + east * far, y + north * far, year)) break;
    free = far;
  }
  return Math.min(usual, free - FREE);
}
