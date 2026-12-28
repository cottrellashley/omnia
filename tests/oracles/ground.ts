import type { Id } from '../../contract/names.ts';
import type { Place } from '../../contract/places.ts';
import type { Thing } from '../../contract/things.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { isDuring } from './exists.ts';
import { inOne } from './time.ts';

/* Whose ground it is that something lies on, and how large that body is at a date. */

export function thingIn({ things }: World, id: Id): Thing {
  const thing = things.find((thing) => thing.id === id);
  if (!thing) throw new Error(`This world holds no "${id}".`);
  return thing;
}

export type PlaceOnGround = Extract<Place, { ground: unknown }>;

/** Where on the ground a thing lies. One without a place of its own lies where its parent does. In space there is none. */
export function placeOnGround(world: World, id: Id): PlaceOnGround | undefined {
  const { place, parent } = thingIn(world, id);
  if (place) return 'ground' in place ? place : undefined;
  return parent === undefined ? undefined : placeOnGround(world, parent);
}

/** The ground under something: whose it is, and how large that body is. */
export interface Ground {
  readonly body: Id;
  readonly radius: number;
}

/** The ground that a thing lies on or has at a date. In space there is none, nor before the body under it is a ball. */
export function groundUnder(world: World, id: Id, date: ExactDate): Ground | undefined {
  const body = bodyUnder(world, id);
  const radius = body === undefined ? undefined : radiusOf(world, body, date);
  return body === undefined || radius === undefined ? undefined : { body, radius };
}

/** The radius of the ground that a thing lies on or has, at its largest. It is the same on every date, and 0 in space. */
export function largestRadius(world: World, id: Id): number {
  const body = bodyUnder(world, id);
  const phases = world.parts.flatMap((part) => (part.kind === 'body' && part.of === body ? part.phases : []));
  return Math.max(0, ...phases.map(({ radius }) => radius));
}

/** Whose ground is meant where something lies on a thing: its own, or that of the body under it. */
export function bodyUnder(world: World, id: Id): Id | undefined {
  const { place, parent } = thingIn(world, id);
  const isInSpace = !placeOnGround(world, id);
  if (isInSpace && world.parts.some(({ kind, of }) => kind === 'body' && of === id)) return id;
  if (parent === undefined || (isInSpace && place)) return undefined;
  return bodyUnder(world, parent);
}

/** The radius of a body at a date: that of the phase it is in. While it is no ball, it has none. */
function radiusOf(world: World, body: Id, date: ExactDate): number | undefined {
  if (!isDuring(thingIn(world, body).life, date)) return undefined;
  const phases = world.parts.flatMap((part) => {
    const isThere = part.of === body && (!part.life || isDuring(part.life, date));
    return isThere && part.kind === 'body' ? part.phases : [];
  });
  return phases.findLast((phase) => !phase.date || inOne(phase.date.date) <= inOne(date))?.radius;
}
