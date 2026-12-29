import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { parseAllDocuments } from 'yaml';
import { directionOf } from '../../contract/directions.ts';
import { type Heights, heightAt } from '../../contract/ground.ts';
import type { Place } from '../../contract/places.ts';
import { compassAt, degreesOf, type Offset, offsetOf } from '../../contract/plane.ts';
import { readWorld } from '../../contract/world.ts';
import { withChronologies } from '../../cook/command/chronology.ts';
import { recipesIn, recipesSharedBy, TOP } from '../../cook/command/recipes.ts';
import { noDeadEnds } from '../../cook/dead-ends.ts';

/* The way down into New York. */

const FOLDER = resolve(import.meta.dirname, '../../content/new-york');
const RADIUS = 6.371e6;

type OnGround = Extract<Place, { readonly ground: unknown }>;

interface Building {
  readonly style: string;
  readonly outline: readonly Offset[];
  readonly height: number;
}

interface Told {
  readonly layers: readonly { readonly shapes: readonly unknown[] }[];
  readonly crowds: readonly { readonly groups: readonly unknown[] }[];
  readonly heights: Heights;
  readonly styles: readonly { readonly name: string; readonly material: string }[];
  readonly buildings: readonly Building[];
}

test('nothing in New York is a dead end', () => {
  const own = recipesIn(resolve(FOLDER, '../cosmos'));
  const files = withChronologies([...own, ...recipesSharedBy(own).files], TOP).map(({ path, text }) => {
    return { path, text: path === 'content/new-york/ground.json' ? oneOfEach(text) : text };
  });
  expect(readWorld(files, noDeadEnds).faults).toBeUndefined();
});

/** The ground with one shape of each layer and one building, which says as much of what things are made of as the whole. */
function oneOfEach(text: string): string {
  const [ground] = JSON.parse(text) as [Told];
  const layers = ground.layers.map((layer) => ({ ...layer, shapes: layer.shapes.slice(0, 1) }));
  const crowds = ground.crowds.map((crowd) => ({ ...crowd, groups: crowd.groups.slice(0, 1) }));
  return JSON.stringify([{ ...ground, layers, crowds, buildings: ground.buildings.slice(0, 1) }]);
}

/* That brick is a thing of its own, and the wall works out its bricks by rule. So only this holds one against the other. */
test('the brick at the end of the way lies in a wall of brick, and faces as the wall does', () => {
  const [ground] = JSON.parse(readFileSync(resolve(FOLDER, 'ground.json'), 'utf8')) as [Told];
  const things = parseAllDocuments(readFileSync(resolve(FOLDER, 'town.yaml'), 'utf8'));
  const [town, brick] = ['town', 'brick'].map((name) => {
    return things.map((one) => one.toJS()).find(({ thing }) => thing === `block:new-york/${name}`).place;
  }) as [OnGround, OnGround];
  const here = offsetOf(compassAt(town.ground), directionOf(brick.ground), RADIUS);

  const walls = ground.buildings.flatMap(({ outline, ...building }) => {
    return outline.map((from, at) => ({ building, from, to: outline[(at + 1) % outline.length] as Offset }));
  });
  const [nearest] = walls
    .map((wall) => ({ ...wall, away: awayFrom(here, wall.from, wall.to) }))
    .sort((one, other) => one.away - other.away) as [(typeof walls)[0] & { away: number }];
  expect(nearest.away).toBeLessThan(0.01);

  const { building, from, to } = nearest;
  expect(ground.styles.find(({ name }) => name === building.style)?.material).toBe('brick');
  // An outline goes round against the clock, so the way out of it is a quarter turn to the right of each side.
  const out = degreesOf(to[1] - from[1], from[0] - to[0]);
  const turn = (out - (brick.faces as number) + 360) % 360;
  expect(Math.min(turn, 360 - turn)).toBeLessThan(0.1);
  const over = (brick.height as number) - heightAt(ground.heights, here);
  expect(over).toBeGreaterThan(2);
  expect(over).toBeLessThan(building.height);
});

/** How many metres a place lies from a wall. */
function awayFrom([east, north]: Offset, from: Offset, to: Offset): number {
  const [long, wide] = [to[0] - from[0], to[1] - from[1]];
  const along = ((east - from[0]) * long + (north - from[1]) * wide) / (long * long + wide * wide);
  const share = Math.max(0, Math.min(1, along));
  return Math.hypot(east - from[0] - share * long, north - from[1] - share * wide);
}
