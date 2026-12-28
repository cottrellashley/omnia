import type { Point } from '../../contract/places.ts';
import { seedIn, thrown } from '../../contract/seeds.ts';
import { AGAIN } from '../../contract/webs.ts';

/*
 * The grid of empty places that all webs lie in, written once more from the words of `contract/webs.ts`. It looks at every
 * cube round about, and tries each two, three and four of the empty places there, so it is slow, and easy to see to be right.
 */

interface EmptyPlace {
  /** The way to its middle. */
  readonly way: Point;
  /** How far that is, as a web counts: the square of the way, less the more the larger the empty place is. */
  readonly square: number;
  /** How much of what was in it has come together round it. */
  readonly left: number;
}

/** All empty places round a place in the grid, from the nearest on. */
export function emptyPlacesRound(place: Point): readonly EmptyPlace[] {
  const all: EmptyPlace[] = [];
  for (let x = -2; x <= 2; x += 1) {
    for (let y = -2; y <= 2; y += 1) {
      for (let z = -2; z <= 2; z += 1) {
        const [right, up, on] = place;
        const cube = [Math.floor(right) + x, Math.floor(up) + y, Math.floor(on) + z];
        // The same empty places come again after so many cubes, however far down one goes.
        const own = cube.reduce((seed, along) => seedIn(seed, (along + 1000 * AGAIN) % AGAIN), 1);
        const way = cube.map((from, axis) => {
          return from + thrown(own, axis) - (place[axis] as number);
        }) as unknown as Point;
        all.push({ way, square: dot(way, way) - 0.7 * thrown(own, 3), left: thrown(own, 4) });
      }
    }
  }
  return all.sort((a, b) => a.square - b.square);
}

/** Where some empty places meet. */
export interface Meeting {
  /** The way there, from the place that was asked for. */
  readonly way: Point;
  /** How much has come together there. */
  readonly full: number;
}

/** The nearest spot at which so many empty places are equally far, and no other is nearer: in a sheet, a thread or a knot. */
export function meetingNear(place: Point, many: 2 | 3 | 4): Meeting | undefined {
  const all = emptyPlacesRound(place);
  let nearest: Meeting | undefined;
  for (const some of choicesOf(all.slice(0, 12), many)) {
    const way = whereEquallyFar(some);
    if (!way || (nearest && dot(way, way) >= dot(nearest.way, nearest.way))) continue;
    const farFrom = ({ way: middle, square }: EmptyPlace) => square - 2 * dot(way, middle);
    const least = farFrom(some[0] as EmptyPlace) - 1e-9;
    if (all.some((other) => farFrom(other) < least)) continue;
    const mean = some.reduce((sum, { left }) => sum + left, 0) / many;
    nearest = { way, full: Math.min(1, Math.max(0, (mean - 0.2) / 0.6)) };
  }
  return nearest;
}

/** The shortest way to a spot that is equally far from all of these. */
function whereEquallyFar([first, ...others]: readonly EmptyPlace[]): Point | undefined {
  if (!first) return undefined;
  // Each of the others gives a plane that the spot lies in. Each plane is taken as seen from within those before it.
  let way: Point = [0, 0, 0];
  const planes: Point[] = [];
  for (const other of others) {
    let line = minus(other.way, first.way);
    let far = (other.square - first.square) / 2;
    for (const plane of planes) {
      const along = dot(line, plane);
      line = minus(line, times(along, plane));
      far -= along * dot(way, plane);
    }
    const long = Math.hypot(...line);
    if (long < 1e-9) return undefined;
    const plane = times(1 / long, line);
    planes.push(plane);
    way = minus(way, times(-far / long, plane));
  }
  return way;
}

/** Every choice of so many out of some things, in order. */
function choicesOf<Thing>(things: readonly Thing[], many: number): readonly (readonly Thing[])[] {
  if (many === 0) return [[]];
  return things.flatMap((thing, at) => {
    return choicesOf(things.slice(at + 1), many - 1).map((others) => [thing, ...others]);
  });
}

function dot(a: Point, b: Point): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function minus(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function times(by: number, [x, y, z]: Point): Point {
  return [by * x, by * y, by * z];
}
