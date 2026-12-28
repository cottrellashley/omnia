import { sineAndCosine, tangent } from '../../contract/angles.ts';
import { FACES, type Tile } from '../../contract/tiles.ts';
import type { AxesSeen, Spot } from '../plan/plan.ts';

/*
 * Which tiles of a globe a picture shows. They are found by arithmetic: from the six faces down, and into the quarters
 * of those tiles alone that the picture shows any part of.
 *
 * On the side of the cube that stands round the globe, the sides of every tile are straight lines, and so is the edge of
 * the half of the globe that faces the eye. So whether a tile is seen can be settled exactly, however large it is.
 */

/** How a globe lies in a picture. Every length is a share of the width of the view. */
export interface Sight {
  /** The axes that its tiles are cut along, as the eye sees them. */
  readonly axes: AxesSeen;
  /** Its middle. */
  readonly at: Spot;
  readonly radius: number;
  /** How far the picture reaches from its own middle, to either side and up or down. */
  readonly halves: readonly [aside: number, up: number];
}

/** The tiles of a level that a picture shows any part of, from its middle outward. */
export function tilesIn(sight: Sight, level: number): readonly Tile[] {
  return tilesUpTo(sight, level, Number.POSITIVE_INFINITY) ?? [];
}

/**
 * The same, or nothing where they are more than so many. No more than those are looked for then. What `goesInto` says no to
 * is left out, with every tile that lies in it.
 */
export function tilesUpTo(
  sight: Sight,
  level: number,
  most: number,
  goesInto: (tile: Tile) => boolean = () => true,
): readonly Tile[] | undefined {
  let count = 0;
  const found = lookedFor(sight, level, level, (tile) => {
    if (!goesInto(tile)) return false;
    if (tile.level === level) count += 1;
    return count <= most;
  });
  return count > most ? undefined : found[level];
}

/**
 * The same for each level from the coarsest down to one, by their numbers. What `goesInto` says no to is left out, with
 * every tile that lies in it.
 */
export function tilesDownTo(
  sight: Sight,
  level: number,
  goesInto: (tile: Tile) => boolean,
): readonly (readonly Tile[])[] {
  return lookedFor(sight, 0, level, goesInto);
}

/** Whether a picture shows any part of one tile. */
export function isTileSeen(sight: Sight, { face, level, x, y }: Tile): boolean {
  const edges = edgesOf(sight);
  const [left, right, bottom, top] = [x, x + 1, y, y + 1].map((line) => lineAt(line / 2 ** level)) as [
    number,
    number,
    number,
    number,
  ];
  return isSeen(sideOfCube(sight.axes, face, edges), edges, { left, right, bottom, top }, level);
}

function lookedFor(
  sight: Sight,
  coarsest: number,
  finest: number,
  goesInto: (tile: Tile) => boolean,
): readonly (readonly Tile[])[] {
  const edges = edgesOf(sight);
  const found: Found[][] = Array.from({ length: finest + 1 }, () => []);
  for (const face of FACES.keys()) {
    const side = sideOfCube(sight.axes, face, edges);
    search({ side, edges, coarsest, finest, found, goesInto }, { face, level: 0, x: 0, y: 0 }, WHOLE_FACE);
  }
  return found.map((tiles) => tiles.sort((a, b) => a.far - b.far).map(({ tile }) => tile));
}

/** What goes for the whole of a search on one face. */
interface Search {
  readonly side: Side;
  readonly edges: Edges;
  /** The levels that are looked for. */
  readonly coarsest: number;
  readonly finest: number;
  readonly found: readonly Found[][];
  goesInto(tile: Tile): boolean;
}

interface Found {
  readonly tile: Tile;
  /** How far its middle lies from the middle of the picture, squared. */
  readonly far: number;
}

/**
 * What reaches less far than this over the edge of the globe counts as behind it, in radii. No pixel shows any of it. Else
 * a tile whose side runs along that edge would come and go with what is rounded off.
 */
const OVER_EDGE = 1e-10;

