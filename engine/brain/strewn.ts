import type { ShareByDate } from '../../contract/amounts.ts';
import { sineAndCosine } from '../../contract/angles.ts';
import { amountOfAll, crowdOf, fallOf } from '../../contract/crowds.ts';
import { dot } from '../../contract/directions.ts';
import { HIGHEST, lawOf } from '../../contract/laws.ts';
import { periodsOf, type Rule } from '../../contract/members.ts';
import type { Id } from '../../contract/names.ts';
import type { CloudOutside, Outside, SwarmOutside } from '../../contract/outside.ts';
import { radiusOf, type Spread } from '../../contract/spreads.ts';
import { compareDates, type ExactDate, spanBetween, toNanoseconds } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { degreesSince } from '../../contract/turns.ts';
import { areCrowdsRound } from '../plan/crowds.ts';
import type { CloudSeen, Focus, Strewn, SwarmSeen } from '../plan/plan.ts';
import { coreOf, eyeFrom, FAINTEST, ROOM, THINNEST } from '../plan/space.ts';
import { shareThere } from './by-date.ts';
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
import { fieldAt } from './fields.ts';
import { sizeAt } from './fixed.ts';
import { gasSeen } from './gas.ts';
import { degreesRound } from './gone-round.ts';
import type { Extent } from './perspective.ts';
import type { Here } from './round.ts';
import { countsFrom, type Halves, inShares } from './shares.ts';
import type { Stand } from './stand.ts';
import { eachInto, lengthOf, minus, plain, times, type Vector } from './vectors.ts';
import { GROUND_JOIN, sizeOf } from './widths.ts';

/* What is strewn round the things of a picture: a great many stars, galaxies or rocks by rule, and clouds of gas and dust. */

/** A swarm, before it is said which of its cells the picture shows. */
export type Swarm = Omit<SwarmSeen, 'cells'>;

/** A cloud, before it is said with how much of its light it is drawn. */
export type Cloud = Omit<CloudSeen, 'lit' | 'rule'> & { readonly rule: CloudOutside };

/** All that is strewn round one thing, before it is said which of it the picture shows. */
export interface Round {
  readonly thing: Omit<Strewn, 'swarms' | 'clouds'>;
  readonly swarms: readonly Swarm[];
  readonly clouds: readonly Cloud[];
  /** Radius used to rank things for the available room, in widths of the picture. */
  readonly radius: number;
  /** Radius of a ball that holds all the members, including the height of each disc. */
  readonly reach: number;
  /** Distance from the eye to the middle. */
  readonly away: number;
}

/** Where the middle of a thing lies in a picture, and along which axes whatever is strewn round it does. */
export function liesAt(
  { at, fixed }: Here,
  { eye, width, perspective }: Stand,
): Pick<Strewn, 'at' | 'axes'> & {
  /** How far the eye is from there. */
  readonly away: number;
} {
  const [x, y, z] = eachInto(eye, fixed.axes).map(plain) as [Vector, Vector, Vector];
  const seenAt = inShares(at, width);
  const away = lengthOf([seenAt[0], seenAt[1], seenAt[2] - 1 / perspective]);
  return { at: seenAt, axes: [x, y, z], away };
}

/** What is strewn round a thing in a picture with some perspective, wherever the picture looks. So much of it is drawn. */
export function strewnRound(here: Here, stand: Stand, date: ExactDate, share = 1): Round[] {
  const { width } = stand;
  const { outside, out, shown, alive, along } = here;
  const { swarms = [], clouds = [] } = outside;
  if (swarms.length + clouds.length === 0) return [];
  // What the picture lies in is all round the eye, so it never stands in the way.
  const isInside = along !== undefined && here.width < GROUND_JOIN * sizeOf(outside);
  const strength = out * (isInside ? 1 : shown) * alive * share;
  const grown = grownTo(outside, date);
  const part = (part: SwarmOutside | CloudOutside, at: number) => ({
    part: at,
    radius: (radiusOf(part.spread) * grown) / width,
    arms: armsRound(part.spread, date),
    ...('web' in part.spread &&
      part.spread.web.gathering && {
        gathering: shareThere(part.spread.web.gathering, date),
      }),
    there: isThere(date, part.life ?? outside.life) ? shareThere(part.there, date) : 0,
  });
  const seen = {
    swarms: swarms.map((rule, at) => ({
      ...part(rule, at),
      rule,
      rounds: roundsAt(rule, date),
      ...focusOn(rule, grown, stand),
      left: leftOf(rule, width / grown),
    })),
    clouds: clouds.map((rule, at) => {
      const web = gasSeen(rule, grown, stand);
      return {
        ...part(rule, at),
        rule,
        ...(web && { web }),
        ...(rule.assembly && { assembly: shareThere(rule.assembly, date) }),
        ...(rule.field && { field: fieldAt(rule.field, date) }),
      };
    }),
  };
  const there = {
    // What gives no light is drawn as a ring, if at all, and takes no room here.
    swarms: seen.swarms.filter(({ rule, there, left }) => rule.each.light && there > 0 && left > GONE),
    // The gas of a web is named even where none of it shows, because the chip takes a while to make its threads ready.
    clouds: noBrighterThanOne(seen.clouds.filter(({ there, web }) => web !== undefined || there > 0)),
  };
  let [radius, reach] = [0, 0];
  for (const part of [...there.swarms, ...there.clouds]) {
    radius = Math.max(radius, part.radius);
    if ('disc' in part.rule.spread) reach = Math.max(reach, part.radius * enclosing(part.rule.spread));
  }
  if (strength === 0 || radius === 0) return [];
  const { away, ...lies } = liesAt(here, stand);
  return [
    { thing: { of: outside.id, ...lies, strength }, ...there, radius, reach: Math.max(radius, reach), away },
  ];
}

