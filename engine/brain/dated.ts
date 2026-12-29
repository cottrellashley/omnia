import { cross, dot } from '../../contract/directions.ts';
import type { GroundByDate } from '../../contract/ground-by-date.ts';
import type { Id } from '../../contract/names.ts';
import type { Orbit } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Globe, GroundAtDate, Lamp, Spot } from '../plan/plan.ts';
import { heightAt, shareThere } from './by-date.ts';
import { oftenAt } from './gone-round.ts';
import type { Here } from './round.ts';
import { heldAt } from './rounds.ts';
import type { Stand } from './stand.ts';
import { into, lengthOf, minus, NO_WAY, times, type Vector } from './vectors.ts';

/*
 * What the ground of a globe is like at a date: how its lamp stands over it, and how much of what comes and goes is there.
 *
 * Snow, ice and leaves follow the season. A season comes from nothing but the way to the lamp: how high it stands over the
 * equator. That height goes up and down as a wave while the body goes round. So a picture is told where the wave is, and
 * where it was a quarter of a round before. Any time in between follows from the two.
 *
 * Where the rounds pass so fast that the body stands still on its circle (D-0190), no season would be the right one. There
 * the ground looks as it does over the whole of a round, and `evened` says how far it has come to that.
 */

/** Says of a globe with a picture of its ground what that is like at the date. */
export function atItsDate(
  globe: Globe,
  lamps: readonly Lamp[],
  things: ReadonlyMap<Id, Here>,
  stand: Stand,
): Globe {
  const { picture, of, axes } = globe;
  const here = things.get(of);
  if (!picture || !here) return globe;
  const { date } = stand.rounds;
  const told = here.outside.maps.find(({ name }) => name === picture.map)?.picture ?? {};
  const lamp = brightestOver(here, lamps, things);
  const to = lamp ? wayTo(here, lamp) : NO_WAY;
  return {
    ...globe,
    dated: {
      lamp: axes.map((axis) => dot(axis, to)) as unknown as Spot,
      ...seasonOf(here, lamp, to, things, stand),
      ...grownBy(told, date),
    },
  };
}

/** How much of what comes and goes over many years is there at a date. */
function grownBy(
  { lamps, ice, sea }: GroundByDate,
  date: ExactDate,
): Pick<GroundAtDate, 'lit' | 'ice' | 'sea'> {
  return { lit: shareThere(lamps, date), ice: ice ? shareThere(ice, date) : 0, sea: heightAt(sea, date) };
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
): Pick<GroundAtDate, 'season' | 'evened'> {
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
