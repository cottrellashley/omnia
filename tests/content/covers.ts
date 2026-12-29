import { directionOf } from '../../contract/directions.ts';
import type { Ground } from '../../contract/ground.ts';
import type { Pair, Place } from '../../contract/places.ts';
import { compassAt, type Offset, offsetOf } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import { inOne } from '../oracles/time.ts';
import { cosmos } from './sky.ts';

/*
 * What lies on a piece of ground of the block, read straight out of its recipe: at a place, by its longitude and latitude,
 * and on a date.
 */

const EARTH = 6.371e6;

export function thingOf(id: string) {
  const thing = cosmos.things.find((thing) => thing.id === id);
  if (!thing) throw new Error(`The block has no thing "${id}".`);
  return thing;
}

export function groundOf(id: string): Ground {
  const ground = cosmos.parts.find((part): part is Ground => part.kind === 'ground' && part.of === id);
  if (!ground) throw new Error(`"${id}" has no ground.`);
  return ground;
}

/** Where a place lies on the ground of a thing, in metres east and north of its middle. */
export function placeOn(id: string, at: Pair): Offset {
  const place = thingOf(id).place as Extract<Place, { readonly ground: unknown }>;
  return offsetOf(compassAt(place.ground), directionOf(at), EARTH);
}

export function lasts(life: Life | undefined, date: ExactDate): boolean {
  if (!life) return true;
  return inOne(life.start.date) <= inOne(date) && (!life.end || inOne(date) < inOne(life.end.date));
}

export function isIn(outline: readonly Offset[], [east, north]: Offset): boolean {
  return outline.reduce((isInside, [x, y], at) => {
    const [toX, toY] = outline[(at + 1) % outline.length] as Offset;
    const crosses = y > north !== toY > north && east < x + ((north - y) / (toY - y)) * (toX - x);
    return crosses ? !isInside : isInside;
  }, false);
}

/** What lies on top at a place on a date, by the name of its layer. */
export function coverAt({ layers }: Ground, at: Offset, date: ExactDate): string | undefined {
  return layers.findLast((layer) => {
    return layer.shapes.some(
      (shape) => 'outline' in shape && lasts(shape.life, date) && isIn(shape.outline, at),
    );
  })?.name;
}
