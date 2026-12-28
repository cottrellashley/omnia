import type { Direction } from '../../contract/tiles.ts';
import { FACES, type Face, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';

/*
 * The shape of all that is built on a ball at one date, worked out the slow way: one pixel after another, and each from
 * the rule itself.
 *
 * Ground counts as near where it lies on a plan that stands, or no further than half a gap from one, and a 64th of that
 * more. A pixel of the finest level belongs to the shape where all the ground that lies no further than half a gap from
 * its middle counts as near. The ground is looked at in the middles of the pixels. A coarser pixel belongs to the shape
 * where at least two of the four finer ones in it do.
 *
 * All distances are straight lines through the ball, from middle to middle.
 */

/** Whether something holds. It is left open where two lengths come so close that rounding decides. */
export type Perhaps = boolean | undefined;

/** The corners of a plan, each as a way from the middle of the ball. */
export type PlanOnBall = readonly Direction[];

export interface Ball {
  readonly radius: number;
  /** Up to this width, in metres, the ground between two plans belongs to the shape. */
  readonly gaps: number;
  /** The level of the finest tiles. */
  readonly finest: number;
}

/** The share by which two lengths may differ and still be called the same: between ground and a plan, and between pixels. */
const [CLOSE_TO_A_PLAN, CLOSE_TO_A_PIXEL] = [1 / 1000, 1 / 200];

/**
 * `isCovered` says whether a pixel belongs to the shape. The pixels of a level are counted from the left and from the
 * bottom of a face, and go on past its edges.
 */
export function shapeOf(plans: readonly PlanOnBall[], { radius, gaps, finest }: Ball) {
  const reach = gaps / 2;
  const all = plans.map((corners) => {
    const inMetres = corners.map((corner) => times(corner, radius));
    return { corners: inMetres, ...roundOf(inMetres) };
  });
  const whole = roundOf(all.flatMap(({ corners }) => corners));
  const place = placesOn(radius);
  const pixel = (Math.PI * radius) / 2 / TILE_PIXELS / 2 ** finest;
  /** What has been worked out before, for the pixels of one face at one level. */
  const known = new Map<string, Map<number, Perhaps>>();
  const once = (sort: string, column: number, row: number, work: () => Perhaps): Perhaps => {
    const held = known.get(sort) ?? new Map<number, Perhaps>();
    known.set(sort, held);
    const at = row * 2 ** 26 + column;
    if (!held.has(at)) held.set(at, work());
    return held.get(at);
  };

  /** Whether a pixel of the finest level counts as near a plan. */
  function isNear(face: number, column: number, row: number): Perhaps {
    return once(`near, on ${face}`, column, row, () => {
      const at = place(face, finest, column, row);
      const limit = reach * (1 + 1 / 64);
      let nearest = Number.POSITIVE_INFINITY;
      for (const { corners, middle, round } of all) {
        if (apart(at, middle) <= round + 2 * reach) nearest = Math.min(nearest, farFrom(corners, at));
      }
      return isLess(nearest, limit, CLOSE_TO_A_PLAN);
    });
  }

  function isFineCovered(face: number, column: number, row: number): Perhaps {
    // Its own middle is among all that ground. To ask for it first saves the most.
    if (isNear(face, column, row) === false) return false;
    const here = place(face, finest, column, row);
    // On a side of a face, a pixel is 0.71 times as large one way as in its middle, and nowhere less.
    const window = Math.ceil((1.5 * reach) / pixel) + 1;
    let answer: Perhaps = true;
    for (let up = -window; up <= window; up += 1) {
      for (let aside = -window; aside <= window; aside += 1) {
        const isAsked = isLess(
          apart(here, place(face, finest, column + aside, row + up)),
          reach,
          CLOSE_TO_A_PIXEL,
        );
        if (isAsked === false) continue;
        const near = isNear(face, column + aside, row + up);
        if (near === false && isAsked) return false;
        if (near !== true) answer = undefined;
      }
    }
    return answer;
  }

  /** Whether nothing in a tile and in the ground round it can belong to the shape, because every plan lies far aside. */
  function isAside({ face, level, x, y }: Tile): boolean {
    const wide = pixel * TILE_PIXELS * 2 ** (finest - level);
    const middle = place(face, level, (x + 0.5) * TILE_PIXELS, (y + 0.5) * TILE_PIXELS);
    // The corners of a square lie 0.71 of its width from its middle, and those of its gutter 0.73.
    return apart(middle, whole.middle) > whole.round + 0.8 * wide;
  }

  function isCovered(face: number, level: number, column: number, row: number): Perhaps {
    const wide = pixel * 2 ** (finest - level);
    if (apart(place(face, level, column, row), whole.middle) > whole.round + wide) return false;
    return once(`at ${level}, on ${face}`, column, row, () => {
      if (level === finest) return isFineCovered(face, column, row);
      const finer = [0, 1, 2, 3].map((which) => {
        return isCovered(face, level + 1, 2 * column + (which % 2), 2 * row + Math.floor(which / 2));
      });
      const surely = finer.filter((one) => one).length;
      const perhaps = finer.filter((one) => one === undefined).length;
      if (surely >= 2) return true;
      return surely + perhaps >= 2 ? undefined : false;
    });
  }
  return { isAside, isCovered };
}

type Vector = readonly [x: number, y: number, z: number];

/** Finds the middle of a pixel of a face, in metres from the middle of the ball. */
function placesOn(radius: number) {
  const tangents = new Map<number, Map<number, number>>();
  const tangentOf = (level: number, at: number) => {
    const held = tangents.get(level) ?? new Map<number, number>();
    tangents.set(level, held);
    const share = (at + 0.5) / (TILE_PIXELS * 2 ** level);
    const tangent = held.get(at) ?? Math.tan((share - 0.5) * (Math.PI / 2));
    held.set(at, tangent);
    return tangent;
  };
  return (face: number, level: number, column: number, row: number): Vector => {
    const { middle, right, up } = FACES[face] as Face;
    const [u, v] = [tangentOf(level, column), tangentOf(level, row)];
    const onCube = plus(middle, plus(times(right, u), times(up, v)));
    return times(onCube, radius / length(onCube));
  };
}

/** A ball that holds some places: its middle, and how far it reaches. */
function roundOf(places: readonly Vector[]): { readonly middle: Vector; readonly round: number } {
  const middle = times(places.reduce(plus), 1 / places.length);
  return { middle, round: places.reduce((most, place) => Math.max(most, apart(place, middle)), 0) };
}

/** How far a place on the ball lies from a plan. It is 0 for a place on it. */
export function farFrom(corners: readonly Vector[], at: Vector): number {
  const up = times(at, 1 / length(at));
  let [turned, nearest] = [0, Number.POSITIVE_INFINITY];
  for (const [which, corner] of corners.entries()) {
    const next = corners[(which + 1) % corners.length] as Vector;
    const [from, to, edge] = [minus(corner, at), minus(next, at), minus(next, corner)];
    turned += Math.atan2(dot(up, cross(from, to)), dot(from, to));
    const share = Math.min(1, Math.max(0, -dot(from, edge) / dot(edge, edge)));
    nearest = Math.min(nearest, length(plus(from, times(edge, share))));
  }
  // Seen from inside, the corners go once all the way round. Seen from outside, they come back without that.
  return Math.abs(turned) > Math.PI ? 0 : nearest;
}

function isLess(one: number, other: number, close: number): Perhaps {
  if (Math.abs(one - other) <= other * close) return undefined;
  return one < other;
}

const apart = (a: Vector, b: Vector) => length(minus(a, b));
const length = ([x, y, z]: Vector) => Math.sqrt(x * x + y * y + z * z);
const times = ([x, y, z]: Vector, by: number): Vector => [x * by, y * by, z * by];
const plus = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = ([ax, ay, az]: Vector, [bx, by, bz]: Vector): Vector => {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
};
