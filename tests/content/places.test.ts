import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import { reachAt } from '../../contract/growth.ts';
import type { Pair, Place } from '../../contract/places.ts';
import { compassAt, type Offset, offsetOf } from '../../contract/plane.ts';
import type { Thing } from '../../contract/things.ts';
import { cosmos } from './sky.ts';

/* The places of New York that a visitor finds by name: its quarters, its landmarks, and one house on the way down. */

const RADIUS = 6.371e6;
type OnGround = Extract<Place, { readonly ground: unknown }>;

interface Building {
  readonly outline: readonly Offset[];
  readonly height: number;
  readonly 'roof height'?: number;
}

const FILE = resolve(import.meta.dirname, '../../content/new-york/ground.json');
const [{ across, buildings }] = JSON.parse(readFileSync(FILE, 'utf8')) as [
  { readonly across: number; readonly buildings: readonly Building[] },
];

const inTown = new Map(
  cosmos.things.flatMap((thing): [string, Thing][] => {
    const [, name] = thing.id.split('block:new-york/');
    return name === undefined ? [] : [[name, thing]];
  }),
);
const placeOf = (thing: Thing) => thing.place as OnGround;
const reachOf = ({ reach, life }: Thing) => (reach ? reachAt(reach, life.start.date, life.start.date) : 0);
const middle = placeOf(inTown.get('town') as Thing).ground;

/** Where a thing lies on the map of the town, in metres from its middle. */
const onMap = (thing: Thing) => offsetOf(compassAt(middle), directionOf(placeOf(thing).ground), RADIUS);

test('every place with a name lies on the map', () => {
  const places = [...inTown].filter(([name]) => name !== 'town');
  expect(places.length).toBeGreaterThan(40);
  const off = places.filter(([, thing]) => Math.hypot(...onMap(thing)) > across / 2);
  expect(off.map(([name]) => name)).toEqual([]);
});

test('a building with a name stands where the map has one, and whoever flies to it sees all of it', () => {
  const named = [...inTown].filter(([name, { evidence }]) => {
    const isOnMap = evidence[0]?.source === 'block:new-york/map';
    // No house stands in the midst of a square or of a bridge.
    return isOnMap && !name.endsWith('-bridge') && !['town', 'brick', 'times-square'].includes(name);
  });
  expect(named.length).toBeGreaterThan(20);
  for (const [name, thing] of named) {
    const at = onMap(thing);
    const tops = buildings.flatMap(({ outline, height, 'roof height': roof = 0 }) => {
      return isInside(at, outline) ? [height + roof] : [];
    });
    expect(tops, name).not.toEqual([]);
    // A flight ends where the picture is 2.5 reaches wide, with the foot in its middle and the eye at a slant of 45 degrees.
    expect(Math.max(...tops) * Math.SQRT1_2, name).toBeLessThan(1.25 * reachOf(thing));
  }
});

test('whoever zooms in from the first view goes by a quarter and a house to a brick', () => {
  const pair = cosmos.release.firstView.angles.ground as Pair;
  const way = ['town', 'soho', 'house', 'brick'].map((name) => inTown.get(name) as Thing);
  for (const thing of way) expect(pastBy(pair, thing), thing.id).toBeLessThan(reachOf(thing));
  expect(way.slice(1).map(({ parent }) => parent)).toEqual(way.slice(0, -1).map(({ id }) => id));
});

/** How far from a thing the line of sight goes by, in a flat picture at a slant with this place of the ball in its middle. */
function pastBy(pair: Pair, thing: Thing): number {
  const { ground, height = 0 } = placeOf(thing);
  const [east, north] = offsetOf(compassAt(pair), directionOf(ground), RADIUS);
  return Math.hypot(east, (north + height) * Math.SQRT1_2);
}

/** Whether a line to the east crosses the outline an odd number of times. */
function isInside([east, north]: Offset, outline: readonly Offset[]): boolean {
  const crossed = outline.filter(([e, n], at) => {
    const [nextE, nextN] = outline[(at + 1) % outline.length] as Offset;
    if (n > north === nextN > north) return false;
    return e + ((north - n) / (nextN - n)) * (nextE - e) > east;
  });
  return crossed.length % 2 === 1;
}
