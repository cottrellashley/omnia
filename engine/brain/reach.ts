import type { Heights, StaysPage } from '../../contract/lives.ts';
import { NEAREST, type Sight } from './tiles.ts';

/* How far a picture has to look over the edge of its ground, because of how high that lies and what stands on it. */

/**
 * The sight that takes in all ground between two heights that the picture shows. Whatever lies higher is seen further out
 * from the middle of the ball. Where a picture is so narrow that a height counts, that is one way all over it.
 */
export function between(sight: Sight, [low, high]: Heights, metre: number): Sight {
  const { at, halves, perspective } = sight;
  const far = Math.hypot(...at);
  const half = ((high - low) / 2) * metre;
  // With depth, whatever lies higher is nearer to the eye as well, and that takes it outward too.
  const along = (axis: 0 | 1) => {
    const leans = far > 0 ? Math.abs(at[axis]) / far : 0;
    return halves[axis] + ((leans + halves[axis] * perspective) * half) / wideAt(sight, high * metre);
  };
  return { ...sight, radius: sight.radius + ((low + high) / 2) * metre, halves: [along(0), along(1)] };
}

/** The heights that two stretches of them take in together. */
export function bothHeights(one: Heights, other: Heights): Heights {
  return [Math.min(one[0], other[0]), Math.max(one[1], other[1])];
}

/** How wide the picture is where the ground comes nearest to the eye, so high over the ball. Its middle counts as 1. */
function wideAt({ at, radius, perspective }: Sight, high: number): number {
  return Math.max(NEAREST, 1 - perspective * (at[2] + radius + high));
}

/**
 * The sight that takes in every tile out of which something may be seen. What stands in a page can reach into the picture
 * from beside it.
 */
export function reachedBy(
  { heights, reach }: Pick<StaysPage, 'heights' | 'reach'>,
  sight: Sight,
  metre: number,
  risen: number,
): Sight {
  const there = between(sight, heights, metre * risen);
  const leans = (reach * metre) / wideAt(sight, (heights[1] * risen + reach) * metre);
  const [aside, up] = there.halves;
  return { ...there, halves: [aside + leans, up + leans] };
}
