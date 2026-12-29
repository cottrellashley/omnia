import type { Id } from '../../contract/names.ts';
import type { Light, Phase } from '../../contract/parts.ts';
import type { Place } from '../../contract/places.ts';
import type { Thing } from '../../contract/things.ts';
import { WIDEST_LEAN } from '../../contract/tilt.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { isDuring } from './exists.ts';
import { divide, exactly, type Fraction, minus, plus, precise, times, toNumber } from './precise.ts';
import { dateInFinest, inFinest, isBefore } from './time.ts';

/* Whose ground it is that something lies on, and what that body is at a date. */

export function thingIn({ things }: World, id: Id): Thing {
  const thing = things.find((thing) => thing.id === id);
  if (!thing) throw new Error(`This world holds no "${id}".`);
  return thing;
}

export type PlaceOnGround = Extract<Place, { ground: unknown }>;

/** Where on the ground a thing lies. One without a place of its own lies where its parent does. In space there is none. */
export function placeOnGround(world: World, id: Id): PlaceOnGround | undefined {
  const { place, parent } = thingIn(world, id);
  if (place) return 'ground' in place ? place : undefined;
  return parent === undefined ? undefined : placeOnGround(world, parent);
}

/** The ground under something: whose it is, and what that body is. */
export interface Ground extends Ball {
  readonly body: Id;
}

/**
 * The ground that a thing lies on or has at a date. In space there is none. It is there while the body under it has a
 * stable surface, or is on its way to one or from one.
 */
export function groundUnder(world: World, id: Id, date: ExactDate): Ground | undefined {
  const body = bodyUnder(world, id);
  const ball = body === undefined ? undefined : ballAt(world, body, date);
  if (body === undefined || !ball) return undefined;
  return isStable(ball.phase) || (ball.from && isStable(ball.from)) ? { body, ...ball } : undefined;
}

/**
 * The radius of the ground that a thing lies on or has, at its largest among the phases with a stable surface. It is the
 * same on every date, and 0 in space.
 */
export function largestRadius(world: World, id: Id): number {
  const body = bodyUnder(world, id);
  const phases = world.parts.flatMap((part) => (part.kind === 'body' && part.of === body ? part.phases : []));
  return Math.max(0, ...phases.filter(isStable).map(({ radius }) => radius));
}

/** The radius of the ground of a body, at its smallest among the phases with a stable surface. */
export function smallestRadius(world: World, body: Id): number {
  const phases = world.parts.flatMap((part) => (part.kind === 'body' && part.of === body ? part.phases : []));
  return Math.min(...phases.filter(isStable).map(({ radius }) => radius));
}

/** The widths between which the eye leans back over a body: those of its recipe, or else by its ground where it is smallest. */
export function widthsOfLean(world: World, body: Id): { readonly from: number; readonly to: number } {
  const [ball] = world.parts.flatMap((part) => (part.kind === 'body' && part.of === body ? [part] : []));
  const radius = smallestRadius(world, body);
  return ball?.tilt ?? { from: WIDEST_LEAN * radius, to: 0.004 * radius };
}

/** The radii of the ball that a thing is, one phase after another. */
export function radiiOf({ parts }: World, id: Id): number[] {
  return parts.flatMap((part) => {
    return part.kind === 'body' && part.of === id ? part.phases.map(({ radius }) => radius) : [];
  });
}

/**
 * Whose ground is meant where something lies on a thing: its own, or that of the body under it. A body has one if its
 * surface is stable at some date.
 */
export function bodyUnder(world: World, id: Id): Id | undefined {
  const { place, parent } = thingIn(world, id);
  const isInSpace = !placeOnGround(world, id);
  const hasOwn = world.parts.some(
    (part) => part.kind === 'body' && part.of === id && part.phases.some(isStable),
  );
  if (isInSpace && hasOwn) return id;
  if (parent === undefined || (isInSpace && place)) return undefined;
  return bodyUnder(world, parent);
}

/** Whether a body in a phase has a ground. */
export function isStable({ surface }: Phase): boolean {
  return surface === 'stable';
}

