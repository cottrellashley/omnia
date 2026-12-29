import { directionOf } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Away, View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { sideOfArrival, widthOfArrival } from './arrival.ts';
import type { Run } from './clock.ts';
import { type Fixed, fixedAlong } from './fixed.ts';
import { carrying, groundHeld, type Hand } from './hand.ts';
import { goOver, inside, withoutPick, zoomTo } from './moves.ts';
import { type PlaceOnBody, placeOnGround, sideAt } from './over.ts';
import { asHigh, pairNaming, released, withGroundPair, withLeft } from './showing.ts';
import { joinOf, type Stand, standOf } from './stand.ts';
import { type Straight, straightOn } from './straight.ts';
import { straightAtPace, straightTo } from './straight-to.ts';
import { dateAfter, goTo } from './time.ts';
import { ballUnder, groundUnder, isOnGround, subjectAt, type Way, wayTo } from './tree.ts';
import {
  type Axes,
  asLongitude,
  eachInto,
  eachOutOf,
  isPole,
  lengthOf,
  lookingFrom,
  minus,
  shorterWay,
  sideFrom,
  times,
  type Vector,
} from './vectors.ts';
import { inCommon } from './ways.ts';
import { wideOn, widestOn } from './whole.ts';
import { GROUND_JOIN, sizeOf, softly, whenSoftly, widthOfMark } from './widths.ts';

/*
 * A flight to a thing or to a width, by decision note D-0091. It is a zoom and a turn that the engine does for a person.
 * So every picture on the way is an ordinary view, and time runs on in it as in any other.
 *
 * In space the eye turns to the thing and flies straight to it. That is in `straight.ts`. Where no straight way leads there,
 * the flight goes out and in again, and that is in here.
 *
 * The eye goes out until the thing that it leaves and the one that it flies to are only marks in the picture of what lies
 * round both. There the view goes over from the one to the other, which nobody can see. Then it goes in. So it does not
 * matter how far apart the two lie, nor how fast they go round while time runs. Between two places on one ground it goes
 * out only until both are in the picture, and stays over that ground.
 *
 * A place at which nothing stands, such as the middle of a town, is come to in the same two ways.
 */

/**
 * Where a flight leads: to a thing, to a width, to what a picture shows so far to the right of its middle and so far up, or
 * to a place on the ground of a body.
 */
export type Goal =
  | { readonly to: Id }
  | { readonly width: number }
  | { readonly spot: { readonly at: Hand; readonly width: number } }
  | { readonly place: PlaceOnBody & { readonly width: number } };

/** A flight, as plain data. How far it has come is not in it. */
export interface Flight {
  /** The view at which it ends, on the date that this will have then, as long as nobody sets another pace. */
  readonly end: View;
  /** How long it takes. */
  readonly seconds: number;
  /** How wide the view is where it sets off. */
  readonly from: number;
  /** Where it leads straight through space. None of what follows counts then. */
  readonly straight?: Straight;
  /** For a flight to a thing that goes out and in again. One to a width leads right there. */
  readonly out?: Out;
  /** At which share of its way one to a width goes over to another thing. */
  readonly over?: number;
  /**
   * For a flight to what lies at a spot over a ground: where that is as the eye sets off. It leads straight in, and the spot
   * goes to the middle meanwhile.
   */
  readonly spot?: Hand;
  /** For a flight to a place on the ground of the body at its end: which one. */
  readonly place?: Pair;
  /** How the eye comes round to the side from which it sees the thing at the end. Over one ground it does not. */
  readonly turn?: Turn;
}

/** How a flight goes out and in. */
interface Out {
  /** How wide the view is at the most. */
  readonly top: number;
  /** At which share of the way it goes over to the other thing. */
  readonly over: number;
}

interface Turn {
  /** The axes of what lies round both things. The side is counted along them. */
  readonly axes: Axes;
  /** The side from which the eye sets off. */
  readonly from: Pair;
  /**
   * Where on the way out the eye begins to come round, and where on the way in it is done. Closer than that a ground is in
   * front, and the eye goes straight up from it and straight down.
   */
  readonly since: At;
  readonly until: At;
}

