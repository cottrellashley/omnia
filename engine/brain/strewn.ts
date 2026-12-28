import type { ShareByDate } from '../../contract/amounts.ts';
import { sineAndCosine } from '../../contract/angles.ts';
import { dot } from '../../contract/directions.ts';
import { lawOf, measured, radiusOf } from '../../contract/laws.ts';
import { amountOfAll, cutOf, type Rule } from '../../contract/members.ts';
import type { CloudOutside, SwarmOutside } from '../../contract/outside.ts';
import type { Spread } from '../../contract/spreads.ts';
import { compareDates, type ExactDate, spanBetween, toNanoseconds } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { shareGone } from '../../contract/time/notches.ts';
import type { View, Window } from '../../contract/view.ts';
import type { AxesSeen, CellSeen, CloudSeen, Focus, Plan, Strewn, SwarmSeen } from '../plan/plan.ts';
import { eyeFrom, FAINTEST, ROOM, TOGETHER } from '../plan/space.ts';
import { lightOf } from './balls.ts';
import { cellsInSight, type Eye } from './cells.ts';
import { exposureOf, type Shining } from './exposure.ts';
import type { Here } from './round.ts';
import { type Halves, halvesOf, inShares } from './shares.ts';
import type { Stand } from './stand.ts';
import { degreesRound, degreesSince } from './turns.ts';
import { eachInto, lengthOf, minus, times, type Vector } from './vectors.ts';
import { GROUND_JOIN, sizeOf } from './widths.ts';

/* What is strewn round the things of a picture: a great many stars, galaxies or rocks by rule, and clouds of gas and dust. */

type StrewnInPlan = Pick<Plan, 'strewn' | 'exposure'>;

export const NOTHING_STREWN: StrewnInPlan = { strewn: [], exposure: 0 };

/** All that is strewn round one thing, before it is said which of it the picture shows. */
interface Round {
  readonly thing: Omit<Strewn, 'swarms' | 'clouds'>;
  readonly swarms: readonly Omit<SwarmSeen, 'cells'>[];
  readonly clouds: readonly CloudSeen[];
  /** The radius of the largest of these, and how far the eye is from the middle. */
  readonly radius: number;
  readonly away: number;
}

/** What of all that is strewn a picture shows, and how bright. `perspective` is that of the picture. */
export function strewnIn(
  here: readonly Here[],
  stand: Stand,
  view: View,
  window: Window,
  perspective: number,
): StrewnInPlan {
  // A flat view is one of the ground, and no sky shows over it.
  if (perspective === 0) return NOTHING_STREWN;
  const all = here.flatMap((one) => allRound(one, stand, view, perspective));
  if (all.length === 0) return NOTHING_STREWN;
  const halves = halvesOf(window);
  const { across, down } = window.quality;
  const taken = { short: Math.min(across, down), perspective, share: shareTaken(halves, perspective) };
  const shining = all.flatMap((round) => shiningIn(round, view.width, perspective));
  const exposure =
    exposureOf(shining, taken) / (1 + DAZZLED * litShare(here, view.width, halves, perspective));
  const inPicture = all.filter(({ thing, radius }) =>
    isInSight(eyeOn(thing, radius, 0, halves, perspective)),
  );
  const kept = withinRoom(inPicture).sort((a, b) => b.away - a.away);
  return { strewn: withCells(kept, view.width, exposure, halves, perspective), exposure };
}

function allRound(here: Here, { eye }: Stand, { date, width }: View, perspective: number): Round[] {
  const { outside, fixed, out, shown, along } = here;
  const { swarms = [], clouds = [] } = outside;
  if (swarms.length + clouds.length === 0) return [];
  // What the picture lies in is all round the eye, so it never stands in the way.
  const isInside = along !== undefined && width < GROUND_JOIN * sizeOf(outside);
  const strength = out * (isInside ? 1 : shown);
  const part = (part: SwarmOutside | CloudOutside, at: number) => ({
    part: at,
    radius: radiusOf(part.spread) / width,
    arms: armsRound(part.spread, date),
    there: isThere(date, part.life ?? outside.life) ? shareThere(part.there, date) : 0,
  });
  const seen = {
    swarms: swarms.map((rule, at) => ({
      ...part(rule, at),
      rule,
      rounds: roundsAt(rule, date),
      ...focusOn(rule.spread, width, perspective),
    })),
    clouds: clouds.map((rule, at) => ({ ...part(rule, at), rule })),
  };
  const there = {
    swarms: seen.swarms.filter(({ there }) => there > 0),
    clouds: seen.clouds.filter(({ there }) => there > 0),
  };
  const radius = Math.max(0, ...[...there.swarms, ...there.clouds].map(({ radius }) => radius));
  if (strength === 0 || radius === 0) return [];
  const [x, y, z] = eachInto(eye, fixed.axes);
  const at = inShares(here.at, width);
  const away = lengthOf([at[0], at[1], at[2] - 1 / perspective]);
  return [{ thing: { of: outside.id, at, axes: [x, y, z], strength }, ...there, radius, away }];
}

