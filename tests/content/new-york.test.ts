import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { parseAllDocuments } from 'yaml';
import { directionOf } from '../../contract/directions.ts';
import { type Heights, heightAt } from '../../contract/ground.ts';
import type { Place } from '../../contract/places.ts';
import { compassAt, degreesOf, type Offset, offsetOf } from '../../contract/plane.ts';

/*
 * The way down into New York ends at one brick. That brick is a thing of its own, and the wall works out its bricks by
 * rule. So only this test holds the one against the other.
 */

const FOLDER = resolve(import.meta.dirname, '../../content/new-york');
const RADIUS = 6.371e6;

type OnGround = Extract<Place, { readonly ground: unknown }>;

interface Building {
  readonly style: string;
  readonly outline: readonly Offset[];
  readonly height: number;
}

interface Told {
  readonly heights: Heights;
  readonly styles: readonly { readonly name: string; readonly material: string }[];
  readonly buildings: readonly Building[];
}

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
