import { sineAndCosine } from '../../../contract/angles.ts';
import { middleOfArea } from '../../../contract/footprints.ts';
import type { Offset } from '../../../contract/plane.ts';
import { boxOn, cornersOfYard, cutBy, isConvex, type Plan, piecesOf, type Ring, turn } from './polygon.ts';
import type { Corner, Solid } from './solid.ts';

/*
 * Roofs that slope.
 *
 * A roof is the lowest of a few planes over the plan of its building. So a gabled roof is two planes, whatever the plan
 * looks like, and each wall ends where the roof over it begins. A pyramid and a dome are rings instead, which draw
 * together over the middle. One that is cut ends in a level ring before that. Over a house round a yard a roof may go round,
 * with a ridge over each wing.
 */

/** A piece of a roof, leftward as it is seen from above. How high it lies is told over the walls. */
export type RoofPiece = readonly Corner[];

/** How high a plane lies over the walls: `rest + x * place[0] + y * place[1]`. */
interface Plane {
  readonly x: number;
  readonly y: number;
  readonly rest: number;
}

/**
 * How a roof with a slope lies over its plan, or nothing where no such roof can stand on it. The pieces of one plane come
 * together.
 */
export function slopesOver({ plan, roof }: Solid): RoofPiece[][] | undefined {
  if (roof.shape === 'flat' || roof.height <= 0) return undefined;
  if (roof.shape === 'dome' || roof.shape === 'pyramid' || roof.shape === 'cut') {
    const middle = middleOf(plan);
    if (middle && roof.shape === 'cut') return cutOff(plan.outline, middle, roof);
    if (middle && roof.shape !== 'cut') {
      const pieces = drawnTogether(plan.outline, middle, roof.height, PROFILES[roof.shape]);
      return pieces.map((piece) => [piece]);
    }
  }
  if (roof.goesRound) {
    const wings = wingsOf(plan);
    if (wings) return overWings(plan.outline, wings, roof.height);
  }
  const planes = planesOver(plan, roof);
  return planes && lowestOf(planes, piecesOf(plan));
}

/** The wings of a house round one yard. */
export interface Wings {
  /** For each corner of the outline, the one of the yard that belongs to it, and the one of the ridge halfway between. */
  readonly inside: Ring;
  readonly ridge: Ring;
  /** How far it is from the ridge to the wall over the narrowest of them. */
  readonly half: number;
}

/** There is no answer where a plan is no house round one yard, or where its wings run into each other. */
export function wingsOf(plan: Plan): Wings | undefined {
  const { outline } = plan;
  const inside = cornersOfYard(plan);
  if (!inside) return undefined;
  const ridge = outline.map(([x, y], at): Offset => {
    const [toX, toY] = inside[at] as Offset;
    return [(x + toX) / 2, (y + toY) / 2];
  });
  let half = Number.POSITIVE_INFINITY;
  for (const [low, high] of [
    [outline, ridge],
    [ridge, inside],
  ] as const) {
    for (const [at, a] of low.entries()) {
      const next = (at + 1) % low.length;
      const [b, c, d] = [low[next], high[next], high[at]] as [Offset, Offset, Offset];
      if (turn(a, b, c) <= 0 || turn(a, c, d) <= 0) return undefined;
      half = Math.min(half, turn(a, b, d) / Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2));
    }
  }
  return { inside, ridge, half };
}

/** Over each wing one slope down to the street and one down to the yard. */
function overWings(outline: Ring, { inside, ridge }: Wings, height: number): RoofPiece[][] {
  const at = (ring: Ring, up: number) => ring.map((place): Corner => [...place, up]);
  const slopes = (low: RoofPiece, high: RoofPiece) => {
    return low.flatMap((a, nth): RoofPiece[][] => {
      const next = (nth + 1) % low.length;
      const [b, c, d] = [low[next], high[next], high[nth]] as [Corner, Corner, Corner];
      return inOnePlane(a, b, c, d) ? [[[a, b, c, d]]] : [[[a, b, c]], [[a, c, d]]];
    });
  };
  const [street, top, yard] = [at(outline, 0), at(ridge, height), at(inside, 0)];
  return [...slopes(street, top), ...slopes(top, yard)];
}

/** Whether four corners lie in one plane, to a millimetre. */
function inOnePlane(a: Corner, b: Corner, c: Corner, d: Corner): boolean {
  const from = ([x, y, up]: Corner): Corner => [x - a[0], y - a[1], up - a[2]];
  const [u, v, w] = [from(b), from(c), from(d)];
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
  const long = Math.sqrt(normal[0] ** 2 + normal[1] ** 2 + normal[2] ** 2);
  return Math.abs(normal[0] * w[0] + normal[1] * w[1] + normal[2] * w[2]) < 0.001 * long;
}

/** How far out and how high the rings of a round roof lie, from the walls to the top. */
const PROFILES = {
  pyramid: [
    [1, 0],
    [0, 1],
  ],
  dome: [0, 22.5, 45, 67.5, 90].map((rise) => {
    const [high, out] = sineAndCosine(rise);
    return [out, high] as const;
  }),
} as const;

