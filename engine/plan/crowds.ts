import type { SwarmOutside } from '../../contract/outside.ts';

/* Rules on swarms that the brain and the stage share. The first is that of decision note D-0126, on small worlds. */

/**
 * Whether the members of a swarm are crowds that lie round one thing, such as the comets round a star, and not in a web.
 * Each of them stands for many small things with dark space between them. So it stays a point of light until all of them
 * melt away together, it leaves no glow, and no picture grows brighter or darker because of it.
 */
export function areCrowdsRound({ each, spread }: Pick<SwarmOutside, 'each' | 'spread'>): boolean {
  return each.is === 'crowd' && !('web' in spread);
}

/**
 * Whether the bright members of a swarm make way for the lights of a catalogue, by decision note D-0256. Its lights are
 * stars and what looks like one. No galaxy of a web is among them, nor anything of a crowd round one thing.
 */
export function makesWay(swarm: Pick<SwarmOutside, 'each' | 'spread'>): boolean {
  return !('web' in swarm.spread) && !areCrowdsRound(swarm);
}
