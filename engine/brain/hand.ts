import { sineAndCosine } from '../../contract/angles.ts';
import { dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import type { View, Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { straightUp, toHeading } from './lean.ts';
import { choose } from './moves.ts';
import { placeOnGround } from './over.ts';
import { drawnAt, eyeOverPlace, toEyeFrom } from './perspective.ts';
import { spotOn } from './places.ts';
import { sceneOf } from './scene.ts';
import { halvesOf } from './shares.ts';
import {
  asHigh,
  goingOn,
  goneRound,
  heightIn,
  pairNaming,
  released,
  sidesOf,
  withGroundPair,
} from './showing.ts';
import { type Stand, seenIn, standOf } from './stand.ts';
import { wayTo } from './tree.ts';
import {
  type Axes,
  asLongitude,
  eachInto,
  eachOutOf,
  isPole,
  lookingFrom,
  minus,
  plus,
  rightOfTop,
  sideFrom,
  times,
  turnedLeft,
} from './vectors.ts';
import { waysThrough } from './ways.ts';
import { overAnother, turnWithin } from './within.ts';

/* What a hand on the picture does, by decision notes D-0047 and D-0101. */

/** How far a hand has gone over a picture: to the right and upward, in widths of the picture. */
export type Hand = readonly [right: number, up: number];

const DEGREES = 180 / Math.PI;

/** The most that a picture turns while the hand goes one width, in radians. */
const AT_MOST = limits.pictures.drag.atMostDegrees / DEGREES;

/**
 * Where the view is less than so many radii of a ground wide, a pair of angles cannot say where in it a place lies. On
 * the ground of a planet that is less than a thousandth of a millimetre.
 */
const TOO_CLOSE = 1e-14;

/**
 * A drag. What faces the eye goes with the hand. Close to the ground it goes as far as the hand does. From further out,
 * and among the stars, the picture turns by the most that it may.
 *
 * A chosen thing on the ground that a drag takes out of the picture is let go, and the body that it lies on is chosen, as
 * if somebody had clicked that. What was not in the picture before is not let go.
 *
 * So close to the ground that no pair of angles could follow the hand, a drag changes nothing. Else the least touch would
 * throw the eye many widths aside, and let go of what is chosen. While a view has no picture yet, nothing faces the eye, and
 * a drag changes nothing either.
 *
 * Where a sample of matter stands alone, the hand turns that.
 */
export function turnBy(known: Known, view: View, window: Window, hand: Hand): View {
  const picture = standOf(known, view);
  if (!picture) return view;
  const ways = waysThrough(known, view, picture);
  const under = () => sceneOf(known, view, window)?.under();
  const within = turnWithin(known, view, window, { ways, under }, hand);
  if (within) return within;
  const { frame, ground } = picture;
  if (frame === 'ground' && ground && view.width < TOO_CLOSE * ground.ball.radius) return view;
  const next = turnedBy(known, overAnother(view, ways), picture, hand);
  const other = ground && isThingSeen(picture, view, window) ? standOf(known, next) : undefined;
  if (!ground || !other || isThingSeen(other, next, window)) return next;
  return choose(known, next, ground.body.id) ?? next;
}

/**
 * The eye goes to another side of the thing whose up is at the top of the picture. All that is seen turns with the
 * picture as one, so the top keeps what is left of its turn. Among the stars it goes round what is in the middle of the
 * picture. Where the widths would have the top elsewhere from the new side, that is left over.
 *
 * Over a ground, up is the heading that holds over the new place.
 */
function turnedBy(known: Known, view: View, picture: Stand, hand: Hand): View {
  const { above, frame, ground, top } = picture;
  const { axes } = top;
  // Where the pair of the frame in front is counted along these axes, it says the new side to the last digit. Right over a
  // pole there is no north to go by, so there the hand goes by the top of the picture.
  const isSaid = top.isOwn && !isPole(picture.from);
  const from = isSaid ? picture.from : sideFrom(eachInto(axes, above));
  const turned = isSaid ? picture.turned : (rightOfTop(looking(axes, from), above[1]) ?? 0);
  const { way, rate } = overFront(picture, hand);
  const side = sideAfter(from, turned, way, rate);
  const headingOver = (place: Pair) => {
    return frame === 'ground' && ground ? toHeading({ ...ground, ...view }, lookingFrom(place)) : 0;
  };
  const turn = headingOver(side) - headingOver(from);
  const next = goneRound(picture, turnedLeft(looking(axes, side), turned + turn));
  const seen = seenFrom(known, released(view), next, side);
  return goingOn(known, view, asHigh(seen, ground ? heightIn(picture, ground.body) : 0), next, side);
}

/** What a hand on a picture does to what faces the eye. */
interface OverFront {
  /** Which way it goes there: to the right and upward, as far as the hand goes over the picture. */
  readonly way: Hand;
  /** How far each width of that turns the picture, in radians. */
  readonly rate: number;
}

/**
 * The front of a globe goes with the hand: the place on it under the eye, however that leans back. In perspective a hand
 * goes the further there the further off that is.
 *
 * An eye that leans back sees the ground shortened upward. From where the hand has gone to, the line of sight leads on until
 * it meets the ground, which lies level there. So a hand that goes up goes further over the ground than over the picture.
 */
function overFront(picture: Stand, hand: Hand): OverFront {
  const { frame, ground, width, perspective, tilt } = picture;
  const middle = ground && seenIn(picture, ground.depth);
  if (frame !== 'ground' || !middle) return { way: hand, rate: AT_MOST };
  const { radius } = ground.ball;
  const up = straightUp(tilt);
  const front = plus(middle, times(radius, up));
  const atFront = Math.abs(width - perspective * front[2]) / radius;
  const toEye = toEyeFrom(picture, front);
  const high = dot(toEye, up);
  if (tilt === 0 || high === 0) return { way: hand, rate: Math.min(atFront, AT_MOST) };
  const [, sine, cosine] = up;
  const level = minus([...hand, 0], times((hand[1] * sine) / high, toEye));
  const over: Hand = [level[0], level[1] * cosine - level[2] * sine];
  const further = Math.hypot(...over) / Math.hypot(...hand) || 1;
  return { way: [over[0] / further, over[1] / further], rate: Math.min(further * atFront, AT_MOST) };
}

/** A view whose pair of the frame in front is that of a picture, in which the eye has gone to some side. */
function seenFrom(known: Known, view: View, { above, frame, ground, top }: Stand, side: Pair): View {
  if (frame === 'ground' && ground) {
    return withGroundPair(view, pairNaming(view, wayTo(known, view.chosen) ?? [], ground.body, side));
  }
  const stars = top.isOwn ? side : sidesOf(known, view, above)?.stars;
  return stars ? { ...view, angles: { ...view.angles, stars } } : view;
}

/** An eye on one side of some axes, with their up at the top. */
function looking(axes: Axes, side: Pair): Axes {
  return eachOutOf(axes, lookingFrom(side));
}

/**
 * The side that faces the eye after a drag which turns the picture by so many radians for each width. The picture may lie
 * turned to the left against the up of what it shows, by so many degrees.
 */
function sideAfter([longitude, latitude]: Pair, turned: number, [right, up]: Hand, rate: number): Pair {
  const [sine, cosine] = sineAndCosine(turned);
  // So far has the hand gone to the east of the thing, and to its north.
  const [east, north] = [right * cosine + up * sine, up * cosine - right * sine];
  // Toward a pole the longitudes lie closer together, so the same way goes over more of them.
  const level = Math.min(rate / sineAndCosine(latitude)[1], AT_MOST);
  // A drag stops at a pole. Beyond it the top of the picture would lie the other way.
  const high = Math.min(90, Math.max(-90, latitude - north * rate * DEGREES));
  return [asLongitude(longitude - east * level * DEGREES), high];
}

/** Whether a thing on the ground that a picture is about can be seen in it. */
function isThingSeen(picture: Stand, { date }: View, window: Window): boolean {
  const { frame, ground, subject } = picture;
  const place = placeOnGround(subject.way);
  if (frame !== 'ground' || !ground || !place) return false;
  const spot = spotOn(ground, place, date);
  const [right, up] = drawnAt(picture, spot.at) ?? [Number.POSITIVE_INFINITY, 0];
  const [aside, above] = halvesOf(window);
  return eyeOverPlace(picture, spot) > 0 && Math.abs(right) <= aside && Math.abs(up) <= above;
}
