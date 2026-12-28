/*
 * What somebody meets who looks along a straight line at flat faces. It tries every face, and knows of no order, no
 * sheet and no tilt. So it is slow, and nothing in it can be wrong in the way that the search for hidden sides can.
 */

export type Spot = readonly [x: number, y: number, z: number];

/** A flat face that turns nowhere inward, by its corners in order. */
export type Flat = readonly Spot[];

export interface Met<Of> {
  readonly face: Of;
  /** How far along the line, in lengths of the way that was given. */
  readonly far: number;
}

/** The first face that a line meets which sets out from a place, and how far off that is. */
export function firstMet<Of extends { readonly corners: Flat }>(
  faces: readonly Of[],
  from: Spot,
  way: Spot,
  least = 1e-6,
): Met<Of> | undefined {
  let first: Met<Of> | undefined;
  for (const face of faces) {
    const far = howFar(face.corners, from, way);
    if (far === undefined || far < least || (first && far >= first.far)) continue;
    first = { face, far };
  }
  return first;
}

const squares = new WeakMap<Flat, Spot>();

/** How far along a line it goes through a face, or nothing where it goes past. */
export function howFar(corners: Flat, from: Spot, way: Spot): number | undefined {
  const square = squares.get(corners) ?? squareTo(corners);
  squares.set(corners, square);
  const turned = dot(square, way);
  if (Math.abs(turned) < 1e-12) return undefined;
  const far = dot(square, minus(corners[0] as Spot, from)) / turned;
  const place: Spot = [from[0] + far * way[0], from[1] + far * way[1], from[2] + far * way[2]];
  // Inside means on the same side of every edge.
  const isInside = corners.every((corner, at) => {
    const next = corners[(at + 1) % corners.length] as Spot;
    return dot(square, cross(minus(next, corner), minus(place, corner))) >= 0;
  });
  return isInside ? far : undefined;
}

/** The way that is square to a face, and as long as twice its area. */
export function squareTo(corners: Flat): Spot {
  const [first, ...others] = corners as readonly [Spot, ...Spot[]];
  return others.slice(1).reduce<Spot>(
    (sum, corner, at) => {
      const [x, y, z] = cross(minus(others[at] as Spot, first), minus(corner, first));
      return [sum[0] + x, sum[1] + y, sum[2] + z];
    },
    [0, 0, 0],
  );
}

function minus(a: Spot, b: Spot): Spot {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot(a: Spot, b: Spot): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Spot, b: Spot): Spot {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
