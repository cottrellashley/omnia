import { sineAndCosine, tangent } from '../../contract/angles.ts';
import { FACES, FINEST, type Tile } from '../../contract/tiles.ts';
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

/** How much of a tile something holds for. */
export type Share = 'none' | 'some' | 'all';

/** Which tiles a search goes through. */
export interface Among {
  /**
   * How much of a tile is looked into. Its quarters are left out where that is none of it, and the tile itself as well if it
   * is a whole face. Where it is all of it, nobody has to be asked about the tiles in it.
   */
  shareOf(tile: Tile): Share;
  /** How many tiles of one level a picture may show. */
  readonly most: number;
}

const ALL: Among = { shareOf: () => 'all', most: Number.POSITIVE_INFINITY };

/** The tiles of a level that a picture shows any part of, from its middle outward. */
export function tilesIn(sight: Sight, level: number): readonly Tile[] {
  return tilesUpTo(sight, level, ALL) ?? [];
}

/** The same, as far as a search goes. Where they are more than a picture may show, there is no answer. */
export function tilesUpTo(sight: Sight, level: number, among: Among): readonly Tile[] | undefined {
  const { found, count } = lookedFor(sight, among, { coarsest: level, finest: level });
  return count > among.most ? undefined : listed(found[level]);
}

/**
 * The same for each level from the coarsest down to one, by their numbers. What `isWanted` says no to is left out, with
 * every tile that lies in it. All the others are given, however many they are.
 */
export function tilesDownTo(
  sight: Sight,
  level: number,
  { shareOf }: Among,
  isWanted: (tile: Tile) => boolean,
): readonly (readonly Tile[])[] {
  const among = { shareOf, most: Number.POSITIVE_INFINITY };
  return lookedFor(sight, among, { coarsest: 0, finest: level, isWanted }).found.map(listed);
}

/** Whether the tiles that a search finds of a level are no more than a picture may show. */
export function areFew(sight: Sight, level: number, among: Among): boolean {
  const countOf = (finest: number) => lookedFor(sight, among, { coarsest: finest + 1, finest }).count;
  // A tile has four quarters. So those over them are nearly always enough to know it, and they are found much sooner.
  return (level > 0 && 4 * countOf(level - 1) <= among.most) || countOf(level) <= among.most;
}

/** Tiles from the middle of the picture outward. */
function listed(found: Found[] = []): readonly Tile[] {
  return found.sort((a, b) => a.far - b.far).map(({ tile }) => tile);
}

/** The levels that a search gives the tiles of. With a coarsest one beyond the finest, it counts and gives none. */
interface Levels {
  readonly coarsest: number;
  readonly finest: number;
  isWanted?(tile: Tile): boolean;
}

/** Whether a picture shows any part of one tile. */
export function isTileSeen(sight: Sight, { face, level, x, y }: Tile): boolean {
  const edges = edgesOf(sight);
  const side = sideOfCube(sight.axes, face, edges);
  const at = (line: number) => lineAt(line / 2 ** level);
  const lines = { left: at(x), right: at(x + 1), bottom: at(y), top: at(y + 1) };
  return shareSeen(side, edges, lines, cornersIn(side, lines), level) !== 'none';
}

function lookedFor(
  sight: Sight,
  among: Among,
  { coarsest, finest, isWanted = () => true }: Levels,
): { readonly found: readonly Found[][]; readonly count: number } {
  const edges = edgesOf(sight);
  const found: Found[][] = Array.from({ length: finest + 1 }, () => []);
  const count = { finest: 0 };
  for (const face of FACES.keys()) {
    const tile = { face, level: 0, x: 0, y: 0 };
    const lookedInto = among.shareOf(tile);
    if (lookedInto === 'none') continue;
    const side = sideOfCube(sight.axes, face, edges);
    const corners = cornersIn(side, WHOLE_FACE);
    const on = { side, edges, coarsest, finest, among, isWanted, found, count };
    search(on, { tile, lines: WHOLE_FACE, corners, lookedInto, isAllSeen: false });
    if (count.finest > among.most) break;
  }
  return { found, count: count.finest };
}

