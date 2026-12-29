import type { Point } from '../../contract/places.ts';

/* What is where in a sample of matter, asked in the plainest way there is. */

/** The seed of a grain, and how much further than the others it has grown. */
export interface Seed {
  readonly at: Point;
  readonly grown: number;
}

/** All seeds of a block in the order in which a place lies near them. It belongs to the grain of the first. */
export function seedsRound(place: Point, seeds: readonly Seed[]): number[] {
  const far = seeds.map(({ at, grown }) => {
    return Math.hypot(place[0] - at[0], place[1] - at[1], place[2] - at[2]) - grown;
  });
  return [...far.keys()].sort((a, b) => (far[a] as number) - (far[b] as number) || a - b);
}

/**
 * Whether a place lies in the smallest solid that holds some corners. It does so where it lies between some four of them,
 * and nowhere else.
 */
export function isBetween(place: Point, corners: readonly Point[]): boolean {
  const all = [...corners.keys()];
  return all.some((a) => {
    return all.slice(a + 1).some((b) => {
      return all.slice(b + 1).some((c) => {
        return all.slice(c + 1).some((d) => {
          return isInFour(place, [a, b, c, d].map((at) => corners[at]) as [Point, Point, Point, Point]);
        });
      });
    });
  });
}

/** With the place put for each corner in turn, the four hold as much as before between them, and no less than nothing. */
function isInFour(place: Point, four: readonly [Point, Point, Point, Point]): boolean {
  const whole = holds(four);
  if (whole === 0) return false;
  return four.every((_, at) => holds(four.with(at, place) as unknown as typeof four) / whole >= 0);
}

/** Six times what lies between four corners. It is less than nothing where they go round the other way. */
function holds([o, ...others]: readonly [Point, Point, Point, Point]): number {
  const from = ([x, y, z]: Point): Point => [x - o[0], y - o[1], z - o[2]];
  const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = [from(others[0]), from(others[1]), from(others[2])];
  return ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
}

/** A flat side of a solid: the way out of it, and how far it lies from the middle. */
export interface SideOfSolid {
  readonly out: Point;
  readonly far: number;
}

/**
 * Where a line goes into what lies behind all of these sides, and where it comes out. Each side is asked in turn: the line
 * is in once it is behind the last of those that it goes in by, and out as soon as it is before one of the others.
 */
export function throughSides(
  start: Point,
  way: Point,
  sides: readonly SideOfSolid[],
): readonly [enters: number, leaves: number] | undefined {
  const along = ([x, y, z]: Point, [a, b, c]: Point) => x * a + y * b + z * c;
  const met = sides.map(({ out, far }) => ({ away: far - along(start, out), toward: along(way, out) }));
  if (met.some(({ away, toward }) => toward === 0 && away < 0)) return undefined;
  const enters = Math.max(...met.filter(({ toward }) => toward < 0).map(({ away, toward }) => away / toward));
  const leaves = Math.min(...met.filter(({ toward }) => toward > 0).map(({ away, toward }) => away / toward));
  return enters <= leaves ? [enters, leaves] : undefined;
}
