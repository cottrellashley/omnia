import type { SwarmOutside } from '../../contract/outside.ts';

/* A rule on small worlds that the brain and the stage share, by decision note D-0126. */

/**
 * Whether the members of a swarm are crowds that lie round one thing, such as the comets round a star, and not in a web.
 * Each of them stands for many small things with dark space between them. So it stays a point of light until all of them
 * melt away together, it leaves no glow, and no picture grows brighter or darker because of it.
 */
export function areCrowdsRound({ each, spread }: Pick<SwarmOutside, 'each' | 'spread'>): boolean {
  return each.is === 'crowd' && !('web' in spread);
}
