import type { Outside } from '../../contract/outside.ts';
import { comeTo } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { TILT } from '../../contract/tilt.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { BallAt } from './balls.ts';
import { backUp, type Fixed, fixedAlong, fromParent, groundAxes } from './fixed.ts';
import { degreesRound } from './gone-round.ts';
import { leaning, leant, straightUp, tiltingIn, toHeading } from './lean.ts';
import {
  carriedBy,
  carry,
  type Over,
  onPlate,
  onTheWay,
  overAt,
  overAtRest,
  type PlaceOnGround,
  placeOnGround,
  seenFurther,
} from './over.ts';
import type { Extent } from './perspective.ts';
import { roundsIn } from './racing.ts';
import { atRest, dateOfTurn, type Rounds } from './rounds.ts';
import {
  ballUnder,
  bodyUnder,
  type Ground,
  groundUnder,
  isOnGround,
  type Subject,
  subjectAt,
  type Way,
  wayTo,
} from './tree.ts';
import type { Carried } from './turns.ts';
import {
  type Axes,
  asLongitude,
  eachInto,
  eachOutOf,
  into,
  isSameAxes,
  lengthSeen,
  lookingFrom,
  minus,
  NO_WAY,
  outOf,
  plus,
  rightOfTop,
  shorterWay,
  sideFrom,
  sideOf,
  times,
  turnedLeft,
  UPRIGHT,
  type Vector,
} from './vectors.ts';
import {
  asDeep,
  flatWith,
  goneFrom,
  highOver,
  inFull,
  joinIn,
  leftOver,
  perspectiveOver,
  radiusOfGround,
  risenAt,
  slidTo,
  softly,
  topTurned,
  widthOfUp,
} from './widths.ts';

/**
 * How a picture stands in the block: where its middle lies, and from where the eye looks at it.
 *
 * Every place in it is told as the eye sees it, in metres: to the right, up and toward the eye. All of them are counted
 * from near the middle of the picture. So what lies there keeps its place exactly, however far that is from all else.
 */
export interface Stand extends Extent {
  readonly subject: Subject;
  /** How everything on the way to the subject lies in space. */
  readonly fixed: readonly Fixed[];
  /** At which dates everything that goes round is told. */
  readonly rounds: Rounds;
  /** Which frame is in front. */
  readonly frame: 'stars' | 'ground';
  /** Right and up in the picture, and the way to the eye, along the axes of the root. */
  readonly eye: Axes;
  /**
   * How far the eye leans back from straight above the ground, in degrees. Among the stars it never does, and neither does
   * it in a picture that has all of its perspective.
   */
  readonly tilt: number;
  /** The same eye before it leans back: straight above the place in the middle of the picture. Up lies along the ground. */
  readonly above: Axes;
  /**
   * Where everything in space on the way is seen, from what the eye looks at. For a ball that is its middle, however
   * close the view is to its surface.
   */
  readonly places: readonly Vector[];
  /**
   * How high over that the middle of the picture lies: straight up from the ground, however the eye leans. Over a thing on
   * the ground that is as high as the thing.
   */
  readonly high: number;
  /**
   * How much nearer to the eye than that the width is told. A picture that a click left in perspective is told at another
   * place than its own middle. So is one from close over high land, which is told where its line of sight comes to that.
   */
  readonly nearer: number;
  /** The ground that the subject lies on or has. */
  readonly ground?: GroundSeen;
  /** The side that the middle is seen from, and how far the picture is turned to the left from the north of that side. */
  readonly from: Pair;
  readonly turned: number;
  readonly top: Top;
  /** How much of that a click left over, and how far everything in the picture is moved by it. */
  readonly left: Left;
}

/** Whose up is at the top of a picture, before anything is left over. */
interface Top {
  /** The axes of that thing. On the way in to something, they are those that its up is nearer to. */
  readonly axes: Axes;
  /** Whether they are the axes that the side is counted along, with no other up having any part in it. */
  readonly isOwn: boolean;
}

/** How a picture still differs from the one that its view is on its way to: how far it is turned to the left, and moved. */
interface Left {
  readonly turned: number;
  readonly moved: Vector;
}

