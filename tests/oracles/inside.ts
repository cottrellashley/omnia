import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { ballOf, placeOnGround } from './ground.ts';
import { clicked, zoomed } from './moves.ts';
import { drawnAt, pictureOf, widthAt } from './picture.ts';
import { lengthOf, middleOf, onGround } from './pin.ts';
import { toNumber } from './precise.ts';
import { subtract, type Vector } from './vectors.ts';

/* What a zoom in goes to, by decision notes D-0091 and D-0245. */

const { picked: near, groundJoin } = limits.pictures;

/** What a zoom in goes to where nothing is picked, and the width below which the view is about that. */
export interface Inside {
  readonly thing: Id;
  readonly width: number;
}

/**
 * Nothing is inside a ball, or inside what lies on a ground. In the middle of all else there may be a ball. Where none is,
 * and the chosen thing holds what the first view is about, it is that, as long as it is near. What a click left over does
 * not count for that.
 */
export function insideOf(world: World, view: View): Inside | undefined {
  const { chosen, date } = view;
  const { about } = aboutAt(world, chosen, date);
  if (ballOf(world, about, date)) return undefined;
  const ball = about === chosen ? ballInMiddle(world, chosen, date) : undefined;
  if (ball) {
    const { radius = 0 } = ballOf(world, ball, date) ?? {};
    return { thing: ball, width: groundJoin.atRadii * radius };
  }
  const { chosen: first } = world.release.firstView;
  const { away: _, ...settled } = view;
  if (!isIn(world, first, chosen) || !isNear(world, settled, first)) return undefined;
  return { thing: first, width: Number.POSITIVE_INFINITY };
}

/** A zoom to another width where nothing is picked. On the way in the view comes to be about what is inside. */
export function zoomedInside(world: World, view: View, to: number): View {
  const inside = to < view.width ? insideOf(world, view) : undefined;
  if (!inside || to >= inside.width) return zoomed(world, view, to);
  const from = zoomed(world, view, Math.min(view.width, inside.width));
  const next = clicked(world, from, inside.thing);
  return zoomed(world, next, (to * next.width) / from.width);
}

/** Whether something is near enough to a picture for a zoom to go there: neither many times as far off nor far aside. */
export function isNear(world: World, view: View, id: Id): boolean {
  const { date } = view;
  const picture = pictureOf(world, view);
  const { about } = aboutAt(world, id, date);
  const at = drawnAt(picture, placeOf(world, about, date));
  return (
    at !== undefined &&
    Math.hypot(...at) <= near.timesAsFar &&
    widthAt(world, picture, about, date) <= near.timesAsFar * picture.width
  );
}

/** Where the middle of something lies, or its place on a ground. */
function placeOf(world: World, id: Id, date: ExactDate): Vector {
  const place = placeOnGround(world, id);
  return place ? onGround(world, id, place, date) : middleOf(world, id, date);
}

/** The ball that lies in the middle of something which is none itself, however deep. */
function ballInMiddle(world: World, id: Id, date: ExactDate): Id | undefined {
  const middle = middleOf(world, id, date);
  return world.things.find((thing) => {
    const { about, state } = aboutAt(world, thing.id, date);
    if (state !== 'there' || about !== thing.id || !ballOf(world, about, date)) return false;
    if (!isIn(world, thing.id, id)) return false;
    return toNumber(lengthOf(subtract(middleOf(world, about, date), middle))) === 0;
  })?.id;
}

/** Whether something lies in another thing, however deep. */
function isIn(world: World, id: Id, other: Id): boolean {
  const parent = world.things.find((thing) => thing.id === id)?.parent;
  return parent !== undefined && (parent === other || isIn(world, parent, other));
}
