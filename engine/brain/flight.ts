import { directionOf } from '../../contract/directions.ts';
import { lightAt } from '../../contract/light.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { Away, View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { ballAt, lightOf } from './balls.ts';
import type { Run } from './clock.ts';
import { type Fixed, fixedAlong, fixedIn, fromParent, groundAxes, sizeAt } from './fixed.ts';
import { carrying, groundHeld, type Hand } from './hand.ts';
import { goOver, withoutPick, zoomTo } from './moves.ts';
import { placeOnGround, sideAt } from './over.ts';
import { widthAt } from './perspective.ts';
import { roundsIn } from './racing.ts';
import { hasRings } from './rings.ts';
import type { Rounds } from './rounds.ts';
import { pairNaming, withGroundPair, withLeft } from './showing.ts';
import { joinOf, type Stand, standOf } from './stand.ts';
import { dateAfter, goTo } from './time.ts';
import { bodyUnder, groundUnder, isOnGround, lastOf, subjectAt, type Way, wayTo } from './tree.ts';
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
  NO_WAY,
  outOf,
  plus,
  shorterWay,
  sideFrom,
  times,
  type Vector,
} from './vectors.ts';
import { inCommon } from './ways.ts';
import { roomFor, wideOn, widestOn } from './whole.ts';
import { inFull, radiusOfGround, sizeOf, softly, widthOfMark, widthThatShows } from './widths.ts';

/*
 * A flight to a thing or to a width, by decision note D-0091. It is a zoom and a turn that the engine does for a person.
 * So every picture on the way is an ordinary view, and time runs on in it as in any other.
 *
 * The eye goes out until the thing that it leaves and the one that it flies to are only marks in the picture of what lies
 * round both. There the view goes over from the one to the other, which nobody can see. Then it goes in. So it does not
 * matter how far apart the two lie, nor how fast they go round while time runs. Between two places on one ground it goes
 * out only until both are in the picture, and stays over that ground.
 *
 * A flight comes to the lit side of a thing, a little beside the line to its lamp. That is modelled on OpenSpace
 * (`computeGoodStepDirection` in `src/navigation/waypoint.cpp`). None of its code is in here.
 */

/** Where a flight leads: to a thing, to a width, or to what a picture shows so far to the right of its middle and so far up. */
export type Goal =
  | { readonly to: Id }
  | { readonly width: number }
  | { readonly spot: { readonly at: Hand; readonly width: number } };