/**
 * How deep a picture looks into a swarm. A web shows its threads only where the picture looks through few of them, so all
 * that shows lies about as deep as the middle.
 */
function focusOn(spread: Spread, width: number, perspective: number): Pick<SwarmSeen, 'faintest' | 'focus'> {
  if (!('web' in spread)) return { faintest: FAINTEST.star };
  const { voids } = spread.web;
  const deep = (DEEP.voids * voids) / width + DEEP.widths;
  return { faintest: FAINTEST.inWeb, focus: { away: 1 / perspective, deep } };
}

/** So deep a picture looks into a web: so many empty places, and so many widths besides. */
const DEEP = { voids: 1.2, widths: 0.08 } as const;

/** The share of a swarm or a cloud that is there. It goes evenly from each of the dates to the next. */
function shareThere(keys: readonly ShareByDate[] | undefined, date: ExactDate): number {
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

/** How long one round of each band takes, in nanoseconds. It follows from the rule alone. */
const PERIODS = new WeakMap<Rule, readonly bigint[]>();

/** How far each band of a swarm has gone round since day 0 of the calendar, in degrees. */
function roundsAt(rule: Rule, date: ExactDate): readonly number[] {
  let periods = PERIODS.get(rule);
  if (!periods) {
    periods = periodsOf(rule);
    PERIODS.set(rule, periods);
  }
  if (periods.length === 0) return [0];
  const since = toNanoseconds(spanBetween(DAY_0, date));
  return periods.map((period) => degreesSince(since, period));
}

function periodsOf(rule: Rule): readonly bigint[] {
  const { rounds, spread } = rule;
  if (!rounds) return [];
  const period = toNanoseconds(rounds.period);
  const { way, radius = 1 } = rounds;
  if (way === 'as one piece') return [period];
  const { law, bands } = cutOf(rule);
  const power = way === 'at one speed' ? 1 : 3 / 2;
  return Array.from({ length: bands }, (_, band) => {
    const middle = measured(law, 0, (band + 0.5) / bands) * radiusOf(spread);
    return BigInt(Math.max(1, Math.round(Number(period) * (middle / radius) ** power)));
  });
}

/** What shines of all that is strewn round a thing, as the exposure counts it. */
function shiningIn({ thing, swarms, clouds }: Round, width: number, perspective: number): Shining[] {
  const lies = ({ rule, radius, there }: Omit<SwarmSeen, 'cells'> | CloudSeen) => ({
    law: lawOf(rule.spread),
    radius: radius * width,
    eye: eyeFrom(thing.axes, thing.at, radius, perspective),
    shown: there * thing.strength,
  });
  return [
    ...swarms.flatMap((swarm): Shining[] => {
      const { count, each } = swarm.rule;
      if (!each.light) return [];
      const { watts } = each.light;
      const { focus, radius } = swarm;
      return [
        {
          ...lies(swarm),
          watts: amountOfAll(watts, count),
          members: { watts, count },
          ...(focus && { focus: { away: focus.away / radius, deep: focus.deep / radius } }),
        },
      ];
    }),
    ...clouds.flatMap((cloud): Shining[] => {
      const { light } = cloud.rule;
      return light ? [{ ...lies(cloud), watts: light.watts }] : [];
    }),
  ];
}

/** Which share of all that lies round the eye a picture takes in. */
function shareTaken([aside, up]: Halves, perspective: number): number {
  const [x, y] = [aside * perspective, up * perspective];
  return Math.asin((x * y) / Math.sqrt((1 + x * x) * (1 + y * y))) / Math.PI;
}

/** A picture takes in a little more than it shows, so that the glare of a point beside it still reaches in. */
const MARGIN = 1.03;

/** How the eye sees what is strewn round a thing, along its axes turned eastward by so many degrees. */
function eyeOn(
  { axes, at }: Pick<Strewn, 'axes' | 'at'>,
  radius: number,
  degrees: number,
  [aside, up]: Halves,
  perspective: number,
  focus?: Focus,
): Eye {
  const turned = turnedBy(axes, degrees);
  const along = (side: 0 | 1 | 2): Vector => [turned[0][side], turned[1][side], turned[2][side]];
  const [right, above, back] = [along(0), along(1), along(2)];
  const side = (way: Vector, half: number): Vector => {
    const inward = minus(way, times(half * MARGIN * perspective, back));
    return times(1 / lengthOf(inward), inward);
  };
  return {
    at: eyeFrom(turned, at, radius, perspective),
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

function turnedBy(axes: AxesSeen, degrees: number): AxesSeen {
  if (degrees === 0) return axes;
  const [x, y, z] = axes;
  const [sine, cosine] = sineAndCosine(degrees);
  return [
    [x[0] * cosine + y[0] * sine, x[1] * cosine + y[1] * sine, x[2] * cosine + y[2] * sine],
    [y[0] * cosine - x[0] * sine, y[1] * cosine - x[1] * sine, y[2] * cosine - x[2] * sine],
    z,
  ];
}

/** Whether the picture shows any part of the ball with radius 1 round the middle. */
function isInSight({ at, sides }: Eye): boolean {
  return sides.every((side) => dot(at, side) < 1);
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

/** The same with every cell of which the picture shows anything. */
function withCells(
  all: readonly Round[],
  width: number,
  exposure: number,
  halves: Halves,
  perspective: number,
): readonly Strewn[] {
  const eyes = all.map(({ thing, swarms }) => {
    return swarms.map(({ radius, rounds, focus }) => {
      return rounds.map((degrees) => eyeOn(thing, radius, degrees, halves, perspective, focus));
    });
  });
  for (let brighter = 1; ; brighter /= 2) {
    let [cells, eighths] = [0, 0];
    const strewn = all.map(
      ({ thing, swarms, clouds }, one): Strewn => ({
        ...thing,
        swarms: swarms.map((swarm, at): SwarmSeen => {
          const found = seenOf(swarm, eyes[one]?.[at] ?? [], width, brighter * exposure);
          cells += found.length;
          eighths += found.reduce((sum, { members }) => sum + Math.ceil(members / TOGETHER), 0);
          return { ...swarm, cells: found };
        }),
        clouds,
      }),
    );
    // Where there are more than there is room for, the faintest are left out.
    if (cells <= ROOM.cells && eighths <= ROOM.eighths) return strewn;
  }
}

function seenOf(
  { rule, radius, faintest }: Omit<SwarmSeen, 'cells'>,
  eyes: readonly Eye[],
  width: number,
  exposure: number,
): readonly CellSeen[] {
  if (!rule.each.light) return [];
  const seenFrom = Math.sqrt(exposure / (4 * Math.PI * faintest)) / (radius * width);
  return cellsInSight(rule, eyes, rule.each.light.watts, seenFrom);
}

/** A globe in full light that fills the picture leaves so many times less of the light of all stars. */
const DAZZLED = 24;

/** Which share of a picture is taken by balls in the light, or by what gives it. */
function litShare(here: readonly Here[], width: number, [aside, up]: Halves, perspective: number): number {
  const balls = here.flatMap(({ ball, ...one }) => (ball ? [{ ...one, ball }] : []));
  const eye: Vector = [0, 0, width / perspective];
  const lamp = balls
    .flatMap((one) => {
      const light = lightOf(one.ball);
      return light ? [{ one, bright: light.watts / lengthOf(minus(one.at, eye)) ** 2 }] : [];
    })
    .reduce<{ one: (typeof balls)[number]; bright: number } | undefined>(
      (a, b) => (a && a.bright > b.bright ? a : b),
      undefined,
    );
  if (!lamp) return 0;
  const shares = balls.map(({ at, ball, out, shown, outside }) => {
    const [right, above, toward] = inShares(at, width);
    const radius = ball.radius / width;
    const away = 1 - perspective * toward;
    if (away <= 0) return 0;
    // As a square that is as large as the disc.
    const half = (radius * Math.sqrt(Math.PI)) / 2 / away;
    const over = (middle: number, reach: number) => {
      return Math.max(0, Math.min(middle + half, reach) - Math.max(middle - half, -reach)) / (2 * reach);
    };
    const covered = over(right / away, aside) * over(above / away, up) * out * shown;
    if (outside.id === lamp.one.outside.id) return covered;
    const [toLamp, toEye] = [minus(lamp.one.at, at), minus(eye, at)];
    const facing = dot(toLamp, toEye) / (lengthOf(toLamp) * lengthOf(toEye));
    return (covered * (1 + facing)) / 2;
  });
  return Math.min(
    1,
    shares.reduce((sum, share) => sum + share, 0),
  );
}
