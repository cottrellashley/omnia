import type { Id } from '../../contract/names.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Away, View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { largestRadius, placeOnGround, thingIn } from './ground.ts';
import {
  eyeOf,
  frameOf,
  groundAxes,
  groundOf,
  inTurns,
  lookingFrom,
  middleOf,
  noGround,
  pinOf,
  type Side,
  side,
  sideFrom,
  starAxes,
} from './pin.ts';
import { exactly, ONE, type Precise, precise, root, toNumber } from './precise.ts';
import { type Axes, add, along, dot, scaled, subtract, turned, type Vector } from './vectors.ts';

/*
 * What a view shows: which place is in the middle of the picture, and which way right and up in it lie. Each step is a
 * sentence of decision note D-0041. Nothing here tips the eye over yet. What a person does to a view is in `moves.ts`.
 */

export interface Picture {
  readonly middle: Vector;
  /** Right and up in the picture, and the way to the eye. */
  readonly eye: Axes;
}

/** The picture of a view. What a click left over moves it and turns it. */
export function pictureOf(world: World, view: View): Picture {
  const { middle, eye } = aimOf(world, view);
  if (!view.away) return { middle, eye };
  const { since, by, turned } = view.away;
  const left = leftOver(view);
  const seen = turnedLeft(eye, left.turn * turned);
  const [right, up, nearer] = by.map((widths) => metres(left.length * widths * since));
  return { middle: subtract(middle, along(seen, [right ?? 0n, up ?? 0n, nearer ?? 0n])), eye: seen };
}

/** The eye for which the picture is turned to the left by so many degrees, against what this eye sees. */
function turnedLeft([right, up, toEye]: Axes, degrees: number): Axes {
  const back = inTurns(-degrees);
  return [turned(right, toEye, back), turned(up, toEye, back), toEye];
}

/**
 * How much of what was left over still counts: all of it at the width where it was left, and nothing at 16 times or a
 * 16th of that. On the way in a length also shrinks with the width, so that it never grows in the picture.
 */
export function leftOver({ width, away }: View): { readonly turn: number; readonly length: number } {
  if (!away) return { turn: 0, length: 0 };
  const { times } = limits.pictures.leftOver;
  const turn = 1 - smooth(Math.abs(Math.log2(width / away.since)) / Math.log2(times));
  return { turn, length: turn * Math.min(1, width / away.since) };
}

/** The picture that a view is on its way to. */
export function aimOf(world: World, view: View): Picture {
  const { chosen, date, width } = view;
  if (frameOf(world, view) === 'stars') {
    const { about } = aboutAt(world, chosen, date);
    return { middle: middleOnTheWay(world, about, date, width), eye: eyeOnTheWay(world, view) };
  }
  const { body } = groundOf(world, view) ?? noGround(chosen);
  const eye = lookingFrom(groundAxes(world, body, date), sideOnTheWay(world, view, body));
  // The place under the middle lies on the line from the middle of the body to the eye.
  const high = lengthOf(subtract(pinOf(world, view), middleOf(world, body, date)));
  return { middle: add(middleOnTheWay(world, body, date, width), scaled(eye[2], high)), eye };
}

/** The middle of something in space, or a place between it and the middle of what lies round it. */
function middleOnTheWay(world: World, id: Id, date: ExactDate, width: number): Vector {
  const { parent } = thingIn(world, id);
  const middle = middleOf(world, id, date);
  if (parent === undefined) return middle;
  const away = subtract(middle, middleOf(world, parent, date));
  const { fromTimes, toTimes } = limits.pictures.wayIn;
  const far = toNumber(lengthOf(away));
  const share = gone(width, fromTimes * far, toTimes * far);
  return add(middleOnTheWay(world, parent, date, width), scaled(away, precise(exactly(share))));
}

