import type { Id } from '../../contract/names.ts';
import type { HeadingOutside } from '../../contract/outside.ts';
import { HEADING_HOLDS, HEADINGS_MEET, TILT } from '../../contract/tilt.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { bodyUnder, isStable, largestRadius, placeOnGround, smallestRadius, widthsOfLean } from './ground.ts';
import { highestOn } from './heights.ts';
import { eyeOnPlate, frameOf, groundAxes, groundOf, lengthOf, rightOfTop, turnedLeft } from './pin.ts';
import { toNumber } from './precise.ts';
import { gently, inTurns, shorterWay, side } from './sides.ts';
import { type Axes, along, subtract, turned } from './vectors.ts';

/*
 * How far the eye leans back over a ground, and which way is up there. Each step is a sentence of decision note D-0101.
 * Both follow from the place under the eye, the width and the date, and in a view of its own from nothing else.
 */

/**
 * How far the eye of a view leans back from straight above the place under it, in degrees. Among the stars it never does.
 * What a click left over can give the picture perspective for a while. So the lean counts for as much as that is flat.
 */
export function tiltOf(world: World, view: View, flat: number): number {
  return TILT * leaning(world, view) * flat;
}

/**
 * How much of the lean is done, from 0 up to 1. It goes by the doublings between the two widths that the body gives. While
 * the ground of a body comes or goes, only as much of the lean counts as there is of the ground. While its ball is smaller
 * then than its ground ever is, the two widths are smaller by as much.
 */
function leaning(world: World, view: View): number {
  const ground = groundOf(world, view);
  if (!ground || frameOf(world, view) === 'stars') return 0;
  const { body, phase, from = phase, share, radius } = ground;
  const [before, after] = [from, phase].map((one) => (isStable(one) ? 1 : 0)) as [number, number];
  const { from: first, to: last } = widthsOfLean(world, body);
  const asLarge = Math.min(1, radius / smallestRadius(world, body));
  const done = gently(Math.log2((first * asLarge) / view.width) / Math.log2(first / last));
  return done * (before + (after - before) * gently(share));
}

/** An eye that has leaned back by so many degrees. It turns about right, and away from the way that is up in the picture. */
export function leant([right, up, toEye]: Axes, degrees: number): Axes {
  const by = inTurns(degrees);
  return [right, turned(up, right, by), turned(toEye, right, by)];
}

/**
 * How far to the left the picture is turned over a place, so that up there is the heading of the ground close by. The eye
 * is given with north at the top and straight above the place. It comes in with the lean.
 */
export function toHeading(world: World, view: View, body: Id, north: Axes): number {
  const share = leaning(world, view);
  if (share === 0) return 0;
  const { date, width } = view;
  const { radius } = groundOf(world, view) ?? { radius: 0 };
  const axes = groundAxes(world, body, date);
  const all = headingsOn(world, body).map(({ place, plate, across, heading, highest }) => {
    const over = eyeOnPlate(world, body, side(place), plate, date).map((way) => along(axes, way));
    const [, up, way] = turnedLeft(over as unknown as Axes, heading);
    const far = 2 * Math.asin(Math.min(1, toNumber(lengthOf(subtract(way, north[2]))) / 2)) * radius;
    const own = shorterWay(heading);
    return {
      // So many widths does the place lie beyond the edge of that ground, and beyond all that can stick out over it.
      off: Math.max(0, (far - across / 2 - Math.max(0, highest)) / width),
      turn: own + shorterWay((rightOfTop(north, up) ?? own) - own),
    };
  });
  if (all.length === 0) return 0;
  const nearest = Math.min(...all.map(({ off }) => off));
  const { to, goneAt } = HEADING_HOLDS;
  const holds = nearest <= to ? 1 : 1 - gently(Math.log2(nearest / to) / Math.log2(goneAt / to));
  if (holds === 0) return 0;
  const counts = all.map(({ off }) => 1 - gently((off - nearest) / HEADINGS_MEET));
  const sum = all.reduce((sum, { turn }, at) => sum + turn * (counts[at] ?? 0), 0);
  return (share * holds * sum) / counts.reduce((sum, count) => sum + count, 0);
}

/** Every piece of ground on a body: where it lies, how wide it is, how high anything on it reaches, and which way is up. */
export function headingsOn(world: World, body: Id): readonly HeadingOutside[] {
  return world.parts.flatMap((part): HeadingOutside[] => {
    if (part.kind !== 'ground' || bodyUnder(world, part.of) !== body) return [];
    const { ground: place, plate, height = 0 } = placeOnGround(world, part.of) ?? { ground: [0, 0] as const };
    const { across, heading } = part;
    const highest = onceIn(world, part.of, () => highestOn(part, height, largestRadius(world, body)));
    return [{ place, ...(plate !== undefined && { plate }), across, heading, highest }];
  });
}

/** How high each piece of ground of a world reaches. It is slow to work out, and never changes. */
const HIGHEST = new WeakMap<World, Map<Id, number>>();

function onceIn(world: World, id: Id, workedOut: () => number): number {
  const known = HIGHEST.get(world) ?? new Map<Id, number>();
  HIGHEST.set(world, known);
  const highest = known.get(id) ?? workedOut();
  known.set(id, highest);
  return highest;
}
