import { join, resolve } from 'node:path';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import { recipesIn, recipesSharedBy } from '../../cook/command/recipes.ts';
import { groundAxes, middleOf, starAxes } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { type Axes, dot, subtract, type Vector } from '../oracles/vectors.ts';
import { worldIn } from '../worlds/worlds.ts';

/* Our own block, and where its bodies stand on a date, as the slow oracles have it. */

const own = recipesIn(join(resolve(import.meta.dirname, '../..'), 'content/cosmos'));
const shared = recipesSharedBy(own).files;

/** The ground of New York, and what adds to it. That takes ten seconds to read, and nothing in the sky rests on it. */
const GROUND = ['ground.json', 'bridges.yaml', 'landmarks.yaml', 'statue.yaml'].map(
  (file) => `content/new-york/${file}`,
);
export const cosmos = worldIn([...own, ...shared].filter(({ path }) => !GROUND.includes(path)));

export type Way = readonly [x: number, y: number, z: number];

export function inCosmos(name: string): Id {
  return `block:cosmos/${name}`;
}

export function dateOf(words: string): ExactDate {
  const { value } = gregorian('2000-01-01').value?.read(words) ?? {};
  if (!value) throw new Error(`"${words}" is no date.`);
  return value.from;
}

/** Which way one thing lies from another, along the axes of the Solar System, and how far. */
export function seen(
  from: string,
  to: string,
  date: ExactDate,
): { readonly out: Way; readonly distance: number } {
  const [here, there] = [from, to].map((name) => middleOf(cosmos, inCosmos(name), date)) as [Vector, Vector];
  const way = alongAxes(starAxes(cosmos, inCosmos('solar-system')), subtract(there, here));
  const distance = Math.hypot(...way);
  return { out: way.map((part) => part / distance) as unknown as Way, distance };
}

/** The place on the ground of one thing that has another right above it. */
export function placeUnder(
  on: string,
  above: string,
  date: ExactDate,
): readonly [longitude: number, latitude: number] {
  const [here, there] = [on, above].map((name) => middleOf(cosmos, inCosmos(name), date)) as [Vector, Vector];
  const [x, y, z] = alongAxes(groundAxes(cosmos, inCosmos(on), date), subtract(there, here));
  return [Math.atan2(y, x), Math.asin(z / Math.hypot(x, y, z))].map(
    (angle) => (angle * 180) / Math.PI,
  ) as unknown as [number, number];
}

/** The axes of a thing that keep still against the stars. */
export function axesOf(id: Id): readonly [Way, Way, Way] {
  return starAxes(cosmos, id).map((way) => way.map(toNumber)) as unknown as readonly [Way, Way, Way];
}

/** How many degrees lie between two directions. */
export function between(one: Way, other: Way): number {
  const cosine = one.reduce((sum, part, at) => sum + part * (other[at] as number), 0);
  return (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI;
}

function alongAxes(axes: Axes, way: Vector): Way {
  return axes.map((axis) => toNumber(dot(axis, way))) as unknown as Way;
}
