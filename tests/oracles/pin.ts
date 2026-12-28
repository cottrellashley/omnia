import type { Id } from '../../contract/names.ts';
import type { Phase } from '../../contract/parts.ts';
import type { Lean, Pair } from '../../contract/places.ts';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import {
  bodyUnder,
  comeTo,
  type Ground,
  groundUnder,
  isStable,
  type PlaceOnGround,
  placeOnGround,
  thingIn,
} from './ground.ts';
import { carried } from './plates.ts';
import { exactly, type Fraction, minus, NOTHING, type Precise, plus, precise } from './precise.ts';
import { gently, inDegrees, inTurns, onTheWay, type Side, side, sideAlong, wayTo } from './sides.ts';
import { inOne } from './time.ts';
import {
  type Axes,
  add,
  along,
  cross,
  dot,
  scaled,
  subtract,
  turned,
  UPRIGHT,
  type Vector,
} from './vectors.ts';

/*
 * Where things are and what the eye sees of them, in metres. Each step is a sentence of `contract/places.ts` or of
 * `contract/view.ts`. Every place and every direction is measured from the middle of the root of the tree and along its
 * axes. A place holds on every date, whether the thing is there or not. What a view is about while its chosen thing is
 * not there is asked in `about.ts`.
 */

/** Where the middle of a thing is. */
export function middleOf(world: World, id: Id, date: ExactDate): Vector {
  const { place, parent } = thingIn(world, id);
  if (parent === undefined) return [0n, 0n, 0n];
  const middle = middleOf(world, parent, date);
  if (place === undefined) return middle;
  if ('ground' in place) return onGround(world, parent, place, date);
  if ('point' in place) {
    const [x, y, z] = place.point;
    return add(middle, along(starAxes(world, parent), [metres(x), metres(y), metres(z)]));
  }
  const { radius, period, zero, lean } = place.orbit;
  const [start, , up] = leaned(starAxes(world, parent), lean);
  return add(middle, scaled(turned(start, up, turnsSince(zero, date, period)), metres(radius)));
}

/** The axes of a thing that keep still against the stars: those of its parent, leaned as its frame says. */
export function starAxes(world: World, id: Id): Axes {
  const { parent, frame } = thingIn(world, id);
  return leaned(parent === undefined ? UPRIGHT : starAxes(world, parent), frame.lean);
}

/** The axes of the ground of a body: those that keep still, turned about up. */
export function groundAxes(world: World, body: Id, date: ExactDate): Axes {
  const [x, y, up] = starAxes(world, body);
  const by = turnOf(world, body, date);
  return [turned(x, up, by), turned(y, up, by), up];
}

/** How far the ground of a body has turned at a date, in whole turns. */
function turnOf(world: World, body: Id, date: ExactDate): Fraction {
  const { turn } = thingIn(world, body).frame;
  return turn ? turnsSince(turn.zero, date, turn.period) : NOTHING;
}

/** Where a place on the ground is. */
export function onGround(
  world: World,
  id: Id,
  { ground, height = 0, plate }: PlaceOnGround,
  date: ExactDate,
): Vector {
  const { body, radius } = groundUnder(world, id, date) ?? noGround(id);
  const place = carried(world, body, side(ground), plate, date);
  const way = along(groundAxes(world, body, date), wayTo(place));
  return add(middleOf(world, body, date), scaled(way, metres(radius) + metres(height)));
}

/** The ground that lies under a view at its date: whose it is, and how large that body is. In space there is none. */
export function groundOf(world: World, { chosen, date }: View): Ground | undefined {
  return groundUnder(world, aboutAt(world, chosen, date).about, date);
}

/** Which frame is in front. It follows from what is chosen, the date and the width, and from nothing of the window. */
export function frameOf(world: World, view: View): 'stars' | 'ground' {
  return view.width < joinOf(world, view) ? 'ground' : 'stars';
}