/** What a body is at a date. */
export interface Ball {
  /** The phase that began last. */
  readonly phase: Phase;
  /** The one before it, for as long as the body is still on its way from there. */
  readonly from?: Phase;
  /** How much of that way is done, from 0 up to 1. */
  readonly share: number;
  readonly radius: number;
  /** How much shorter it is from pole to pole than across, as a share of that. A round ball is 0 shorter. */
  readonly flat: number;
  readonly light?: Light;
}

/** What a body is at a date. Before its first phase it is no ball, and neither is it while its part is not there. */
export function ballAt(world: World, body: Id, date: ExactDate): Ball | undefined {
  if (!isDuring(thingIn(world, body).life, date)) return undefined;
  const phases = world.parts.flatMap((part) => {
    const isThere = part.of === body && (!part.life || isDuring(part.life, date));
    return isThere && part.kind === 'body' ? part.phases : [];
  });
  const at = phases.findLastIndex((phase) => !phase.date || !isBefore(date, phase.date.date));
  const [phase, from] = [phases[at], phases[at - 1]];
  if (!phase) return undefined;
  const share = shareOf(phase, date);
  const { radius, flat = 0 } = phase;
  if (!from || share.over >= share.under) return { phase, share: 1, radius, flat, ...lightOf(phase) };
  /** So much of the way from one amount to another, gone at one speed. */
  const onTheWay = (start: number, end: number) => {
    return toNumber(precise(plus(exactly(start), times(minus(exactly(end), exactly(start)), share))));
  };
  // Two lamps at once: the one goes out as the other comes up.
  const gone = minus(exactly(1), share);
  const light = bothTogether([
    { light: from.light, share: gone },
    { light: phase.light, share },
  ]);
  return {
    phase,
    from,
    share: toNumber(precise(share)),
    radius: onTheWay(from.radius, radius),
    flat: onTheWay(from.flat ?? 0, flat),
    ...(light && { light }),
  };
}

/** The ball that something is at a date. What is none is as good as the one on whose ground it lies, or in whose middle. */
export function ballOf(world: World, id: Id, date: ExactDate): Ball | undefined {
  const { place, parent } = thingIn(world, id);
  const isInSpace = !placeOnGround(world, id);
  const own = isInSpace ? ballAt(world, id, date) : undefined;
  if (own || parent === undefined || (isInSpace && place)) return own;
  return ballOf(world, parent, date);
}

/** What several lamps give, each a share of its light. The colour is the mean of theirs, counted by their watts. */
function bothTogether(
  lamps: readonly { readonly light?: Light | undefined; readonly share: Fraction }[],
): Light | undefined {
  const lit = lamps.flatMap(({ light, share }) => {
    return light ? [{ watts: times(exactly(light.watts), share), kelvin: light.kelvin }] : [];
  });
  const [first] = lit;
  if (!first) return undefined;
  const watts = lit.map(({ watts }) => watts).reduce(plus);
  // A light that has not begun to come has the colour that it is to have.
  if (watts.over === 0n) return { watts: 0, kelvin: first.kelvin };
  const warmth = lit.map(({ watts, kelvin }) => times(watts, exactly(kelvin))).reduce(plus);
  return { watts: toNumber(precise(watts)), kelvin: toNumber(divide(precise(warmth), precise(watts))) };
}

function lightOf({ light }: Phase): Pick<Ball, 'light'> {
  return light ? { light } : {};
}

/** How much of the way to a phase is done at a date. Where that takes no time, all of it is. */
function shareOf({ date: start, takes }: Phase, date: ExactDate): Fraction {
  if (!start || !takes) return { over: 1n, under: 1n };
  return { over: inFinest(date) - inFinest(start.date), under: inFinest(takes) };
}

/** The instant at which a body has come to a phase. */
export function comeTo({ date, takes }: Phase): ExactDate | undefined {
  return date && dateInFinest(inFinest(date.date) + (takes ? inFinest(takes) : 0n));
}