/** A place on a way, as a share of it, and how wide the view is there. */
interface At {
  readonly share: number;
  readonly width: number;
}

const { flight: takes } = limits.pictures;

/** A flight goes a little further out than it has to, so that nothing is left at its end of where it went over. */
const BEYOND = 1.25;

/** Two places on one ground are both well in the picture where that is so many times as wide as they lie apart. */
const BOTH_SEEN = 2;

/**
 * The flight from a view to a thing or to a width, while the date runs as it does already, or as it does from here on.
 * Nothing, while a page is not here yet that says where one of the two things lies.
 */
export function flightTo(known: Known, view: View, goal: Goal, run = atOnce(view)): Flight | undefined {
  if ('to' in goal) {
    const straight = straightTo(known, view, goal.to, dateIn(known, view, run));
    if (straight) return straight;
  }
  return flightAround(known, view, goal, run);
}

/** Time that begins to run in a view just now. */
function atOnce({ date }: View): Run {
  return { from: date, pictures: 0, aSecond: 1000 };
}

/** The date once so many more seconds are over in a view, as another view at its pace has it. */
function dateIn(known: Known, { date, pace }: View, run: Run): (view: View, seconds: number) => ExactDate {
  return (view, seconds) => {
    const pictures = run.pictures + Math.round(seconds * run.aSecond);
    return dateAfter(known, { ...view, date, pace }, { ...run, pictures });
  };
}

/** The flight that goes out and in again, or right to a width. */
function flightAround(known: Known, view: View, goal: Goal, run: Run): Flight | undefined {
  const { width: from, date, chosen } = view;
  const [{ smallest }, largest] = [known.release.ruler, widestOn(known, chosen, date)];
  const onRuler = (width: number) => Math.min(largest, Math.max(smallest, width));
  if ('width' in goal) {
    return flightAlong(known, view, { from, ...endAt(known, view, onRuler(goal.width)) }, run);
  }
  if ('spot' in goal) {
    if (!standOf(known, view)) return undefined;
    const { at, width } = goal.spot;
    const end = { ...view, width: onRuler(width) };
    const ground = groundHeld(known, view, at);
    if (!ground) return flightAlong(known, view, { from, end }, run);
    // What was chosen may lie far from there. So the view is about the ground itself from then on.
    return flightAlong(known, view, { from, end: { ...end, chosen: ground.id }, spot: at }, run);
  }

  const place = 'place' in goal ? goal.place : undefined;
  const to = 'place' in goal ? goal.place.on : goal.to;
  const [here, there] = [chosen, to].map((id) => subjectAt(known, id, date)?.way);
  const picture = standOf(known, view);
  if (!here?.length || !there?.length || !picture) return undefined;
  const width = onRuler(place?.width ?? (widthOfArrival(there, date) || from));
  const joins = [chosen, to].map((chosen) => joinOf(known, { ...view, chosen }) ?? 0) as [number, number];
  const far = place ? apartFromPlace(picture, place) : apartOnGround(picture, there, date);
  // A place that is not to be seen from as close as its ground is in front is come to through space.
  const isFar = place && Math.max(from, width, BEYOND * BOTH_SEEN * (far ?? 0)) >= joins[1];
  const apart = isFar ? undefined : far;
  // Right over a ball with no ground the eye rises as it does over a ground, before it comes round.
  if (place) joins[0] = Math.max(joins[0], GROUND_JOIN * (ballUnder(here, date)?.radius ?? 0));
  const shared = inCommon(here, there);
  const marks = [here, there].map((way) => widthOfMarks(way, shared));
  // The eye comes round between the two joins, so there has to be some way between them.
  const over = apart === undefined ? Math.max(...marks, BOTH_SEEN * Math.max(...joins)) : BOTH_SEEN * apart;
  const top = onRuler(Math.max(from, width, BEYOND * over));
  const reaches: Reaches = [from, width].map((width) => Math.acosh(Math.max(1, top / width))) as [
    number,
    number,
  ];
  const at = (width: number, way: 'out' | 'in'): At => ({ share: shareAt(reaches, top / width, way), width });
  const axes = (fixedAlong(there)[shared - 1] as Fixed).axes;
  const way: Omit<Flight, 'seconds'> = {
    from,
    end: { ...view, chosen: to, width },
    // Over the ground of a body the view is about that body from the start on.
    out: { top, over: place && apart !== undefined ? 0 : at(Math.min(over, top / BEYOND), 'out').share },
    ...(place && { place: place.at }),
    ...(apart === undefined && {
      turn: {
        axes,
        from: sideFrom(eachInto(axes, picture.above)),
        since: at(Math.max(from, joins[0]), 'out'),
        until: at(Math.max(width, joins[1]), 'in'),
      },
    }),
  };
  return flightAlong(known, view, way, run);
}

