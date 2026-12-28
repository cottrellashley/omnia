import type { Id } from '../../contract/names.ts';
import type { Phase } from '../../contract/parts.ts';
import type { Lean, Orbit, Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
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
  widthsOfLean,
} from './ground.ts';
import { sizeAt } from './growth.ts';
import { carried, carriedAlong } from './plates.ts';
import {
  exactly,
  type Fraction,
  minus,
  NOTHING,
  ONE,
  type Precise,
  plus,
  precise,
  root,
  toNumber,
} from './precise.ts';
import { placeOnEllipse, radiusAt, turnsSince } from './rounds.ts';
import {
  gently,
  inDegrees,
  inTurns,
  onTheWay,
  type Side,
  shorterWay,
  side,
  sideAlong,
  wayTo,
} from './sides.ts';
import { inFinest } from './time.ts';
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
  if ('point' in place) return add(middle, along(starAxes(world, parent), inMetres(place.point)));
  if ('share' in place) {
    const way = along(starAxes(world, parent), inMetres(place.share));
    return add(middle, scaled(way, sizeAt(world, parent, date)));
  }
  return add(middle, wayOnOrbit(world, id, place.orbit, date));
}

/** The way from the middle of its parent to a thing that goes round it. */
function wayOnOrbit(world: World, id: Id, orbit: Orbit, date: ExactDate): Vector {
  const known = LAST_WAYS.get(world) ?? new Map<Id, WayOnDate>();
  LAST_WAYS.set(world, known);
  const last = known.get(id);
  if (last && inFinest(last.date) === inFinest(date)) return last.way;
  const [start, , up] = circleOf(world, id);
  // The first way goes toward the nearest place, and the other one on from there.
  const toNearest = turned(start, up, inTurns(orbit.nearest ?? 0));
  const [out, on] = placeOnEllipse(turnsSince(orbit, date), exactly(orbit.eccentricity ?? 0));
  const onIt = add(scaled(toNearest, out), scaled(cross(up, toNearest), on));
  const way = scaled(onIt, precise(radiusAt(orbit, date)));
  known.set(id, { date, way });
  return way;
}

interface WayOnDate {
  readonly date: ExactDate;
  readonly way: Vector;
}

/** All that is asked about one picture is asked at one date. So the last way of each thing is kept. */
const LAST_WAYS = new WeakMap<World, Map<Id, WayOnDate>>();

/**
 * The axes of the circle that a thing goes round on. It starts toward the first and goes on toward the second. They are
 * the axes of its parent, or those of the circle that its parent goes round on, leaned as the orbit says.
 */
export function circleOf(world: World, id: Id): Axes {
  const { parent = '', place } = thingIn(world, id);
  if (!place || !('orbit' in place)) throw new Error(`"${id}" goes round nothing.`);
  const { lean } = place.orbit;
  return leaned(lean?.against === 'orbit' ? circleOf(world, parent) : starAxes(world, parent), lean);
}

/** The date never changes these axes, and nearly every answer asks for them. So they are worked out once for a world. */
const STAR_AXES = new WeakMap<World, Map<Id, Axes>>();

/**
 * The axes of a thing that keep still against the stars: those of its parent, or those of the circle that it goes round
 * on, leaned as its frame says.
 */
export function starAxes(world: World, id: Id): Axes {
  const known = STAR_AXES.get(world) ?? new Map<Id, Axes>();
  STAR_AXES.set(world, known);
  const axes = known.get(id) ?? leaned(leanedFrom(world, id), thingIn(world, id).frame.lean);
  known.set(id, axes);
  return axes;
}

