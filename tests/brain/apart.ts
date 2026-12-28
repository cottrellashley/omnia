import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import type { Spot } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { placeOnGround } from '../oracles/ground.ts';
import { type Picture, pictureOf, seenAt } from '../oracles/picture.ts';
import { frameOf, groundAxes, groundOf, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { type Axes, dot, subtract, type Vector } from '../oracles/vectors.ts';
import { WINDOW } from './views.ts';

/* How far apart two views show the same things, as the oracles have it. */

/** The most that a crossing may make the picture jump, in pixels. What is rounded off is far less. */
export const JUMP = limits.pictures.jump.atMostPixels / 100;
export const PIXELS = Math.min(WINDOW.across, WINDOW.down);
/** The least turn that a view holds, in radians. */
export const LEAST = 1e-9;
/**
 * How closely a view names a place on a ground, in radii of it. A pair that says the same up to this stays as it is, to
 * the last digit. The two sides of an instant are a nanosecond apart, and in that a ground turns on by less.
 */
export const GRAIN = 1e-12;

/**
 * How far apart two views show the same place, in pixels, up to one width from the middle of the picture. Where they
 * are at two dates, everything has moved. So they are compared by where they show what the picture is about, and with
 * the ground in front the eye is counted along the ground.
 */
export function pixelsApart(world: World, view: View, other: View): number {
  const views = [view, other] as const;
  const [one, two] = views.map((side) => pictureOf(world, side)) as [Picture, Picture];
  const { about } = aboutAt(world, view.chosen, view.date);
  const [from, to] = views.map(({ date, width }, at) => {
    return seenAt(at === 0 ? one : two, width, spaceOf(world, about, date));
  }) as [Spot, Spot];
  const [ground, others] = views.map((side) => frameOf(world, side) === 'ground' && groundOf(world, side));
  const isOnOne = ground && others && ground.body === others.body;
  const [, turn, side] = views
    .map(({ date }, at) => {
      const { eye } = at === 0 ? one : two;
      return isOnOne ? seenAlong(groundAxes(world, ground.body, date), eye) : eye;
    })
    .reduce((eye, last) => eye.map((axis, at) => subtract(axis, last[at] ?? axis)))
    .map(lengthOf) as [number, number, number];
  // With the ground in front, the middle is that of the body, and the eye stands over a place on its ground.
  const over = ground ? (Math.max(0, side - GRAIN) * ground.radius) / view.width : 0;
  // A turn that counts for nothing in the picture moves what lies far beside it by more.
  const aside = Math.max(0, Math.hypot(to[0] - from[0], to[1] - from[1]) - LEAST * Math.hypot(...from));
  return (aside + turn + side + over) * PIXELS;
}

/** The middle of the thing in space that something is or lies on. */
function spaceOf(world: World, id: Id, date: ExactDate): Vector {
  const parent = world.things.find((thing) => thing.id === id)?.parent;
  return placeOnGround(world, id) && parent ? spaceOf(world, parent, date) : middleOf(world, id, date);
}

function lengthOf(way: Vector): number {
  return Math.hypot(...way.map((share) => toNumber(share)));
}

/** Some directions, counted along three axes. */
function seenAlong([x, y, z]: Axes, ways: Axes): Vector[] {
  return ways.map((way) => [dot(way, x), dot(way, y), dot(way, z)]);
}
