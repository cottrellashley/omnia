import { type Heights, heightAt } from '../../../contract/ground.ts';
import type { Offset } from '../../../contract/plane.ts';
import type { View } from '../../../contract/view.ts';
import type { World } from '../../../contract/world.ts';
import { GROUNDS, WILDS as NUMBERS } from '../../../kit/looks/grounds.ts';
import { materialsOf, worldIn } from '../../worlds/worlds.ts';

/** The sorts of ground that nobody has built on. */
export const WILDS = GROUNDS.map(({ name }) => name).filter((_, at) => NUMBERS.has(at));
export type Wild = (typeof WILDS)[number];

/** Where each of them lies on the ball, in degrees to the east and to the north. The lamp stands high over all of them. */
export function placeOfWild(name: Wild): readonly [east: number, north: number] {
  const at = WILDS.indexOf(name);
  const [column, row] = [at % 6, Math.floor(at / 6)];
  return [-36 + 12 * (column % 3) - (column < 3 ? 0 : 36), 8 + 4 * (column % 3) + 18 * row];
}

const idOfWild = (name: Wild): string => name.replaceAll(' ', '-');

const RADIUS = 6.371e6;
const HEIGHTS: Heights = {
  apart: 4000,
  rows: [
    [40, 60, 90, 70, 40],
    [50, 90, 130, 90, 50],
    [40, 70, 60, 60, 40],
    [30, 40, 40, 80, 60],
    [30, 30, 50, 70, 50],
  ],
};

/** What a view needs so that this place of such a ground lies in its middle, told in metres from the middle of the ground. */
export function placeOnWild(name: Wild, at: Offset): Pick<View, 'angles' | 'chosen' | 'pin'> {
  const [east, north] = placeOfWild(name);
  const degree = (Math.PI / 180) * RADIUS;
  const ground = [east + at[0] / degree / Math.cos((north * Math.PI) / 180), north + at[1] / degree] as const;
  return {
    chosen: `block:wilds/${idOfWild(name)}`,
    pin: { follows: 'place' },
    angles: { stars: [0, 0], ground, height: heightAt(HEIGHTS, at) },
  };
}

/** A rounded outline of so many metres across. */
const outline = Array.from({ length: 32 }, (_, at) => {
  const turned = (at / 16) * Math.PI;
  return [Math.round(7900 * Math.cos(turned)), Math.round(7900 * Math.sin(turned))];
});

/**
 * A bare ball as large as the Earth, with one gentle land for each sort of wild ground, 16 km across. All of it is made up.
 * The sun stands still over them, as it does in the light of ink and colour.
 */
export function wilds(): World {
  const made = 'block:wilds/made-up';
  const evidence = `evidence: [{ source: ${made}, sure: made up }]`;
  const thing = (id: string, rest: string) => `
thing: block:wilds/${id}
names: [{ name: ${id}, language: en }]
life: { start: 1000 }
${rest}
${evidence}
`;
  const lands = WILDS.flatMap((name) => {
    const id = idOfWild(name);
    return [
      thing(
        id,
        `parent: block:wilds/ball\nplace: { ground: [${placeOfWild(name).join(', ')}], height: 60 }\nrank: 40`,
      ),
      `
part: ground
of: block:wilds/${id}
across: 16000
detail: 40
heights: ${JSON.stringify(HEIGHTS)}
layers:
  - { name: all of it, look: ${name}, material: rock, shapes: [{ outline: ${JSON.stringify(outline)} }] }
${evidence}
`,
    ];
  });
  const text = [
    `
release: wilds
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2000-12-31
ruler: { smallest: 1e-10, largest: 1e13 }
account: made up
first view:
  chosen: block:wilds/${idOfWild('ice')}
  angles: { stars: [0, 0], ground: [${placeOfWild('ice').join(', ')}] }
  width: 1000
`,
    `
source: ${made}
title: Lands for tests
licence: None has been chosen yet. It is part of Omnia, and falls under whatever its owner chooses.
credit: Omnia
`,
    thing('space', 'rank: 90'),
    thing('sun', 'parent: block:wilds/space\nplace: { point: [0.9e11, -0.96e11, 0.72e11] }\nrank: 85'),
    `
part: body
of: block:wilds/sun
phases: [{ radius: 7e8, look: star, material: water, light: { watts: 3.8e26, kelvin: 5800 } }]
${evidence}
`,
    thing('ball', 'parent: block:wilds/space\nplace: { point: [0, 0, 0] }\nrank: 80'),
    `
part: body
of: block:wilds/ball
phases: [{ radius: ${RADIUS}, look: bare rock, material: rock }]
${evidence}
`,
    ...lands,
  ].join('---');
  return worldIn([{ path: 'world.yaml', text }, materialsOf(made, 'rock', 'water')]);
}
