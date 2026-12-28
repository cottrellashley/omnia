import { dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Orbit, Turn } from '../../contract/places.ts';
import {
  addSpan,
  compareDates,
  compareSpans,
  type ExactDate,
  type Span,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { isStill, type Pace } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { ballAt, lightOf } from './balls.ts';
import { type Fixed, fixedIn, fromParent, groundAxes } from './fixed.ts';
import { paceOf } from './flow.ts';
import { atRest, isTooFast, type Rounds, roundsASecond } from './rounds.ts';
import { type Stand, standOf } from './stand.ts';
import { groundUnder, type Way } from './tree.ts';
import { degreesRound } from './turns.ts';
import {
  type Axes,
  asLongitude,
  eachTurned,
  into,
  lengthOf,
  minus,
  NO_WAY,
  plus,
  turned,
  type Vector,
} from './vectors.ts';
import { comesOut } from './widths.ts';

/*
 * What a view shows while its date races, by decision note D-0190.
 *
 * A picture at speed is like one of a time-lapse that is taken at the same hour of every day. At more speed still it is
 * taken on the same day of every year as well. So day and night never flash, and neither do the seasons.
 *
 * All of it follows from the date and the pace. So the same view gives the same picture, whichever way it was reached.
 */

const DEGREES = 180 / Math.PI;

/** So far past noon it is at speed under the eye. */
const PAST_NOON = limits.fastTime.hour.degreesPastNoon;

/**
 * At which dates everything that goes round is told in a view, from the way to what the view is about.
 *
 * What stands still on its way round does so where the middle of its circle stands over its equator, or over that of what
 * lies on it. So no pole is turned away from the light. A ground stands still as at noon of its longitude 0. `atItsHour`
 * says what hour the picture shows.
 */
export function roundsIn(known: Known, view: View, way: Way, fixed: readonly Fixed[]): Rounds {
  const rest = atRest(view.date);
  const pace = isStill(view.pace) ? rest.pace : paceOf(known, view);
  if (isStill(pace)) return rest;
  const up = fixed.at(-1)?.axes[2] ?? NO_WAY;
  const places = new Map<Id, ExactDate>();
  for (const [at, { id, place }] of way.entries()) {
    const [circle, orbit] = [fixed[at]?.circle, orbitOf(place)];
    if (!circle || !orbit || !isTooFast(roundsASecond(orbit, pace))) continue;
    places.set(id, dateAt(orbit, overEquator(circle, up)));
  }
  const rounds = { ...rest, pace, places };
  const { body, depth } = groundUnder(way, view.date) ?? {};
  if (!body || depth === undefined || !isHourTooFast(way.slice(0, depth + 1), pace)) return rounds;
  const lamp = wayToLamp(known, way, fixed, depth, rounds);
  if (!lamp) return rounds;
  const { turn } = body.frame;
  const noon = turn && dateAt(turn, longitudeOf((fixed[depth] as Fixed).axes, lamp));
  return { ...rounds, lamp, ...(noon && { grounds: new Map([[body.id, noon]]) }) };
}

/** Whether day and night go over the ground at the end of a way too fast to be followed. */
function isHourTooFast(way: Way, pace: Pace): boolean {
  const { turn } = way.at(-1)?.frame ?? {};
  const orbits = way.flatMap(({ place }) => orbitOf(place) ?? []);
  // The lamp goes round over the ground as the one turns and the other circles, and at most as fast as both together.
  const byTurn = turn ? roundsASecond(turn, pace) : 0;
  return isTooFast(byTurn + Math.max(0, ...orbits.map((orbit) => roundsASecond(orbit, pace))));
}

function orbitOf(place: Outside['place']): Orbit | undefined {
  return place && 'orbit' in place ? place.orbit : undefined;
}

/** A date at which something has gone round by so many degrees. */
function dateAt(round: Orbit | Turn, degrees: number): ExactDate {
  return addSpan(round.zero, timeOf(round, degrees));
}

/** The time in which something goes round by so many degrees. */
function timeOf({ period }: Orbit | Turn, degrees: number): Span {
  return spanOf(BigInt(Math.round((degrees / 360) * Number(toNanoseconds(period)))));
}

/** How far something has gone round where the middle of its circle stands over an equator, on its way over to the south. */
function overEquator([x, y]: Axes, up: Vector): number {
  const [atStart, further] = [dot(x, up), dot(y, up)];
  // A circle that lies level with the equator has the middle over that all the way round.
  return Math.hypot(atStart, further) < LEVEL ? 0 : Math.atan2(-atStart, further) * DEGREES;
}

/** Up leans less than this out of its circle, as a share of its length, where that is as good as none. */
const LEVEL = 1e-9;

function longitudeOf(axes: Axes, way: Vector): number {
  const [x, y] = into(axes, way);
  return Math.atan2(y, x) * DEGREES;
}

/**
 * The way from something on a way to the lamp that gives it the most light, along the axes of the root. That is one of
 * those that lie closest round it. Nobody knows it while a page is not here that could speak of one.
 */
function wayToLamp(
  known: Known,
  way: Way,
  fixed: readonly Fixed[],
  depth: number,
  rounds: Rounds,
): Vector | undefined {
  /** Where it lies, from the middle of each thing round it. */
  let own: Vector = NO_WAY;
  for (let at = depth; at > 0; at -= 1) {
    const [thing, parent, around] = [way[at], way[at - 1], fixed[at - 1]] as [Outside, Outside, Fixed];
    own = plus(own, fromParent(thing, fixed[at] as Fixed, rounds));
    const others = parent.inside === undefined ? [] : known.children(parent.inside);
    if (!others) return undefined;
    const lamps = [parent, ...others.map(({ outside }) => outside)].flatMap((outside) => {
      const ball = outside.id === thing.id ? undefined : ballAt(outside, rounds.date);
      const light = ball && lightOf(ball);
      if (!light) return [];
      const place =
        outside === parent ? NO_WAY : fromParent(outside, fixedIn(around, outside, parent), rounds);
      const to = minus(place, own);
      return [{ to, bright: light.watts / Math.max(lengthOf(to), ball.radius) ** 2 }];
    });
    const [first, ...rest] = lamps;
    if (first) return rest.reduce((best, lamp) => (lamp.bright > best.bright ? lamp : best), first).to;
  }
  return undefined;
}

/**
 * The picture as it is drawn at speed. Over a ground on which day and night go by too fast, all that is seen in space is
 * turned about the axis of that ground, until its lamp stands at the hour of speed over the place under the eye. That is
 * an afternoon. The ground stays where it is.
 *
 * Where the ground has just come in front, the hour is still the one that the stars gave it. So nothing jumps there.
 */
export function atItsHour(stand: Stand): Stand {
  const { ground, top, places, eye } = stand;
  const by = toItsHour(stand);
  const middle = ground && places[ground.depth];
  if (!middle || by === 0) return stand;
  const up = ground.axes[2];
  return {
    ...stand,
    eye: eachTurned(eye, top.axes[2], -by),
    places: places.map((place, at) => {
      return at === ground.depth ? place : plus(middle, turned(minus(place, middle), up, by));
    }),
  };
}

/** By how many degrees all that is seen in space is turned eastward over a ground, so that its lamp stands at that hour. */
function toItsHour({ rounds: { lamp }, frame, ground, top, from, width }: Stand): number {
  if (!lamp || frame !== 'ground' || !ground) return 0;
  return comesOut(ground.ball.radius, width) * asLongitude(from[0] - PAST_NOON - longitudeOf(top.axes, lamp));
}

/**
 * The date nearest to that of a view on which a picture at rest looks as this view does at its pace. So whoever stops time
 * there sees nothing move: it is the same hour of the day, and the same day of the year. Where a person can follow the
 * date at that pace, it is the date of the view.
 *
 * Several things on a way can stand still at once. The slowest comes first and the hour last, because each step moves the
 * date by half a round at most, and so hardly touches what is slower.
 */
export function landing(known: Known, view: View): ExactDate {
  const stand = standOf(known, view);
  if (!stand) return view.date;
  const { rounds, subject } = stand;
  const still = subject.way.flatMap(({ id, place }) => {
    const [orbit, told] = [orbitOf(place), rounds.places.get(id)];
    return orbit && told ? [{ orbit, told }] : [];
  });
  const slowest = still.toSorted((a, b) => compareSpans(b.orbit.period, a.orbit.period));
  let { date } = view;
  for (const { orbit, told } of slowest) {
    const toGo = asLongitude(degreesRound(orbit, told) - degreesRound(orbit, date));
    date = inRelease(known, addSpan(date, timeOf(orbit, toGo)), orbit.period);
  }
  return atHourOf(known, stand, date);
}

/** The date nearest to another one on which the lamp stands over the ground at rest as it does in a picture at speed. */
function atHourOf(known: Known, stand: Stand, near: ExactDate): ExactDate {
  const { rounds, ground, fixed, subject } = stand;
  if (!rounds.lamp || !ground) return near;
  const { body, depth } = ground;
  const round = body.frame.turn ?? orbitOf(body.place);
  if (!round) return near;
  const lampAt = (at: Rounds, lamp = wayToLamp(known, subject.way, fixed, depth, at) ?? NO_WAY) => {
    return longitudeOf(groundAxes(body, fixed[depth] as Fixed, at), lamp);
  };
  const wanted = lampAt(rounds, rounds.lamp) + toItsHour(stand);
  let date = near;
  // The lamp does not go over the ground quite evenly, so each step comes closer.
  for (let step = 0; step < STEPS; step += 1) {
    const [now, next] = [date, addSpan(date, timeOf(round, 1))].map((at) => lampAt(atRest(at))) as [
      number,
      number,
    ];
    const goes = asLongitude(next - now);
    // Where the same side always faces the lamp, there is no hour to wait for.
    if (Math.abs(goes) < ALMOST_STILL) return near;
    const toGo = asLongitude(wanted - now) / goes;
    date = addSpan(date, timeOf(round, toGo));
    if (step === 0) date = inRelease(known, date, timeOf(round, 360 / Math.abs(goes)));
  }
  return date;
}

const STEPS = 4;

/** The lamp goes over the ground by less than this while that turns by one degree, where the two go together. */
const ALMOST_STILL = 1e-4;

/** A date of the release: the same one, or one that lies a whole round nearer. */
function inRelease({ release: { start, present } }: Known, date: ExactDate, round: Span): ExactDate {
  if (compareDates(date, present) > 0) return addSpan(date, spanOf(-toNanoseconds(round)));
  return compareDates(date, start) < 0 ? addSpan(date, round) : date;
}
