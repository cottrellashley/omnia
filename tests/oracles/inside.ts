import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { isDuring } from './exists.ts';
import { ballOf, placeOnGround } from './ground.ts';
import { clicked, zoomed } from './moves.ts';
import { drawnAt, pictureOf, widthAt } from './picture.ts';
import { frameOf, groundOf, joinOf, lengthOf, middleOf, onGround } from './pin.ts';
import { toNumber } from './precise.ts';
import { shorterWay } from './sides.ts';
import { goneIn, placesUnder } from './under.ts';
import { subtract, type Vector } from './vectors.ts';

/* What a zoom in goes to, by decision notes D-0091 and D-0245, and what it is for at a spot, by D-0217. */

const { picked: near, groundJoin } = limits.pictures;

/** What a zoom in goes to where nothing is picked, and the width below which the view is about that. */
export interface Inside {
  readonly thing: Id;
  readonly width: number;
}

/**
 * Nothing is inside a ball, or inside what lies on a ground. In the middle of all else there may be a ball. Where none is,
 * and home lies in the chosen thing, it is that, as long as it is near. What a click left over does not count for that.
 *
 * From far off home is also what is inside the ball of the first view. It is not where the eye would come over the very
 * place that the view names.
 */
export function insideOf(world: World, view: View): Inside | undefined {
  const { chosen, date } = view;
  const { about } = aboutAt(world, chosen, date);
  const { away: _, ...settled } = view;
  const home = homeAt(world, date);
  const toHome = { thing: home, width: Number.POSITIVE_INFINITY };
  if (ballOf(world, about, date)) {
    const isFirst = chosen === about && chosen === world.release.firstView.chosen;
    return isFirst && home !== chosen && isFar(world, view) && !comesBack(world, settled)
      ? toHome
      : undefined;
  }
  const ball = about === chosen ? ballInMiddle(world, chosen, date) : undefined;
  if (ball) {
    const { radius = 0 } = ballOf(world, ball, date) ?? {};
    return { thing: ball, width: groundJoin.atRadii * radius };
  }
  return isIn(world, home, chosen) && isNear(world, settled, home) ? toHome : undefined;
}

/**
 * Where the story goes on. Of the places on the ball of the first view it is the one that this comes to at the end of a zoom
 * in, or else the one that counts for the most. While that is not there it is the ball itself.
 */
export function homeAt(world: World, date: ExactDate): Id {
  const { firstView } = world.release;
  const { chosen } = firstView;
  if (placeOnGround(world, chosen)) return chosen;
  const onIt = world.things
    .filter(({ id, parent, life }) => {
      return parent === chosen && placeOnGround(world, id) && isDuring(life, firstView.date);
    })
    .toSorted((one, other) => other.rank - one.rank);
  const under = placesUnder(world, goneIn(world, firstView), chosen);
  const [home] = [
    ...onIt.filter(({ id }) => (under.get(id)?.far ?? 0) > 0),
    ...onIt.filter(({ names, reach }) => names.length > 0 && reach !== undefined),
  ];
  return home && isDuring(home.life, date) ? home.id : chosen;
}

/** Whether a view is so wide that the stars hold still in it, and not the ground of what it is about. */
function isFar(world: World, view: View): boolean {
  return view.width >= joinOf(world, view);
}

/** Whether a zoom over the join brings the very place under the eye that a view names. */
function comesBack(world: World, view: View): boolean {
  const { ground } = view.angles;
  const there = zoomed(world, view, joinOf(world, view) * (1 - 2 ** -53)).angles.ground;
  if (!ground || !there) return false;
  return Math.abs(shorterWay(ground[0] - there[0])) < 1e-9 && Math.abs(ground[1] - there[1]) < 1e-9;
}

/**
 * Whether a zoom in at a spot is for nothing that lies there, because the ground is too far off: from the width on from
 * which nobody can point at a place on it.
 */
export function pointsAtNothing(world: World, view: View): boolean {
  const { radius = 0 } = groundOf(world, view) ?? {};
  return frameOf(world, view) === 'stars' || view.width >= limits.pictures.pointer.inFromRadii * radius;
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
