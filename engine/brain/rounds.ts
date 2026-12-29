import { dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Orbit, Turn } from '../../contract/places.ts';
import { type ExactDate, inNanoseconds } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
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
 * While another pace comes in, a picture goes by both, and by each of them for a share (D-0232).
 */

const { standsStill, becomesRing, evenSky } = limits.fastTime;

const DEGREES = 180 / Math.PI;

/** The date of a view, how fast it runs, and what of all that goes round is to stand still at speed. */
export interface Rounds {
  readonly date: ExactDate;
  /** By which paces all that goes round is shown, in the order in which they came in. */
  readonly by: readonly ShownBy[];
  /** While time slows down into an end of the release. */
  readonly ending?: Ending;
  /**
   * How far the middle of the picture has come to what the view is about, and to each thing that this lies in, from 0 up to
   * 1. So far they stand still at speed. From further off they are like anything beside them.
   */
  readonly stands: ReadonlyMap<Id, number>;
  /** Of a ground that stands still, the date at which it is told. */
  readonly grounds: ReadonlyMap<Id, ExactDate>;
  /** How day and night go over the ground under the subject, while the date runs. */
  readonly day?: Day;
  /** Where they go too fast over it to be followed, or nearly so. */
  readonly hour?: Hour;
}

/** How a lamp goes round over a ground. */
export interface Day {
  /** What it goes round about, along the axes of the root. */
  readonly axis: Vector;
  /** How often it does in each nanosecond of the block. */
  readonly often: number;
}

/** One of the paces by which all that goes round is shown. */
export interface ShownBy {
  readonly pace: Pace;
  /** How much it counts beside the others. All of them together count as 1. */
  readonly counts: number;
  /** For how many nanoseconds of the block it has counted. */
  readonly lasts: number;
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
  /**
   * Over which longitude of the ground it would stand by each of the paces, if the hour went on at that. Of a pace at which
   * the hour stands still, nobody asks.
   */
  readonly over: readonly (number | undefined)[];
  /** How many times the lamp goes round over the ground in a nanosecond of the block. Westward it counts as less than 0. */
  readonly eastward: number;
  /** While time slows down into an end of the release: over which longitude of the ground the lamp stands on that date. */
  readonly comesOver?: number;
}

/** Everything as it is at a date. */
export function atRest(date: ExactDate): Rounds {
  return { date, by: AT_REST, stands: new Map(), grounds: new Map() };
}

const AT_REST: readonly ShownBy[] = [{ pace: STILL, counts: 1, lasts: 0 }];

/** The mean over all the paces that something is shown by. */
export function byAll({ by }: Pick<Rounds, 'by'>, of: (pace: Pace) => number): number {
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

/** The same at one pace alone. */
export function heldBy(pace: Pace, often: number, { ending }: Pick<Rounds, 'ending'>): number {
  return comesIn(standsStill, Math.abs(inNanoseconds(pace)) * often * (ending?.faster ?? 1));
}

/**
 * How far a picture goes by the light of a whole day over the ground in front, from 0 up to 1, and not by that of the hour.
 * No eye gets used to the dark of a night that is over in a few seconds. While time slows down into an end of the release,
 * the picture goes over to that of the hour at which it stops.
 */
export function evened({ day, ending, by }: Rounds): number {
  if (!day) return 0;
  const { fromSeconds, bySeconds } = evenSky;
  const often = day.often * (ending?.faster ?? 1);
  const even = byAll({ by }, (pace) => {
    const days = Math.abs(inNanoseconds(pace)) * often;
    return comesIn({ fromRounds: 1 / fromSeconds, toRounds: 1 / bySeconds }, days);
  });
  return even * (1 - (ending?.share ?? 0));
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
function comesIn(
  { fromRounds, toRounds }: Pick<typeof becomesRing, 'fromRounds' | 'toRounds'>,
  aSecond: number,
): number {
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
 * The same, counted on round by round where something has gone round more than once. Less than half of the way to its stand
 * it still goes all the way round, as often as the thing itself.
 */
function settlingOn(off: number, held: number): number {
  const told = settling(off, held);
  return held < 0.5 ? told + 360 * Math.round((off - told) / 360) : told;
}

/** How one of the paces tells something that goes round. */
interface ToldAt {
  /** How far it lies at the date from where it comes to stand, in degrees. */
  readonly off: number;
  readonly held: number;
  readonly counts: number;
  /** How far it has gone round since that pace came in. */
  readonly gone: number;
}

/**
 * How far something is told from where it comes to stand, in degrees, by all paces together.
 *
 * While a picture goes over from one pace to another, it is on its way from where the one shows it to where the other does.
 * It sets out by the shorter way, and keeps to that one while the thing itself goes on. So nothing turns back or hurries
 * where the thing comes to the far side in the meantime. Where one more pace comes in on that way, it sets out from where
 * those before show it together.
 */
export function toldOff(paces: readonly ToldAt[]): number {
  // It is followed round by round from where it lay when the second of them came in.
  const first = paces[1]?.gone ?? 0;
  const followed: (ToldAt & { readonly rounds: number })[] = [];
  const toldAgo = (gone: number) => {
    const all = followed.reduce((sum, { counts }) => sum + counts, 0);
    return followed.reduce((sum, { off, held, counts, rounds }) => {
      return sum + (counts / all) * (360 * rounds + settlingOn(off - gone, held));
    }, 0);
  };
  for (const pace of paces) {
    const off = first + asLongitude(pace.off - first);
    const further = followed.length === 0 ? 0 : toldAgo(pace.gone) - settlingOn(off - pace.gone, pace.held);
    followed.push({ ...pace, off, rounds: Math.round(further / 360) });
  }
  return toldAgo(0);
}

/** Over which longitude of its ground a lamp is told that comes to a stand over another one. */
export function toldOver(stands: number, { over, eastward }: Hour, rounds: Rounds): number {
  const paces = rounds.by.map(({ pace, counts, lasts }, at) => ({
    off: asLongitude((over[at] ?? stands) - stands),
    held: heldBy(pace, Math.abs(eastward), rounds),
    counts,
    gone: 360 * eastward * lasts,
  }));
  return stands + toldOff(paces);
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
  return stop + toldOff(toldAt(goes - stop, often, held, rounds));
}

/** How each of the paces tells something that lies so far off at all of them and goes round so often in a nanosecond. */
function toldAt(
  off: number,
  often: number,
  held: (pace: Pace) => number,
  { by }: Pick<Rounds, 'by'>,
): readonly ToldAt[] {
  return by.map(({ pace, counts, lasts }) => {
    return { off: asLongitude(off), held: held(pace), counts, gone: 360 * often * lasts };
  });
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
  const goes = degreesRound(turn, rounds.date) - stop;
  const off = held < 1 ? toldOff(toldAt(goes, often, (pace) => heldBy(pace, often, rounds), rounds)) : 0;
  return stop + off === 0 ? turn.zero : whenGone(turn, turn.zero, stop + off);
}
