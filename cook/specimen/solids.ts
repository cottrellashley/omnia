import type { Block } from '../../contract/forms.ts';
import type { Point } from '../../contract/places.ts';
import { CannotCook } from '../cannot.ts';
import { chanceOf } from './chance.ts';
import { cross, dot, lengthOf, minus, plus, times, wayOf } from './turns.ts';

/** One flat side: the way out of it, and how far it lies from the middle of the solid along that way. */
export interface Side {
  readonly out: Point;
  readonly far: number;
}

/** A solid with flat sides, as the chip gets it: what lies behind every one of its sides. */
export interface Flat {
  readonly middle: Point;
  /** The radius of a ball round the middle that holds all of it. */
  readonly radius: number;
  readonly sides: readonly Side[];
}

/** The most sides that a solid can have, because each pixel of it asks every one of them. */
export const MOST_SIDES = 32;

/** The smallest solid that holds all these corners. */
export function solidRound(corners: readonly Point[], called: string): Flat {
  const least = corners.reduce(
    (least, corner) => least.map((at, axis) => Math.min(at, corner[axis] as number)) as unknown as Point,
  );
  const most = corners.reduce(
    (most, corner) => most.map((at, axis) => Math.max(at, corner[axis] as number)) as unknown as Point,
  );
  const middle = times(plus(least, most), 0.5);
  const from = corners.map((corner) => minus(corner, middle));
  const radius = Math.max(...from.map(lengthOf));
  const nearly = 1e-6 * radius;
  const sides: Side[] = [];
  for (let a = 0; a < from.length; a += 1) {
    for (let b = a + 1; b < from.length; b += 1) {
      for (let c = b + 1; c < from.length; c += 1) {
        const side = sideThrough(from[a] as Point, from[b] as Point, from[c] as Point, radius);
        if (!side) continue;
        // It is a side where every corner lies on it or behind it.
        const away = from.map((corner) => dot(corner, side.out) - side.far);
        const isSide = away.every((away) => away <= nearly);
        const isBack = away.every((away) => away >= -nearly);
        const held = isSide ? side : isBack ? { out: times(side.out, -1), far: 0 - side.far } : undefined;
        if (held && !sides.some((other) => isSame(other, held, radius))) sides.push(held);
      }
    }
  }
  if (sides.length < 4) {
    throw new CannotCook(
      `${called} has corners that all lie in one plane, so they hold no solid. Move one of them.`,
    );
  }
  if (sides.length > MOST_SIDES) {
    const said = `${called} has ${sides.length} sides, and a solid has ${MOST_SIDES} at most. Give fewer corners, or build it from several solids.`;
    throw new CannotCook(said);
  }
  return { middle, radius, sides };
}

function sideThrough(a: Point, b: Point, c: Point, size: number): Side | undefined {
  const out = cross(minus(b, a), minus(c, a));
  // Three corners in one line make no side.
  if (lengthOf(out) < 1e-9 * size * size) return undefined;
  const way = wayOf(out);
  return { out: way, far: dot(way, a) };
}

function isSame(one: Side, other: Side, size: number): boolean {
  return dot(one.out, other.out) > 1 - 1e-9 && Math.abs(one.far - other.far) < 1e-5 * size;
}

/** A box that reaches so far from its middle along each axis. */
export function boxOf([x, y, z]: Point): Flat {
  return {
    middle: [0, 0, 0],
    radius: lengthOf([x, y, z]),
    sides: [
      { out: [1, 0, 0], far: x },
      { out: [-1, 0, 0], far: x },
      { out: [0, 1, 0], far: y },
      { out: [0, -1, 0], far: y },
      { out: [0, 0, 1], far: z },
      { out: [0, 0, -1], far: z },
    ],
  };
}

const ENDS = [-1, 1] as const;
const EDGES = [
  [0, 1],
  [0, 2],
  [1, 2],
] as const;

/** A box whose edges and corners have been cut off flat, each by an amount of its own and a little askew. */
export function wornBox({ box, worn, broken = 0, seed }: Block['block'], called: string): Flat {
  if (Math.max(worn, broken) * 2 > Math.min(...box)) {
    const said = `${called} loses more at its edges or corners than it has. Give "worn" and "broken" at most half of the smallest number in "box".`;
    throw new CannotCook(said);
  }
  const { middle, radius, sides } = boxOf(box);
  const chance = chanceOf(seed);
  // The plane through a corner of the box, or along one of its edges, moved in by so much.
  const cut = (way: Point, off: number): Side => {
    const out = wayOf(way);
    const corner = way.map((part, axis) => Math.sign(part) * (box[axis] as number)) as unknown as Point;
    return { out, far: dot(out, corner) - off };
  };
  const askew = () => chance.between(0.8, 1.25);
  const edges = EDGES.flatMap(([one, other]) => {
    return ENDS.flatMap((first) =>
      ENDS.map((second) => {
        const way: [number, number, number] = [0, 0, 0];
        way[one] = first;
        way[other] = second * askew();
        return cut(way, worn * chance.between(0.3, 1.1));
      }),
    );
  });
  const corners = ENDS.flatMap((x) => ENDS.flatMap((y) => ENDS.map((z): Point => [x, y, z])));
  // One corner has lost a piece, and the one that is furthest from it a smaller one.
  const lost = Math.floor(chance.between(0, corners.length));
  const worst = corners.map((corner, nth) => {
    const off = worn * chance.between(0.8, 1.6);
    const more = nth === lost ? broken : nth === corners.length - 1 - lost ? 0.6 * broken : 0;
    return cut([corner[0] * askew(), corner[1] * askew(), corner[2] * askew()], off + more);
  });
  return { middle, radius, sides: [...sides, ...edges, ...worst] };
}
