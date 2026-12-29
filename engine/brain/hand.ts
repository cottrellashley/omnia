import { sineAndCosine } from '../../contract/angles.ts';
import { dot } from '../../contract/directions.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import type { View, Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { straightUp, toHeading } from './lean.ts';
import { choose } from './moves.ts';
import { placeOnGround } from './over.ts';
import { depthAt, drawnAt, eyeOverPlace, toEyeFrom } from './perspective.ts';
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
import { type GroundSeen, type Stand, seenIn, standOf } from './stand.ts';
import { wayTo } from './tree.ts';
import {
  type Axes,
  asLongitude,
  eachInto,
  eachOutOf,
  into,
  isPole,
  lengthOf,
  lookingFrom,
  minus,
  outOf,
  plus,
  rightOfTop,
  sideFrom,
  times,
  turnedLeft,
  type Vector,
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

/** No ground lies further above its ball than this, or below it, in radii. */
const AS_HIGH = 0.1;

/** So close to its spot a place on the ground is held there, in widths. That is far less than a pixel. */
const HELD = 1e-9;
/** So often at most the eye goes on until a place is held. Once is enough where nothing is left over of a click. */
const ROUNDS = 6;
/** So many steps at most lead to the side from which it lies there. Where the north is up everywhere, none is needed. */
const STEPS = 12;
/** To see how the place goes in the picture, the eye goes aside by so small a share of what is left. */
const LITTLE = 1e-3;

/**
 * A view after some move, with the ground slid under the eye so that what lay at one spot of the picture before the move
 * lies at another after it. Where the two are the same, the place stays where it was. Where no ground is in front, or none
 * of it lies there, nothing slides.
 *
 * The view stays about what it is about, also where that goes out of the picture.
 */
export function carrying(
  known: Known,
  before: View,
  after: View,
  [from, to]: readonly [from: Hand, to: Hand],
): View {
  const picture = standOf(known, before);
  const place = picture && wayAt(picture, from);
  if (!picture?.ground || !place) return after;
  // The view names another place from here on. So it lies as high as a drag would have it.
  let next = asHigh(after, heightIn(picture, picture.ground.body));
  let best = { view: next, off: Number.POSITIVE_INFINITY };
  for (let round = 0; round < ROUNDS; round += 1) {
    const stand = standOf(known, next);
    const [is, aim] = [stand && drawnFor(stand, place), stand && wayAt(stand, to)];
    if (!stand || !is || !aim) break;
    const off = Math.hypot(to[0] - is[0], to[1] - is[1]);
    if (off >= best.off) break;
    best = { view: next, off };
    if (off < HELD) break;
    next = goneTo(known, next, stand, stand, sideWith(stand, next, place, aim));
  }
  return best.view;
}

/** The body whose ground a spot of the picture shows, where that ground can slide under the eye. */
export function groundHeld(known: Known, view: View, spot: Hand): Outside | undefined {
  const picture = standOf(known, view);
  const ground = picture && groundToSlide(view, picture);
  return ground && wayAt(picture, spot) && ground.body;
}

/**
 * The ground in front, where a view can say that a place on it lies elsewhere. It cannot while a click has left depth over,
 * because the picture then looks past that ground, nor so close to it that no pair of angles could follow.
 */
export function groundToSlide({ width, away }: View, picture: Stand): GroundSeen | undefined {
  const { ground } = picture;
  const middle = middleInFront(picture);
  if (!ground || !middle || away?.perspective !== undefined || away?.before !== undefined) return undefined;
  const { radius } = ground.ball;
  const isOnIt = Math.abs(lengthOf(middle) / radius - 1) < AS_HIGH;
  return isOnIt && width >= TOO_CLOSE * radius ? ground : undefined;
}

/**
 * Where a spot of a picture lies on the ground in front: the way there from the middle of the ball, along its own axes. It is
 * 1 long. All of that ground counts as high as it is in the middle of the picture. Nothing, where no ground is in front or the
 * line of sight goes by beside it.
 */
export function wayAt(picture: Stand, [right, up]: Hand): Vector | undefined {
  const { ground, width, perspective } = picture;
  const middle = middleInFront(picture);
  if (!ground || !middle) return undefined;
  const far = lengthOf(middle);
  const nearer = depthAt(picture, [right, up], middle, far);
  if (nearer === undefined) return undefined;
  const wide = width - perspective * nearer;
  return into(ground.axes, times(1 / far, minus([right * wide, up * wide, nearer], middle)));
}

/** Where a picture draws the place on the ground in front to which such a way leads. */
export function drawnFor(picture: Stand, way: Vector): Hand | undefined {
  const { ground } = picture;
  const middle = middleInFront(picture);
  return ground && middle && drawnAt(picture, plus(middle, times(lengthOf(middle), outOf(ground.axes, way))));
}

/** How far such a place is turned from the eye, in degrees. It is 0 right under it, and 90 at the edge of the disc and beyond. */
export function asideAt(picture: Stand, way: Vector): number {
  const { ground } = picture;
  const middle = middleInFront(picture);
  if (!ground || !middle) return 90;
  const up = outOf(ground.axes, way);
  const toEye = toEyeFrom(picture, plus(middle, times(lengthOf(middle), up)));
  return Math.acos(Math.min(1, Math.max(0, dot(up, toEye) / lengthOf(toEye)))) * DEGREES;
}

/** Where the middle of the ball lies whose ground is in front, as seen from the middle of the picture. */
function middleInFront({ frame, ground }: Stand): Vector | undefined {
  if (frame !== 'ground' || !ground) return undefined;
  const { near, ball } = ground;
  return minus(near.at, times(ball.radius + near.height, near.way));
}

/**
 * The side of a ball over which the eye has one place on it where it sees another one now. Close to a pole there may be
 * none, and then the place comes as near to there as it can.
 *
 * Where up is the north everywhere, it can be worked out at once. Else the way that is up goes with the side, so the eye
 * goes on from there in steps. Each follows how the place goes in the picture while the eye goes a little aside, and a
 * little up.
 */
function sideWith(stand: Stand, view: View, place: Vector, now: Vector): Pair {
  const { from, turned } = stand;
  const headingOver = headingsIn(stand, view);
  const heading = headingOver(from);
  /** The eye straight above a side, with the picture turned as it lies there. */
  const over = (side: Pair) => turnedLeft(lookingFrom(side), turned + headingOver(side) - heading);
  const aim = into(over(from), now);
  const offAt = (side: Pair) => minus(into(over(side), place), aim);
  const nearest = (sides: readonly Pair[]) => {
    const each = sides.map((side) => ({ side, off: offAt(side) }));
    return each.reduce((best, one) => (lengthOf(one.off) < lengthOf(best.off) ? one : best));
  };
  let best = nearest([from, ...sidesOfPlace(place, into(lookingFrom(from), now))]);
  for (let step = 0; step < STEPS; step += 1) {
    const { side, off } = best;
    const [right, up, toEye] = over(side);
    const beside = (aside: number, above: number) =>
      sideFrom([right, up, plus(toEye, plus(times(aside, right), times(above, up)))]);
    const little = LITTLE * lengthOf(off);
    if (little === 0) break;
    const [byAside, byAbove] = [beside(little, 0), beside(0, little)].map((other) =>
      times(1 / little, minus(offAt(other), off)),
    ) as [Vector, Vector];
    const both = byAside[0] * byAbove[1] - byAbove[0] * byAside[1];
    if (both === 0) break;
    const aside = (byAbove[0] * off[1] - off[0] * byAbove[1]) / both;
    const above = (off[0] * byAside[1] - byAside[0] * off[1]) / both;
    const next = nearest([side, beside(aside, above)]);
    if (next.side === side) break;
    best = next;
  }
  return best.side;
}

/**
 * The sides of a ball from which a place on it lies so far to the east, to the north and up from the middle, where the north
 * is up. There are two of them: the eye may stand before the pole or beyond it.
 */
function sidesOfPlace([x, y, z]: Vector, [east, north, up]: Vector): readonly Pair[] {
  const level = Math.hypot(x, y);
  const far = Math.sqrt(Math.max(0, (level - Math.abs(east)) * (level + Math.abs(east))));
  return [far, -far].map((far) => {
    const latitude = Math.min(90, Math.max(-90, (Math.atan2(z, far) - Math.atan2(north, up)) * DEGREES));
    const [sine, cosine] = sineAndCosine(latitude);
    const longitude = (Math.atan2(y, x) - Math.atan2(east, up * cosine - north * sine)) * DEGREES;
    return [asLongitude(longitude), latitude];
  });
}

/** Which way is up over each place of the ground in front, in degrees to the left. */
function headingsIn({ frame, ground }: Stand, view: View): (place: Pair) => number {
  if (frame !== 'ground' || !ground) return () => 0;
  return (place) => toHeading({ ...ground, ...view }, lookingFrom(place));
}

/**
 * The eye goes to another side of the thing whose up is at the top of the picture. All that is seen turns with the
 * picture as one, so the top keeps what is left of its turn. Among the stars it goes round what is in the middle of the
 * picture. Where the widths would have the top elsewhere from the new side, that is left over.
 *
 * Over a ground, up is the heading that holds over the new place.
 */
function turnedBy(known: Known, view: View, picture: Stand, hand: Hand): View {
  const { above, top } = picture;
  const { axes } = top;
  // Where the pair of the frame in front is counted along these axes, it says the new side to the last digit. Right over a
  // pole there is no north to go by, so there the hand goes by the top of the picture.
  const isSaid = top.isOwn && !isPole(picture.from);
  const from = isSaid ? picture.from : sideFrom(eachInto(axes, above));
  const turned = isSaid ? picture.turned : (rightOfTop(looking(axes, from), above[1]) ?? 0);
  const { way, rate } = overFront(picture, hand);
  return goneTo(known, view, picture, { from, turned }, sideAfter(from, turned, way, rate));
}

/**
 * The same eye once it has gone from one side of what is in front to another. The picture lies turned to the left there by
 * so many degrees.
 */
function goneTo(
  known: Known,
  view: View,
  picture: Stand,
  { from, turned }: Pick<Stand, 'from' | 'turned'>,
  side: Pair,
): View {
  const { ground, top } = picture;
  const { axes } = top;
  const headingOver = headingsIn(picture, view);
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