/** A ground as the eye sees it. */
export interface GroundSeen extends Ground {
  readonly axes: Axes;
  /** A direction from its middle, and where that leads to at some height, as seen from the middle of the picture. */
  readonly near: { readonly way: Vector; readonly at: Vector; readonly height: number };
  /** How far everything on it has risen to its own height, from 0 up to 1. From afar all of it lies on the ball. */
  readonly risen: number;
  /** While this ground is in front: how high over the ball the middle of the picture comes to lie, in metres. */
  readonly height?: number;
  /** The place of the subject on this ground, where that is the one that the direction leads to. */
  readonly of?: PlaceOnGround;
  /** While this ground is in front: the place under the eye, as it lies when the plate that carries it has turned by 0. */
  readonly under?: Pair;
  /** The hour that this ground has at speed, once that has begun to come out over it. */
  readonly hour?: HourOver;
}

/** How a ground shows its hour of speed. */
export interface HourOver {
  /** How far that has come out, from 0 up to 1. */
  readonly out: number;
  /**
   * Over which longitude of the ground it counts: that of the place under the eye. While the eye goes along with a change of
   * the ground, it is that of the place where it will come to stand.
   */
  readonly over: number;
  /**
   * By how many degrees all that is seen in space is turned eastward over the ground as long as nothing of that hour has come
   * out. It is so for an eye that keeps still over a ground that comes or goes, and saw the stars before or will see them.
   */
  readonly before?: number;
}

/** What a picture is about at its date, and the way to what is chosen, whether that is there or not. */
interface Meant {
  readonly subject: Subject;
  readonly fixed: readonly Fixed[];
  readonly rounds: Rounds;
  readonly chosenWay: Way;
}

/** How a picture stands, or nothing while the pages that say where the chosen thing is have not come. */
export function standOf(known: Known, view: View): Stand | undefined {
  const { chosen, date } = view;
  const subject = subjectAt(known, chosen, date);
  const chosenWay = wayTo(known, chosen);
  if (!subject || !chosenWay || subject.way.length === 0) return undefined;
  const fixed = fixedAlong(subject.way);
  const ground = groundUnder(subject.way, date);
  const meant = { subject, fixed, rounds: roundsIn(known, view, subject.way, fixed, ground), chosenWay };
  const join = ground ? joinOver(ground, isHeld(meant)) : 0;
  return ground && view.width < join
    ? overGround(known, view, meant, ground)
    : amongStars(view, meant, ground);
}

/**
 * The width below which the ground is in front in a view, or 0 where it never is. It gives nothing while the page that
 * says what the view is about is not here.
 */
export function joinOf(known: Known, { chosen, date }: View): number | undefined {
  const subject = subjectAt(known, chosen, date);
  if (!subject) return undefined;
  const ground = groundUnder(subject.way, date);
  return ground ? joinOver(ground, isHeld({ subject, chosenWay: wayTo(known, chosen) ?? [] })) : 0;
}

/**
 * The width below which a ground is in front. A body that goes from one phase to another has two such widths. The smaller
 * one counts, so its ground is in front only where that is so before and after. Over something on the ground the larger one
 * counts. So the eye has all of that time to go to the thing, or to come back from it.
 *
 * Where the ground comes or goes in that change, one of the two is 0. Then the ground is in front from where the eye begins
 * to lean back over it. So the eye has all of that time to lean, too.
 */
function joinOver({ body, ball: { phase, from = phase } }: Ground, isHeld: boolean): number {
  const [before, after] = [joinIn(from), joinIn(phase)];
  if (isHeld) return Math.max(before, after);
  return Math.min(before, after) || tiltingIn(body).from;
}

/** Whether the date sets no pair of a view, because something on the ground is chosen or stands in. */
function isHeld({ subject, chosenWay }: Pick<Meant, 'subject' | 'chosenWay'>): boolean {
  return isOnGround(chosenWay) || isOnGround(subject.way);
}

/** What a click still leaves over at the width of a view. */
function restOfClick({ away, width }: View): Left {
  if (!away) return { turned: 0, moved: NO_WAY };
  const { turn, length } = leftOver(away, width);
  return { turned: turn * away.turned, moved: times(length * away.since, away.by) };
}

