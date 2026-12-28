import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Away, View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { ballOf, largestRadius, thingIn } from './ground.ts';
import { furthestByShare } from './growth.ts';
import {
  between,
  eyeOf,
  eyeOver,
  frameOf,
  groundOf,
  lengthOf,
  middleOf,
  noGround,
  overGround,
  overNamed,
  ownPlace,
  rightOfTop,
  starAxes,
  turnedLeft,
} from './pin.ts';
import { exactly, type Precise, precise, toNumber } from './precise.ts';
import { gently, shorterWay } from './sides.ts';
import { type Axes, add, along, dot, scaled, subtract, type Vector } from './vectors.ts';

/*
 * What a view shows: which place is in the middle of the picture, and which way right and up in it lie. Each step is a
 * sentence of decision note D-0024, D-0041 or D-0044. Nothing here tips the eye over yet. What a person does to a view
 * is in `moves.ts`.
 */

export interface Picture {
  /** What the eye looks at. For a ball that is its middle, however close the view is to its surface. */
  readonly middle: Vector;
  /** How high over that the place in the middle of the picture lies, toward the eye. How near a place is counts from there. */
  readonly high: Precise;
  /** Right and up in the picture, and the way to the eye. */
  readonly eye: Axes;
}

/** The picture of a view. What a click left over moves it and turns it. */
export function pictureOf(world: World, view: View): Picture {
  const aim = aimOf(world, view);
  if (!view.away) return aim;
  const { since, by, turned } = view.away;
  const left = leftOver(view);
  const eye = turnedLeft(aim.eye, left.turn * turned);
  const [right, up, nearer] = by.map((widths) => metres(left.length * widths * since));
  return { ...aim, middle: subtract(aim.middle, along(eye, [right ?? 0n, up ?? 0n, nearer ?? 0n])), eye };
}

/** How much a click at some width still counts: all of it there, and nothing at 16 times or a 16th of that width. */
export function leftSince(click: number, width: number): number {
  return 1 - gently(Math.abs(Math.log2(width / click)) / Math.log2(limits.pictures.leftOver.times));
}

/**
 * How much of what was left over still counts, of a turn and of a length. On the way in a length also shrinks with the
 * width, so that it never grows in the picture.
 */
export function leftOver({ width, away }: View): { readonly turn: number; readonly length: number } {
  if (!away) return { turn: 0, length: 0 };
  const turn = leftSince(away.since, width);
  return { turn, length: turn * Math.min(1, width / away.since) };
}

/** The picture that a view is on its way to. */
export function aimOf(world: World, view: View): Picture {
  const { chosen, date, width } = view;
  const { about } = aboutAt(world, chosen, date);
  const high = highOver(world, about, date, width);
  if (frameOf(world, view) === 'stars') {
    return { middle: middleOnTheWay(world, about, date, width), high, eye: eyeOnTheWay(world, view) };
  }
  const { body } = groundOf(world, view) ?? noGround(chosen);
  return { middle: middleOnTheWay(world, body, date, width), high, eye: eyeOnItsWay(world, view, body) };
}

/**
 * How high the place in the middle of a picture lies over the middle of a ball. It rises to the surface that faces the
 * eye. It begins to at a width of 45 radii, which is where the ground of a body at rest comes in front, and it is there
 * at half that width. So nothing jumps on the way in, not even how near it is.
 */
function highOver(world: World, id: Id, date: ExactDate, width: number): Precise {
  const { radius = 0 } = ballOf(world, id, date) ?? {};
  const from = limits.pictures.groundJoin.atRadii * radius;
  return metres(radius * gone(width, from, from / 2));
}

/**
 * The middle of something in space, or a place between it and the middle of what lies round it. That one is on its way
 * from what lies round it in turn, and is never behind: as much of its way is done, at least. What goes outward with the
 * thing that it lies in counts as far out as it ever is, so nothing slides because that thing grows.
 */
