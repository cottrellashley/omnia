import type { ShareByDate } from '../../contract/amounts.ts';
import { sineAndCosine } from '../../contract/angles.ts';
import { amountOfAll, crowdOf, fallOf } from '../../contract/crowds.ts';
import { dot } from '../../contract/directions.ts';
import { lawOf } from '../../contract/laws.ts';
import { periodsOf, type Rule } from '../../contract/members.ts';
import type { CloudOutside, Outside, SwarmOutside } from '../../contract/outside.ts';
import { radiusOf, type Spread } from '../../contract/spreads.ts';
import { compareDates, type ExactDate, spanBetween, toNanoseconds } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { shareGone } from '../../contract/time/notches.ts';
import { degreesSince } from '../../contract/turns.ts';
import type { CloudSeen, Focus, Strewn, SwarmSeen } from '../plan/plan.ts';
import { coreOf, eyeFrom, FAINTEST, GAS_SEEN, isGasOfWeb, ROOM, THINNEST, TOGETHER } from '../plan/space.ts';
import {
  cellsInSight,
  type Eye,
  firstStep,
  hasRoomFor,
  type InSight,
  membersInSight,
  timesAfter,
} from './cells.ts';
import type { Shining } from './exposure.ts';
import { sizeAt } from './fixed.ts';
import { degreesRound } from './gone-round.ts';
import type { Extent } from './perspective.ts';
import type { Here } from './round.ts';
import { type Halves, inShares } from './shares.ts';
import type { Stand } from './stand.ts';
import { eachInto, lengthOf, minus, plain, times, type Vector } from './vectors.ts';
import { GROUND_JOIN, sizeOf, softly } from './widths.ts';

/* What is strewn round the things of a picture: a great many stars, galaxies or rocks by rule, and clouds of gas and dust. */

/** A swarm, before it is said which of its cells the picture shows. */
export type Swarm = Omit<SwarmSeen, 'cells'> & {
  /** Of the gas of a web only: what the picture shows of it, once that is found. */
  readonly gas?: InSight;
};

/** All that is strewn round one thing, before it is said which of it the picture shows. */
export interface Round {
  readonly thing: Omit<Strewn, 'swarms' | 'clouds'>;
  readonly swarms: readonly Swarm[];
  readonly clouds: readonly CloudSeen[];
  /** The radius of the largest of these, and how far the eye is from the middle. */
  readonly radius: number;
  readonly away: number;
}

/** What is strewn round a thing in a picture with some perspective, wherever the picture looks. */
export function strewnRound(here: Here, stand: Stand, date: ExactDate): Round[] {
  const { eye, width, perspective } = stand;
  const { outside, fixed, out, shown, along } = here;
  const { swarms = [], clouds = [] } = outside;
  if (swarms.length + clouds.length === 0) return [];
  // What the picture lies in is all round the eye, so it never stands in the way.
  const isInside = along !== undefined && here.width < GROUND_JOIN * sizeOf(outside);
  const strength = out * (isInside ? 1 : shown);
  const grown = grownTo(outside, date);
  const part = (part: SwarmOutside | CloudOutside, at: number) => ({
    part: at,
    radius: (radiusOf(part.spread) * grown) / width,
    arms: armsRound(part.spread, date),
    there: isThere(date, part.life ?? outside.life) ? shareThere(part.there, date) : 0,
  });
  const seen = {
    swarms: swarms.map((rule, at) => {
      const seen = { ...part(rule, at), rule, rounds: roundsAt(rule, date), ...focusOn(rule, grown, stand) };
      const left = leftOf(rule, width / grown);
      // Threads with every other wisp missing would be no threads. So where a part of a gas is there, all of it is faint.
      if (isGasOfWeb(rule)) return { ...seen, there: Math.ceil(seen.there), left: left * seen.there };
      return { ...seen, left };
    }),
    clouds: clouds.map((rule, at) => ({ ...part(rule, at), rule })),
  };
  const there = {
    swarms: seen.swarms.filter(({ there, left }) => there > 0 && left > GONE),
    clouds: seen.clouds.filter(({ there }) => there > 0),
  };
  const radius = Math.max(0, ...[...there.swarms, ...there.clouds].map(({ radius }) => radius));
  if (strength === 0 || radius === 0) return [];
  const [x, y, z] = eachInto(eye, fixed.axes).map(plain) as [Vector, Vector, Vector];
  const at = inShares(here.at, width);
  const away = lengthOf([at[0], at[1], at[2] - 1 / perspective]);
  return [{ thing: { of: outside.id, at, axes: [x, y, z], strength }, ...there, radius, away }];
}

