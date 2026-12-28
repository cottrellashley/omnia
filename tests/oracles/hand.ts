import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import type { View, Window } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { bodyInFront, clicked, dragged, isOverThing, slid } from './moves.ts';
import { drawnAt, facesEye, type Picture, pictureOf, turnsOfTop, wayToEye, widthBeside } from './picture.ts';
import { groundAxes, groundOf, lengthOf, lookingFrom, middleOf, sideFrom, starAxes } from './pin.ts';
import { divide, exactly, precise, toNumber } from './precise.ts';
import { inDegrees } from './sides.ts';
import { type Axes, add, dot, scaled, subtract, type Vector } from './vectors.ts';

/* What a hand on the picture does. Each step is a sentence of decision note D-0047 or D-0101. */

/** How far a hand has gone over a picture: to the right and upward, in widths of the picture. */
export type Hand = readonly [right: number, up: number];

const DEGREE = Math.PI / 180;

/** The most that a picture turns while the hand goes one width, in radians. */
const AT_MOST = limits.pictures.drag.atMostDegrees * DEGREE;

/** Where the view is less than so many radii of a ground wide, a pair of angles cannot say where in it a place lies. */
const TOO_CLOSE = 1e-14;

/**
 * A drag. What faces the eye goes with the hand. Close to the ground it goes as far as the hand does. From further out,
 * and among the stars, the picture turns by the most that it may. An eye that leans back sees the ground aslant, so there
 * a hand that goes up goes further over it.
 *
 * Something on the ground that the drag takes out of the picture is let go, as if its body had been clicked. What was
 * not in the picture before is not let go.
 *
 * So close to the ground that no pair of angles could follow the hand, a drag changes nothing.
 */
export function draggedBy(world: World, view: View, hand: Hand, window: Window): View {
  const { chosen, date } = view;
  const picture = pictureOf(world, view);
  const { above } = picture;
  const onPicture = wayOver(picture, hand);
  const body = bodyInFront(world, view);
  if (body === undefined) {
    const top = atTheTop(world, view);
    return dragged(world, view, top, sideAfter(starAxes(world, top), above, onPicture, AT_MOST));
  }
  const { radius = 0 } = groundOf(world, view) ?? {};
  if (view.width < TOO_CLOSE * radius) return view;
  // The front of the globe is the place on it under the eye, and that goes with the hand. In perspective a hand goes the
  // further there the further off that is, and on ground that is seen aslant it goes further than over the picture.
  const front = add(middleOf(world, body, date), scaled(above[2], precise(exactly(radius))));
  const way = alongGround(picture, onPicture, front);
  const further = toNumber(lengthOf(way)) / Math.hypot(...hand) || 1;
  const rate = Math.min((further * Math.abs(widthBeside(picture, front))) / radius, AT_MOST);
  const asFar = scaled(way, precise(exactly(1 / further)));
  const place = sideAfter(groundAxes(world, body, date), above, asFar, rate);
  const after = slid(world, view, place);
  const { about } = aboutAt(world, chosen, date);
  const isLost =
    isOverThing(world, view) &&
    isInPicture(world, view, about, body, window) &&
    !isInPicture(world, after, about, body, window);
  return isLost ? clicked(world, after, body) : after;
}

/** The thing whose up lies at the top of the picture, or nearest to it on the way in. */
function atTheTop(world: World, view: View): Id {
  return turnsOfTop(world, view).findLast(({ toGo }) => toGo > 0.5)?.to ?? view.chosen;
}

/** The way that a hand goes over a picture, in widths of it. */
function wayOver({ eye }: Picture, [right, up]: Hand): Vector {
  return add(scaled(eye[0], precise(exactly(right))), scaled(eye[1], precise(exactly(up))));
}

/**
 * How far a hand takes the front of a globe along the ground, and which way. From where the hand has gone to, the line of
 * sight leads on until it meets the ground, which lies level there. Where the eye looks straight down, the hand goes over the
 * ground as it does over the picture.
 */
function alongGround(picture: Picture, way: Vector, front: Vector): Vector {
  const up = picture.above[2];
  const toEye = wayToEye(picture, front);
  return subtract(way, scaled(toEye, divide(dot(way, up), dot(toEye, up))));
}

/**
 * The side of a thing that the eye sees after a drag which turns it by so many radians for each width that the hand goes.
 * The way along what faces the eye is as long as that of the hand.
 */
function sideAfter(axes: Axes, eye: Axes, way: Vector, rate: number): Pair {
  const from = sideFrom(axes, eye);
  const [longitude, latitude] = inDegrees(from);
  // The picture may lie turned against the thing. So far has the hand gone to the east of the thing, and to its north.
  const [east = 0, north = 0] = lookingFrom(axes, from).map((axis) => toNumber(dot(way, axis)));
  // Toward a pole the longitudes lie closer together, so the same way goes over more of them.
  const level = Math.min(rate / toNumber(from[1].cosine), AT_MOST);
  // A drag stops at a pole. Beyond it the top of the picture would lie the other way.
  const toLatitude = Math.min(Math.max(latitude - (north * rate) / DEGREE, -90), 90);
  return [longitudeOf(longitude - (east * level) / DEGREE), toLatitude];
}

/** The same direction as a longitude from -180 up to 180. */
function longitudeOf(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

/** Whether something on the ground lies in the picture: between its edges, and on the side of the globe that the eye sees. */
function isInPicture(world: World, view: View, id: Id, body: Id, { across, down }: Window): boolean {
  const picture = pictureOf(world, view);
  const place = middleOf(world, id, view.date);
  const [right, up] = drawnAt(picture, place) ?? [Number.POSITIVE_INFINITY, 0];
  const short = Math.min(across, down);
  const isBetween = Math.abs(right) <= across / short / 2 && Math.abs(up) <= down / short / 2;
  return isBetween && facesEye(picture, place, middleOf(world, body, view.date));
}
