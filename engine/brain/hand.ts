import { sineAndCosine } from '../../contract/angles.ts';
import type { Pair } from '../../contract/places.ts';
import type { View, Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { choose } from './moves.ts';
import { placeOnGround } from './over.ts';
import { spotOn } from './round.ts';
import { halvesOf, inShares } from './shares.ts';
import { goingOn, goneRound, pairNaming, released, sidesOf, withGroundPair } from './showing.ts';
import { type Stand, standOf } from './stand.ts';
import { wayTo } from './tree.ts';
import {
  type Axes,
  asLongitude,
  eachInto,
  eachOutOf,
  isPole,
  lookingFrom,
  rightOfTop,
  sideFrom,
  turnedLeft,
} from './vectors.ts';

/* What a hand on the picture does, by decision note D-0047. */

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
 */
export function turnBy(known: Known, view: View, window: Window, hand: Hand): View {
  const picture = standOf(known, view);
  if (!picture) return view;
  const { frame, ground } = picture;
  if (frame === 'ground' && ground && view.width < TOO_CLOSE * ground.ball.radius) return view;
  const next = turnedBy(known, view, picture, hand);
  const other = ground && isThingSeen(picture, view, window) ? standOf(known, next) : undefined;
  if (!ground || !other || isThingSeen(other, next, window)) return next;
  return choose(known, next, ground.body.id) ?? next;
}

/**
 * The eye goes to another side of the thing whose up is at the top of the picture. All that is seen turns with the
 * picture as one, so the top keeps what is left of its turn. Among the stars it goes round what is in the middle of the
 * picture. Where the widths would have the top elsewhere from the new side, that is left over.
 */
function turnedBy(known: Known, view: View, picture: Stand, hand: Hand): View {
  const { eye, frame, ground, top } = picture;
  const { axes } = top;
  // Where the pair of the frame in front is counted along these axes, it says the new side to the last digit. Right over a
  // pole there is no north to go by, so there the hand goes by the top of the picture.
  const isSaid = top.isOwn && !isPole(picture.from);
  const from = isSaid ? picture.from : sideFrom(eachInto(axes, eye));
  const turned = isSaid ? picture.turned : (rightOfTop(looking(axes, from), eye[1]) ?? 0);
  const rate = frame === 'ground' && ground ? Math.min(view.width / ground.ball.radius, AT_MOST) : AT_MOST;
  const side = sideAfter(from, turned, hand, rate);
  const next = goneRound(picture, turnedLeft(looking(axes, side), turned));
  return goingOn(known, view, seenFrom(known, released(view), next, side), next, side);
}

/** A view whose pair of the frame in front is that of a picture, in which the eye has gone to some side. */
function seenFrom(known: Known, view: View, { eye, frame, ground, top }: Stand, side: Pair): View {
  if (frame === 'ground' && ground) {
    return withGroundPair(view, pairNaming(view, wayTo(known, view.chosen) ?? [], ground.body, side));
  }
  const stars = top.isOwn ? side : sidesOf(known, view, eye)?.stars;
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
function isThingSeen({ frame, ground, subject }: Stand, { date, width }: View, window: Window): boolean {
  const place = placeOnGround(subject.way);
  if (frame !== 'ground' || !ground || !place) return false;
  const { way, at } = spotOn(ground, place, date);
  const [right, up] = inShares(at, width);
  const [aside, above] = halvesOf(window);
  return way[2] > 0 && Math.abs(right) <= aside && Math.abs(up) <= above;
}