/** How large a thing is at a date, against how large it is once it has come to the last of its sizes. */
function grownTo(thing: Outside, date: ExactDate): number {
  const last = thing.growth?.sizes.at(-1);
  return last ? sizeAt(thing, date) / last.metres : 1;
}

/**
 * How deep a picture looks into a swarm. A web shows its threads only where the picture looks through few of them, so all
 * that shows lies about as deep as the middle.
 */
function focusOn(
  rule: SwarmSeen['rule'],
  grown: number,
  { width, perspective }: Extent,
): Pick<SwarmSeen, 'faintest' | 'focus'> {
  const { spread } = rule;
  if (!('web' in spread)) return { faintest: FAINTEST.star };
  const { voids } = spread.web;
  const deep = (DEEP.voids * voids * grown) / width + DEEP.widths;
  return { faintest: FAINTEST.inWeb, focus: { away: 1 / perspective, deep } };
}

/**
 * The share of its light that is left of what stands for many smaller things, while those come near, and of the gas of a
 * web, while the picture comes to show no more than a part of one empty place.
 */
function leftOf(rule: SwarmSeen['rule'], width: number): number {
  const { spread, each } = rule;
  if (isGasOfWeb(rule) && 'web' in spread)
    return 1 / (1 + (spread.web.voids / (HALF_LEFT.voids * width)) ** 4);
  if (!each.radius || each.is !== 'crowd') return 1;
  return 1 / (1 + (Math.sqrt(each.radius.least * each.radius.most) / (HALF_LEFT.crowd * width)) ** 4);
}

/** What has no more than this left of its light is not there for a picture. */
const GONE = 1e-6;

/** Half of it is left when a crowd has a radius of this share of the width, and when an empty place is so many widths wide. */
const HALF_LEFT = { crowd: 1 / 300, voids: 1.6 } as const;

/** So deep a picture looks into a web: so many empty places, and so many widths besides. */
const DEEP = { voids: 0.6, widths: 0.012 } as const;

/** The share of a swarm or a cloud that is there. It goes evenly from each of the dates to the next. */
export function shareThere(keys: readonly ShareByDate[] | undefined, date: ExactDate): number {
  if (!keys) return 1;
  const after = keys.findIndex((key) => key.date && compareDates(key.date.date, date) > 0);
  const [before, next] = [keys[after < 0 ? keys.length - 1 : after - 1], keys[after]];
  if (!before || !next) return (before ?? next)?.share ?? 1;
  // Before the first that has a date, all is as it was from the start.
  if (!before.date || !next.date) return before.share;
  return before.share + (next.share - before.share) * shareGone(before.date.date, next.date.date, date);
}

function armsRound(spread: Spread, date: ExactDate): number {
  const arms = 'disc' in spread && spread.disc.arms;
  return arms ? degreesRound(arms.turn, date) : 0;
}

/** The day from which the rounds of a swarm are counted. */
const DAY_0: ExactDate = { day: 0, nanoseconds: 0 };

/** How far each band of a swarm has gone round since day 0 of the calendar, in degrees. */
function roundsAt(rule: Rule, date: ExactDate): readonly number[] {
  const periods = periodsIn(rule);
  if (periods.length === 0) return [0];
  const since = toNanoseconds(spanBetween(DAY_0, date));
  return periods.map((period) => degreesSince(since, period));
}

/** What follows from a rule alone is worked out once, and kept for as long as the page that holds the rule. */
function onceForEach<From extends object, To>(work: (from: From) => To): (from: From) => To {
  const known = new WeakMap<From, { readonly is: To }>();
  return (from) => {
    const found = known.get(from) ?? { is: work(from) };
    known.set(from, found);
    return found.is;
  };
}

const periodsIn = onceForEach(periodsOf);
const lawIn = onceForEach((spread: Spread) => lawOf(spread));

/** What the members of a swarm give, and what all of them give together. */
const lightIn = onceForEach((rule: Rule) => {
  const { light } = rule.each;
  if (!light) return undefined;
  const members = fallOf(light.watts, crowdOf(rule));
  return { members, watts: amountOfAll(members) };
});

/**
 * The gas of a web in a picture: the cells of its wisps, which share of all the room on the chip they take, and how much of
 * the gas is drawn.
 */
export interface GasSeen {
  readonly inSight: InSight;
  readonly room: number;
  readonly comes: number;
}

