import { cross, dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Quaternion } from '../../contract/plates.ts';
import { type ExactDate, inNanoseconds, spanBetween } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { BallAt } from './balls.ts';
import { backUp, type Fixed, fixedAlong, fromParent } from './fixed.ts';
import { degreesRound, onceRoundAt } from './gone-round.ts';
import { aboutElse, keptAfter, zoomTo } from './moves.ts';
import { widthAt } from './perspective.ts';
import { atRest } from './rounds.ts';
import { sidesFor, withLeft } from './showing.ts';
import { lookingAt, type Stand, standOf } from './stand.ts';
import { ballUnder, isOnGround, subjectAt, type Way } from './tree.ts';
import { partlyTurned } from './turns.ts';
import {
  type Axes,
  eachTurned,
  into,
  lengthOf,
  minus,
  NO_WAY,
  plus,
  times,
  turned,
  type Vector,
} from './vectors.ts';
import { inCommon } from './ways.ts';
import { widestOn } from './whole.ts';
import { comingIn, highOver, inFull, leftSince, softly, whenComingIn, whenOn } from './widths.ts';
import { withOwnSample } from './within.ts';

/*
 * A flight that leads straight from one thing in space to another, by decision note D-0091.
 *
 * The eye first turns to where it is going. Then it flies there, and has that in the middle of the picture all the way. The
 * further it is from both things, the faster it goes. So it leaves the one gently, and comes to the other gently. Where the
 * one that it leaves stands in the way, it goes round that. And it comes round the other one to the side from which that is
 * well seen.
 *
 * From close over a ground the eye rises first, as in any zoom. It turns once it is clear of the ground, and goes on rising
 * meanwhile. So it stands still at no time.
 *
 * Each picture follows from how much of the time is over, and from where both things are on its date. None follows from the
 * picture before it. So the way is the same however many pictures it has, and time runs on in it.
 *
 * How such a flight is planned is in `straight-to.ts`.
 */

/** A flight that leads straight, as plain data. */
export interface StraightFlight {
  /** The view at which it ends, on the date that this will have then. */
  readonly end: View;
  readonly seconds: number;
  /** How wide the view is where it sets off. */
  readonly from: number;
  readonly straight: Straight;
}

/** The way that it goes. */
export interface Straight {
  readonly from: SetsOff;
  /** How the eye rises before that, where the flight begins close over a ground. */
  readonly rises?: Rises;
  /** The turn of the eye to the thing that it flies to, as it is at the start. */
  readonly turn: Quaternion;
  /** The share of the time by which the eye has turned to that, and the one from which on it goes forward. */
  readonly turned: number;
  readonly sets: number;
  /** How many times the distance to the one thing or to the other doubles or halves on the way forward. */
  readonly doublings: number;
  /** Where the way leads by the first thing. From far off it does not, and the view is about the other one at once. */
  readonly leaves?: Leaves;
  readonly comes: Comes;
}

/** How the eye stands as it begins to turn. The date only says how far the ground has turned by then. */
interface SetsOff {
  /** What the view is about then. */
  readonly thing: Id;
  readonly date: ExactDate;
  readonly eye: Axes;
  /** The direction from the middle of that thing to the eye, and how far away it is. */
  readonly side: Vector;
  readonly far: number;
  /** Whether the eye goes round with the ground of that thing. */
  readonly isWithGround: boolean;
}

/** How the eye rises straight up from a ground. It gets slower as it is clear of that, and comes to rest further up. */
export interface Rises {
  /** By which share of the time and of the way forward it is clear of the ground, and how wide the view is there. */
  readonly clear: number;
  readonly share: number;
  readonly width: number;
  /** By which share of the time it would come to rest by itself, and which share of the way forward that would be. */
  readonly rests: number;
  readonly part: number;
}

/** How the eye goes away from the first thing. */
interface Leaves {
  /** By which share of the way forward it has come round to the line between the two things, and a side half-way there. */
  readonly round: number;
  readonly via: Vector;
  /** At which share of the way forward the view goes over to be about the other thing. That is half-way between the two. */
  readonly over: number;
}

/** How the eye comes to the thing that it flies to. */
export interface Comes {
  /**
   * From which side it comes, where another pace has set in on the way. Else it comes along the line between the two things,
   * or from where it set off.
   */
  readonly from?: Vector;
  /** From which share of the way forward on it comes round to the side on which it ends, and a side half-way there. */
  readonly round: number;
  readonly via: Vector;
  /** The side on which it ends, as a direction from the middle of the thing on a date. */
  readonly side: Vector;
  readonly date: ExactDate;
  /** From which share of the time on it comes to go round with the ground of the thing, where it ends over that. */
  readonly withGround?: number;
  /**
   * To a place on that ground: at which share of the way forward the eye is right over it, and how wide the view is there.
   * From there on it goes straight down.
   */
  readonly over?: { readonly share: number; readonly width: number };
}

