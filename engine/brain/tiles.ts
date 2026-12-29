import { sineAndCosine, tangent } from '../../contract/angles.ts';
import { cross, dot } from '../../contract/directions.ts';
import { type Direction, FACES, type Face, FINEST, type Tile } from '../../contract/tiles.ts';
import type { AxesSeen, Spot } from '../plan/plan.ts';
import { horizonOf } from './perspective.ts';

/*
 * Which tiles of a globe a picture shows. They are found by arithmetic: from the six faces down, and into the quarters
 * of those tiles alone that the picture shows any part of.
 *
 * What a picture shows of a globe is cut out by five planes: one through each edge of the picture, and that of the horizon,
 * beyond which the eye sees none of the globe. The sides of every tile lie in planes as well. So whether a tile is seen can
 * be settled exactly, however large it is.
 */

/** How a globe lies in a picture. Every length is a share of the width of the picture at its middle. */
export interface Sight {
  /** The axes that its tiles are cut along, as the eye sees them. */
  readonly axes: AxesSeen;
  /** Its middle. */
  readonly at: Spot;
  readonly radius: number;
  /** How far the picture reaches from its own middle, to either side and up or down. */
  readonly halves: readonly [aside: number, up: number];
  /** How many widths more the picture takes in for each width that one goes further off. With 0 it is flat. */
  readonly perspective: number;
  /** What the picture shows of it, where somebody has worked that out already. It is the same along any axes. */
  readonly cutOut?: CutOut;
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
  // Nobody has to look where the whole globe has no more.
  if (FACES.length * 4 ** level <= among.most) return true;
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

/** Whether a picture shows any part of one tile. Whoever knows already how far out it begins says so. */
export function isTileSeen(sight: Sight, tile: Tile, begins?: number): boolean {
  // Close to the ground a tile is all but flat, and then how far out it begins settles nearly every case far sooner.
  const bends = bendsBy(sight, tile);
  if (bends < LITTLE && isInFront(sight, tile)) {
    const out = begins ?? beginsAt(sight, tile);
    if (Math.abs(out - 1) > bends) return out < 1;
  }
  const { face, level } = tile;
  const { cuts, corners } = sight.cutOut ?? cutOutOf(sight);
  const side = sideOfCube(sight.axes, face, corners);
  const lines = linesOf(tile);
  return cutsThrough(side, cuts, lines, cornersIn(side, lines), level) !== undefined;
}

/**
 * Where in a tile some direction from the middle of its globe leads to, in shares of the tile from its left and its bottom.
 * They are less than 0 or more than 1 for a place beside the tile. There is no such place where the face of the tile looks the
 * other way.
 */
export function placeIn(
  { face, level, x, y }: Tile,
  way: Direction,
): readonly [across: number, up: number] | undefined {
  const { middle, right, up } = FACES[face] as Face;
  const toward = dot(way, middle);
  if (toward <= 0) return undefined;
  const share = (side: Direction) => (Math.atan2(dot(way, side), toward) / (Math.PI / 2) + 0.5) * 2 ** level;
  return [share(right) - x, share(up) - y];
}

/** The tile of a level that some direction from the middle of its globe leads to. */
export function tileUnder(level: number, way: Direction): Tile {
  const face = FACES.reduce((best, { middle }, at) => {
    return dot(way, middle) > dot(way, (FACES[best] as Face).middle) ? at : best;
  }, 0);
  const place = placeIn({ face, level, x: 0, y: 0 }, way) as readonly [number, number];
  const [x, y] = place.map((share) => Math.min(2 ** level - 1, Math.max(0, Math.floor(share)))) as [
    number,
    number,
  ];
  return { face, level, x, y };
}

/** A tile that bends by less than this counts as flat, in shares of the way from the middle of the picture to its edge. */
const LITTLE = 0.1;

/** No part of a tile lies further than this from the flat piece between its corners, in the same shares. */
function bendsBy({ radius, halves }: Sight, { level }: Tile): number {
  const angle = Math.PI / 2 / 2 ** level;
  // The middle of an arc lies an eighth of its angle squared over the line between its ends. A tile has two such ways, and
  // the picture may be up to twice as sharp where the ground is nearer to the eye.
  return (radius * angle * angle) / Math.min(...halves);
}

/** Whether a small tile lies well before the horizon. */
function isInFront({ axes, at, radius, perspective }: Sight, tile: Tile): boolean {
  const { middle, right, up } = bareSideOf(axes, tile.face);
  const { left: across, bottom: over } = linesOf(tile);
  const { along, least } = horizonOf({ width: 1, perspective }, at, radius);
  const toward = dot(along, middle) + across * dot(along, right) + over * dot(along, up);
  return toward / Math.sqrt(1 + across * across + over * over) > least + WELL_BEFORE;
}

/** So far before the horizon, in radii, no part of a tile that counts as flat lies behind it. */
const WELL_BEFORE = 0.2;

/** A place in the picture, in widths from its middle. */
type InPicture = readonly [right: number, up: number];

/**
 * Where the corners of a tile lie in a picture without depth, in widths from its middle: those on the left and the right of
 * its bottom, and then those of its top.
 */
export function cornersOfTile(
  { axes, at, radius }: Pick<Sight, 'axes' | 'at' | 'radius'>,
  { face, level, x, y }: Tile,
): readonly [InPicture, InPicture, InPicture, InPicture] {
  const { middle, right, up } = bareSideOf(axes, face);
  const [left, last, bottom, top] = [x, x + 1, y, y + 1].map((line) => lineAt(line / 2 ** level)) as [
    number,
    number,
    number,
    number,
  ];
  const corner = (across: number, over: number): InPicture => {
    const away = radius / Math.sqrt(1 + across * across + over * over);
    const along = (axis: 0 | 1) => at[axis] + away * (middle[axis] + across * right[axis] + over * up[axis]);
    return [along(0), along(1)];
  };
  return [corner(left, bottom), corner(last, bottom), corner(left, top), corner(last, top)];
}

/**
 * How far out in a picture a tile begins: 0 where the middle of the picture lies on it, and 1 where an edge of the picture
 * only just touches it. So a picture that many times as large would only just touch it too. It changes evenly as the view
 * moves. The tile is taken as flat, as one is that is small beside its globe. Of a large one, the part near the picture is.
 */
export function beginsAt(sight: Sight, tile: Tile): number {
  const side = bareSideOf(sight.axes, tile.face);
  const whole = linesOf(tile);
  const part = bendsBy(sight, tile) < LITTLE ? whole : partNear(sight, side, whole);
  if (!part) return Number.POSITIVE_INFINITY;
  const { left, right, bottom, top } = part;
  writeCorner(0, sight, side, left, bottom);
  writeCorner(1, sight, side, right, bottom);
  writeCorner(2, sight, side, right, top);
  writeCorner(3, sight, side, left, top);
  let [isToTheLeft, isToTheRight, out] = [true, true, Number.POSITIVE_INFINITY];
  for (let corner = 0; corner < 4; corner += 1) {
    const next = (corner + 1) % 4;
    const [aside, up] = [CORNERS[2 * corner] as number, CORNERS[2 * corner + 1] as number];
    const [asideNext, upNext] = [CORNERS[2 * next] as number, CORNERS[2 * next + 1] as number];
    /** To which side the middle of the picture lies of the line from this corner to the next. */
    const turn = aside * upNext - up * asideNext;
    isToTheLeft &&= turn >= 0;
    isToTheRight &&= turn <= 0;
    out = Math.min(out, leastOn(aside, up, asideNext - aside, upNext - up));
  }
  return isToTheLeft || isToTheRight ? 0 : out;
}

/**
 * Where the four corners of a tile lie, in shares of the way from the middle of the picture to its edge: to the right, and up.
 * This is asked about hundreds of tiles for each picture, so it goes into numbers that are there already.
 */
const CORNERS = new Float64Array(8);

function writeCorner(
  corner: number,
  { at, radius, halves, perspective }: Sight,
  { middle, right, up }: Side,
  across: number,
  over: number,
): void {
  const away = radius / Math.sqrt(1 + across * across + over * over);
  const toward = at[2] + away * (middle[2] + across * right[2] + over * up[2]);
  const wide = Math.max(NEAREST, 1 - perspective * toward);
  CORNERS[2 * corner] = (at[0] + away * (middle[0] + across * right[0] + over * up[0])) / (wide * halves[0]);
  CORNERS[2 * corner + 1] =
    (at[1] + away * (middle[1] + across * right[1] + over * up[1])) / (wide * halves[1]);
}

/** The lines between which a tile lies. The tiles of a town are asked about in every picture, so theirs are kept. */
const LINES_OF = new WeakMap<Tile, Lines>();

function linesOf(tile: Tile): Lines {
  const known = LINES_OF.get(tile);
  if (known) return known;
  const line = (end: number) => lineAt(end / 2 ** tile.level);
  const { x, y } = tile;
  const lines = { left: line(x), right: line(x + 1), bottom: line(y), top: line(y + 1) };
  LINES_OF.set(tile, lines);
  return lines;
}

/**
 * The part of a large tile that lies near the picture. The corners of the whole tile say little of where it begins, for
 * they may be on the other side of the globe. There is no such part where all of the tile lies further away. A picture
 * that shows much of the globe takes the tile as it is.
 */
function partNear({ at, radius, halves, perspective }: Sight, side: Side, whole: Lines): Lines | undefined {
  // The middle of the picture shows this place of the globe, or its rim where the globe lies beside it.
  const high = Math.sqrt(Math.max(0, radius ** 2 - at[0] ** 2 - at[1] ** 2));
  const place: Spot = [-at[0], -at[1], high];
  const wide = Math.max(NEAREST, 1 - perspective * (at[2] + high));
  const reaches = (wide * Math.max(...halves)) / radius;
  if (reaches > MUCH) return whole;
  // A side whose plane this place lies behind is further away than half a radius.
  const toward = dot(place, side.middle);
  if (toward <= 0) return undefined;
  const [across, over] = [dot(place, side.right) / toward, dot(place, side.up) / toward];
  const near = NEARBY * reaches;
  const left = Math.max(whole.left, across - near);
  const right = Math.min(whole.right, across + near);
  const bottom = Math.max(whole.bottom, over - near);
  const top = Math.min(whole.top, over + near);
  return left < right && bottom < top ? { left, right, bottom, top } : undefined;
}

/** What lies within so many times the reach of a picture round its middle is near it, also where the picture leans. */
const NEARBY = 6;

/** A picture that reaches further than this from its middle shows much of the globe, in radii. */
const MUCH = 0.5;

/** How far out the innermost place lies on a line that begins at one place and goes so far to the right, and so far up. */
function leastOn(right: number, up: number, aside: number, over: number): number {
  // That is one of its ends, or where the line is as far aside as it is up or down.
  const ends = Math.min(outAt(right, up), outAt(right + aside, up + over));
  const [rising, falling] = [aside - over, aside + over];
  const onRising = rising === 0 ? 0 : Math.min(1, Math.max(0, (up - right) / rising));
  const onFalling = falling === 0 ? 0 : Math.min(1, Math.max(0, (-up - right) / falling));
  return Math.min(
    ends,
    outAt(right + onRising * aside, up + onRising * over),
    outAt(right + onFalling * aside, up + onFalling * over),
  );
}

function outAt(right: number, up: number): number {
  return Math.max(Math.abs(right), Math.abs(up));
}

/** What is nearer to the eye than this counts as no nearer. The picture is that much of a width wide there. */
export const NEAREST = 1 / 1024;

function lookedFor(
  sight: Sight,
  among: Among,
  { coarsest, finest, isWanted = () => true }: Levels,
): { readonly found: readonly Found[][]; readonly count: number } {
  const { cuts, corners: seen } = sight.cutOut ?? cutOutOf(sight);
  const found: Found[][] = Array.from({ length: finest + 1 }, () => []);
  const count = { finest: 0 };
  for (const face of FACES.keys()) {
    const tile = { face, level: 0, x: 0, y: 0 };
    const lookedInto = among.shareOf(tile);
    if (lookedInto === 'none') continue;
    const side = sideOfCube(sight.axes, face, seen);
    const corners = cornersIn(side, WHOLE_FACE);
    const on = { sight, side, coarsest, finest, among, isWanted, found, count };
    search(on, { tile, lines: WHOLE_FACE, corners, lookedInto, cuts });
    if (count.finest > among.most) break;
  }
  return { found, count: count.finest };
}

/** What goes for the whole of a search on one face. */
interface Search {
  readonly sight: Sight;
  readonly side: Side;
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
  /** How far its middle is drawn from the middle of the picture, squared. */
  readonly far: number;
}

/**
 * What reaches less far than this over the horizon counts as behind it, in radii. No pixel shows any of it. Else a tile
 * whose side runs along the horizon would come and go with what is rounded off.
 */
const OVER_EDGE = 1e-10;

/**
 * A plane that cuts the globe. The picture shows what lies at least so far along a direction from the middle of the globe,
 * in radii. The direction is 1 long, as the eye sees it.
 */
interface Cut {
  readonly along: Spot;
  readonly least: number;
}

/** All that cuts out what a picture shows of a globe: the horizon, and the edges of the picture. */
type Cuts = readonly Cut[];

/** What a picture shows of a globe: all that cuts it out, and where its corners are. */
export interface CutOut {
  readonly cuts: Cuts;
  readonly corners: readonly Spot[];
}

export function cutOutOf(sight: Omit<Sight, 'axes' | 'cutOut'>): CutOut {
  const cuts = cutsOf(sight);
  return { cuts, corners: cornersOf(cuts) };
}

function cutsOf({ at, radius, halves, perspective }: Omit<Sight, 'axes' | 'cutOut'>): Cuts {
  const toward = at[2];
  /** The plane through one edge of the picture and the eye. It leans outward the further off it is. */
  const edge = (axis: 0 | 1, side: 1 | -1): Cut => {
    const slant = halves[axis] * perspective;
    const long = Math.sqrt(1 + slant * slant);
    const inward = -side / long;
    return {
      along: axis === 0 ? [inward, 0, -slant / long] : [0, inward, -slant / long],
      least: (side * at[axis] + slant * toward - halves[axis]) / (radius * long),
    };
  };
  const { along, least } = horizonOf({ width: 1, perspective }, at, radius);
  const horizon: Cut = { along, least: least + OVER_EDGE };
  return [horizon, edge(0, -1), edge(0, 1), edge(1, -1), edge(1, 1)];
}

/** Whether a point of the globe is kept by each cut, up to some share of a radius. */
function isKept(point: Spot, cuts: Cuts, but = 0): boolean {
  return cuts.every(({ along, least }) => dot(along, point) >= least - but);
}

/** One side of the cube that stands round a globe. A point on it lies so far to the right, and so far up. */
interface Side {
  /** The way from the middle of the globe to the middle of the side, and right and up on it, as the eye sees them. */
  readonly middle: Spot;
  readonly right: Spot;
  readonly up: Spot;
  /** Where the corners of what the picture shows lie on it. */
  readonly corners: readonly (readonly [right: number, up: number])[];
}

/** The six sides without any corners on them. Hundreds of tiles of one picture are asked about along the same axes. */
const SIDES = new WeakMap<AxesSeen, readonly Side[]>();

function bareSideOf(axes: AxesSeen, face: number): Side {
  const known = SIDES.get(axes) ?? FACES.map((_, at) => sideOfCube(axes, at, []));
  SIDES.set(axes, known);
  return known[face] as Side;
}

function sideOfCube(axes: AxesSeen, at: number, corners: readonly Spot[]): Side {
  const face = FACES[at];
  if (!face) throw new Error(`A globe has six faces, and none of them is number ${at}.`);
  const along = ([x, y, z]: Spot): Spot => [
    axes[0][0] * x + axes[1][0] * y + axes[2][0] * z,
    axes[0][1] * x + axes[1][1] * y + axes[2][1] * z,
    axes[0][2] * x + axes[1][2] * y + axes[2][2] * z,
  ];
  const [middle, right, up] = [along(face.middle), along(face.right), along(face.up)];
  const onSide = corners.flatMap((way): [number, number][] => {
    const toward = dot(way, middle);
    return toward > 0 ? [[dot(way, right) / toward, dot(way, up) / toward]] : [];
  });
  return { middle, right, up, corners: onSide };
}

/**
 * The corners of what the picture shows of a globe, as ways from the middle of the globe: its own four corners where the
 * globe lies under them, and where an edge of the picture leaves the globe. A whole circle of sight has none, and there
 * the place right under the eye does as well.
 */
function cornersOf(cuts: Cuts): readonly Spot[] {
  const corners = cuts.flatMap((cut, at) => {
    return cuts.slice(at + 1).flatMap((other) => {
      const others = cuts.filter((one) => one !== cut && one !== other);
      return crossingsOf(cut, other).filter((point) => isKept(point, others));
    });
  });
  if (corners.length > 0) return corners;
  return cuts.slice(0, 1).flatMap(({ along }) => (isKept(along, cuts) ? [along] : []));
}

/** The two points of the globe that lie on both of two planes, if there are any. */
function crossingsOf(one: Cut, other: Cut): readonly Spot[] {
  // The planes share a line. It runs this way, and one point of it lies nearest to the middle of the globe.
  const way = cross(one.along, other.along);
  const square = dot(way, way);
  const [p, q] = [cross(other.along, way), cross(way, one.along)];
  const near = (axis: 0 | 1 | 2) => (p[axis] * one.least + q[axis] * other.least) / square;
  const nearest: Spot = [near(0), near(1), near(2)];
  const rest = 1 - dot(nearest, nearest);
  // Planes that are parallel share no line, and one that passes the globe by shares no point with it.
  if (!(rest >= 0)) return [];
  const on = Math.sqrt(rest / square);
  return [
    [nearest[0] + on * way[0], nearest[1] + on * way[1], nearest[2] + on * way[2]],
    [nearest[0] - on * way[0], nearest[1] - on * way[1], nearest[2] - on * way[2]],
  ];
}

/** Four lines on a side of the cube, between which a tile lies. */
interface Lines {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

/** The corners of a tile as the eye sees them: at its left and right below, and then above. */
type Corners = readonly [Spot, Spot, Spot, Spot];

function cornersIn(side: Side, { left, right, bottom, top }: Lines): Corners {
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
  readonly lines: Lines;
  readonly corners: Corners;
  /** How much of the tile over it is looked into. For a whole face it is that of its own. */
  readonly lookedInto: Share;
  /** The cuts that go through the tile over it. The others keep all of that, and so of this one. */
  readonly cuts: Cuts;
}

/** Looks for tiles in one tile. */
function search(on: Search, met: Met): void {
  const { side, among, found, count, coarsest, finest } = on;
  const { tile, lines, corners } = met;
  const { face, level, x, y } = tile;
  if (count.finest > among.most) return;
  const cuts = met.cuts.length === 0 ? met.cuts : cutsThrough(side, met.cuts, lines, corners, level);
  if (!cuts || !on.isWanted(tile)) return;
  if (coarsest > finest && cuts.length === 0 && met.lookedInto === 'all') {
    // Every tile in it is seen, so there is no need to go through them.
    count.finest += 4 ** (finest - level);
    return;
  }
  if (level === finest) count.finest += 1;

  const across = 2 ** level;
  const { left, right, bottom, top } = lines;
  const [middle, half] = [lineAt((x + 0.5) / across), lineAt((y + 0.5) / across)];
  const centre = seenAt(side, middle, half);
  if (level >= coarsest) found[level]?.push({ tile, far: farFromMiddle(on.sight, centre) });
  if (level === finest) return;
  const lookedInto = level === 0 || met.lookedInto === 'all' ? met.lookedInto : among.shareOf(tile);
  if (lookedInto === 'none') return;

  const [leftBelow, rightBelow, leftAbove, rightAbove] = corners;
  const [below, above] = [seenAt(side, middle, bottom), seenAt(side, middle, top)];
  const [atLeft, atRight] = [seenAt(side, left, half), seenAt(side, right, half)];
  const into = (aside: 0 | 1, up: 0 | 1, lines: Lines, corners: Corners) => {
    const quarter = { face, level: level + 1, x: 2 * x + aside, y: 2 * y + up };
    search(on, { tile: quarter, lines, corners, lookedInto, cuts });
  };
  into(0, 0, { left, right: middle, bottom, top: half }, [leftBelow, below, atLeft, centre]);
  into(1, 0, { left: middle, right, bottom, top: half }, [below, rightBelow, centre, atRight]);
  into(0, 1, { left, right: middle, bottom: half, top }, [atLeft, centre, leftAbove, above]);
  into(1, 1, { left: middle, right, bottom: half, top }, [centre, atRight, above, rightAbove]);
}

/** The lines between the tiles of this level, and of every coarser one, are worked out once. Every search needs those. */
const LINES_ACROSS = 2 ** 10;
const LINES = Float64Array.from({ length: LINES_ACROSS + 1 }, (_, line) => tangentAt(line / LINES_ACROSS));

/** Finer ones are kept from one picture to the next, as those are most often of the same tiles. */
const FINER = new Map<number, number>();
const MOST_FINER = 2 ** 14;

/** Where a line between tiles lies on a side of the cube, from the share of the angle across the face. */
function lineAt(share: number): number {
  const line = share * LINES_ACROSS;
  if (Number.isInteger(line)) return LINES[line] as number;
  const known = FINER.get(share);
  if (known !== undefined) return known;
  if (FINER.size === MOST_FINER) FINER.clear();
  const found = tangentAt(share);
  FINER.set(share, found);
  return found;
}

function tangentAt(share: number): number {
  return tangent((share - 0.5) * 90);
}

const WHOLE_FACE: Lines = { left: lineAt(0), right: lineAt(1), bottom: lineAt(0), top: lineAt(1) };

/** How far from the middle of the picture a point of the globe is drawn, squared. What is drawn nowhere is the furthest. */
function farFromMiddle({ at, radius, perspective }: Sight, [right, up, toward]: Spot): number {
  const wide = 1 - perspective * (at[2] + radius * toward);
  if (wide <= 0) return Number.MAX_VALUE;
  const [aside, above] = [(at[0] + radius * right) / wide, (at[1] + radius * up) / wide];
  return aside * aside + above * above;
}

/** What the eye sees of a point on a side of the cube, brought down to the globe. */
function seenAt({ middle, right, up }: Side, aside: number, above: number): Spot {
  const far = Math.sqrt(1 + aside * aside + above * above);
  return [
    (middle[0] + aside * right[0] + above * up[0]) / far,
    (middle[1] + aside * right[1] + above * up[1]) / far,
    (middle[2] + aside * right[2] + above * up[2]) / far,
  ];
}

/**
 * Those of some cuts that take away any part of a tile. Without any, the picture shows all of it. Where it shows nothing of
 * the tile, there is no answer.
 */
function cutsThrough(side: Side, cuts: Cuts, tile: Lines, corners: Corners, level: number): Cuts | undefined {
  const bulge = BULGES[level] ?? 1;
  const p = corners[0];
  const q = corners[1];
  const r = corners[2];
  const s = corners[3];
  /** Which of the cuts go through the tile, one bit for each. */
  let passed = 0;
  let isFirst = true;
  let isSecond = true;
  let isThird = true;
  let isFourth = true;
  for (let nth = 0; nth < cuts.length; nth += 1) {
    const { along, least } = cuts[nth] as Cut;
    const a = dot(along, p);
    const b = dot(along, q);
    const c = dot(along, r);
    const d = dot(along, s);
    const furthest = Math.max(a, b, c, d);
    // All of the tile lies beyond one edge of the picture, or beyond the horizon.
    if ((furthest > 0 ? furthest * bulge : furthest) < least) return undefined;
    const nearest = Math.min(a, b, c, d);
    if ((nearest < 0 ? nearest * bulge : nearest) > least + HAIR) {
      passed |= 1 << nth;
      continue;
    }
    isFirst &&= a >= least;
    isSecond &&= b >= least;
    isThird &&= c >= least;
    isFourth &&= d >= least;
  }
  const through = passed === 0 ? cuts : cuts.filter((_, nth) => (passed & (1 << nth)) === 0);
  if (isFirst || isSecond || isThird || isFourth) return through;
  if (side.corners.some(([aside, up]) => isBetween(aside, up, tile))) return through;
  const isCrossed =
    crosses(side, 'right', tile.left, tile.bottom, tile.top, through) ||
    crosses(side, 'right', tile.right, tile.bottom, tile.top, through) ||
    crosses(side, 'up', tile.bottom, tile.left, tile.right, through) ||
    crosses(side, 'up', tile.top, tile.left, tile.right, through);
  return isCrossed ? through : undefined;
}

function isBetween(aside: number, up: number, { left, right, bottom, top }: Lines): boolean {
  return aside >= left && aside <= right && up >= bottom && up <= top;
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
  cuts: Cuts,
): boolean {
  const { middle, right, up } = side;
  const kept = still === 'right' ? right : up;
  const way = still === 'right' ? up : right;
  // A point of the side is `start + run * way`, and this far from the middle of the globe, squared: `least + run * run`.
  const start: Spot = [middle[0] + at * kept[0], middle[1] + at * kept[1], middle[2] + at * kept[2]];
  const least = 1 + at * at;
  for (const cut of cuts) {
    for (const run of runsTo(dot(cut.along, start), dot(cut.along, way), least, cut.least)) {
      if (!(run >= from && run <= to)) continue;
      const far = Math.sqrt(least + run * run);
      const x = (start[0] + run * way[0]) / far;
      const y = (start[1] + run * way[1]) / far;
      const z = (start[2] + run * way[2]) / far;
      if (isKept([x, y, z], cuts, HAIR)) return true;
    }
  }
  return false;
}

const NO_RUNS: readonly number[] = [];

/** Where a side of a tile comes to lie at some distance to one side: (start + run * way) = edge * √(least + run²). */
function runsTo(start: number, way: number, least: number, edge: number): readonly number[] {
  const [square, half, rest] = [way * way - edge * edge, start * way, start * start - edge * edge * least];
  // This is `half * half - square * rest`. Close to the ground those two are almost one number, and their difference is lost.
  const under = edge * edge * (start * start + square * least);
  if (under < 0) return NO_RUNS;
  // Of the two answers, one is found by a sum and the other from it, so neither is lost in a difference.
  const sum = -(half + (half < 0 ? -1 : 1) * Math.sqrt(under));
  const one = sum / square;
  const other = rest / sum;
  const isOne = (start + one * way) * edge >= 0;
  const isOther = (start + other * way) * edge >= 0;
  if (isOne) return isOther ? [one, other] : [one];
  return isOther ? [other] : NO_RUNS;
}

/** A crossing is found up to what is rounded off, so a cut counts as this much further out. It is a share of a radius. */
const HAIR = 1e-13;