/** How far each edge of the picture lies from the middle of the globe, in radii of the globe. */
interface Edges {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

function edgesOf({ at, radius, halves }: Sight): Edges {
  return {
    left: (-halves[0] - at[0]) / radius,
    right: (halves[0] - at[0]) / radius,
    bottom: (-halves[1] - at[1]) / radius,
    top: (halves[1] - at[1]) / radius,
  };
}

/** One side of the cube that stands round a globe. A point on it lies so far to the right, and so far up. */
interface Side {
  /** The way from the middle of the globe to the middle of the side, and right and up on it, as the eye sees them. */
  readonly middle: Spot;
  readonly right: Spot;
  readonly up: Spot;
  /** Where the corners of the picture lie on it. */
  readonly corners: readonly (readonly [right: number, up: number])[];
}

function sideOfCube(axes: AxesSeen, at: number, edges: Edges): Side {
  const face = FACES[at];
  if (!face) throw new Error(`A globe has six faces, and none of them is number ${at}.`);
  const along = ([x, y, z]: Spot): Spot => [
    axes[0][0] * x + axes[1][0] * y + axes[2][0] * z,
    axes[0][1] * x + axes[1][1] * y + axes[2][1] * z,
    axes[0][2] * x + axes[1][2] * y + axes[2][2] * z,
  ];
  const [middle, right, up] = [along(face.middle), along(face.right), along(face.up)];
  const corners = cornersOf(edges).flatMap((way): [number, number][] => {
    const toward = dot(way, middle);
    return toward > 0 ? [[dot(way, right) / toward, dot(way, up) / toward]] : [];
  });
  return { middle, right, up, corners };
}

/**
 * The corners of what the picture shows of a globe, as ways from the middle of the globe: its own four corners where the
 * globe lies under them, and where an edge of the picture leaves the globe.
 */
function cornersOf({ left, right, bottom, top }: Edges): Spot[] {
  const corners: Spot[] = [];
  for (const aside of [left, right]) {
    for (const up of [bottom, top]) {
      const rest = 1 - aside * aside - up * up;
      if (rest >= 0) corners.push([aside, up, Math.sqrt(rest)]);
    }
    const up = Math.sqrt(1 - aside * aside);
    if (up >= bottom && up <= top) corners.push([aside, up, OVER_EDGE]);
    if (-up >= bottom && -up <= top) corners.push([aside, -up, OVER_EDGE]);
  }
  for (const up of [bottom, top]) {
    const aside = Math.sqrt(1 - up * up);
    if (aside >= left && aside <= right) corners.push([aside, up, OVER_EDGE]);
    if (-aside >= left && -aside <= right) corners.push([-aside, up, OVER_EDGE]);
  }
  return corners;
}

/** Looks for tiles in one tile, whose sides lie along four lines on the side of the cube. */
function search(on: Search, tile: Tile, lines: Edges): void {
  const { side, edges, found } = on;
  const { face, level, x, y } = tile;
  if (!isSeen(side, edges, lines, level) || !on.goesInto(tile)) return;
  const across = 2 ** level;
  const { left, right, bottom, top } = lines;
  const [middle, half] = [lineAt((x + 0.5) / across), lineAt((y + 0.5) / across)];
  if (level >= on.coarsest) {
    const [aside, up] = seenAt(side, middle, half);
    const [toSide, above] = [aside - (edges.left + edges.right) / 2, up - (edges.bottom + edges.top) / 2];
    found[level]?.push({ tile, far: toSide * toSide + above * above });
  }
  if (level === on.finest) return;
  const quarter = (aside: 0 | 1, up: 0 | 1) => ({ face, level: level + 1, x: 2 * x + aside, y: 2 * y + up });
  search(on, quarter(0, 0), { left, right: middle, bottom, top: half });
  search(on, quarter(1, 0), { left: middle, right, bottom, top: half });
  search(on, quarter(0, 1), { left, right: middle, bottom: half, top });
  search(on, quarter(1, 1), { left: middle, right, bottom: half, top });
}

/** Where a line between tiles lies on a side of the cube, from the share of the angle across the face. */
function lineAt(share: number): number {
  return tangent((share - 0.5) * 90);
}

const WHOLE_FACE: Edges = { left: lineAt(0), right: lineAt(1), bottom: lineAt(0), top: lineAt(1) };

/** What the eye sees of a point on a side of the cube, brought down to the globe. */
function seenAt({ middle, right, up }: Side, aside: number, above: number): Spot {
  const far = Math.sqrt(1 + aside * aside + above * above);
  return [
    (middle[0] + aside * right[0] + above * up[0]) / far,
    (middle[1] + aside * right[1] + above * up[1]) / far,
    (middle[2] + aside * right[2] + above * up[2]) / far,
  ];
}

/** Whether the picture shows any part of a tile. */
function isSeen(side: Side, edges: Edges, tile: Edges, level: number): boolean {
  const corners = [
    seenAt(side, tile.left, tile.bottom),
    seenAt(side, tile.right, tile.bottom),
    seenAt(side, tile.left, tile.top),
    seenAt(side, tile.right, tile.top),
  ];
  if (corners.some(([aside, up, toEye]) => toEye >= OVER_EDGE && isBetween(aside, up, edges))) return true;
  if (isBeyond(corners, edges, level)) return false;
  if (side.corners.some(([aside, up]) => isBetween(aside, up, tile))) return true;
  return (
    crosses(side, 'right', tile.left, tile.bottom, tile.top, edges) ||
    crosses(side, 'right', tile.right, tile.bottom, tile.top, edges) ||
    crosses(side, 'up', tile.bottom, tile.left, tile.right, edges) ||
    crosses(side, 'up', tile.top, tile.left, tile.right, edges)
  );
}

function isBetween(aside: number, up: number, { left, right, bottom, top }: Edges): boolean {
  return aside >= left && aside <= right && up >= bottom && up <= top;
}

/** Whether all of a tile lies beyond one edge of the picture, or on the far side of the globe. */
function isBeyond(corners: readonly Spot[], { left, right, bottom, top }: Edges, level: number): boolean {
  // Between its corners a tile bulges, by no more than this factor. Toward the middle of the globe it does not.
  const bulge = 1 / sineAndCosine(HALF_ACROSS / 2 ** level)[1];
  const furthest = (axis: 0 | 1 | 2, way: 1 | -1) => {
    const most = corners.reduce(
      (most, corner) => Math.max(most, way * corner[axis]),
      Number.NEGATIVE_INFINITY,
    );
    return most > 0 ? most * bulge : most;
  };
  return (
    furthest(2, 1) < OVER_EDGE ||
    furthest(0, 1) < left ||
    furthest(0, -1) < -right ||
    furthest(1, 1) < bottom ||
    furthest(1, -1) < -top
  );
}

/** No corner of a tile lies further from its middle than this at level 0, in degrees, and half as far at each level on. */
const HALF_ACROSS = 45 * Math.SQRT2;

/**
 * Whether a side of a tile crosses the edge of what the picture shows. The side keeps still to the right or up on the
 * side of the cube, and runs from one number to another the other way.
 */
function crosses(
  side: Side,
  still: 'right' | 'up',
  at: number,
  from: number,
  to: number,
  edges: Edges,
): boolean {
  const { middle, right, up } = side;
  const [kept, way] = still === 'right' ? [right, up] : [up, right];
  // A point of the side is `start + run * way`, and this far from the middle of the globe, squared: `least + run * run`.
  const start: Spot = [middle[0] + at * kept[0], middle[1] + at * kept[1], middle[2] + at * kept[2]];
  const least = 1 + at * at;
  const isOnEdge = (run: number) => {
    if (!(run >= from && run <= to)) return false;
    const far = Math.sqrt(least + run * run);
    const [aside, up] = [(start[0] + run * way[0]) / far, (start[1] + run * way[1]) / far];
    return start[2] + run * way[2] >= (OVER_EDGE - HAIR) * far && isBetween(aside, up, widened(edges));
  };
  if (runsTo(start[2], way[2], least, OVER_EDGE).some(isOnEdge)) return true;
  return (
    [edges.left, edges.right].some((edge) => runsTo(start[0], way[0], least, edge).some(isOnEdge)) ||
    [edges.bottom, edges.top].some((edge) => runsTo(start[1], way[1], least, edge).some(isOnEdge))
  );
}

/** Where a side of a tile comes to lie at some distance to one side: (start + run * way) = edge * √(least + run²). */
function runsTo(start: number, way: number, least: number, edge: number): readonly number[] {
  const [square, half, rest] = [way * way - edge * edge, start * way, start * start - edge * edge * least];
  // This is `half * half - square * rest`. Close to the ground those two are almost one number, and their difference is lost.
  const under = edge * edge * (start * start + square * least);
  if (under < 0) return [];
  // Of the two answers, one is found by a sum and the other from it, so neither is lost in a difference.
  const sum = -(half + (half < 0 ? -1 : 1) * Math.sqrt(under));
  return [sum / square, rest / sum].filter((run) => (start + run * way) * edge >= 0);
}

/** A crossing is found up to what is rounded off, so an edge counts as this much wider. It is a share of a radius. */
const HAIR = 1e-13;

function widened({ left, right, bottom, top }: Edges): Edges {
  return { left: left - HAIR, right: right + HAIR, bottom: bottom - HAIR, top: top + HAIR };
}

function dot(a: Spot, b: Spot): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