/**
 * The gas of a web comes in as a view grows narrow enough to hold few of its empty places. None of it is drawn while it
 * would take the first of these shares of the room on the chip, and all from the second down. Where there is a coarser one
 * in the same threads, that one stands in for longer, and more room is left for the galaxies.
 */
const GAS_ROOM = { alone: { none: 0.5, all: 0.3 }, finer: { none: 0.3, all: 0.18 } } as const;

/**
 * The gas of all webs that a picture shows. How bright that is, and how bright all else, goes by the room that it takes. So
 * it is found first.
 *
 * Two that lie in the same threads tell of one gas, in many small wisps and in fewer large ones. The finer one is drawn
 * while there is room for it, and hands over to the other.
 */
export function gasIn(all: readonly Round[], extent: Extent, halves: Halves): ReadonlyMap<Swarm, GasSeen> {
  const { width, perspective } = extent;
  const found = new Map<Swarm, GasSeen>();
  /** How much each web has left for a coarser gas than those that were found. */
  const left = new Map<string, number>();
  const gases = all.flatMap(({ thing, swarms }) => {
    return swarms.flatMap((swarm) => {
      const { seed, spread } = swarm.rule;
      return isGasOfWeb(swarm.rule)
        ? [{ thing, swarm, threads: JSON.stringify([thing.of, seed, spread]) }]
        : [];
    });
  });
  gases.sort((a, b) => b.swarm.rule.count - a.swarm.rule.count);
  for (const { thing, swarm, threads } of gases) {
    const { rule, rounds, radius, focus } = swarm;
    const open = left.get(threads) ?? 1;
    const isFiner = gases.some((one) => one.threads === threads && one.swarm.rule.count < rule.count);
    const { none, all } = GAS_ROOM[isFiner ? 'finer' : 'alone'];
    if (open === 0 || roomAtLeast(swarm, perspective, halves) >= none) continue;
    const from = seenFrom({ ...swarm, faintest: leastOfGas(swarm, extent, 1) }, width, 1);
    const eye = eyeOn(thing, radius, halves, perspective, focus);
    const inSight = cellsInSight(
      rule,
      rounds.map((degrees) => eyeOnBand(eye, degrees)),
      from,
    );
    const room = inSight.left(0).lots / ROOM.eighths;
    const comes = softly(Math.min(1, Math.max(0, (none - room) / (none - all))));
    found.set(swarm, { inSight, room, comes: comes * open });
    left.set(threads, open * (1 - comes));
  }
  return found;
}

/** The gas of a web takes no less than this of the room on the chip. Whole cells of it are laid out, and so more is needed. */
function roomAtLeast({ rule, radius, focus }: Swarm, perspective: number, [aside, up]: Halves): number {
  if (!focus) return 0;
  const wide = 2 * focus.away * perspective;
  const sides = [wide * aside, wide * up, 2 * focus.deep];
  const share = sides.reduce((all, side) => all * Math.min(2, side / radius), 1);
  return (3 * rule.count * share) / (4 * Math.PI) / (ROOM.eighths * TOGETHER);
}

/** What a gas has that would take more room than there is for any. */
const NO_ROOM = { room: 1, comes: 0 } as const;

/** What shines of all that is strewn round some things, as the exposure counts it, and by what it is the light of. */
export function shiningIn(
  all: readonly Round[],
  { width, perspective }: Extent,
  gases: ReadonlyMap<Swarm, GasSeen>,
): ReadonlyMap<Swarm | CloudSeen, Shining> {
  const shining = all.flatMap(({ thing, swarms, clouds }) => {
    const lies = ({ rule, radius, there }: Swarm | CloudSeen) => ({
      law: lawIn(rule.spread),
      radius: radius * width,
      eye: eyeFrom(thing.axes, thing.at, radius, perspective),
      there,
      strength: thing.strength,
    });
    return [
      ...swarms.map((swarm) => {
        const [light, { focus, radius }] = [lightIn(swarm.rule), swarm];
        const inFocus = focus && {
          focus: { away: focus.away / radius, deep: focus.deep / radius },
          beside: besideOf(swarm.rule.spread),
        };
        const gas = isGasOfWeb(swarm.rule) && { gas: gases.get(swarm) ?? NO_ROOM };
        return [swarm, light && { ...lies(swarm), ...light, ...inFocus, left: swarm.left, ...gas }] as const;
      }),
      ...clouds.map((cloud) => {
        const { light } = cloud.rule;
        return [cloud, light && { ...lies(cloud), watts: light.watts, left: 1 }] as const;
      }),
    ];
  });
  return new Map(shining.flatMap(([of, light]) => (light ? [[of, light]] : [])));
}