/** A flight, as plain data. How far it has come is not in it. */
export interface Flight {
  /** The view at which it ends, on the date that this will have then, as long as nobody sets another pace. */
  readonly end: View;
  /** How long it takes. */
  readonly seconds: number;
  /** How wide the view is where it sets off. */
  readonly from: number;
  /** For a flight to a thing. One to a width leads straight there. */
  readonly out?: Out;
  /**
   * For a flight to what lies at a spot over a ground: where that is as the eye sets off. It leads straight in, and the spot
   * goes to the middle meanwhile.
   */
  readonly spot?: Hand;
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

const { flight: takes, arrival } = limits.pictures;

/** A flight goes a little further out than it has to, so that nothing is left at its end of where it went over. */
const BEYOND = 1.25;

/** Two places on one ground are both well in the picture where that is so many times as wide as they lie apart. */
const BOTH_SEEN = 2;

/**
 * The flight from a view to a thing or to a width, while the date runs as it does already, or as it does from here on.
 * Nothing, while a page is not here yet that says where one of the two things lies.
 */
export function flightTo(known: Known, view: View, goal: Goal, run?: Run): Flight | undefined {
  const { width: from, date, chosen } = view;
  const [{ smallest }, largest] = [known.release.ruler, widestOn(known, chosen, date)];
  const onRuler = (width: number) => Math.min(largest, Math.max(smallest, width));
  if ('width' in goal)
    return flightAlong(known, view, { from, end: { ...view, width: onRuler(goal.width) } }, run);
  if ('spot' in goal) {
    if (!standOf(known, view)) return undefined;
    const { at, width } = goal.spot;
    const end = { ...view, width: onRuler(width) };
    const ground = groundHeld(known, view, at);
    if (!ground) return flightAlong(known, view, { from, end }, run);
    // What was chosen may lie far from there. So the view is about the ground itself from then on.
    return flightAlong(known, view, { from, end: { ...end, chosen: ground.id }, spot: at }, run);
  }

  const { to } = goal;
  const [here, there] = [chosen, to].map((id) => subjectAt(known, id, date)?.way);
  const picture = standOf(known, view);
  if (!here?.length || !there?.length || !picture) return undefined;
  const width = onRuler(widthOfArrival(there, date) || from);
  const joins = [chosen, to].map((chosen) => joinOf(known, { ...view, chosen }) ?? 0) as [number, number];
  const apart = apartOnGround(picture, there, date);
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
    out: { top, over: at(Math.min(over, top / BEYOND), 'out').share },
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

/** A flight on some way, with its time and with the view at which it ends. */
function flightAlong(
  known: Known,
  view: View,
  way: Omit<Flight, 'seconds'>,
  run: Run | undefined,
): Flight | undefined {
  const { end, from, out: { top } = { top: Math.max(from, end.width) } } = way;
  const doublings = Math.log2(top / from) + Math.log2(top / end.width);
  const seconds = Math.min(
    takes.atMostSeconds,
    takes.seconds + (takes.moreSeconds * doublings) / takes.doublings,
  );
  return flightAtPace(known, { ...way, seconds }, view, 0, run);
}

/**
 * A flight at the pace of the view, once a share of its time is over. It ends at another date than at the pace before, so
 * the lit side of the thing may be another one then.
 *
 * To know the view at its end, it is flown ahead, from one of its stops to the next. Once a ground is in front the eye goes
 * round with it, so it counts at which date that comes.
 */
export function flightAtPace(
  known: Known,
  flight: Flight,
  view: View,
  gone: number,
  run: Run = { from: view.date, pictures: 0, aSecond: 1000 },
): Flight | undefined {
  const { end, seconds } = flight;
  const { date: now, pace } = view;
  const dateAt = (share: number) => {
    const pictures = run.pictures + Math.round((share - gone) * seconds * run.aSecond);
    return dateAfter(known, { ...end, date: now, pace }, { ...run, pictures });
  };
  const date = dateAt(1);
  // An end that shows most of the whole goes on showing as much of it, however large that is by then.
  const { width } = wideOn(known, end, date);
  const ahead: Flight = { ...flight, end: { ...end, width, date, pace } };
  let [last, from]: [View | undefined, number] = [view, gone];
  for (const to of [...stopsOf(flight).map(whenAt), 1]) {
    if (to <= from || !last) continue;
    const there: View | undefined = goTo(known, last, dateAt(to))?.view;
    last = there && flownOn(known, ahead, there, from, to);
    from = to;
  }
  return last && { ...flight, end: withoutPick(last) };
}

/** The shares of its way at which a flight goes over to the other thing, and where the eye begins and ends to come round. */
function stopsOf({ out, turn }: Flight): readonly number[] {
  const stops = [out?.over, turn?.since.share, turn?.until.share];
  return stops.filter((share) => share !== undefined).sort((one, other) => one - other);
}

/** The share of its time after which a flight has come to a share of its way. It is the inverse of `softly`. */
function whenAt(share: number): number {
  return 0.5 - Math.sin(Math.asin(1 - 2 * share) / 3);
}

/**
 * How wide the view is that a flight comes to. A ball is seen from so many radii off its middle. What is no ball fills most
 * of the picture. The whole does so as soon as it has swelled up. Of something nobody knows the size of, the view shows a
 * hundredth of the way to what that lies in.
 */
export function widthOfArrival(way: Way, date: ExactDate): number {
  const thing = lastOf(way);
  const ball = isOnGround(way) ? undefined : ballAt(thing, date);
  if (ball) {
    const { radius } = ball;
    const perspective = inFull();
    return widthAt({ width: perspective * arrival.radii * radius, perspective }, NO_WAY, radius);
  }
  const isWhole = way.length === 1;
  const own = isWhole ? roomFor(thing, date) : sizeAt(thing, date);
  const size = own || (isOnGround(way) ? roundOnGround(way) : lastFar(way)) / 100;
  return widthThatShows(size);
}

function roundOnGround(way: Way): number {
  const body = bodyUnder(way);
  return body ? radiusOfGround(body) : 0;
}

/** How far something lies from what it lies in, or that from what it lies in. */
function lastFar(way: Way): number {
  return fixedAlong(way).findLast(({ distance }) => distance > 0)?.distance ?? 0;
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
  const { end, out, spot } = flight;
  const [was, is] = [before, now].map((share) => softly(Math.min(1, share))) as [number, number];
  const overIf = (view: View | undefined, share: number) => {
    const isOver = out ? share >= out.over : spot !== undefined;
    return view && isOver ? goOver(known, view, end.chosen) : view;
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
  const { out, turn, spot } = flight;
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
function widthOn({ from, end: { width }, out, turn }: Flight, share: number): number {
  const known = [turn?.since, turn?.until].find((at) => at?.share === share);
  if (share === 1 || known) return share === 1 ? width : (known?.width ?? width);
  if (!out) return from * (width / from) ** share;
  const { top } = out;
  const [goesOut, goesIn] = [Math.acosh(Math.max(1, top / from)), Math.acosh(Math.max(1, top / width))];
  return top / Math.cosh((goesOut + goesIn) * share - goesOut);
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
  { end }: Flight,
  turn: Turn,
  view: View,
): ((share: number) => Pair) | undefined {
  const { chosen, angles } = view;
  const { axes } = turn;
  const own = fixedAlong(wayTo(known, chosen) ?? []).at(-1)?.axes;
  const to = sideOfArrival(known, end, view, turn);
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

/**
 * The side from which a flight sees a thing at its end, along the axes of its turn. The eye comes to the lit side of a
 * ball, a little beside the line to its lamp, on the side that it sets off from. Where rings go round that ball, it comes to
 * the side of them that the lamp shines on. It looks down on a system and on a lamp. A place on a ground it sees from
 * straight above, so there the side goes round with the ground. At speed all of these count where the picture has them at
 * that pace.
 */
function sideOfArrival(known: Known, end: View, view: View, { axes, from }: Turn): Pair | undefined {
  const { chosen } = end;
  const { date } = view;
  const way = subjectAt(known, chosen, date)?.way;
  if (!way?.length) return undefined;
  const fixed = fixedAlong(way);
  const [ground, place] = [groundUnder(way, date), placeOnGround(way)];
  if (ground && place) {
    const { body, depth } = ground;
    const up = directionOf(sideAt(place, body, date));
    const rounds = roundsIn(known, { ...view, chosen }, way, fixed);
    return sideOf(axes, outOf(groundAxes(body, fixed[depth] as Fixed, rounds), up));
  }
  const lamp = wayToLamp(known, way, fixed, roundsIn(known, end, way, fixed));
  if (lamp) {
    const { degreesBesideLamp, degreesOverLamp, degreesOverRings } = arrival;
    /** The place beside the lamp, on the side from which the eye comes. */
    const beside = (toLamp: number, comesFrom: number) => {
      const isBefore = shorterWay(comesFrom - toLamp) < 0;
      return asLongitude(toLamp + (isBefore ? -degreesBesideLamp : degreesBesideLamp));
    };
    if (hasRings(lastOf(way), date)) {
      const level = (fixed.at(-1) as Fixed).axes;
      const [toLamp, high] = sideOf(level, lamp);
      const [comesFrom] = sideOf(level, outOf(axes, directionOf(from)));
      const over = high < 0 ? -degreesOverRings : degreesOverRings;
      return sideOf(axes, outOf(level, directionOf([beside(toLamp, comesFrom), over])));
    }
    const [toLamp, high] = sideOf(axes, lamp);
    return [beside(toLamp, from[0]), Math.min(90, high + degreesOverLamp)];
  }
  // Along its own axes, because a system may be tipped over against what it lies in.
  const own = (fixed.at(-1) as Fixed).axes;
  const [longitude, height] = sideOf(own, outOf(axes, directionOf(from)));
  const over = Math.max(Math.abs(height), arrival.degreesOverLevel) * (height < 0 ? -1 : 1);
  return sideOf(axes, outOf(own, directionOf([longitude, over])));
}

/** The side of some axes that a direction leads to. */
function sideOf(axes: Axes, way: Vector): Pair {
  const [x, y, z] = into(axes, way);
  const degrees = 180 / Math.PI;
  return [asLongitude(Math.atan2(y, x) * degrees), Math.atan2(z, Math.hypot(x, y)) * degrees];
}

/**
 * The way from a ball to the lamp that lights it most, among the nearest that there are: those beside it, or else beside
 * what it lies in, and so on up. A lamp itself has none, and neither has what is no ball.
 */
function wayToLamp(known: Known, way: Way, fixed: readonly Fixed[], rounds: Rounds): Vector | undefined {
  const { date } = rounds;
  const ball = isOnGround(way) ? undefined : ballAt(lastOf(way), date);
  if (!ball || lightOf(ball)) return undefined;
  let here: Vector = NO_WAY;
  for (let depth = way.length - 1; depth > 0; depth -= 1) {
    const [thing, lies, parent] = [way[depth], fixed[depth], way[depth - 1]];
    if (!thing || !lies || !parent) break;
    here = plus(here, fromParent(thing, lies, rounds));
    const beside = (parent.inside && known.children(parent.inside)) || [];
    const lamps = beside.flatMap(({ outside }) => {
      if (outside.id === thing.id || !isThere(date, outside.life)) return [];
      const at = fromParent(outside, fixedIn(fixed[depth - 1], outside, parent), rounds);
      return lampAt(outside, minus(at, here), date);
    });
    const all = [...lamps, ...lampAt(parent, times(-1, here), date)];
    const [brightest] = all.sort((one, other) => other.bright - one.bright);
    if (brightest) return brightest.at;
  }
  return undefined;
}

/** What a thing gives as a lamp to something that lies so far from its middle. */
function lampAt(thing: Outside, at: Vector, date: ExactDate): { at: Vector; bright: number }[] {
  const ball = ballAt(thing, date);
  const { watts = 0 } = (ball && lightOf(ball)) ?? (thing.light && lightAt(thing.light, date)) ?? {};
  const far = lengthOf(at);
  return watts > 0 && far > 0 ? [{ at, bright: watts / far ** 2 }] : [];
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
