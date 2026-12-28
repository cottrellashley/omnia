import type { Offset } from '../../contract/plane.ts';
import { TILE_PIXELS } from '../../contract/tiles.ts';
import { type Box, type Lie, type PixelsOfFace, placeOn, tangentOf } from './face.ts';
import { inBoth, type Runs, runsOf } from './runs.ts';

/*
 * Which pixels of a tile belong to the shape of all that is built, and when.
 *
 * First comes all the ground that lies on a plan or no further than half a gap from one. Then half a gap is taken off
 * again all round, and with it everything that lies nearer than that to ground that is not covered. So two plans run into
 * one where no more than a gap lies between them, and the outer edge of the shape stays where the plans have theirs.
 *
 * Both are worked out for all dates in one go. A pixel is near a plan for as long as that plan stands. And it belongs to
 * the shape while all the ground round it is near some plan, which is what all those runs of dates have in common.
 */

/** A plan on the pixels of a face. It stands from one place in a list of dates up to another. */
export interface PlanOnFace {
  readonly lie: Lie;
  readonly outline: readonly Offset[];
  readonly box: Box;
  readonly from: number;
  readonly until: number;
}

/**
 * How many pixels beyond a tile have to be known, to know when each pixel of the tile belongs to the shape. Toward the
 * corners of a face a pixel is up to a third smaller one way than it is in the middle.
 */
export function roundATile({ pixel }: Pick<PixelsOfFace, 'pixel'>, gaps: number): number {
  return Math.ceil((1.5 * (gaps / 2)) / pixel);
}

/**
 * How much further ground counts as near a plan than is taken off again. The one is measured on a flat sheet, and the
 * other on the ball. They differ by less than this, so no plan loses its own ground.
 */
const SPARE = 1 / 64;

/** No further than so many metres from a plan, ground counts as near it. */
export function nearTo(gaps: number): number {
  return (gaps / 2) * (1 + SPARE);
}

/** When each pixel of a tile belongs to the shape, row by row from the bottom. The plans stand in the order of their starts. */
export function closedIn(
  tile: { readonly x: number; readonly y: number },
  plans: readonly PlanOnFace[],
  pixels: PixelsOfFace,
  gaps: number,
): Runs {
  const margin = roundATile(pixels, gaps);
  const [left, bottom, across] = [
    tile.x * TILE_PIXELS - margin,
    tile.y * TILE_PIXELS - margin,
    TILE_PIXELS + 2 * margin,
  ];
  const near = nearPlans({ left, bottom, across }, plans, pixels, nearTo(gaps));
  const roundEach = groundRound(pixels, gaps / 2, { left, bottom, across });
  return runsOf(TILE_PIXELS * TILE_PIXELS, (pixel, add) => {
    const [column, row] = [margin + (pixel % TILE_PIXELS), margin + Math.floor(pixel / TILE_PIXELS)];
    const here = row * across + column;
    if (near.starts[here] === near.starts[here + 1]) return;
    const shared = sharedBy(near, here, roundEach(column, row));
    for (let at = 0; at < shared.length; at += 2) add(shared[at] as number, shared[at + 1] as number);
  });
}

/** A square of pixels of a face, from its first column and its first row on. */
interface SquareOfPixels {
  readonly left: number;
  readonly bottom: number;
  readonly across: number;
}

/** When each pixel of a square lies on a plan, or no further than so many metres from one. */
function nearPlans(
  { left, bottom, across }: SquareOfPixels,
  plans: readonly PlanOnFace[],
  pixels: PixelsOfFace,
  reach: number,
): Runs {
  /** The last run of each pixel so far, and for each run the one before it on the same pixel. */
  const last = new Int32Array(across * across).fill(-1);
  const [from, until, before]: [number[], number[], number[]] = [[], [], []];
  const tangents = (first: number) => {
    return Float64Array.from({ length: across }, (_, at) => {
      const place = first + at;
      const isAsked = place >= -pixels.beyond && place < pixels.across + pixels.beyond;
      return isAsked ? tangentOf(pixels, place) : Number.NaN;
    });
  };
  const [columns, rows] = [tangents(left), tangents(bottom)];
  for (const { lie, outline, box, ...stands } of plans) {
    const corners = Float64Array.from(outline.flat());
    const [firstRow, endRow] = [Math.max(0, box.bottom - bottom), Math.min(across, box.top - bottom)];
    const [firstColumn, endColumn] = [Math.max(0, box.left - left), Math.min(across, box.right - left)];
    for (let row = firstRow; row < endRow; row += 1) {
      for (let column = firstColumn; column < endColumn; column += 1) {
        const pixel = row * across + column;
        const run = last[pixel] as number;
        // Whatever was built here before outlasts this plan.
        if (run >= 0 && stands.until <= (until[run] as number)) continue;
        const [east, north] = placeOn(lie, columns[column] as number, rows[row] as number, pixels.radius);
        if (!isNear(corners, east, north, reach)) continue;
        if (run >= 0 && stands.from <= (until[run] as number)) {
          until[run] = stands.until;
          continue;
        }
        last[pixel] = from.length;
        from.push(stands.from);
        until.push(stands.until);
        before.push(run);
      }
    }
  }
  const own: number[] = [];
  return runsOf(across * across, (pixel, add) => {
    own.length = 0;
    for (let run = last[pixel] as number; run >= 0; run = before[run] as number) own.push(run);
    for (let at = own.length - 1; at >= 0; at -= 1) {
      add(from[own[at] as number] as number, until[own[at] as number] as number);
    }
  });
}

