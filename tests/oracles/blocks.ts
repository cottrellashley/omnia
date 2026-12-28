/*
 * What somebody sees of a thing with square corners on a wall, and whether a lamp reaches a spot beside it. One straight
 * line is followed at a time, through the depth of the thing. The shader works with whole rectangles instead.
 */

type Pair = readonly [along: number, up: number];

/** A thing on a wall: its middle and half of its size there, and how far it stands out or lies back. */
export interface ThingOnWall {
  readonly middle: Pair;
  readonly half: Pair;
  readonly deep: number;
}

export type Met = 'front' | 'level' | 'upright' | 'wall';

/**
 * What a line meets first of a block that stands out of a wall. The line would come to the wall at a spot, and on its way
 * there it moves so far for each metre that it goes in.
 */
export function metOfBlock(block: ThingOnWall, at: Pair, behind: Pair): Met {
  const [from, to] = insideFor(block, at, behind);
  if (to < from) return 'wall';
  if (to >= block.deep) return 'front';
  // It comes in through the side that it is the last to pass.
  return passes(block, at, behind, 0)[1] < passes(block, at, behind, 1)[1] ? 'upright' : 'level';
}

/** Whether a block stands between a spot of the wall and a lamp, the way to which moves so far for each metre outward. */
export function isShadedBy(block: ThingOnWall, at: Pair, way: Pair): boolean {
  const [from, to] = insideFor(block, at, way);
  return from <= to;
}

export type MetInside = 'back' | 'level' | 'upright' | 'wall';

/** What a line meets that goes into an opening, or the wall where it goes in beside that. */
export function metInOpening(opening: ThingOnWall, at: Pair, behind: Pair): MetInside {
  const inward = [-behind[0], -behind[1]] as const;
  const [first, second] = [passes(opening, at, inward, 0), passes(opening, at, inward, 1)];
  if (Math.max(first[0], second[0]) > 0 || Math.min(first[1], second[1]) < 0) return 'wall';
  if (Math.min(first[1], second[1]) >= opening.deep) return 'back';
  return first[1] < second[1] ? 'upright' : 'level';
}

/** From how far off the wall to how far a line lies over the thing, as long as it is no further out than the thing. */
function insideFor(thing: ThingOnWall, at: Pair, moves: Pair): Pair {
  const [first, second] = [passes(thing, at, moves, 0), passes(thing, at, moves, 1)];
  return [Math.max(0, first[0], second[0]), Math.min(thing.deep, first[1], second[1])];
}

/** From where to where a line lies between two opposite sides of the thing. */
function passes({ middle, half }: ThingOnWall, at: Pair, moves: Pair, axis: 0 | 1): Pair {
  const off = at[axis] - middle[axis];
  const [one, other] = [(-half[axis] - off) / moves[axis], (half[axis] - off) / moves[axis]];
  return [Math.min(one, other), Math.max(one, other)];
}