/**
 * Where a flight to a width ends. On the way in it comes to whatever a hand comes to that zooms so far: to the ball in the
 * middle of a system, and from the whole to where the story goes on.
 */
function endAt(known: Known, view: View, width: number): Pick<Flight, 'end' | 'over'> {
  const { width: from } = view;
  const inner = width < from ? inside(known, view) : undefined;
  if (!inner || width >= inner.width) return { end: { ...view, width } };
  const over = Math.max(0, Math.log(inner.width / from) / Math.log(width / from));
  return { end: { ...view, chosen: inner.thing, width }, over };
}

/** A flight on some way, with its time and with the view at which it ends. */
function flightAlong(known: Known, view: View, way: Omit<Flight, 'seconds'>, run: Run): Flight | undefined {
  const { end, from, out: { top } = { top: Math.max(from, end.width) } } = way;
  const doublings = Math.log2(top / from) + Math.log2(top / end.width);
  const seconds = Math.min(
    takes.atMostSeconds,
    takes.seconds + (takes.moreSeconds * doublings) / takes.doublings,
  );
  return flownAhead(known, { ...way, seconds }, view, 0, run);
}

/** A flight that is under way, and which share of its time is over. */
export interface OnFlight {
  readonly flight: Flight;
  readonly gone: number;
}

/**
 * A flight at the pace of the view, once a share of its time is over. It ends at another date than at the pace before, so
 * the lit side of the thing may be another one then. Where it cannot lead straight on at that pace, another one begins that
 * goes out and in again.
 */
export function flightAtPace(
  known: Known,
  flight: Flight,
  view: View,
  gone: number,
  run = atOnce(view),
): OnFlight | undefined {
  const { straight, end } = flight;
  const onward = straight
    ? straightAtPace(known, { ...flight, straight }, view, gone, dateIn(known, view, run))
    : flownAhead(known, flight, view, gone, run);
  if (onward) return { flight: onward, gone };
  const other = straight && flightAround(known, view, { to: end.chosen }, run);
  return other && { flight: other, gone: 0 };
}

/**
 * The same flight, with the view at its end. To know that, it is flown ahead, from one of its stops to the next. Once a
 * ground is in front the eye goes round with it, so it counts at which date that comes.
 */
function flownAhead(known: Known, flight: Flight, view: View, gone: number, run: Run): Flight | undefined {
  const { end, seconds } = flight;
  const { pace } = view;
  const dateAt = (share: number) => dateIn(known, view, run)(end, (share - gone) * seconds);
  const date = dateAt(1);
  // An end that shows most of the whole goes on showing as much of it, however large that is by then.
  const { width } = wideOn(known, end, date);
  const ahead: Flight = { ...flight, end: { ...end, width, date, pace } };
  let [last, from]: [View | undefined, number] = [view, gone];
  for (const to of [...stopsOf(flight).map(whenSoftly), 1]) {
    if (to <= from || !last) continue;
    const there: View | undefined = goTo(known, last, dateAt(to))?.view;
    last = there && flownOn(known, ahead, there, from, to);
    from = to;
  }
  return last && { ...flight, end: withoutPick(last) };
}

