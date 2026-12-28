import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import type { Spot } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { placeOnGround } from '../oracles/ground.ts';
import { drawnAt, type Picture, pictureOf, placeAt } from '../oracles/picture.ts';
import { frameOf, groundAxes, groundOf, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { add, along, dot, subtract, type Vector } from '../oracles/vectors.ts';
import { WINDOW } from './views.ts';

/* How far apart two views show the same things, as the oracles have it. */

/** The most that a crossing may make the picture jump, in pixels. What is rounded off is far less. */
export const JUMP = limits.pictures.jump.atMostPixels / 100;
export const PIXELS = Math.min(WINDOW.across, WINDOW.down);
/** The least turn that a view holds, in radians. */
export const LEAST = 1e-9;
/**
 * How closely a view names a place on a ball, in radii of it. A pair that says the same up to this stays as it is, to
 * the last digit. The two sides of an instant are a nanosecond apart, and in that a ground turns on by less.
 */
export const GRAIN = 1e-12;

/**
 * Places in a picture, in widths of it: its middle, one before that and to the left of it, and one behind it and to the
 * right. A picture that is moved, turned, seen from another side, or as wide or as deep as it was not, shows one of them
 * elsewhere.
 */
const PLACES: readonly Spot[] = [
  [0, 0, 0],
  [-0.4, 0.3, 0.6],
  [1, -0.7, -2],
];

/**
 * How far apart two views draw the same place, in pixels. Where they are at two dates, everything has moved. So the places
 * are counted from what the picture is about, and with the ground in front along the ground.
 */
export function pixelsApart(world: World, view: View, other: View): number {
  const views = [view, other] as const;
  const [one, two] = views.map((side) => pictureOf(world, side)) as [Picture, Picture];
  const { about } = aboutAt(world, view.chosen, view.date);
  const [from, to] = views.map(({ date }) => spaceOf(world, about, date)) as [Vector, Vector];
  const [ground, others] = views.map((side) => frameOf(world, side) === 'ground' && groundOf(world, side));
  const again = (way: Vector): Vector => {
    if (!ground || !others || ground.body !== others.body) return way;
    const [axes, now] = views.map(({ date }) => groundAxes(world, ground.body, date));
    if (!axes || !now) return way;
    return along(now, [dot(way, axes[0]), dot(way, axes[1]), dot(way, axes[2])]);
  };
  const apart = PLACES.map((seen) => {
    const place = placeAt(one, seen);
    const [here, there] = [drawnAt(one, place), drawnAt(two, add(to, again(subtract(place, from))))];
    return here && there ? Math.hypot(here[0] - there[0], here[1] - there[1]) : Number.POSITIVE_INFINITY;
  });
  // Close to a ball the eye stands over a place on it, and a view names that no more closely, with a ground or without.
  const grain = (GRAIN * (ground ? ground.radius : toNumber(one.high))) / two.width;
  return Math.max(0, Math.max(...apart) - 3 * grain) * PIXELS;
}

/** The middle of the thing in space that something is or lies on. */
function spaceOf(world: World, id: Id, date: ExactDate): Vector {
  const parent = world.things.find((thing) => thing.id === id)?.parent;
  return placeOnGround(world, id) && parent ? spaceOf(world, parent, date) : middleOf(world, id, date);
}
