import { cross, dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Orbit } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Lamp } from '../plan/plan.ts';
import { ballAt, lightOf } from './balls.ts';
import { fixedAlong } from './fixed.ts';
import { oftenAt } from './gone-round.ts';
import type { Here } from './round.ts';
import { heldAt } from './rounds.ts';
import type { Stand } from './stand.ts';
import type { Way } from './tree.ts';
import { into, lengthOf, minus, NO_WAY, times, type Vector } from './vectors.ts';

/*
 * The season of a body. It comes from nothing but the way to its lamp: how high that stands over the equator. The height goes
 * up and down as a wave while the body goes round. So a picture is told where the wave is, and where it was a quarter of a
 * round before. Any time in between follows from the two.
 *
 * Where the rounds pass so fast that the body stands still on its circle (D-0190), no season would be the right one. There
 * the ground looks as it does over the whole of a round, and `evened` says how far it has come to that.
 */

export interface Season {
  /** The way to the lamp that gives the body the most light, as the eye sees it. It is 1 long, or 0 without a lamp. */
  readonly lamp: Vector;
  /** The sine of how high that lamp stands over the equator, to the north, and that of a quarter of its round before. */
  readonly season: readonly [now: number, before: number];
  /** How far the rounds pass too fast to be followed: from 0, where each has its seasons, up to 1, where all are as one. */
  readonly evened: number;
}

/** The season of a body, by the lamps of its picture. */
export function seasonOver(
  here: Here,
  lamps: readonly Lamp[],
  things: ReadonlyMap<Id, Here>,
  stand: Stand,
): Season {
  const lamp = brightestOver(here, lamps, things);
  const to = lamp ? wayTo(here, lamp) : NO_WAY;
  return { lamp: to, ...seasonOf(here, lamp, to, things, stand) };
}

/** The lamp of a picture that gives a body the most light. No body is its own. */
function brightestOver(here: Here, lamps: readonly Lamp[], things: ReadonlyMap<Id, Here>): Here | undefined {
  const others = lamps.flatMap(({ thing, watts }) => {
    const lamp = things.get(thing);
    return !lamp || lamp === here ? [] : [{ lamp, bright: watts / lengthOf(minus(lamp.at, here.at)) ** 2 }];
  });
  const [first, ...rest] = others;
  return first && rest.reduce((best, one) => (one.bright > best.bright ? one : best), first).lamp;
}

function wayTo(from: Here, to: Here): Vector {
  const way = minus(to.at, from.at);
  return times(1 / lengthOf(way), way);
}

const NO_SEASON = { season: [0, 0], evened: 0 } as const;

function seasonOf(
  here: Here,
  lamp: Here | undefined,
  to: Vector,
  things: ReadonlyMap<Id, Here>,
  { eye, rounds }: Stand,
): Omit<Season, 'lamp'> {
  if (!lamp) return NO_SEASON;
  const up = into(eye, here.fixed.axes[2]);
  const now = dot(up, to);
  const round = roundUnder(here, lamp, things);
  // A body that goes round no lamp has one season for ever.
  if (!round) return { season: [now, now], evened: 0 };
  // The way to the lamp goes round about the same pole as the body does, so a quarter before it lay so far behind.
  const before = -dot(up, cross(into(eye, round.pole), to));
  // While time slows down into an end of the release, the season of that date comes by and by, as the lamp goes there.
  const isOff = 1 - (rounds.ending?.share ?? 0);
  return { season: [now, before], evened: isOff * heldAt(oftenAt(round.orbit, rounds.date), rounds) };
}

/**
 * The sine of the highest that the lamp ever stands over the equator of a body, by the records on the way to it alone. So it
 * is the same in every picture, at every hour of every year. A moon goes round with its planet, and that goes round the
 * lamp. Nothing is said of a body that goes round no lamp.
 */
export function highestOver(way: Way, date: ExactDate): number | undefined {
  const fixed = fixedAlong(way);
  let round = way.length - 1;
  for (let on = way[round - 1]; on; on = way[round - 1]) {
    const ball = ballAt(on, date);
    if (!ball || lightOf(ball)) break;
    round -= 1;
  }
  const [body, goesRound] = [fixed.at(-1), fixed[round]?.circle];
  return body && goesRound && lengthOf(cross(body.axes[2], goesRound[2]));
}

/**
 * The round that makes the lamp of a body go up and down over it. A moon has the seasons of its planet, so this is the round
 * of whatever holds it and lies beside the lamp. Where that keeps still, it is the round of the lamp.
 */
function roundUnder(
  here: Here,
  lamp: Here,
  things: ReadonlyMap<Id, Here>,
): { readonly orbit: Orbit; readonly pole: Vector } | undefined {
  for (let one: Here | undefined = here; one; ) {
    const { parent }: Here['outside'] = one.outside;
    if (parent === undefined) return undefined;
    if (parent === lamp.outside.id || parent === lamp.outside.parent) return roundOn(one) ?? roundOn(lamp);
    one = things.get(parent);
  }
  return undefined;
}

function roundOn({ outside: { place }, fixed: { circle } }: Here) {
  return place && 'orbit' in place && circle ? { orbit: place.orbit, pole: circle[2] } : undefined;
}