/** The shares of its way at which a flight goes over to the other thing, and where the eye begins and ends to come round. */
function stopsOf(flight: Flight): readonly number[] {
  const { turn } = flight;
  const stops = [overAt(flight), turn?.since.share, turn?.until.share];
  return stops.filter((share) => share !== undefined).sort((one, other) => one - other);
}

/** At which share of its way a flight goes over to another thing. One to a spot on a ground does so as it sets off. */
function overAt({ out, spot, over }: Flight): number | undefined {
  return out?.over ?? over ?? (spot && 0);
}

/** The width from which on all that lies on a way below some depth is only a mark in the picture of what is round it. */
function widthOfMarks(way: Way, from: number): number {
  const fixed = fixedAlong(way);
  const ofThings = way.map((thing, at) => {
    return at < from || isOnGround(way, at) ? 0 : widthOfMark(sizeOf(thing), fixed[at]?.distance ?? 0);
  });
  return Math.max(0, ...ofThings);
}

/**
 * How far a thing lies from the place under the eye, where the ground that both lie on is in front. It is 0 for the body
 * whose ground that is. Nothing, where the one or the other lies elsewhere.
 */
function apartOnGround({ frame, ground, from }: Stand, way: Way, date: ExactDate): number | undefined {
  if (frame !== 'ground' || groundUnder(way, date)?.body.id !== ground?.body.id || !ground) return undefined;
  const place = placeOnGround(way);
  if (!place) return 0;
  const [here, there] = [from, sideAt(place, ground.body, date)].map(directionOf) as [Vector, Vector];
  return lengthOf(minus(there, here)) * ground.ball.radius;
}

/** How far a place on a ground lies from the one under the eye, where the ground of that very body is in front. */
function apartFromPlace({ frame, ground, from }: Stand, { on, at }: PlaceOnBody): number | undefined {
  if (frame !== 'ground' || ground?.body.id !== on) return undefined;
  return lengthOf(minus(directionOf(at), directionOf(from))) * ground.ball.radius;
}

/**
 * A view that is on a flight, after another share of its time has gone. The date has moved already, if it does. Nothing,
 * while a page is not here that says where a thing lies. The flight then waits where it is.
 *
 * It stops for no time where it goes over to the other thing, and where the eye begins to come round and has done it. So
 * it leads the same way however many pictures it has.
 */
export function flownOn(
  known: Known,
  flight: Flight,
  view: View,
  before: number,
  now: number,
): View | undefined {
  const { end, out, spot, straight, place, turn } = flight;
  if (straight) return straightOn(known, { ...flight, straight }, view, before, now);
  const [was, is] = [before, now].map((share) => softly(Math.min(1, share))) as [number, number];
  const over = overAt(flight) ?? Number.POSITIVE_INFINITY;
  const overIf = (view: View | undefined, share: number) => {
    if (!view || share < over) return view;
    const next = goOver(known, view, end.chosen);
    return next && place && !turn ? overOwnGround(known, next) : next;
  };
  let [next, from] = [overIf(view, was), was];
  for (const to of [...stopsOf(flight).filter((share) => share > was && share < is), is]) {
    next = overIf(next && onward(known, flight, next, from, to), to);
    from = to;
  }
  return next && is === 1 && (out || spot) ? wearing(known, next, 1) : next;
}

