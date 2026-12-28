import type { Id } from '../../contract/names.ts';
import type { Plate } from '../../contract/parts.ts';
import type { Lean, Pair, Place } from '../../contract/places.ts';
import type { Thing } from '../../contract/things.ts';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { isDuring } from './exists.ts';
import {
  divide,
  exactly,
  type Fraction,
  minus,
  multiply,
  NOTHING,
  ONE,
  type OnCircle,
  onCircle,
  type Precise,
  plus,
  precise,
  root,
  times,
} from './precise.ts';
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
 * axes. Whether a thing is there at the date at all is asked in `exists.ts`.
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

/** Whose ground is meant where something lies on a thing: its own, or that of the body under it. */
export function bodyUnder(world: World, id: Id): Id {
  const { place, parent } = thingIn(world, id);
  const isInSpace = !isOnGround(world, id);
  if (isInSpace && world.parts.some(({ kind, of }) => kind === 'body' && of === id)) return id;
  if (parent === undefined || (isInSpace && place)) throw new Error(`"${id}" has no ground.`);
  return bodyUnder(world, parent);
}

/** Whether a thing lies on the ground of another. One without a place of its own lies where its parent does. */
function isOnGround(world: World, id: Id): boolean {
  const { place, parent } = thingIn(world, id);
  if (place) return 'ground' in place;
  return parent !== undefined && isOnGround(world, parent);
}

type PlaceOnGround = Extract<Place, { ground: Pair }> & {
  /** The date on which it lay there, on its plate. Without one, it lay there when the plate had turned by 0. */
  readonly on?: ExactDate;
};

/** Where a place on the ground is. */
export function onGround(world: World, id: Id, place: PlaceOnGround, date: ExactDate): Vector {
  const body = bodyUnder(world, id);
  const way = along(groundAxes(world, body, date), wayTo(sideOf(world, body, place, date)));
  const height = metres(radiusOf(world, body, date)) + metres(place.height ?? 0);
  return add(middleOf(world, body, date), scaled(way, height));
}

/** Where the pin of a view is. */
export function pinOf(world: World, view: View): Vector {
  const { chosen, pin, date } = view;
  if (pin.follows === 'body') return middleOf(world, chosen, date);
  return onGround(world, chosen, placeIn(view), date);
}

/** The place that a view names on the ground, with the plate that it rides. */
function placeIn({ pin, angles }: View): PlaceOnGround {
  if (!angles.ground) throw new Error('This view has no pair for the ground.');
  return { ground: angles.ground, ...pin.rides };
}

/**
 * Which way right and up in the picture lie, and which way the eye is, once the chosen thing is in front and as long as
 * nothing tilts the eye.
 */
export function eyeOf(world: World, view: View, frame: 'stars' | 'ground'): Axes {
  const { chosen, angles, date } = view;
  if (frame === 'stars') return lookingFrom(starAxes(world, chosen), side(angles.stars));
  const body = bodyUnder(world, chosen);
  return lookingFrom(groundAxes(world, body, date), sideOf(world, body, placeIn(view), date));
}

/** Right, up and the way to the eye, for an eye on one side of the middle. Up is the way that the latitude grows. */
function lookingFrom([x, y, z]: Axes, [longitude, latitude]: Side): Axes {
  const level = add(scaled(x, longitude.cosine), scaled(y, longitude.sine));
  const toEye = add(scaled(level, latitude.cosine), scaled(z, latitude.sine));
  const up = subtract(scaled(z, latitude.cosine), scaled(level, latitude.sine));
  return [cross(up, toEye), up, toEye];
}

/** What the eye of a view sees of a place: how far it lies from the pin to the right, upward, and toward the eye. */
export function seen(world: World, view: View, frame: 'stars' | 'ground', place: Vector): Vector {
  const [right, up, toEye] = eyeOf(world, view, frame);
  const away = subtract(place, pinOf(world, view));
  return [dot(away, right), dot(away, up), dot(away, toEye)];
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

/** A longitude and a latitude, each as a point on a circle. */
type Side = readonly [longitude: OnCircle, latitude: OnCircle];

function side([longitude, latitude]: Pair): Side {
  return [onCircle(inTurns(longitude)), onCircle(inTurns(latitude))];
}

/** The way from the middle to a side: longitude 0 lies toward x, longitude 90 toward y, and latitude 90 toward z. */
function wayTo([longitude, latitude]: Side): Vector {
  const { sine, cosine } = latitude;
  return [multiply(cosine, longitude.cosine), multiply(cosine, longitude.sine), sine];
}

/** The longitude and the latitude of a place on the ground at a date. Its plate may have carried it since. */
function sideOf(world: World, body: Id, { ground, plate: name, on }: PlaceOnGround, date: ExactDate): Side {
  if (name === undefined) return side(ground);
  const plate = plateIn(world, body, name);
  const by = minus(turnOfPlate(plate, date), on ? turnOfPlate(plate, on) : NOTHING);
  if (by.over === 0n) return side(ground);
  const [x, y, z] = turned(wayTo(side(ground)), wayTo(side(plate.pole)), by);
  const level = root(multiply(x, x) + multiply(y, y));
  const latitude = { sine: z, cosine: level };
  // At a pole every longitude is the same place, and 0 serves for all of them.
  if (level === 0n) return [{ sine: 0n, cosine: ONE }, latitude];
  return [{ sine: divide(y, level), cosine: divide(x, level) }, latitude];
}

/** How far a plate has turned at a date, in whole turns. Between two dates it turns at one speed, and elsewhere it rests. */
function turnOfPlate({ turns }: Plate, date: ExactDate): Fraction {
  const before = turns.findLast((turn) => inOne(turn.date.date) <= inOne(date));
  const after = turns.find((turn) => inOne(turn.date.date) > inOne(date));
  if (!before || !after) return inTurns((before ?? after)?.by ?? 0);
  const start = inOne(before.date.date);
  const share = { over: inOne(date) - start, under: inOne(after.date.date) - start };
  return plus(inTurns(before.by), times(minus(inTurns(after.by), inTurns(before.by)), share));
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

/** The radius of a body at a date: that of the phase it is in. */
export function radiusOf(world: World, body: Id, date: ExactDate): number {
  const phases = world.parts.flatMap((part) => {
    const isThere = part.of === body && (!part.life || isDuring(part.life, date));
    return isThere && part.kind === 'body' ? part.phases : [];
  });
  const phase = phases.findLast((phase) => !phase.date || inOne(phase.date.date) <= inOne(date));
  if (!phase) throw new Error(`"${body}" has no radius at this date.`);
  return phase.radius;
}

/** How often something has gone round since it was at its zero. */
function turnsSince(zero: ExactDate, date: ExactDate, period: Span): Fraction {
  return { over: inOne(date) - inOne(zero), under: inOne(period) };
}

function inTurns(degrees: number): Fraction {
  return times(exactly(degrees), { over: 1n, under: 360n });
}

function metres(length: number): Precise {
  return precise(exactly(length));
}

function thingIn({ things }: World, id: Id): Thing {
  const thing = things.find((thing) => thing.id === id);
  if (!thing) throw new Error(`This world holds no "${id}".`);
  return thing;
}

function plateIn({ parts }: World, body: Id, name: string): Plate {
  const plates = parts.flatMap((part) => {
    return part.kind === 'map on a globe' && part.of === body ? part.plates : [];
  });
  const plate = plates.find((plate) => plate.name === name);
  if (!plate) throw new Error(`No map of "${body}" has a plate "${name}".`);
  return plate;
}
