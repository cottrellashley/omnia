import { join, resolve } from 'node:path';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import { recipesIn, recipesSharedBy } from '../../cook/command/recipes.ts';
import { ballAt } from '../oracles/ground.ts';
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

const TODAY = dateOf('2026-09-22');

/** Where something stands in the sky over the Earth, in degrees round it and north, as the star lists of 2000 count them. */
export function placeInSky(name: string, date = TODAY): readonly [round: number, north: number] {
  const { out } = seen('earth', name, date);
  const { north, spring } = sky();
  const round = Math.atan2(dotOf(out, crossed(north, spring)), dotOf(out, spring));
  return [(round * 180) / Math.PI, (Math.asin(dotOf(out, north)) * 180) / Math.PI];
}

/** How bright something looks that gives so many watts, on the scale of the old star lists: 5 less is 100 times as bright. */
export function looksOf(name: string, watts: number, date = TODAY): number {
  const arrives = (from: string, watts: number) => watts / seen('earth', from, date).distance ** 2;
  const sun = ballAt(cosmos, inCosmos('sun'), date)?.light?.watts ?? 0;
  return -26.74 - 2.5 * Math.log10(arrives(name, watts) / arrives('sun', sun));
}

let kept: { readonly north: Way; readonly spring: Way } | undefined;

/** Two directions along the axes of the Solar System: the north of the sky, and where the Sun stands at the start of spring. */
export function sky(): { readonly north: Way; readonly spring: Way } {
  // The north of the sky stands right over that of the Earth. The Sun was there on the 20th of March in 2000, at 7:35.
  kept ??= {
    north: inSolarSystem(axesOf(inCosmos('earth'))[2]),
    spring: seen('earth', 'sun', dateOf('2000-03-20 07:35')).out,
  };
  return kept;
}

/** A direction of the universe, along the axes of the Solar System. */
export function inSolarSystem(way: Way): Way {
  const [x, y, z] = axesOf(inCosmos('solar-system')).map((axis) => dotOf(axis, way)) as unknown as Way;
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
}

export function dotOf(one: Way, other: Way): number {
  return one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
}

export function crossed([a, b, c]: Way, [x, y, z]: Way): Way {
  return [b * z - c * y, c * x - a * z, a * y - b * x];
}

/** How many degrees lie between two directions. */
export function between(one: Way, other: Way): number {
  const cosine = one.reduce((sum, part, at) => sum + part * (other[at] as number), 0);
  return (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI;
}

function alongAxes(axes: Axes, way: Vector): Way {
  return axes.map((axis) => toNumber(dot(axis, way))) as unknown as Way;
}