/** The extent of a picture, and where its middle, at which the width counts, lies over what the eye looks at. */
type ExtentOver = Extent & Pick<Stand, 'high' | 'nearer'>;

/**
 * The extent of a view over a ball of some radius, which is 0 where there is none, or over a thing at some height on it.
 * What a click left over may give it more perspective or less, and may tell the picture at another place on the line of
 * sight.
 */
function extentOver(radius: number, { away, width }: View, height = 0): ExtentOver {
  const own = perspectiveOver(radius, width);
  const extent = { high: highOver(radius, width, height), nearer: 0, width, perspective: own };
  if (!away) return extent;
  const { since, before = since, perspective: then = perspectiveOver(radius, since) } = away;
  const { turn } = leftOver(away, width);
  // The last digit of a mix may go beyond both of what it is made of.
  const perspective = Math.min(inFull(), turn * (away.perspective ?? own) + (1 - turn) * own);
  const doublings = turn * Math.log2(before / since) * asDeep(perspective, then);
  return measuredAt({ ...extent, perspective }, width * 2 ** doublings);
}

/**
 * The same picture, with its middle taken to where it is so wide. The eye stays where it is, and so does all that is seen.
 * In a flat picture every place on the line of sight is as wide.
 */
export function measuredAt<Seen extends ExtentOver>(seen: Seen, width: number): Seen {
  const { perspective, nearer } = seen;
  if (perspective === 0) return seen;
  return { ...seen, width, nearer: nearer + (seen.width - width) / perspective };
}

/**
 * With the stars in front, the eye looks from the side that the pair names along the axes of the chosen thing. While
 * what the picture is about is only a mark, up is that of what it lies in, and on the way in it turns to its own.
 */
function amongStars(view: View, meant: Meant, ground: Ground | undefined): Stand {
  const { subject, fixed, rounds, chosenWay } = meant;
  const { angles, width, date } = view;
  const { way } = subject;
  const left = restOfClick(view);
  const own = lookingAmongStars(angles.stars, chosenWay);
  const { turned, top } = topOnTheWay(own, chosenWay, way, fixed, width);
  const fromOwn = left.turned + turned;
  const eye = turnedLeft(own, fromOwn);
  const depth = way.findLastIndex((_, at) => !isOnGround(way, at));
  const last = plus(into(eye, restOfWay(way, fixed, depth, width, rounds)), left.moved);
  const extent = extentOver(ballUnder(way, date)?.radius ?? 0, view);
  const places = backUp(way, fixed, depth, last, eye, rounds);
  const middle = ground && seenIn({ places, ...extent, tilt: 0 }, ground.depth);
  return {
    subject,
    fixed,
    rounds,
    frame: 'stars',
    eye,
    tilt: 0,
    above: eye,
    places,
    ...extent,
    ...(middle && { ground: groundSeen(ground, fixed, middle, eye, rounds, width) }),
    from: angles.stars,
    turned: asLongitude(fromOwn),
    top,
    left,
  };
}

/**
 * The same picture with its middle taken along the line of sight, so many metres toward the eye. Where a picture has no
 * depth, all that is seen stays where it is.
 */
export function toldNearer(stand: Stand, by: number): Stand {
  const { ground, nearer } = stand;
  const near = ground && { ...ground.near, at: minus(ground.near.at, [0, 0, by]) };
  return { ...stand, nearer: nearer + by, ...(near && { ground: { ...ground, near } }) };
}

/** Where something in space on the way is seen, from the middle of the picture. */
export function seenIn(
  stand: Pick<Stand, 'places' | 'high' | 'nearer' | 'tilt'>,
  depth: number,
): Vector | undefined {
  const place = stand.places[depth];
  return place && minus(place, overWhatIsSeen(stand));
}

/** The way from what the eye looks at to the middle of the picture, as the eye sees it. */
function overWhatIsSeen({ high, nearer, tilt }: Pick<Stand, 'high' | 'nearer' | 'tilt'>): Vector {
  return plus(times(high, straightUp(tilt)), [0, 0, nearer]);
}

