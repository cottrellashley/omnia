import type { Outside } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import type { Away, View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { type Fixed, fixedAlong, groundAxes } from './fixed.ts';
import { leant, straightUp } from './lean.ts';
import { carriedBy, carry } from './over.ts';
import { lookingAmongStars, measuredAt, plateOfPair, type Stand, standOf } from './stand.ts';
import { type Way, wayTo } from './tree.ts';
import {
  type Axes,
  asLongitude,
  eachInto,
  into,
  lengthOf,
  lookingFrom,
  minus,
  NO_WAY,
  outOf,
  plus,
  rightOfTop,
  shorterWay,
  sideFrom,
  times,
  turnedLeft,
  type Vector,
} from './vectors.ts';
import { flatWith, leftOver } from './widths.ts';

/* What a view has to hold so that it shows a picture as that stands: the pairs of angles, and what is left over. */

/** The sides that an eye looks from, as a view writes them down. */
export interface Sides {
  readonly stars: Pair;
  /** Where the ground is in front in a view: the pair that names the place under the eye. */
  readonly ground?: Pair;
  /** How high that place lies, where it lies over the ball or under it. */
  readonly height?: number;
}

/** A shift by less than this counts for nothing, in widths of the picture. It is a millionth of a pixel. */
export const HAIR = 1e-9;

/** Two pictures are as wide and as deep where the one differs by less than this share. That is what is rounded off. */
const AS_WIDE = 1e-12;

/**
 * Whether a picture that is turned by so many degrees shows anything shifted. Places are counted from the middle that the
 * view is on its way to. So a turn shifts them by as much more as that is further away.
 */
function isTurn(degrees: number, by: Vector): boolean {
  return ((Math.abs(degrees) * Math.PI) / 180) * Math.max(1, lengthOf(by)) > HAIR;
}

/**
 * From so many widths of a picture away, no digits are left to say where its middle lies. So something that far off is not
 * reached from the picture as it stands. The view opens at the thing instead.
 */
const FURTHEST = 1e9;

/**
 * The sides that a picture is seen from, as another view counts them. Over the ground that this view has in front, the eye
 * may lean by an angle of its own: by as much of it as the picture is flat. So its pair names the place from which that eye
 * sees the picture as it stands. The place lies as high as the middle of the picture does.
 */
export function sidesFor(known: Known, view: View, picture: Stand): Sides | undefined {
  const stand = standOf(known, view);
  const sides = stand && sidesOf(known, view, aboveFor(stand.tilt * flatWith(picture.perspective), picture));
  const height = stand?.ground ? heightIn(picture, stand.ground.body) : 0;
  return sides?.ground && height !== 0 ? { ...sides, height } : sides;
}

/**
 * How high over the ball of a body the middle of a picture lies, in metres. A picture tells it where the ground of that body
 * is in front, and has begun to rise. From further out all of it lies on the ball, and so does a place that is named there.
 */
export function heightIn({ ground }: Stand, body: Outside): number {
  return ground && ground.body.id === body.id && ground.risen > 0 ? (ground.height ?? 0) : 0;
}

/** The eye of a picture before it leaned back, if it had leaned so far. */
function aboveFor(tilt: number, picture: Stand): Axes {
  return tilt === picture.tilt ? picture.above : leant(picture.eye, -tilt);
}

/**
 * The sides that an eye looks from which does not lean, as a view counts them. It is not known while the way to its chosen
 * thing is not.
 */
export function sidesOf(known: Known, view: View, eye: Axes): Sides | undefined {
  const stand = standOf(known, view);
  const chosenWay = wayTo(known, view.chosen) ?? [];
  const own = fixedAlong(chosenWay).at(-1);
  if (!stand || !own) return undefined;
  const stars = sideFrom(eachInto(own.axes, eye));
  const { frame, ground, fixed, rounds } = stand;
  if (frame !== 'ground' || !ground) return { stars };
  const axes = groundAxes(ground.body, fixed[ground.depth] as Fixed, rounds);
  return { stars, ground: pairNaming(view, chosenWay, ground.body, sideFrom(eachInto(axes, eye))) };
}

/** The ground pair by which a view names a place. The place is given as it lies at the date of the view. */
export function pairNaming(view: View, chosenWay: Way, body: Outside, place: Pair): Pair {
  return carry(place, carriedBy(plateOfPair(view, chosenWay, body), body, view.date), 'back');
}

/**
 * A view on the other side of a join, with its pairs set from the eye as it stands there. Where a ground was in front,
 * the pair of the stars keeps from which side the chosen thing was seen. Where one comes in front, its pair is set.
 *
 * A pair that says the same already stays as it is, to the last digit. So a way there and back gives the same view.
 */
export function withSides(known: Known, view: View, picture: Stand, next: View): View {
  const sides = sidesOf(known, next, eyeAtJoin(known, view, picture));
  if (!sides) return next;
  const { stars, ground } = sides;
  const isKept = picture.frame === 'stars' || isSamePair(next.angles.stars, stars);
  const seen = isKept ? next : { ...next, angles: { ...next.angles, stars } };
  const named = next.angles.ground;
  return !ground || (named && isSamePair(named, ground)) ? seen : withGroundPair(seen, ground);
}

/**
 * The eye from which a pair is set at a join: the eye as it stands, without what is left over, because that goes on to
 * count.
 *
 * Right over a pole a pair says which way is up as well. What stands in for the chosen thing may have another up. So the
 * pair of the stars keeps that of the chosen thing, for as long as the eye looks from the same side.
 */
function eyeAtJoin(known: Known, view: View, { above, left, fixed }: Stand): Axes {
  const way = wayTo(known, view.chosen) ?? [];
  const [own, other] = [fixedAlong(way).at(-1), fixed.at(-1)];
  const hasOwnUp = own !== undefined && other !== undefined && isSameWay(own.axes[2], other.axes[2]);
  const kept = lookingAmongStars(view.angles.stars, way);
  return !hasOwnUp && isSameWay(kept[2], above[2]) ? kept : turnedLeft(above, -left.turned);
}

/** A view with the pair that is given for its ground. */
export function withGroundPair(view: View, ground: Pair): View {
  return { ...view, angles: { ...view.angles, ground } };
}

/** A view of which the place on the ground lies so high over the ball. */
export function asHigh(view: View, height: number): View {
  const { height: _, ...angles } = view.angles;
  return { ...view, angles: { ...angles, ...(angles.ground && height !== 0 && { height }) } };
}

/** A view whose pin has let go of the place that it took up. It follows the chosen thing again. */
export function released({ pin: { rides: _, ...pin }, ...view }: View): View {
  return { ...view, pin: { ...pin, follows: 'body' } };
}

/**
 * A view that shows a picture as it stands, whatever it is on its way to. Its pairs of angles are set already. All of what
 * is left over counts at the width of the view, or on from what an earlier click left over.
 */
export function withLeft(known: Known, { away: _, ...view }: View, picture: Stand, on?: Away): View {
  const away = leftIn(known, view, picture, on);
  return away ? { ...view, away } : view;
}

/**
 * How a picture differs from the one that a view is on its way to, where it does. The view has its sides already.
 *
 * All of that counts at the width of the view. A drag can have it count on from an earlier click. Then only a share of it
 * counts here, so it is divided by that share.
 */
function leftIn(known: Known, view: View, picture: Stand, on?: Away): Away | undefined {
  const { away: _, ...bare } = view;
  const { width } = view;
  const last = standOf(known, bare);
  if (!last) return undefined;
  // The picture that the view gives while nothing is left but how deep it was and the way over the ground.
  const deep = on ?? { since: width, ...depthLeft(known, picture, last) };
  const onItsWay: Away = { ...deep, by: NO_WAY, turned: 0 };
  const aim = standOf(known, { ...bare, away: onItsWay });
  if (!aim) return undefined;
  const by = times(1 / width, betweenMiddles(measuredAt(picture, aim.width), aim));
  // The view may have become much wider than the picture is. What the picture shows is told in its own widths.
  const wider = width / picture.width;
  // A click measures the width anew. In perspective that is at a place which lies nearer to the eye or further off.
  const isElsewhere = !on && picture.perspective > 0;
  const deeper = isElsewhere ? Math.abs(wider - 1) / picture.perspective : 0;
  if (lengthOf(by) * wider + deeper > FURTHEST) return undefined;
  const degrees = rightOfTop(aim.above, aboveFor(aim.tilt, picture)[1]) ?? 0;
  const { turn, length } = leftOver(onItsWay, width);
  const away: Away = {
    ...deep,
    by: times(width / (length * onItsWay.since), withoutHairs(by, HAIR / wider)),
    turned: isTurn(degrees, times(wider, by)) ? degrees / turn : 0,
  };
  return isLeft(away) || hasWayToGo(aim, last, picture.width) ? away : undefined;
}

/**
 * How deep a picture is, and at how wide a place it is told, where a view does not give that of its own. On its way a
 * picture can be told a little beyond the ends of the ruler. A view names no width that is not on it.
 */
function depthLeft({ release }: Known, picture: Stand, last: Stand): Pick<Away, 'perspective' | 'before'> {
  const { smallest, largest } = release.ruler;
  const { perspective } = picture;
  const before = Math.min(largest, Math.max(smallest, picture.width));
  return {
    ...(Math.abs(perspective - last.perspective) > AS_WIDE && { perspective }),
    ...(Math.abs(before / last.width - 1) > AS_WIDE && { before }),
  };
}

/**
 * A view after a drag, which shows a picture as it stands. What a click left over goes on to count from the width of that
 * click, for as long as more than a sixteenth of it counts. So a hand that trembles while somebody zooms in holds nothing
 * back. Where a view cannot write that down, what is left over counts anew.
 */
export function goingOn(known: Known, { away, width }: View, next: View, picture: Stand, side: Pair): View {
  const { turn, length } = leftOver(away, width);
  const from = turn > DRAG_ANEW ? settingOff(known, next, side, length) : undefined;
  const after = from && away && withLeft(known, from, picture, away);
  return after && Math.abs(after.away?.turned ?? 0) <= 180 ? after : withLeft(known, next, picture);
}

/** Once no more than this share of what a click left over still counts, a drag has it count anew. */
const DRAG_ANEW = 1 / limits.pictures.leftOver.dragAnewAtPartOf;

/**
 * The view whose eye still has some share of its way over the ground to a thing to go, and stands over a side of that
 * ground. Its ground pair names the place from which that way set off. The way leads no further than half round, and over
 * no pole.
 */
function settingOff(known: Known, view: View, side: Pair, left: number): View | undefined {
  const { away: _, ...bare } = view;
  const { of, body, under: to } = standOf(known, bare)?.ground ?? {};
  if (!of || !body || !to) return view;
  const carried = carriedBy(of.plate, body, view.date);
  const here = carry(side, carried, 'back');
  const [across, high] = [shorterWay(here[0] - to[0]) / left, (here[1] - to[1]) / left];
  if (Math.abs(across) >= 180 || Math.abs(to[1] + high) > 90) return undefined;
  const from: Pair = [asLongitude(to[0] + across), to[1] + high];
  const chosenWay = wayTo(known, view.chosen) ?? [];
  // A place right at a pole loses its longitude when a plate carries it there and back. So only another plate does.
  const isOnSame = plateOfPair(view, chosenWay, body) === of.plate;
  return withGroundPair(view, isOnSame ? from : pairNaming(view, chosenWay, body, carry(from, carried)));
}

function withoutHairs([right, up, nearer]: Vector, hair: number): Vector {
  const counts = (share: number) => (Math.abs(share) > hair ? share : 0);
  return [counts(right), counts(up), counts(nearer)];
}

/** Whether the eye goes any way over the ground from one picture to another, to come to a thing. Over a pole it may be a turn. */
function hasWayToGo(picture: Stand, last: Stand, width: number): boolean {
  if (!picture.ground?.of) return false;
  const far = lengthOf(minus(toThing(picture), toThing(last))) * picture.ground.ball.radius;
  return far > HAIR * width || !isSameEye(picture.eye, last.eye);
}

/** The way from the place under the eye to that of the thing on the ground, in radii of that ground. */
function toThing({ ground, eye, tilt }: Stand): Vector {
  return ground ? outOf(eye, minus(ground.near.way, straightUp(tilt))) : NO_WAY;
}

/** The way from the middle of one picture to that of another, as the eye of the first sees it. */
function betweenMiddles(picture: Stand, aim: Stand): Vector {
  // It is counted from the narrowest thing that both have on the way, so it keeps its digits.
  const same = aim.subject.way.findLastIndex(({ id }, at) => {
    return (
      aim.places[at] !== undefined && picture.places[at] !== undefined && picture.subject.way[at]?.id === id
    );
  });
  const [seen, seenByAim] = [picture, aim].map(({ places }) => places[same]) as [Vector, Vector];
  const between = minus(seen, into(picture.eye, outOf(aim.eye, seenByAim)));
  // Both middles lie straight up from the ground. Where they do so over one place, only how high they lie counts.
  const [up, other] = [aim.above[2], picture.above[2]];
  const higher =
    (picture.tilt === 0 && aim.tilt === 0) || isSameWay(up, other)
      ? times(aim.high - picture.high, straightUp(picture.tilt))
      : into(picture.eye, minus(times(aim.high, up), times(picture.high, other)));
  return plus(plus(between, higher), [0, 0, aim.nearer - picture.nearer]);
}

/** Whether two directions are the same, up to what is rounded off on the way from one to the other. */
export function isSameWay(way: Vector, other: Vector): boolean {
  return lengthOf(minus(way, other)) < 1e-12;
}

/** Whether an eye sees the same as another in the same place, up to what counts for nothing. */
export function isSameEye(eye: Axes, other: Axes): boolean {
  return eye.every((axis, at) => lengthOf(minus(axis, other[at] ?? NO_WAY)) < HAIR);
}

/** Whether two pairs of angles name the same side, with the same way up. */
export function isSamePair(pair: Pair, other: Pair): boolean {
  const [[, up, toEye], [, otherUp, otherToEye]] = [lookingFrom(pair), lookingFrom(other)];
  return isSameWay(toEye, otherToEye) && isSameWay(up, otherUp);
}

/** Whether what is left over moves a picture at all, turns it, or gives it another depth. */
export function isLeft({ by, turned, perspective, before }: Away): boolean {
  const isAsDeep = perspective === undefined && before === undefined;
  return !isAsDeep || by.some((share) => Math.abs(share) > HAIR) || isTurn(turned, by);
}

/**
 * A picture after its eye has gone to another side, and leans there as it did. The eye goes round what it looks at. With the
 * ground in front it goes round the middle of the globe, so that turns where it is in the picture.
 */
export function goneRound(picture: Stand, above: Axes): Stand {
  const { frame, ground, places, tilt } = picture;
  const eye = leant(above, tilt);
  const still = (frame === 'ground' && ground && places[ground.depth]) || NO_WAY;
  const seen = (place: Vector) => plus(still, into(eye, outOf(picture.eye, minus(place, still))));
  return { ...picture, eye, above, places: places.map(seen) };
}
