import type { Id } from '../../contract/names.ts';
import type { Plate } from '../../contract/parts.ts';
import type { Lean, Pair } from '../../contract/places.ts';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { type Ground, groundUnder, type PlaceOnGround, placeOnGround, thingIn } from './ground.ts';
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
  toNumber,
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

/** A place on the ground, with the date on which it lay there on its plate. Without a date, the plate had turned by 0. */
type PlaceThen = PlaceOnGround & { readonly on?: ExactDate };

/** Where a place on the ground is. */
export function onGround(world: World, id: Id, place: PlaceThen, date: ExactDate): Vector {
  const { body, radius } = groundUnder(world, id, date) ?? noGround(id);
  const way = along(groundAxes(world, body, date), wayTo(sideOf(world, body, place, date)));
  return add(middleOf(world, body, date), scaled(way, metres(radius) + metres(place.height ?? 0)));
}

/** The ground that lies under a view at its date: whose it is, and how large that body is. In space there is none. */
export function groundOf(world: World, { chosen, date }: View): Ground | undefined {
  return groundUnder(world, aboutAt(world, chosen, date).about, date);
}

/** Which frame is in front. It follows from what is chosen, the date and the width, and from nothing of the window. */
export function frameOf(world: World, view: View): 'stars' | 'ground' {
  const { radius = 0 } = groundOf(world, view) ?? {};
  return view.width < limits.pictures.groundJoin.atRadii * radius ? 'ground' : 'stars';
}

/** Where the pin of a view is. */
export function pinOf(world: World, view: View): Vector {
  const { chosen, pin, angles, date } = view;
  const { about } = aboutAt(world, chosen, date);
  if (pin.follows === 'body' || about !== chosen || !groundOf(world, view))
    return middleOf(world, about, date);
  if (!angles.ground) throw new Error('This view has no pair for the ground.');
  return onGround(world, chosen, { ground: angles.ground, ...pin.rides }, date);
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
function sideUnder(world: World, view: View, body: Id): Side {
  const { chosen, pin, date } = view;
  const isItself = aboutAt(world, chosen, date).about === chosen;
  const named = { ground: groundPair(world, view, body), ...(isItself && pin.rides) };
  return sideOf(world, body, ownPlace(world, view) ?? named, date);
}

/** The own place of what a view is about, where that lies on the ground and the pin follows it. The eye goes there. */
export function ownPlace(world: World, { chosen, pin, date }: View): PlaceOnGround | undefined {
  const { about } = aboutAt(world, chosen, date);
  return pin.follows === 'place' && about === chosen ? undefined : placeOnGround(world, about);
}

/** The ground pair of a view. Where the view gives none, the pair follows from that of the stars at the date. */
export function groundPair(world: World, view: View, body: Id): Pair {
  const { angles, date } = view;
  return angles.ground ?? inDegrees(sideFrom(groundAxes(world, body, date), eyeOf(world, view, 'stars')));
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

/** A longitude and a latitude, each as a point on a circle. */
export type Side = readonly [longitude: OnCircle, latitude: OnCircle];

export function side([longitude, latitude]: Pair): Side {
  return [onCircle(inTurns(longitude)), onCircle(inTurns(latitude))];
}

export function inDegrees([longitude, latitude]: Side): Pair {
  const [across, high] = [longitude, latitude].map(({ sine, cosine }) => {
    return (Math.atan2(toNumber(sine), toNumber(cosine)) * 180) / Math.PI;
  });
  return [across === 180 ? -180 : (across ?? 0), high ?? 0];
}

/** The way from the middle to a side: longitude 0 lies toward x, longitude 90 toward y, and latitude 90 toward z. */
function wayTo([longitude, latitude]: Side): Vector {
  const { sine, cosine } = latitude;
  return [multiply(cosine, longitude.cosine), multiply(cosine, longitude.sine), sine];
}

/** The longitude and the latitude of a place on the ground at a date. Its plate may have carried it since. */
function sideOf(world: World, body: Id, { ground, plate: name, on }: PlaceThen, date: ExactDate): Side {
  if (name === undefined) return side(ground);
  const plate = plateIn(world, body, name);
  const by = minus(turnOfPlate(plate, date), on ? turnOfPlate(plate, on) : NOTHING);
  if (by.over === 0n) return side(ground);
  const way = turned(wayTo(side(ground)), wayTo(side(plate.pole)), by);
  // At a pole every longitude is the same place, and 0 serves for all of them.
  return sideAlong(way, UPRIGHT[0]);
}

/** From which side of a body an eye looks. Right over a pole, the top of the picture gives the longitude. */
export function sideFrom([x, y, z]: Axes, [, up, toEye]: Axes): Side {
  const counted = (way: Vector): Vector => [dot(way, x), dot(way, y), dot(way, z)];
  const way = counted(toEye);
  const top = counted(up);
  return sideAlong(way, way[2] > 0n ? subtract([0n, 0n, 0n], top) : top);
}

/** The longitude and the latitude of a direction. At a pole the longitude is that of another direction. */
function sideAlong([x, y, z]: Vector, atPole: Vector): Side {
  const level = root(multiply(x, x) + multiply(y, y));
  const isPole = level < ONE / 10n ** 30n;
  const [far, wide] = isPole ? atPole : [x, y];
  const length = root(multiply(far, far) + multiply(wide, wide));
  return [
    { sine: divide(wide, length), cosine: divide(far, length) },
    { sine: z, cosine: level },
  ];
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

/** How often something has gone round since it was at its zero. */
function turnsSince(zero: ExactDate, date: ExactDate, period: Span): Fraction {
  return { over: inOne(date) - inOne(zero), under: inOne(period) };
}

export function inTurns(degrees: number): Fraction {
  return times(exactly(degrees), { over: 1n, under: 360n });
}

function metres(length: number): Precise {
  return precise(exactly(length));
}

function plateIn({ parts }: World, body: Id, name: string): Plate {
  const plates = parts.flatMap((part) => {
    return part.kind === 'map on a globe' && part.of === body ? part.plates : [];
  });
  const plate = plates.find((plate) => plate.name === name);
  if (!plate) throw new Error(`No map of "${body}" has a plate "${name}".`);
  return plate;
}
