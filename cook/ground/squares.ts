import type { Offset } from '../../contract/plane.ts';
import { FAR_OFF } from './sky.ts';
import { finderOf, type Reach } from './standing.ts';

/*
 * The cut of a ground into squares, so that a town can be worked in parts and on more than one core.
 *
 * What is found of a building does not depend on the cut, because each square brings all that could change it: whatever
 * may stand before a building of the square, and whatever may take sky away from it. It may bring more than that. So the
 * cut goes by a box round each building, and nobody has to make the building first.
 */

/** Where something stands, and how far it reaches at most: over the ground, and on the sheet as the picture has it. */
export interface Plot {
  readonly at: Offset;
  readonly onGround: Reach;
  readonly onSheet: Reach;
}

/** A part of the work. Everything stands in the order of the whole, which decides wherever two things are alike. */
export interface Square {
  /** All that the square has to know, as places in the list of all that stands. */
  readonly near: readonly number[];
  /** The buildings that it works out, as places in `near`. Each building belongs to one square alone. */
  readonly own: readonly number[];
}

/** Cuts a ground into squares of so many metres. A square without a building of its own is left out. */
export function squaresOf(plots: readonly Plot[], across: number): Square[] {
  const ground = finderOf(
    plots.map(({ onGround }) => onGround),
    across,
  );
  const sheet = finderOf(
    plots.map(({ onSheet }) => onSheet),
    across,
  );
  const squares = new Map<string, number[]>();
  for (const [of, { at }] of plots.entries()) {
    const name = `${Math.floor(at[0] / across)},${Math.floor(at[1] / across)}`;
    const others = squares.get(name);
    if (others) others.push(of);
    else squares.set(name, [of]);
  }
  return [...squares.values()].map((own) => {
    const its = own.map((of) => plots[of] as Plot);
    const [left, right, low, high] = its.map(({ onGround }) => onGround).reduce(both);
    const around: Reach = [left - FAR_OFF, right + FAR_OFF, low - FAR_OFF, high + FAR_OFF];
    const before = its.map(({ onSheet }) => onSheet).reduce(both);
    const near = [...new Set([...ground.near(around), ...sheet.near(before)])].sort((a, b) => a - b);
    const places = new Map(near.map((of, place) => [of, place]));
    return { near, own: own.map((of) => places.get(of) as number) };
  });
}

export function both(a: Reach, b: Reach): Reach {
  return [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3])];
}