/** Something in space that a flight leaves or comes to: what a view is about, or the body on whose ground that lies. */
export interface InSpace {
  /** The way to it, and how all on that lies. */
  readonly way: Way;
  readonly fixed: readonly Fixed[];
  readonly ball?: BallAt;
  readonly radius: number;
  /** The way to what the view is about. */
  readonly whole: Way;
}

/** Nothing, while a page is not here that says where it is. Neither is there anything while the thing itself is not there. */
export function inSpaceAt(known: Known, chosen: Id, date: ExactDate): InSpace | undefined {
  const { state, way: whole = [] } = subjectAt(known, chosen, date) ?? {};
  if (state !== 'there' || whole.length === 0) return undefined;
  const way = whole.slice(0, whole.findLastIndex((_, at) => !isOnGround(whole, at)) + 1);
  const ball = ballUnder(whole, date);
  return { way, fixed: fixedAlong(way), ...(ball && { ball }), radius: ball?.radius ?? 0, whole };
}

/** The way from the middle of one thing to that of another at a date, along the axes of the root. */
export function wayBetween(here: InSpace, there: InSpace, date: ExactDate): Vector {
  const rounds = atRest(date);
  const shared = inCommon(here.way, there.way);
  const [from, to] = [here, there].map(({ way, fixed }) => {
    return way.reduceRight((at: Vector, thing, depth) => {
      return depth < shared ? at : plus(at, fromParent(thing, fixed[depth] as Fixed, rounds));
    }, NO_WAY);
  }) as [Vector, Vector];
  return minus(to, from);
}

/** The axis that the ground of something turns about. */
export function axisOf({ fixed }: InSpace): Vector {
  return (fixed.at(-1) as Fixed).axes[2];
}

/** How far the middle of a picture lies before an eye that is so far from the middle of a ball and looks at that. */
export function beforeEye(far: number, radius: number): number {
  const perspective = inFull();
  return widthAt({ width: perspective * far, perspective }, NO_WAY, radius) / perspective;
}

/** The other way round: how far that eye is from the middle of the ball. */
export function farFrom(radius: number, before: number): number {
  return before + highOver(radius, inFull() * before);
}

/**
 * On the way from one thing to another, the distance to the nearer of the two grows and shrinks by equal shares close to
 * that, and evenly half-way between them. `asNear` tells how long it would be if it did so by equal shares all the way, and
 * `onTheWay` leads back from there. Half-way, both things are as far off.
 */
export function asNear(far: number, both: number): number {
  return far / (1 - far / both);
}

function onTheWay(near: number, both: number): number {
  return near / (1 + near / both);
}

/**
 * Which share of its way forward a flight has gone at a share of its time. The first thing is soon out of the picture, and
 * the other one grows in it at the very end. So the end gets more of the time.
 */
export function forwardAt({ sets, rises }: Forward, time: number): number {
  const goes = comingIn(gone(sets, 1, time));
  if (!rises || goes === 1) return goes;
  return rises.part * comingIn(gone(0, rises.rests, time)) + (1 - rises.part) * goes;
}

/** What says how a flight goes forward: from when on it does, and how it rises before that. */
type Forward = Pick<Straight, 'sets' | 'rises'>;

/** The share of its time at which a flight has gone some share of its way forward. */
export function timeAt(way: Forward, forward: number): number {
  const { sets, rises } = way;
  if (!rises) return sets + (1 - sets) * whenComingIn(forward);
  return whenOn((time) => forwardAt(way, time), forward);
}

/** The share of the time by which the eye has let go of the ground that it leaves. After that it may go along with another. */
export function letsGoAt(way: Forward & Pick<Straight, 'leaves'>): number {
  return way.leaves ? timeAt(way, way.leaves.over) : 0.5;
}

/** How much of the way from one share to another is gone. */
function gone(from: number, to: number, now: number): number {
  if (now >= to) return 1;
  return now <= from ? 0 : (now - from) / (to - from);
}

/** By how many degrees the ground of something has turned from one date to another, with every whole turn counted. */
function turnedSince({ way }: InSpace, from: ExactDate, to: ExactDate): number {
  const turn = way.at(-1)?.frame.turn;
  if (!turn) return 0;
  const about = (360 * inNanoseconds(spanBetween(from, to))) / onceRoundAt(turn, from);
  const rest = degreesRound(turn, to) - degreesRound(turn, from);
  return rest + 360 * Math.round((about - rest) / 360);
}

