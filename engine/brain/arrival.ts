import { directionOf } from '../../contract/directions.ts';
import { lightAt } from '../../contract/light.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { ballAt, lightOf } from './balls.ts';
import { type Fixed, fixedAlong, fixedIn, fromParent, groundAxes, sizeAt } from './fixed.ts';
import { placeOnGround, sideAt } from './over.ts';
import { widthAt } from './perspective.ts';
import { roundsIn } from './racing.ts';
import { hasRings } from './rings.ts';
import type { Rounds } from './rounds.ts';
import { bodyUnder, groundUnder, isOnGround, lastOf, subjectAt, type Way } from './tree.ts';
import {
  type Axes,
  asLongitude,
  lengthOf,
  minus,
  NO_WAY,
  outOf,
  plus,
  shorterWay,
  sideOf,
  times,
  type Vector,
} from './vectors.ts';
import { roomFor } from './whole.ts';
import { inFull, radiusOfGround, widthThatShows } from './widths.ts';

/*
 * Where a flight arrives, by decision note D-0091: how wide the view is there, and from which side the eye sees the thing.
 *
 * It comes to the lit side of a thing, a little beside the line to its lamp. That is modelled on OpenSpace
 * (`computeGoodStepDirection` in `src/navigation/waypoint.cpp`). None of its code is in here.
 */

const { arrival } = limits.pictures;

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

/** The side from which an eye comes, along some axes. */
export interface ComesFrom {
  readonly axes: Axes;
  readonly from: Pair;
}

/**
 * The side from which a flight sees a thing at its end, along the axes that are given. The eye comes to the lit side of a
 * ball, a little beside the line to its lamp, on the side that it comes from. Where rings go round that ball, it comes to
 * the side of them that the lamp shines on. It looks down on a system and on a lamp. A place on a ground it sees from
 * straight above, so there the side goes round with the ground. At speed all of these count where the picture has them at
 * that pace.
 *
 * With a place on the ground of the body at its end, the flight leads to right above that.
 */
export function sideOfArrival(
  known: Known,
  end: View,
  view: View,
  { axes, from }: ComesFrom,
  above?: Pair,
): Pair | undefined {
  const { chosen } = end;
  const { date } = view;
  const way = subjectAt(known, chosen, date)?.way;
  if (!way?.length) return undefined;
  const fixed = fixedAlong(way);
  const [ground, place] = [groundUnder(way, date), above ? { ground: above } : placeOnGround(way)];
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
