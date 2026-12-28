import type { Id } from '../../contract/names.ts';
import type { Body } from '../../contract/parts.ts';
import type { Place } from '../../contract/places.ts';
import { radiusOf } from '../../contract/spreads.ts';
import type { Block } from '../block.ts';

/** The radius of a ball at its largest, whether its surface is stable then or not. */
export function largestRadius({ phases }: Body): number {
  return Math.max(...phases.map(({ radius }) => radius));
}

/** How far a thing in space ever lies from the middle of its parent. What lies on the ground is not in space. */
export function distanceTo(place: Place | undefined): number | undefined {
  if (!place) return 0;
  if ('orbit' in place) return place.orbit.radius;
  if ('ground' in place) return undefined;
  const [x, y, z] = place.point;
  return Math.sqrt(x * x + y * y + z * z);
}

/** How far a thing reaches from its own middle, with all that lies in it: 0 where the recipes give no size. */
export function reachOf(block: Block, id: Id): number {
  const ball = block.ball(id);
  const inside = block.children(id).map((child) => {
    const distance = distanceTo(block.thing(child).place);
    // What lies on the ground lies on the ball, and that counts already.
    return distance === undefined ? 0 : distance + reachOf(block, child);
  });
  const strewn = [...block.swarms(id), ...block.clouds(id)].map(({ spread }) => radiusOf(spread));
  return Math.max(ball ? largestRadius(ball) : 0, ...inside, ...strewn);
}