/** While the gas of one web hands over to that of the next, both together are no brighter than one. */
function noBrighterThanOne(clouds: readonly Cloud[]): readonly Cloud[] {
  const all = clouds.reduce((sum, { there, web }) => sum + there * (web?.glows ?? 0), 0);
  if (all <= 1) return clouds;
  return clouds.map((cloud) => {
    return cloud.web ? { ...cloud, web: { ...cloud.web, glows: cloud.web.glows / all } } : cloud;
  });
}

/** How large a thing is at a date, against how large it is once it has come to the last of its sizes. */
export function grownTo(thing: Outside, date: ExactDate): number {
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
  if (!('web' in spread)) return { faintest: FAINTEST };
  const { voids } = spread.web;
  const deep = (DEEP.voids * voids * grown) / width + DEEP.widths;
  return { faintest: FAINTEST, focus: { away: 1 / perspective, deep } };
}

/** The share of its light that is left of what stands for many smaller things, while those come near. */
function leftOf(rule: SwarmSeen['rule'], width: number): number {
  const { is, radius } = rule.each;
  if (!radius || is !== 'crowd') return 1;
  const power = areCrowdsRound(rule) ? MELTS.roundOne : MELTS.inWeb;
  return 1 / (1 + (Math.sqrt(radius.least * radius.most) / (HALF_LEFT * width)) ** power);
}

/** What has no more than this left of its light is not there for a picture. */
const GONE = 1e-6;

/** Half of it is left when one of them has a radius of this share of the width. */
const HALF_LEFT = 1 / 300;

/**
 * How fast it melts: by which power of the width its light goes down. In a web it is gone within one doubling, before the
 * crowds of the next web fill the picture. Round one thing it goes as slowly as it came. There a crowd gets four times as
 * bright while the picture gets half as wide, and with this power then four times as faint.
 */
const MELTS = { inWeb: 8, roundOne: 4 } as const;

/** So deep a picture looks into a web: so many empty places, and so many widths besides. */
const DEEP = { voids: 0.6, widths: 0.012 } as const;

