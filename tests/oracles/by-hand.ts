import { expect } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { materialsOf, worldIn } from '../worlds/worlds.ts';
import { groundUnder } from './ground.ts';
import { pictureOf } from './picture.ts';
import { middleOf, onGround } from './pin.ts';
import { toNumber } from './precise.ts';
import { dot, subtract } from './vectors.ts';

/*
 * A world whose pictures can be worked out by hand. The star stands 1,000 m from the middle of all, and the planet
 * 100 m to the right of the star. The planet is tipped over by a quarter turn, so that its up points to the right too.
 * On the way in, the middle comes to it between a width of 400 m and of 100 m, and the top between 400 m and 3.125 m.
 * Its ground comes in front at a width of 2.25 m, but there is no ball before the second of January. The ground goes
 * round once in four days. A plate carries land from 30 west to 60 east, and goes 10 degrees further round on the ground
 * each day. The village lies on that plate, and the town lies on none. A cloud, which has the up of the star, became the
 * planet on the first of January.
 *
 * The others show ways in that begin at different widths. The core lies in the very middle of all and leans, with a
 * globe in it. The outer lies further from the near than the near from the middle of all. The rolled lies in the
 * tilted, and the ups of those two and of all point all round the picture. The meteor comes down on the planet at six in
 * the morning of the second of January, and is a stone from then on.
 *
 * The young lies 100 m to the left of the star and stands upright. Its ground goes round once in four days as well. It
 * comes in the eight days from the sixth of January, in which the ball grows from 0.1 to 0.2 m. In the two days from the
 * sixteenth the ball grows to 0.4 m, and in the four from the twentieth the ground goes again.
 */