function middleOnTheWay(world: World, id: Id, date: ExactDate, width: number, atLeast = 0): Vector {
  const { parent } = thingIn(world, id);
  const middle = middleOf(world, id, date);
  if (parent === undefined) return middle;
  const away = subtract(middle, middleOf(world, parent, date));
  const { fromTimes, toTimes } = limits.pictures.wayIn;
  const far = Math.max(toNumber(lengthOf(away)), furthestByShare(world, id));
  const share = Math.max(atLeast, gone(width, fromTimes * far, toTimes * far));
  return add(middleOnTheWay(world, parent, date, width, share), scaled(away, precise(exactly(share))));
}

/** The eye among the stars. Up in the picture goes from the up of what lies round a thing to its own on the way in. */
function eyeOnTheWay(world: World, view: View): Axes {
  const turns = turnsOfTop(world, view).map(({ toGo, by }) => toGo * by);
  return turnedLeft(
    eyeOf(world, view, 'stars'),
    turns.reduce((sum, by) => sum + by),
  );
}

/** A turn of the top of the picture to the up of a thing, in degrees to the right, and how much of it is still to go. */
interface Turn {
  readonly to: Id;
  readonly by: number;
  readonly toGo: number;
}

/**
 * The turns that lead from the up of the chosen thing to the top of the picture. The first goes to the up of what the
 * view is about, which may stand in for that thing. Each of the others goes from the up of a thing to that of what lies
 * round it, the shorter way, as far as the way in to that thing is not done yet. No step of it is behind the one below.
 */
export function turnsOfTop(world: World, view: View): readonly Turn[] {
  const { chosen, date, width } = view;
  const eye = eyeOf(world, view, 'stars');
  let id = aboutAt(world, chosen, date).about;
  let own = rightOfTop(eye, starAxes(world, id)[2]) ?? 0;
  const turns: Turn[] = [{ to: id, by: own, toGo: 1 }];
  for (let done = 0; ; ) {
    const { parent } = thingIn(world, id);
    if (parent === undefined) return turns;
    const around = rightOfTop(eye, starAxes(world, parent)[2]) ?? own;
    done = Math.max(done, upOnTheWay(world, id, date, width));
    turns.push({ to: parent, by: shorterWay(around - own), toGo: 1 - done });
    [id, own] = [parent, around];
  }
}

/**
 * How far up has turned to that of a thing. It has done so before the ground comes in front, however close the two lie,
 * and however large the ball becomes. So nothing turns as a ball comes, goes or grows. It takes as many doublings
 * wherever it ends.
 */
function upOnTheWay(world: World, id: Id, date: ExactDate, width: number): number {
  const { parent = id } = thingIn(world, id);
  const now = toNumber(lengthOf(subtract(middleOf(world, id, date), middleOf(world, parent, date))));
  const far = Math.max(now, furthestByShare(world, id));
  const { groundJoin, wayIn } = limits.pictures;
  const last = Math.max(far / wayIn.topAtPartOf, groundJoin.atRadii * largestRadius(world, id));
  return gone(width, wayIn.fromTimes * wayIn.topAtPartOf * last, last);
}

/**
 * The eye over the ground. After a click or a drag it is on its way from the place that the ground pair names to the
 * thing's own. The plate under the thing carries the whole way.
 */
function eyeOnItsWay(world: World, view: View, body: Id): Axes {
  const [own, left] = [ownPlace(world, view), leftOver(view).length];
  const to = overGround(world, view, body);
  if (left === 0 || !own) return eyeOver(world, view, body, to);
  return eyeOver(world, view, body, between(overNamed(world, view, body, own.plate), to, 1 - left));
}

/** Where a place is seen from the middle of the picture: to the right, upward and toward the eye, in widths of it. */
export function seenAt({ middle, high, eye }: Picture, width: number, place: Vector): Away['by'] {
  const away = subtract(place, middle);
  const [right = 0n, up = 0n, nearer = 0n] = eye.map((axis) => dot(away, axis));
  const [aside = 0, above = 0, toward = 0] = [right, up, nearer - high].map(toNumber);
  return [aside / width, above / width, toward / width];
}

/** How much of a change is done that begins at one width and ends at another. It starts and stops gently. */
function gone(width: number, from: number, to: number): number {
  return from === 0 ? 0 : gently(Math.log2(from / width) / Math.log2(from / to));
}

function metres(length: number): Precise {
  return precise(exactly(length));
}
