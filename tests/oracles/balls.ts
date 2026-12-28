import type { Away } from '../../contract/view.ts';

/*
 * What a picture takes in of a ball. All of it is told in widths of the picture, as `seenAt` does: to the right of its
 * middle, upward and toward the eye. In perspective the picture takes in more and more, the further off one goes, and
 * nothing at the eye itself. Each answer is searched for step by step, and never worked out in one go.
 */

/** How far a picture goes from its middle to each side, and up and down. */
export type Reach = readonly [aside: number, above: number];

/** How often a search halves what is left. */
const ROUNDS = 100;

/**
 * How many widths a place lies beside all that a picture takes in. The depth at which that is nearest is found by thirds,
 * as one goes in from both sides.
 */
export function besidePicture(
  [right, up, toward]: Away['by'],
  perspective: number,
  [aside, above]: Reach,
): number {
  const at = (depth: number) => {
    const wide = 1 - perspective * depth;
    return Math.hypot(beyond(right, aside * wide), beyond(up, above * wide), depth - toward);
  };
  const far = at(0) + Math.abs(toward);
  let [behind, before] = [-far, perspective > 0 ? 1 / perspective : far];
  for (let round = 0; round < 2 * ROUNDS; round += 1) {
    const third = (before - behind) / 3;
    if (at(behind + third) < at(before - third)) before -= third;
    else behind += third;
  }
  return at((behind + before) / 2);
}

/** How far a place lies beyond an edge on its own side. */
export function beyond(place: number, edge: number): number {
  return Math.max(0, Math.abs(place) - edge);
}

/**
 * How deep a ball lies where the picture draws it at some place: how much nearer to the eye than the middle of the
 * picture. One goes along the line of sight, from where it is nearest to the middle of the ball toward the eye, until one
 * comes out of the ball. Where the line goes by beside it, or the eye comes first, there is nothing.
 */
export function depthOfBall(
  [right, up]: readonly [right: number, up: number],
  [x, y, z]: Away['by'],
  radius: number,
  perspective: number,
): number | undefined {
  const from = (depth: number) => {
    const wide = 1 - perspective * depth;
    return Math.hypot(right * wide - x, up * wide - y, depth - z);
  };
  const [aside, above] = [perspective * right, perspective * up];
  const nearest = (z + aside * (right - x) + above * (up - y)) / (1 + aside * aside + above * above);
  if (from(nearest) > radius) return undefined;
  let [inside, outside] = [nearest, nearest + radius];
  for (let round = 0; round < ROUNDS; round += 1) {
    const middle = (inside + outside) / 2;
    if (from(middle) > radius) outside = middle;
    else inside = middle;
  }
  return perspective * inside < 1 ? inside : undefined;
}

/** Whether a ball covers a whole picture: it is drawn at all four corners, or the eye is in it. */
export function coversPicture(
  at: Away['by'],
  radius: number,
  perspective: number,
  [aside, above]: Reach,
): boolean {
  if (perspective > 0 && Math.hypot(at[0], at[1], 1 / perspective - at[2]) < radius) return true;
  return [aside, -aside].every((right) => {
    return [above, -above].every((up) => depthOfBall([right, up], at, radius, perspective) !== undefined);
  });
}