/** Whether less and less of a cloud is there at a date. Where nothing changes, it goes by what changed last. */
function isGoing(keys: readonly ShareByDate[] = [], date: ExactDate): boolean {
  const after = keys.findIndex((key) => key.date && compareDates(key.date.date, date) > 0);
  const upTo = after < 0 ? keys : keys.slice(0, after + 1);
  const steps = upTo.slice(1).map(({ share }, before) => share - (upTo[before] as ShareByDate).share);
  return (steps.findLast((step) => step !== 0) ?? 0) < 0;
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
export function onceForEach<From extends object, To>(work: (from: From) => To): (from: From) => To {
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
export const lightIn = onceForEach((rule: Rule) => {
  const { light } = rule.each;
  if (!light) return undefined;
  const members = fallOf(light.watts, crowdOf(rule));
  return { members, watts: amountOfAll(members) };
});

/**
 * What shines of all that is strewn round some things, as the exposure counts it, and by what it is the light of. Crowds
 * round one thing, such as the rubble between two planets, are no light that an eye gets used to. So a picture goes by its
 * stars, and stays as bright as it is while such a crowd comes and goes.
 */
export function shiningIn(
  all: readonly Round[],
  { width, perspective }: Extent,
  halves: Halves,
  date: ExactDate,
): ReadonlyMap<Swarm | Cloud, Shining> {
  const shining = all.flatMap(({ thing, swarms, clouds, reach }) => {
    const strength = thing.strength * countsFrom(thing.at, reach, halves, perspective);
    const lies = ({ rule, radius, there }: Swarm | Cloud) => ({
      of: thing.of,
      law: lawIn(rule.spread),
      radius: radius * width,
      eye: eyeFrom(thing.axes, thing.at, radius, perspective),
      there,
      strength,
    });
    return [
      ...swarms.map((swarm) => {
        const { focus, radius } = swarm;
        const light = areCrowdsRound(swarm.rule) ? undefined : lightIn(swarm.rule);
        const inFocus = focus && {
          focus: { away: focus.away / radius, deep: focus.deep / radius },
          beside: besideOf(swarm.rule.spread),
        };
        return [swarm, light && { ...lies(swarm), ...light, ...inFocus, left: swarm.left }] as const;
      }),
      ...clouds.map((cloud) => {
        // The gas of a web is drawn as bright as looks well, and changes the brightness of nothing else.
        const light = cloud.web ? undefined : cloud.rule.light;
        const goes = isGoing(cloud.rule.there, date);
        return [cloud, light && { ...lies(cloud), goes, watts: light.watts, left: 1 }] as const;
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

/** Radius for counting light, in radii of the spread. The members keep their own scale. */
const enclosing = onceForEach((spread: Spread) => {
  const law = lawIn(spread);
  return law.sort === 'disc' ? Math.hypot(1, HIGHEST * law.high) : 1;
});

/** Beyond the usual ball, test each disc as a cylinder. Its height adds nothing to its width in the plane. */
function isInSight({ at, sides }: Eye, { swarms, clouds, radius, reach }: Round): boolean {
  let beyond = false;
  for (const side of sides) {
    const distance = dot(at, side);
    if (distance < 1) continue;
    if (distance * radius >= reach) return false;
    beyond = true;
  }
  if (!beyond) return true;
  const shows = (part: Swarm | Cloud) => {
    const law = lawIn(part.rule.spread);
    if (law.sort !== 'disc') return false;
    const wide = part.radius / radius;
    const tall = wide * HIGHEST * law.high;
    return sides.every(
      (side) => dot(at, side) < wide * Math.hypot(side[0], side[1]) + tall * Math.abs(side[2]),
    );
  };
  return swarms.some(shows) || clouds.some(shows);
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
  /**
   * With how many times its own light something is drawn, and how many times brighter than elsewhere the members of a swarm
   * have to be to be looked for.
   */
  light: (one: Swarm | Cloud, of: Id) => { readonly times: number; readonly held: number },
): readonly Strewn[] {
  const { perspective } = extent;
  const inPicture = all.filter((round) =>
    isInSight(eyeOn(round.thing, round.radius, halves, perspective), round),
  );
  const kept = withinRoom(inPicture).sort((a, b) => b.away - a.away);
  const sought = kept.map((round) => {
    const swarms = round.swarms.map((swarm) => {
      const { times, held } = light(swarm, round.thing.of);
      return { ...swarm, left: swarm.left * times, faintest: swarm.faintest * held };
    });
    return { ...round, swarms };
  });
  const clouds = kept.map(({ thing, clouds }) => {
    return clouds.map((cloud) => ({ ...cloud, lit: light(cloud, thing.of).times }));
  });
  return withCells(sought, extent, exposure, halves).map((thing, at) => {
    return { ...thing, clouds: clouds[at] ?? [] };
  });
}

/** Those that there is room for on the chip, from the one that looks the largest on. */
function withinRoom(all: readonly Round[]): Round[] {
  const room = { ...ROOM } as Record<keyof typeof ROOM, number>;
  return all
    .toSorted((a, b) => a.away / a.radius - b.away / b.radius)
    .filter(({ swarms, clouds }) => {
      const needs = {
        things: 1,
        matters: swarms.length + clouds.filter(({ web }) => !web).length,
        gases: clouds.filter(({ web }) => web).length,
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
): readonly Omit<Strewn, 'clouds'>[] {
  const sought = all.map(({ thing, swarms }) => {
    return swarms.map((swarm): Sought => {
      const { rule, radius, rounds, focus } = swarm;
      const drawn = swarm.there * thing.strength;
      const from = seenFrom(swarm, width, exposure);
      const isLeftOut = swarm.faintest > NONE_LEFT || isTooThin(swarm, { width, perspective }, exposure);
      if (!rule.each.light || isLeftOut) return { swarm, drawn, from };
      const eye = eyeOn(thing, radius, halves, perspective, focus);
      const eyes = rounds.map((degrees) => eyeOnBand(eye, degrees));
      return { swarm, drawn, from, inSight: cellsInSight(rule, eyes, from) };
    });
  });
  const most = Math.max(0, ...sought.flat().map(({ drawn, inSight }) => (inSight ? drawn : 0)));
  /** What is hardly there beside others gives way first. Its members have to be brighter by so many more steps. */
  const own = ({ drawn }: Sought, steps: number) => (steps === 0 ? 0 : steps * (most / drawn));
  const steps = firstStep((steps) => {
    const left = sought.flat().flatMap((one) => one.inSight?.left(own(one, steps)) ?? []);
    const cells = left.reduce((sum, one) => sum + one.cells, 0);
    const lots = left.reduce((sum, one) => sum + one.lots, 0);
    return hasRoomFor({ cells, lots });
  });
  return all.map(({ thing }, one) => {
    const swarms = (sought[one] ?? []).map((swarmSought): SwarmSeen => {
      const { swarm, from, inSight } = swarmSought;
      const times = Math.min(MOST_CUT, timesAfter(own(swarmSought, steps)));
      const cells = inSight ? membersInSight(swarm.rule, inSight.near, from / Math.sqrt(times)) : [];
      return { ...swarm, faintest: swarm.faintest * times, cells };
    });
    return { ...thing, swarms };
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
  if (!light || !radius || left === 1 || areCrowdsRound(rule)) return false;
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
