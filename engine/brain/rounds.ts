import { dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Orbit, Turn } from '../../contract/places.ts';
import { type ExactDate, inNanoseconds } from '../../contract/time/dates.ts';
import { isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { PaceShare } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { degreesRound, oftenAt, whenGone } from './gone-round.ts';
import { type Axes, asLongitude, type Vector } from './vectors.ts';
import { softly } from './widths.ts';

/*
 * Where on its round a picture tells something that goes round, by decision note D-0190.
 *
 * At rest, and as long as a person can follow it, that is where it is at the date of the view. At speed one instant would
 * be as wrong as any other, and the picture would flicker. So what the view is about stands still there, and so does all
 * that this lies in. Whatever goes round beside it becomes its ring.
 *
 * While another pace comes in, a picture goes by both, and by each of them for a share (D-0213).
 */

const { standsStill, becomesRing } = limits.fastTime;

const DEGREES = 180 / Math.PI;

/** The date of a view, how fast it runs, and what of all that goes round is to stand still at speed. */
export interface Rounds {
  readonly date: ExactDate;
  readonly pace: Pace;
  /** By which paces all that goes round is shown, and how much each of them counts. All of them together count as 1. */
  readonly by: readonly PaceShare[];
  /** While time slows down into an end of the release. */
  readonly ending?: Ending;
  /**
   * How far the middle of the picture has come to what the view is about, and to each thing that this lies in, from 0 up to
   * 1. So far they stand still at speed. From further off they are like anything beside them.
   */
  readonly stands: ReadonlyMap<Id, number>;
  /** Of a ground that stands still, the date at which it is told. */
  readonly grounds: ReadonlyMap<Id, ExactDate>;
  /** Where day and night go too fast over the ground under the subject to be followed, or nearly so. */
  readonly hour?: Hour;
}

/**
 * How time slows down into an end of the release. Whatever stood still at the speed that it had before goes on standing
 * still, and comes by and by to where it is on that date. So nothing swings round while time comes to rest.
 */
export interface Ending {
  /** The date at which time comes to rest. */
  readonly date: ExactDate;
  /** How many times as fast it ran before it began to slow down. */
  readonly faster: number;
  /** How far everything has gone over from where it stands at speed to where it is on that date, from 0 up to 1. */
  readonly share: number;
}

/** The hour that a picture at speed has over a ground. */
export interface Hour {
  /** The way from the middle of the body to the lamp that gives it the most light, along the axes of the root. */
  readonly lamp: Vector;
  /** How many times that goes round over the ground in a nanosecond of the block. */
  readonly often: number;
  /** While time slows down into an end of the release: over which longitude of the ground the lamp stands on that date. */
  readonly comesOver?: number;
}

/** Everything as it is at a date. */
export function atRest(date: ExactDate): Rounds {
  return { date, pace: STILL, by: AT_REST, stands: new Map(), grounds: new Map() };
}

const AT_REST: readonly PaceShare[] = [{ pace: STILL, counts: 1 }];

/** The mean over all the paces that something is shown by. */
function byAll({ by }: Pick<Rounds, 'by'>, of: (pace: Pace) => number): number {
  const mean = by.reduce((sum, { pace, counts }) => sum + counts * of(pace), 0);
  // The shares may be short of 1 by their last digit, and what stands still has to stand.
  return mean > 1 - 1e-12 ? 1 : mean;
}

/**
 * How far something has come to a stand, from 0 up to 1, that goes round so often in each nanosecond of the block. While
 * time slows down into an end of the release, the speed that it had before counts.
 */
export function heldAt(often: number, rounds: Pick<Rounds, 'by' | 'ending'>): number {
  return byAll(rounds, (pace) => heldBy(pace, often, rounds));
}

function heldBy(pace: Pace, often: number, { ending }: Pick<Rounds, 'ending'>): number {
  return comesIn(standsStill, Math.abs(inNanoseconds(pace)) * often * (ending?.faster ?? 1));
}

/** How far the line of an orbit has become an even ring, from 0 up to 1, because something goes round on it so fast. */
export function whirls(orbit: Orbit, rounds: Pick<Rounds, 'date' | 'by'>): number {
  const often = oftenAt(orbit, rounds.date);
  return byAll(rounds, (pace) => whirlsBy(pace, often));
}

function whirlsBy(pace: Pace, often: number): number {
  return comesIn(becomesRing, Math.abs(inNanoseconds(pace)) * often);
}

/** How far something is gone itself, because only its ring shows. */
export function goneIntoRing(id: Id, orbit: Orbit, rounds: Rounds): number {
  return (1 - (rounds.stands.get(id) ?? 0)) * whirls(orbit, rounds);
}

/** How far something has come in that does so over a stretch of rounds in a second of watching. */
function comesIn({ fromRounds, toRounds }: typeof becomesRing, aSecond: number): number {
  return softly(Math.min(1, Math.max(0, (aSecond - fromRounds) / (toRounds - fromRounds))));
}

/**
 * How far something that goes round is drawn from where it comes to stand, in degrees, once it is so far on its way there:
 * from 0, where it goes round as it does, up to 1, where it stands.
 *
 * On that way it lingers there more and more, and hurries through the far side. From half of the way on it only swings to
 * and fro. So nothing jumps while the pace grows.
 */
export function settling(off: number, held: number): number {
  const angle = off / DEGREES;
  return Math.atan2((1 - held) * Math.sin(angle), (1 - held) * Math.cos(angle) + held) * DEGREES;
}

/**
 * How far something is told from where it comes to stand, in degrees, where it lies so far off at the date. `held` says how
 * far it has come to a stand at one pace.
 *
 * While the date stands and another pace comes in, it turns evenly from where the one shows it to where the other does, by
 * the shorter way. While the date runs, it might go over the far side in that time, and `settling` leads it there.
 */
export function toldOff(
  off: number,
  held: (pace: Pace) => number,
  rounds: Pick<Rounds, 'by' | 'pace'>,
): number {
  if (!isStill(rounds.pace)) return settling(off, byAll(rounds, held));
  let [told, counted] = [0, 0];
  for (const { pace, counts } of rounds.by) {
    counted += counts;
    told += (counts / counted) * asLongitude(settling(off, held(pace)) - told);
  }
  return told;
}

/** The same for the hour over a ground, which goes round so often in each nanosecond of the block. */
export function toldHour(off: number, often: number, rounds: Rounds): number {
  return toldOff(off, (pace) => heldBy(pace, often, rounds), rounds);
}

/**
 * How far something is told to have gone round on its orbit, in degrees of its time. Up is that of the thing itself.
 *
 * It stands still where the middle of what it goes round stands over its own equator. So neither of its poles is turned
 * away from the light, and it stands at the same place whatever the view is about. What has become its ring lies there as
 * well.
 */
export function goneRoundOn(circle: Axes, up: Vector, id: Id, orbit: Orbit, rounds: Rounds): number {
  const goes = degreesRound(orbit, rounds.date);
  const near = rounds.stands.get(id) ?? 0;
  const often = oftenAt(orbit, rounds.date);
  const held = (pace: Pace) => {
    // What becomes its ring comes to a stand as well, but only once little of itself is left to be seen.
    const isFaint = softly(Math.max(0, 2 * whirlsBy(pace, often) - 1));
    return heldBy(pace, often, rounds) * (near + (1 - near) * isFaint);
  };
  if (byAll(rounds, held) === 0) return goes;
  const stop = comingTo(orbit, goneAt(orbit, overEquator(circle, up)), rounds);
  return stop + toldOff(asLongitude(goes - stop), held, rounds);
}

/**
 * Where something stands still that has gone round so far at speed, in degrees. While time slows down into an end of the
 * release, it goes over from there to where it is on that date, by the shorter way.
 */
function comingTo(round: Orbit | Turn, stop: number, { ending }: Pick<Rounds, 'ending'>): number {
  return ending ? stop + ending.share * asLongitude(degreesRound(round, ending.date) - stop) : stop;
}

/** How far something has gone round where it lies toward a longitude of its orbit, in degrees of its time. */
function goneAt({ eccentricity = 0, nearest = 0 }: Orbit, longitude: number): number {
  if (eccentricity === 0) return longitude;
  const angle = (longitude - nearest) / DEGREES;
  const narrow = Math.sqrt((1 - eccentricity) * (1 + eccentricity));
  const round = Math.atan2(narrow * Math.sin(angle), Math.cos(angle) + eccentricity);
  return (round - eccentricity * Math.sin(round)) * DEGREES;
}

/**
 * Toward which longitude of its orbit something lies where the middle of that stands over its equator, on its way over to
 * the south.
 */
function overEquator([x, y]: Axes, up: Vector): number {
  const [atStart, further] = [dot(x, up), dot(y, up)];
  // A circle that lies level with the equator has the middle over that all the way round.
  return Math.hypot(atStart, further) < LEVEL ? 0 : Math.atan2(-atStart, further) * DEGREES;
}

/** Up leans less than this out of its circle, as a share of its length, where that is as good as none. */
const LEVEL = 1e-9;

/**
 * The date at which the turn of a ground is told. At speed that stands still as at its zero, and it comes to that as
 * whatever goes round does.
 */
export function dateOfTurn(rounds: Rounds, id: Id, turn: Turn): ExactDate {
  const told = rounds.grounds.get(id);
  if (told) return told;
  const often = oftenAt(turn, rounds.date);
  const held = heldAt(often, rounds);
  if (held === 0) return rounds.date;
  const stop = comingTo(turn, 0, rounds);
  const off = held < 1 ? toldHour(asLongitude(degreesRound(turn, rounds.date) - stop), often, rounds) : 0;
  return stop + off === 0 ? turn.zero : whenGone(turn, turn.zero, stop + off);
}
