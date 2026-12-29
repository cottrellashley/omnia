import { dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Orbit } from '../../contract/places.ts';
import {
  addSpan,
  compareDates,
  compareSpans,
  type ExactDate,
  inNanoseconds,
  type Span,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import { periodAt } from '../../contract/turns.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { ballAt, lightOf } from './balls.ts';
import { byOne, secondsInto } from './clock.ts';
import { type Fixed, farAt, fixedAlong, fixedIn, fromParent, groundAxes } from './fixed.ts';
import { paceOf } from './flow.ts';
import { degreesRound, oftenAt, onceRoundAt, whenGone } from './gone-round.ts';
import {
  atRest,
  type Ending,
  goneRoundOn,
  type Hour,
  heldAt,
  heldBy,
  type Rounds,
  toldOver,
} from './rounds.ts';
import { type Stand, standOf } from './stand.ts';
import { type Ground, groundUnder, subjectAt, type Way } from './tree.ts';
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
import { apartFrom, comesOut, leftSince, slidTo, softly } from './widths.ts';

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

/** For so long time slows down before it comes to an end of the release. */
const { endsInSeconds } = limits.pictures.changeOfPace;

/**
 * How a view tells everything that goes round, from the way to what it is about. A ground stands still at speed as at noon
 * of its longitude 0. `atItsHour` says what hour the picture shows. The ground is the one on that way, which may only just
 * be on its way in or out at the date.
 */
export function roundsIn(
  known: Known,
  view: View,
  way: Way,
  fixed: readonly Fixed[],
  ground: Pick<Ground, 'body' | 'depth'> | undefined = groundUnder(way, view.date),
): Rounds {
  const rest = atRest(view.date);
  const pace = isStill(view.pace) ? STILL : paceOf(known, view);
  const paces = view.roundsBy ?? byOne(pace, view.date);
  if (paces.every(({ pace }) => isStill(pace))) return rest;
  const by = paces.map(({ pace, counts, since }) => {
    return { pace, counts, lasts: inNanoseconds(spanBetween(since, view.date)) };
  });
  const ending = endingOf(known, view.date, pace);
  const stands = standsIn(known, view, way);
  const running = { ...rest, by, ...(ending && { ending }), stands };
  if (!ground) return running;
  const { body, depth } = ground;
  const lies = fixed[depth] as Fixed;
  const grounds = groundFacing(body, lies, running);
  const facing: Rounds = { ...running, grounds };
  const lamp = isOut(way, fixed, depth, view) ? lampOver(known, way, fixed, depth, facing) : undefined;
  if (!lamp) return facing;
  const eastward = eastwardIn(body, lies, lamp, view.date);
  const rounds: Rounds = { ...facing, day: { axis: lies.axes[2], often: Math.abs(eastward) } };
  const held = heldAt(Math.abs(eastward), rounds);
  const { turn } = body.frame;
  const isTold = turn && grounds.size === 0;
  if (held === 0) return isTold ? { ...rounds, grounds: new Map([[body.id, view.date]]) } : rounds;
  /** Over which longitude of the ground the lamp stands, however the picture tells the two. */
  const overIn = (at: Rounds) => {
    const lamp = lampOver(known, way, fixed, depth, at);
    return lamp && longitudeOf(groundAxes(body, lies, at), lamp.to);
  };
  const comesOver = ending && overIn(atRest(ending.date));
  const over = by.map((one) => {
    if (heldBy(one.pace, Math.abs(eastward), rounds) === 1) return undefined;
    const alone = { ...running, by: [{ ...one, counts: 1 }] };
    return overIn({
      ...alone,
      grounds: isTold ? new Map([[body.id, view.date]]) : groundFacing(body, lies, alone),
    });
  });
  const hour: Hour = { lamp: lamp.to, over, eastward, ...(comesOver !== undefined && { comesOver }) };
  const atHour = { ...rounds, hour };
  if (!isTold) return atHour;
  const isOver = toldOver(noonOver(0, atHour), hour, atHour);
  const told = whenGone(turn, turn.zero, longitudeOf(lies.axes, lamp.to) - isOver);
  return { ...atHour, grounds: new Map([[body.id, told]]) };
}

/**
 * Over which longitude of its ground a lamp stands that stood over another one at speed. While time slows down into an end
 * of the release, it goes over to where it is on that date. That way never leads over longitude 180. So a ground that has
 * partly come in front never jumps there, whatever lies under the eye.
 */
function noonOver(atSpeed: number, { hour, ending }: Rounds): number {
  return ending && hour?.comesOver !== undefined
    ? atSpeed + ending.share * (hour.comesOver - atSpeed)
    : atSpeed;
}

/**
 * How time slows down into an end of the release, once that is so near. It follows from the date and from the speed that
 * time has by then. Both go down together, so the speed that it had before can be told from them.
 */
function endingOf({ release }: Known, date: ExactDate, pace: Pace): Ending | undefined {
  if (isStill(pace)) return undefined;
  const end = compareSpans(pace, STILL) < 0 ? release.start : release.present;
  const seconds = secondsInto(date, end, pace);
  if (seconds >= endsInSeconds) return undefined;
  const faster = seconds > 0 ? endsInSeconds / seconds : 1;
  return { date: end, faster, share: softly(1 - seconds / endsInSeconds) };
}

/**
 * Whether anything on a way still shows in a view so wide, or lies in the mark of something further up. There nobody sees
 * which side it turns to its lamp. The picture then asks for no page that speaks of the lamp, so it may not go by one.
 */
function isOut(way: Way, fixed: readonly Fixed[], depth: number, { width, date }: View): boolean {
  return way.slice(1, depth + 1).every((thing, at) => {
    const [parent, lies] = [way[at] as Outside, fixed[at + 1] as Fixed];
    return comesOut(apartFrom(parent, thing, farAt(thing, lies, date)), width) > 0;
  });
}

/**
 * The date at which the ground of a body is told that always shows the same side to what it goes round. It is told together
 * with the place of the body, so at speed that side goes on to face the same way.
 */
function groundFacing(body: Outside, { circle, axes }: Fixed, rounds: Rounds): Rounds['grounds'] {
  const orbit = orbitOf(body.place);
  const { date } = rounds;
  if (!orbit || !circle || !showsOneSide(body, date)) return rounds.grounds;
  const by = goneRoundOn(circle, axes[2], body.id, orbit, rounds) - degreesRound(orbit, date);
  return new Map([[body.id, whenGone(orbit, date, asLongitude(by))]]);
}

/** Whether a body turns once in each of its rounds, at a date. */
function showsOneSide({ frame: { turn }, place }: Outside, date: ExactDate): boolean {
  const orbit = orbitOf(place);
  if (!turn || !orbit) return false;
  return Math.abs(onceRoundAt(turn, date) / onceRoundAt(orbit, date) - 1) < ONE_SIDE;
}

/** Two periods are taken for one where they differ by less than this share. */
const ONE_SIDE = 1e-4;

/** How far each thing on a way stands still at speed, and on that to what a click has kept while any of this counts. */
function standsIn(known: Known, { kept, width, date }: View, way: Way): ReadonlyMap<Id, number> {
  const stands = new Map<Id, number>();
  const share = kept ? leftSince(kept.since, width) : 0;
  const other = (kept && share > 0 && subjectAt(known, kept.thing, date)?.way) || [];
  for (const [along, counts] of [[way, 1] as const, [other, share] as const]) {
    let distance = 0;
    for (const [at, fixed] of [...fixedAlong(along).entries()].reverse()) {
      const { id } = along[at] as Outside;
      // As with the middle of the picture, what lies further out is never behind.
      distance = Math.max(distance, fixed.distance);
      const near = distance > 0 ? slidTo(distance, width) : 1;
      stands.set(id, Math.max(stands.get(id) ?? 0, counts * near));
    }
  }
  return stands;
}

/**
 * How many times a lamp goes round over the ground of a body in each nanosecond of the block, at a date. Where the ground
 * turns eastward under it, it goes westward, and that counts as less than 0.
 */
function eastwardIn(
  { frame: { turn } }: Outside,
  { axes }: Fixed,
  { round }: LampOver,
  date: ExactDate,
): number {
  const byTurn = turn ? oftenAt(turn, date) : 0;
  // As the ground turns eastward, a lamp that goes round the same way falls behind by less.
  const byRound = round ? Math.sign(dot(axes[2], round.circle[2])) * oftenAt(round.orbit, date) : 0;
  return byRound - byTurn;
}

function orbitOf(place: Outside['place']): Orbit | undefined {
  return place && 'orbit' in place ? place.orbit : undefined;
}

function longitudeOf(axes: Axes, way: Vector): number {
  const [x, y] = into(axes, way);
  return Math.atan2(y, x) * DEGREES;
}

/** The lamp that gives a body the most light. */
interface LampOver {
  /** The way there from the middle of the body, along the axes of the root. */
  readonly to: Vector;
  /** What makes that way go round among the stars: the round of the body, or of what it lies in, or that of the lamp. */
  readonly round?: { readonly orbit: Orbit; readonly circle: Axes };
}

/**
 * The lamp that gives something on a way the most light, of those that lie closest round it. Nobody knows it while a page
 * is not here that could speak of one.
 */
function lampOver(
  known: Known,
  way: Way,
  fixed: readonly Fixed[],
  depth: number,
  rounds: Rounds,
): LampOver | undefined {
  /** Where it lies, from the middle of each thing round it. */
  let own: Vector = NO_WAY;
  for (let at = depth; at > 0; at -= 1) {
    const [thing, parent] = [way[at], way[at - 1]] as [Outside, Outside];
    const [lies, around] = [fixed[at], fixed[at - 1]] as [Fixed, Fixed];
    own = plus(own, fromParent(thing, lies, rounds));
    const others = parent.inside === undefined ? [] : known.children(parent.inside);
    if (!others) return undefined;
    const lamps = [parent, ...others.map(({ outside }) => outside)].flatMap((outside) => {
      const ball = outside.id === thing.id ? undefined : ballAt(outside, rounds.date);
      const light = ball && lightOf(ball);
      if (!light) return [];
      const there = outside === parent ? undefined : fixedIn(around, outside, parent);
      const to = minus(there ? fromParent(outside, there, rounds) : NO_WAY, own);
      const round = roundOn(thing, lies) ?? (there && roundOn(outside, there));
      return [
        { to, bright: light.watts / Math.max(lengthOf(to), ball.radius) ** 2, ...(round && { round }) },
      ];
    });
    const [first, ...rest] = lamps;
    if (first) return rest.reduce((best, lamp) => (lamp.bright > best.bright ? lamp : best), first);
  }
  return undefined;
}

function roundOn({ place }: Outside, { circle }: Fixed): LampOver['round'] {
  const orbit = orbitOf(place);
  return orbit && circle && { orbit, circle };
}

/**
 * The picture as it is drawn at speed. Over a ground on which day and night go by too fast, all that is seen in space is
 * turned about the axis of that ground, until its lamp stands at the hour of speed over the place under the eye. That is
 * an afternoon. The ground stays where it is.
 *
 * Where the ground has just come in front, the hour is still the one that the stars gave it. So nothing jumps there.
 */
export function atItsHour(stand: Stand): Stand {
  const { ground, fixed, places, eye, above, rounds } = stand;
  const by = toItsHour(stand);
  const middle = ground && places[ground.depth];
  if (!middle || by === 0) return stand;
  const up = ground.axes[2];
  const [, , pole] = (fixed[ground.depth] as Fixed).axes;
  // What a ground always shows the same side to stays over the same place on it.
  const first = showsOneSide(ground.body, rounds.date) ? ground.depth - 1 : ground.depth;
  return {
    ...stand,
    eye: eachTurned(eye, pole, -by),
    above: eachTurned(above, pole, -by),
    places: places.map((place, at) => {
      return at >= first ? place : plus(middle, turned(minus(place, middle), up, by));
    }),
  };
}

/**
 * Over which longitude of the ground on its way the lamp stands in a picture. Nobody knows it where there is no lamp, or
 * where a page is not here yet that speaks of one. From so far off that the ground is a mark, nobody would see it.
 */
export function hourSeen(known: Known, view: View, stand: Stand): number | undefined {
  const { rounds, ground, fixed, subject } = stand;
  if (!ground || !isOut(subject.way, fixed, ground.depth, view)) return undefined;
  const { body, depth } = ground;
  const over = lampOver(known, subject.way, fixed, depth, rounds);
  if (!over) return undefined;
  const axes = groundAxes(body, fixed[depth] as Fixed, rounds);
  return longitudeOf(axes, rounds.hour?.lamp ?? over.to) + toItsHour(stand);
}

/** By how many degrees all that is seen in space is turned eastward over a ground, so that its lamp stands at that hour. */
function toItsHour({ rounds, ground, fixed }: Stand): number {
  const { hour } = rounds;
  if (!ground?.hour) return 0;
  const { body, depth } = ground;
  const { out, over, before = 0 } = ground.hour;
  if (!hour || out === 0) return (1 - out) * before;
  const stands = toldOver(noonOver(asLongitude(over - PAST_NOON), rounds), hour, rounds);
  const axes = groundAxes(body, fixed[depth] as Fixed, rounds);
  return before + out * asLongitude(stands - longitudeOf(axes, hour.lamp) - before);
}

/**
 * The date nearest to that of a view on which a picture at rest looks as this view does at its pace. So whoever stops time
 * there sees nothing move: it is the same hour of the day, and the same day of the year. Where a person can follow the
 * date at that pace, it is the date of the view. Once the picture goes over to how it looks at an end of the release, it is
 * that end.
 *
 * Several things on a way can stand still at once. The slowest comes first and the hour last, because each step moves the
 * date by half a round at most, and so hardly touches what is slower.
 */
export function landing(known: Known, view: View): ExactDate {
  const stand = standOf(known, view);
  if (!stand) return view.date;
  const { rounds, fixed, subject } = stand;
  const still = subject.way.flatMap(({ id, place }, at) => {
    const [orbit, { circle, axes }] = [orbitOf(place), fixed[at] as Fixed];
    const isHeld = orbit && heldAt(oftenAt(orbit, view.date), rounds) > 0 && rounds.stands.get(id);
    return isHeld && circle ? [{ orbit, told: goneRoundOn(circle, axes[2], id, orbit, rounds) }] : [];
  });
  if (rounds.ending && (rounds.hour || still.length > 0)) return rounds.ending.date;
  let { date } = view;
  const slowest = still
    .map((held) => ({ ...held, period: periodAt(held.orbit, view.date) }))
    .toSorted((a, b) => compareSpans(b.period, a.period));
  for (const { orbit, told, period } of slowest) {
    const toGo = asLongitude(told - degreesRound(orbit, date));
    date = inRelease(known, whenGone(orbit, date, toGo), period);
  }
  return atHourOf(known, stand, date);
}

/**
 * The date nearest to another one on which the lamp stands over the ground at rest as it does in a picture at speed.
 *
 * On a stretched orbit the lamp goes quite unevenly over the ground, and even back for a while. So it is followed step by
 * step, later and sooner, until it goes through that hour.
 */
function atHourOf(known: Known, stand: Stand, near: ExactDate): ExactDate {
  const { rounds, ground, fixed, subject } = stand;
  if (!rounds.hour || !ground) return near;
  const { body, depth } = ground;
  const lies = fixed[depth] as Fixed;
  const over = (at: Rounds) => lampOver(known, subject.way, fixed, depth, at);
  const lamp = over(rounds);
  if (!lamp) return near;
  const lampAt = (at: Rounds, to = over(at)?.to ?? NO_WAY) => longitudeOf(groundAxes(body, lies, at), to);
  const wanted = lampAt(rounds, rounds.hour.lamp) + toItsHour(stand);
  const day = 1 / Math.abs(rounds.hour.eastward);
  const dateIn = (days: number) => addSpan(near, spanOf(BigInt(Math.round(days * day))));
  const lampIn: Follow = (days) => {
    return { days, toGo: asLongitude(wanted - lampAt(atRest(dateIn(days)))) };
  };
  const now = lampIn(0);
  const last = { later: now, sooner: now };
  for (let step = 1; step <= STEPS; step += 1) {
    for (const side of ['later', 'sooner'] as const) {
      const [before, after] = [last[side], lampIn((side === 'later' ? step : -step) / STEPS)];
      last[side] = after;
      const there = whenThere(lampIn, before, after);
      const date = there && dateIn(there.days);
      if (date && isInRelease(known, date)) return date;
    }
  }
  return near;
}

/** The lamp is followed over a ground in so many steps a day. */
const STEPS = 16;

/** Where a lamp stands over a ground so many days on: it has so many degrees to go to its hour, or is past it by as many. */
interface LampIn {
  readonly days: number;
  readonly toGo: number;
}

type Follow = (days: number) => LampIn;

/** When a lamp is at its hour, if it goes through that between two times. They close in on it from both sides. */
function whenThere(lampIn: Follow, before: LampIn, after: LampIn): LampIn | undefined {
  // On the far side of the ground it goes over from half a round past its hour to half a round before it.
  if (before.toGo * after.toGo > 0 || Math.abs(before.toGo - after.toGo) >= 180) return undefined;
  let [stays, moves] = [before, after];
  for (let step = 0; step < CLOSER && Math.abs(moves.toGo) > ALMOST_THERE; step += 1) {
    const next = lampIn(moves.days - (moves.toGo * (moves.days - stays.days)) / (moves.toGo - stays.toGo));
    // A side that stays once more counts for half as much. So both sides come closer in the end.
    stays = next.toGo * moves.toGo < 0 ? moves : { ...stays, toGo: stays.toGo / 2 };
    moves = next;
  }
  return Math.abs(moves.toGo) < 1 ? moves : undefined;
}

const CLOSER = 12;

/** So many degrees off its hour, nobody sees that the lamp is not quite there. */
const ALMOST_THERE = 1e-6;

function isInRelease({ release: { start, present } }: Known, date: ExactDate): boolean {
  return compareDates(date, start) >= 0 && compareDates(date, present) <= 0;
}

/** A date of the release: the same one, or one that lies a whole round nearer. */
function inRelease({ release: { start, present } }: Known, date: ExactDate, round: Span): ExactDate {
  if (compareDates(date, present) > 0) return addSpan(date, spanOf(-toNanoseconds(round)));
  return compareDates(date, start) < 0 ? addSpan(date, round) : date;
}