/**
 * The width at which the ground comes in front, and 0 where it never does. A body that is on its way from one phase to
 * another has two such widths. The smaller one counts, so its ground is in front only where that is so before and after.
 * Where something on the ground is chosen, or stands in, the larger one counts. The eye then has all of that time to go to
 * the thing, or to come back.
 */
export function joinOf(world: World, view: View): number {
  const { phase, from = phase } = groundOf(world, view) ?? {};
  const joins = [joinIn(from), joinIn(phase)];
  return isHeld(world, view) ? Math.max(...joins) : Math.min(...joins);
}

function joinIn(phase?: Phase): number {
  return phase && isStable(phase) ? limits.pictures.groundJoin.atRadii * phase.radius : 0;
}

/** Where the pin of a view is. */
export function pinOf(world: World, view: View): Vector {
  const { chosen, pin, angles, date } = view;
  const { about } = aboutAt(world, chosen, date);
  if (pin.follows === 'body' || about !== chosen || !groundOf(world, view))
    return middleOf(world, about, date);
  if (!angles.ground) throw new Error('This view has no pair for the ground.');
  return onGround(world, chosen, { ground: angles.ground, ...(pin.rides && { plate: pin.rides }) }, date);
}

/**
 * Which way right and up in the picture lie, and which way the eye is, once the middle of the picture has come to the
 * pin and as long as nothing tilts the eye.
 */
export function eyeOf(world: World, view: View, frame: 'stars' | 'ground'): Axes {
  const { chosen, angles, date } = view;
  // The axes of the chosen thing keep still on every date, so what stands in for it is seen from the same side.
  if (frame === 'stars') return lookingFrom(starAxes(world, chosen), side(angles.stars));
  const { body } = groundOf(world, view) ?? noGround(chosen);
  return lookingFrom(groundAxes(world, body, date), sideUnder(world, view, body));
}

/** The place of a body that lies under the middle of the picture. The eye stands straight above it. */
export function sideUnder(world: World, view: View, body: Id): Side {
  const { date } = view;
  const own = ownPlace(world, view);
  const place = own ? carried(world, body, side(own.ground), own.plate, date) : sideNamed(world, view, body);
  const coming = isHeld(world, view) ? comingOf(world, view) : undefined;
  if (!coming) return place;
  // The plate under the place carries the whole way, so the way is gone as the globe lies when that has turned by 0.
  const plate = own ? own.plate : plateOf(world, view, body);
  const named = (place: Side, date: ExactDate) => inDegrees(carried(world, body, place, plate, date, 'back'));
  const from = sideFrom(groundAxes(world, body, coming.edge), eyeOf(world, view, 'stars'));
  const on = onTheWay(named(from, coming.edge), named(place, date), gently(coming.share));
  return carried(world, body, on, plate, date);
}

/** Whether the date converts no pair of a view: something on the ground is chosen, or stands in for what is. */
function isHeld(world: World, { chosen, date }: View): boolean {
  return [chosen, aboutAt(world, chosen, date).about].some((id) => placeOnGround(world, id) !== undefined);
}

/**
 * How far the ground has come in front, from 0 to 1, where it is so on one side only of the change that its body goes
 * through. The edge is the instant at which it comes or goes. At that instant the eye stands where the pair of the stars
 * puts it.
 */
function comingOf(
  world: World,
  view: View,
): { readonly share: number; readonly edge: ExactDate } | undefined {
  const { phase, from, share = 1 } = groundOf(world, view) ?? {};
  if (!phase?.date || !from) return undefined;
  const [wasInFront, isInFront] = [from, phase].map((phase) => view.width < joinIn(phase));
  if (wasInFront === isInFront) return undefined;
  if (isInFront) return { share, edge: phase.date.date };
  return { share: 1 - share, edge: comeTo(phase) ?? phase.date.date };
}

/** The own place of what a view is about, where that lies on the ground and the pin follows it. The eye goes there. */
export function ownPlace(world: World, { chosen, pin, date }: View): PlaceOnGround | undefined {
  const { about } = aboutAt(world, chosen, date);
  return pin.follows === 'place' && about === chosen ? undefined : placeOnGround(world, about);
}