/**
 * How far beside a picture the members of a web have to be looked for, as a share of its radius: as far as they stray from
 * where they start out, and half of the cell that they start in.
 */
function besideOf(spread: Spread): number {
  return 'web' in spread ? (1.2 * spread.web.voids) / spread.web.radius : 0;
}

/** A picture takes in a little more than it shows, so that the glare of a point beside it still reaches in. */
const MARGIN = 1.03;

/** How the eye sees what is strewn round a thing, along the axes of that. */
function eyeOn(
  { axes, at }: Pick<Strewn, 'axes' | 'at'>,
  radius: number,
  [aside, up]: Halves,
  perspective: number,
  focus?: Focus,
): Eye {
  const along = (side: 0 | 1 | 2): Vector => [axes[0][side], axes[1][side], axes[2][side]];
  const [right, above, back] = [along(0), along(1), along(2)];
  const side = (way: Vector, half: number): Vector => {
    const inward = minus(way, times(half * MARGIN * perspective, back));
    return times(1 / lengthOf(inward), inward);
  };
  return {
    at: eyeFrom(axes, at, radius, perspective),
    sides: [
      side(right, aside),
      side(times(-1, right), aside),
      side(above, up),
      side(times(-1, above), up),
      times(-1, back),
    ],
    ...(focus && { focus: { away: focus.away / radius, deep: focus.deep / radius, way: times(-1, back) } }),
  };
}

/** The same eye, for members that have gone round eastward by so many degrees. */
function eyeOnBand(eye: Eye, degrees: number): Eye {
  if (degrees === 0) return eye;
  const [sine, cosine] = sineAndCosine(degrees);
  const turned = ([x, y, z]: Vector): Vector => [x * cosine + y * sine, y * cosine - x * sine, z];
  const { at, sides, focus } = eye;
  return {
    at: turned(at),
    sides: sides.map(turned),
    ...(focus && { focus: { ...focus, way: turned(focus.way) } }),
  };
}

/** Whether the picture shows any part of the ball with radius 1 round the middle. */
function isInSight({ at, sides }: Eye): boolean {
  return sides.every((side) => dot(at, side) < 1);
}

/**
 * All of it that the picture shows, with every cell of which it shows anything. The farthest comes first. Where there is
 * more than the chip has room for, the smallest are left out, and the faintest members.
 */
export function strewnIn(
  all: readonly Round[],
  extent: Extent,
  exposure: number,
  halves: Halves,
  /** How bright a swarm is drawn, and how many times brighter than elsewhere its members have to be to be looked for. */
  light: (swarm: Swarm) => { readonly times: number; readonly held: number },
  gases: ReadonlyMap<Swarm, GasSeen>,
): readonly Strewn[] {
  const { perspective } = extent;
  const inPicture = all.filter(({ thing, radius }) => isInSight(eyeOn(thing, radius, halves, perspective)));
  const kept = withinRoom(inPicture).sort((a, b) => b.away - a.away);
  const sought = kept.map((round) => {
    const swarms = round.swarms.map((swarm) => {
      const { times, held } = light(swarm);
      const seen = { ...swarm, left: swarm.left * times, faintest: swarm.faintest * held };
      if (!isGasOfWeb(swarm.rule)) return seen;
      const gas = seen.left > 0 ? gases.get(swarm)?.inSight : undefined;
      return { ...seen, faintest: leastOfGas(seen, extent, exposure), ...(gas && { gas }) };
    });
    return { ...round, swarms };
  });
  return withCells(sought, extent, exposure, halves);
}

/** The least light that a wisp of gas needs to be seen, by how bright one is in the middle of the picture. */
function leastOfGas({ rule, left }: Swarm, { width, perspective }: Extent, exposure: number): number {
  const watts = rule.each.light?.watts.least ?? 0;
  return (GAS_SEEN * exposure * left * watts * perspective ** 2) / (4 * Math.PI * width * width);
}

/** Those that there is room for on the chip, from the one that looks the largest on. */
function withinRoom(all: readonly Round[]): Round[] {
  const room = { ...ROOM } as Record<keyof typeof ROOM, number>;
  return all
    .toSorted((a, b) => a.away / a.radius - b.away / b.radius)
    .filter(({ swarms, clouds }) => {
      const needs = {
        things: 1,
        matters: swarms.length + clouds.length,
        swarms: swarms.length,
        bands: swarms.reduce((sum, { rounds }) => sum + rounds.length, 0),
      };
      const names = Object.keys(needs) as (keyof typeof needs)[];
      if (names.some((name) => room[name] < needs[name])) return false;
      for (const name of names) room[name] -= needs[name];
      return true;
    });
}

