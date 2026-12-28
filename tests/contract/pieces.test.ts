import { describe, expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import type { Pair } from '../../contract/places.ts';
import { readWorld } from '../../contract/world.ts';
import { placeFrom, randomPlace } from '../cook/shapes.ts';
import { heightOf } from '../oracles/heights.ts';
import { randomWholes } from '../random.ts';

/* What pieces of ground ask of one another, and of all that is placed on them. */

const RADIUS = 6e6;

/** A place on the sheet of a piece: so many metres from its middle, along a way from north toward east. */
interface OnSheet {
  readonly way: number;
  readonly far: number;
}

/** The place on the ball under a place of a sheet, by the rules of triangles on a ball. */
function onBall(middle: Pair, { way, far }: OnSheet): Pair {
  return placeFrom(middle, way, (Math.atan(far / RADIUS) * 180) / Math.PI);
}

const metresOf = ({ way, far }: OnSheet) => {
  const turn = (way * Math.PI) / 180;
  return [far * Math.sin(turn), far * Math.cos(turn)] as const;
};

describe('what is placed on a piece of ground', () => {
  test('is told of where it lies more than a metre under that ground or over it, and nowhere else', () => {
    const random = randomWholes(1000n);
    for (let round = 0; round < 12; round += 1) {
      const middle = randomPlace(random);
      const rows = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => random(-400, 900) / 10));
      const ground = { across: 1000, detail: 1, heights: { apart: 200, rows } };
      const ofTown = rows[3]?.[3] as number;
      const placed = Array.from({ length: 40 }, () => {
        const spot = { way: random(0, 3600) / 10, far: random(0, 700) };
        const there = heightOf(ground as unknown as Ground, ofTown, metresOf(spot));
        // No nearer to a metre than anybody could count.
        const off =
          (random(0, 2) * 2 - 1) * (random(0, 2) === 0 ? random(0, 95) / 100 : random(105, 4000) / 100);
        return { spot, height: there + off, isWrong: spot.far <= 500 && Math.abs(off) > 1 };
      });
      const things = placed.map(({ spot, height }, at) => {
        return thing(`x${at}`, { ground: onBall(middle, spot), height });
      });
      const told = faultsIn([
        thing('town', { ground: middle, height: ofTown }),
        piece('town', ground),
        ...things,
      ]);
      expect(told).toHaveLength(placed.filter(({ isWrong }) => isWrong).length);
      expect(told.filter((said) => !said.includes('A height counts from the ball'))).toEqual([]);
    }
  });

  test('is held only against the ground that carries it, and that is there while it is', () => {
    const [town, ground] = [thing('town', { ground: [10, 50], height: 40 }), piece('town', { across: 1000 })];
    const low = (more: object, place = {}) => thing('x', { ground: [10.001, 50], ...place }, more);
    expect(faultsIn([town, ground, low({})])).toHaveLength(1);
    expect(
      faultsIn([town, { ...ground, life: { start: 1500 } }, low({ life: { start: 1200, end: 1400 } })]),
    ).toEqual([]);
    expect(faultsIn([town, ground, { ...low({}), place: { ground: [10.1, 50] } }])).toEqual([]);
  });
});

/** What the check says of a ball with some things on it. All of them are there from the year 1000 on. */
function faultsIn(records: readonly object[]): string[] {
  const { faults = [] } = readWorld([
    { path: 'ball.yaml', text: BALL },
    { path: 'rest.json', text: JSON.stringify(records) },
  ]);
  return faults.map(({ said }) => said);
}

const evidence = [{ source: 'block:pieces/source', sure: 'made up' }];

function thing(name: string, place: object, more: object = {}) {
  return {
    thing: `block:pieces/${name}`,
    names: [{ name, language: 'en' }],
    life: { start: 1000 },
    parent: 'block:pieces/ball',
    place,
    rank: 1,
    evidence,
    ...more,
  };
}

function piece(of: string, more: object) {
  return { part: 'ground', of: `block:pieces/${of}`, detail: 1, evidence, ...more };
}

const BALL = `
release: pieces
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e15 }
account: made up
first view: { chosen: block:pieces/ball, angles: { stars: [0, 0] }, width: 1e7 }
---
source: block:pieces/source
title: Made up
licence: made for a test
credit: Nobody
---
thing: block:pieces/ball
names: [{ name: Ball, language: en }]
life: { start: 1 }
rank: 1
evidence: [{ source: block:pieces/source, sure: made up }]
---
part: body
of: block:pieces/ball
phases: [{ radius: ${RADIUS}, look: rock, material: rock }]
evidence: [{ source: block:pieces/source, sure: made up }]
---
material: rock
names: [{ name: Rock, language: en }]
states: [{ state: solid }]
evidence: [{ source: block:pieces/source, sure: made up }]
`;