/** A direction on the way round from one to another, by way of a third that lies between the two. */
function roundBy(from: Vector, via: Vector, to: Vector, share: number): Vector {
  return slid(slid(from, via, share), slid(via, to, share), share);
}

/** A direction so far on the shortest way from one direction to another. */
function slid(from: Vector, to: Vector, share: number): Vector {
  const [sine, cosine] = [lengthOf(cross(from, to)), dot(from, to)];
  if (sine < AS_SAME) return cosine > 0 ? unit(plus(times(1 - share, from), times(share, to))) : from;
  const angle = Math.atan2(sine, cosine);
  const [left, done] = [1 - share, share].map((part) => Math.sin(part * angle) / sine) as [number, number];
  return plus(times(left, from), times(done, to));
}

/** Between two directions that differ by less than this, a straight line is as good as the way round. */
const AS_SAME = 1e-9;

export function unit(way: Vector): Vector {
  return times(1 / lengthOf(way), way);
}

/** The eye at some moment of a flight, told from the thing that the view is about. */
export interface Pose {
  readonly thing: Id;
  readonly at: InSpace;
  /** The way from the middle of that to the eye, along the axes of the root. */
  readonly toEye: Vector;
  /** How wide the picture is there. */
  readonly width: number;
  readonly eye: Axes;
}

/**
 * How a flight stands at a share of its time, on the date of a view: as it leaves the first thing, or as it comes to the
 * other one. Half-way between the two, both say the same.
 */
export function poseAt(
  known: Known,
  { end, straight }: StraightFlight,
  { date }: Pick<View, 'date'>,
  time: number,
  leg: 'leaves' | 'comes',
): Pose | undefined {
  const { from, rises: { clear } = { clear: 0 }, turn, turned: hasTurned, leaves } = straight;
  const [here, there] = [from.thing, end.chosen].map((id) => inSpaceAt(known, id, date));
  if (!here || !there) return undefined;
  const way = wayBetween(here, there, date);
  // The ground that it leaves takes the eye along as it sets off, and lets go of it gently.
  const lets = from.isWithGround ? 1 - softly(gone(clear, letsGoAt(straight), time)) : 0;
  const swing = lets > 0 ? lets * turnedSince(here, from.date, date) : 0;
  const [side, setsOff] = [turned(from.side, axisOf(here), swing), eachTurned(from.eye, axisOf(here), swing)];
  const isLeaving = leg === 'leaves' && leaves !== undefined;
  const seen = isLeaving
    ? leaving(straight, leaves, { side, way, radius: here.radius, time })
    : coming(straight, end.width, { side, way, thing: there, time, date });
  const toEye = times(farFrom(isLeaving ? here.radius : there.radius, seen.before), seen.direction);
  const toOther = isLeaving ? minus(toEye, way) : toEye;
  const eye = partlyTurned(setsOff, eyeOn(there, toOther), turn, softly(gone(clear, hasTurned, time)));
  const about = isLeaving ? { thing: from.thing, at: here } : { thing: end.chosen, at: there };
  return { ...about, toEye, width: inFull() * seen.before, eye };
}

/** The eye that looks right at something from some way off. */
export function eyeOn({ way, fixed, radius }: InSpace, toEye: Vector): Axes {
  const far = lengthOf(toEye);
  return lookingAt(way, fixed, times(1 / far, toEye), inFull() * beforeEye(far, radius));
}

/** From which side a thing is seen at some moment, and how far the middle of the picture lies before the eye. */
interface Seen {
  readonly direction: Vector;
  readonly before: number;
}

/** A moment of a flight. */
interface Moment {
  readonly time: number;
  /** The side from which the eye set off, as the ground of the first thing has turned it since. */
  readonly side: Vector;
  /** The way from the first thing to the other one. */
  readonly way: Vector;
}

/** As it leaves the first thing: it comes round to the line between the two, and goes along that. */
function leaving(
  straight: Straight,
  { round, via, over }: Leaves,
  { time, side, way, radius }: Moment & { readonly radius: number },
): Seen {
  const forward = forwardAt(straight, time);
  const { share: clear } = straight.rises ?? { share: 0 };
  const both = 2 * beforeEye(lengthOf(way) / 2, radius);
  const first = asNear(beforeEye(straight.from.far, radius), both);
  return {
    direction: roundBy(side, via, unit(way), softly(gone(clear, round, forward))),
    before: onTheWay(first * (both / first) ** gone(clear, over, forward), both),
  };
}