/**
 * The same with every cell of which the picture shows anything. Where that is more than the chip has room for, the
 * faintest members are left out: just so many that the others fit. So as a view moves, they go out one by one.
 */
function withCells(
  all: readonly Round[],
  { width, perspective }: Extent,
  exposure: number,
  halves: Halves,
): readonly Strewn[] {
  const sought = all.map(({ thing, swarms }) => {
    return swarms.map(({ gas, ...swarm }): Sought => {
      const { rule, radius, rounds, focus } = swarm;
      const drawn = swarm.there * thing.strength;
      const from = seenFrom(swarm, width, exposure);
      if (isGasOfWeb(rule)) return { swarm, drawn, from, ...(gas && { inSight: gas }) };
      const isLeftOut = swarm.faintest > NONE_LEFT || isTooThin(swarm, { width, perspective }, exposure);
      if (!rule.each.light || isLeftOut) return { swarm, drawn, from };
      const eye = eyeOn(thing, radius, halves, perspective, focus);
      const eyes = rounds.map((degrees) => eyeOnBand(eye, degrees));
      return { swarm, drawn, from, inSight: cellsInSight(rule, eyes, from) };
    });
  });
  const most = Math.max(0, ...sought.flat().map(({ drawn, inSight }) => (inSight ? drawn : 0)));
  /** What is hardly there beside others gives way first. Its members have to be brighter by so many more steps. */
  const own = ({ swarm, drawn }: Sought, steps: number) => {
    // The gas of a web has room of its own. All of it is about as bright, so with a little less room none would be left.
    return steps === 0 || isGasOfWeb(swarm.rule) ? 0 : steps * (most / drawn);
  };
  const steps = firstStep((steps) => {
    const left = sought.flat().flatMap((one) => one.inSight?.left(own(one, steps)) ?? []);
    const cells = left.reduce((sum, one) => sum + one.cells, 0);
    const lots = left.reduce((sum, one) => sum + one.lots, 0);
    return hasRoomFor({ cells, lots });
  });
  return all.map(({ thing, clouds }, one): Strewn => {
    const swarms = (sought[one] ?? []).map((swarmSought): SwarmSeen => {
      const { swarm, from, inSight } = swarmSought;
      const times = Math.min(MOST_CUT, timesAfter(own(swarmSought, steps)));
      const cells = inSight ? membersInSight(swarm.rule, inSight.near, from / Math.sqrt(times)) : [];
      return { ...swarm, faintest: swarm.faintest * times, cells };
    });
    return { ...thing, swarms, clouds };
  });
}

/** What a picture looks for of a swarm. */
interface Sought {
  readonly swarm: Swarm;
  /** How much of it is there, and how strongly it is drawn. */
  readonly drawn: number;
  /** How far away a member is seen that gives one watt, in shares of the radius. */
  readonly from: number;
  /** What the picture shows of it, unless nobody could see any of it. */
  readonly inSight?: InSight;
}

/** A swarm is left out whose faintest members would have to be so bright. A picture may show one of them, if any. */
const NONE_LEFT = 500;

/** Nothing is left of a swarm whose faintest members have to be so many times brighter. */
const MOST_CUT = 1e12;

/**
 * Whether the light of each member is shared out over so much that nobody could see any. Once it has a size, the nearer
 * one comes, the more of its light arrives and the more pixels share that, so its distance does not count.
 */
function isTooThin(
  { rule, left, radius: far }: Swarm,
  { width, perspective }: Extent,
  exposure: number,
): boolean {
  const { light, radius } = rule.each;
  if (!light || !radius || left === 1) return false;
  const grown = (far * width) / radiusOf(rule.spread);
  const most = Math.max(light.watts.most / radius.most ** 2, light.watts.least / radius.least ** 2);
  return (exposure * left * most * (perspective * CORE) ** 2) / (Math.PI * grown ** 2) < THINNEST;
}

/** The share of the short side of a picture that the core of a point takes. */
const CORE = coreOf(720) / 720;

/** How far away a member is still seen that gives one watt, in radii of its swarm. */
function seenFrom(
  { radius, faintest, left }: Pick<SwarmSeen, 'radius' | 'faintest' | 'left'>,
  width: number,
  exposure: number,
): number {
  return Math.sqrt((exposure * left) / (4 * Math.PI * faintest)) / (radius * width);
}
