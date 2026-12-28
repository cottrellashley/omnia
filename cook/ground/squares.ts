import type { Facing } from '../../contract/tilt.ts';
import { FAR_OFF } from './sky.ts';
import { finderOf, hiderOf, placeOf, type Reach, type Standing, sightOf } from './standing.ts';

/*
 * The cut of a ground into squares, so that a town can be worked in parts and on more than one core.
 *
 * What is found of a building does not depend on the cut, because each square brings all that could change it: whatever
 * may stand before a building of the square, and whatever may take sky away from it.
 */

/** A part of the work. Everything stands in the order of the whole, which decides wherever two things are alike. */
export interface Square {
  /** All that the square has to know, as places in the list of all that stands. */
  readonly near: readonly number[];
  /** The buildings that it works out, as places in `near`. Each building belongs to one square alone. */
  readonly own: readonly number[];
}

/** Cuts a ground into squares of so many metres. A square without a building of its own is left out. */
export function squaresOf(facing: Facing, all: readonly Standing[], across: number): Square[] {
  const sight = sightOf(facing);
  const onGround = all.map(placeOf);
  const onSheet = all.map((standing, of) =>
    standing.bodies.map((body) => hiderOf(sight, standing, of, body).box).reduce(both),
  );
  const [ground, sheet] = [finderOf(onGround, across), finderOf(onSheet, across)];
  const squares = new Map<string, number[]>();
  for (const [of, { at }] of all.entries()) {
    const name = `${Math.floor(at[0] / across)},${Math.floor(at[1] / across)}`;
    const others = squares.get(name);
    if (others) others.push(of);
    else squares.set(name, [of]);
  }
  return [...squares.values()].map((own) => {
    const [left, right, low, high] = own.map((of) => onGround[of] as Reach).reduce(both);
    const around: Reach = [left - FAR_OFF, right + FAR_OFF, low - FAR_OFF, high + FAR_OFF];
    const before = own.map((of) => onSheet[of] as Reach).reduce(both);
    const near = [...new Set([...ground.near(around), ...sheet.near(before)])].sort((a, b) => a - b);
    const places = new Map(near.map((of, place) => [of, place]));
    return { near, own: own.map((of) => places.get(of) as number) };
  });
}

function both(a: Reach, b: Reach): Reach {
  return [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3])];
}
