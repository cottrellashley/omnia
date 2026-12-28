import { facingOf } from '../../apps/look/draw/faces.ts';
import { between, dot, minus, type Place } from '../../apps/look/draw/places.ts';
import type { Stroke } from '../../apps/look/draw/strokes.ts';

/*
 * An oracle for the pen. It knows nothing of edges. It walks along the border of every side of a thing and looks a
 * finger's breadth to its left and to its right, as the eye sees it. So it finds each place where the thing ends, where
 * it folds, and where one part of it stands before another. A stroke must lie at every one of them.
 */

/** A place on the sheet, in metres: to the right, and up. */
type Spot = readonly [number, number];

/** One flat side that is turned to the eye. */
interface Flat {
  readonly corners: readonly Place[];
  readonly spots: readonly Spot[];
  readonly facing: Place;
  readonly box: readonly [Spot, Spot];
}

/** What the eye meets first at a spot, and how near it is. */
interface Met {
  readonly flat: Flat;
  readonly near: number;
}

const HALF_WAY = Math.SQRT1_2;
const TOWARD: Place = [0, -HALF_WAY, HALF_WAY];
/** A fold flatter than this gets no stroke, and neither does a smaller step. */
const [FOLD, STEP] = [Math.cos(0.29), 0.4];
/** How far to each side of the border it looks, in metres. */
const ASIDE = 0.02;

/**
 * The places where the eye sees a thing end or fold, and no stroke lies within a reach. The walk takes steps of so many
 * metres. Nothing below the ground counts.
 */
export function bareIn(
  sides: readonly (readonly Place[])[],
  strokes: readonly Stroke[],
  { reach, step, ground }: { readonly reach: number; readonly step: number; readonly ground: number },
): readonly Place[] {
  const flats = sides.map(flatOf).filter(({ facing }) => dot(facing, TOWARD) > 0.01);
  const pens = strokes.map(walkAlong);
  return flats.flatMap((flat) =>
    flat.corners.flatMap((from, at) => {
      const to = flat.corners[(at + 1) % flat.corners.length] as Place;
      const run = lessBy(onSheet(to), onSheet(from));
      const length = Math.hypot(...run);
      const count = length < 0.25 ? 0 : Math.ceil(length / step);
      const aside: Spot = [(-run[1] * ASIDE) / length, (run[0] * ASIDE) / length];
      const places = Array.from({ length: count }, (_, nth) => between(from, to, (nth + 0.5) / count));
      return places.filter((place) => {
        const [x, y] = onSheet(place);
        const left = metAt(flats, [x + aside[0], y + aside[1]]);
        const right = metAt(flats, [x - aside[0], y - aside[1]]);
        return place[2] > ground && isTold(flat, left, right) && !isDrawn(pens, [x, y], reach);
      });
    }),
  );
}

/** Whether the border of a side shows between what is met to its left and to its right. */
function isTold(flat: Flat, left: Met | undefined, right: Met | undefined): boolean {
  if (left?.flat !== flat && right?.flat !== flat) return false;
  if (left === undefined || right === undefined) return true;
  const isFold = dot(left.flat.facing, right.flat.facing) < FOLD;
  return left.flat !== right.flat && (isFold || Math.abs(left.near - right.near) > STEP);
}

function isDrawn(pens: readonly (readonly Spot[])[], spot: Spot, reach: number): boolean {
  return pens.some((pen) =>
    pen.some((at, nth) => nth > 0 && distanceTo(spot, pen[nth - 1] as Spot, at) < reach),
  );
}

function flatOf(corners: readonly Place[]): Flat {
  const spots = corners.map(onSheet);
  const [across, up] = [spots.map(([x]) => x), spots.map(([, y]) => y)];
  const box = [
    [Math.min(...across), Math.min(...up)],
    [Math.max(...across), Math.max(...up)],
  ] as const;
  return { corners, spots, facing: facingOf(corners), box };
}

function onSheet([x, y, z]: Place): Spot {
  return [x, (y + z) * HALF_WAY];
}

function lessBy([a, b]: Spot, [c, d]: Spot): Spot {
  return [a - c, b - d];
}

/** The line of a stroke on the sheet, in short straight pieces. */
function walkAlong({ from, to, bend = between(from, to, 0.5) }: Stroke): readonly Spot[] {
  return Array.from({ length: 9 }, (_, nth) => {
    const share = nth / 8;
    return onSheet(between(between(from, bend, share), between(bend, to, share), share));
  });
}

/** The side that the eye meets first at a spot. */
function metAt(flats: readonly Flat[], spot: Spot): Met | undefined {
  let met: Met | undefined;
  for (const flat of flats) {
    if (!isWithin(flat, spot)) continue;
    const near = nearnessAt(flat, spot);
    if (met === undefined || near > met.near) met = { flat, near };
  }
  return met;
}

/** How near a side comes to the eye at a spot, in metres. */
function nearnessAt({ corners, facing }: Flat, [x, y]: Spot): number {
  const onIt: Place = [x, y * HALF_WAY, y * HALF_WAY];
  return dot(minus(corners[0] as Place, onIt), facing) / dot(facing, TOWARD);
}

function isWithin({ spots, box: [low, high] }: Flat, [x, y]: Spot): boolean {
  if (x < low[0] || x > high[0] || y < low[1] || y > high[1]) return false;
  let isInside = false;
  for (const [nth, [a, b]] of spots.entries()) {
    const [c, d] = spots.at(nth - 1) as Spot;
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) isInside = !isInside;
  }
  return isInside;
}

/** How far a spot lies from a straight piece. */
function distanceTo(spot: Spot, from: Spot, to: Spot): number {
  const [along, aside] = [lessBy(to, from), lessBy(spot, from)];
  const share = (along[0] * aside[0] + along[1] * aside[1]) / Math.max(1e-12, along[0] ** 2 + along[1] ** 2);
  const held = Math.max(0, Math.min(1, share));
  return Math.hypot(aside[0] - held * along[0], aside[1] - held * along[1]);
}