/** The axes that the lean of the frame of a thing is counted from. */
function leanedFrom(world: World, id: Id): Axes {
  const { parent, frame } = thingIn(world, id);
  if (frame.lean?.against === 'orbit') return circleOf(world, id);
  return parent === undefined ? UPRIGHT : starAxes(world, parent);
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
  return turn ? turnsSince(turn, date) : NOTHING;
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
 *
 * A ground that comes or goes brings the lean of the eye with it, over all of that time. So for an eye that is close enough
 * to lean, such a ground is in front from the first of it to the last.
 */
export function joinOf(world: World, view: View): number {
  const ground = groundOf(world, view);
  if (!ground) return 0;
  const { body, phase, from = phase } = ground;
  const joins = [joinIn(from), joinIn(phase)];
  if (isHeld(world, view)) return Math.max(...joins);
  const comesOrGoes = isStable(from) !== isStable(phase);
  return comesOrGoes ? widthsOfLean(world, body).from : Math.min(...joins);
}

function joinIn(phase: Phase): number {
  return isStable(phase) ? limits.pictures.groundJoin.atRadii * phase.radius : 0;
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
  const { chosen, angles } = view;
  // The axes of the chosen thing keep still on every date, so what stands in for it is seen from the same side.
  if (frame === 'stars') return lookingFrom(starAxes(world, chosen), side(angles.stars));
  const { body } = groundOf(world, view) ?? noGround(chosen);
  return eyeOver(world, view, body, overGround(world, view, body));
}

/**
 * An eye over the ground, as it stands when the plate that carries it has turned by 0: the place under it, and how far
 * its picture is turned to the left there. A plate turns the eye along with the ground, so it takes such a turn to have
 * north at the top.
 */
export interface Over {
  readonly place: Side;
  readonly top: number;
}

/** Where the eye stands over the ground, once nothing is left over of a click. */
export function overGround(world: World, view: View, body: Id): Over {
  const { date } = view;
  const own = ownPlace(world, view);
  const plate = plateUnderEye(world, view, body);
  const over = own
    ? overAtRest(world, body, side(own.ground), plate, date)
    : overNamed(world, view, body, plate);
  const coming = isHeld(world, view) ? comingOf(world, view) : undefined;
  if (!coming) return over;
  const { edge, share } = coming;
  const atEdge = sideFrom(groundAxes(world, body, edge), eyeOf(world, view, 'stars'));
  return between(overAt(world, body, atEdge, plate, edge), over, gently(share));
}

/** The plate that carries the place under the middle of the picture. */
function plateUnderEye(world: World, view: View, body: Id): string | undefined {
  const own = ownPlace(world, view);
  return own ? own.plate : plateOf(world, view, body);
}

/**
 * The eye over the place that the ground pair of a view names, on some plate. A view without such a pair shows what it
 * does once the pair that follows from the stars is written down in it.
 */
export function overNamed(world: World, view: View, body: Id, plate?: string): Over {
  const { angles, date } = view;
  if (!angles.ground) {
    const ground = pairNaming(world, view, body, sideNamed(world, view, body));
    return overNamed(world, { ...view, angles: { ...angles, ground } }, body, plate);
  }
  // A pair that is counted on that plate says by itself where the place lies on it.
  if (plateOf(world, view, body) === plate) return overAtRest(world, body, side(angles.ground), plate, date);
  return overAt(world, body, sideNamed(world, view, body), plate, date);
}

/** The eye over a place that is given as it lies when its plate has turned by 0. */
function overAtRest(world: World, body: Id, place: Side, plate: string | undefined, date: ExactDate): Over {
  return overPlace(world, body, place, carried(world, body, place, plate, date), plate, date);
}

/** The eye over a place that is given as it lies at a date. */
function overAt(world: World, body: Id, place: Side, plate: string | undefined, date: ExactDate): Over {
  return overPlace(world, body, carried(world, body, place, plate, date, 'back'), place, plate, date);
}

/** The top of its picture lies the way that latitude grows along the longitude of the place at the date. */
function overPlace(
  world: World,
  body: Id,
  place: Side,
  atDate: Side,
  plate: string | undefined,
  date: ExactDate,
): Over {
  const [, north] = lookingFrom(UPRIGHT, atDate);
  return { place, top: rightOfTop(eyeOnPlate(world, body, place, plate, date), north) ?? 0 };
}

/** An eye that stood over a place when its plate had turned by 0, as that plate has carried it. */
export function eyeOnPlate(
  world: World,
  body: Id,
  place: Side,
  plate: string | undefined,
  date: ExactDate,
): Axes {
  const [right, up, toEye] = lookingFrom(UPRIGHT, place);
  const seen = (way: Vector) => carriedAlong(world, body, way, plate, date);
  return [seen(right), seen(up), seen(toEye)];
}

/**
 * An eye on its way over a plate from one place to another, for so much of that way. North is at the top at both ends,
 * and in between the top goes over from the one to the other. So nothing swings round where the way passes close to a
 * pole of the ground.
 */
export function between(from: Over, to: Over, share: number): Over {
  return {
    place: onTheWay(inDegrees(from.place), inDegrees(to.place), share),
    top: to.top + (1 - share) * shorterWay(from.top - to.top),
  };
}

/** Which way right and up in the picture lie, and which way the eye is, for an eye over the ground at the date of a view. */
export function eyeOver(world: World, view: View, body: Id, { place, top }: Over): Axes {
  const { date } = view;
  const axes = groundAxes(world, body, date);
  const [right, up, toEye] = eyeOnPlate(world, body, place, plateUnderEye(world, view, body), date);
  return turnedLeft([along(axes, right), along(axes, up), along(axes, toEye)], top);
}

/** The eye for which the picture is turned to the left by so many degrees, against what this eye sees. */
export function turnedLeft([right, up, toEye]: Axes, degrees: number): Axes {
  const back = inTurns(-degrees);
  return [turned(right, toEye, back), turned(up, toEye, back), toEye];
}

/**
 * Which way in the picture an axis goes: degrees to the right of the top. One that is seen end on goes no way in it. A
 * view gives its angles in some 16 digits, so nobody can say which way an axis goes that seems shorter than this.
 */
export function rightOfTop([right, up]: Axes, axis: Vector): number | undefined {
  const [across, high] = [dot(axis, right), dot(axis, up)];
  if (lengthOf([across, high, 0n]) < ONE / 10n ** 12n) return undefined;
  return (Math.atan2(toNumber(across), toNumber(high)) * 180) / Math.PI;
}

export function lengthOf(vector: Vector): Precise {
  return root(dot(vector, vector));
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

function metres(length: number): Precise {
  return precise(exactly(length));
}

function inMetres([x, y, z]: readonly [number, number, number]): Vector {
  return [metres(x), metres(y), metres(z)];
}
