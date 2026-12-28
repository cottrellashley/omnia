import { describe, expect, test } from 'vitest';
import { fallOf } from '../../contract/crowds.ts';
import { cross, dot } from '../../contract/directions.ts';
import { amountAt, cutOf, IN_CELL, type Rule } from '../../contract/members.ts';
import { cellsInSight, type Eye, membersInSight } from '../../engine/brain/cells.ts';
import type { Vector } from '../../engine/brain/vectors.ts';
import { everyMember } from '../oracles/strewn.ts';
import { type Chances, chances } from './views.ts';

/*
 * The brain names the cells of which a picture shows anything. Here every member of a small swarm is looked at by itself.
 * Each one that is in the picture, and bright enough, has to be among those that the brain names.
 */

const LIGHT = { watts: { least: 1, most: 2000 }, kelvin: { least: 3000, most: 9000 } };
const day = { days: 100, nanoseconds: 0 };

const RULES: readonly (readonly [string, Rule])[] = [
  ['a ball', { seed: 1, count: 30_000, each: { light: LIGHT }, spread: { ball: { radius: 5, half: 0.8 } } }],
  ['an even ball', { seed: 2, count: 30_000, each: { light: LIGHT }, spread: { ball: { radius: 5 } } }],
  [
    'a disc whose bands go round',
    {
      seed: 3,
      count: 60_000,
      each: { light: LIGHT },
      spread: { disc: { radius: 5, half: 1.6, thick: 0.15 } },
      rounds: { way: 'at one speed', period: day, radius: 2 },
    },
  ],
  [
    'a thin ring',
    {
      seed: 4,
      count: 30_000,
      each: { light: LIGHT },
      spread: { disc: { radius: 5, hole: 3, thick: 0.001 } },
    },
  ],
  ['a web', { seed: 5, count: 30_000, each: { light: LIGHT }, spread: { web: { radius: 5, voids: 0.7 } } }],
];

describe.each(RULES)('the cells of %s', (_, rule) => {
  const cut = cutOf(rule);
  const members = everyMember(rule);
  const lot = chances(7n);
  const { watts } = LIGHT;
  const fall = fallOf(watts, cut);

  test('hold every member that a picture shows', () => {
    let seen = 0;
    for (let turn = 0; turn < 60; turn += 1) {
      const eyes = anyEyes(lot, cut.bands, 'web' in rule.spread && lot.isSo());
      const seenFrom = 0.002 * 10 ** lot.between(0, 2.5);
      // Where a picture has no room for all, the cells found for fainter ones are looked through for the brighter ones.
      const near = cellsInSight(rule, eyes, watts, seenFrom * lot.between(1, 3));
      const cells = membersInSight(rule, near, watts, seenFrom);
      const many = new Map(cells.map(({ cell, members }) => [`${cell.level} ${cell.seed}`, members]));
      expect(many.size).toBe(cells.length);
      for (const { place, rank, cell, number } of members) {
        const eye = eyes[cell.band] as Eye;
        if (!isSeen(eye, place, seenFrom * Math.sqrt(amountAt(fall, rank)))) continue;
        seen += 1;
        expect(number, `a member of level ${cell.level}`).toBeLessThan(
          many.get(`${cell.level} ${cell.seed}`) ?? 0,
        );
      }
    }
    expect(seen).toBeGreaterThan(1000);
  });

  test('are named the same whoever asked before', () => {
    const eyes = anyEyes(lot, cut.bands, false);
    const seen = () => membersInSight(rule, cellsInSight(rule, eyes, watts, 0.05), watts, 0.05);
    const first = seen();
    for (let turn = 0; turn < 5; turn += 1) cellsInSight(rule, anyEyes(lot, cut.bands, false), watts, 0.1);
    expect(seen()).toEqual(first);
    expect(first.length).toBeGreaterThan(0);
    expect(first.every(({ members }) => members > 0 && members <= IN_CELL)).toBe(true);
  });
});

/** An eye that stands anywhere in the swarm or near it, looks any way, and has any angle. Each band is turned otherwise. */
function anyEyes(lot: Chances, bands: number, hasFocus: boolean): Eye[] {
  const from = 3 * lot.share() ** 2;
  const at = scaled(anyWay(lot), from);
  const way = lot.isSo(3) ? anyWay(lot) : unit(minus(scaled(anyWay(lot), 0.5), at));
  const right = unit(cross(way, anyWay(lot)));
  const up = cross(right, way);
  const [aside, above] = [lot.between(0.1, 1.2), lot.between(0.1, 0.8)];
  const deep = lot.between(0.02, 0.3);
  const sides = [
    unit(minus(way, scaled(right, 1 / aside))),
    unit(minus(way, scaled(right, -1 / aside))),
    unit(minus(way, scaled(up, 1 / above))),
    unit(minus(way, scaled(up, -1 / above))),
    way,
  ];
  return Array.from({ length: bands }, (_, band) => {
    const turn = (one: Vector) => turnedEast(one, 1.3 * band);
    return {
      at: turn(at),
      sides: sides.map(turn),
      ...(hasFocus && { focus: { away: 2 * deep, deep, way: turn(way) } }),
    };
  });
}

/** Whether a member lies in the picture, and as near as one that is so bright is seen. */
function isSeen({ at, sides, focus }: Eye, place: Vector, from: number): boolean {
  const to = minus(place, at);
  if (sides.some((side) => dot(to, side) < 0)) return false;
  const off = focus ? (dot(to, focus.way) - focus.away) / focus.deep : 0;
  // What is out of focus is dimmer, by as much as if it lay further away.
  return Math.hypot(...to) / Math.exp(-(off * off) / 2) < from;
}

function anyWay(lot: Chances): Vector {
  const [high, round] = [lot.between(-1, 1), 2 * Math.PI * lot.share()];
  const level = Math.sqrt(1 - high * high);
  return [level * Math.cos(round), level * Math.sin(round), high];
}

function turnedEast([x, y, z]: Vector, by: number): Vector {
  return [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by), z];
}

function minus(a: Vector, b: Vector): Vector {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scaled([x, y, z]: Vector, by: number): Vector {
  return [x * by, y * by, z * by];
}

function unit(vector: Vector): Vector {
  return scaled(vector, 1 / Math.hypot(...vector));
}
