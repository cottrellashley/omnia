import { directionOf } from '../../contract/directions.ts';
import { largestOf } from '../../contract/growth.ts';
import type { Id } from '../../contract/names.ts';
import type { Body } from '../../contract/parts.ts';
import { lengthOf, type Place } from '../../contract/places.ts';
import { radiusOf } from '../../contract/spreads.ts';
import { distancesOf } from '../../contract/turns.ts';
import { type Block, ballUnder } from '../block.ts';
import { furthestOf } from './catalogues.ts';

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
  if (place && 'orbit' in place) {
    const { least, most } = distancesOf(place.orbit);
    return { nearest: least, furthest: most };
  }
  const distance = place ? lengthOf(place.point) : 0;
  return { nearest: distance, furthest: distance };
}

/** The furthest that a thing in space ever lies from the middle of its parent. */
export function distanceTo(block: Block, id: Id): number | undefined {
  return distancesTo(block, id)?.furthest;
}

/**
 * How far something on a ground lies from the thing on that ground which holds it: straight through the ball, where that is
 * largest. What a ball holds on its own ground lies on that ball, which counts already. What two plates carry has no
 * distance of its own.
 */
function distanceOnGround(block: Block, id: Id, child: Id): number | undefined {
  const [holder, held] = [placeOnGround(block, id), placeOnGround(block, child)];
  const ball = ballUnder(block, id);
  if (!holder || !held || !ball || held.plate !== holder.plate) return undefined;
  const [from, to] = [directionOf(holder.ground), directionOf(held.ground)];
  return (
    largestRadius(ball) * Math.sqrt(from.reduce((sum, at, axis) => sum + (at - (to[axis] ?? 0)) ** 2, 0))
  );
}

/** Where on a ground a thing lies. One without a place of its own lies where its parent does. */
function placeOnGround(block: Block, id: Id): Extract<Place, { readonly ground: unknown }> | undefined {
  const { place, parent } = block.thing(id);
  if (place) return 'ground' in place ? place : undefined;
  return parent === undefined || block.ball(id) ? undefined : placeOnGround(block, parent);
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
    const distance = distanceTo(block, child) ?? distanceOnGround(block, id, child);
    return distance === undefined ? 0 : distance + reachOf(block, child);
  });
  const strewn = block.matter(id).map(({ spread }) => radiusOf(spread));
  const catalogue = block.catalogue(id);
  return Math.max(
    ball ? largestRadius(ball) : 0,
    ...inside,
    ...strewn,
    catalogue ? furthestOf(catalogue) : 0,
  );
}