/**
 * The place that the ground pair of a view names, as it lies at the date. Where the view gives no pair, it is the one
 * that the stars' pair has under the eye.
 */
export function sideNamed(world: World, view: View, body: Id): Side {
  const { angles, date } = view;
  if (!angles.ground) return sideFrom(groundAxes(world, body, date), eyeOf(world, view, 'stars'));
  return carried(world, body, side(angles.ground), plateOf(world, view, body), date);
}

/** The ground pair that names a place in a view, for a place as it lies at the date. */
export function pairNaming(world: World, view: View, body: Id, place: Side): Pair {
  return inDegrees(carried(world, body, place, plateOf(world, view, body), view.date, 'back'));
}

/** The plate that a ground pair is counted on: the one that the pin rides, or that the chosen thing lies on. */
function plateOf(world: World, { chosen, pin }: View, body: Id): string | undefined {
  // Over the ground of another body, the pair is a longitude and a latitude.
  if (bodyUnder(world, chosen) !== body) return undefined;
  return pin.follows === 'place' ? pin.rides : placeOnGround(world, chosen)?.plate;
}

export function noGround(id: Id): never {
  throw new Error(`"${id}" has no ground at this date.`);
}

/** Right, up and the way to the eye, for an eye on one side of the middle. Up is the way that the latitude grows. */
export function lookingFrom([x, y, z]: Axes, [longitude, latitude]: Side): Axes {
  const level = add(scaled(x, longitude.cosine), scaled(y, longitude.sine));
  const toEye = add(scaled(level, latitude.cosine), scaled(z, latitude.sine));
  const up = subtract(scaled(z, latitude.cosine), scaled(level, latitude.sine));
  return [cross(up, toEye), up, toEye];
}

/** A longitude and a latitude in degrees, as exact fractions. */
export type ExactPair = readonly [longitude: Fraction, latitude: Fraction];

/** Which place of a body lies under an eye that looks from this side of the stars. */
export function starsToGround(
  world: World,
  body: Id,
  [longitude, latitude]: Pair,
  date: ExactDate,
): ExactPair {
  return [asLongitude(minus(inTurns(longitude), turnOf(world, body, date))), exactly(latitude)];
}

/** From which side of the stars an eye looks that has this place of a body under it. */
export function groundToStars(
  world: World,
  body: Id,
  [longitude, latitude]: Pair,
  date: ExactDate,
): ExactPair {
  return [asLongitude(plus(inTurns(longitude), turnOf(world, body, date))), exactly(latitude)];
}

/** Whole turns as a longitude in degrees, from -180 up to 180. */
function asLongitude({ over, under }: Fraction): Fraction {
  const [turn, half] = [2n * under, under];
  const fromHalf = (((2n * over + half) % turn) + turn) % turn;
  return { over: (fromHalf - half) * 180n, under };
}

/** From which side of a body an eye looks. Right over a pole, the top of the picture gives the longitude. */
export function sideFrom([x, y, z]: Axes, [, up, toEye]: Axes): Side {
  const counted = (way: Vector): Vector => [dot(way, x), dot(way, y), dot(way, z)];
  const way = counted(toEye);
  const top = counted(up);
  return sideAlong(way, way[2] > 0n ? subtract([0n, 0n, 0n], top) : top);
}

/** Three axes tipped over together, so that up goes toward a longitude. */
function leaned(axes: Axes, lean?: Lean): Axes {
  if (!lean) return axes;
  const [x, y, up] = axes;
  // They turn about the level line at right angles to that longitude, which stays where it is.
  const about = cross(up, along(axes, wayTo(side([lean.toward, 0]))));
  const by = inTurns(lean.by);
  return [turned(x, about, by), turned(y, about, by), turned(up, about, by)];
}

/** How often something has gone round since it was at its zero. */
function turnsSince(zero: ExactDate, date: ExactDate, period: Span): Fraction {
  return { over: inOne(date) - inOne(zero), under: inOne(period) };
}

function metres(length: number): Precise {
  return precise(exactly(length));
}
