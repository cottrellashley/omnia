import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { isDuring } from './exists.ts';
import { groundUnder, placeOnGround, thingIn } from './ground.ts';
import { inOne } from './time.ts';

/*
 * What a view is about at a date. What is chosen never changes with the date. While the chosen thing is not there, the
 * view is read as being about something else, by the rules of decision note D-0040.
 */

export interface About {
  readonly state: 'there' | 'not there yet' | 'gone' | 'became another';
  /** What the view is read as being about: the chosen thing itself, or what stands in for it. */
  readonly about: Id;
}

export function aboutAt(world: World, chosen: Id, date: ExactDate): About {
  const { life, parent, becomes } = thingIn(world, chosen);
  if (isDuring(life, date)) return { state: 'there', about: chosen };
  const isEarly = inOne(date) < inOne(life.start.date);
  if (!isEarly && becomes !== undefined) {
    const { state, about } = aboutAt(world, becomes, date);
    return { state: state === 'there' ? 'became another' : state, about };
  }
  const state = isEarly ? 'not there yet' : 'gone';
  const origin = isEarly ? originOf(world, chosen, date) : undefined;
  if (origin !== undefined) return { state, about: origin };
  // Nothing stands in for it, so the view stays where it was or will be. Only where that is no place does its parent.
  if (parent === undefined || hasPlace(world, chosen, date)) return { state, about: chosen };
  return { state, about: aboutAt(world, parent, date).about };
}

/** The nearest thing that another came from and that is there at a date. Of several, the one that gave the most. */
function originOf(world: World, id: Id, date: ExactDate): Id | undefined {
  const origins = world.descents
    .flatMap(({ of, from }) => (of === id ? from : []))
    .toSorted((a, b) => (b.share ?? 0) - (a.share ?? 0))
    .map(({ thing }) => thing);
  const isThere = (origin: Id) => isDuring(thingIn(world, origin).life, date);
  const further = () => origins.map((origin) => originOf(world, origin, date));
  return origins.find(isThere) ?? further().find((origin) => origin !== undefined);
}

/** Whether the place of a thing is there, though the thing is not: its parent in space, or the ground that it lies on. */
function hasPlace(world: World, id: Id, date: ExactDate): boolean {
  if (placeOnGround(world, id)) return groundUnder(world, id, date) !== undefined;
  const { parent } = thingIn(world, id);
  return parent !== undefined && isDuring(thingIn(world, parent).life, date);
}