/** The middle of a plan without yards, where every edge can be seen from there. Over any other plan rings would fold. */
function middleOf({ outline, yards }: Plan): Offset | undefined {
  if (yards.length > 0) return undefined;
  const middle = middleOfArea(outline);
  const isSeen = outline.every((corner, at) => {
    return turn(corner, outline[(at + 1) % outline.length] as Offset, middle) > 0;
  });
  return isSeen ? middle : undefined;
}

/** From each edge of an outline a flat slope up to the same edge of its top, and that top. */
function cutOff(outline: Ring, [x, y]: Offset, { height, top, leans }: Solid['roof']): RoofPiece[][] {
  const ring = outline.map(([east, north]): Offset => {
    return [x + top * (east - x) + leans[0], y + top * (north - y) + leans[1]];
  });
  const slopes = outline.map((a, at): RoofPiece => {
    const next = (at + 1) % outline.length;
    const [b, highA, highB] = [outline[next], ring[at], ring[next]] as [Offset, Offset, Offset];
    return [
      [...a, 0],
      [...b, 0],
      [...highB, height],
      [...highA, height],
    ];
  });
  const level = piecesOf({ outline: ring, yards: [] });
  return [
    ...slopes.map((slope) => [slope]),
    level.map((piece) => piece.map((at): Corner => [...at, height])),
  ];
}

function drawnTogether(
  outline: Ring,
  [x, y]: Offset,
  height: number,
  profile: readonly (readonly [out: number, high: number])[],
): RoofPiece[] {
  return profile.slice(1).flatMap(([out, high], at) => {
    const [outBelow, highBelow] = profile[at] as readonly [number, number];
    const onRing = (corner: Offset, out: number, high: number): Corner => {
      // The lowest ring lies on the walls to the last bit.
      return out === 1
        ? [corner[0], corner[1], 0]
        : [x + out * (corner[0] - x), y + out * (corner[1] - y), high * height];
    };
    return outline.map((a, at): RoofPiece => {
      const b = outline[(at + 1) % outline.length] as Offset;
      const low = [onRing(a, outBelow, highBelow), onRing(b, outBelow, highBelow)];
      return out === 0 ? [...low, [x, y, height]] : [...low, onRing(b, out, high), onRing(a, out, high)];
    });
  });
}

function planesOver(plan: Plan, { shape, height, along, top }: Solid['roof']): Plane[] | undefined {
  const [ahead, north] = sineAndCosine(along);
  const { middle, long, wide } = boxOn(plan.outline, [ahead, north]);
  if (long < NARROW || wide < NARROW) return undefined;
  /** A plane that falls by so much for each metre that one goes some way from the middle, from a height there. */
  const falling = ([x, y]: Offset, by: number, from: number): Plane => {
    return { x: 0 - by * x, y: 0 - by * y, rest: from + by * (x * middle[0] + y * middle[1]) };
  };
  const [left, right, front, back]: [Offset, Offset, Offset, Offset] = [
    [0 - north, ahead],
    [north, 0 - ahead],
    [ahead, north],
    [0 - ahead, 0 - north],
  ];
  // Where no ring can draw together over a plan, a cut roof rises as a hipped one does, and ends at its height.
  const by = height / (shape === 'cut' ? wide * (1 - top) : wide);
  const level = shape === 'cut' ? [{ x: 0, y: 0, rest: height }] : [];
  if (shape === 'shed') return [falling(right, by / 2, height / 2)];
  if (shape === 'gabled') return [falling(left, by, height), falling(right, by, height)];
  if (isConvex(plan.outline) && plan.yards.length === 0) return [...risingFrom(plan.outline, by), ...level];
  const [atSides, atEnds] = [shape === 'cut' ? by * wide : height, by * long];
  return [
    falling(left, by, atSides),
    falling(right, by, atSides),
    falling(front, by, atEnds),
    falling(back, by, atEnds),
    ...level,
  ];
}

/** Less than any house is wide, in metres. */
const NARROW = 0.1;

/** A plane from each edge of a convex outline, which rises by so much for each metre that one goes in. */
function risingFrom(outline: Ring, by: number): Plane[] {
  return outline.map(([x, y], at) => {
    const next = outline[(at + 1) % outline.length] as Offset;
    const [toX, toY] = [next[0] - x, next[1] - y];
    const each = by / Math.sqrt(toX * toX + toY * toY);
    return { x: 0 - each * toY, y: each * toX, rest: each * (toY * x - toX * y) };
  });
}

/** Each plane where it is the lowest, over some convex pieces of a plan. */
function lowestOf(planes: readonly Plane[], pieces: readonly Ring[]): RoofPiece[][] {
  return planes.map(({ x, y, rest }, at) => {
    return pieces.flatMap((piece): RoofPiece[] => {
      let left = piece;
      for (const [other, plane] of planes.entries()) {
        if (other === at || left.length === 0) continue;
        const [overX, overY, over] = [plane.x - x, plane.y - y, plane.rest - rest];
        // Of two planes that are one and the same, the first counts.
        if (overX === 0 && overY === 0 && over === 0) left = other < at ? [] : left;
        else left = cutBy(left, overX, overY, over);
      }
      return left.length === 0
        ? []
        : [left.map((place): Corner => [...place, x * place[0] + y * place[1] + rest])];
    });
  });
}