/** A ground as the eye sees it in a picture of some width, with all places on it counted from the middle of its body. */
export function groundSeen(
  ground: Ground,
  fixed: readonly Fixed[],
  middle: Vector,
  eye: Axes,
  rounds: Rounds,
  width: number,
): GroundSeen {
  const upright = groundAxes(ground.body, fixed[ground.depth] as Fixed, rounds);
  const near = { way: NO_WAY, at: middle, height: 0 };
  const out = hourOut(ground, width);
  return {
    ...ground,
    axes: eachInto(eye, upright),
    near,
    risen: risenAt(width),
    ...(out > 0 && { hour: { out, over: sideFrom(eachInto(upright, eye))[0] } }),
  };
}

/**
 * How far the hour of speed has come out over a ground, from 0 up to 1. It comes in from the width at which the ground comes
 * in front, and is there in full at half of that. While the body goes from one phase to the next, it goes over from what it
 * is in the one to what it is in the other. So the light never jumps where a ground comes or goes.
 */
function hourOut({ ball: { phase, from = phase, share } }: Ground, width: number): number {
  const [before, after] = [from, phase].map((phase) => {
    const join = joinIn(phase);
    return join > 0 ? softly(goneFrom(join, join / 2, width)) : 0;
  }) as [number, number];
  return before + softly(share) * (after - before);
}

/** The eye on one side of the chosen thing, with the up of that thing at the top. */
export function lookingAmongStars(side: Pair, chosenWay: Way): Axes {
  const { axes } = fixedAlong(chosenWay).at(-1) as Fixed;
  return eachOutOf(axes, lookingFrom(side));
}

/**
 * The eye that looks from some direction at something in space, with the top that a view of so many metres has there.
 *
 * With the ground in front an eye looks straight down with its north at the top. No turn of the top is left by then, so the
 * two are the same.
 */
export function lookingAt(way: Way, fixed: readonly Fixed[], toEye: Vector, width: number): Axes {
  const { axes } = fixed.at(-1) as Fixed;
  const own = eachOutOf(axes, lookingFrom(sideOf(axes, toEye)));
  return turnedLeft(own, topOnTheWay(own, way, way, fixed, width).turned);
}

/**
 * The top of a picture among the stars, by the width alone. The up of what lies round a thing turns to its own by the
 * angle between the two as the picture shows them. So it does for everything on the way from the root of the tree to
 * what the picture is about.
 *
 * It says as well how far the picture is turned by that, to the left from where the up of the chosen thing is at the top.
 */
function topOnTheWay(
  own: Axes,
  chosenWay: Way,
  way: Way,
  fixed: readonly Fixed[],
  width: number,
): { readonly top: Top; readonly turned: number } {
  const [last, chosen] = [fixed.at(-1), fixedAlong(chosenWay).at(-1)] as [Fixed, Fixed];
  // What stands in for the chosen thing may have an up of its own.
  let isOwn = isSameAxes(last.axes, chosen.axes);
  let inner = isOwn ? 0 : (rightOfTop(own, last.axes[2]) ?? 0);
  let [axes, turned, done] = [last.axes, inner, 0];
  for (let at = fixed.length - 1; at > 0; at -= 1) {
    const [lies, round] = [fixed[at], fixed[at - 1]];
    if (!lies || !round) break;
    // What lies further out is never behind, so nothing is left of any turn when the ground comes in front.
    done = Math.max(done, widthOfUp(largestUnder(way, at), lies.distance));
    // What has no lean of its own has the axes of what it lies in.
    if (isSameAxes(lies.axes, round.axes)) continue;
    const toGo = 1 - topTurned(done, width);
    if (toGo === 0) break;
    isOwn = false;
    if (toGo > 0.5) axes = round.axes;
    const outer = rightOfTop(own, round.axes[2]) ?? inner;
    turned += toGo * shorterWay(outer - inner, lengthSeen(own, round.axes[2]));
    inner = outer;
  }
  return { top: { axes, isOwn }, turned };
}

/** The largest radius of the ground that something in space has, or in whose middle it lies. */
function largestUnder(way: Way, depth: number): number {
  for (let at = depth; at >= 0; at -= 1) {
    const thing = way[at];
    const radius = thing ? radiusOfGround(thing) : 0;
    if (radius > 0 || thing?.place) return radius;
  }
  return 0;
}

