import { groundsOf } from '../../contract/fit/ground.ts';
import type { Id } from '../../contract/names.ts';
import type { Body } from '../../contract/parts.ts';
import type { Stretch } from '../../contract/time/dates.ts';
import type { Block } from '../block.ts';
import { stretchOf } from '../map/keys.ts';
import { distanceTo } from '../outside/sizes.ts';

/* What is where a picture of a thing has its middle, and when. */

/**
 * What a picture of a thing is of: the body that it lies on or in, or the thing itself. A ball that never has a ground
 * counts as well, because it fills the picture just the same.
 */
export function bodyShownFor(block: Block, id: Id): Id {
  const isBall = (id: Id) => block.ball(id) !== undefined;
  return groundsOf({ get: block.thing }, isBall).under(id) ?? id;
}

export function datesOf(block: Block, id: Id): Stretch {
  return stretchOf(block.thing(id).life, block.release.present);
}

/** When a ball is there: from its first phase on, for as long as it lasts. */
export function stretchOfBall(block: Block, id: Id, { life, phases }: Body): Stretch {
  const { from, to } = stretchOf(life ?? block.thing(id).life, block.release.present);
  return { from: phases[0]?.date?.date ?? from, to };
}

export function inTheMiddleOf(block: Block, id: Id): readonly Id[] {
  return block.children(id).filter((child) => distanceTo(block.thing(child).place) === 0);
}