/** As it comes to the other one: along that line, or right from where it set off, and round to the side on which it ends. */
function coming(
  straight: Straight,
  width: number,
  { time, side, way, thing, date }: Moment & { readonly thing: InSpace; readonly date: ExactDate },
): Seen {
  const { from, leaves, comes } = straight;
  const { radius } = thing;
  const over = comes.over ?? { share: 1, width };
  const forward = forwardAt(straight, time);
  const done = gone(leaves?.over ?? 0, over.share, forward);
  const last = over.width / inFull();
  const setsOff = minus(times(from.far, side), way);
  const both = 2 * beforeEye(lengthOf(way) / 2, radius);
  const first = leaves ? both : beforeEye(lengthOf(setsOff), radius);
  const before = leaves
    ? onTheWay(first * (asNear(last, both) / first) ** done, both)
    : first * (last / first) ** done;
  const comesFrom = comes.from ?? unit(leaves ? times(-1, way) : setsOff);
  const seen = roundBy(comesFrom, comes.via, comes.side, softly(gone(comes.round, over.share, forward)));
  // The ground of the thing takes the eye along in the end, and that sets in gently.
  const { withGround = 1 } = comes;
  const joins = softly(gone(withGround, timeAt(straight, over.share), time));
  const swing = withGround < 1 && joins > 0 ? joins * turnedSince(thing, comes.date, date) : 0;
  return { direction: turned(seen, axisOf(thing), swing), before: done === 1 ? last : before };
}

/** The view that shows how a flight stands. Whatever it would show otherwise is left over. */
function showing(known: Known, view: View, { thing, at, toEye, width, eye }: Pose): View | undefined {
  const next: View = { ...anew(known, view, thing, width), angles: { stars: view.angles.stars } };
  const stand = standOf(known, next);
  if (!stand) return undefined;
  const { ground: _, ...above } = stand;
  const perspective = inFull();
  const middle = plus(into(eye, times(-1, toEye)), [0, 0, width / perspective]);
  const picture: Stand = {
    ...above,
    eye,
    above: eye,
    tilt: 0,
    high: 0,
    nearer: 0,
    width,
    perspective,
    places: backUp(at.way, at.fixed, at.way.length - 1, middle, eye, stand.rounds),
  };
  const angles = sidesFor(known, next, picture);
  return angles && withLeft(known, withOwnSample(view, { ...next, angles }), picture);
}

/** A view of so many metres about something, with nothing left over. What a click has kept stays while any of it counts. */
function anew(known: Known, view: View, thing: Id, width: number): View {
  const { away: _, kept, ...rest } = view;
  const { smallest } = known.release.ruler;
  const wide = Math.min(widestOn(known, thing, view.date), Math.max(smallest, width));
  const isKept = kept && leftSince(kept.since, wide) > 0;
  return { ...rest, ...(isKept && { kept }), chosen: thing, pin: { follows: 'body' }, width: wide };
}

/**
 * A view that is on a straight flight, after another share of its time has gone. The date has moved already, if it does.
 * Nothing, while a page is not here that says where a thing lies.
 */
export function straightOn(
  known: Known,
  flight: StraightFlight,
  view: View,
  before: number,
  now: number,
): View | undefined {
  const { end, from, straight } = flight;
  const { rises, leaves, comes } = straight;
  const overAt = leaves ? timeAt(straight, leaves.over) : 0;
  if (now <= before) return view;
  if (rises && now < rises.clear) {
    return zoomTo(known, view, from * (rises.width / from) ** (forwardAt(straight, now) / rises.share));
  }
  if (now <= overAt) return posed(view, now, 'leaves');
  const next = before <= overAt ? goneOver() : view;
  if (!next) return undefined;
  const { share, width } = comes.over ?? { share: 1, width: end.width };
  const forward = forwardAt(straight, now);
  if (forward < share) return posed(next, now, 'comes');
  return plainly(next, width * (end.width / width) ** gone(share, 1, forward));

  function posed(view: View, time: number, leg: 'leaves' | 'comes'): View | undefined {
    const pose = poseAt(known, flight, view, time, leg);
    return pose && showing(known, view, pose);
  }

  /** The view as it goes over to be about the other thing. What the first one shows of itself stays for a while. */
  function goneOver(): View | undefined {
    const last = leaves ? posed(view, overAt, 'leaves') : view;
    const picture = last && standOf(known, last);
    const pose = poseAt(known, flight, view, overAt, 'comes');
    if (!picture || !pose) return undefined;
    const kept = keptAfter(known, last, picture, pose.at.whole);
    return aboutElse(known, last, picture, pose.thing, anew(known, view, pose.thing, pose.width).width, kept);
  }

  /** The view as it stands at the end, or right over the place that lies there. */
  function plainly(view: View, width: number): View {
    return withOwnSample(view, { ...anew(known, view, end.chosen, width), angles: end.angles });
  }
}
