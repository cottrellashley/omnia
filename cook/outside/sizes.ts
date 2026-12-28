import { largestOf } from '../../contract/growth.ts';
import type { Id } from '../../contract/names.ts';
import type { Body } from '../../contract/parts.ts';
import { lengthOf } from '../../contract/places.ts';
import { radiusOf } from '../../contract/spreads.ts';
import type { Block } from '../block.ts';

/** The radius of a ball at its largest, whether its surface is stable then or not. */
export function largestRadius({ phases }: Body): number {
  return Math.max(...phases.map(({ radius }) => radius));
}

/** How far something lies from somewhere, over all dates: at the least, and at the most. */
export interface HowFar {
  readonly nearest: number;
  readonly furthest: number;
}

/** How far a thing in space lies from the middle of its parent. What lies on the ground is not in space. */
export function distancesTo(block: Block, id: Id): HowFar | undefined {
  const { place, parent = '' } = block.thing(id);
  if (place && 'ground' in place) return undefined;
  if (place && 'share' in place) {
    const { sizes = [] } = block.thing(parent).reach ?? {};
    const all = sizes.map(({ metres }) => metres * lengthOf(place.share));
    return { nearest: Math.min(...all), furthest: Math.max(...all) };
  }
  const distance = place ? ('orbit' in place ? place.orbit.radius : lengthOf(place.point)) : 0;
  return { nearest: distance, furthest: distance };
}

/** The furthest that a thing in space ever lies from the middle of its parent. */
export function distanceTo(block: Block, id: Id): number | undefined {
  return distancesTo(block, id)?.furthest;
}

/**
 * How far a thing ever reaches from its own middle: the largest size that its recipe gives. Where it gives none, that is
 * its ball or all that lies in it, whichever reaches further, and 0 where the recipes give no size at all.
 */
export function reachOf(block: Block, id: Id): number {
  const { reach } = block.thing(id);
  if (reach) return largestOf(reach);
  const ball = block.ball(id);
  const inside = block.children(id).map((child) => {
    const distance = distanceTo(block, child);
    // What lies on the ground lies on the ball, and that counts already.
    return distance === undefined ? 0 : distance + reachOf(block, child);
  });
  const strewn = block.matter(id).map(({ spread }) => radiusOf(spread));
  return Math.max(ball ? largestRadius(ball) : 0, ...inside, ...strewn);
}