/** What goes for the whole of a search on one face. */
interface Search {
  readonly side: Side;
  readonly edges: Edges;
  readonly coarsest: number;
  readonly finest: number;
  readonly among: Among;
  isWanted(tile: Tile): boolean;
  readonly found: readonly Found[][];
  /** How many tiles of the finest level there are so far. The search ends once they are more than a picture may show. */
  readonly count: { finest: number };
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

/** The corners of a tile as the eye sees them: at its left and right below, and then above. */
type Corners = readonly [Spot, Spot, Spot, Spot];

function cornersIn(side: Side, { left, right, bottom, top }: Edges): Corners {
  return [
    seenAt(side, left, bottom),
    seenAt(side, right, bottom),
    seenAt(side, left, top),
    seenAt(side, right, top),
  ];
}

/** A tile that a search has come to, with what is known of it from the tile over it. */
interface Met {
  readonly tile: Tile;
  /** The four lines on the side of the cube that its sides lie along. */
  readonly lines: Edges;
  readonly corners: Corners;
  /** How much of the tile over it is looked into. For a whole face it is that of its own. */
  readonly lookedInto: Share;
  /** Whether the picture shows all of the tile over it. */
  readonly isAllSeen: boolean;
}

/** Looks for tiles in one tile. */
function search(on: Search, met: Met): void {
  const { side, edges, among, found, count, coarsest, finest } = on;
  const { tile, lines, corners } = met;
  const { face, level, x, y } = tile;
  if (count.finest > among.most) return;
  const seen = met.isAllSeen ? 'all' : shareSeen(side, edges, lines, corners, level);
  if (seen === 'none' || !on.isWanted(tile)) return;
  const isAllSeen = seen === 'all';
  if (coarsest > finest && isAllSeen && met.lookedInto === 'all') {
    // Every tile in it is seen, so there is no need to go through them.
    count.finest += 4 ** (finest - level);
    return;
  }
  if (level === finest) count.finest += 1;

  const across = 2 ** level;
  const { left, right, bottom, top } = lines;
  const [middle, half] = [lineAt((x + 0.5) / across), lineAt((y + 0.5) / across)];
  const centre = seenAt(side, middle, half);
  if (level >= coarsest) {
    const [aside, up] = centre;
    const [toSide, above] = [aside - (edges.left + edges.right) / 2, up - (edges.bottom + edges.top) / 2];
    found[level]?.push({ tile, far: toSide * toSide + above * above });
  }
  if (level === finest) return;
  const lookedInto = level === 0 || met.lookedInto === 'all' ? met.lookedInto : among.shareOf(tile);
  if (lookedInto === 'none') return;

  const [leftBelow, rightBelow, leftAbove, rightAbove] = corners;
  const [below, above] = [seenAt(side, middle, bottom), seenAt(side, middle, top)];
  const [atLeft, atRight] = [seenAt(side, left, half), seenAt(side, right, half)];
  const into = (aside: 0 | 1, up: 0 | 1, lines: Edges, corners: Corners) => {
    const quarter = { face, level: level + 1, x: 2 * x + aside, y: 2 * y + up };
    search(on, { tile: quarter, lines, corners, lookedInto, isAllSeen });
  };
  into(0, 0, { left, right: middle, bottom, top: half }, [leftBelow, below, atLeft, centre]);
  into(1, 0, { left: middle, right, bottom, top: half }, [below, rightBelow, centre, atRight]);
  into(0, 1, { left, right: middle, bottom: half, top }, [atLeft, centre, leftAbove, above]);
  into(1, 1, { left: middle, right, bottom: half, top }, [centre, atRight, above, rightAbove]);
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

/** How much of a tile the picture shows. */
function shareSeen(side: Side, edges: Edges, tile: Edges, corners: Corners, level: number): Share {
  const reach = reachOf(corners, level);
  if (isWithin(reach, edges)) return 'all';
  if (corners.some(([aside, up, toEye]) => toEye >= OVER_EDGE && isBetween(aside, up, edges))) return 'some';
  if (isBeyond(reach, edges)) return 'none';
  if (side.corners.some(([aside, up]) => isBetween(aside, up, tile))) return 'some';
  const isCrossed =
    crosses(side, 'right', tile.left, tile.bottom, tile.top, edges) ||
    crosses(side, 'right', tile.right, tile.bottom, tile.top, edges) ||
    crosses(side, 'up', tile.bottom, tile.left, tile.right, edges) ||
    crosses(side, 'up', tile.top, tile.left, tile.right, edges);
  return isCrossed ? 'some' : 'none';
}

function isBetween(aside: number, up: number, { left, right, bottom, top }: Edges): boolean {
  return aside >= left && aside <= right && up >= bottom && up <= top;
}

/** How far a tile reaches, in radii of the globe: to either side, up and down, and toward the eye. */
interface Reach extends Edges {
  readonly nearest: number;
  readonly furthest: number;
}

function reachOf(corners: Corners, level: number): Reach {
  const bulge = BULGES[level] ?? 1;
  const [[a0, a1, a2], [b0, b1, b2], [c0, c1, c2], [d0, d1, d2]] = corners;
  const most = (number: number) => (number > 0 ? number * bulge : number);
  const least = (number: number) => (number < 0 ? number * bulge : number);
  return {
    left: least(Math.min(a0, b0, c0, d0)),
    right: most(Math.max(a0, b0, c0, d0)),
    bottom: least(Math.min(a1, b1, c1, d1)),
    top: most(Math.max(a1, b1, c1, d1)),
    nearest: most(Math.max(a2, b2, c2, d2)),
    furthest: least(Math.min(a2, b2, c2, d2)),
  };
}

/** Whether all of a tile lies in the picture, and on the side of the globe that faces the eye. */
function isWithin(tile: Reach, { left, right, bottom, top }: Edges): boolean {
  return (
    tile.furthest > OVER_EDGE + HAIR &&
    tile.left > left + HAIR &&
    tile.right < right - HAIR &&
    tile.bottom > bottom + HAIR &&
    tile.top < top - HAIR
  );
}

/** Whether all of a tile lies beyond one edge of the picture, or on the far side of the globe. */
function isBeyond(tile: Reach, { left, right, bottom, top }: Edges): boolean {
  return (
    tile.nearest < OVER_EDGE ||
    tile.right < left ||
    tile.left > right ||
    tile.top < bottom ||
    tile.bottom > top
  );
}

/** No corner of a tile lies further from its middle than this at level 0, in degrees, and half as far at each level on. */
const HALF_ACROSS = 45 * Math.SQRT2;

/** Between its corners a tile bulges, by no more than this factor at each level. Toward the middle of the globe it does not. */
const BULGES = Array.from({ length: FINEST + 1 }, (_, level) => {
  return 1 / sineAndCosine(HALF_ACROSS / 2 ** level)[1];
});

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