/** The view on a stretch of a flight, from one share of the way to another. */
function onward(known: Known, flight: Flight, view: View, from: number, to: number): View | undefined {
  const { out, turn, spot, place } = flight;
  // An end that goes along with the whole does so meanwhile, whenever the flight comes to it.
  const grown = wideOn(known, flight.end, view.date).width / flight.end.width;
  const width = widthOn(flight, to) * grown ** to;
  if (!out && !spot) return zoomTo(known, view, width);
  const isTurning = turn !== undefined && from >= turn.since.share && from < turn.until.share;
  const isFirst = isTurning && from === turn.since.share && to > from;
  const set = isFirst ? offPole(known, flight, turn, view) : view;
  // What is left over goes first, because a zoom over a join counts it anew.
  const next = set && zoomTo(known, wearing(known, set, shareOfRest(from, to)), width);
  if (next && spot) return carrying(known, view, next, [nearer(spot, from), nearer(spot, to)]);
  if (next && place && !turn) return goneOver(next, place, shareOfWay(flight, from, to));
  if (!next || !isTurning) return next;
  const stars = sidesTo(known, flight, turn, next)?.(shareOfRest(roundAt(turn, from), roundAt(turn, to)));
  if (!stars) return undefined;
  const round = withStars(next, stars);
  const { share, width: join } = turn.until;
  // The eye has come round, so it goes over the join at once.
  return to === share && share < 1 ? zoomTo(known, round, join * (1 - 2 ** -53)) : round;
}

/** Where a spot is once a share of its way to the middle of the picture is gone. */
function nearer([right, up]: Hand, share: number): Hand {
  return [(1 - share) * right, (1 - share) * up];
}

/** A view about a body, once it names the place on its ground that the eye stands over. */
function overOwnGround(known: Known, view: View): View {
  const stand = standOf(known, view);
  const isSo = view.angles.ground && view.pin.rides === undefined;
  return isSo || stand?.frame !== 'ground' ? view : withGroundPair(released(view), stand.from);
}

/**
 * A view about a body after the eye has gone some share of the way over its ground to a place. It goes along longitude and
 * latitude, the shorter way round. So north stays at the top, which by the shortest way over a pole it would not.
 */
function goneOver(view: View, place: Pair, share: number): View {
  const { ground, height = 0 } = view.angles;
  if (!ground || share >= 1) return withGroundPair(asHigh(view, 0), place);
  const [longitude, latitude] = ground;
  const across = asLongitude(longitude + share * shorterWay(place[0] - longitude));
  const next = withGroundPair(view, [across, latitude + share * (place[1] - latitude)]);
  return asHigh(next, (1 - share) * height);
}

/**
 * How much of what was still to go over the ground is done, when a flight goes on from one share of its way to another.
 *
 * The eye goes over the ground as fast as the picture is wide. So it goes furthest where the view is widest, and close to
 * either end it hardly moves aside. The place comes into the picture on the way out, and never leaves it again.
 */
function shareOfWay(flight: Flight, from: number, to: number): number {
  const [goesOut, goesIn] = reachesOf(flight);
  const all = goesOut + goesIn;
  const left = (share: number) => {
    if (all < A_LITTLE) return 1 - share;
    return Math.sinh((1 - share) * all) / Math.cosh(share * all - goesOut);
  };
  const before = left(from);
  return before > 0 ? 1 - left(to) / before : 1;
}

function withStars(view: View, stars: Pair): View {
  return { ...view, angles: { ...view.angles, stars } };
}

/** How much of what was still to go is done, when a way goes on from one share of it to another. */
function shareOfRest(before: number, now: number): number {
  return before >= 1 ? 1 : (now - before) / (1 - before);
}

/** How many times the ways out and in go on by the same shape, from where the view is widest. */
type Reaches = readonly [out: number, inward: number];

/** At which share of the way the view is so many times narrower than where it is widest: on the way out, or in. */
function shareAt([out, inward]: Reaches, narrower: number, way: 'out' | 'in'): number {
  const far = Math.acosh(Math.max(1, narrower));
  if (out + inward === 0) return way === 'out' ? 0 : 1;
  return Math.max(0, way === 'out' ? out - far : out + far) / (out + inward);
}

/**
 * How wide the view is at some share of the way. It grows and shrinks by equal shares, and goes over from the one to the
 * other without a jerk. A flight to a width goes straight from the one to the other.
 */