/** The eye among the stars. Up in the picture goes from the up of what lies round a thing to its own on the way in. */
function eyeOnTheWay(world: World, view: View): Axes {
  const { chosen, date, width } = view;
  const eye = eyeOf(world, view, 'stars');
  let [turn, own] = [0, 0];
  for (let id = chosen; ; ) {
    const { parent } = thingIn(world, id);
    if (parent === undefined) return turnedLeft(eye, turn);
    const around = upIn(eye, starAxes(world, parent)[2]) ?? own;
    turn += (1 - upOnTheWay(world, id, date, width)) * shorterWay(around - own);
    [id, own] = [parent, around];
  }
}

/** Which way in the picture an axis goes: degrees to the right of the top. One that is seen end on goes no way in it. */
function upIn([right, up]: Axes, axis: Vector): number | undefined {
  const [across, high] = [dot(axis, right), dot(axis, up)];
  if (lengthOf([across, high, 0n]) < ONE / 10n ** 30n) return undefined;
  return (Math.atan2(toNumber(across), toNumber(high)) * 180) / Math.PI;
}

/**
 * How far up has turned to that of a thing. It has done so before the ground comes in front, however close the two lie,
 * and however large the ball becomes. So nothing turns as a ball comes, goes or grows.
 */
function upOnTheWay(world: World, id: Id, date: ExactDate, width: number): number {
  const { parent = id } = thingIn(world, id);
  const far = toNumber(lengthOf(subtract(middleOf(world, id, date), middleOf(world, parent, date))));
  const { fromTimes, toTimes } = limits.pictures.wayIn;
  const last = Math.max(far, (limits.pictures.groundJoin.atRadii * largestRadius(world, id)) / toTimes);
  return gone(width, fromTimes * last, toTimes * last);
}

/** The place under the middle of the picture. After a click it is on its way from the ground pair's to the thing's own. */
function sideOnTheWay(world: World, view: View, body: Id): Side {
  const { chosen, pin, angles, date } = view;
  const axes = groundAxes(world, body, date);
  const own = sideFrom(axes, eyeOf(world, view, 'ground'));
  const { about } = aboutAt(world, chosen, date);
  const isPlace = pin.follows === 'place' && about === chosen;
  const left = leftOver(view).length;
  if (left === 0 || isPlace || !placeOnGround(world, about)) return own;
  const [longitude, latitude] = angles.ground ?? inDegrees(sideFrom(axes, eyeOf(world, view, 'stars')));
  const [toLongitude, toLatitude] = inDegrees(own);
  // North stays at the top, so the globe turns about its own axis.
  const share = 1 - left;
  return side([
    longitude + share * shorterWay(toLongitude - longitude),
    latitude + share * (toLatitude - latitude),
  ]);
}

/** The shorter way round to the same direction, in degrees. Where both ways are as long, it is the one of 180 and not -180. */
function shorterWay(degrees: number): number {
  const turn = ((degrees % 360) + 360) % 360;
  return turn > 180 ? turn - 360 : turn;
}

/** Where a place is seen from the middle of the picture: to the right, upward and toward the eye, in widths of it. */
export function seenAt({ middle, eye }: Picture, width: number, place: Vector): Away['by'] {
  const away = subtract(place, middle);
  const [right, up, nearer] = eye.map((axis) => toNumber(dot(away, axis)) / width);
  return [right ?? 0, up ?? 0, nearer ?? 0];
}

/** How much of a change is done that begins at one width and ends at another. It starts and stops gently. */
function gone(width: number, from: number, to: number): number {
  return from === 0 ? 0 : smooth(Math.log2(from / width) / Math.log2(from / to));
}

function smooth(share: number): number {
  const at = Math.min(Math.max(share, 0), 1);
  return at * at * (3 - 2 * at);
}

export function inDegrees([longitude, latitude]: Side): Pair {
  const [across, high] = [longitude, latitude].map(({ sine, cosine }) => {
    return (Math.atan2(toNumber(sine), toNumber(cosine)) * 180) / Math.PI;
  });
  return [across === 180 ? -180 : (across ?? 0), high ?? 0];
}

export function lengthOf(vector: Vector): Precise {
  return root(dot(vector, vector));
}

function metres(length: number): Precise {
  return precise(exactly(length));
}
