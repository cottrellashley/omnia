import { sineAndCosine } from '../../contract/angles.ts';
import type { BuildingFace } from '../../contract/building-form.ts';
import { cross, dot } from '../../contract/directions.ts';
import {
  firstStepFrom,
  middleOf,
  NEVER,
  NO_MODEL,
  STAY_BYTES,
  STEPS_A_METRE,
  STEPS_ACROSS,
  STEPS_ROUND,
  type StaysPage,
  secondsBetween,
} from '../../contract/lives.ts';
import type { Offset } from '../../contract/plane.ts';
import { directionIn, FACES, type Face, pixelAt, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import { type ExactDate, SECONDS_A_DAY } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import type { StaysHeld } from '../plan/known.ts';
import type {
  BuildingToMeet,
  CoverToMeet,
  CrowdToMeet,
  PartName,
  PartOfBuilding,
  WhenMet,
} from '../plan/shapes.ts';
import { onLine, outOfBall, type SightLine } from './sight-line.ts';
import type { Asked } from './standing.ts';
import { placeIn } from './tiles.ts';
import { type Axes, into, lengthOf, minus, outOf, plus, times, type Vector } from './vectors.ts';

/*
 * What a line of sight meets of all that stands on a ground, and which piece of the cover lies at a place.
 *
 * A picture from close by has a few pages with some hundreds of stays each, and the line comes near a few of those. So most
 * are passed over by a few numbers out of the table, and only the shapes of the others are held against it.
 */

/** A stay that the line may meet, and where that stands. */
export interface StayNear {
  readonly held: StaysHeld;
  readonly row: number;
  /** How long it has been there and how long it lasts, in the seconds of the chip. */
  readonly age: number;
  readonly lasts: number;
  /** Its place, in metres from the middle of the ball. */
  readonly foot: Vector;
  /** Its own axes: to its right, the way that it faces, and up. */
  readonly axes: Axes;
}

/** Of the pages that a picture asks for, those with anything that the line may come to. */
export function pagesNear({ pages, sight, metre }: Asked, line: SightLine): readonly StaysPage[] {
  const radius = sight.radius / metre;
  return pages.filter(({ tile, heights: [lowest, highest], reach }) => {
    const [deep, high] = [outOfBall(line, radius + lowest), outOfBall(line, radius + highest)];
    if (deep === undefined || high === undefined) return false;
    const place = onLine(line, deep);
    const [from, to] = [placeIn(tile, place), placeIn(tile, onLine(line, high))];
    if (!from || !to) return false;
    // From the side a line comes near to what stands further off along the ground.
    const slanted = lengthOf(place) / dot(place, line.toEye);
    const aside = (reach * slanted * MOST_CROWDED) / (pixelAt(radius, tile.level) * TILE_PIXELS);
    return ([0, 1] as const).every((axis) => {
      return Math.min(from[axis], to[axis]) - aside < 1 && Math.max(from[axis], to[axis]) + aside > 0;
    });
  });
}

/** Nowhere on a face of the cube do its lines lie closer together than in its middle by more than this. */
const MOST_CROWDED = Math.SQRT2;

/** What of a page may be met. */
export interface StaysNear {
  readonly standing: readonly StayNear[];
  /** The pieces of the cover that may lie at the place where the line comes to the ground. */
  readonly covers: readonly StayNear[];
}

/**
 * Of the stays in a page those that a picture shows at a date, and that the line may meet. `onGround` is where that comes
 * to the ground, from the middle of the ball. Without it, no piece of the cover is met.
 */
export function staysNear(
  { tile }: StaysPage,
  held: StaysHeld,
  { sight, metre, seenFrom, shortest }: Asked,
  date: ExactDate,
  line: SightLine,
  onGround: Vector | undefined,
): StaysNear {
  const found = { standing: [] as StayNear[], covers: [] as StayNear[] };
  const radius = sight.radius / metre + held.header.base;
  const nearer = outOfBall(line, radius);
  const level = nearer === undefined ? undefined : levelAt(tile, onLine(line, nearer), radius);
  if (!level) return found;
  const { stays, far, high } = held;
  const { table, dates } = stays;
  const read = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const now = Math.fround(secondsBetween(middleOf(dates), date));
  const [reached, least] = [notchAt(dates, date), firstStepFrom(seenFrom)];
  const { across, up, aStepAcross, aStepUp } = level;
  const [slantRight, slantAhead] = level.seenOn(times(1 / dot(line.toEye, level.axes[2]), line.toEye));
  const square = slantRight * slantRight + slantAhead * slantAhead;
  const [placeRight, placeAhead] = onGround ? level.seenOn(onGround) : [0, 0];
  // This runs once for every stay near the middle of every picture. So nothing is made here that is thrown away.
  for (let row = 0, byte = 0; byte < table.length; row += 1, byte += STAY_BYTES) {
    if (table[byte + 7] !== NO_MODEL || (table[byte + 22] as number) < least) continue;
    const end = read.getUint16(byte + 2, true);
    if (read.getUint16(byte, true) > reached || (end !== NEVER && end <= reached)) continue;
    if (read.getFloat32(byte + 16, true) < shortest) continue;
    const rises = high[row] as number;
    if (rises === 0 && !onGround) continue;
    const stepsAcross = (read.getUint32(byte + 4, true) & PLACE) - across;
    const stepsUp = (read.getUint32(byte + 8, true) & PLACE) - up;
    const right = stepsAcross * aStepAcross[0] + stepsUp * aStepUp[0];
    const ahead = stepsAcross * aStepAcross[1] + stepsUp * aStepUp[1];
    let [asideRight, asideAhead] = [right - placeRight, ahead - placeAhead];
    if (rises > 0) {
      const height = (read.getUint32(byte + 24, true) & PLACE) / STEPS_A_METRE;
      // Seen from above, the line lies nearest to the stay where it is so high over the foot of that.
      const nearest = square === 0 ? 0 : (right * slantRight + ahead * slantAhead) / square - height;
      const at = height + Math.min(rises, Math.max(0, nearest));
      asideRight = right - at * slantRight;
      asideAhead = ahead - at * slantAhead;
    }
    const spare = LEFT_OUT + (2 / radius) * (right * right + ahead * ahead);
    const reach = (far[row] as number) + spare;
    if (asideRight * asideRight + asideAhead * asideAhead > reach * reach) continue;
    (rises > 0 ? found.standing : found.covers).push(standing(tile, radius, held, read, row, now));
  }
  return found;
}

/** The three low bytes of a word, which say where a stay stands. */
const PLACE = STEPS_ACROSS - 1;

/** So many metres are added to how far a stay reaches, for what is lost by counting on level ground. */
const LEFT_OUT = 0.5;

/** The ground of a tile round some place, as if it lay level there. */
interface Level {
  /** That place in steps of the tile. */
  readonly across: number;
  readonly up: number;
  /** How far one step goes over the ground, in metres. */
  readonly aStepAcross: Offset;
  readonly aStepUp: Offset;
  readonly axes: Axes;
  /** Where on this ground something lies that is told from the middle of the ball. */
  seenOn(place: Vector): Offset;
}

function levelAt(tile: Tile, place: Vector, radius: number): Level | undefined {
  const way = times(1 / lengthOf(place), place);
  const middle = placeIn(tile, way);
  if (!middle) return undefined;
  const axes = axesOver(tile.face, way);
  const seenOn = (place: Vector): Offset => [dot(place, axes[0]), dot(place, axes[1])];
  const aStep = (across: number, up: number): Offset => {
    const [one, other] = [-1, 1].map((side) => {
      return directionIn(tile, middle[0] + side * across * A_BIT, middle[1] + side * up * A_BIT);
    }) as [Vector, Vector];
    return seenOn(times(radius / (2 * A_BIT * STEPS_ACROSS), minus(other, one)));
  };
  return {
    across: middle[0] * STEPS_ACROSS,
    up: middle[1] * STEPS_ACROSS,
    aStepAcross: aStep(1, 0),
    aStepUp: aStep(0, 1),
    axes,
    seenOn,
  };
}

/** A share of a tile over which its lines run straight, and which is long enough to be told exactly. */
const A_BIT = 2 ** -10;

/** Right and ahead over a place on a face of the cube, and the way out. A stay that is turned by 0 has the same. */
function axesOver(face: number, out: Vector): Axes {
  const aside = cross((FACES[face] as Face).up, out);
  const right = times(1 / lengthOf(aside), aside);
  return [right, cross(out, right), out];
}

/** Where a stay stands, by the same rule as on the chip (`placed` in kit/shaders/lives.wgsl). */
function standing(
  tile: Tile,
  radius: number,
  held: StaysHeld,
  read: DataView,
  row: number,
  now: number,
): StayNear {
  const byte = row * STAY_BYTES;
  const steps = [byte + 4, byte + 8].map((at) => (read.getUint32(at, true) & PLACE) / STEPS_ACROSS);
  const out = directionIn(tile, ...(steps as [number, number]));
  const height = (read.getUint32(byte + 24, true) & PLACE) / STEPS_A_METRE;
  const [right, ahead] = axesOver(tile.face, out);
  const [sine, cosine] = sineAndCosine((read.getInt16(byte + 20, true) * 360) / STEPS_ROUND);
  const faces = plus(times(cosine, ahead), times(sine, right));
  const age = Math.fround(now - read.getFloat32(byte + 12, true));
  const lasts = read.getFloat32(byte + 16, true);
  return { held, row, age, lasts, foot: times(radius + height, out), axes: [cross(faces, out), faces, out] };
}

/** Where the line comes to something that stands. */
export interface MetThere {
  /** How far before the middle of the picture, toward the eye. */
  readonly nearer: number;
  /** The way out of the surface there, along the axes of the ball. It is 1 long. */
  readonly out: Vector;
}

/**
 * How far up the building stands. The drawing takes 250 days at either end, at most a quarter of its life.
 * These are steps of the illustration. The dates of the house decide whether it is there at all. Keep this
 * in step with built_by in kit/shaders/faces.wgsl.
 */
export function builtBy(age: number, lasts: number): number {
  const takes = Math.min(250 * SECONDS_A_DAY, lasts / 4);
  return Math.max(0, Math.min(1, Math.min(age, Math.fround(lasts - age)) / takes));
}

/** The first thing that the line meets of a building, as the eye sees it. */
export function buildingMet(
  { faces, partAt, isDated }: BuildingToMeet,
  { foot, axes, age, lasts }: Pick<StayNear, 'foot' | 'axes' | 'age' | 'lasts'>,
  line: SightLine,
): (MetThere & { readonly part: PartOfBuilding }) | undefined {
  const [at, toEye] = [into(axes, minus(line.at, foot)), into(axes, line.toEye)];
  let met: { readonly nearer: number; readonly face: number; readonly way: Vector } | undefined;
  const built = isDated ? builtBy(age, lasts) : 1;
  if (built === 0) return undefined;
  for (const [face, whole] of faces.entries()) {
    const corners =
      built === 1 ? whole.corners : whole.corners.map(([x, y, z]): Vector => [x, y, z < 0 ? z : z * built]);
    const way = outOfFace(corners);
    const facing = dot(way, toEye);
    if (facing <= 0) continue;
    const nearer = dot(way, minus(corners[0] as Vector, at)) / facing;
    if (met && nearer <= met.nearer) continue;
    if (isInFace(corners, way, plus(at, times(nearer, toEye)))) met = { nearer, face, way };
  }
  if (!met) return undefined;
  const { nearer, face, way } = met;
  const out = times(1 / lengthOf(way), outOf(axes, way));
  return { nearer, out, part: partAt(face, plus(at, times(nearer, toEye))) };
}

/** The way out of a face, as long as the face is large. Its corners go leftward for somebody who stands outside. */
function outOfFace([a, b, c, d]: BuildingFace['corners']): Vector {
  const [one, other, third] = [a, b, c] as [Vector, Vector, Vector];
  return d ? cross(minus(third, one), minus(d, other)) : cross(minus(other, one), minus(third, one));
}

/** Whether a place in the plane of a face lies on it. Two that meet both have their edge. */
function isInFace(corners: BuildingFace['corners'], way: Vector, place: Vector): boolean {
  return corners.every((corner, at) => {
    const side = minus(corners[(at + 1) % corners.length] as Vector, corner);
    const inward = cross(way, side);
    return dot(inward, minus(place, corner)) >= -ON_THE_EDGE * lengthOf(inward);
  });
}

/** So near to an edge something still counts as on the face, in metres. Else the line could slip between two of them. */
const ON_THE_EDGE = 1e-4;

/**
 * The first thing that the line meets of a crowd at a date: a leaf of a tree, or a part of whoever stands or goes there.
 * Nobody is met who goes faster than so many metres a second.
 */
export function crowdMet(
  crowd: CrowdToMeet,
  { foot, axes }: Pick<StayNear, 'foot' | 'axes'>,
  line: SightLine,
  when: Omit<WhenMet, 'radius'>,
): (MetThere & { readonly part: { readonly part: PartName } }) | undefined {
  const [at, toEye] = [into(axes, minus(line.at, foot)), into(axes, line.toEye)];
  const right = into(axes, line.right);
  const met = crowd.metBy({ at, toEye, right }, { ...when, radius: lengthOf(foot) });
  return met && { nearer: met.nearer, out: outOf(axes, met.out), part: { part: met.part } };
}

/** Whether a piece of the cover lies at a place of the ground, which is told from the middle of the ball. */
export function liesAt(
  { line, width }: CoverToMeet,
  { foot, axes }: Pick<StayNear, 'foot' | 'axes'>,
  onGround: Vector,
): boolean {
  // The cover is laid on the ground from straight above. So only the way to the place counts, and not its height.
  const place = times(lengthOf(foot) / lengthOf(onGround), onGround);
  const [right, ahead] = into(axes, minus(place, foot));
  return width === undefined ? isWithin(line, [right, ahead]) : awayFrom(line, [right, ahead]) <= width / 2;
}

/** Whether a line goes round a place. */
function isWithin(line: readonly Offset[], [x, y]: Offset): boolean {
  let isInside = false;
  let before = line.at(-1) as Offset;
  for (const corner of line) {
    const [[ax, ay], [bx, by]] = [before, corner];
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) isInside = !isInside;
    before = corner;
  }
  return isInside;
}

/** How far a place lies from the nearest point of a line. */
function awayFrom(line: readonly Offset[], [x, y]: Offset): number {
  let nearest = Number.POSITIVE_INFINITY;
  for (let at = 1; at < line.length; at += 1) {
    const [[ax, ay], [bx, by]] = [line[at - 1] as Offset, line[at] as Offset];
    const [alongX, alongY] = [bx - ax, by - ay];
    const long = alongX * alongX + alongY * alongY;
    const share = long === 0 ? 0 : ((x - ax) * alongX + (y - ay) * alongY) / long;
    const kept = Math.min(1, Math.max(0, share));
    nearest = Math.min(nearest, Math.hypot(x - ax - kept * alongX, y - ay - kept * alongY));
  }
  return nearest;
}