/**
 * Whether a place lies inside a line that goes round, or no further than so many metres from it. The cook asks this some
 * hundred million times for one city, so it goes by plain numbers.
 */
function isNear(corners: Float64Array, east: number, north: number, reach: number): boolean {
  let isInside = false;
  let fromEast = (corners[corners.length - 2] as number) - east;
  let fromNorth = (corners[corners.length - 1] as number) - north;
  for (let at = 0; at < corners.length; at += 2) {
    const toEast = (corners[at] as number) - east;
    const toNorth = (corners[at + 1] as number) - north;
    const e = toEast - fromEast;
    const n = toNorth - fromNorth;
    const gone = -(fromEast * e + fromNorth * n);
    const whole = e * e + n * n;
    const share = gone <= 0 ? 0 : gone >= whole ? 1 : gone / whole;
    const nearestEast = fromEast + share * e;
    const nearestNorth = fromNorth + share * n;
    if (nearestEast * nearestEast + nearestNorth * nearestNorth <= reach * reach) return true;
    // Whoever goes east from the place crosses the line an odd number of times where it lies inside.
    if (fromNorth > 0 !== toNorth > 0 && fromEast - (fromNorth * e) / n > 0) isInside = !isInside;
    fromEast = toEast;
    fromNorth = toNorth;
  }
  return isInside;
}

/** How many pixels a square is across in which all have the same ground round them, at every level from this one on. */
const [ALIKE, ALIKE_FROM] = [16, 3];

/**
 * All the ground that lies no more than so many metres from the middle of a pixel, as steps to other pixels in the list of
 * a square. The pixels of a face differ in size and in slant, and those next to each other hardly do. So squares of them,
 * counted from the corner of the face, share one answer, and two tiles that meet get the same one.
 */
function groundRound(
  pixels: PixelsOfFace,
  reach: number,
  { left, bottom, across }: SquareOfPixels,
): (column: number, row: number) => Int32Array {
  const alike = ALIKE / 2 ** Math.max(0, ALIKE_FROM - pixels.level);
  const furthest = roundATile(pixels, 2 * reach);
  const known = new Map<number, Int32Array>();
  const stepsAt = (squareColumn: number, squareRow: number) => {
    const u = tangentOf(pixels, squareColumn * alike + (alike - 1) / 2);
    const v = tangentOf(pixels, squareRow * alike + (alike - 1) / 2);
    const [overU, overV] = [1 + u * u, 1 + v * v];
    const whole = 1 + u * u + v * v;
    const scale = (pixels.pixel * pixels.pixel * overU * overV) / (whole * whole);
    const steps: number[] = [];
    for (let up = -furthest; up <= furthest; up += 1) {
      for (let aside = -furthest; aside <= furthest; aside += 1) {
        const far = scale * (overU * aside * aside - 2 * u * v * aside * up + overV * up * up);
        if (far <= reach * reach) steps.push(up * across + aside);
      }
    }
    return Int32Array.from(steps);
  };
  let [lastWord, lastSteps]: [number, Int32Array] = [Number.NaN, new Int32Array(0)];
  return (column, row) => {
    const [squareColumn, squareRow] = [
      Math.floor((left + column) / alike),
      Math.floor((bottom + row) / alike),
    ];
    const word = squareRow * 2 ** 26 + squareColumn;
    if (word === lastWord) return lastSteps;
    const steps = known.get(word) ?? stepsAt(squareColumn, squareRow);
    known.set(word, steps);
    [lastWord, lastSteps] = [word, steps];
    return steps;
  };
}

/** When a pixel and all those that some steps lead to are covered at once. */
function sharedBy(near: Runs, here: number, steps: Int32Array): readonly number[] {
  const { starts, list } = near;
  let [from, until] = [-1, Number.POSITIVE_INFINITY];
  // Nearly every pixel has one run, and so has all the ground round it.
  for (const step of steps) {
    const at = starts[here + step] as number;
    const many = (starts[here + step + 1] as number) - at;
    if (many === 0) return NEVER;
    if (many > 2) return sharedByMany(near, here, steps);
    from = Math.max(from, list[at] as number);
    until = Math.min(until, list[at + 1] as number);
    if (from >= until) return NEVER;
  }
  return [from, until];
}

const NEVER: readonly number[] = [];

function sharedByMany(near: Runs, here: number, steps: Int32Array): readonly number[] {
  const { starts, list } = near;
  let shared: readonly number[] = [...list.subarray(starts[here] as number, starts[here + 1] as number)];
  for (const step of steps) {
    if (shared.length === 0) break;
    shared = inBoth(shared, near, here + step);
  }
  return shared;
}