function widthOn(flight: Flight, share: number): number {
  const {
    from,
    end: { width },
    out,
    turn,
  } = flight;
  const known = [turn?.since, turn?.until].find((at) => at?.share === share);
  if (share === 1 || known) return share === 1 ? width : (known?.width ?? width);
  if (!out) return from * (width / from) ** share;
  const [goesOut, goesIn] = reachesOf(flight);
  return out.top / Math.cosh((goesOut + goesIn) * share - goesOut);
}

/** How many times the ways out and in of a flight go on by the same shape. */
function reachesOf({ from, end: { width }, out }: Flight): Reaches {
  const { top } = out ?? { top: from };
  return [from, width].map((width) => Math.acosh(Math.max(1, top / width))) as [number, number];
}

/** How far the eye has come round at some share of the way. */
function roundAt({ since, until }: Turn, share: number): number {
  if (share >= until.share) return 1;
  return softly(Math.max(0, (share - since.share) / (until.share - since.share)));
}

/**
 * The pairs of the stars on the way round, from where the eye is to where a flight ends, by the share of that way. It goes
 * along longitude and latitude, the shorter way round.
 */
function sidesTo(
  known: Known,
  { end, place }: Flight,
  turn: Turn,
  view: View,
): ((share: number) => Pair) | undefined {
  const { chosen, angles } = view;
  const { axes } = turn;
  const own = fixedAlong(wayTo(known, chosen) ?? []).at(-1)?.axes;
  const to = sideOfArrival(known, end, view, turn, place);
  if (!own || !to) return undefined;
  // It counts from the pair, because the top of the picture goes by the width as well.
  const [longitude, latitude] = sideFrom(eachInto(axes, eachOutOf(own, lookingFrom(angles.stars))));
  const seenFrom = (share: number): Pair => {
    const across = asLongitude(longitude + share * shorterWay(to[0] - longitude));
    return sideFrom(
      eachInto(own, eachOutOf(axes, lookingFrom([across, latitude + share * (to[1] - latitude)]))),
    );
  };
  return (share) => {
    const side = seenFrom(share);
    // Right over a pole of its own, a pair says which way is up. That is the way on which the eye comes there or leaves.
    const beside = share < A_LITTLE ? share + A_LITTLE : share - A_LITTLE;
    return isPole(side) ? [seenFrom(beside)[0], side[1]] : side;
  };
}

/** So small a share of its way round takes the eye off a pole, and moves nothing that can be seen. */
const A_LITTLE = 1e-6;

/**
 * The same picture before the eye comes round. Right over a pole of the thing that it looks at, up is told by the way on
 * which it leaves that. What the picture was turned against it is left over.
 */
function offPole(known: Known, flight: Flight, turn: Turn, view: View): View | undefined {
  if (!isPole(view.angles.stars)) return view;
  const [picture, sides] = [standOf(known, view), sidesTo(known, flight, turn, view)];
  return picture && sides && withLeft(known, withStars(view, sides(0)), picture);
}

/** A view in which another share of what was left over is gone, so that nothing of it is left at the end of a flight. */
function wearing(known: Known, { away, ...view }: View, share: number): View {
  if (!away || share >= 1) return view;
  const left = 1 - share;
  const { since, before, by, turned } = away;
  const less: Away = {
    ...away,
    by: times(left, by),
    turned: turned * left,
    ...(before !== undefined && { before: since * (before / since) ** left }),
  };
  return nearerOnGround(known, { ...view, away: less }, share);
}

/**
 * A view whose eye is on its way over a ground to a thing, once another share of that way is gone. The ground pair names the
 * place from which it sets off, so that is taken nearer.
 */
function nearerOnGround(known: Known, view: View, share: number): View {
  const { of, body } = standOf(known, view)?.ground ?? {};
  const { ground: from } = view.angles;
  if (!of || !body || !from) return view;
  const to = pairNaming(view, wayTo(known, view.chosen) ?? [], body, sideAt(of, body, view.date));
  const across = asLongitude(from[0] + share * shorterWay(to[0] - from[0]));
  return withGroundPair(view, [across, from[1] + share * (to[1] - from[1])]);
}