/**
 * The way from the middle of the picture to something in space on a way, where nothing is left over. Far out, the middle
 * is that of what lies round it, and on the way in it slides to the thing. So it does for everything on the way from the
 * root of the tree. What lies further out is never behind.
 */
function restOfWay(way: Way, fixed: readonly Fixed[], depth: number, width: number, rounds: Rounds): Vector {
  let [rest, distance] = [NO_WAY, 0];
  for (let at = depth; at > 0; at -= 1) {
    const [thing, lies] = [way[at], fixed[at]];
    if (!thing || !lies) break;
    distance = Math.max(distance, lies.distance);
    const toGo = 1 - slidTo(distance, width);
    if (toGo > 0) rest = plus(rest, times(toGo, fromParent(thing, lies, rounds)));
  }
  return rest;
}

/**
 * With the ground in front, the eye looks down on the place under the middle of the picture: straight down from afar, and
 * leaning back close in. What a click left over of a turn turns the ground under it. So the eye always leans away from
 * the way that is up in the picture, and nothing on the ground ever stands askew.
 *
 * A view of its own never has both a lean and perspective: it is flat before the eye begins to lean. Only a click from
 * something in space that is close by leaves perspective over there, for a while. The lean then counts for as much as the
 * picture is flat. So an eye that looked straight down goes on doing so, and what is in the middle of the picture stays.
 */
function overGround(known: Known, view: View, meant: Meant, ground: Ground): Stand {
  const { width, date } = view;
  const { subject, fixed, rounds } = meant;
  const { body, depth, ball } = ground;
  const { radius } = ball;
  const left = restOfClick(view);
  const axes = groundAxes(body, fixed[depth] as Fixed, rounds);
  const { over, carried, own, goesTo = over, before } = placeUnder(known, view, meant, ground);
  const looks = onPlate(over.side, carried);
  const heading = toHeading({ ...ground, width, date }, turnedLeft(looks, over.top));
  const fromAbove = turnedLeft(looks, over.top + heading + left.turned);
  const risen = risenAt(width);
  // The middle of the picture comes to the height of the thing, or of the place that the view names. So what is there stays
  // there, however the eye leans.
  const { height: comesTo = 0 } = own ?? view.angles;
  const height = risen * comesTo;
  const extent = extentOver(radius, view, height);
  const tilt = TILT * leaning(ground, width) * flatWith(extent.perspective);
  const seen = leant(fromAbove, tilt);
  const eye = eachOutOf(axes, seen);
  const up = straightUp(tilt);
  const side = carry(over.side, carried);
  const middle = plus(into(eye, restOfWay(subject.way, fixed, depth, width, rounds)), left.moved);
  const under = minus(plus(middle, times(radius + height, up)), overWhatIsSeen({ ...extent, tilt }));
  // The place of the thing is told from the one under the eye, along right and up there as the plate has turned them.
  const further = into(seen, outOf(looks, seenFurther(over)));
  return {
    subject,
    fixed,
    rounds,
    frame: 'ground',
    eye,
    tilt,
    above: tilt === 0 ? eye : eachOutOf(axes, fromAbove),
    places: backUp(subject.way, fixed, depth, middle, eye, rounds),
    ...extent,
    ground: {
      ...ground,
      axes: eachInto(seen, UPRIGHT),
      near: { way: plus(up, further), at: plus(under, times(radius + height, further)), height },
      risen,
      height: comesTo,
      ...(own && { of: own }),
      under: over.side,
      hour: {
        out: hourOut(ground, width),
        over: carry(goesTo.side, carried)[0],
        ...(before !== undefined && { before }),
      },
    },
    from: side,
    turned: carried ? (rightOfTop(lookingFrom(side), fromAbove[1]) ?? 0) : asLongitude(heading + left.turned),
    top: { axes, isOwn: true },
    left,
  };
}

/** The place under the eye, as it lies when the plate that carries it has turned by 0, and what that plate has done to it. */
interface PlaceUnder {
  readonly over: Over;
  readonly carried?: Carried;
  /** The place on this ground of what the picture is about, where the eye goes to that. */
  readonly own?: PlaceOnGround;
  /** While the eye goes along with a change of the ground: where it will stand once that is over. */
  readonly goesTo?: Over;
  /** While the ground comes or goes under an eye that keeps still over it: how all in space was turned before, or will be. */
  readonly before?: number;
}