export const HAND = worldIn([
  {
    path: 'by-hand.yaml',
    text: [
      `
release: hand
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1e-3, largest: 1e6 }
account: made up
first view: { chosen: block:hand/star, angles: { stars: [-90, 0] }, width: 100 }
`,
      `
source: block:hand/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
      thing('all', ''),
      thing('star', 'parent: block:hand/all\nplace: { point: [1000, 0, 0] }'),
      thing(
        'planet',
        'parent: block:hand/star\nplace: { point: [100, 0, 0] }\nframe:\n  lean: { by: 90, toward: 0 }\n  turn: { period: 4 days, zero: 2000-01-02 00:00 }',
        'start: 2000-01-01 00:00',
      ),
      thing(
        'cloud',
        'parent: block:hand/star\nplace: { point: [0, 300, 0] }\nbecomes: block:hand/planet',
        'start: 1999-01-01 00:00, end: 2000-01-01 00:00',
      ),
      thing('behind', 'parent: block:hand/star\nplace: { point: [20, 5000, 0] }'),
      thing(
        'town',
        'parent: block:hand/planet\nplace: { ground: [40, 20], plate: none }',
        'start: 2000-01-02 00:00',
      ),
      thing(
        'village',
        'parent: block:hand/planet\nplace: { ground: [10, 15], plate: lid }',
        'start: 2000-01-02 00:00',
      ),
      thing('core', 'parent: block:hand/all\nframe: { lean: { by: 60, toward: 0 } }'),
      thing('globe', 'parent: block:hand/core\nplace: { point: [0, 0, 100] }'),
      thing('near', 'parent: block:hand/all\nplace: { point: [300, 0, 0] }'),
      thing('outer', 'parent: block:hand/near\nplace: { point: [0, 0, 1000] }'),
      thing(
        'tilted',
        'parent: block:hand/all\nplace: { point: [300, 0, 0] }\nframe: { lean: { by: 20, toward: 0 } }',
      ),
      thing(
        'rolled',
        'parent: block:hand/tilted\nplace: { point: [200, 0, 0] }\nframe: { lean: { by: 170, toward: 0 } }',
      ),
      thing(
        'meteor',
        'parent: block:hand/planet\nplace: { point: [0, 0, 50] }\nbecomes: block:hand/stone',
        'start: 2000-01-01 00:00, end: 2000-01-02 06:00',
      ),
      thing(
        'stone',
        'parent: block:hand/planet\nplace: { ground: [10, 50], plate: none }',
        'start: 2000-01-02 06:00',
      ),
      thing(
        'young',
        'parent: block:hand/star\nplace: { point: [-100, 0, 0] }\nframe: { turn: { period: 4 days, zero: 2000-01-02 00:00 } }',
      ),
      thing(
        'hut',
        'parent: block:hand/young\nplace: { ground: [40, 20] }',
        'start: 2000-01-15 00:00, end: 2000-01-16 00:00',
      ),
      `
descent: block:hand/planet
from: [{ thing: block:hand/cloud, share: 1 }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
descent: block:hand/stone
from: [{ thing: block:hand/meteor }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: body
of: block:hand/planet
life: { start: 2000-01-02 00:00 }
phases: [{ radius: 0.05, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: map on a globe
of: block:hand/planet
life: { start: 2000-01-02 00:00 }
detail: 0.01
plates:
  - name: lid
    pole: [0, 90]
    turns: [{ date: 2000-01-02 00:00, by: 0 }, { date: 2000-01-12 00:00, by: 100 }]
layers:
  - name: land
    look: plain
    change: moves
    keys: [{ shapes: [{ plate: lid, outline: [[-30, -40], [60, -40], [60, 60], [-30, 60]] }] }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: body
of: block:hand/globe
phases: [{ radius: 0.05, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: body
of: block:hand/young
phases:
  - { radius: 0.1, look: plain, material: rock, surface: not stable }
  - { date: 2000-01-06 00:00, takes: 8 days, radius: 0.2, look: plain, material: rock }
  - { date: 2000-01-16 00:00, takes: 2 days, radius: 0.4, look: plain, material: rock }
  - { date: 2000-01-20 00:00, takes: 4 days, radius: 0.2, look: plain, material: rock, surface: not stable }
evidence: [{ source: block:hand/source, sure: made up }]
`,
    ].join('---'),
  },
  materialsOf('block:hand/source', 'rock'),
]);

function thing(name: string, rest: string, life = 'start: 1999-01-01 00:00'): string {
  return `
thing: block:hand/${name}
names: [{ name: ${name}, language: en }]
life: { ${life} }
${rest}
rank: 1
evidence: [{ source: block:hand/source, sure: made up }]
`;
}

/** The eye looks along y, with x to the right and z at the top. The planet has the same pair, and x at the top. */
export const ALONG_Y: Pair = [-90, 0];
/** Midnight on 2 January. The ground of the planet then lies along its axes. */
export const DAY = { day: 1, nanoseconds: 0 };
export const midnight = (day: number) => ({ day, nanoseconds: 0 });
export const noon = (day: number) => ({ day, nanoseconds: 43_200_000_000_000 });

/**
 * A test whose numbers are worked out for a flat picture. All pictures are flat near a ground, and the rules are the same
 * there as further out, only that nothing looks smaller for being further away.
 */
export function inFlat(test: () => void): () => void {
  return () => {
    const { perspective } = limits.pictures;
    const { degrees } = perspective;
    perspective.degrees = 0;
    try {
      test();
    } finally {
      perspective.degrees = degrees;
    }
  };
}

/** The eye of a view stands straight over a place on the ground of the planet, or of another body. */
export function expectOver(view: View, ground: Pair, name = 'planet'): void {
  const body = `block:hand/${name}`;
  const picture = pictureOf(HAND, view);
  const above = subtract(onGround(HAND, body, { ground }, view.date), middleOf(HAND, body, view.date));
  const { radius } = groundUnder(HAND, body, view.date) ?? {};
  expect(picture.above.map((axis) => toNumber(dot(above, axis)))).toEqual(near([0, 0, radius]));
}

/** The same thing, with every number in it only as near as ordinary numbers come. */
export function near(thing: unknown): unknown {
  if (typeof thing === 'number') return expect.closeTo(thing, 10);
  if (Array.isArray(thing)) return thing.map(near);
  if (typeof thing !== 'object' || thing === null) return thing;
  return Object.fromEntries(Object.entries(thing).map(([field, held]) => [field, near(held)]));
}

export function viewOf(
  name: string,
  width: number,
  angles: View['angles'] = { stars: ALONG_Y },
  rest: Partial<View> = {},
): View {
  return {
    release: 'made up',
    chosen: `block:hand/${name}`,
    pin: { follows: 'body' },
    angles,
    width,
    date: DAY,
    pace: STILL,
    layers: [],
    marks: [],
    ...rest,
  };
}