/**
 * The place under the eye. It is the one that the ground pair names. Where the pin follows something on the ground, it is
 * the place of that thing, and after a click the eye goes there from the other one.
 *
 * While the ground comes or goes under such a thing, the eye is on its way between that place and the one that the pair of
 * the stars has under it. The plate under the place carries all of these ways.
 */
function placeUnder(known: Known, view: View, meant: Meant, ground: Ground): PlaceUnder {
  const { chosen, pin, angles, away, date, width } = view;
  const { subject, fixed, chosenWay } = meant;
  const { body, depth } = ground;
  const isItself = subject.way.at(-1)?.id === chosen;
  const own = pin.follows === 'body' || !isItself ? placeOnGround(subject.way) : undefined;
  const counted = plateOfPair(view, chosenWay, body);
  const plate = own ? own.plate : counted;
  const carried = carriedBy(plate, body, date);
  const fromStars = lookingAmongStars(angles.stars, chosenWay);
  /**
   * The eye over the place that the pair of the view names. Where it has none, that is the pair that the stars give it at
   * the date, however fast that runs.
   */
  const named = (): Over => {
    const onItsPlate = carriedBy(counted, body, date);
    const byStars = () =>
      sideFrom(eachInto(groundAxes(body, fixed[depth] as Fixed, atRest(date)), fromStars));
    const pair = angles.ground ?? carry(byStars(), onItsPlate, 'back');
    return counted === plate ? overAtRest(pair, carried) : overAt(carry(pair, onItsPlate), carried);
  };
  const there = own ? overAtRest(own.ground, carried) : named();
  let [over, before]: [Over, number?] = [there];
  const coming = comingOf(ground.ball, width);
  if (coming) {
    const { edge, share } = coming;
    // The ground as this view shows it at that instant, whether the date is at rest or races.
    const then = roundsIn(known, { ...view, date: edge }, subject.way, fixed, ground);
    if (isHeld(meant)) {
      const side = sideFrom(eachInto(groundAxes(body, fixed[depth] as Fixed, then), fromStars));
      over = onTheWay(overAt(side, carriedBy(plate, body, edge)), over, 1 - softly(share));
    } else before = aheadOf(body, then);
  }
  const left = own ? leftOver(away, width).length : 0;
  const afterClick = (over: Over) => (left > 0 ? onTheWay(named(), over, left) : over);
  return {
    over: afterClick(over),
    ...(carried && { carried }),
    ...(own && { own }),
    ...(coming && { goesTo: afterClick(there) }),
    ...(before !== undefined && { before }),
  };
}

/**
 * The plate that the ground pair of a view is counted on: the one that the pin rides, or that the chosen thing lies on.
 * Over the ground of another body, the pair is a longitude and a latitude.
 */
export function plateOfPair({ pin }: View, chosenWay: Way, body: Outside): string | undefined {
  if (bodyUnder(chosenWay)?.id !== body.id) return undefined;
  return pin.follows === 'place' ? pin.rides : placeOnGround(chosenWay)?.plate;
}

/** By how many degrees a ground is told to have turned further than it has at the date. */
function aheadOf({ id, frame: { turn } }: Outside, rounds: Rounds): number {
  return turn ? degreesRound(turn, dateOfTurn(rounds, id, turn)) - degreesRound(turn, rounds.date) : 0;
}

/**
 * How far a ground has come in front, from 0 up to 1, where it is so on one side only of the change that its body goes
 * through. At the edge it comes or goes, and there the eye stands where the pair of the stars puts it.
 */
function comingOf(
  { phase, from, share }: BallAt,
  width: number,
): { readonly share: number; readonly edge: ExactDate } | undefined {
  const [start, end] = [phase.date?.date, comeTo(phase)];
  if (!from || !start || !end) return undefined;
  const isComing = width < joinIn(phase);
  if (width < joinIn(from) === isComing) return undefined;
  return isComing ? { share, edge: start } : { share: 1 - share, edge: end };
}
